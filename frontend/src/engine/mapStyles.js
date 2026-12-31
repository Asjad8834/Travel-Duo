export const MAP_THEMES = {
  midnight: {
    id: 'midnight',
    name: 'Midnight Gold',
    tagline: 'Cinematic obsidian dark map for glowing neon trails',
    swatch: 'linear-gradient(135deg, #090d16 0%, #1e293b 55%, #f59e0b 100%)',
    sky: {
      'sky-color': '#050814',
      'horizon-color': '#0f1d3a',
      'fog-color': '#091022',
      'sky-horizon-blend': 0.5,
      'horizon-fog-blend': 0.6,
      'fog-ground-blend': 0.4,
    },
    isDark: true,
    hudBg: 'rgba(8, 12, 24, 0.82)',
    hudBorder: 'rgba(255, 255, 255, 0.14)',
    hudText: '#f8fafc',
    style: {
      version: 8,
      name: 'Midnight Gold',
      sources: {
        esriDarkBase: {
          type: 'raster',
          tiles: [
            'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
          ],
          tileSize: 256,
          attribution: '© Esri, HERE, Garmin, OpenStreetMap',
        },
        esriDarkLabels: {
          type: 'raster',
          tiles: [
            'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}',
          ],
          tileSize: 256,
        },
      },
      layers: [
        { id: 'bg', type: 'background', paint: { 'background-color': '#080c14' } },
        {
          id: 'esri-dark-base',
          type: 'raster',
          source: 'esriDarkBase',
          paint: {
            'raster-contrast': 0.16,
            'raster-brightness-max': 0.88,
            'raster-saturation': -0.1,
            'raster-fade-duration': 120,
          },
        },
        {
          id: 'esri-dark-labels',
          type: 'raster',
          source: 'esriDarkLabels',
          paint: { 'raster-opacity': 0.9, 'raster-fade-duration': 120 },
        },
      ],
    },
  },

  satellite: {
    id: 'satellite',
    name: 'Earth 3D Satellite',
    tagline: 'Real orbital imagery with crisp city & border labels',
    swatch: 'linear-gradient(135deg, #0c4a6e 0%, #14532d 55%, #38bdf8 100%)',
    sky: {
      'sky-color': '#020617',
      'horizon-color': '#1d4ed8',
      'fog-color': '#0c2340',
      'sky-horizon-blend': 0.45,
      'horizon-fog-blend': 0.55,
      'fog-ground-blend': 0.35,
    },
    isDark: true,
    hudBg: 'rgba(6, 13, 28, 0.8)',
    hudBorder: 'rgba(56, 189, 248, 0.25)',
    hudText: '#f8fafc',
    style: {
      version: 8,
      name: 'Earth 3D Satellite',
      sources: {
        esriSat: {
          type: 'raster',
          tiles: [
            'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
          ],
          tileSize: 256,
          attribution: '© Esri, Maxar, Earthstar Geographics',
        },
        esriLabels: {
          type: 'raster',
          tiles: [
            'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
          ],
          tileSize: 256,
        },
      },
      layers: [
        { id: 'bg', type: 'background', paint: { 'background-color': '#020817' } },
        {
          id: 'esri-sat-layer',
          type: 'raster',
          source: 'esriSat',
          paint: { 'raster-saturation': 0.14, 'raster-contrast': 0.08, 'raster-fade-duration': 120 },
        },
        {
          id: 'esri-labels-layer',
          type: 'raster',
          source: 'esriLabels',
          paint: { 'raster-opacity': 0.88, 'raster-fade-duration': 120 },
        },
      ],
    },
  },

  oceanic: {
    id: 'oceanic',
    name: 'Oceanic Explorer',
    tagline: 'Crisp blue seas, highways & vibrant city labels',
    swatch: 'linear-gradient(135deg, #06b6d4 0%, #bae6fd 52%, #fde68a 100%)',
    sky: {
      'sky-color': '#0ea5e9',
      'horizon-color': '#bae6fd',
      'fog-color': '#e0f2fe',
      'sky-horizon-blend': 0.5,
    },
    isDark: false,
    hudBg: 'rgba(15, 23, 42, 0.86)',
    hudBorder: 'rgba(255, 255, 255, 0.18)',
    hudText: '#f8fafc',
    style: {
      version: 8,
      name: 'Oceanic Explorer',
      sources: {
        esriStreet: {
          type: 'raster',
          tiles: [
            'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
          ],
          tileSize: 256,
          attribution: '© Esri, HERE, Garmin, OpenStreetMap',
        },
      },
      layers: [
        { id: 'bg', type: 'background', paint: { 'background-color': '#93c5fd' } },
        {
          id: 'street-layer',
          type: 'raster',
          source: 'esriStreet',
          paint: { 'raster-saturation': 0.15, 'raster-contrast': 0.05, 'raster-fade-duration': 120 },
        },
      ],
    },
  },

  atlas: {
    id: 'atlas',
    name: 'NatGeo Atlas',
    tagline: 'Iconic National Geographic editorial cartography',
    swatch: 'linear-gradient(135deg, #fef3c7 0%, #d97706 60%, #0369a1 100%)',
    sky: {
      'sky-color': '#1e293b',
      'horizon-color': '#d6c7ae',
      'fog-color': '#e7dcc8',
    },
    isDark: false,
    hudBg: 'rgba(24, 20, 15, 0.88)',
    hudBorder: 'rgba(251, 191, 36, 0.32)',
    hudText: '#fef3c7',
    style: {
      version: 8,
      name: 'NatGeo Atlas',
      sources: {
        natGeo: {
          type: 'raster',
          tiles: [
            'https://server.arcgisonline.com/ArcGIS/rest/services/NatGeo_World_Map/MapServer/tile/{z}/{y}/{x}',
          ],
          tileSize: 256,
          attribution: '© National Geographic, Esri',
        },
      },
      layers: [
        { id: 'bg', type: 'background', paint: { 'background-color': '#b8d7e8' } },
        {
          id: 'atlas-layer',
          type: 'raster',
          source: 'natGeo',
          paint: { 'raster-contrast': 0.08, 'raster-saturation': 0.08, 'raster-fade-duration': 120 },
        },
      ],
    },
  },

  alpine: {
    id: 'alpine',
    name: '3D Alpine Terrain',
    tagline: 'Real 3D mountain relief elevation for road & flight reels',
    swatch: 'linear-gradient(135deg, #065f46 0%, #34d399 48%, #f59e0b 100%)',
    sky: {
      'sky-color': '#0b192c',
      'horizon-color': '#38bdf8',
      'fog-color': '#1e3a5f',
    },
    isDark: true,
    hudBg: 'rgba(9, 17, 29, 0.84)',
    hudBorder: 'rgba(52, 211, 153, 0.28)',
    hudText: '#f8fafc',
    hasTerrain: true,
    style: {
      version: 8,
      name: '3D Alpine Terrain',
      sources: {
        esriSat: {
          type: 'raster',
          tiles: [
            'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
          ],
          tileSize: 256,
          attribution: '© Esri · AWS Terrain',
        },
        esriLabels: {
          type: 'raster',
          tiles: [
            'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
          ],
          tileSize: 256,
        },
        terrarium: {
          type: 'raster-dem',
          tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
          encoding: 'terrarium',
          tileSize: 256,
          maxzoom: 14,
        },
      },
      terrain: {
        source: 'terrarium',
        exaggeration: 1.75,
      },
      layers: [
        { id: 'bg', type: 'background', paint: { 'background-color': '#061121' } },
        {
          id: 'alpine-sat-layer',
          type: 'raster',
          source: 'esriSat',
          paint: { 'raster-contrast': 0.1, 'raster-saturation': 0.18, 'raster-fade-duration': 120 },
        },
        {
          id: 'alpine-hillshade',
          type: 'hillshade',
          source: 'terrarium',
          paint: {
            'hillshade-exaggeration': 0.42,
            'hillshade-shadow-color': '#020617',
            'hillshade-highlight-color': '#fef3c7',
          },
        },
        {
          id: 'alpine-labels',
          type: 'raster',
          source: 'esriLabels',
          paint: { 'raster-opacity': 0.88, 'raster-fade-duration': 120 },
        },
      ],
    },
  },
};

