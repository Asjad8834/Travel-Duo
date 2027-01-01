import { create } from 'zustand';
import { geoApi, tripApi } from '../services/api';
import { greatCircleArc, curvedScenicPath, polylineCumulativeDistances, haversineKm } from '../engine/geoEngine';
import { getTransportMeta } from '../engine/transportConfig';

const uid = (prefix = 'id') => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

function fallbackLeg(from, to, mode = 'flight', color) {
  const meta = getTransportMeta(mode);
  const geometry =
    mode === 'flight'
      ? greatCircleArc(from, to, 72, 0.08)
      : mode === 'ship'
        ? curvedScenicPath(from, to, 54, -0.18)
        : curvedScenicPath(from, to, 54, 0.12);
  const cum = polylineCumulativeDistances(geometry);
  return {
    id: uid('leg'),
    mode,
    color: color || meta.defaultColor,
    distanceKm: Math.round(cum[cum.length - 1] * 10) / 10,
    durationSec: 4.2,
    geometry,
  };
}

function smartDefaultMode(from, to, preferredMode) {
  if (preferredMode) return preferredMode;
  const dist = haversineKm(from, to);
  return dist > 750 ? 'flight' : 'car';
}

export function normalizeStopsWithDays(stops = []) {
  let lastDay = 1;
  return stops.map((s, idx) => {
    let dayNum = Number(s.day);
    if (!dayNum || Number.isNaN(dayNum)) {
      const m = typeof s.date === 'string' && s.date.match(/day\s*(\d+)/i);
      dayNum = m ? Number(m[1]) : idx === 0 ? 1 : lastDay;
    }
    dayNum = Math.max(lastDay, dayNum);
    lastDay = dayNum;
    return { ...s, day: dayNum, date: s.date || `Day ${dayNum}` };
  });
}

export function createDefaultHimalayanTrip() {
  const stops = [
    {
      id: 'stop-del',
      name: 'New Delhi',
      country: 'India',
      countryCode: 'IN',
      flag: '🇮🇳',
      coordinates: [77.209, 28.6139],
      day: 1,
      date: 'Day 1',
      note: 'Morning coffee & rolling out onto NH44',
      staySeconds: 1.1,
      photos: [],
    },
    {
      id: 'stop-ixc',
      name: 'Chandigarh',
      country: 'India',
      countryCode: 'IN',
      flag: '🇮🇳',
      coordinates: [76.7794, 30.7333],
      day: 1,
      date: 'Day 1',
      note: 'Sukhna Lake pitstop before heading up the hills',
      staySeconds: 1.2,
      photos: [],
    },
    {
      id: 'stop-man',
      name: 'Manali',
      country: 'India',
      countryCode: 'IN',
      flag: '🇮🇳',
      coordinates: [77.1892, 32.2432],
      day: 1,
      date: 'Day 1',
      note: 'Overnight in pine valleys before the Ladakh ride',
      staySeconds: 1.3,
      photos: [],
    },
    {
      id: 'stop-leh',
      name: 'Leh',
      country: 'India',
      countryCode: 'IN',
      flag: '🇮🇳',
      coordinates: [77.5771, 34.1526],
      day: 2,
      date: 'Day 2',
      note: 'Crossing high Himalayan passes into Ladakh sky',
      staySeconds: 1.4,
      photos: [],
    },
    {
      id: 'stop-del-ret',
      name: 'New Delhi',
      country: 'India',
      countryCode: 'IN',
      flag: '🇮🇳',
      coordinates: [77.209, 28.6139],
      day: 3,
      date: 'Day 3',
      note: 'Window seat over snow-capped peaks back home',
      staySeconds: 1.2,
      photos: [],
    },
  ];

  const legs = [
    fallbackLeg(stops[0].coordinates, stops[1].coordinates, 'car', '#f59e0b'),
    fallbackLeg(stops[1].coordinates, stops[2].coordinates, 'car', '#fb923c'),
    fallbackLeg(stops[2].coordinates, stops[3].coordinates, 'motorcycle', '#f43f5e'),
    fallbackLeg(stops[3].coordinates, stops[4].coordinates, 'flight', '#38bdf8'),
  ];

  return {
    _id: null,
    slug: null,
    title: 'Himalayan Odyssey',
    subtitle: '3-Day Journey: Delhi → Chandigarh → Manali → Leh',
    isPublic: true,
    theme: 'midnight',
    projection: 'globe',
    aspectRatio: '9:16',
    cameraMode: 'swoop',
    zoomOffset: 0,
    dynamicZoom: false,
    lightingMood: 'golden',
    speed: 1,
    trailStyle: 'neon',
    show3dBuildings: true,
    showCountrySpotlight: true,
    showSkyArcs: true,
    showClouds: true,
    showHud: true,
    showOutro: false,
    showPhotos: true,
    showDistancePill: true,
    showSafeZones: false,
    unit: 'km',
    audioTrack: 'horizon',
    audioVolume: 0.8,
    customAudioStart: 0,
    exportQuality: '1080p',
    exportFps: 60,
    stops,
    legs,
  };
}

