// Run mode: the pace you are asked to hold, and the phone's own speed reading (when it has one).
export const PACES = [
  { id: 'walk', label: 'Brisk walk', speed: 1.4 },
  { id: 'jog', label: 'Easy jog', speed: 2.2 },
  { id: 'run', label: 'Run', speed: 3.0 },
];

export function perKm(metresPerSecond) {
  const secs = Math.round(1000 / metresPerSecond);
  return `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
}

// A speed reading counts only if it is at or above the target and fresh (under 10 seconds old).
export function inBand(speed, target, ageSeconds) {
  return typeof speed === 'number' && ageSeconds < 10 && speed >= target;
}

// ---- Location ----
// The first call to the phone's location always comes from a tap on "Use my location", never on page load.
// An answer of "no" that comes back at once, before anyone could have seen a question, means the browser or
// the phone had already said no (a remembered refusal, or Location Services off for this browser). A "no"
// that took a while means the player saw the question and said no.
export const INSTANT_MS = 400;

export const LOCATION_WORDS = {
  asking: 'If your phone asks, tap Allow.',
  granted: 'Location on. Speed shows once you move.',
  declined: 'No location. Tap Use my location to be asked again, or use practice.',
  blocked: 'Location is off for this browser, or for this site. To turn it on:',
  unavailable: 'Your phone could not find itself. Try outside, or use practice.',
  timeout: 'Your phone took too long. Try outside, or use practice.',
  insecure: 'This page is not secure, so there is no location. Use practice.',
  unsupported: 'This browser has no location. Use practice.',
};

const SAFARI_STEPS = [
  'In Settings, go to Privacy & Security > Location Services and make sure Location Services is on.',
  'Settings > Privacy & Security > Location Services > Safari Websites > While Using.',
  'Back in Safari, tap aA in the address bar, then Website Settings > Location > Ask or Allow.',
  'Reload the page and tap "Use my location" again.',
];
const CHROME_STEPS = [
  'In Settings, go to Privacy & Security > Location Services and make sure Location Services is on.',
  'Settings > Privacy & Security > Location Services > Chrome > While Using.',
  'In Chrome, tap the three dots, then Settings > Content Settings > Location, and allow it. Then reload the page and tap "Use my location" again.',
];

export function locationSteps(state, browser) {
  if (state !== 'blocked') return [];
  return browser === 'chrome' ? CHROME_STEPS : browser === 'other' ? OTHER_STEPS : SAFARI_STEPS;
}

const OTHER_STEPS = [
  'Open this site\'s settings in your browser (the lock or settings icon next to the address) and set Location to Allow.',
  'Make sure location is switched on for the device and for this browser.',
  'Reload the page and tap Use my location again.',
];
// Chrome on iPhone says CriOS. Anything that is not an iPhone or iPad gets general steps.
export const browserKind = (ua) => (/CriOS/.test(ua || '') ? 'chrome' : /iPhone|iPad|iPod/.test(ua || '') ? 'safari' : 'other');

// Starts listening to the phone's speed. Call it only from a tap. Returns a function that stops it.
// `env` is for tests; in the page it is the browser itself.
export function watchSpeed(onSpeed, onStatus, env = {}) {
  const geo = 'geolocation' in env ? env.geolocation : typeof navigator !== 'undefined' ? navigator.geolocation : undefined;
  const secure = 'isSecureContext' in env ? env.isSecureContext : typeof isSecureContext === 'undefined' ? true : isSecureContext;
  const perms = 'permissions' in env ? env.permissions : typeof navigator !== 'undefined' ? navigator.permissions : undefined;
  const now = env.now || (() => Date.now());
  if (!secure) { onStatus('insecure'); return () => {}; }
  if (!geo) { onStatus('unsupported'); return () => {}; }
  // Ask what the browser remembers, but do not wait for it: the location call must happen inside the tap.
  let before = Promise.resolve('unknown');
  try { if (perms && perms.query) before = perms.query({ name: 'geolocation' }).then((r) => r.state, () => 'unknown'); } catch { /* old Safari */ }
  const t0 = now();
  onStatus('asking');
  const id = geo.watchPosition(
    (pos) => { onStatus('granted'); onSpeed(pos.coords.speed, Date.now(), pos.coords); },
    async (err) => {
      const code = err && err.code;
      if (code === 1) {
        const waited = now() - t0;
        const remembered = (await before) === 'denied';
        onStatus(remembered || waited < INSTANT_MS ? 'blocked' : 'declined');
      } else onStatus(code === 3 ? 'timeout' : 'unavailable');
    },
    { enableHighAccuracy: true, maximumAge: 2000, timeout: 20000 },
  );
  return () => geo.clearWatch(id);
}
