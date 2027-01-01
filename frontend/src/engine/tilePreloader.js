import { MAP_THEMES } from './mapStyles';

const warmedUrls = new Set();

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

export function computeTargetZoomForDistance(distanceKm, aspectRatio = '9:16') {
  const d = Math.max(2, distanceKm || 250);
  const aspectOffset = aspectRatio === '9:16' ? -0.2 : aspectRatio === '16:9' ? 0.2 : 0;
  return Math.max(4.5, Math.min(12.2, 14.6 - 0.78 * Math.log2(d) + aspectOffset));
}

/**
 * Collects the exact raster tile URLs along the entire trip's stops and legs
 * (at both travel zoom, destination zoom, and parent fallback zooms) so MapLibre
 * can pull them instantaneously from browser cache during playback and recording.
 */
export function collectRouteTileUrls(trip, timeline, maxTiles = 160) {
  const theme = MAP_THEMES[trip?.theme] || MAP_THEMES.midnight;
  // Vector themes use tiny native protobuf tiles loaded automatically by MapLibre
  if (theme?.isVector || typeof theme?.style === 'string') return [];
  const sources = theme?.style?.sources || {};
  const templates = Object.values(sources)
    .filter((s) => (s.type === 'raster' || s.type === 'raster-dem') && Array.isArray(s.tiles) && s.tiles[0])
    .map((s) => ({
      template: s.tiles[0],
      maxzoom: s.maxzoom || 14,
    }));

  if (!templates.length || !trip?.stops?.length) return [];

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
  legs.forEach((leg) => {
    const coords = leg.coords || [];
    if (!coords.length) return;
    const cruiseZ = Math.round(computeTargetZoomForDistance(leg.distanceKm, trip.aspectRatio));
    const samples = Math.min(8, Math.max(3, Math.ceil(coords.length / 18)));
    for (let i = 0; i < samples; i++) {
      const pt = coords[Math.min(coords.length - 1, Math.round((i / (samples - 1 || 1)) * (coords.length - 1)))];
      addCoordAround(pt[0], pt[1], cruiseZ, 1);
      // Parent zoom tile guarantees crisp fallback with zero blank flashes while zooming!
      if (cruiseZ >= 3) addCoordAround(pt[0], pt[1], cruiseZ - 2, 0);
    }
  });

  // 2. Pre-warm every stop at arrival zoom (slightly zoomed in) + parent zoom
  (trip.stops || []).forEach((stop, idx) => {
    const [lng, lat] = stop.coordinates;
    const adjLeg = legs[Math.max(0, idx - 1)] || legs[0];
    const stopZ = Math.round(computeTargetZoomForDistance(adjLeg?.distanceKm || 250, trip.aspectRatio)) + 1;
    addCoordAround(lng, lat, Math.min(12, stopZ), 1);
    addCoordAround(lng, lat, Math.max(2, stopZ - 2), 0);
  });

  const urls = [];
  for (const { z, x, y } of tileCoords.values()) {
    for (const { template, maxzoom } of templates) {
      if (z > maxzoom) continue;
      const url = template.replace('{z}', String(z)).replace('{x}', String(x)).replace('{y}', String(y));
      if (!warmedUrls.has(url)) {
        urls.push(url);
        if (urls.length >= maxTiles) return urls;
      }
    }
  }
  return urls;
}

/**
 * Silently warms route tiles into the browser's CORS HTTP cache in small parallel batches.
 * Resolves with stats and calls onProgress(0..1) if provided.
 */
export async function preloadRouteTiles(trip, timeline, { maxTiles = 140, concurrency = 8, timeoutMs = 4500, onProgress } = {}) {
  const urls = collectRouteTileUrls(trip, timeline, maxTiles);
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
          // Consume body so browser commits full tile into HTTP cache
          await res.arrayBuffer();
          warmedUrls.add(url);
        }
      } catch {
        // Ignore aborted or individual tile errors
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
