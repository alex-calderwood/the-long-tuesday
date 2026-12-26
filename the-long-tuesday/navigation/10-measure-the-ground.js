// Distances, directions and how to say them. Pure maths on {lat, lon} points; no phone, no map.
const R = 6371008.8; // earth radius in meters
const rad = (d) => (d * Math.PI) / 180;
const deg = (r) => (r * 180) / Math.PI;
const FEET = 3.28084;

export function distanceMeters(a, b) {
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

// Compass bearing from a to b: 0 is north, 90 is east.
export function bearingDegrees(a, b) {
  const y = Math.sin(rad(b.lon - a.lon)) * Math.cos(rad(b.lat));
  const x = Math.cos(rad(a.lat)) * Math.sin(rad(b.lat)) - Math.sin(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.cos(rad(b.lon - a.lon));
  return (deg(Math.atan2(y, x)) + 360) % 360;
}

// How far to turn the arrow: 0 is straight ahead, 90 is to the right, -90 to the left.
export function turnNeeded(bearing, heading) {
  const d = (((bearing - heading) % 360) + 540) % 360 - 180;
  return d === -180 ? 180 : d;
}

// The smallest angle between two bearings, 0 to 180.
export const angleBetween = (a, b) => Math.abs(turnNeeded(a, b));

const POINTS = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'];
export const compassWord = (bearing) => POINTS[Math.round((((bearing % 360) + 360) % 360) / 45) % 8];

// Feet up to about a fifth of a mile, then miles. Rounded so the numbers do not flicker.
export function formatDistance(meters) {
  const ft = meters * FEET;
  if (ft < 100) return `${Math.max(0, Math.round(ft / 5) * 5)} ft`;
  if (ft < 1000) return `${Math.round(ft / 10) * 10} ft`;
  const mi = ft / 5280;
  return `${mi < 10 ? mi.toFixed(1) : Math.round(mi)} mi`;
}

// Speed in meters per second between two fixes {lat, lon, t} (t in milliseconds).
export function speedBetween(prev, next) {
  const s = (next.t - prev.t) / 1000;
  return s > 0 ? distanceMeters(prev, next) / s : null;
}

// A point `meters` from `from`, in the direction of `to` (or all the way if closer). For tests and walks.
export function stepToward(from, to, meters) {
  const d = distanceMeters(from, to);
  if (d <= meters) return { lat: to.lat, lon: to.lon };
  const f = meters / d;
  return { lat: from.lat + (to.lat - from.lat) * f, lon: from.lon + (to.lon - from.lon) * f };
}
