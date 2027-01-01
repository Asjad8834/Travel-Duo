const Trip = require('../models/Trip');
const { greatCircleArc, curvedScenicPath, polylineDistanceKm, countryCodeToFlag } = require('./geoMath');

function buildLeg(id, mode, color, from, to, durationSec = 4.5) {
  const geometry =
    mode === 'flight'
      ? greatCircleArc(from, to, 72, 0.08)
      : mode === 'ship'
        ? curvedScenicPath(from, to, 54, -0.18)
        : curvedScenicPath(from, to, 54, 0.12);
  return {
    id,
    mode,
    color,
    distanceKm: polylineDistanceKm(geometry),
    durationSec,
    geometry,
  };
}

function computeTripStats(stops, legs) {
  const totalDistanceKm = Math.round(legs.reduce((sum, l) => sum + (Number(l.distanceKm) || 0), 0));
  const countries = new Set(stops.map((s) => s.countryCode || s.country).filter(Boolean));
  const modesUsed = [...new Set(legs.map((l) => l.mode))];
  return {
    totalDistanceKm,
    countriesCount: countries.size || 1,
    stopsCount: stops.length,
    modesUsed,
  };
}

function getFeaturedSeedTrips() {
  // 1. Himalayan Odyssey (Delhi -> Chandigarh -> Manali -> Leh -> New Delhi)
  const himalayaStops = [
    {
      id: 'stop-del',
      name: 'New Delhi',
      country: 'India',
      countryCode: 'IN',
      flag: countryCodeToFlag('IN'),
      coordinates: [77.209, 28.6139],
      day: 1,
      date: 'Day 1',
      note: 'Early morning coffee & highway rollout on NH44',
      staySeconds: 1.2,
      photos: [],
    },
    {
      id: 'stop-ixc',
      name: 'Chandigarh',
      country: 'India',
      countryCode: 'IN',
      flag: countryCodeToFlag('IN'),
      coordinates: [76.7794, 30.7333],
      day: 1,
      date: 'Day 1',
      note: 'Sukhna Lake sunset pitstop before the hills begin',
      staySeconds: 1.2,
      photos: [],
    },
    {
      id: 'stop-man',
      name: 'Manali',
      country: 'India',
      countryCode: 'IN',
      flag: countryCodeToFlag('IN'),
      coordinates: [77.1892, 32.2432],
      day: 1,
      date: 'Day 1',
      note: 'Pine valleys, riverside cafés & prepping bikes for Atal Tunnel',
      staySeconds: 1.2,
      photos: [],
    },
    {
      id: 'stop-leh',
      name: 'Leh',
      country: 'India',
      countryCode: 'IN',
      flag: countryCodeToFlag('IN'),
      coordinates: [77.5771, 34.1526],
      day: 2,
      date: 'Day 2',
      note: 'Crossing high mountain passes into Ladakh sky',
      staySeconds: 1.4,
      photos: [],
    },
    {
      id: 'stop-del-ret',
      name: 'New Delhi',
      country: 'India',
      countryCode: 'IN',
      flag: countryCodeToFlag('IN'),
      coordinates: [77.209, 28.6139],
      day: 3,
      date: 'Day 3',
      note: 'Window seat over snow-capped Himalayan peaks back home',
      staySeconds: 1.2,
      photos: [],
    },
  ];
  const himalayaLegs = [
    buildLeg('leg-1', 'car', '#f59e0b', himalayaStops[0].coordinates, himalayaStops[1].coordinates, 4),
    buildLeg('leg-2', 'car', '#fb923c', himalayaStops[1].coordinates, himalayaStops[2].coordinates, 4),
    buildLeg('leg-3', 'motorcycle', '#f43f5e', himalayaStops[2].coordinates, himalayaStops[3].coordinates, 4.5),
    buildLeg('leg-4', 'flight', '#38bdf8', himalayaStops[3].coordinates, himalayaStops[4].coordinates, 5),
  ];

  // 2. European Grand Rail & Flight
  const euroStops = [
    {
      id: 'e-lis',
      name: 'Lisbon',
      country: 'Portugal',
      countryCode: 'PT',
      flag: countryCodeToFlag('PT'),
      coordinates: [-9.1393, 38.7223],
      day: 1,
      date: 'Jun 02',
      note: 'Golden hour trams & Atlantic cliffs',
      staySeconds: 1.2,
      photos: [],
    },
    {
      id: 'e-mad',
      name: 'Madrid',
      country: 'Spain',
      countryCode: 'ES',
      flag: countryCodeToFlag('ES'),
      coordinates: [-3.7038, 40.4168],
      day: 1,
      date: 'Jun 05',
      note: 'Tapas at midnight in Retiro',
      staySeconds: 1.2,
      photos: [],
    },
    {
      id: 'e-bcn',
      name: 'Barcelona',
      country: 'Spain',
      countryCode: 'ES',
      flag: countryCodeToFlag('ES'),
      coordinates: [2.1734, 41.3851],
      day: 2,
      date: 'Jun 08',
      note: 'High-speed AVE rail to the Mediterranean',
      staySeconds: 1.2,
      photos: [],
    },
    {
      id: 'e-zrh',
      name: 'Zurich',
      country: 'Switzerland',
      countryCode: 'CH',
      flag: countryCodeToFlag('CH'),
      coordinates: [8.5417, 47.3769],
      day: 3,
      date: 'Jun 11',
      note: 'Alpine lakes & panoramic mountain trains',
      staySeconds: 1.2,
      photos: [],
    },
    {
      id: 'e-mil',
      name: 'Milan',
      country: 'Italy',
      countryCode: 'IT',
      flag: countryCodeToFlag('IT'),
      coordinates: [9.19, 45.4642],
      day: 4,
      date: 'Jun 14',
      note: 'Espresso & Duomo rooftops',
      staySeconds: 1.2,
      photos: [],
    },
  ];
  const euroLegs = [
    buildLeg('e-l1', 'flight', '#38bdf8', euroStops[0].coordinates, euroStops[1].coordinates, 4),
    buildLeg('e-l2', 'train', '#a855f7', euroStops[1].coordinates, euroStops[2].coordinates, 4),
    buildLeg('e-l3', 'flight', '#38bdf8', euroStops[2].coordinates, euroStops[3].coordinates, 4.5),
    buildLeg('e-l4', 'train', '#10b981', euroStops[3].coordinates, euroStops[4].coordinates, 4),
  ];

  // 3. Japan Golden Shinkansen Route
  const japanStops = [
    {
      id: 'j-tok',
      name: 'Tokyo',
      country: 'Japan',
      countryCode: 'JP',
      flag: countryCodeToFlag('JP'),
      coordinates: [139.6917, 35.6895],
      day: 1,
      date: 'Apr 04',
      note: 'Shibuya neon & cherry blossoms',
      staySeconds: 1.2,
      photos: [],
    },
    {
      id: 'j-hak',
      name: 'Hakone',
      country: 'Japan',
      countryCode: 'JP',
      flag: countryCodeToFlag('JP'),
      coordinates: [139.1069, 35.2324],
      day: 1,
      date: 'Apr 07',
      note: 'Mt. Fuji reflection across Lake Ashi',
      staySeconds: 1.2,
      photos: [],
    },
    {
      id: 'j-kyo',
      name: 'Kyoto',
      country: 'Japan',
      countryCode: 'JP',
      flag: countryCodeToFlag('JP'),
      coordinates: [135.7681, 35.0116],
      day: 2,
      date: 'Apr 09',
      note: 'Fushimi Inari torii gates at sunrise',
      staySeconds: 1.2,
      photos: [],
    },
    {
      id: 'j-osa',
      name: 'Osaka',
      country: 'Japan',
      countryCode: 'JP',
      flag: countryCodeToFlag('JP'),
      coordinates: [135.5023, 34.6937],
      day: 3,
      date: 'Apr 12',
      note: 'Dotonbori street food crawl',
      staySeconds: 1.2,
      photos: [],
    },
    {
      id: 'j-hir',
      name: 'Hiroshima',
      country: 'Japan',
      countryCode: 'JP',
      flag: countryCodeToFlag('JP'),
      coordinates: [132.4553, 34.3853],
      day: 4,
      date: 'Apr 14',
      note: 'Ferry across to Miyajima Island',
      staySeconds: 1.2,
      photos: [],
    },
  ];
  const japanLegs = [
    buildLeg('j-l1', 'car', '#f59e0b', japanStops[0].coordinates, japanStops[1].coordinates, 3.8),
    buildLeg('j-l2', 'train', '#ec4899', japanStops[1].coordinates, japanStops[2].coordinates, 4.2),
    buildLeg('j-l3', 'train', '#a855f7', japanStops[2].coordinates, japanStops[3].coordinates, 3.5),
    buildLeg('j-l4', 'ship', '#06b6d4', japanStops[3].coordinates, japanStops[4].coordinates, 4.2),
  ];

  // 4. World Nomad 3D Globe Loop
  const worldStops = [
    {
      id: 'w-del',
      name: 'New Delhi',
      country: 'India',
      countryCode: 'IN',
      flag: countryCodeToFlag('IN'),
      coordinates: [77.209, 28.6139],
      day: 1,
      date: 'Jan',
      note: 'Departure from IGI Terminal 3',
      staySeconds: 1.1,
      photos: [],
    },
    {
      id: 'w-dxb',
      name: 'Dubai',
      country: 'United Arab Emirates',
      countryCode: 'AE',
      flag: countryCodeToFlag('AE'),
      coordinates: [55.2708, 25.2048],
      day: 1,
      date: 'Feb',
      note: 'Desert dunes & skyline lights',
      staySeconds: 1.1,
      photos: [],
    },
    {
      id: 'w-par',
      name: 'Paris',
      country: 'France',
      countryCode: 'FR',
      flag: countryCodeToFlag('FR'),
      coordinates: [2.3522, 48.8566],
      day: 2,
      date: 'Apr',
      note: 'Spring cafés along the Seine',
      staySeconds: 1.1,
      photos: [],
    },
    {
      id: 'w-nyc',
      name: 'New York',
      country: 'United States',
      countryCode: 'US',
      flag: countryCodeToFlag('US'),
      coordinates: [-74.006, 40.7128],
      day: 3,
      date: 'Jul',
      note: 'Transatlantic flight to Manhattan',
      staySeconds: 1.1,
      photos: [],
    },
    {
      id: 'w-tok',
      name: 'Tokyo',
      country: 'Japan',
      countryCode: 'JP',
      flag: countryCodeToFlag('JP'),
      coordinates: [139.6917, 35.6895],
      day: 4,
      date: 'Oct',
      note: 'Crossing the Pacific for autumn in Japan',
      staySeconds: 1.2,
      photos: [],
    },
  ];
  const worldLegs = [
    buildLeg('w-l1', 'flight', '#f59e0b', worldStops[0].coordinates, worldStops[1].coordinates, 4),
    buildLeg('w-l2', 'flight', '#38bdf8', worldStops[1].coordinates, worldStops[2].coordinates, 4.5),
    buildLeg('w-l3', 'flight', '#fb7185', worldStops[2].coordinates, worldStops[3].coordinates, 4.8),
    buildLeg('w-l4', 'flight', '#34d399', worldStops[3].coordinates, worldStops[4].coordinates, 5.2),
  ];

  return [
    {
      title: 'Himalayan Odyssey',
      subtitle: 'Delhi to Ladakh by road, motorcycle & sky',
      slug: 'himalayan-odyssey-delhi-leh',
      ownerName: 'Travel-Duo Originals',
      isPublic: true,
      isFeatured: true,
      coverGradient: 'from-amber-500/30 via-rose-500/20 to-sky-500/30',
      theme: 'alpine',
      projection: 'globe',
      aspectRatio: '9:16',
      cameraMode: 'swoop',
      speed: 1,
      trailStyle: 'neon',
      stops: himalayaStops,
      legs: himalayaLegs,
      stats: computeTripStats(himalayaStops, himalayaLegs),
      likes: 148,
      views: 1920,
    },
    {
      title: 'Iberian & Alpine Rail',
      subtitle: 'Lisbon to Milan across 4 countries',
      slug: 'iberian-alpine-rail-europe',
      ownerName: 'Travel-Duo Originals',
      isPublic: true,
      isFeatured: true,
      coverGradient: 'from-sky-500/30 via-purple-500/20 to-emerald-500/30',
      theme: 'oceanic',
      projection: 'globe',
      aspectRatio: '16:9',
      cameraMode: 'chase',
      speed: 1,
      trailStyle: 'neon',
      stops: euroStops,
      legs: euroLegs,
      stats: computeTripStats(euroStops, euroLegs),
      likes: 112,
      views: 1405,
    },
    {
      title: 'Japan Golden Route',
      subtitle: 'Shinkansen, Fuji views & Seto Inland Sea',
      slug: 'japan-golden-route-shinkansen',
      ownerName: 'Travel-Duo Originals',
      isPublic: true,
      isFeatured: true,
      coverGradient: 'from-pink-500/30 via-violet-500/20 to-cyan-500/30',
      theme: 'midnight',
      projection: 'globe',
      aspectRatio: '9:16',
      cameraMode: 'orbit',
      speed: 1,
      trailStyle: 'neon',
      stops: japanStops,
      legs: japanLegs,
      stats: computeTripStats(japanStops, japanLegs),
      likes: 204,
      views: 2810,
    },
    {
      title: 'Around the World 2026',
      subtitle: '5 continents, 4 flights, one cinematic globe reel',
      slug: 'around-the-world-2026-globe',
      ownerName: 'Travel-Duo Originals',
      isPublic: true,
      isFeatured: true,
      coverGradient: 'from-emerald-500/30 via-sky-500/20 to-amber-500/30',
      theme: 'satellite',
      projection: 'globe',
      aspectRatio: '9:16',
      cameraMode: 'swoop',
      speed: 1,
      trailStyle: 'neon',
      stops: worldStops,
      legs: worldLegs,
      stats: computeTripStats(worldStops, worldLegs),
      likes: 319,
      views: 4320,
    },
  ];
}

async function seedFeaturedTripsIfEmpty() {
  try {
    const count = await Trip.countDocuments({ isFeatured: true });
    if (count > 0) return;
    const seeds = getFeaturedSeedTrips();
    await Trip.insertMany(seeds);
    console.log(`[Seed] Inserted ${seeds.length} featured showcase trips.`);
  } catch (err) {
    console.error('[Seed] Failed to seed featured trips:', err.message);
  }
}

module.exports = { getFeaturedSeedTrips, seedFeaturedTripsIfEmpty, computeTripStats };