export const ASPECT_RATIOS = {
  '9:16': {
    id: '9:16',
    label: '9:16',
    subtitle: 'Reels / Shorts',
    ratio: 9 / 16,
    exportWidth: 720,
    exportHeight: 1280,
  },
  '4:5': {
    id: '4:5',
    label: '4:5',
    subtitle: 'IG Portrait',
    ratio: 4 / 5,
    exportWidth: 864,
    exportHeight: 1080,
  },
  '1:1': {
    id: '1:1',
    label: '1:1',
    subtitle: 'Square Feed',
    ratio: 1,
    exportWidth: 960,
    exportHeight: 960,
  },
  '16:9': {
    id: '16:9',
    label: '16:9',
    subtitle: 'YouTube / Wide',
    ratio: 16 / 9,
    exportWidth: 1280,
    exportHeight: 720,
  },
};

export const CAMERA_MODES = [
  { id: 'swoop', name: 'Globe Swoop', desc: 'Pulls back on long flights, dives into cities' },
  { id: 'chase', name: 'Chase Cam', desc: 'Cinematic tilted follow behind the vehicle' },
  { id: 'orbit', name: 'Drone Orbit', desc: 'Smooth rotating 3D aerial perspective' },
  { id: 'overview', name: 'Full Overview', desc: 'Keeps the whole journey cleanly in frame' },
];
