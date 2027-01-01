const crypto = require('crypto');
const Trip = require('../models/Trip');
const { getDBStatus } = require('../config/db');
const { getFeaturedSeedTrips, computeTripStats } = require('../utils/seedTrips');

function makeSlug(title) {
  const base = (title || 'my-trip')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 42);
  const suffix = crypto.randomBytes(3).toString('hex');
  return `${base || 'journey'}-${suffix}`;
}

async function getExploreTrips(_req, res) {
  if (!getDBStatus().connected) {
    return res.json({ trips: getFeaturedSeedTrips() });
  }
  try {
    const trips = await Trip.find({ isPublic: true })
      .sort({ isFeatured: -1, likes: -1, createdAt: -1 })
      .limit(24)
      .lean();
    if (!trips.length) {
      return res.json({ trips: getFeaturedSeedTrips() });
    }
    return res.json({ trips });
  } catch (err) {
    console.error('[Trips] explore error:', err.message);
    return res.json({ trips: getFeaturedSeedTrips() });
  }
}

async function getMyTrips(req, res) {
  try {
    const trips = await Trip.find({ owner: req.user._id }).sort({ updatedAt: -1 }).lean();
    return res.json({ trips });
  } catch (err) {
    return res.status(500).json({ message: 'Failed to load your trips.' });
  }
}

async function getTripBySlug(req, res) {
  const { slug } = req.params;
  if (!getDBStatus().connected) {
    const fallback = getFeaturedSeedTrips().find((t) => t.slug === slug);
    if (!fallback) return res.status(404).json({ message: 'Trip not found.' });
    return res.json({ trip: fallback });
  }
  try {
    const trip = await Trip.findOneAndUpdate({ slug }, { $inc: { views: 1 } }, { new: true }).lean();
    if (!trip) return res.status(404).json({ message: 'Trip not found.' });
    return res.json({ trip });
  } catch {
    return res.status(500).json({ message: 'Failed to load trip.' });
  }
}

async function createTrip(req, res) {
  try {
    const payload = req.body || {};
    const stops = Array.isArray(payload.stops) ? payload.stops : [];
    const legs = Array.isArray(payload.legs) ? payload.legs : [];

    if (!payload.title || stops.length < 2) {
      return res.status(400).json({ message: 'Trip title and at least 2 stops are required.' });
    }

    const trip = await Trip.create({
      owner: req.user._id,
      ownerName: req.user.name,
      title: payload.title.trim(),
      subtitle: (payload.subtitle || '').trim(),
      slug: makeSlug(payload.title),
      isPublic: payload.isPublic !== false,
      theme: payload.theme || 'midnight',
      projection: payload.projection || 'globe',
      aspectRatio: payload.aspectRatio || '9:16',
      cameraMode: payload.cameraMode || 'swoop',
      speed: Number(payload.speed) || 1,
      trailStyle: payload.trailStyle || 'neon',
      lightingMood: payload.lightingMood || 'golden',
      show3dBuildings: payload.show3dBuildings !== false,
      showCountrySpotlight: payload.showCountrySpotlight !== false,
      showSkyArcs: payload.showSkyArcs !== false,
      showClouds: payload.showClouds !== false,
      showHud: payload.showHud !== false,
      showOutro: Boolean(payload.showOutro),
      showPhotos: payload.showPhotos !== false,
      showDistancePill: payload.showDistancePill !== false,
      unit: payload.unit || 'km',
      audioTrack: payload.audioTrack || 'horizon',
      stops,
      legs,
      stats: computeTripStats(stops, legs),
    });

    return res.status(201).json({ trip });
  } catch (err) {
    console.error('[Trips] create error:', err.message);
    return res.status(500).json({ message: 'Could not save trip.' });
  }
}

