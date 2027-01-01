import { useEffect, useMemo, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import { MAP_THEMES, LIGHTING_MOODS, ASPECT_RATIOS } from '../engine/mapStyles';
import { buildTimeline, sampleTimeline, getTripBounds } from '../engine/geoEngine';
import { renderStageOverlay, preloadImage } from '../engine/stageRenderer';
import {
  preloadRouteTiles,
  computeTargetZoomForDistance,
  computeStopZoomForDistance,
} from '../engine/tilePreloader';
import { reelRecorder } from '../engine/reelRecorder';
import { travelAudio } from '../engine/audioSynth';
import { useTripStore } from '../store/useTripStore';

let cachedCountriesPromise = null;
function loadCountriesGeoJSON() {
  if (!cachedCountriesPromise) {
    cachedCountriesPromise = fetch('/data/countries.geojson')
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null);
  }
  return cachedCountriesPromise;
}

function getVisitedCountryCodes(stops, frame) {
  if (!stops?.length) return [];
  const limit = frame && frame.phase !== 'outro' ? (frame.reachedStopIndex ?? 0) + 1 : stops.length;
  return [...new Set(stops.slice(0, limit).map((s) => (s.countryCode || '').toUpperCase()).filter(Boolean))];
}

async function setupCinemaMapLayers(map, trip) {
  const theme = MAP_THEMES[trip.theme] || MAP_THEMES.midnight;

  // 1. Directional 3D Lighting (Golden Hour / Daylight / Midnight Neon)
  const mood = LIGHTING_MOODS.find((m) => m.id === trip.lightingMood) || LIGHTING_MOODS[0];
  try {
    map.setLight(mood.light);
  } catch {
    // ignore if unsupported
  }

  // 2. Real 3D Extruded City Buildings on OpenFreeMap vector styles
  const layers = map.getStyle()?.layers || [];
  const firstSymbolId = layers.find((l) => l.type === 'symbol' && l.layout?.['text-field'])?.id;

  if (theme.isVector && map.getSource('openmaptiles')) {
    const existing3d = layers.find((l) => l.type === 'fill-extrusion');
    if (existing3d) {
      map.setLayoutProperty(
        existing3d.id,
        'visibility',
        trip.show3dBuildings !== false ? 'visible' : 'none'
      );
    } else if (!map.getLayer('td-3d-buildings')) {
      try {
        map.addLayer(
          {
            id: 'td-3d-buildings',
            type: 'fill-extrusion',
            source: 'openmaptiles',
            'source-layer': 'building',
            minzoom: 12.5,
            layout: {
              visibility: trip.show3dBuildings !== false ? 'visible' : 'none',
            },
            paint: {
              'fill-extrusion-color': [
                'interpolate',
                ['linear'],
                ['coalesce', ['get', 'render_height'], 12],
                0,
                theme.buildingColor || '#1e3a5f',
                60,
                theme.isDark ? '#2e4e7a' : '#e2e8f0',
                160,
                theme.isDark ? '#f59e0b' : '#f8fafc',
              ],
              'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 12],
              'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
              'fill-extrusion-opacity': 0.82,
            },
          },
          firstSymbolId
        );
      } catch {
        // ignore if source-layer absent
      }
    }
  }

  // 3. Live Country Spotlight Glow Layer
  const countries = await loadCountriesGeoJSON();
  if (countries && map.getStyle()) {
    try {
      if (!map.getSource('td-countries')) {
        map.addSource('td-countries', { type: 'geojson', data: countries });
      }
      const codes = getVisitedCountryCodes(trip.stops, null);
      const vis = trip.showCountrySpotlight !== false ? 'visible' : 'none';
      const filter = ['in', ['get', 'code'], ['literal', codes]];

      if (!map.getLayer('td-country-glow-fill')) {
        map.addLayer(
          {
            id: 'td-country-glow-fill',
            type: 'fill',
            source: 'td-countries',
            filter,
            layout: { visibility: vis },
            paint: {
              'fill-color': theme.countryFill || '#f59e0b',
              'fill-opacity': theme.isDark ? 0.16 : 0.13,
            },
          },
          firstSymbolId
        );
      }
      if (!map.getLayer('td-country-glow-border')) {
        map.addLayer(
          {
            id: 'td-country-glow-border',
            type: 'line',
            source: 'td-countries',
            filter,
            layout: { visibility: vis },
            paint: {
              'line-color': theme.countryBorder || '#fbbf24',
              'line-width': 2.0,
              'line-opacity': 0.78,
              'line-blur': 1.2,
            },
          },
          firstSymbolId
        );
      }
    } catch {
      // ignore if style switched mid-load
    }
  }
}

