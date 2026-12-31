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

async function searchPlaces(req, res) {
  const rawQuery = (req.query.q || '').trim();
  if (!rawQuery) {
    return res.json({ places: POPULAR_PLACES.slice(0, 12) });
  }

  const qLower = rawQuery.toLowerCase();
  const localMatches = POPULAR_PLACES.filter(
    (p) =>
      p.name.toLowerCase().includes(qLower) ||
      p.country.toLowerCase().includes(qLower) ||
      p.displayName.toLowerCase().includes(qLower)
  ).slice(0, 6);

  if (searchCache.has(qLower)) {
    return res.json({ places: searchCache.get(qLower) });
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);

    const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(rawQuery)}&limit=8&lang=en`;
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'TravelDuoStudio/1.0' },
    });
    clearTimeout(timer);

    if (!response.ok) {
      return res.json({ places: localMatches });
    }

    const data = await response.json();
    const remotePlaces = (data.features || [])
      .filter((f) => f.geometry && Array.isArray(f.geometry.coordinates))
      .map((f) => {
        const props = f.properties || {};
        const name = props.name || props.city || props.town || props.state || props.country || rawQuery;
        const country = props.country || '';
        const countryCode = (props.countrycode || '').toUpperCase();
        const regionParts = [props.state, country].filter((x) => x && x !== name);
        return {
          name,
          country,
          countryCode,
          flag: countryCodeToFlag(countryCode),
          displayName: regionParts.length ? `${name}, ${regionParts.join(', ')}` : name,
          coordinates: [
            Math.round(f.geometry.coordinates[0] * 1e5) / 1e5,
            Math.round(f.geometry.coordinates[1] * 1e5) / 1e5,
          ],
          type: props.osm_value ? props.osm_value.charAt(0).toUpperCase() + props.osm_value.slice(1) : 'Place',
        };
      });

    // Deduplicate local + remote by name+country
    const seen = new Set();
    const merged = [];
    for (const item of [...localMatches, ...remotePlaces]) {
      const key = `${item.name.toLowerCase()}|${(item.countryCode || item.country).toLowerCase()}`;
      if (!seen.has(key)) {
        seen.add(key);
        merged.push(item);
      }
      if (merged.length >= 10) break;
    }

    if (searchCache.size > 400) searchCache.clear();
    searchCache.set(qLower, merged);

    return res.json({ places: merged });
  } catch {
    return res.json({ places: localMatches });
  }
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

  // Flights always use great-circle arcs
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

  // Ships use smooth curved maritime arcs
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

  // Road/rail/bike/walk: try OSRM real routing if distance is reasonable (< 5500 km)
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

  // Graceful fallback scenic curve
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
