import { MAP_THEMES } from './mapStyles';

const warmedUrls = new Set();
const vectorTemplateCache = new Map();

function lngLatToTile(lng, lat, z) {
  const clampedLat = Math.max(-85, Math.min(85, lat));
  const n = 1 << z;
  const x = ((Math.floor(((lng + 180) / 360) * n) % n) + n) % n;
  const latRad = (clampedLat * Math.PI) / 180;
  const y = Math.max(
    0,
    Math.min(
      n - 1,
      Math.floor(((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n)
    )
  );
  return { x, y, z };
}

/**
 * Smooth Reel-ready cruise zoom based on leg distance:
 * - Short local hops (5-150 km): close & intimate (8.5 - 12.0)
 * - Medium road trips (200-700 km): rich scenic highway framing (6.4 - 8.2)
 * - Regional flights (1000-3500 km): sweeping coastlines & ocean (4.1 - 5.6)
 * - Intercontinental flights (4000-14000 km): dramatic 3D globe overview (2.3 - 3.6)
 */
export function computeTargetZoomForDistance(distanceKm, aspectRatio = '9:16', zoomOffset = 0) {
  const d = Math.max(2, distanceKm || 250);
  const aspectOffset = aspectRatio === '9:16' ? -0.25 : aspectRatio === '16:9' ? 0.25 : 0;
  const z = 15.1 - 0.96 * Math.log2(d) + aspectOffset + (Number(zoomOffset) || 0);
  return Math.max(1.4, Math.min(14.5, z));
}

/**
 * Arrival/departure close-up zoom at a city stop.
 * - Default (dynamicZoom = false): subtle, gentle framing on short/medium legs with smooth pull-out on flights.
 * - Dynamic Leg Zoom (dynamicZoom = true): pronounced Zoom In -> Zoom Out -> Zoom In arc on every single leg.
 */
export function computeStopZoomForDistance(
  distanceKm,
  aspectRatio = '9:16',
  zoomOffset = 0,
  dynamicZoom = false
) {
  const cruise = computeTargetZoomForDistance(distanceKm, aspectRatio, zoomOffset);
  const d = Math.max(2, distanceKm || 250);
  if (dynamicZoom) {
    const diveBoost = Math.min(3.6, Math.max(1.85, 1.0 + 0.19 * Math.log2(Math.max(10, d))));
    return Math.max(3.2, Math.min(15.0, cruise + diveBoost));
  }
  const diveBoost = d > 4000 ? 3.0 : d > 1500 ? 2.1 : d > 500 ? 1.2 : 0.55;
  return Math.max(2.5, Math.min(15.0, cruise + diveBoost));
}

/**
 * Resolves actual tile URL templates for BOTH inline raster styles AND remote OpenFreeMap vector styles!
 */
async function resolveTileTemplates(theme) {
  if (!theme) return [];

  // Inline raster / DEM styles
  if (theme.style && typeof theme.style === 'object') {
    const sources = theme.style.sources || {};
    return Object.values(sources)
      .filter((s) => (s.type === 'raster' || s.type === 'raster-dem') && Array.isArray(s.tiles) && s.tiles[0])
      .map((s) => ({
        template: s.tiles[0],
        maxzoom: s.maxzoom || 14,
        zoomBoost: s.tileSize && s.tileSize <= 128 ? 1 : 0,
      }));
  }

  // Remote Vector style URL (e.g. OpenFreeMap fiord / liberty)
  if (typeof theme.style === 'string') {
    if (vectorTemplateCache.has(theme.style)) {
      return vectorTemplateCache.get(theme.style);
    }
    try {
      const styleRes = await fetch(theme.style, { mode: 'cors' });
      if (!styleRes.ok) return [];
      const styleJson = await styleRes.json();
      const templates = [];

      for (const src of Object.values(styleJson.sources || {})) {
        if (Array.isArray(src.tiles) && src.tiles[0]) {
          templates.push({ template: src.tiles[0], maxzoom: src.maxzoom || 14 });
        } else if (typeof src.url === 'string') {
          try {
            const tjRes = await fetch(src.url, { mode: 'cors' });
            if (tjRes.ok) {
              const tj = await tjRes.json();
              if (Array.isArray(tj.tiles) && tj.tiles[0]) {
                templates.push({ template: tj.tiles[0], maxzoom: tj.maxzoom || 14 });
              }
            }
          } catch {
            // skip unreachable tilejson
          }
        }
      }

      vectorTemplateCache.set(theme.style, templates);
      return templates;
    } catch {
      return [];
    }
  }

  return [];
}

/**
 * Collects exact XYZ tile URLs (Vector PBF OR Raster/DEM) covering the entire journey's
 * stops and legs at cruise zoom + arrival zoom + parent fallback zooms.
 */
export async function collectRouteTileUrls(trip, timeline, maxTiles = 160) {
  const theme = MAP_THEMES[trip?.theme] || MAP_THEMES.midnight;
  if (!trip?.stops?.length) return [];

  const templates = await resolveTileTemplates(theme);
  if (!templates.length) return [];

  const tileCoords = new Map();
  const addCoordAround = (lng, lat, z, radius = 1) => {
    const zi = Math.max(1, Math.min(13, Math.round(z)));
    const center = lngLatToTile(lng, lat, zi);
    const n = 1 << zi;
    for (let dx = -radius; dx <= radius; dx++) {
      for (let dy = -radius; dy <= radius; dy++) {
        const x = ((center.x + dx) % n + n) % n;
        const y = center.y + dy;
        if (y < 0 || y >= n) continue;
        const key = `${zi}/${x}/${y}`;
        if (!tileCoords.has(key)) {
          tileCoords.set(key, { z: zi, x, y });
        }
      }
    }
  };

  // 1. Pre-warm every leg's travel corridor at its exact cruise zoom + parent zoom
  const legs = timeline?.legMeta || [];
  const zOff = Number(trip?.zoomOffset) || 0;
  legs.forEach((leg) => {
    const coords = leg.coords || [];
    if (!coords.length) return;
    const cruiseZ = Math.round(computeTargetZoomForDistance(leg.distanceKm, trip.aspectRatio, zOff));
    const samples = Math.min(9, Math.max(4, Math.ceil(coords.length / 16)));
    for (let i = 0; i < samples; i++) {
      const pt = coords[Math.min(coords.length - 1, Math.round((i / (samples - 1 || 1)) * (coords.length - 1)))];
      addCoordAround(pt[0], pt[1], cruiseZ, 1);
      if (cruiseZ >= 3) addCoordAround(pt[0], pt[1], cruiseZ - 2, 0);
    }
  });

  // 2. Pre-warm every stop at its arrival close-up zoom + mid-dive zoom + parent zoom
  const dynZoom = Boolean(trip?.dynamicZoom);
  (trip.stops || []).forEach((stop, idx) => {
    const [lng, lat] = stop.coordinates;
    const adjLeg = legs[Math.max(0, idx - 1)] || legs[0];
    const cruiseZ = Math.round(computeTargetZoomForDistance(adjLeg?.distanceKm || 250, trip.aspectRatio, zOff));
    const stopZ = Math.round(computeStopZoomForDistance(adjLeg?.distanceKm || 250, trip.aspectRatio, zOff, dynZoom));
    const midZ = Math.round((cruiseZ + stopZ) / 2);
    addCoordAround(lng, lat, Math.min(14, stopZ), 1);
    if (midZ !== stopZ && midZ !== cruiseZ) addCoordAround(lng, lat, Math.min(13, midZ), 0);
    addCoordAround(lng, lat, Math.max(2, stopZ - 2), 0);
  });

  const urls = [];
  for (const { z, x, y } of tileCoords.values()) {
    for (const { template, maxzoom, zoomBoost = 0 } of templates) {
      const tz = z + zoomBoost;
      if (tz > maxzoom) continue;
      if (zoomBoost === 1) {
        const bx = x * 2;
        const by = y * 2;
        for (let dx = 0; dx <= 1; dx++) {
          for (let dy = 0; dy <= 1; dy++) {
            const url = template
              .replace('{z}', String(tz))
              .replace('{x}', String(bx + dx))
              .replace('{y}', String(by + dy));
            if (!warmedUrls.has(url)) {
              urls.push(url);
              if (urls.length >= maxTiles) return urls;
            }
          }
        }
      } else {
        const url = template.replace('{z}', String(tz)).replace('{x}', String(x)).replace('{y}', String(y));
        if (!warmedUrls.has(url)) {
          urls.push(url);
          if (urls.length >= maxTiles) return urls;
        }
      }
    }
  }
  return urls;
}

/**
 * Warms both Vector PBF and Raster/DEM route tiles into the browser's HTTP cache
 * in parallel batches so MapLibre renders them in <5ms during playback & Reel capture!
 */
export async function preloadRouteTiles(
  trip,
  timeline,
  { maxTiles = 150, concurrency = 10, timeoutMs = 5000, onProgress } = {}
) {
  const urls = await collectRouteTileUrls(trip, timeline, maxTiles);
  if (!urls.length) {
    if (onProgress) onProgress(1);
    return { total: 0, loaded: 0 };
  }

  let completed = 0;
  let aborted = false;
  const controller = new AbortController();
  const timer = setTimeout(() => {
    aborted = true;
    controller.abort();
  }, timeoutMs);

  let cursor = 0;
  const worker = async () => {
    while (!aborted && cursor < urls.length) {
      const idx = cursor++;
      const url = urls[idx];
      try {
        const res = await fetch(url, { mode: 'cors', signal: controller.signal });
        if (res.ok) {
          await res.arrayBuffer();
          warmedUrls.add(url);
        }
      } catch {
        // Ignore aborted or transient tile error
      }
      completed++;
      if (onProgress) onProgress(Math.min(1, completed / urls.length));
    }
  };

  await Promise.all(Array.from({ length: Math.min(concurrency, urls.length) }, worker));
  clearTimeout(timer);
  if (onProgress) onProgress(1);
  return { total: urls.length, loaded: completed };
}