export default function MapStage({ readOnly = false }) {
  const trip = useTripStore((s) => s.trip);
  const tripLoadNonce = useTripStore((s) => s.tripLoadNonce);
  const isPlaying = useTripStore((s) => s.isPlaying);
  const currentTime = useTripStore((s) => s.currentTime);
  const isRecording = useTripStore((s) => s.isRecording);
  const recordTrigger = useTripStore((s) => s.recordTrigger);
  const clickToAddMode = useTripStore((s) => s.clickToAddMode);
  const setClickToAddMode = useTripStore((s) => s.setClickToAddMode);
  const addStop = useTripStore((s) => s.addStop);
  const setIsPlaying = useTripStore((s) => s.setIsPlaying);
  const setCurrentTime = useTripStore((s) => s.setCurrentTime);
  const setTotalDuration = useTripStore((s) => s.setTotalDuration);
  const setIsRecording = useTripStore((s) => s.setIsRecording);
  const setRecordedVideo = useTripStore((s) => s.setRecordedVideo);
  const showToast = useTripStore((s) => s.showToast);

  const stageRef = useRef(null);
  const mapContainerRef = useRef(null);
  const overlayCanvasRef = useRef(null);
  const mapRef = useRef(null);
  const styleReadyRef = useRef(false);
  const prevThemeRef = useRef(trip.theme);
  const currentTimeRef = useRef(currentTime);
  const frameRef = useRef(null);
  const smoothCenterRef = useRef(null);
  const smoothZoomRef = useRef(null);
  const smoothBearingRef = useRef(0);
  const smoothPitchRef = useRef(42);
  const lastOutroFitRef = useRef(false);
  const lastCountryKeyRef = useRef('');
  const recordingTargetRef = useRef(null);
  const prevZoomOffsetRef = useRef(trip.zoomOffset || 0);
  const wasPlayingRef = useRef(false);
  const [stageSize, setStageSize] = useState({ width: 420, height: 740 });
  const [mapReady, setMapReady] = useState(false);
  const [tileWarmState, setTileWarmState] = useState({ warming: false, progress: 1 });

  const timeline = useMemo(
    () => buildTimeline(trip.stops, trip.legs, { showOutro: Boolean(trip.showOutro) }),
    [trip.stops, trip.legs, trip.showOutro]
  );
  const timelineRef = useRef(timeline);
  useEffect(() => {
    timelineRef.current = timeline;
  }, [timeline]);

  useEffect(() => {
    setTotalDuration(timeline.totalDuration);
  }, [timeline.totalDuration, setTotalDuration]);

  // Preload stop photos for untainted canvas drawing
  useEffect(() => {
    (trip.stops || []).forEach((s) => {
      (s.photos || []).forEach((p) => preloadImage(p.url));
    });
  }, [trip.stops]);

  useEffect(() => {
    currentTimeRef.current = currentTime;
  }, [currentTime]);

  // Compute responsive locked aspect ratio container inside the available stage
  const aspectCfg = ASPECT_RATIOS[trip.aspectRatio] || ASPECT_RATIOS['9:16'];
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const recalc = () => {
      const pad = 28;
      const availW = Math.max(260, el.clientWidth - pad);
      const availH = Math.max(260, el.clientHeight - pad);
      const targetRatio = aspectCfg.ratio;
      let w = availW;
      let h = w / targetRatio;
      if (h > availH) {
        h = availH;
        w = h * targetRatio;
      }
      setStageSize({ width: Math.round(w), height: Math.round(h) });
    };
    recalc();
    const ro = new ResizeObserver(recalc);
    ro.observe(el);
    return () => ro.disconnect();
  }, [aspectCfg.ratio]);

  // Initialize MapLibre once
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const themeObj = MAP_THEMES[trip.theme] || MAP_THEMES.midnight;
    const initialCenter = trip.stops?.[0]?.coordinates || [77.209, 28.6139];

    const map = new maplibregl.Map({
      container: mapContainerRef.current,
      style: themeObj.style,
      center: initialCenter,
      zoom: 5.2,
      pitch: 42,
      bearing: 0,
      fadeDuration: 0,
      maxTileCacheSize: 450,
      maxTileCacheZoomLevels: 12,
      refreshExpiredTiles: false,
      // MapLibre GL JS v5 requires canvasContextAttributes for preserveDrawingBuffer!
      canvasContextAttributes: {
        antialias: true,
        preserveDrawingBuffer: true,
        powerPreference: 'high-performance',
      },
      attributionControl: { compact: true },
    });

    mapRef.current = map;

    // Quietly provide a 1x1 dot fallback for any optional missing sprite icons (e.g. "circle-11")
    map.on('styleimagemissing', (e) => {
      if (!e?.id || map.hasImage(e.id)) return;
      map.addImage(e.id, { width: 1, height: 1, data: new Uint8Array([0, 0, 0, 0]) });
    });

    map.on('style.load', () => {
      styleReadyRef.current = true;
      try {
        map.setProjection({ type: useTripStore.getState().trip.projection || 'globe' });
      } catch {
        // Fallback silently on older WebGL drivers
      }
      const curStateTrip = useTripStore.getState().trip;
      const curTheme = MAP_THEMES[curStateTrip.theme] || MAP_THEMES.midnight;
      if (curTheme.sky) {
        try {
          map.setSky(curTheme.sky);
        } catch {
          // ignore if sky unsupported
        }
      }
      lastCountryKeyRef.current = '';
      setupCinemaMapLayers(map, curStateTrip);
      setMapReady(true);

      // Fit full journey cleanly on load
      const curStops = useTripStore.getState().trip.stops;
      if (curStops && curStops.length >= 2) {
        map.fitBounds(getTripBounds(curStops), { padding: 56, pitch: 40, duration: 850, maxZoom: 9.5 });
      }
      map.triggerRepaint();
    });

    map.on('render', () => {
      const canvas = overlayCanvasRef.current;
      if (!canvas || !styleReadyRef.current) return;
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (!w || !h) return;

      const recTarget = recordingTargetRef.current;
      let targetBufW;
      let targetBufH;
      if (recTarget?.active) {
        // Render overlay natively at exact export resolution (e.g. 1080x1920) — zero upscaling blur!
        targetBufW = recTarget.width;
        targetBufH = recTarget.height;
      } else {
        const dpr = Math.min(1.75, window.devicePixelRatio || 1);
        targetBufW = Math.round(w * dpr);
        targetBufH = Math.round(h * dpr);
      }

      if (canvas.width !== targetBufW || canvas.height !== targetBufH) {
        canvas.width = targetBufW;
        canvas.height = targetBufH;
      }
      const ctx = canvas.getContext('2d');
      ctx.save();
      ctx.scale(targetBufW / w, targetBufH / h);
      const state = useTripStore.getState();
      const nowMs = performance.now();
      const nowSec = nowMs / 1000;
      renderStageOverlay({
        ctx,
        map,
        width: w,
        height: h,
        trip: state.trip,
        frame: frameRef.current,
        timeline: timelineRef.current,
        timeSec: nowSec,
        showSafeZones: state.trip.showSafeZones && !state.isRecording,
      });
      ctx.restore();

      // 1:1 native-resolution GPU blit straight into the H.264 High Profile encoder!
      if (reelRecorder.isRecording) {
        reelRecorder.captureFrame(map.getCanvas(), canvas, nowMs);
      }
    });

    return () => {
      recordingTargetRef.current = null;
      travelAudio.stop();
      reelRecorder.stop();
      map.remove();
      mapRef.current = null;
      styleReadyRef.current = false;
    };
  }, []);

  // Resize map whenever locked frame size changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const id = requestAnimationFrame(() => map.resize());
    return () => cancelAnimationFrame(id);
  }, [stageSize.width, stageSize.height]);

  // Switch map theme cleanly
  useEffect(() => {
    const map = mapRef.current;
    if (!map || prevThemeRef.current === trip.theme) return;
    prevThemeRef.current = trip.theme;
    styleReadyRef.current = false;
    const themeObj = MAP_THEMES[trip.theme] || MAP_THEMES.midnight;
    map.setStyle(themeObj.style, { diff: false });
  }, [trip.theme]);

  // Switch 3D Globe vs Mercator projection
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleReadyRef.current) return;
    try {
      map.setProjection({ type: trip.projection || 'globe' });
    } catch {
      // ignore
    }
  }, [trip.projection, mapReady]);

  // Sync 3D Buildings, Country Spotlight, Lighting Mood, and Overlay toggles cleanly
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleReadyRef.current) return;
    if (!isPlaying && currentTime === 0) {
      frameRef.current = null;
    }

    // Update 3D Lighting
    const mood = LIGHTING_MOODS.find((m) => m.id === trip.lightingMood) || LIGHTING_MOODS[0];
    try {
      map.setLight(mood.light);
    } catch {
      // ignore
    }

    // Update 3D Buildings visibility
    const layers = map.getStyle()?.layers || [];
    const bld = layers.find((l) => l.type === 'fill-extrusion');
    if (bld) {
      map.setLayoutProperty(bld.id, 'visibility', trip.show3dBuildings !== false ? 'visible' : 'none');
    }

    // Update Country Spotlight visibility & highlighted countries
    const vis = trip.showCountrySpotlight !== false ? 'visible' : 'none';
    const codes = getVisitedCountryCodes(trip.stops, frameRef.current);
    const filter = ['in', ['get', 'code'], ['literal', codes]];
    if (map.getLayer('td-country-glow-fill')) {
      map.setLayoutProperty('td-country-glow-fill', 'visibility', vis);
      map.setFilter('td-country-glow-fill', filter);
    }
    if (map.getLayer('td-country-glow-border')) {
      map.setLayoutProperty('td-country-glow-border', 'visibility', vis);
      map.setFilter('td-country-glow-border', filter);
    }
    lastCountryKeyRef.current = codes.join(',');

    map.triggerRepaint();
  }, [
    timeline,
    trip.trailStyle,
    trip.lightingMood,
    trip.show3dBuildings,
    trip.showCountrySpotlight,
    trip.showSkyArcs,
    trip.showClouds,
    trip.showHud,
    trip.showDistancePill,
    trip.showSafeZones,
    trip.unit,
    mapReady,
    isPlaying,
    currentTime,
  ]);

  // Re-frame map cleanly whenever a different trip is loaded (Explore, My Trips, New Trip, Shared Link)
  useEffect(() => {
    if (!tripLoadNonce || !mapReady) return;
    const map = mapRef.current;
    if (!map || !trip.stops?.length) return;
    smoothCenterRef.current = null;
    smoothZoomRef.current = null;
    frameRef.current = null;
    map.fitBounds(getTripBounds(trip.stops), { padding: 56, pitch: 40, bearing: 0, duration: 900, maxZoom: 9.5 });
  }, [tripLoadNonce, mapReady]);

  // Click-to-Add-Stop listener on Map (with Escape key exit + reverse geocoding for real city names!)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || readOnly) return;
    const handleClick = async (e) => {
      if (!useTripStore.getState().clickToAddMode) return;
      const { lng, lat } = e.lngLat;
      const coords = [Math.round(lng * 1e4) / 1e4, Math.round(lat * 1e4) / 1e4];
      setClickToAddMode(false);

      let place = {
        name: `Pinned Stop ${useTripStore.getState().trip.stops.length + 1}`,
        country: '',
        countryCode: '',
        flag: '📍',
        coordinates: coords,
      };

      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=jsonv2&accept-language=en`
        );
        if (res.ok) {
          const data = await res.json();
          const addr = data.address || {};
          const resolvedName =
            addr.city || addr.town || addr.village || addr.county || addr.state || data.name;
          const code = (addr.country_code || '').toUpperCase();
          if (resolvedName) {
            place = {
              name: resolvedName,
              country: addr.country || '',
              countryCode: code,
              flag: code.length === 2 ? String.fromCodePoint(...[...code].map((c) => 0x1f1e6 - 65 + c.charCodeAt(0))) : '📍',
              coordinates: coords,
            };
          }
        }
      } catch {
        // Keep fallback name if offline
      }

      await addStop(place, 'car');
      showToast(`Pinned "${place.name}" onto your itinerary!`, 'success');
    };

    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && useTripStore.getState().clickToAddMode) {
        setClickToAddMode(false);
      }
    };

    map.on('click', handleClick);
    window.addEventListener('keydown', handleKeyDown);
    map.getCanvas().style.cursor = clickToAddMode ? 'crosshair' : '';
    return () => {
      map.off('click', handleClick);
      window.removeEventListener('keydown', handleKeyDown);
      if (map.getCanvas()) map.getCanvas().style.cursor = '';
    };
  }, [clickToAddMode, readOnly, addStop, setClickToAddMode, showToast]);

  // Live preview zoom adjustment when the user drags the Zoom Level slider while paused
  useEffect(() => {
    const map = mapRef.current;
    const nextOffset = Number(trip.zoomOffset) || 0;
    const delta = nextOffset - prevZoomOffsetRef.current;
    prevZoomOffsetRef.current = nextOffset;
    if (!map || !styleReadyRef.current || delta === 0 || isPlaying) return;
    const nextZ = Math.max(1.4, Math.min(15, map.getZoom() + delta));
    if (smoothZoomRef.current != null) {
      smoothZoomRef.current = Math.max(1.4, Math.min(15, smoothZoomRef.current + delta));
    }
    map.easeTo({ zoom: nextZ, duration: 180 });
  }, [trip.zoomOffset, isPlaying]);

  // Background HD Tile Pre-Warmer: silently caches all route & stop tiles whenever route or theme changes!
  useEffect(() => {
    if (!mapReady || !timeline.legMeta?.length) return;
    let cancelled = false;
    setTileWarmState({ warming: true, progress: 0 });
    preloadRouteTiles(trip, timeline, {
      maxTiles: 140,
      concurrency: 8,
      timeoutMs: 6000,
      onProgress: (p) => {
        if (!cancelled) setTileWarmState({ warming: p < 1, progress: p });
      },
    }).then(() => {
      if (!cancelled) setTileWarmState({ warming: false, progress: 1 });
    });
    return () => {
      cancelled = true;
    };
  }, [mapReady, trip.theme, trip.aspectRatio, trip.zoomOffset, trip.dynamicZoom, timeline]);

  // Launch Reel Recorder when user hits Record Reel (waits briefly to finish warming route tiles first!)
  useEffect(() => {
    if (!recordTrigger) return;
    const map = mapRef.current;
    if (!map || !timeline.totalDuration) return;

    let cancelled = false;
    const restoreRecordingResolution = () => {
      recordingTargetRef.current = null;
      const m = mapRef.current;
      if (m && typeof m.setPixelRatio === 'function') {
        try {
          m.setPixelRatio(window.devicePixelRatio || 1);
        } catch {
          // ignore if map disposed
        }
      }
    };

    const startRecordingPass = async () => {
      const exportDim = ASPECT_RATIOS[trip.aspectRatio] || ASPECT_RATIOS['9:16'];
      const is720 = trip.exportQuality === '720p';
      const targetW = is720 ? exportDim.hdWidth : exportDim.exportWidth;
      const targetH = is720 ? exportDim.hdHeight : exportDim.exportHeight;

      // Boost MapLibre WebGL pixelRatio so the 3D map renders NATIVELY at full 1080p (zero upscaling blur!)
      const cssW = Math.max(120, mapContainerRef.current?.clientWidth || stageSize.width);
      const cssH = Math.max(120, mapContainerRef.current?.clientHeight || stageSize.height);
      const nativeRatio = Math.min(4.5, Math.max(window.devicePixelRatio || 1, targetW / cssW, targetH / cssH));
      recordingTargetRef.current = { active: true, width: targetW, height: targetH };
      if (typeof map.setPixelRatio === 'function') {
        try {
          map.setPixelRatio(nativeRatio);
        } catch {
          // ignore
        }
      }

      // 1. Pre-warm ALL Vector PBF + Retina Raster tiles along the entire route into browser cache!
      setTileWarmState({ warming: true, progress: 0.1 });
      await preloadRouteTiles(trip, timeline, {
        maxTiles: 220,
        concurrency: 12,
        timeoutMs: 4500,
        onProgress: (p) => {
          if (!cancelled) setTileWarmState({ warming: true, progress: p * 0.65 });
        },
      });
      if (cancelled) {
        restoreRecordingResolution();
        return;
      }

      // 2. GPU Texture Pre-Flight Sweep: briefly step through key route checkpoints so
      //    MapLibre decodes & uploads full-res 1080p tile textures directly into GPU VRAM before Frame 0!
      const legs = timeline.legMeta || [];
      const zOff = Number(trip.zoomOffset) || 0;
      const dynZoom = Boolean(trip.dynamicZoom);
      const checkpoints = [];
      if (legs.length) {
        legs.forEach((leg) => {
          const midPt = leg.coords[Math.floor(leg.coords.length / 2)];
          if (midPt) {
            checkpoints.push({
              center: midPt,
              zoom: computeTargetZoomForDistance(leg.distanceKm, trip.aspectRatio, zOff),
            });
          }
        });
        (trip.stops || []).slice(1).forEach((st, idx) => {
          const adjLeg = legs[Math.min(idx, legs.length - 1)];
          checkpoints.push({
            center: st.coordinates,
            zoom: computeStopZoomForDistance(adjLeg?.distanceKm || 250, trip.aspectRatio, zOff, dynZoom),
          });
        });
      }

      const maxWarmSteps = Math.min(5, checkpoints.length);
      for (let i = 0; i < maxWarmSteps; i++) {
        if (cancelled) {
          restoreRecordingResolution();
          return;
        }
        const cp = checkpoints[Math.floor((i / maxWarmSteps) * checkpoints.length)];
        map.jumpTo({ center: cp.center, zoom: cp.zoom, pitch: 44, bearing: 0 });
        setTileWarmState({ warming: true, progress: 0.65 + ((i + 1) / (maxWarmSteps + 1)) * 0.3 });
        await new Promise((r) => setTimeout(r, 150));
      }
      if (cancelled) {
        restoreRecordingResolution();
        return;
      }

      // 3. Position camera on stop 0 and wait cleanly for MapLibre to finish painting native 1080p frame 0
      const firstStop = trip.stops?.[0];
      const firstLeg = legs[0];
      if (firstStop && firstLeg) {
        const initZ = computeStopZoomForDistance(firstLeg.distanceKm, trip.aspectRatio, zOff, dynZoom);
        map.jumpTo({ center: firstStop.coordinates, zoom: initZ, pitch: 48, bearing: 0 });
        smoothCenterRef.current = [...firstStop.coordinates];
        smoothZoomRef.current = initZ;
        smoothPitchRef.current = 48;
        smoothBearingRef.current = 0;

        await new Promise((resolve) => {
          if (map.loaded()) return setTimeout(resolve, 180);
          const done = () => {
            clearTimeout(fallback);
            map.off('idle', done);
            resolve();
          };
          const fallback = setTimeout(done, 1100);
          map.once('idle', done);
        });
      }
      if (cancelled) {
        restoreRecordingResolution();
        return;
      }
      setTileWarmState({ warming: false, progress: 1 });

      currentTimeRef.current = 0;
      lastOutroFitRef.current = false;

      const ok = reelRecorder.start({
        width: targetW,
        height: targetH,
        fps: trip.exportFps || 60,
        audioTrack: trip.audioTrack,
        onComplete: (video) => {
          restoreRecordingResolution();
          travelAudio.stop();
          setIsRecording(false);
          setIsPlaying(false);
          setRecordedVideo(video);
          showToast(`Reel ready! (${video.sizeMb} MB · ${video.label})`, 'success');
        },
        onError: () => {
          restoreRecordingResolution();
          travelAudio.stop();
          setIsRecording(false);
          setIsPlaying(false);
          showToast('Video recording failed in this browser.', 'error');
        },
      });

      if (ok) {
        if (trip.audioTrack && trip.audioTrack !== 'none') {
          travelAudio.setVolume(trip.audioVolume ?? 0.8);
          travelAudio.setCustomOffset(trip.customAudioStart || 0);
          travelAudio.start(trip.audioTrack);
        }
        setCurrentTime(0);
        setIsPlaying(true);
      } else {
        restoreRecordingResolution();
      }
    };

    startRecordingPass();
    return () => {
      cancelled = true;
      if (!reelRecorder.isRecording) {
        restoreRecordingResolution();
      }
    };
  }, [recordTrigger]);

  // Sync volume & custom audio offset live
  useEffect(() => {
    travelAudio.setVolume(trip.audioVolume ?? 0.8);
  }, [trip.audioVolume]);

  useEffect(() => {
    travelAudio.setCustomOffset(trip.customAudioStart || 0);
  }, [trip.customAudioStart]);

  // Handle soundtrack play/pause when not recording (preserves live Director panel track previews!)
  useEffect(() => {
    if (isRecording) {
      wasPlayingRef.current = false;
      return;
    }
    if (isPlaying) {
      wasPlayingRef.current = true;
      if (trip.audioTrack && trip.audioTrack !== 'none') {
        travelAudio.setVolume(trip.audioVolume ?? 0.8);
        travelAudio.setCustomOffset(trip.customAudioStart || 0);
        travelAudio.start(trip.audioTrack);
      } else {
        travelAudio.stop();
      }
    } else if (wasPlayingRef.current || trip.audioTrack === 'none') {
      wasPlayingRef.current = false;
      travelAudio.stop();
    }
  }, [isPlaying, trip.audioTrack, isRecording]);

  // Helper to apply a sampled frame to camera director and overlay
  const applyFrame = (t, { updateCamera = true } = {}) => {
    const map = mapRef.current;
    if (!map || !styleReadyRef.current || !timeline.totalDuration) return null;

    const frame = sampleTimeline(timeline, trip.stops, t);
    frameRef.current = frame;

    // Live Country Spotlight: illuminate each new country the moment the traveler enters it!
    if (trip.showCountrySpotlight !== false && map.getLayer('td-country-glow-fill')) {
      const codes = getVisitedCountryCodes(trip.stops, frame);
      const key = codes.join(',');
      if (key !== lastCountryKeyRef.current) {
        lastCountryKeyRef.current = key;
        const filter = ['in', ['get', 'code'], ['literal', codes]];
        map.setFilter('td-country-glow-fill', filter);
        if (map.getLayer('td-country-glow-border')) {
          map.setFilter('td-country-glow-border', filter);
        }
      }
    }

    if (updateCamera && frame) {
      const mode = trip.cameraMode || 'swoop';

      if (frame.phase === 'outro') {
        if (!lastOutroFitRef.current) {
          lastOutroFitRef.current = true;
          map.fitBounds(getTripBounds(trip.stops), {
            padding: 58,
            pitch: 28,
            bearing: 0,
            duration: 1200,
            maxZoom: 8.5,
          });
        }
      } else {
        lastOutroFitRef.current = false;
        if (mode === 'overview') {
          if (!smoothZoomRef.current) {
            map.fitBounds(getTripBounds(trip.stops), { padding: 54, pitch: 35, duration: 700, maxZoom: 9 });
            smoothZoomRef.current = map.getZoom();
          }
        } else {
          const targetPos = frame.position;
          const legDist = Math.max(2, frame.activeLeg?.distanceKm || 250);
          const curTrip = useTripStore.getState().trip;
          const zOff = Number(curTrip.zoomOffset) || 0;
          const dynZoom = Boolean(curTrip.dynamicZoom);

          const cruiseZoom = computeTargetZoomForDistance(legDist, trip.aspectRatio, zOff);
          let stopZoom = computeStopZoomForDistance(legDist, trip.aspectRatio, zOff, dynZoom);

          if (dynZoom && frame.phase === 'stop' && frame.activeStopIndex > 0) {
            const nextLeg = timeline.legMeta?.[frame.activeStopIndex];
            if (nextLeg) {
              const nextStopZoom = computeStopZoomForDistance(
                Math.max(2, nextLeg.distanceKm || 250),
                trip.aspectRatio,
                zOff,
                true
              );
              const blendT = frame.segProgress * frame.segProgress * (3 - 2 * frame.segProgress);
              stopZoom = stopZoom + (nextStopZoom - stopZoom) * blendT;
            }
          }

          const arcPower = dynZoom ? 0.72 : 0.78;
          const cruiseArc =
            frame.phase === 'travel' ? Math.pow(Math.max(0, Math.sin(Math.PI * frame.segProgress)), arcPower) : 0;

          let targetZoom = cruiseZoom;
          let targetPitch = legDist > 3500 ? 28 : legDist > 1200 ? 38 : 48;
          let targetBearing = smoothBearingRef.current;

          if (mode === 'swoop') {
            targetZoom = stopZoom - (stopZoom - cruiseZoom) * cruiseArc;
            if (dynZoom) {
              const cruisePitch = legDist > 3500 ? 24 : legDist > 1000 ? 34 : 40;
              targetPitch = 52 - (52 - cruisePitch) * cruiseArc;
            } else {
              targetPitch = frame.phase === 'stop' ? 50 : legDist > 3500 ? 24 + (1 - cruiseArc) * 22 : 44;
            }
            targetBearing = Math.sin(t * 0.24) * 12;
          } else if (mode === 'chase') {
            const chaseCruise = Math.min(14.5, cruiseZoom + (dynZoom ? 0.5 : 0.6));
            targetZoom = stopZoom - (stopZoom - chaseCruise) * cruiseArc;
            targetPitch = dynZoom
              ? 56 - (56 - (legDist > 3500 ? 32 : 44)) * cruiseArc
              : legDist > 3500
                ? 34 + (1 - cruiseArc) * 20
                : 54;
            targetBearing = ((frame.bearing - 180) * 0.2) % 40;
          } else if (mode === 'orbit') {
            const orbitCruise = Math.min(14.2, cruiseZoom + 0.2);
            targetZoom = stopZoom - (stopZoom - orbitCruise) * cruiseArc;
            targetPitch = dynZoom
              ? 52 - (52 - (legDist > 3500 ? 28 : 40)) * cruiseArc
              : legDist > 3500
                ? 30 + (1 - cruiseArc) * 18
                : 48;
            targetBearing = (t * 14) % 360;
          }

          if (!smoothCenterRef.current) {
            if (dynZoom) {
              smoothCenterRef.current = [...targetPos];
              smoothZoomRef.current = targetZoom;
              smoothBearingRef.current = targetBearing;
              smoothPitchRef.current = targetPitch;
            } else {
              const curC = map.getCenter();
              smoothCenterRef.current = [curC.lng, curC.lat];
              smoothZoomRef.current = map.getZoom();
              smoothBearingRef.current = map.getBearing();
              smoothPitchRef.current = map.getPitch();
            }
          }

          const centerLerp = dynZoom ? 0.13 : 0.09;
          smoothCenterRef.current = [
            smoothCenterRef.current[0] + (targetPos[0] - smoothCenterRef.current[0]) * centerLerp,
            smoothCenterRef.current[1] + (targetPos[1] - smoothCenterRef.current[1]) * centerLerp,
          ];
          const maxZoomStep = dynZoom
            ? legDist > 3000
              ? 0.16
              : 0.13
            : legDist > 3000
              ? 0.095
              : 0.065;
          const zoomLerp = dynZoom ? 0.16 : 0.068;
          const rawZoomStep = (targetZoom - smoothZoomRef.current) * zoomLerp;
          const clampedZoomStep = Math.max(-maxZoomStep, Math.min(maxZoomStep, rawZoomStep));
          smoothZoomRef.current += clampedZoomStep;
          smoothPitchRef.current += (targetPitch - smoothPitchRef.current) * (dynZoom ? 0.1 : 0.055);
          smoothBearingRef.current += (targetBearing - smoothBearingRef.current) * (dynZoom ? 0.05 : 0.035);

          map.jumpTo({
            center: smoothCenterRef.current,
            zoom: smoothZoomRef.current,
            pitch: smoothPitchRef.current,
            bearing: smoothBearingRef.current,
          });
        }
      }
    }

    map.triggerRepaint();
    return frame;
  };

  // Sync manual timeline scrubbing when paused
  useEffect(() => {
    if (isPlaying || currentTime === 0) return;
    applyFrame(currentTime, { updateCamera: true });
  }, [currentTime, isPlaying]);

  // Master 60fps Playback & Recording Loop
  useEffect(() => {
    if (!isPlaying || !timeline.totalDuration) return;

    let rafId;
    let lastTs = performance.now();
    let lastStoreSync = 0;
    let smoothDt = 1 / 60;

    if (currentTimeRef.current >= timeline.totalDuration - 0.05) {
      currentTimeRef.current = 0;
      smoothCenterRef.current = null;
      smoothZoomRef.current = null;
      lastOutroFitRef.current = false;
    } else if (currentTimeRef.current < 0.05 && useTripStore.getState().trip.dynamicZoom) {
      smoothCenterRef.current = null;
      smoothZoomRef.current = null;
    }

    const tick = (now) => {
      const rawDt = Math.max(0.004, (now - lastTs) / 1000);
      lastTs = now;

      // Exponentially smoothed delta time eliminates per-frame velocity micro-jitter while keeping audio in sync!
      const isRec = reelRecorder.isRecording;
      const clampedRaw = Math.min(isRec ? 0.028 : 0.045, rawDt);
      smoothDt = smoothDt * 0.72 + clampedRaw * 0.28;

      const speed = useTripStore.getState().trip.speed || 1;
      const nextT = currentTimeRef.current + smoothDt * speed;
      currentTimeRef.current = Math.min(timeline.totalDuration, nextT);

      applyFrame(currentTimeRef.current, { updateCamera: true });

      // Minimal React UI sync during recording (4Hz) so 100% of frame budget goes to silky 60fps WebGL + encoder
      const syncInterval = isRec ? 250 : 100;
      if (now - lastStoreSync > syncInterval) {
        lastStoreSync = now;
        setCurrentTime(currentTimeRef.current);
      }

      if (currentTimeRef.current >= timeline.totalDuration) {
        setCurrentTime(timeline.totalDuration);
        if (reelRecorder.isRecording) {
          reelRecorder.stop();
        } else {
          setIsPlaying(false);
        }
        return;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, timeline]);

  // Helper to re-center map on full journey
  const fitAll = () => {
    const map = mapRef.current;
    if (!map || !trip.stops?.length) return;
    smoothCenterRef.current = null;
    smoothZoomRef.current = null;
    map.fitBounds(getTripBounds(trip.stops), { padding: 56, pitch: 40, bearing: 0, duration: 900, maxZoom: 9.5 });
  };

  return (
    <div
      ref={stageRef}
      className="relative flex-1 flex items-center justify-center overflow-hidden bg-[radial-gradient(ellipse_at_top,_rgba(56,189,248,0.1),_transparent_55%),radial-gradient(ellipse_at_bottom,_rgba(245,158,11,0.08),_transparent_55%),#05070d]"
    >
      {/* Subtle studio dot grid */}
      <div
        className="pointer-events-none absolute inset-0 opacity-25"
        style={{
          backgroundImage: 'radial-gradient(rgba(148,163,184,0.22) 1px, transparent 1px)',
          backgroundSize: '24px 24px',
        }}
      />

      {/* Aspect-Ratio Locked Cinematic Stage Frame */}
      <div
        className={`relative rounded-2xl overflow-hidden shadow-[0_24px_90px_rgba(0,0,0,0.75)] transition-all duration-300 ${
          isRecording
            ? 'ring-2 ring-rose-500 shadow-[0_0_50px_rgba(244,63,94,0.35)]'
            : clickToAddMode
              ? 'ring-2 ring-amber-400 shadow-[0_0_40px_rgba(245,158,11,0.35)]'
              : 'ring-1 ring-white/12'
        }`}
        style={{ width: stageSize.width, height: stageSize.height }}
      >
        <div ref={mapContainerRef} className="w-full h-full" />

        {/* Live 60fps Synchronized Canvas Overlay (Vehicle, Pins, HUD, Polaroids, Outro) */}
        <canvas
          ref={overlayCanvasRef}
          className="pointer-events-none absolute inset-0 w-full h-full z-10"
        />

        {/* Recording LIVE badge */}
        {isRecording && (
          <div className="absolute top-3 right-3 z-20 flex items-center gap-2 px-3 py-1.5 rounded-full bg-rose-600/90 text-white text-xs font-semibold shadow-lg backdrop-blur-md">
            <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
            REC {Math.round((currentTime / Math.max(1, timeline.totalDuration)) * 100)}%
          </div>
        )}

        {/* Click-to-Add-Stop banner */}
        {clickToAddMode && (
          <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-500 text-slate-950 text-xs font-bold shadow-lg">
            Click anywhere on the map to pin a stop
            <button
              onClick={() => setClickToAddMode(false)}
              className="ml-1 px-1.5 py-0.5 rounded bg-slate-950/20 hover:bg-slate-950/30"
            >
              Esc
            </button>
          </div>
        )}

        {/* Subtle HD Tile Preload Status Pill */}
        {!isRecording && tileWarmState.warming && (
          <div className="absolute bottom-3 left-3 z-20 flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-slate-950/80 border border-sky-400/25 text-[11px] font-mono-num text-sky-300 backdrop-blur-md">
            <span className="w-2 h-2 rounded-full bg-sky-400 animate-pulse" />
            Preloading HD map {Math.round(tileWarmState.progress * 100)}%
          </div>
        )}

        {/* Quick Fit-Route Floating Pill */}
        {!isRecording && (
          <button
            onClick={fitAll}
            title="Fit entire route in view"
            className="absolute bottom-3 right-3 z-20 px-2.5 py-1.5 rounded-lg bg-slate-950/75 hover:bg-slate-900 text-slate-200 border border-white/10 text-[11px] font-medium backdrop-blur-md transition cursor-pointer"
          >
            Fit Route
          </button>
        )}
      </div>
    </div>
  );
}
