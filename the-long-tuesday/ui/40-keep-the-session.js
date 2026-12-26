// The only thing kept on the phone is your game in progress and your settings. Nothing is sent anywhere.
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