export const useTripStore = create((set, get) => ({
  trip: createDefaultHimalayanTrip(),
  tripLoadNonce: 0,
  activeTab: 'route',
  clickToAddMode: false,
  isRouting: false,
  saving: false,
  toast: null,

  // Playback & Recording state
  isPlaying: false,
  currentTime: 0,
  totalDuration: 0,
  isRecording: false,
  recordTrigger: 0,
  recordedVideo: null,
  exportModalOpen: false,
  customAudioMeta: null,

  showToast: (message, type = 'info') => {
    set({ toast: { message, type, id: Date.now() } });
    setTimeout(() => {
      set((s) => (s.toast?.message === message ? { toast: null } : s));
    }, 3400);
  },

  setActiveTab: (tab) => set({ activeTab: tab }),
  setClickToAddMode: (val) => set({ clickToAddMode: val }),
  setIsPlaying: (val) => set({ isPlaying: val }),
  setCurrentTime: (t) => set({ currentTime: t }),
  setTotalDuration: (d) => set({ totalDuration: d }),
  setIsRecording: (val) => set({ isRecording: val }),
  setRecordedVideo: (vid) => set({ recordedVideo: vid }),
  setExportModalOpen: (open) => set({ exportModalOpen: open }),
  setCustomAudioMeta: (meta) => set({ customAudioMeta: meta }),

  triggerRecordReel: () => {
    const prev = get().recordedVideo;
    if (prev?.url) URL.revokeObjectURL(prev.url);
    set((s) => ({
      recordedVideo: null,
      exportModalOpen: true,
      currentTime: 0,
      isPlaying: false,
      isRecording: true,
      recordTrigger: s.recordTrigger + 1,
    }));
  },

  updateTripField: (key, value) =>
    set((s) => ({
      trip: { ...s.trip, [key]: value },
    })),

  loadTrip: (incoming) => {
    const normalizedStops = normalizeStopsWithDays(incoming.stops || []);
    set((s) => ({
      trip: {
        ...createDefaultHimalayanTrip(),
        ...incoming,
        stops: normalizedStops,
        showSafeZones: false,
      },
      tripLoadNonce: s.tripLoadNonce + 1,
      isPlaying: false,
      currentTime: 0,
    }));
  },

  newBlankTrip: () => {
    set((s) => ({
      trip: {
        ...createDefaultHimalayanTrip(),
        _id: null,
        slug: null,
        title: 'My Road & Flight Trip',
        subtitle: '',
        theme: 'midnight',
        stops: [
          {
            id: uid('stop'),
            name: 'New Delhi',
            country: 'India',
            countryCode: 'IN',
            flag: '🇮🇳',
            coordinates: [77.209, 28.6139],
            day: 1,
            date: 'Day 1',
            note: '',
            staySeconds: 1.1,
            photos: [],
          },
          {
            id: uid('stop'),
            name: 'Chandigarh',
            country: 'India',
            countryCode: 'IN',
            flag: '🇮🇳',
            coordinates: [76.7794, 30.7333],
            day: 1,
            date: 'Day 1',
            note: '',
            staySeconds: 1.2,
            photos: [],
          },
        ],
        legs: [fallbackLeg([77.209, 28.6139], [76.7794, 30.7333], 'car', '#f59e0b')],
      },
      tripLoadNonce: s.tripLoadNonce + 1,
      isPlaying: false,
      currentTime: 0,
    }));
    get().refreshLegRoute(0);
  },

  hydrateAllRoutes: async () => {
    const { trip } = get();
    if (!trip.stops || trip.stops.length < 2) return;
    set({ isRouting: true });
    try {
      const updatedLegs = await Promise.all(
        trip.legs.map(async (leg, idx) => {
          const from = trip.stops[idx]?.coordinates;
          const to = trip.stops[idx + 1]?.coordinates;
          if (!from || !to) return leg;
          if (leg.mode === 'flight' || leg.mode === 'ship') return leg;
          try {
            const res = await geoApi.route(from, to, leg.mode);
            return {
              ...leg,
              geometry: res.geometry || leg.geometry,
              distanceKm: res.distanceKm || leg.distanceKm,
            };
          } catch {
            return leg;
          }
        })
      );
      set((s) => ({ trip: { ...s.trip, legs: updatedLegs }, isRouting: false }));
    } catch {
      set({ isRouting: false });
    }
  },

  refreshLegRoute: async (legIndex) => {
    const { trip } = get();
    if (legIndex < 0 || legIndex >= trip.legs.length) return;
    const from = trip.stops[legIndex]?.coordinates;
    const to = trip.stops[legIndex + 1]?.coordinates;
    const leg = trip.legs[legIndex];
    if (!from || !to || !leg) return;

    set({ isRouting: true });
    try {
      const res = await geoApi.route(from, to, leg.mode);
      set((s) => {
        const nextLegs = [...s.trip.legs];
        if (nextLegs[legIndex]) {
          nextLegs[legIndex] = {
            ...nextLegs[legIndex],
            geometry: res.geometry,
            distanceKm: res.distanceKm,
          };
        }
        return { trip: { ...s.trip, legs: nextLegs }, isRouting: false };
      });
    } catch {
      const fb = fallbackLeg(from, to, leg.mode, leg.color);
      set((s) => {
        const nextLegs = [...s.trip.legs];
        if (nextLegs[legIndex]) {
          nextLegs[legIndex] = {
            ...nextLegs[legIndex],
            geometry: fb.geometry,
            distanceKm: fb.distanceKm,
          };
        }
        return { trip: { ...s.trip, legs: nextLegs }, isRouting: false };
      });
    }
  },

  /**
   * Replace an existing stop's real location (from PlaceSearchInput) and auto-recalculate connected legs!
   */
  replaceStopPlace: async (stopIndex, place) => {
    const { trip } = get();
    const stops = [...trip.stops];
    if (!stops[stopIndex]) return;

    stops[stopIndex] = {
      ...stops[stopIndex],
      name: place.name,
      country: place.country || '',
      countryCode: place.countryCode || '',
      flag: place.flag || '📍',
      coordinates: place.coordinates,
    };

    const legs = [...trip.legs];
    if (stopIndex > 0 && legs[stopIndex - 1]) {
      const prevCoord = stops[stopIndex - 1].coordinates;
      const mode = legs[stopIndex - 1].mode;
      legs[stopIndex - 1] = {
        ...legs[stopIndex - 1],
        ...fallbackLeg(prevCoord, place.coordinates, mode, legs[stopIndex - 1].color),
        id: legs[stopIndex - 1].id,
      };
    }
    if (stopIndex < stops.length - 1 && legs[stopIndex]) {
      const nextCoord = stops[stopIndex + 1].coordinates;
      const mode = legs[stopIndex].mode;
      legs[stopIndex] = {
        ...legs[stopIndex],
        ...fallbackLeg(place.coordinates, nextCoord, mode, legs[stopIndex].color),
        id: legs[stopIndex].id,
      };
    }

    set({ trip: { ...trip, stops, legs }, isPlaying: false, currentTime: 0 });

    const tasks = [];
    if (stopIndex > 0) tasks.push(get().refreshLegRoute(stopIndex - 1));
    if (stopIndex < stops.length - 1) tasks.push(get().refreshLegRoute(stopIndex));
    await Promise.all(tasks);
  },

  /**
   * Add a new stop at the end of a specific Day (e.g., adding another destination inside Day 1 or starting Day 2).
   */
  addStopToDay: async (dayNum, place, preferredMode) => {
    const { trip } = get();
    const stops = [...trip.stops];
    const legs = [...trip.legs];

    // Find insertion index: right after the last stop belonging to <= dayNum
    let insertIdx = stops.length;
    for (let i = 0; i < stops.length; i++) {
      if ((stops[i].day || 1) > dayNum) {
        insertIdx = i;
        break;
      }
    }

    const newStop = {
      id: uid('stop'),
      name: place.name,
      country: place.country || '',
      countryCode: place.countryCode || '',
      flag: place.flag || '📍',
      coordinates: place.coordinates,
      day: dayNum,
      date: `Day ${dayNum}`,
      note: '',
      staySeconds: 1.2,
      photos: [],
    };

    stops.splice(insertIdx, 0, newStop);

    // Rebuild legs smoothly around insertIdx
    const nextLegs = [];
    for (let i = 0; i < stops.length - 1; i++) {
      if (i === insertIdx - 1) {
        const mode = smartDefaultMode(stops[i].coordinates, stops[i + 1].coordinates, preferredMode);
        nextLegs.push(fallbackLeg(stops[i].coordinates, stops[i + 1].coordinates, mode));
      } else if (i === insertIdx) {
        const existing = legs[insertIdx - 1];
        const mode = existing?.mode || smartDefaultMode(stops[i].coordinates, stops[i + 1].coordinates);
        nextLegs.push(fallbackLeg(stops[i].coordinates, stops[i + 1].coordinates, mode, existing?.color));
      } else if (i < insertIdx - 1) {
        nextLegs.push(legs[i]);
      } else {
        nextLegs.push(legs[i - 1]);
      }
    }

    set({ trip: { ...trip, stops, legs: nextLegs }, isPlaying: false, currentTime: 0 });

    const refresh = [];
    if (insertIdx - 1 >= 0) refresh.push(get().refreshLegRoute(insertIdx - 1));
    if (insertIdx < nextLegs.length) refresh.push(get().refreshLegRoute(insertIdx));
    await Promise.all(refresh);
  },

  addStop: async (place, mode) => {
    const { trip } = get();
    const maxDay = Math.max(1, ...trip.stops.map((s) => s.day || 1));
    await get().addStopToDay(maxDay, place, mode);
  },

  updateStop: (stopIndex, patch) =>
    set((s) => {
      const stops = [...s.trip.stops];
      if (!stops[stopIndex]) return s;
      stops[stopIndex] = { ...stops[stopIndex], ...patch };
      return { trip: { ...s.trip, stops } };
    }),

  addStopPhoto: (stopIndex, photo) =>
    set((s) => {
      const stops = [...s.trip.stops];
      if (!stops[stopIndex]) return s;
      stops[stopIndex] = {
        ...stops[stopIndex],
        photos: [...(stops[stopIndex].photos || []), photo],
      };
      return { trip: { ...s.trip, stops } };
    }),

  removeStopPhoto: (stopIndex, photoIdx) =>
    set((s) => {
      const stops = [...s.trip.stops];
      if (!stops[stopIndex]) return s;
      stops[stopIndex] = {
        ...stops[stopIndex],
        photos: (stops[stopIndex].photos || []).filter((_, i) => i !== photoIdx),
      };
      return { trip: { ...s.trip, stops } };
    }),

  removeStop: async (stopIndex) => {
    const { trip } = get();
    if (trip.stops.length <= 2) {
      get().showToast('A journey needs at least 2 stops (Start & Destination).', 'error');
      return;
    }
    const nextStops = trip.stops.filter((_, i) => i !== stopIndex);
    // Compact day numbering if a middle day became empty
    const uniqueDays = [...new Set(nextStops.map((s) => s.day || 1))].sort((a, b) => a - b);
    const dayMap = new Map(uniqueDays.map((d, idx) => [d, idx + 1]));
    const compactedStops = nextStops.map((s) => {
      const nd = dayMap.get(s.day || 1) || 1;
      return { ...s, day: nd, date: `Day ${nd}` };
    });

    const nextLegs = [];
    for (let i = 0; i < compactedStops.length - 1; i++) {
      const existing = trip.legs[i] || trip.legs[i + 1];
      const mode = existing?.mode || 'flight';
      const color = existing?.color || getTransportMeta(mode).defaultColor;
      nextLegs.push(fallbackLeg(compactedStops[i].coordinates, compactedStops[i + 1].coordinates, mode, color));
    }
    set({ trip: { ...trip, stops: compactedStops, legs: nextLegs }, isPlaying: false, currentTime: 0 });
    await get().hydrateAllRoutes();
  },

  removeDay: async (dayNum) => {
    const { trip } = get();
    const remaining = trip.stops.filter((s) => (s.day || 1) !== dayNum);
    if (remaining.length < 2) {
      get().showToast('A trip needs at least 2 stops.', 'error');
      return;
    }
    const uniqueDays = [...new Set(remaining.map((s) => s.day || 1))].sort((a, b) => a - b);
    const dayMap = new Map(uniqueDays.map((d, idx) => [d, idx + 1]));
    const compactedStops = remaining.map((s) => {
      const nd = dayMap.get(s.day || 1) || 1;
      return { ...s, day: nd, date: `Day ${nd}` };
    });
    const nextLegs = compactedStops.slice(0, -1).map((st, idx) => {
      const old = trip.legs[idx];
      return fallbackLeg(st.coordinates, compactedStops[idx + 1].coordinates, old?.mode || 'flight', old?.color);
    });
    set({ trip: { ...trip, stops: compactedStops, legs: nextLegs }, isPlaying: false, currentTime: 0 });
    await get().hydrateAllRoutes();
  },

  reverseRoute: async () => {
    const { trip } = get();
    const maxDay = Math.max(1, ...(trip.stops || []).map((s) => s.day || 1));
    const nextStops = [...trip.stops].reverse().map((s) => {
      const mirroredDay = Math.max(1, maxDay - (s.day || 1) + 1);
      return { ...s, day: mirroredDay, date: `Day ${mirroredDay}` };
    });
    const nextLegs = [...trip.legs].reverse().map((leg, i) => ({
      ...leg,
      geometry: [...(leg.geometry || [])].reverse(),
      id: uid('leg') + i,
    }));
    set({ trip: { ...trip, stops: nextStops, legs: nextLegs }, isPlaying: false, currentTime: 0 });
  },

  updateLeg: async (legIndex, patch) => {
    const { trip } = get();
    const prevLeg = trip.legs[legIndex];
    if (!prevLeg) return;
    const modeChanged = patch.mode && patch.mode !== prevLeg.mode;
    const nextLegs = [...trip.legs];
    nextLegs[legIndex] = {
      ...prevLeg,
      ...patch,
      color: patch.color || (modeChanged ? getTransportMeta(patch.mode).defaultColor : prevLeg.color),
    };
    set({ trip: { ...trip, legs: nextLegs } });
    if (modeChanged) {
      await get().refreshLegRoute(legIndex);
    }
  },

  saveTripToCloud: async () => {
    const { trip } = get();
    set({ saving: true });
    try {
      let saved;
      if (trip._id) {
        saved = await tripApi.update(trip._id, trip);
      } else {
        saved = await tripApi.create(trip);
      }
      set({ trip: { ...trip, _id: saved._id, slug: saved.slug, stats: saved.stats }, saving: false });
      get().showToast('Trip saved to cloud!', 'success');
      return saved;
    } catch (err) {
      set({ saving: false });
      get().showToast(err.response?.data?.message || 'Sign in to save trips to your account.', 'error');
      return null;
    }
  },
}));
