import { getTransportMeta } from './transportConfig';

const CONTINENT_BY_CODE = {
  // Asia
  IN: 'Asia', AE: 'Asia', QA: 'Asia', JP: 'Asia', SG: 'Asia', TH: 'Asia', ID: 'Asia',
  KR: 'Asia', CN: 'Asia', HK: 'Asia', VN: 'Asia', NP: 'Asia', MV: 'Asia', MY: 'Asia',
  LK: 'Asia', SA: 'Asia', OM: 'Asia', PH: 'Asia', TR: 'Asia', IL: 'Asia', JO: 'Asia',
  // Europe
  PT: 'Europe', ES: 'Europe', FR: 'Europe', GB: 'Europe', CH: 'Europe', IT: 'Europe',
  NL: 'Europe', DE: 'Europe', CZ: 'Europe', AT: 'Europe', GR: 'Europe', IS: 'Europe',
  SE: 'Europe', NO: 'Europe', DK: 'Europe', IE: 'Europe', BE: 'Europe', PL: 'Europe',
  HR: 'Europe', HU: 'Europe', FI: 'Europe',
  // North America
  US: 'North America', CA: 'North America', MX: 'North America', CR: 'North America',
  // South America
  BR: 'South America', AR: 'South America', PE: 'South America', CL: 'South America', CO: 'South America',
  // Oceania
  AU: 'Oceania', NZ: 'Oceania', FJ: 'Oceania',
  // Africa
  ZA: 'Africa', EG: 'Africa', MA: 'Africa', KE: 'Africa', TZ: 'Africa',
};

export function getContinent(countryCode, coords) {
  const code = (countryCode || '').toUpperCase();
  if (CONTINENT_BY_CODE[code]) return CONTINENT_BY_CODE[code];
  if (Array.isArray(coords) && coords.length === 2) {
    const [lng, lat] = coords;
    if (lat < -10 && lng > 110) return 'Oceania';
    if (lng < -30 && lat > 12) return 'North America';
    if (lng < -30 && lat <= 12) return 'South America';
    if (lng >= -20 && lng <= 55 && lat < 35) return 'Africa';
    if (lng >= -25 && lng <= 45 && lat >= 35) return 'Europe';
    return 'Asia';
  }
  return 'Asia';
}

export function getExplorerRank(totalKm) {
  if (totalKm >= 25000) return 'STRATOSPHERE NOMAD';
  if (totalKm >= 8000) return 'GLOBAL EXPLORER';
  if (totalKm >= 2000) return 'HORIZON VOYAGER';
  if (totalKm >= 500) return 'ROUTE TRAILBLAZER';
  return 'WEEKEND WANDERER';
}

