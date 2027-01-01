import axios from 'axios';
import { greatCircleArc, curvedScenicPath, polylineCumulativeDistances, haversineKm } from '../engine/geoEngine';

const API_ORIGIN = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

export const api = axios.create({
  baseURL: API_ORIGIN ? `${API_ORIGIN}/api` : '/api',
  withCredentials: true,
  timeout: 25000,
});

// Quietly wake Render backend in the background on app startup so auth/save is snappy
export function warmupBackend() {
  if (!API_ORIGIN) return;
  fetch(`${API_ORIGIN}/api/health`, { mode: 'cors' }).catch(() => {});
}

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('td_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

function codeToFlag(code) {
  if (!code || code.length !== 2) return '📍';
  const upper = code.toUpperCase();
  return String.fromCodePoint(...[...upper].map((c) => 0x1f1e6 - 65 + c.charCodeAt(0)));
}

const QUICK_PLACES = [
  { name: 'New Delhi', country: 'India', countryCode: 'IN', coordinates: [77.209, 28.6139] },
  { name: 'Chandigarh', country: 'India', countryCode: 'IN', coordinates: [76.7794, 30.7333] },
  { name: 'Manali', country: 'India', countryCode: 'IN', coordinates: [77.1892, 32.2432] },
  { name: 'Leh', country: 'India', countryCode: 'IN', coordinates: [77.5771, 34.1526] },
  { name: 'Mumbai', country: 'India', countryCode: 'IN', coordinates: [72.8777, 19.076] },
  { name: 'Goa', country: 'India', countryCode: 'IN', coordinates: [73.8278, 15.4909] },
  { name: 'Port Blair (Andaman)', country: 'India', countryCode: 'IN', coordinates: [92.7265, 11.6234] },
  { name: 'Bengaluru', country: 'India', countryCode: 'IN', coordinates: [77.5946, 12.9716] },
  { name: 'Jaipur', country: 'India', countryCode: 'IN', coordinates: [75.7873, 26.9124] },
  { name: 'Dubai', country: 'United Arab Emirates', countryCode: 'AE', coordinates: [55.2708, 25.2048] },
  { name: 'Doha', country: 'Qatar', countryCode: 'QA', coordinates: [51.531, 25.2854] },
  { name: 'Paris', country: 'France', countryCode: 'FR', coordinates: [2.3522, 48.8566] },
  { name: 'London', country: 'United Kingdom', countryCode: 'GB', coordinates: [-0.1276, 51.5072] },
  { name: 'Tokyo', country: 'Japan', countryCode: 'JP', coordinates: [139.6917, 35.6895] },
  { name: 'Singapore', country: 'Singapore', countryCode: 'SG', coordinates: [103.8198, 1.3521] },
  { name: 'New York', country: 'United States', countryCode: 'US', coordinates: [-74.006, 40.7128] },
].map((p) => ({ ...p, flag: codeToFlag(p.countryCode), displayName: `${p.name}, ${p.country}` }));

async function directGlobalSearch(q) {
  const trimmed = (q || '').trim();
  if (!trimmed) return QUICK_PLACES.slice(0, 10);

  const qLower = trimmed.toLowerCase();
  const local = QUICK_PLACES.filter(
    (p) => p.name.toLowerCase().includes(qLower) || p.country.toLowerCase().includes(qLower)
  );

  const fetchOpenMeteo = async () => {
    try {
      const res = await fetch(
        `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(trimmed)}&count=8&language=en&format=json`
      );
      if (!res.ok) return [];
      const data = await res.json();
      return (data.results || []).map((r) => {
        const code = (r.country_code || '').toUpperCase();
        const region = [r.admin1, r.country].filter((x) => x && x !== r.name).join(', ');
        return {
          name: r.name,
          country: r.country || '',
          countryCode: code,
          flag: codeToFlag(code),
          displayName: region ? `${r.name}, ${region}` : r.name,
          coordinates: [Math.round(r.longitude * 1e5) / 1e5, Math.round(r.latitude * 1e5) / 1e5],
        };
      });
    } catch {
      return [];
    }
  };

  const fetchNominatim = async () => {
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(trimmed)}&format=jsonv2&addressdetails=1&limit=6&accept-language=en`
      );
      if (!res.ok) return [];
      const data = await res.json();
      return (Array.isArray(data) ? data : []).map((r) => {
        const addr = r.address || {};
        const code = (addr.country_code || '').toUpperCase();
        const name = r.name || addr.city || addr.town || addr.village || trimmed;
        const country = addr.country || '';
        const region = [addr.state, country].filter((x) => x && x !== name).join(', ');
        return {
          name,
          country,
          countryCode: code,
          flag: codeToFlag(code),
          displayName: region ? `${name}, ${region}` : r.display_name || name,
          coordinates: [Math.round(parseFloat(r.lon) * 1e5) / 1e5, Math.round(parseFloat(r.lat) * 1e5) / 1e5],
        };
      });
    } catch {
      return [];
    }
  };

  const [meteo, nom] = await Promise.all([fetchOpenMeteo(), fetchNominatim()]);
  const seen = new Set();
  const merged = [];
  for (const item of [...local, ...meteo, ...nom]) {
    if (!item?.coordinates || Number.isNaN(item.coordinates[0])) continue;
    const key = `${item.name.toLowerCase()}|${item.countryCode}|${item.coordinates[0].toFixed(1)},${item.coordinates[1].toFixed(1)}`;
    if (!seen.has(key)) {
      seen.add(key);
      merged.push(item);
    }
    if (merged.length >= 10) break;
  }
  return merged;
}

async function directRouteFallback(from, to, mode) {
  const straightKm = haversineKm(from, to);
  if (mode === 'flight') {
    const geometry = greatCircleArc(from, to, 72, 0.08);
    return { mode, source: 'great-circle', distanceKm: Math.round(straightKm * 10) / 10, geometry };
  }
  if (mode === 'ship') {
    const geometry = curvedScenicPath(from, to, 56, -0.18);
    const cum = polylineCumulativeDistances(geometry);
    return { mode, source: 'maritime', distanceKm: Math.round(cum[cum.length - 1] * 10) / 10, geometry };
  }
  if (straightKm < 5500) {
    try {
      const profile = mode === 'bike' ? 'cycling' : mode === 'walk' ? 'foot' : 'driving';
      const url = `https://router.project-osrm.org/route/v1/${profile}/${from[0]},${from[1]};${to[0]},${to[1]}?overview=full&geometries=geojson`;
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        const coords = data.routes?.[0]?.geometry?.coordinates;
        if (coords && coords.length >= 2) {
          const step = Math.max(1, Math.floor(coords.length / 140));
          const sampled = coords.filter((_, i) => i % step === 0);
          if (sampled[sampled.length - 1] !== coords[coords.length - 1]) sampled.push(coords[coords.length - 1]);
          return {
            mode,
            source: 'osrm-direct',
            distanceKm: Math.round((data.routes[0].distance / 1000) * 10) / 10,
            geometry: sampled,
          };
        }
      }
    } catch {
      // fall through
    }
  }
  const geometry = curvedScenicPath(from, to, 56, 0.12);
  const cum = polylineCumulativeDistances(geometry);
  return { mode, source: 'curved', distanceKm: Math.round(cum[cum.length - 1] * 10) / 10, geometry };
}

