const mongoose = require('mongoose');

const photoSchema = new mongoose.Schema(
  {
    url: { type: String, required: true },
    caption: { type: String, default: '', maxlength: 140 },
  },
  { _id: false }
);

const stopSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    country: { type: String, default: '' },
    countryCode: { type: String, default: '' },
    flag: { type: String, default: '📍' },
    coordinates: {
      type: [Number], // [lng, lat]
      required: true,
    },
    day: { type: Number, default: 1, min: 1 },
    date: { type: String, default: '' },
    note: { type: String, default: '', maxlength: 220 },
    staySeconds: { type: Number, default: 1.2 },
    photos: { type: [photoSchema], default: [] },
  },
  { _id: false }
);

const legSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    mode: {
      type: String,
      enum: ['flight', 'car', 'train', 'ship', 'motorcycle', 'bus', 'bike', 'walk'],
      default: 'flight',
    },
    color: { type: String, default: '#38bdf8' },
    distanceKm: { type: Number, default: 0 },
    durationSec: { type: Number, default: 4.5 },
    geometry: {
      type: [[Number]], // array of [lng, lat]
      default: [],
    },
  },
  { _id: false }
);

const tripSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    ownerName: {
      type: String,
      default: 'Travel-Duo Studio',
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    subtitle: {
      type: String,
      default: '',
      maxlength: 160,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    isPublic: {
      type: Boolean,
      default: true,
    },
    isFeatured: {
      type: Boolean,
      default: false,
    },
    coverGradient: {
      type: String,
      default: 'from-amber-500/30 via-sky-500/20 to-indigo-900/40',
    },
    theme: {
      type: String,
      enum: ['midnight', 'satellite', 'oceanic', 'atlas', 'alpine'],
      default: 'midnight',
    },
    projection: {
      type: String,
      enum: ['globe', 'mercator'],
      default: 'globe',
    },
    aspectRatio: {
      type: String,
      enum: ['9:16', '16:9', '1:1', '4:5'],
      default: '9:16',
    },
    cameraMode: {
      type: String,
      enum: ['chase', 'swoop', 'orbit', 'overview'],
      default: 'swoop',
    },
    zoomOffset: {
      type: Number,
      default: 0,
      min: -4,
      max: 4,
    },
    dynamicZoom: {
      type: Boolean,
      default: false,
    },
    speed: {
      type: Number,
      default: 1,
    },
    trailStyle: {
      type: String,
      enum: ['neon', 'solid', 'dashed'],
      default: 'neon',
    },
    lightingMood: {
      type: String,
      enum: ['golden', 'daylight', 'twilight'],
      default: 'golden',
    },
    show3dBuildings: { type: Boolean, default: true },
    showCountrySpotlight: { type: Boolean, default: true },
    showSkyArcs: { type: Boolean, default: true },
    showClouds: { type: Boolean, default: true },
    showHud: { type: Boolean, default: true },
    showOutro: { type: Boolean, default: false },
    showPhotos: { type: Boolean, default: true },
    showDistancePill: { type: Boolean, default: true },
    unit: {
      type: String,
      enum: ['km', 'mi'],
      default: 'km',
    },
    audioTrack: {
      type: String,
      enum: ['none', 'horizon', 'wanderlust', 'pulse', 'odyssey', 'tropics', 'hyperdrive', 'custom'],
      default: 'horizon',
    },
    audioVolume: {
      type: Number,
      default: 0.8,
      min: 0,
      max: 1,
    },
    stops: { type: [stopSchema], default: [] },
    legs: { type: [legSchema], default: [] },
    stats: {
      totalDistanceKm: { type: Number, default: 0 },
      countriesCount: { type: Number, default: 0 },
      stopsCount: { type: Number, default: 0 },
      modesUsed: { type: [String], default: [] },
    },
    likes: { type: Number, default: 0 },
    likedBy: { type: [mongoose.Schema.Types.ObjectId], default: [] },
    views: { type: Number, default: 0 },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Trip', tripSchema);
