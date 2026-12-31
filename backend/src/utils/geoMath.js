const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;
const EARTH_RADIUS_KM = 6371;

function countryCodeToFlag(code) {
  if (!code || typeof code !== 'string' || code.length !== 2) return '📍';
  const upper = code.toUpperCase();
  return String.fromCodePoint(...[...upper].map((c) => 0x1f1e6 - 65 + c.charCodeAt(0)));
}

function haversineKm([lng1, lat1], [lng2, lat2]) {
  const dLat = (lat2 - lat1) * DEG2RAD;
  const dLng = (lng2 - lng1) * DEG2RAD;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * DEG2RAD) * Math.cos(lat2 * DEG2RAD) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(a)));
}

function polylineDistanceKm(coords) {
  if (!coords || coords.length < 2) return 0;
  let total = 0;
  for (let i = 1; i < coords.length; i++) {
    total += haversineKm(coords[i - 1], coords[i]);
  }
  return Math.round(total * 10) / 10;
}

/**
 * Generates a smooth spherical great-circle path between two [lng, lat] points,
 * with an optional gentle artistic bow on shorter flights so paths feel cinematic.
 */
function greatCircleArc(from, to, steps = 64, bowFactor = 0.08) {
  const [lng1, lat1] = from;
  const [lng2, lat2] = to;

  const p1 = [
    Math.cos(lat1 * DEG2RAD) * Math.cos(lng1 * DEG2RAD),
    Math.cos(lat1 * DEG2RAD) * Math.sin(lng1 * DEG2RAD),
    Math.sin(lat1 * DEG2RAD),
  ];
  const p2 = [
    Math.cos(lat2 * DEG2RAD) * Math.cos(lng2 * DEG2RAD),
    Math.cos(lat2 * DEG2RAD) * Math.sin(lng2 * DEG2RAD),
    Math.sin(lat2 * DEG2RAD),
  ];

  const dot = Math.max(-1, Math.min(1, p1[0] * p2[0] + p1[1] * p2[1] + p1[2] * p2[2]));
  const omega = Math.acos(dot);

  if (omega < 1e-5) {
    return [from, to];
  }

  const distKm = omega * EARTH_RADIUS_KM;
  // Subtle lateral curve only for short/medium hops (< 2500km); long-haul already arcs on globe!
  const appliedBow = distKm < 2500 ? bowFactor : 0;
  const dx = lng2 - lng1;
  const dy = lat2 - lat1;
  const perpLng = -dy * appliedBow;
  const perpLat = dx * appliedBow;

  const sinOmega = Math.sin(omega);
  const coords = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = Math.sin((1 - t) * omega) / sinOmega;
    const b = Math.sin(t * omega) / sinOmega;
    const x = a * p1[0] + b * p2[0];
    const y = a * p1[1] + b * p2[1];
    const z = a * p1[2] + b * p2[2];

    const lat = Math.atan2(z, Math.sqrt(x * x + y * y)) * RAD2DEG;
    const lng = Math.atan2(y, x) * RAD2DEG;
    const bow = Math.sin(Math.PI * t);

    coords.push([
      Math.round((lng + perpLng * bow) * 1e5) / 1e5,
      Math.round(Math.max(-85, Math.min(85, lat + perpLat * bow)) * 1e5) / 1e5,
    ]);
  }
  return coords;
}

/**
 * Generates a realistic scenic curved polyline (used for ships, trains, or offline road fallback).
 */
function curvedScenicPath(from, to, steps = 48, curvature = 0.14) {
  const [lng1, lat1] = from;
  const [lng2, lat2] = to;
  const midLng = (lng1 + lng2) / 2;
  const midLat = (lat1 + lat2) / 2;
  const dx = lng2 - lng1;
  const dy = lat2 - lat1;
  const ctrlLng = midLng - dy * curvature;
  const ctrlLat = midLat + dx * curvature;

  const coords = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const inv = 1 - t;
    const lng = inv * inv * lng1 + 2 * inv * t * ctrlLng + t * t * lng2;
    const lat = inv * inv * lat1 + 2 * inv * t * ctrlLat + t * t * lat2;
    coords.push([Math.round(lng * 1e5) / 1e5, Math.round(lat * 1e5) / 1e5]);
  }
  return coords;
}

