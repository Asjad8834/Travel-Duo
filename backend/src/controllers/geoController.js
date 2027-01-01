const {
  POPULAR_PLACES,
  countryCodeToFlag,
  greatCircleArc,
  curvedScenicPath,
  polylineDistanceKm,
  haversineKm,
} = require('../utils/geoMath');

const searchCache = new Map();
const routeCache = new Map();

function downsampleCoords(coords, maxPoints = 140) {
  if (!coords || coords.length <= maxPoints) return coords;
  const step = (coords.length - 1) / (maxPoints - 1);
  const out = [];
  for (let i = 0; i < maxPoints - 1; i++) {
    out.push(coords[Math.round(i * step)]);
  }
  out.push(coords[coords.length - 1]);
  return out;
}

async function fetchOpenMeteo(query) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);
  try {
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=8&language=en&format=json`;
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return [];
    const data = await res.json();
    return (data.results || []).map((r) => {
      const code = (r.country_code || '').toUpperCase();
      const regionParts = [r.admin1, r.country].filter((x) => x && x !== r.name);
      return {
        name: r.name,
        country: r.country || '',
        countryCode: code,
        flag: countryCodeToFlag(code),
        displayName: regionParts.length ? `${r.name}, ${regionParts.join(', ')}` : r.name,
        coordinates: [Math.round(r.longitude * 1e5) / 1e5, Math.round(r.latitude * 1e5) / 1e5],
        type: r.feature_code?.startsWith('PPL') ? 'City' : 'Place',
      };
    });
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

async function fetchNominatim(query) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);
  try {
    const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}&format=jsonv2&addressdetails=1&limit=6&accept-language=en`;
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'TravelDuoStudio/1.0 (https://asjadiftakhar.com)' },
    });
    if (!res.ok) return [];
    const data = await res.json();
    return (Array.isArray(data) ? data : []).map((r) => {
      const addr = r.address || {};
      const code = (addr.country_code || '').toUpperCase();
      const name = r.name || addr.city || addr.town || addr.village || addr.state || query;
      const country = addr.country || '';
      const regionParts = [addr.city !== name ? addr.city : '', addr.state, country].filter(
        (x) => x && x !== name
      );
      return {
        name,
        country,
        countryCode: code,
        flag: countryCodeToFlag(code),
        displayName: regionParts.length ? `${name}, ${[...new Set(regionParts)].join(', ')}` : r.display_name || name,
        coordinates: [Math.round(parseFloat(r.lon) * 1e5) / 1e5, Math.round(parseFloat(r.lat) * 1e5) / 1e5],
        type: r.type ? r.type.charAt(0).toUpperCase() + r.type.slice(1) : 'Place',
      };
    });
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

async function searchPlaces(req, res) {
  const rawQuery = (req.query.q || '').trim();
  if (!rawQuery) {
    return res.json({ places: POPULAR_PLACES.slice(0, 12) });
  }

  const qLower = rawQuery.toLowerCase();
  if (searchCache.has(qLower)) {
    return res.json({ places: searchCache.get(qLower) });
  }

  const localMatches = POPULAR_PLACES.filter(
    (p) =>
      p.name.toLowerCase().includes(qLower) ||
      p.country.toLowerCase().includes(qLower) ||
      p.displayName.toLowerCase().includes(qLower)
  ).slice(0, 6);

  // Query both Open-Meteo (cities/towns, cloud-friendly) and Nominatim (landmarks/beaches/airports) in parallel
  const [meteoPlaces, nomPlaces] = await Promise.all([
    fetchOpenMeteo(rawQuery),
    fetchNominatim(rawQuery),
  ]);

  const seen = new Set();
  const merged = [];
  for (const item of [...localMatches, ...meteoPlaces, ...nomPlaces]) {
    if (!item?.coordinates || Number.isNaN(item.coordinates[0]) || Number.isNaN(item.coordinates[1])) continue;
    const key = `${item.name.toLowerCase()}|${(item.countryCode || item.country).toLowerCase()}|${item.coordinates[0].toFixed(1)},${item.coordinates[1].toFixed(1)}`;
    if (!seen.has(key)) {
      seen.add(key);
      merged.push(item);
    }
    if (merged.length >= 10) break;
  }

  if (merged.length > 0) {
    if (searchCache.size > 500) searchCache.clear();
    searchCache.set(qLower, merged);
  }

  return res.json({ places: merged });
}

async function computeRoute(req, res) {
  const { from, to, mode = 'flight' } = req.body || {};

  if (!Array.isArray(from) || from.length !== 2 || !Array.isArray(to) || to.length !== 2) {
    return res.status(400).json({ message: 'Valid [lng, lat] coordinates for from and to are required.' });
  }

  const cacheKey = `${mode}:${from[0].toFixed(4)},${from[1].toFixed(4)}->${to[0].toFixed(4)},${to[1].toFixed(4)}`;
  if (routeCache.has(cacheKey)) {
    return res.json(routeCache.get(cacheKey));
  }

  const straightKm = haversineKm(from, to);

  if (mode === 'flight') {
    const geometry = greatCircleArc(from, to, 72, 0.08);
    const result = {
      mode,
      source: 'great-circle',
      distanceKm: Math.round(straightKm * 10) / 10,
      geometry,
    };
    routeCache.set(cacheKey, result);
    return res.json(result);
  }

  if (mode === 'ship') {
    const geometry = curvedScenicPath(from, to, 56, -0.18);
    const result = {
      mode,
      source: 'maritime-arc',
      distanceKm: polylineDistanceKm(geometry),
      geometry,
    };
    routeCache.set(cacheKey, result);
    return res.json(result);
  }

  if (straightKm < 5500) {
    const osrmProfile = mode === 'bike' ? 'cycling' : mode === 'walk' ? 'foot' : 'driving';
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4500);
      const osrmUrl = `https://router.project-osrm.org/route/v1/${osrmProfile}/${from[0]},${from[1]};${to[0]},${to[1]}?overview=full&geometries=geojson`;
      const response = await fetch(osrmUrl, {
        signal: controller.signal,
        headers: { 'User-Agent': 'TravelDuoStudio/1.0' },
      });
      clearTimeout(timer);

      if (response.ok) {
        const data = await response.json();
        const route = data.routes && data.routes[0];
        if (route && route.geometry && Array.isArray(route.geometry.coordinates) && route.geometry.coordinates.length >= 2) {
          const geometry = downsampleCoords(route.geometry.coordinates, 150);
          const result = {
            mode,
            source: 'osrm',
            distanceKm: Math.round((route.distance / 1000) * 10) / 10,
            geometry,
          };
          if (routeCache.size > 500) routeCache.clear();
          routeCache.set(cacheKey, result);
          return res.json(result);
        }
      }
    } catch {
      // Fall through cleanly to scenic curve
    }
  }

  const geometry = curvedScenicPath(from, to, 56, mode === 'train' ? 0.1 : 0.14);
  const result = {
    mode,
    source: 'curved-fallback',
    distanceKm: polylineDistanceKm(geometry),
    geometry,
  };
  routeCache.set(cacheKey, result);
  return res.json(result);
}

module.exports = { searchPlaces, computeRoute };
