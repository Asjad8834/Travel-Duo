const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;
const EARTH_RADIUS_KM = 6371;

export function haversineKm([lng1, lat1], [lng2, lat2]) {
  const dLat = (lat2 - lat1) * DEG2RAD;
  const dLng = (lng2 - lng1) * DEG2RAD;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * DEG2RAD) * Math.cos(lat2 * DEG2RAD) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(a)));
}

export function bearingBetween([lng1, lat1], [lng2, lat2]) {
  const phi1 = lat1 * DEG2RAD;
  const phi2 = lat2 * DEG2RAD;
  const dLambda = (lng2 - lng1) * DEG2RAD;
  const y = Math.sin(dLambda) * Math.cos(phi2);
  const x = Math.cos(phi1) * Math.sin(phi2) - Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLambda);
  return ((Math.atan2(y, x) * RAD2DEG) + 360) % 360;
}

export function greatCircleArc(from, to, steps = 72, bowFactor = 0.08) {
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
  if (omega < 1e-5) return [from, to];

  const distKm = omega * EARTH_RADIUS_KM;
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
      lng + perpLng * bow,
      Math.max(-85, Math.min(85, lat + perpLat * bow)),
    ]);
  }
  return coords;
}

export function curvedScenicPath(from, to, steps = 54, curvature = 0.12) {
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
    coords.push([
      inv * inv * lng1 + 2 * inv * t * ctrlLng + t * t * lng2,
      inv * inv * lat1 + 2 * inv * t * ctrlLat + t * t * lat2,
    ]);
  }
  return coords;
}

export function polylineCumulativeDistances(coords) {
  const cum = [0];
  for (let i = 1; i < coords.length; i++) {
    cum.push(cum[i - 1] + haversineKm(coords[i - 1], coords[i]));
  }
  return cum;
}

export function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function easeOutQuint(t) {
  return 1 - Math.pow(1 - t, 5);
}

/**
 * Sample a point, bearing, and partial traveled polyline along a leg geometry at progress t in [0..1].
 */
export function samplePolyline(coords, cumDist, progress) {
  if (!coords || coords.length < 2) {
    const pt = coords?.[0] || [77.209, 28.6139];
    return { position: pt, bearing: 0, partialCoords: [pt], distanceKm: 0 };
  }

  const clamped = Math.max(0, Math.min(1, progress));
  const totalDist = cumDist[cumDist.length - 1] || 1;
  const targetDist = clamped * totalDist;

  let idx = 0;
  while (idx < cumDist.length - 2 && cumDist[idx + 1] < targetDist) {
    idx++;
  }

  const segStart = cumDist[idx];
  const segEnd = cumDist[idx + 1];
  const segSpan = Math.max(1e-7, segEnd - segStart);
  const localT = Math.max(0, Math.min(1, (targetDist - segStart) / segSpan));

  const a = coords[idx];
  const b = coords[idx + 1];
  const pos = [a[0] + (b[0] - a[0]) * localT, a[1] + (b[1] - a[1]) * localT];

  // Look slightly ahead for silky smooth bearing transitions
  const lookAheadIdx = Math.min(coords.length - 1, idx + 2);
  const lookBackIdx = Math.max(0, idx - 1);
  const bearing = bearingBetween(coords[lookBackIdx], coords[lookAheadIdx]);

  const partialCoords = coords.slice(0, idx + 1);
  partialCoords.push(pos);

  return {
    position: pos,
    bearing,
    partialCoords,
    distanceKm: targetDist,
  };
}

/**
 * Builds the master animation timeline with stop beats, travel segments, and optional recap outro.
 */
