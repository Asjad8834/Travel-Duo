import { drawVehicleOnCanvas, getTransportMeta } from './transportConfig';
import { MAP_THEMES } from './mapStyles';
import { easeOutQuint } from './geoEngine';

const imageCache = new Map();
let cachedCloudSprites = null;

/**
 * Generates 4 organic, fluffy multi-puff cloud textures ONCE onto tiny offscreen canvases.
 * Drawing clouds at 60fps then becomes pure GPU drawImage() blits with near-zero CPU cost!
 */
function getCloudSprites() {
  if (cachedCloudSprites) return cachedCloudSprites;
  if (typeof document === 'undefined') return [];

  const variants = [
    // Classic fluffy cumulus cluster
    [
      { x: 90, y: 74, r: 44, a: 0.72 },
      { x: 132, y: 60, r: 52, a: 0.85 },
      { x: 174, y: 72, r: 42, a: 0.75 },
      { x: 112, y: 84, r: 38, a: 0.65 },
      { x: 152, y: 84, r: 38, a: 0.68 },
      { x: 64, y: 84, r: 30, a: 0.55 },
      { x: 200, y: 84, r: 28, a: 0.5 },
    ],
    // Wide high-altitude cirrus wisp
    [
      { x: 66, y: 74, r: 36, a: 0.55 },
      { x: 112, y: 66, r: 46, a: 0.72 },
      { x: 162, y: 68, r: 44, a: 0.7 },
      { x: 208, y: 76, r: 34, a: 0.52 },
      { x: 138, y: 78, r: 40, a: 0.6 },
    ],
    // Compact puffy cumulus
    [
      { x: 102, y: 76, r: 38, a: 0.72 },
      { x: 136, y: 58, r: 46, a: 0.86 },
      { x: 168, y: 76, r: 36, a: 0.7 },
      { x: 134, y: 84, r: 36, a: 0.64 },
    ],
    // Soft twin cloud bank
    [
      { x: 78, y: 72, r: 38, a: 0.68 },
      { x: 114, y: 64, r: 44, a: 0.78 },
      { x: 168, y: 74, r: 40, a: 0.72 },
      { x: 198, y: 82, r: 30, a: 0.55 },
      { x: 140, y: 80, r: 34, a: 0.52 },
    ],
  ];

  cachedCloudSprites = variants.map((puffs) => {
    const c = document.createElement('canvas');
    c.width = 260;
    c.height = 130;
    const g = c.getContext('2d');

    // Subtle cool underside shadow puffs for realistic volumetric depth
    puffs.forEach((p) => {
      const sg = g.createRadialGradient(p.x, p.y + 8, 2, p.x, p.y + 8, p.r * 1.05);
      sg.addColorStop(0, `rgba(148, 163, 184, ${p.a * 0.28})`);
      sg.addColorStop(1, 'rgba(148, 163, 184, 0)');
      g.fillStyle = sg;
      g.beginPath();
      g.arc(p.x, p.y + 8, p.r * 1.05, 0, Math.PI * 2);
      g.fill();
    });

    // Soft sunlit ivory-white cloud puffs
    puffs.forEach((p) => {
      const grad = g.createRadialGradient(p.x - p.r * 0.15, p.y - p.r * 0.2, 2, p.x, p.y, p.r);
      grad.addColorStop(0, `rgba(255, 255, 255, ${p.a})`);
      grad.addColorStop(0.5, `rgba(241, 245, 249, ${p.a * 0.58})`);
      grad.addColorStop(1, 'rgba(241, 245, 249, 0)');
      g.fillStyle = grad;
      g.beginPath();
      g.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      g.fill();
    });

    return c;
  });

  return cachedCloudSprites;
}

export function preloadImage(url) {
  if (!url) return null;
  if (imageCache.has(url)) return imageCache.get(url);
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.src = url;
  imageCache.set(url, img);
  return img;
}

