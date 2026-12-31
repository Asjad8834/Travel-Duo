export const TRANSPORT_MODES = [
  { id: 'flight', label: 'Flight', emoji: '✈️', defaultColor: '#38bdf8' },
  { id: 'car', label: 'Car', emoji: '🚗', defaultColor: '#f59e0b' },
  { id: 'train', label: 'Train', emoji: '🚄', defaultColor: '#a855f7' },
  { id: 'motorcycle', label: 'Moto', emoji: '🏍️', defaultColor: '#f43f5e' },
  { id: 'ship', label: 'Ship', emoji: '⛴️', defaultColor: '#06b6d4' },
  { id: 'bus', label: 'Bus', emoji: '🚌', defaultColor: '#fb923c' },
  { id: 'bike', label: 'Bike', emoji: '🚲', defaultColor: '#34d399' },
  { id: 'walk', label: 'Trek', emoji: '🥾', defaultColor: '#a3e635' },
];

export const ROUTE_COLORS = [
  '#38bdf8',
  '#f59e0b',
  '#f43f5e',
  '#a855f7',
  '#34d399',
  '#fb923c',
  '#ec4899',
  '#06b6d4',
];

export function getTransportMeta(mode) {
  return TRANSPORT_MODES.find((m) => m.id === mode) || TRANSPORT_MODES[0];
}

/**
 * Draws a crisp, cinema-grade directional vector vehicle onto any 2D canvas
 * (used for both the live 60fps overlay AND the recorded MP4/WebM Reel!).
 * angleRad = 0 points NORTH (upwards); rotates clockwise by geographic bearing.
 */