// Curated scenic Unsplash photography fallbacks (clean, high-aesthetic travel postcards)
const SCENIC_BY_KEYWORD = [
  { match: /delhi|agra|jaipur|india|udaipur|varanasi/i, url: 'https://images.unsplash.com/photo-1524492412937-b28074a5d7da?auto=format&fit=crop&w=420&q=80' },
  { match: /leh|ladakh|manali|shimla|spiti|himalaya|srinagar|chandigarh/i, url: 'https://images.unsplash.com/photo-1626621341517-bbf3d9990a23?auto=format&fit=crop&w=420&q=80' },
  { match: /andaman|port blair|havelock|goa|maldives|beach|island|phuket|bali/i, url: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=420&q=80' },
  { match: /dubai|doha|uae|qatar|abu dhabi/i, url: 'https://images.unsplash.com/photo-1512453979798-5ea266f8880c?auto=format&fit=crop&w=420&q=80' },
  { match: /paris|france/i, url: 'https://images.unsplash.com/photo-1502602898657-3e91760cbb34?auto=format&fit=crop&w=420&q=80' },
  { match: /tokyo|kyoto|osaka|japan|hakone/i, url: 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=420&q=80' },
  { match: /london|uk|united kingdom/i, url: 'https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?auto=format&fit=crop&w=420&q=80' },
  { match: /new york|usa|san francisco|los angeles|miami/i, url: 'https://images.unsplash.com/photo-1496442226666-8d4d0e62e6e9?auto=format&fit=crop&w=420&q=80' },
  { match: /zurich|interlaken|switzerland|alps|milan|rome|venice|italy/i, url: 'https://images.unsplash.com/photo-1530122037265-a5f1f91d3b99?auto=format&fit=crop&w=420&q=80' },
  { match: /lisbon|madrid|barcelona|spain|portugal/i, url: 'https://images.unsplash.com/photo-1539037116277-4db20889f2d4?auto=format&fit=crop&w=420&q=80' },
  { match: /singapore|hong kong|seoul/i, url: 'https://images.unsplash.com/photo-1525625293386-3f8f99389edd?auto=format&fit=crop&w=420&q=80' },
  { match: /sydney|melbourne|australia|queenstown|zealand/i, url: 'https://images.unsplash.com/photo-1506973035872-a4ec16b8e8d9?auto=format&fit=crop&w=420&q=80' },
];

const FALLBACK_POSTCARDS = [
  'https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=420&q=80',
  'https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?auto=format&fit=crop&w=420&q=80',
  'https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=420&q=80',
  'https://images.unsplash.com/photo-1488085061387-422e29b40080?auto=format&fit=crop&w=420&q=80',
  'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=420&q=80',
  'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=420&q=80',
];

export function getStampImageForCity(city, idx = 0) {
  if (city.photoUrl) return city.photoUrl;
  const hay = `${city.name || ''} ${city.country || ''}`;
  const found = SCENIC_BY_KEYWORD.find((k) => k.match.test(hay));
  return found ? found.url : FALLBACK_POSTCARDS[idx % FALLBACK_POSTCARDS.length];
}

export function buildPassportFromTrip(trip) {
  const stops = trip?.stops || [];
  const legs = trip?.legs || [];
  let totalDistanceKm = 0;
  const modeDistances = {};
  const countryMap = new Map();
  const cityMap = new Map();
  const continents = new Set();

  for (const leg of legs) {
    const d = Number(leg.distanceKm) || 0;
    totalDistanceKm += d;
    modeDistances[leg.mode] = Math.round(((modeDistances[leg.mode] || 0) + d) * 10) / 10;
  }

  for (const stop of stops) {
    const cont = getContinent(stop.countryCode, stop.coordinates);
    continents.add(cont);
    const countryName = stop.country || stop.countryCode || 'Explorer Zone';
    const cKey = stop.countryCode || countryName;
    if (!countryMap.has(cKey)) {
      countryMap.set(cKey, {
        country: countryName,
        countryCode: stop.countryCode || '',
        visits: 0,
      });
    }
    countryMap.get(cKey).visits += 1;

    const cityKey = `${stop.name}|${countryName}`;
    if (!cityMap.has(cityKey)) {
      cityMap.set(cityKey, {
        name: stop.name,
        country: countryName,
        countryCode: stop.countryCode || '',
        date: stop.date || `Day ${stop.day || 1}`,
        photoUrl: stop.photos?.[0]?.url || '',
        coordinates: stop.coordinates,
      });
    } else if (!cityMap.get(cityKey).photoUrl && stop.photos?.[0]?.url) {
      cityMap.get(cityKey).photoUrl = stop.photos[0].url;
    }
  }

  return {
    tripsCount: 1,
    totalDistanceKm: Math.round(totalDistanceKm),
    earthOrbits: Math.round((totalDistanceKm / 40075) * 100) / 100,
    countriesCount: countryMap.size,
    continentsCount: Math.max(1, continents.size),
    continents: [...continents],
    citiesCount: cityMap.size,
    countries: [...countryMap.values()],
    cities: [...cityMap.values()],
    modeDistances,
  };
}

export function enrichServerPassport(raw) {
  if (!raw) return null;
  const continents = new Set();
  (raw.cities || []).forEach((c) => continents.add(getContinent(c.countryCode, c.coordinates)));
  return {
    ...raw,
    continentsCount: Math.max(1, continents.size || (raw.countriesCount ? 1 : 0)),
    continents: [...continents],
  };
}

export const PASSPORT_COVERS = {
  navy: {
    id: 'navy',
    name: 'Royal Navy',
    bgFrom: '#10203d',
    bgTo: '#091326',
    foil: '#e8c474',
    accent: '#f5d487',
  },
  burgundy: {
    id: 'burgundy',
    name: 'Classic Burgundy',
    bgFrom: '#4a1525',
    bgTo: '#260812',
    foil: '#ebd08a',
    accent: '#f6df9e',
  },
  emerald: {
    id: 'emerald',
    name: 'Diplomatic Green',
    bgFrom: '#0d3629',
    bgTo: '#061c15',
    foil: '#e8c77a',
    accent: '#f3d793',
  },
  obsidian: {
    id: 'obsidian',
    name: 'Obsidian Gold',
    bgFrom: '#18181f',
    bgTo: '#09090d',
    foil: '#eab85a',
    accent: '#fbcf74',
  },
};

function loadImgSafe(url) {
  return new Promise((resolve) => {
    if (!url) return resolve(null);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    // Avoid CORS cache collisions with non-CORS <img> tags on remote URLs
    const sep = url.includes('?') ? '&' : '?';
    img.src = url.startsWith('http') ? `${url}${sep}tdcors=1` : url;
  });
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/**
 * Generates a crisp high-resolution 1600x1060 PNG image of the open physical Travel Passport
 * so users can download and post it directly to Instagram Stories, LinkedIn, or X!
 */
export async function exportPassportPng({ travelerName, coverId = 'navy', passport, stamps }) {
  const cover = PASSPORT_COVERS[coverId] || PASSPORT_COVERS.navy;
  const W = 1600;
  const H = 1060;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // 1. Dark cartographic desk background
  const bg = ctx.createRadialGradient(W * 0.5, H * 0.45, 100, W * 0.5, H * 0.5, W * 0.72);
  bg.addColorStop(0, '#162238');
  bg.addColorStop(1, '#070b14');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle decorative compass rings on desk
  ctx.strokeStyle = 'rgba(232, 196, 116, 0.08)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(150, 150, 110, 0, Math.PI * 2);
  ctx.arc(W - 140, 120, 95, 0, Math.PI * 2);
  ctx.stroke();

  const bookX = 110;
  const bookY = 95;
  const halfW = 690;
  const bookH = 870;

  // Book drop shadow
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.75)';
  ctx.shadowBlur = 60;
  ctx.shadowOffsetY = 26;
  ctx.fillStyle = '#000';
  roundRect(ctx, bookX, bookY, halfW * 2, bookH, 28);
  ctx.fill();
  ctx.restore();

  // 2. Left Cover (Embossed Leather + Gold Foil)
  const leftGrad = ctx.createLinearGradient(bookX, bookY, bookX + halfW, bookY + bookH);
  leftGrad.addColorStop(0, cover.bgFrom);
  leftGrad.addColorStop(1, cover.bgTo);
  ctx.fillStyle = leftGrad;
  roundRect(ctx, bookX, bookY, halfW, bookH, 26);
  ctx.fill();

  // Spine crease shadow
  const spineGrad = ctx.createLinearGradient(bookX + halfW - 44, 0, bookX + halfW, 0);
  spineGrad.addColorStop(0, 'rgba(0,0,0,0)');
  spineGrad.addColorStop(1, 'rgba(0,0,0,0.55)');
  ctx.fillStyle = spineGrad;
  ctx.fillRect(bookX + halfW - 44, bookY, 44, bookH);

  // Gold foil border lines
  ctx.strokeStyle = `${cover.foil}44`;
  ctx.lineWidth = 1.5;
  roundRect(ctx, bookX + 34, bookY + 34, halfW - 68, bookH - 68, 16);
  ctx.stroke();

  // Title
  const leftCx = bookX + halfW / 2;
  ctx.fillStyle = cover.foil;
  ctx.font = '700 40px "Cormorant Garamond", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('TRAVEL PASSPORT', leftCx, bookY + 130);

  // Decorative gold rule
  ctx.strokeStyle = `${cover.foil}88`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(leftCx - 165, bookY + 154);
  ctx.lineTo(leftCx + 165, bookY + 154);
  ctx.stroke();

  // Embossed Globe + Orbit Plane
  const globeY = bookY + 370;
  const globeR = 135;
  ctx.save();
  ctx.strokeStyle = cover.foil;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(leftCx, globeY, globeR, 0, Math.PI * 2);
  ctx.stroke();
  // Latitude/longitude lines
  ctx.lineWidth = 1.6;
  ctx.globalAlpha = 0.72;
  [-0.55, 0, 0.55].forEach((f) => {
    ctx.beginPath();
    ctx.ellipse(leftCx, globeY + f * globeR, globeR * Math.cos(Math.asin(f)), 16, 0, 0, Math.PI * 2);
    ctx.stroke();
  });
  [0.42, 0.78].forEach((f) => {
    ctx.beginPath();
    ctx.ellipse(leftCx, globeY, globeR * f, globeR, 0, 0, Math.PI * 2);
    ctx.stroke();
  });
  // Orbit swoosh
  ctx.globalAlpha = 1;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(leftCx, globeY + 12, globeR + 58, 42, -0.22, 0.15, Math.PI * 1.15);
  ctx.stroke();
  ctx.restore();

  // Traveler Name & Rank
  ctx.fillStyle = cover.accent;
  ctx.font = '700 54px "Cormorant Garamond", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText((travelerName || 'Global Explorer').slice(0, 24), leftCx, bookY + 625);

  const rank = getExplorerRank(passport?.totalDistanceKm || 0);
  ctx.fillStyle = `${cover.foil}cc`;
  ctx.font = '600 18px "Space Grotesk", sans-serif';
  ctx.fillText(`—   ${rank}   —`, leftCx, bookY + 672);

  // e-Passport biometric icon
  ctx.strokeStyle = cover.foil;
  ctx.lineWidth = 3;
  ctx.strokeRect(leftCx - 30, bookY + 742, 60, 36);
  ctx.beginPath();
  ctx.arc(leftCx, bookY + 760, 9, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(leftCx - 30, bookY + 760);
  ctx.lineTo(leftCx - 9, bookY + 760);
  ctx.moveTo(leftCx + 9, bookY + 760);
  ctx.lineTo(leftCx + 30, bookY + 760);
  ctx.stroke();

  // 3. Right Page (Warm Cream Textured Parchment)
  const rightX = bookX + halfW;
  const pageGrad = ctx.createLinearGradient(rightX, bookY, rightX + halfW, bookY + bookH);
  pageGrad.addColorStop(0, '#e3d2b6');
  pageGrad.addColorStop(0.12, '#efe2cc');
  pageGrad.addColorStop(1, '#e1cfb3');
  ctx.fillStyle = pageGrad;
  roundRect(ctx, rightX, bookY + 6, halfW - 6, bookH - 12, 22);
  ctx.fill();

  // Center crease shadow on right page
  const gutter = ctx.createLinearGradient(rightX, 0, rightX + 38, 0);
  gutter.addColorStop(0, 'rgba(20, 14, 8, 0.36)');
  gutter.addColorStop(1, 'rgba(20, 14, 8, 0)');
  ctx.fillStyle = gutter;
  ctx.fillRect(rightX, bookY + 6, 38, bookH - 12);

  // Top 3 Metrics
  const ink = '#1e1b18';
  const mutedInk = '#574c3f';
  const metrics = [
    { val: `${passport?.countriesCount || 0}`, sub1: 'Countries', sub2: 'Visited' },
    { val: (passport?.totalDistanceKm || 0).toLocaleString(), sub1: 'km', sub2: 'Traveled' },
    { val: `${passport?.continentsCount || 1}`, sub1: 'Continents', sub2: 'Explored' },
  ];
  metrics.forEach((m, i) => {
    const cx = rightX + 115 + i * 225;
    ctx.fillStyle = ink;
    ctx.font = '700 48px "Space Grotesk", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(m.val, cx, bookY + 135);
    ctx.fillStyle = mutedInk;
    ctx.font = '600 17px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(m.sub1, cx, bookY + 168);
    ctx.fillText(m.sub2, cx, bookY + 190);
    if (i < 2) {
      ctx.strokeStyle = 'rgba(30,27,24,0.22)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cx + 112, bookY + 75);
      ctx.lineTo(cx + 112, bookY + 195);
      ctx.stroke();
    }
  });

  // DESTINATIONS divider
  const rCx = rightX + halfW / 2;
  ctx.fillStyle = ink;
  ctx.font = '700 16px "Space Grotesk", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('D E S T I N A T I O N S', rCx, bookY + 250);
  ctx.strokeStyle = 'rgba(30,27,24,0.25)';
  ctx.beginPath();
  ctx.moveTo(rightX + 52, bookY + 245);
  ctx.lineTo(rCx - 115, bookY + 245);
  ctx.moveTo(rCx + 115, bookY + 245);
  ctx.lineTo(rightX + halfW - 56, bookY + 245);
  ctx.stroke();

  // 6 Postage Stamps Grid
  const loadedImgs = await Promise.all(stamps.slice(0, 6).map((s) => loadImgSafe(s.imageUrl)));
  stamps.slice(0, 6).forEach((stamp, idx) => {
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    const sw = 178;
    const sh = 166;
    const sx = rightX + 54 + col * 198;
    const sy = bookY + 282 + row * 190;

    ctx.save();
    ctx.shadowColor = 'rgba(20, 14, 8, 0.22)';
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 5;
    ctx.fillStyle = '#faf6ee';
    roundRect(ctx, sx, sy, sw, sh, 6);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = 'rgba(30, 27, 24, 0.16)';
    ctx.lineWidth = 1;
    ctx.strokeRect(sx + 4, sy + 4, sw - 8, sh - 8);

    const img = loadedImgs[idx];
    const ix = sx + 11;
    const iy = sy + 11;
    const iw = sw - 22;
    const ih = 112;
    if (img) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(ix, iy, iw, ih);
      ctx.clip();
      const ir = img.width / img.height;
      const br = iw / ih;
      let cx0 = 0, cy0 = 0, cw = img.width, ch = img.height;
      if (ir > br) {
        cw = img.height * br;
        cx0 = (img.width - cw) / 2;
      } else {
        ch = img.width / br;
        cy0 = (img.height - ch) / 2;
      }
      ctx.drawImage(img, cx0, cy0, cw, ch, ix, iy, iw, ih);
      ctx.restore();
    } else {
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(ix, iy, iw, ih);
    }

    ctx.fillStyle = ink;
    ctx.font = '700 13px "Space Grotesk", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText((stamp.label || '').toUpperCase().slice(0, 16), sx + sw / 2, sy + sh - 16);
  });

  // TRAVEL BY divider
  ctx.fillStyle = ink;
  ctx.font = '700 16px "Space Grotesk", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('T R A V E L   B Y', rCx, bookY + 695);
  ctx.strokeStyle = 'rgba(30,27,24,0.25)';
  ctx.beginPath();
  ctx.moveTo(rightX + 52, bookY + 690);
  ctx.lineTo(rCx - 95, bookY + 690);
  ctx.moveTo(rCx + 95, bookY + 690);
  ctx.lineTo(rightX + halfW - 56, bookY + 690);
  ctx.stroke();

  // Top 3 Transport Modes
  const modeEntries = Object.entries(passport?.modeDistances || {})
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3);
  const totalKm = Math.max(1, passport?.totalDistanceKm || 1);

  modeEntries.forEach(([mode, km], idx) => {
    const meta = getTransportMeta(mode);
    const pct = Math.round((km / totalKm) * 100);
    const cx = rightX + 115 + idx * 225;
    ctx.fillStyle = ink;
    ctx.font = '700 22px "Space Grotesk", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${meta.emoji} ${meta.label}`, cx, bookY + 755);
    ctx.fillStyle = mutedInk;
    ctx.font = '600 18px "JetBrains Mono", monospace';
    ctx.fillText(`${Math.round(km).toLocaleString()} km (${pct}%)`, cx, bookY + 788);
  });

  ctx.fillStyle = 'rgba(87,76,63,0.65)';
  ctx.font = '600 12px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('ISSUED BY TRAVEL-DUO · 3D REEL STUDIO', rCx, bookY + bookH - 28);

  const link = document.createElement('a');
  link.download = `${(travelerName || 'travel-duo').toLowerCase().replace(/[^a-z0-9]+/g, '-')}-passport.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}
