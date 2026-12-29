// The real places around the player, and when one has been reached.
import { distanceMeters, bearingDegrees } from './10-measure-the-ground.js';

export const MAX_RADIUS = 3000; // the furthest anything is looked for, in meters
export const KIND_LABEL = { green: 'Park', water: 'Water', transit: 'Subway', faith: 'Faith', books: 'Library', civic: 'Civic', food: 'Cafe', square: 'Square', art: 'Art', corner: 'Corner', dest: 'To', stop: 'Stop' };
// The word shown for a place: its own when it has one (a viewpoint, a beach), else its kind's.
export const placeLabel = (o) => o.label || KIND_LABEL[o.kind] || 'Place';

export function candidates(pos, data, { min = 100, max = 700 } = {}) {
  const out = [];
  const add = (kind, name, lat, lon, label) => {
    const dist = distanceMeters(pos, { lat, lon });
    if (dist >= min && dist <= max) out.push({ kind, name, lat, lon, dist, bearing: bearingDegrees(pos, { lat, lon }), ...(label ? { label } : {}) });
  };
  for (const p of data.places) add(p.kind, p.name, p.lat, p.lon, p.label);
  for (const c of data.corners) add('corner', c.names.join(' & '), c.lat, c.lon);
  return out.sort((a, b) => a.dist - b.dist || a.name.localeCompare(b.name));
}

// Spots along named roads and trails, every 100 m or so, for country where there is nothing else to walk to. Never along a main or private road.
const ROAD_MIN = 400;
export function spotsAlongRoads(pos, data, { min = ROAD_MIN, max = MAX_RADIUS } = {}) {
  const out = [];
  for (const s of data.streets) {
    if (s.mark === 'busy') continue;
    for (let i = 1; i < s.points.length; i++) {
      const [a, b] = [s.points[i - 1], s.points[i]];
      const steps = Math.max(1, Math.ceil(distanceMeters({ lat: a[0], lon: a[1] }, { lat: b[0], lon: b[1] }) / 100));
      for (let j = i === 1 ? 0 : 1; j <= steps; j++) {
        const at = { lat: a[0] + ((b[0] - a[0]) * j) / steps, lon: a[1] + ((b[1] - a[1]) * j) / steps };
        const dist = distanceMeters(pos, at);
        if (dist >= min && dist <= max) out.push({ kind: 'corner', label: s.mark === 'trail' ? 'Trail' : 'Road', along: true, name: s.name, ...at, dist, bearing: bearingDegrees(pos, at) });
      }
    }
  }
  return out.sort((a, b) => a.dist - b.dist || a.name.localeCompare(b.name));
}

// You have arrived when you are within 30 m, or your phone's own doubt about where you are (up to 50 m).
export const arrivalRadius = (accuracy) => Math.min(50, Math.max(30, accuracy || 0));
export const hasArrived = (pos, option, accuracy) => distanceMeters(pos, option) <= arrivalRadius(accuracy);