const POPULAR_PLACES = [
  // India
  { name: 'New Delhi', country: 'India', countryCode: 'IN', coordinates: [77.209, 28.6139], type: 'City' },
  { name: 'Chandigarh', country: 'India', countryCode: 'IN', coordinates: [76.7794, 30.7333], type: 'City' },
  { name: 'Manali', country: 'India', countryCode: 'IN', coordinates: [77.1892, 32.2432], type: 'Town' },
  { name: 'Leh', country: 'India', countryCode: 'IN', coordinates: [77.5771, 34.1526], type: 'Town' },
  { name: 'Shimla', country: 'India', countryCode: 'IN', coordinates: [77.1734, 31.1048], type: 'City' },
  { name: 'Srinagar', country: 'India', countryCode: 'IN', coordinates: [74.7973, 34.0837], type: 'City' },
  { name: 'Mumbai', country: 'India', countryCode: 'IN', coordinates: [72.8777, 19.076], type: 'City' },
  { name: 'Goa', country: 'India', countryCode: 'IN', coordinates: [73.8278, 15.4909], type: 'Region' },
  { name: 'Bengaluru', country: 'India', countryCode: 'IN', coordinates: [77.5946, 12.9716], type: 'City' },
  { name: 'Jaipur', country: 'India', countryCode: 'IN', coordinates: [75.7873, 26.9124], type: 'City' },
  { name: 'Udaipur', country: 'India', countryCode: 'IN', coordinates: [73.7125, 24.5854], type: 'City' },
  { name: 'Agra', country: 'India', countryCode: 'IN', coordinates: [78.0081, 27.1767], type: 'City' },
  { name: 'Rishikesh', country: 'India', countryCode: 'IN', coordinates: [78.2676, 30.0869], type: 'City' },
  { name: 'Varanasi', country: 'India', countryCode: 'IN', coordinates: [82.9739, 25.3176], type: 'City' },
  { name: 'Amritsar', country: 'India', countryCode: 'IN', coordinates: [74.8723, 31.634], type: 'City' },
  { name: 'Kolkata', country: 'India', countryCode: 'IN', coordinates: [88.3639, 22.5726], type: 'City' },
  { name: 'Chennai', country: 'India', countryCode: 'IN', coordinates: [80.2707, 13.0827], type: 'City' },
  { name: 'Hyderabad', country: 'India', countryCode: 'IN', coordinates: [78.4867, 17.385], type: 'City' },
  { name: 'Kochi', country: 'India', countryCode: 'IN', coordinates: [76.2673, 9.9312], type: 'City' },
  { name: 'Munnar', country: 'India', countryCode: 'IN', coordinates: [77.0595, 10.0889], type: 'Town' },
  { name: 'Pune', country: 'India', countryCode: 'IN', coordinates: [73.8567, 18.5204], type: 'City' },
  { name: 'Darjeeling', country: 'India', countryCode: 'IN', coordinates: [88.2627, 27.036], type: 'Town' },
  { name: 'Spiti Valley', country: 'India', countryCode: 'IN', coordinates: [78.0349, 32.2461], type: 'Valley' },
  // Europe
  { name: 'Lisbon', country: 'Portugal', countryCode: 'PT', coordinates: [-9.1393, 38.7223], type: 'City' },
  { name: 'Madrid', country: 'Spain', countryCode: 'ES', coordinates: [-3.7038, 40.4168], type: 'City' },
  { name: 'Barcelona', country: 'Spain', countryCode: 'ES', coordinates: [2.1734, 41.3851], type: 'City' },
  { name: 'Paris', country: 'France', countryCode: 'FR', coordinates: [2.3522, 48.8566], type: 'City' },
  { name: 'London', country: 'United Kingdom', countryCode: 'GB', coordinates: [-0.1276, 51.5072], type: 'City' },
  { name: 'Zurich', country: 'Switzerland', countryCode: 'CH', coordinates: [8.5417, 47.3769], type: 'City' },
  { name: 'Interlaken', country: 'Switzerland', countryCode: 'CH', coordinates: [7.8632, 46.6863], type: 'Town' },
  { name: 'Milan', country: 'Italy', countryCode: 'IT', coordinates: [9.19, 45.4642], type: 'City' },
  { name: 'Rome', country: 'Italy', countryCode: 'IT', coordinates: [12.4964, 41.9028], type: 'City' },
  { name: 'Venice', country: 'Italy', countryCode: 'IT', coordinates: [12.3155, 45.4408], type: 'City' },
  { name: 'Amsterdam', country: 'Netherlands', countryCode: 'NL', coordinates: [4.9041, 52.3676], type: 'City' },
  { name: 'Berlin', country: 'Germany', countryCode: 'DE', coordinates: [13.405, 52.52], type: 'City' },
  { name: 'Munich', country: 'Germany', countryCode: 'DE', coordinates: [11.582, 48.1351], type: 'City' },
  { name: 'Prague', country: 'Czechia', countryCode: 'CZ', coordinates: [14.4378, 50.0755], type: 'City' },
  { name: 'Vienna', country: 'Austria', countryCode: 'AT', coordinates: [16.3738, 48.2082], type: 'City' },
  { name: 'Santorini', country: 'Greece', countryCode: 'GR', coordinates: [25.4615, 36.3932], type: 'Island' },
  { name: 'Athens', country: 'Greece', countryCode: 'GR', coordinates: [23.7275, 37.9838], type: 'City' },
  { name: 'Reykjavik', country: 'Iceland', countryCode: 'IS', coordinates: [-21.9426, 64.1466], type: 'City' },
  { name: 'Istanbul', country: 'Turkey', countryCode: 'TR', coordinates: [28.9784, 41.0082], type: 'City' },
  // Asia & Middle East
  { name: 'Dubai', country: 'United Arab Emirates', countryCode: 'AE', coordinates: [55.2708, 25.2048], type: 'City' },
  { name: 'Doha', country: 'Qatar', countryCode: 'QA', coordinates: [51.531, 25.2854], type: 'City' },
  { name: 'Singapore', country: 'Singapore', countryCode: 'SG', coordinates: [103.8198, 1.3521], type: 'City' },
  { name: 'Bangkok', country: 'Thailand', countryCode: 'TH', coordinates: [100.5018, 13.7563], type: 'City' },
  { name: 'Phuket', country: 'Thailand', countryCode: 'TH', coordinates: [98.3923, 7.8804], type: 'Island' },
  { name: 'Bali', country: 'Indonesia', countryCode: 'ID', coordinates: [115.1889, -8.4095], type: 'Island' },
  { name: 'Tokyo', country: 'Japan', countryCode: 'JP', coordinates: [139.6917, 35.6895], type: 'City' },
  { name: 'Hakone', country: 'Japan', countryCode: 'JP', coordinates: [139.1069, 35.2324], type: 'Town' },
  { name: 'Kyoto', country: 'Japan', countryCode: 'JP', coordinates: [135.7681, 35.0116], type: 'City' },
  { name: 'Osaka', country: 'Japan', countryCode: 'JP', coordinates: [135.5023, 34.6937], type: 'City' },
  { name: 'Hiroshima', country: 'Japan', countryCode: 'JP', coordinates: [132.4553, 34.3853], type: 'City' },
  { name: 'Seoul', country: 'South Korea', countryCode: 'KR', coordinates: [126.978, 37.5665], type: 'City' },
  { name: 'Hong Kong', country: 'China', countryCode: 'HK', coordinates: [114.1694, 22.3193], type: 'City' },
  { name: 'Hanoi', country: 'Vietnam', countryCode: 'VN', coordinates: [105.8342, 21.0278], type: 'City' },
  { name: 'Kathmandu', country: 'Nepal', countryCode: 'NP', coordinates: [85.324, 27.7172], type: 'City' },
  { name: 'Maldives', country: 'Maldives', countryCode: 'MV', coordinates: [73.5093, 4.1755], type: 'Island' },
  // Americas, Africa, Oceania
  { name: 'New York', country: 'United States', countryCode: 'US', coordinates: [-74.006, 40.7128], type: 'City' },
  { name: 'San Francisco', country: 'United States', countryCode: 'US', coordinates: [-122.4194, 37.7749], type: 'City' },
  { name: 'Los Angeles', country: 'United States', countryCode: 'US', coordinates: [-118.2437, 34.0522], type: 'City' },
  { name: 'Las Vegas', country: 'United States', countryCode: 'US', coordinates: [-115.1398, 36.1699], type: 'City' },
  { name: 'Miami', country: 'United States', countryCode: 'US', coordinates: [-80.1918, 25.7617], type: 'City' },
  { name: 'Toronto', country: 'Canada', countryCode: 'CA', coordinates: [-79.3832, 43.6532], type: 'City' },
  { name: 'Vancouver', country: 'Canada', countryCode: 'CA', coordinates: [-123.1207, 49.2827], type: 'City' },
  { name: 'Cancun', country: 'Mexico', countryCode: 'MX', coordinates: [-86.8515, 21.1619], type: 'City' },
  { name: 'Rio de Janeiro', country: 'Brazil', countryCode: 'BR', coordinates: [-43.1729, -22.9068], type: 'City' },
  { name: 'Sydney', country: 'Australia', countryCode: 'AU', coordinates: [151.2093, -33.8688], type: 'City' },
  { name: 'Melbourne', country: 'Australia', countryCode: 'AU', coordinates: [144.9631, -37.8136], type: 'City' },
  { name: 'Queenstown', country: 'New Zealand', countryCode: 'NZ', coordinates: [168.6626, -45.0312], type: 'Town' },
  { name: 'Cape Town', country: 'South Africa', countryCode: 'ZA', coordinates: [18.4241, -33.9249], type: 'City' },
  { name: 'Cairo', country: 'Egypt', countryCode: 'EG', coordinates: [31.2357, 30.0444], type: 'City' },
].map((p) => ({
  ...p,
  flag: countryCodeToFlag(p.countryCode),
  displayName: `${p.name}, ${p.country}`,
}));

module.exports = {
  countryCodeToFlag,
  haversineKm,
  polylineDistanceKm,
  greatCircleArc,
  curvedScenicPath,
  POPULAR_PLACES,
};