export function buildTimeline(stops, legs, { showOutro = true } = {}) {
  if (!stops || stops.length < 2) {
    return { segments: [], totalDuration: 0, totalDistanceKm: 0, legMeta: [] };
  }

  const segments = [];
  const legMeta = [];
  let cursor = 0;
  let totalDistanceKm = 0;

  // Initial brief arrival beat at stop 0
  const startBeat = 0.9;
  segments.push({
    type: 'stop',
    stopIndex: 0,
    start: cursor,
    end: cursor + startBeat,
  });
  cursor += startBeat;

  for (let i = 0; i < stops.length - 1; i++) {
    const leg = legs[i] || {
      id: `leg-${i}`,
      mode: 'flight',
      color: '#38bdf8',
      durationSec: 4.2,
    };
    const from = stops[i].coordinates;
    const to = stops[i + 1].coordinates;
    const coords =
      leg.geometry && leg.geometry.length >= 2
        ? leg.geometry
        : leg.mode === 'flight'
          ? greatCircleArc(from, to, 72)
          : curvedScenicPath(from, to, 54);
    const cumDist = polylineCumulativeDistances(coords);
    const distKm = leg.distanceKm || cumDist[cumDist.length - 1];
    totalDistanceKm += distKm;

    legMeta.push({
      ...leg,
      coords,
      cumDist,
      distanceKm: distKm,
      fromStop: stops[i],
      toStop: stops[i + 1],
    });

    const travelDur = Math.max(2.2, Number(leg.durationSec) || 4.2);
    segments.push({
      type: 'travel',
      legIndex: i,
      start: cursor,
      end: cursor + travelDur,
    });
    cursor += travelDur;

    // Arrival pause beat (longer if the stop has photos or notes!)
    const destStop = stops[i + 1];
    const hasPhoto = destStop.photos && destStop.photos.length > 0;
    const stayDur = hasPhoto ? Math.max(2.2, Number(destStop.staySeconds) || 2.2) : Number(destStop.staySeconds) || 1.15;
    segments.push({
      type: 'stop',
      stopIndex: i + 1,
      legIndex: i,
      start: cursor,
      end: cursor + stayDur,
    });
    cursor += stayDur;
  }

  if (showOutro) {
    const outroDur = 3.2;
    segments.push({
      type: 'outro',
      start: cursor,
      end: cursor + outroDur,
    });
    cursor += outroDur;
  }

  return {
    segments,
    legMeta,
    totalDuration: cursor,
    totalDistanceKm: Math.round(totalDistanceKm),
  };
}

/**
 * Computes exact animation frame state at playback time `t`.
 */