function roundRectPath(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

export function formatDistance(km, unit = 'km') {
  const val = unit === 'mi' ? km * 0.621371 : km;
  const rounded = val >= 100 ? Math.round(val).toLocaleString() : (Math.round(val * 10) / 10).toLocaleString();
  return `${rounded} ${unit}`;
}

/**
 * Renders all dynamic cinema elements onto a 2D canvas:
 * - Stop markers + flag pills with arrival pulses
 * - Smooth screen-space-aligned vector vehicle + shadow
 * - Live floating distance badge
 * - Top telemetry HUD (title, leg, odometer, visited flags)
 * - Stop Polaroid Photo / Memory Note card
 * - Auto-generated Trip Recap Outro card
 */
export function renderStageOverlay({
  ctx,
  map,
  width,
  height,
  trip,
  frame,
  timeline,
  timeSec = 0,
  showSafeZones = false,
  clear = true,
}) {
  if (clear) {
    ctx.clearRect(0, 0, width, height);
  }
  if (!map || !trip) return;

  const theme = MAP_THEMES[trip.theme] || MAP_THEMES.midnight;
  const stops = trip.stops || [];
  const unit = trip.unit || 'km';
  const isCompact = width < 520;
  const uiScale = isCompact ? Math.max(0.76, width / 480) : Math.min(1.1, width / 900);

  // Subtle cinema vignette around edges
  const vig = ctx.createRadialGradient(
    width * 0.5,
    height * 0.5,
    Math.min(width, height) * 0.34,
    width * 0.5,
    height * 0.5,
    Math.max(width, height) * 0.78
  );
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, theme.isDark ? 'rgba(2, 6, 20, 0.42)' : 'rgba(15, 23, 42, 0.22)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, width, height);

  // Helper: project geographic coord [lng, lat] to canvas pixel [x, y]
  const mapRect = map.getCanvas().getBoundingClientRect();
  const scaleX = mapRect.width ? width / mapRect.width : 1;
  const scaleY = mapRect.height ? height / mapRect.height : 1;
  const project = (coord) => {
    try {
      const pt = map.project(coord);
      return { x: pt.x * scaleX, y: pt.y * scaleY };
    } catch {
      return null;
    }
  };

  // Helper: trace a geographic polyline onto the 2D canvas with globe-wrap protection & optional 3D sky elevation
  const maxJump = Math.max(width, height) * 0.72;
  const getFlightLiftPx = (distKm) => Math.min(72, Math.max(26, 22 + (distKm || 400) * 0.015)) * uiScale;

  const tracePolyline = (coords, { liftPx = 0, fullLength = 0 } = {}) => {
    if (!coords || coords.length < 2) return false;
    ctx.beginPath();
    let hasSegment = false;
    let prevCoord = null;
    let prevPt = null;
    const denom = Math.max(1, (fullLength || coords.length) - 1);
    for (let i = 0; i < coords.length; i++) {
      const c = coords[i];
      const basePt = project(c);
      if (!basePt || !Number.isFinite(basePt.x) || !Number.isFinite(basePt.y)) {
        prevPt = null;
        prevCoord = null;
        continue;
      }
      const frac = Math.min(1, i / denom);
      const lift = liftPx > 0 ? liftPx * Math.sin(Math.PI * frac) : 0;
      const pt = { x: basePt.x, y: basePt.y - lift };

      const wrapped =
        prevCoord &&
        (Math.abs(c[0] - prevCoord[0]) > 180 || Math.hypot(pt.x - prevPt.x, pt.y - prevPt.y) > maxJump);
      if (!prevPt || wrapped) {
        ctx.moveTo(pt.x, pt.y);
      } else {
        ctx.lineTo(pt.x, pt.y);
        hasSegment = true;
      }
      prevCoord = c;
      prevPt = pt;
    }
    return hasSegment;
  };

  // -1. Subtle Deep-Space Starfield on dark globes & Drifting High-Altitude Clouds beneath flights
  if (theme.isDark && trip.projection !== 'mercator') {
    ctx.save();
    for (let i = 0; i < 28; i++) {
      const sx = ((i * 197.3) % 1) * width;
      const sy = ((i * 83.7) % 1) * (height * 0.24);
      const twinkle = 0.25 + 0.35 * Math.sin(timeSec * 1.4 + i * 2.1);
      ctx.fillStyle = `rgba(226, 232, 240, ${twinkle * 0.45})`;
      ctx.beginPath();
      ctx.arc(sx, sy, (i % 3 === 0 ? 1.4 : 0.9) * uiScale, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Soft volumetric parallax clouds drifting cleanly beneath flights & scenic views (pre-baked GPU sprites!)
  const isFlyingNow = frame?.activeLeg?.mode === 'flight' && frame?.phase === 'travel';
  const showCloudLayer = trip.showClouds !== false;
  if (showCloudLayer) {
    const sprites = getCloudSprites();
    if (sprites.length) {
      // Gently swell cloud presence as the plane climbs to cruise altitude, subtle ambient wisps otherwise
      const flightBoost = isFlyingNow ? 0.12 + (frame?.altitude || 0) * 0.26 : 0;
      const baseAlpha = theme.isDark ? 0.15 : 0.22;
      const layerAlpha = Math.min(0.42, baseAlpha + flightBoost);

      ctx.save();
      const cloudDefs = [
        // Back slow high-altitude wisps
        { sprite: 1, yFrac: 0.16, scale: 1.05, speed: 7, offset: 40, alphaMul: 0.72 },
        { sprite: 3, yFrac: 0.34, scale: 0.9, speed: 9, offset: 290, alphaMul: 0.68 },
        { sprite: 1, yFrac: 0.66, scale: 1.15, speed: 6, offset: 150, alphaMul: 0.65 },
        { sprite: 2, yFrac: 0.82, scale: 0.85, speed: 8, offset: 420, alphaMul: 0.6 },
        // Foreground fluffy cumulus drifting faster underneath the jet
        { sprite: 0, yFrac: 0.25, scale: 1.15, speed: 15, offset: 190, alphaMul: 0.95 },
        { sprite: 2, yFrac: 0.51, scale: 1.0, speed: 18, offset: 50, alphaMul: 0.9 },
        { sprite: 0, yFrac: 0.74, scale: 1.25, speed: 14, offset: 360, alphaMul: 0.88 },
      ];

      cloudDefs.forEach((cd) => {
        const spr = sprites[cd.sprite % sprites.length];
        const drawW = 240 * cd.scale * uiScale;
        const drawH = 120 * cd.scale * uiScale;
        const span = width + drawW + 80;
        const x = ((cd.offset + timeSec * cd.speed) % span) - drawW;
        const y = height * cd.yFrac - drawH * 0.5;
        ctx.globalAlpha = layerAlpha * cd.alphaMul;
        ctx.drawImage(spr, x, y, drawW, drawH);
      });
      ctx.restore();
    }
  }

  // 0. Draw Upcoming Route Preview + Vivid Glowing Traveled Trail (with 3D Sky Flight Arcs!)
  const trailStyle = trip.trailStyle || 'neon';
  const useSkyArcs = trip.showSkyArcs !== false;
  const allLegs = timeline?.legMeta || [];

  // 0a. Subtle dashed preview of the full upcoming itinerary
  allLegs.forEach((leg) => {
    if (!leg.coords || leg.coords.length < 2) return;
    const liftPx = useSkyArcs && leg.mode === 'flight' ? getFlightLiftPx(leg.distanceKm) : 0;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.setLineDash([6 * uiScale, 6 * uiScale]);
    ctx.strokeStyle = leg.color || '#38bdf8';
    ctx.globalAlpha = frame ? 0.28 : 0.22;
    ctx.lineWidth = 2.4 * uiScale;
    if (tracePolyline(leg.coords, { liftPx, fullLength: leg.coords.length })) {
      ctx.stroke();
    }
    ctx.restore();
  });

  // 0b. Glowing Traveled Trail left behind the vehicle (or full route when idle at t=0)
  const activeTrails = frame ? frame.traveledByLeg || [] : allLegs;
  activeTrails.forEach((leg, idx) => {
    if (!leg.coords || leg.coords.length < 2) return;
    const color = leg.color || '#38bdf8';
    const fullMeta = allLegs[idx] || leg;
    const fullLen = fullMeta.coords?.length || leg.coords.length;
    const isFlightArc = useSkyArcs && leg.mode === 'flight';
    const liftPx = isFlightArc ? getFlightLiftPx(leg.distanceKm) : 0;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Ground shadow ribbon directly beneath elevated 3D sky flight arcs
    if (isFlightArc) {
      ctx.save();
      ctx.setLineDash([4 * uiScale, 5 * uiScale]);
      ctx.strokeStyle = theme.isDark ? 'rgba(2, 6, 23, 0.55)' : 'rgba(15, 23, 42, 0.28)';
      ctx.lineWidth = 3.2 * uiScale;
      if (tracePolyline(leg.coords, { liftPx: 0 })) ctx.stroke();
      ctx.restore();
    }

    if (trailStyle === 'dashed') {
      ctx.setLineDash([10 * uiScale, 7 * uiScale]);
    }

    // Pass 1: Ultra-fast GPU-friendly outer neon halo (replaces expensive CPU shadowBlur!)
    if (trailStyle === 'neon') {
      ctx.strokeStyle = color;
      ctx.globalAlpha = 0.16;
      ctx.lineWidth = 14 * uiScale;
      if (tracePolyline(leg.coords, { liftPx, fullLength: fullLen })) ctx.stroke();

      ctx.globalAlpha = 0.34;
      ctx.lineWidth = 8.2 * uiScale;
      if (tracePolyline(leg.coords, { liftPx, fullLength: fullLen })) ctx.stroke();
    }

    // Pass 2: Main vivid colored trail
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.98;
    ctx.lineWidth = (trailStyle === 'neon' ? 4.4 : 4.0) * uiScale;
    if (tracePolyline(leg.coords, { liftPx, fullLength: fullLen })) ctx.stroke();

    // Pass 3: Luminous white inner filament for crisp high-contrast visibility over any map
    if (trailStyle !== 'dashed') {
      ctx.strokeStyle = '#ffffff';
      ctx.globalAlpha = trailStyle === 'neon' ? 0.8 : 0.4;
      ctx.lineWidth = 1.45 * uiScale;
      if (tracePolyline(leg.coords, { liftPx, fullLength: fullLen })) ctx.stroke();
    }

    ctx.restore();
  });

  // 1. Draw Stop Pins & City Badges
  const reachedIdx = frame ? frame.reachedStopIndex : stops.length - 1;
  stops.forEach((stop, idx) => {
    const pt = project(stop.coordinates);
    if (!pt || pt.x < -80 || pt.x > width + 80 || pt.y < -80 || pt.y > height + 80) return;

    const isReached = idx <= reachedIdx;
    const isCurrent = frame && frame.phase === 'stop' && frame.activeStopIndex === idx;
    const isFirst = idx === 0;
    const isLast = idx === stops.length - 1;

    // Pulse ring on arrival or active stop
    if (isCurrent || (isReached && idx === reachedIdx)) {
      const pulse = (timeSec * 1.15) % 1;
      ctx.save();
      ctx.strokeStyle = isCurrent ? `rgba(245, 158, 11, ${0.85 * (1 - pulse)})` : `rgba(56, 189, 248, ${0.5 * (1 - pulse)})`;
      ctx.lineWidth = 2.5 * uiScale;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, (10 + pulse * 24) * uiScale, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Glowing pin dot
    ctx.save();
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, (isCurrent ? 8 : isReached ? 6.5 : 5) * uiScale, 0, Math.PI * 2);
    ctx.fillStyle = isFirst ? '#34d399' : isLast ? '#fb7185' : isReached ? '#f59e0b' : 'rgba(148,163,184,0.75)';
    ctx.fill();
    ctx.lineWidth = 2.2 * uiScale;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
    ctx.restore();

    // City label pill (always show reached stops, or all stops when idle/outro)
    if (isReached || !frame || frame.phase === 'outro') {
      const codePrefix = stop.countryCode ? `${stop.countryCode.toUpperCase()} · ` : '';
      const label = `${codePrefix}${stop.name}`;
      const fontSize = Math.round((isCurrent ? 13 : 11.5) * uiScale);
      ctx.save();
      ctx.font = `600 ${fontSize}px "Space Grotesk", "Plus Jakarta Sans", sans-serif`;
      const textW = ctx.measureText(label).width;
      const padX = 10 * uiScale;
      const pillH = 24 * uiScale;
      const pillW = textW + padX * 2;
      const pillX = pt.x - pillW / 2;
      const pillY = pt.y - pillH - 13 * uiScale;

      // Soft elevation drop shadow via fast offset fill (avoids expensive per-frame shadowBlur!)
      ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
      roundRectPath(ctx, pillX, pillY + 2 * uiScale, pillW, pillH, 999);
      ctx.fill();

      ctx.fillStyle = isCurrent ? 'rgba(245, 158, 11, 0.94)' : theme.hudBg;
      roundRectPath(ctx, pillX, pillY, pillW, pillH, 999);
      ctx.fill();

      ctx.strokeStyle = isCurrent ? '#fef3c7' : theme.hudBorder;
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = isCurrent ? '#0f172a' : theme.hudText;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, pt.x, pillY + pillH / 2 + 0.5);
      ctx.restore();
    }
  });

  // 2. Draw Moving Vehicle & Floating Distance Pill (elevated into 3D sky on flight legs!)
  if (frame && frame.phase !== 'outro' && frame.position) {
    const basePosPx = project(frame.position);
    if (basePosPx) {
      const leg = frame.activeLeg;
      const mode = leg?.mode || 'flight';
      const color = leg?.color || '#38bdf8';
      const liftPx =
        useSkyArcs && mode === 'flight' ? getFlightLiftPx(leg?.distanceKm) * (frame.altitude || 0) : 0;
      const posPx = { x: basePosPx.x, y: basePosPx.y - liftPx };

      // Compute screen-space angle along the (possibly elevated!) route so aircraft nose pitches cleanly on takeoff/landing
      let angleRad = (frame.bearing * Math.PI) / 180;
      if (leg && leg.coords && leg.coords.length >= 2) {
        const traveled = frame.traveledByLeg?.[frame.traveledByLeg.length - 1]?.coords;
        if (traveled && traveled.length >= 2) {
          const idxA = Math.max(0, traveled.length - 3);
          const idxB = traveled.length - 1;
          const fullDenom = Math.max(1, leg.coords.length - 1);
          const maxLift = useSkyArcs && mode === 'flight' ? getFlightLiftPx(leg.distanceKm) : 0;
          const rawA = project(traveled[idxA]);
          const rawB = project(traveled[idxB]);
          if (rawA && rawB) {
            const pA = { x: rawA.x, y: rawA.y - maxLift * Math.sin(Math.PI * Math.min(1, idxA / fullDenom)) };
            const pB = { x: rawB.x, y: rawB.y - maxLift * Math.sin(Math.PI * Math.min(1, idxB / fullDenom)) };
            if (Math.hypot(pB.x - pA.x, pB.y - pA.y) > 0.5) {
              angleRad = Math.atan2(pB.y - pA.y, pB.x - pA.x) + Math.PI / 2;
            }
          }
        }
      }

      drawVehicleOnCanvas(
        ctx,
        mode,
        posPx.x,
        posPx.y,
        angleRad,
        1.15 * uiScale,
        frame.altitude || 0,
        color,
        timeSec
      );

      // Live floating distance badge next to vehicle
      if (trip.showDistancePill !== false && frame.phase === 'travel') {
        const distText = formatDistance(frame.legDistanceSoFarKm, unit);
        const pillFont = Math.round(12 * uiScale);
        ctx.save();
        ctx.font = `700 ${pillFont}px "JetBrains Mono", monospace`;
        const tw = ctx.measureText(distText).width;
        const pw = tw + 24 * uiScale;
        const ph = 24 * uiScale;
        const px = Math.min(width - pw - 12, Math.max(12, posPx.x + 24 * uiScale));
        const py = Math.min(height - ph - 12, Math.max(12, posPx.y - ph / 2));

        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        roundRectPath(ctx, px, py + 2 * uiScale, pw, ph, 8 * uiScale);
        ctx.fill();
        ctx.fillStyle = 'rgba(7, 11, 22, 0.88)';
        roundRectPath(ctx, px, py, pw, ph, 8 * uiScale);
        ctx.fill();
        ctx.strokeStyle = `${color}aa`;
        ctx.lineWidth = 1.25;
        ctx.stroke();

        // Glowing indicator dot
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(px + 9 * uiScale, py + ph / 2, 3.2 * uiScale, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#f8fafc';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(distText, px + 16 * uiScale, py + ph / 2 + 0.5);
        ctx.restore();
      }
    }
  }

  // 3. Top Broadcast Telemetry HUD
  if (trip.showHud !== false && (!frame || frame.phase !== 'outro')) {
    const pad = Math.round(16 * uiScale);
    const cardW = Math.min(width - pad * 2, isCompact ? width - pad * 2 : 340 * uiScale);
    const cardH = Math.round(66 * uiScale);

    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    roundRectPath(ctx, pad, pad + 3 * uiScale, cardW, cardH, 16 * uiScale);
    ctx.fill();
    ctx.fillStyle = theme.hudBg;
    roundRectPath(ctx, pad, pad, cardW, cardH, 16 * uiScale);
    ctx.fill();
    ctx.strokeStyle = theme.hudBorder;
    ctx.lineWidth = 1;
    ctx.stroke();

    // Trip Title + Active DAY pill
    const activeDay =
      frame?.phase === 'travel'
        ? frame.activeLeg?.toStop?.day || frame.activeLeg?.fromStop?.day || 1
        : frame?.activeStop?.day || stops[0]?.day || 1;
    const dayBadgeText = `DAY ${activeDay}`;
    ctx.font = `700 ${Math.round(10 * uiScale)}px "JetBrains Mono", monospace`;
    const badgeW = ctx.measureText(dayBadgeText).width + 14 * uiScale;
    const badgeH = 18 * uiScale;
    ctx.fillStyle = 'rgba(245, 158, 11, 0.22)';
    roundRectPath(ctx, pad + 14 * uiScale, pad + 10 * uiScale, badgeW, badgeH, 6 * uiScale);
    ctx.fill();
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.55)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#fbbf24';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(dayBadgeText, pad + 14 * uiScale + badgeW / 2, pad + 10 * uiScale + badgeH / 2 + 0.5);

    ctx.fillStyle = theme.hudText;
    ctx.font = `700 ${Math.round(14.5 * uiScale)}px "Space Grotesk", sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    const titleStr = (trip.title || 'Untitled Journey').slice(0, 19);
    ctx.fillText(titleStr, pad + 20 * uiScale + badgeW, pad + 10 * uiScale);

    // Active leg subtitle
    const activeLeg = frame?.activeLeg;
    const modeMeta = getTransportMeta(activeLeg?.mode || 'flight');
    const subStr = activeLeg
      ? `${activeLeg.fromStop?.name || ''}  ${modeMeta.emoji}  ${activeLeg.toStop?.name || ''}`
      : `${stops[0]?.name || ''} → ${stops[stops.length - 1]?.name || ''}`;
    ctx.fillStyle = 'rgba(203, 213, 225, 0.85)';
    ctx.font = `500 ${Math.round(11.5 * uiScale)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(subStr.slice(0, 32), pad + 14 * uiScale, pad + 37 * uiScale);

    // Right side live Odometer + Days Count
    const totalKm = frame ? frame.totalDistanceSoFarKm : timeline?.totalDistanceKm || 0;
    const odoText = formatDistance(totalKm, unit);
    ctx.fillStyle = '#fbbf24';
    ctx.font = `700 ${Math.round(14.5 * uiScale)}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'right';
    ctx.fillText(odoText, pad + cardW - 14 * uiScale, pad + 12 * uiScale);

    const totalDays = Math.max(1, ...stops.map((s) => s.day || 1));
    ctx.fillStyle = 'rgba(148, 163, 184, 0.9)';
    ctx.font = `600 ${Math.round(10.5 * uiScale)}px "JetBrains Mono", monospace`;
    ctx.fillText(`${stops.length} stops · ${totalDays}d`, pad + cardW - 14 * uiScale, pad + 38 * uiScale);
    ctx.restore();
  }

  // 4. Polaroid Memory Popup at Stops (Photos or Notes!)
  if (trip.showPhotos !== false && frame && frame.phase === 'stop' && frame.activeStop) {
    const stop = frame.activeStop;
    const firstPhoto = stop.photos && stop.photos[0];
    const hasNote = Boolean(stop.note && stop.note.trim());

    if (firstPhoto || hasNote) {
      // Smooth enter/exit envelope
      const p = frame.segProgress;
      const enter = easeOutQuint(Math.min(1, p / 0.28));
      const exit = p > 0.82 ? 1 - (p - 0.82) / 0.18 : 1;
      const alpha = Math.max(0, Math.min(1, enter * exit));

      if (alpha > 0.02) {
        ctx.save();
        ctx.globalAlpha = alpha;
        const cardW = Math.min(width - 36, (firstPhoto ? 245 : 265) * uiScale);
        const photoH = firstPhoto ? 142 * uiScale : 0;
        const cardH = (firstPhoto ? 208 : 78) * uiScale;
        const cx = width / 2;
        const yOffset = (1 - enter) * 26;
        const x = cx - cardW / 2;
        const y = height - cardH - 26 * uiScale + yOffset;

        ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
        ctx.shadowBlur = 26;
        ctx.fillStyle = firstPhoto ? '#f8fafc' : 'rgba(11, 15, 25, 0.9)';
        roundRectPath(ctx, x, y, cardW, cardH, 16 * uiScale);
        ctx.fill();
        ctx.shadowBlur = 0;

        if (!firstPhoto) {
          ctx.strokeStyle = 'rgba(245, 158, 11, 0.45)';
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }

        if (firstPhoto) {
          const img = preloadImage(firstPhoto.url);
          const pad = 10 * uiScale;
          const imgW = cardW - pad * 2;
          ctx.save();
          roundRectPath(ctx, x + pad, y + pad, imgW, photoH, 10 * uiScale);
          ctx.clip();
          if (img && img.complete && img.naturalWidth > 0) {
            // Center-crop cover fit
            const ir = img.naturalWidth / img.naturalHeight;
            const br = imgW / photoH;
            let sx = 0, sy = 0, sw = img.naturalWidth, sh = img.naturalHeight;
            if (ir > br) {
              sw = img.naturalHeight * br;
              sx = (img.naturalWidth - sw) / 2;
            } else {
              sh = img.naturalWidth / br;
              sy = (img.naturalHeight - sh) / 2;
            }
            ctx.drawImage(img, sx, sy, sw, sh, x + pad, y + pad, imgW, photoH);
          } else {
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(x + pad, y + pad, imgW, photoH);
          }
          ctx.restore();

          ctx.fillStyle = '#0f172a';
          ctx.font = `700 ${Math.round(13.5 * uiScale)}px "Space Grotesk", sans-serif`;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'top';
          ctx.fillText(stop.name, x + 12 * uiScale, y + photoH + 18 * uiScale);

          ctx.fillStyle = '#64748b';
          ctx.font = `600 ${Math.round(10.5 * uiScale)}px "JetBrains Mono", monospace`;
          ctx.textAlign = 'right';
          ctx.fillText(`DAY ${stop.day || 1}`, x + cardW - 12 * uiScale, y + photoH + 20 * uiScale);

          ctx.fillStyle = '#334155';
          ctx.font = `500 ${Math.round(11 * uiScale)}px "Plus Jakarta Sans", sans-serif`;
          ctx.textAlign = 'left';
          const cap = (firstPhoto.caption || stop.note || '').slice(0, 42);
          ctx.fillText(cap, x + 12 * uiScale, y + photoH + 38 * uiScale);
        } else {
          ctx.fillStyle = '#fbbf24';
          ctx.font = `700 ${Math.round(13 * uiScale)}px "Space Grotesk", sans-serif`;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'top';
          ctx.fillText(stop.name, x + 14 * uiScale, y + 14 * uiScale);

          ctx.fillStyle = '#94a3b8';
          ctx.font = `600 ${Math.round(10.5 * uiScale)}px "JetBrains Mono", monospace`;
          ctx.textAlign = 'right';
          ctx.fillText(`DAY ${stop.day || 1}`, x + cardW - 14 * uiScale, y + 16 * uiScale);

          ctx.fillStyle = '#e2e8f0';
          ctx.font = `500 ${Math.round(11.5 * uiScale)}px "Plus Jakarta Sans", sans-serif`;
          ctx.textAlign = 'left';
          ctx.fillText(stop.note.slice(0, 56), x + 14 * uiScale, y + 39 * uiScale);
        }
        ctx.restore();
      }
    }
  }

  // 5. Cinematic Trip Recap Outro Card (opt-in only!)
  if (Boolean(trip.showOutro) && frame && frame.phase === 'outro') {
    const t = easeOutQuint(Math.min(1, frame.outroProgress / 0.35));
    ctx.save();
    ctx.fillStyle = `rgba(5, 8, 18, ${0.68 * t})`;
    ctx.fillRect(0, 0, width, height);

    ctx.globalAlpha = t;
    const cardW = Math.min(width - 40, 360 * uiScale);
    const cardH = Math.min(height - 60, 290 * uiScale);
    const cx = width / 2;
    const cy = height / 2;
    const x = cx - cardW / 2;
    const y = cy - cardH / 2 + (1 - t) * 24;

    ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
    ctx.shadowBlur = 32;
    const grad = ctx.createLinearGradient(x, y, x + cardW, y + cardH);
    grad.addColorStop(0, 'rgba(15, 23, 42, 0.94)');
    grad.addColorStop(1, 'rgba(7, 11, 22, 0.97)');
    ctx.fillStyle = grad;
    roundRectPath(ctx, x, y, cardW, cardH, 24 * uiScale);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.42)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Badge
    ctx.fillStyle = '#fbbf24';
    ctx.font = `700 ${Math.round(10.5 * uiScale)}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('TRIP RECAP', cx, y + 24 * uiScale);

    // Title
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 ${Math.round(24 * uiScale)}px "Space Grotesk", sans-serif`;
    ctx.fillText((trip.title || 'My Journey').slice(0, 22), cx, y + 46 * uiScale);

    // Route summary line
    const routeLine = `${stops[0]?.name || ''}  →  ${stops[stops.length - 1]?.name || ''}`;
    ctx.fillStyle = '#94a3b8';
    ctx.font = `500 ${Math.round(12.5 * uiScale)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(routeLine, cx, y + 80 * uiScale);

    // 3 Stat Tiles
    const totalDays = Math.max(1, ...stops.map((s) => s.day || 1));
    const stats = [
      { label: 'DISTANCE', value: formatDistance(timeline?.totalDistanceKm || 0, unit) },
      { label: 'DAYS', value: `${totalDays}` },
      { label: 'STOPS', value: `${stops.length}` },
    ];
    const tileGap = 10 * uiScale;
    const tileW = (cardW - 44 * uiScale - tileGap * 2) / 3;
    const tileY = y + 116 * uiScale;
    const tileH = 74 * uiScale;

    stats.forEach((st, idx) => {
      const tx = x + 22 * uiScale + idx * (tileW + tileGap);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
      roundRectPath(ctx, tx, tileY, tileW, tileH, 12 * uiScale);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = '#f8fafc';
      ctx.font = `700 ${Math.round(16 * uiScale)}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.fillText(st.value, tx + tileW / 2, tileY + 18 * uiScale);

      ctx.fillStyle = '#94a3b8';
      ctx.font = `600 ${Math.round(9 * uiScale)}px "JetBrains Mono", monospace`;
      ctx.fillText(st.label, tx + tileW / 2, tileY + 48 * uiScale);
    });

    // Modes & country codes row
    const modeEmojis = [...new Set((trip.legs || []).map((l) => getTransportMeta(l.mode).emoji))].join('  ');
    const codes = [...new Set(stops.map((s) => s.countryCode).filter(Boolean))].slice(0, 6).join(' · ');
    ctx.fillStyle = '#cbd5e1';
    ctx.font = `600 ${Math.round(14 * uiScale)}px "JetBrains Mono", sans-serif`;
    ctx.fillText(`${codes ? codes + '   ' : ''}${modeEmojis}`, cx, y + 210 * uiScale);

    // Subtle brand footer
    ctx.fillStyle = 'rgba(148, 163, 184, 0.72)';
    ctx.font = `600 ${Math.round(10.5 * uiScale)}px "Space Grotesk", sans-serif`;
    ctx.fillText('✦ CREATED WITH TRAVEL-DUO', cx, y + cardH - 30 * uiScale);
    ctx.restore();
  }

  // 6. Optional Instagram Reels / TikTok Safe-Zone Guide (only shown in preview, never exported!)
  if (showSafeZones && trip.aspectRatio === '9:16') {
    ctx.save();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.35)';
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 1.2;
    // Right action column (Like/Comment/Share buttons)
    ctx.strokeRect(width - 68, height * 0.48, 56, height * 0.34);
    // Bottom caption zone
    ctx.strokeRect(14, height * 0.84, width - 28, height * 0.13);
    ctx.fillStyle = 'rgba(251, 191, 36, 0.65)';
    ctx.font = '600 9px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText('REELS SAFE ZONE', 20, height * 0.84 - 6);
    ctx.restore();
  }
}