export function drawVehicleOnCanvas(ctx, mode, x, y, angleRad, scale = 1, altitude = 0, color = '#38bdf8', timeSec = 0) {
  ctx.save();

  // Dynamic altitude lift for flights (aircraft climbs larger & casts offset ground shadow)
  const liftScale = mode === 'flight' ? 1 + altitude * 0.42 : 1;
  const s = scale * liftScale;
  const shadowOffsetX = mode === 'flight' ? 8 + altitude * 28 : 3;
  const shadowOffsetY = mode === 'flight' ? 10 + altitude * 34 : 4;

  // Ambient aura glow beneath vehicle
  const glowGrad = ctx.createRadialGradient(x, y, 2, x, y, 30 * s);
  glowGrad.addColorStop(0, `${color}55`);
  glowGrad.addColorStop(1, `${color}00`);
  ctx.fillStyle = glowGrad;
  ctx.beginPath();
  ctx.arc(x, y, 30 * s, 0, Math.PI * 2);
  ctx.fill();

  // Water wake ripples for ship
  if (mode === 'ship') {
    const pulse = (timeSec * 1.4) % 1;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angleRad);
    ctx.strokeStyle = `rgba(186, 230, 253, ${0.65 * (1 - pulse)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-6 * s, 10 * s);
    ctx.lineTo(-14 * s - pulse * 8, 26 * s + pulse * 10);
    ctx.moveTo(6 * s, 10 * s);
    ctx.lineTo(14 * s + pulse * 8, 26 * s + pulse * 10);
    ctx.stroke();
    ctx.restore();
  }

  // Soft ground shadow
  ctx.save();
  ctx.translate(x + shadowOffsetX, y + shadowOffsetY);
  ctx.rotate(angleRad);
  ctx.scale(s * (mode === 'flight' ? 0.86 : 0.96), s * (mode === 'flight' ? 0.86 : 0.96));
  ctx.globalAlpha = mode === 'flight' ? Math.max(0.18, 0.42 - altitude * 0.18) : 0.35;
  drawVehicleSilhouette(ctx, mode, '#020617', true);
  ctx.restore();

  // Main detailed vehicle sprite
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angleRad);
  ctx.scale(s, s);
  drawVehicleSilhouette(ctx, mode, color, false);
  ctx.restore();

  ctx.restore();
}

function drawVehicleSilhouette(ctx, mode, accent, shadowOnly) {
  if (mode === 'flight') {
    // Sleek commercial jet pointing North (-Y)
    ctx.fillStyle = shadowOnly ? '#020617' : '#f8fafc';
    ctx.strokeStyle = shadowOnly ? 'transparent' : 'rgba(15, 23, 42, 0.55)';
    ctx.lineWidth = 1.2;

    // Swept main wings
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(24, 5);
    ctx.lineTo(22, 9);
    ctx.lineTo(4, 3);
    ctx.lineTo(-4, 3);
    ctx.lineTo(-22, 9);
    ctx.lineTo(-24, 5);
    ctx.closePath();
    ctx.fill();
    if (!shadowOnly) ctx.stroke();

    // Tail wings
    ctx.beginPath();
    ctx.moveTo(0, 12);
    ctx.lineTo(10, 18);
    ctx.lineTo(9, 20.5);
    ctx.lineTo(0, 17);
    ctx.lineTo(-9, 20.5);
    ctx.lineTo(-10, 18);
    ctx.closePath();
    ctx.fill();

    // Fuselage
    ctx.beginPath();
    ctx.moveTo(0, -22);
    ctx.quadraticCurveTo(4.2, -14, 3.6, 8);
    ctx.lineTo(1.6, 19);
    ctx.lineTo(-1.6, 19);
    ctx.lineTo(-3.6, 8);
    ctx.quadraticCurveTo(-4.2, -14, 0, -22);
    ctx.closePath();
    ctx.fill();
    if (!shadowOnly) ctx.stroke();

    if (!shadowOnly) {
      // Accent wingtips & tail stripe
      ctx.fillStyle = accent;
      ctx.fillRect(-1.1, 10, 2.2, 8);
      // Engines
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.ellipse(-9, 1, 2.2, 4.2, 0, 0, Math.PI * 2);
      ctx.ellipse(9, 1, 2.2, 4.2, 0, 0, Math.PI * 2);
      ctx.fill();
      // Cockpit glass
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(0, -14.5, 2.1, Math.PI, 0);
      ctx.fill();
    }
    return;
  }

  if (mode === 'car' || mode === 'bus') {
    const w = mode === 'bus' ? 8.5 : 8.2;
    const h = mode === 'bus' ? 19 : 14.5;
    ctx.fillStyle = shadowOnly ? '#020617' : accent;
    roundRect(ctx, -w, -h, w * 2, h * 2, 5);
    ctx.fill();
    if (!shadowOnly) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      // Windshield
      ctx.fillStyle = '#0f172a';
      roundRect(ctx, -w + 2, -h + 4, (w - 2) * 2, mode === 'bus' ? 6 : 5.5, 2.5);
      ctx.fill();
      // Rear glass
      roundRect(ctx, -w + 2.5, h - 8, (w - 2.5) * 2, 3.5, 1.5);
      ctx.fill();
      // Headlight beams
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(-w + 2.5, -h + 1, 1.7, 0, Math.PI * 2);
      ctx.arc(w - 2.5, -h + 1, 1.7, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }

  if (mode === 'train') {
    // Multi-car bullet train
    ctx.fillStyle = shadowOnly ? '#020617' : '#f8fafc';
    roundRect(ctx, -6, -21, 12, 20, 6);
    ctx.fill();
    roundRect(ctx, -5.5, 1, 11, 16, 3);
    ctx.fill();
    if (!shadowOnly) {
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      // Accent racing stripe
      ctx.fillStyle = accent;
      ctx.fillRect(-5.5, -10, 11, 3.2);
      ctx.fillRect(-5.2, 6, 10.4, 3);
      // Bullet nose visor
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(0, -14.5, 3.8, Math.PI, 0);
      ctx.fill();
    }
    return;
  }

  if (mode === 'ship') {
    ctx.fillStyle = shadowOnly ? '#020617' : '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(0, -21);
    ctx.quadraticCurveTo(9, -10, 7.5, 16);
    ctx.lineTo(-7.5, 16);
    ctx.quadraticCurveTo(-9, -10, 0, -21);
    ctx.closePath();
    ctx.fill();
    if (!shadowOnly) {
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = accent;
      roundRect(ctx, -4.5, -6, 9, 16, 3);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      roundRect(ctx, -3.5, -9, 7, 3.5, 1.5);
      ctx.fill();
    }
    return;
  }

  // Motorcycle / Bike / Walk -> Sleek luminous directional badge
  ctx.fillStyle = shadowOnly ? '#020617' : accent;
  ctx.beginPath();
  ctx.arc(0, 0, 12, 0, Math.PI * 2);
  ctx.fill();
  if (!shadowOnly) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    // Forward chevron arrow
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(5.5, 4);
    ctx.lineTo(0, 1.2);
    ctx.lineTo(-5.5, 4);
    ctx.closePath();
    ctx.fill();
  }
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
