// The only thing kept on the phone is your game in progress, your settings and which openings you have seen. Nothing is sent anywhere.
let KEY = 'running-story-game';
// The test walk keeps its game under its own name, so it never touches a real one.
export const usePretendKey = () => { KEY = 'running-story-pretend'; };
const store = (given) => (given !== undefined ? given : typeof localStorage !== 'undefined' ? localStorage : null);

export function saveGame(game, storage) {
  try { const s = store(storage); if (s) s.setItem(KEY, JSON.stringify(game)); } catch { /* private mode: carry on */ }
}
export function loadGame(storage) {
  try { const s = store(storage); const raw = s && s.getItem(KEY); return raw ? JSON.parse(raw) : null; } catch { return null; }
}
export function forgetGame(storage) {
  try { const s = store(storage); if (s) s.removeItem(KEY); } catch { /* ignore */ }
}


// Finishing or clearing a walk leaves its opening history on this device.
export function loadOpeningHistory(storage) {
  try {
    const history = JSON.parse(store(storage)?.getItem(`${KEY}-openings`) || 'null');
    return history && typeof history === 'object' && !Array.isArray(history) ? history : {};
  } catch { return {}; }
}
export function saveOpeningHistory(history, storage) {
  try { store(storage)?.setItem(`${KEY}-openings`, JSON.stringify(history)); } catch { /* private mode: carry on */ }
}

// The places of earlier walks, for suggesting them again (trip/60 says what is in it).
export function loadRoutes(storage) {
  try { return JSON.parse(store(storage)?.getItem(`${KEY}-routes`) || 'null'); } catch { return null; }
}
export function saveRoutes(routes, storage) {
  try { store(storage)?.setItem(`${KEY}-routes`, JSON.stringify(routes)); } catch { /* private mode: carry on */ }
}