export const authApi = {
  register: (data) => api.post('/auth/register', data).then((r) => r.data),
  verifyOtp: (data) => api.post('/auth/verify-otp', data).then((r) => r.data),
  resendOtp: (data) => api.post('/auth/resend-otp', data).then((r) => r.data),
  login: (data) => api.post('/auth/login', data).then((r) => r.data),
  logout: () => api.post('/auth/logout').then((r) => r.data),
  me: () => api.get('/auth/me').then((r) => r.data),
  updateProfile: (data) => api.put('/auth/profile', data).then((r) => r.data),
};

export const geoApi = {
  search: async (q) => {
    try {
      const { data } = await api.get('/geo/search', { params: { q }, timeout: 4500 });
      if (Array.isArray(data?.places) && data.places.length > 0) return data.places;
    } catch {
      // Backend offline or timed out — seamlessly query Open-Meteo & Nominatim directly!
    }
    return directGlobalSearch(q);
  },
  route: async (from, to, mode) => {
    try {
      // Short timeout so Render cold starts never delay route previews — OSRM direct runs immediately!
      const { data } = await api.post('/geo/route', { from, to, mode }, { timeout: 1800 });
      if (data?.geometry?.length >= 2) return data;
    } catch {
      // Backend waking up or offline — seamlessly compute via OSRM / Great Circle directly!
    }
    return directRouteFallback(from, to, mode);
  },
};

export const tripApi = {
  explore: () => api.get('/trips/explore').then((r) => r.data.trips || []),
  mine: () => api.get('/trips').then((r) => r.data.trips || []),
  bySlug: (slug) => api.get(`/trips/share/${slug}`).then((r) => r.data.trip),
  create: (trip) => api.post('/trips', trip).then((r) => r.data.trip),
  update: (id, trip) => api.put(`/trips/${id}`, trip).then((r) => r.data.trip),
  remove: (id) => api.delete(`/trips/${id}`).then((r) => r.data),
  like: (id) => api.post(`/trips/${id}/like`).then((r) => r.data),
  passport: () => api.get('/trips/passport').then((r) => r.data.passport),
};

export const uploadApi = {
  photo: (file) => {
    const fd = new FormData();
    fd.append('photo', file);
    return api
      .post('/uploads/photo', fd, { headers: { 'Content-Type': 'multipart/form-data' } })
      .then((r) => ({
        ...r.data,
        url: r.data?.url && API_ORIGIN && r.data.url.startsWith('/') ? `${API_ORIGIN}${r.data.url}` : r.data?.url,
      }));
  },
};

export const adminApi = {
  login: (data) => api.post('/admin/login', data).then((r) => r.data),
  overview: () => api.get('/admin/overview').then((r) => r.data.overview),
  users: (q = '') => api.get('/admin/users', { params: { q } }).then((r) => r.data.users || []),
  updateUser: (id, patch) => api.patch(`/admin/users/${id}`, patch).then((r) => r.data.user),
  deleteUser: (id) => api.delete(`/admin/users/${id}`).then((r) => r.data),
  trips: (q = '') => api.get('/admin/trips', { params: { q } }).then((r) => r.data.trips || []),
  updateTrip: (id, patch) => api.patch(`/admin/trips/${id}`, patch).then((r) => r.data.trip),
  deleteTrip: (id) => api.delete(`/admin/trips/${id}`).then((r) => r.data),
  notify: (payload) => api.post('/admin/notify', payload).then((r) => r.data),
  notifications: () => api.get('/admin/notifications').then((r) => r.data.notifications || []),
  deleteNotification: (id) => api.delete(`/admin/notifications/${id}`).then((r) => r.data),
};