async function updateTrip(req, res) {
  try {
    const trip = await Trip.findById(req.params.id);
    if (!trip) return res.status(404).json({ message: 'Trip not found.' });
    if (!trip.owner || String(trip.owner) !== String(req.user._id)) {
      return res.status(403).json({ message: 'You can only edit your own trips.' });
    }

    const editable = [
      'title',
      'subtitle',
      'isPublic',
      'theme',
      'projection',
      'aspectRatio',
      'cameraMode',
      'speed',
      'trailStyle',
      'lightingMood',
      'show3dBuildings',
      'showCountrySpotlight',
      'showSkyArcs',
      'showClouds',
      'showHud',
      'showOutro',
      'showPhotos',
      'showDistancePill',
      'unit',
      'audioTrack',
      'stops',
      'legs',
    ];
    for (const key of editable) {
      if (req.body[key] !== undefined) {
        trip[key] = req.body[key];
      }
    }
    trip.stats = computeTripStats(trip.stops, trip.legs);
    await trip.save();

    return res.json({ trip });
  } catch (err) {
    console.error('[Trips] update error:', err.message);
    return res.status(500).json({ message: 'Could not update trip.' });
  }
}

async function deleteTrip(req, res) {
  try {
    const trip = await Trip.findById(req.params.id);
    if (!trip) return res.status(404).json({ message: 'Trip not found.' });
    if (!trip.owner || String(trip.owner) !== String(req.user._id)) {
      return res.status(403).json({ message: 'You can only delete your own trips.' });
    }
    await trip.deleteOne();
    return res.json({ message: 'Trip deleted.' });
  } catch {
    return res.status(500).json({ message: 'Could not delete trip.' });
  }
}

async function toggleLike(req, res) {
  try {
    const trip = await Trip.findById(req.params.id);
    if (!trip) return res.status(404).json({ message: 'Trip not found.' });

    const uid = req.user._id;
    const alreadyLiked = trip.likedBy.some((id) => String(id) === String(uid));
    if (alreadyLiked) {
      trip.likedBy = trip.likedBy.filter((id) => String(id) !== String(uid));
      trip.likes = Math.max(0, trip.likes - 1);
    } else {
      trip.likedBy.push(uid);
      trip.likes += 1;
    }
    await trip.save();
    return res.json({ likes: trip.likes, liked: !alreadyLiked });
  } catch {
    return res.status(500).json({ message: 'Could not update like.' });
  }
}

async function getPassportStats(req, res) {
  try {
    const trips = await Trip.find({ owner: req.user._id }).lean();
    let totalDistanceKm = 0;
    const modeDistances = {};
    const countryMap = new Map();
    const cityMap = new Map();

    for (const trip of trips) {
      for (const leg of trip.legs || []) {
        const d = Number(leg.distanceKm) || 0;
        totalDistanceKm += d;
        modeDistances[leg.mode] = Math.round(((modeDistances[leg.mode] || 0) + d) * 10) / 10;
      }
      for (const stop of trip.stops || []) {
        if (stop.country) {
          const key = stop.countryCode || stop.country;
          if (!countryMap.has(key)) {
            countryMap.set(key, {
              country: stop.country,
              countryCode: stop.countryCode || '',
              flag: stop.flag || '📍',
              visits: 0,
            });
          }
          countryMap.get(key).visits += 1;
        }
        const cityKey = `${stop.name}|${stop.country}`;
        if (!cityMap.has(cityKey)) {
          cityMap.set(cityKey, {
            name: stop.name,
            country: stop.country,
            countryCode: stop.countryCode || '',
            flag: stop.flag || '📍',
            date: stop.date || '',
            photoUrl: stop.photos?.[0]?.url || '',
            coordinates: stop.coordinates,
          });
        } else if (!cityMap.get(cityKey).photoUrl && stop.photos?.[0]?.url) {
          cityMap.get(cityKey).photoUrl = stop.photos[0].url;
        }
      }
    }

    return res.json({
      passport: {
        tripsCount: trips.length,
        totalDistanceKm: Math.round(totalDistanceKm),
        earthOrbits: Math.round((totalDistanceKm / 40075) * 100) / 100,
        countriesCount: countryMap.size,
        citiesCount: cityMap.size,
        countries: [...countryMap.values()].sort((a, b) => b.visits - a.visits),
        cities: [...cityMap.values()],
        modeDistances,
      },
    });
  } catch (err) {
    console.error('[Trips] passport error:', err.message);
    return res.status(500).json({ message: 'Failed to calculate passport stats.' });
  }
}

module.exports = {
  getExploreTrips,
  getMyTrips,
  getTripBySlug,
  createTrip,
  updateTrip,
  deleteTrip,
  toggleLike,
  getPassportStats,
};