export function sampleTimeline(timeline, stops, t) {
  if (!timeline || !timeline.segments.length || !stops || stops.length < 2) {
    return null;
  }

  const clampedT = Math.max(0, Math.min(timeline.totalDuration, t));
  let activeSeg = timeline.segments[timeline.segments.length - 1];
  for (const seg of timeline.segments) {
    if (clampedT >= seg.start && clampedT <= seg.end) {
      activeSeg = seg;
      break;
    }
  }

  const segSpan = Math.max(1e-5, activeSeg.end - activeSeg.start);
  const segT = Math.max(0, Math.min(1, (clampedT - activeSeg.start) / segSpan));

  const traveledByLeg = [];
  let totalDistSoFar = 0;

  if (activeSeg.type === 'stop') {
    const stopIdx = activeSeg.stopIndex;
    for (let i = 0; i < timeline.legMeta.length; i++) {
      if (i < stopIdx) {
        traveledByLeg.push({
          ...timeline.legMeta[i],
          coords: timeline.legMeta[i].coords,
          completed: true,
        });
        totalDistSoFar += timeline.legMeta[i].distanceKm;
      }
    }
    const currentStop = stops[stopIdx];
    const prevLeg = stopIdx > 0 ? timeline.legMeta[stopIdx - 1] : timeline.legMeta[0];
    const nextLeg = timeline.legMeta[Math.min(stopIdx, timeline.legMeta.length - 1)];
    const lastCoords = prevLeg?.coords || [currentStop.coordinates];
    const lastBearing =
      lastCoords.length >= 2
        ? bearingBetween(lastCoords[Math.max(0, lastCoords.length - 3)], lastCoords[lastCoords.length - 1])
        : 0;

    return {
      phase: 'stop',
      time: clampedT,
      progress: clampedT / timeline.totalDuration,
      segProgress: segT,
      activeStopIndex: stopIdx,
      reachedStopIndex: stopIdx,
      activeStop: currentStop,
      activeLegIndex: Math.min(stopIdx, timeline.legMeta.length - 1),
      activeLeg: stopIdx > 0 ? prevLeg : nextLeg,
      position: currentStop.coordinates,
      bearing: lastBearing,
      altitude: 0,
      legDistanceSoFarKm: stopIdx > 0 ? prevLeg.distanceKm : 0,
      totalDistanceSoFarKm: totalDistSoFar,
      traveledByLeg,
      outroProgress: 0,
    };
  }

  if (activeSeg.type === 'travel') {
    const legIdx = activeSeg.legIndex;
    const leg = timeline.legMeta[legIdx];
    const easedT = easeInOutCubic(segT);

    for (let i = 0; i < legIdx; i++) {
      traveledByLeg.push({
        ...timeline.legMeta[i],
        coords: timeline.legMeta[i].coords,
        completed: true,
      });
      totalDistSoFar += timeline.legMeta[i].distanceKm;
    }

    const sampled = samplePolyline(leg.coords, leg.cumDist, easedT);
    traveledByLeg.push({
      ...leg,
      coords: sampled.partialCoords,
      completed: false,
    });
    totalDistSoFar += sampled.distanceKm;

    const altitude = leg.mode === 'flight' ? Math.sin(Math.PI * easedT) : 0;

    return {
      phase: 'travel',
      time: clampedT,
      progress: clampedT / timeline.totalDuration,
      segProgress: easedT,
      activeStopIndex: legIdx,
      reachedStopIndex: legIdx,
      activeStop: null,
      activeLegIndex: legIdx,
      activeLeg: leg,
      position: sampled.position,
      bearing: sampled.bearing,
      altitude,
      legDistanceSoFarKm: sampled.distanceKm,
      totalDistanceSoFarKm: totalDistSoFar,
      traveledByLeg,
      outroProgress: 0,
    };
  }

  // Outro phase: full route visible
  for (let i = 0; i < timeline.legMeta.length; i++) {
    traveledByLeg.push({
      ...timeline.legMeta[i],
      coords: timeline.legMeta[i].coords,
      completed: true,
    });
    totalDistSoFar += timeline.legMeta[i].distanceKm;
  }

  const lastStop = stops[stops.length - 1];
  return {
    phase: 'outro',
    time: clampedT,
    progress: clampedT / timeline.totalDuration,
    segProgress: segT,
    activeStopIndex: stops.length - 1,
    reachedStopIndex: stops.length - 1,
    activeStop: lastStop,
    activeLegIndex: timeline.legMeta.length - 1,
    activeLeg: timeline.legMeta[timeline.legMeta.length - 1],
    position: lastStop.coordinates,
    bearing: 0,
    altitude: 0,
    legDistanceSoFarKm: timeline.legMeta[timeline.legMeta.length - 1]?.distanceKm || 0,
    totalDistanceSoFarKm: totalDistSoFar,
    traveledByLeg,
    outroProgress: segT,
  };
}

export function getTripBounds(stops) {
  if (!stops || !stops.length) return [[-10, 20], [80, 50]];
  let minLng = Infinity;
  let maxLng = -Infinity;
  let minLat = Infinity;
  let maxLat = -Infinity;
  for (const s of stops) {
    const [lng, lat] = s.coordinates;
    if (lng < minLng) minLng = lng;
    if (lng > maxLng) maxLng = lng;
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
  }
  const padLng = Math.max(0.6, (maxLng - minLng) * 0.22);
  const padLat = Math.max(0.6, (maxLat - minLat) * 0.22);
  return [
    [Math.max(-179, minLng - padLng), Math.max(-80, minLat - padLat)],
    [Math.min(179, maxLng + padLng), Math.min(80, maxLat + padLat)],
  ];
}
