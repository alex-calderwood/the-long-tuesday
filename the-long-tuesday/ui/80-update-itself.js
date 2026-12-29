// Notices a newer build and reloads into it, but only where nothing is being read, never mid-scene, mid-choice, mid-set or mid-speech.
// Pure but for what you hand it: how to fetch the version, whether now is a safe moment, and how to save and reload.
export const SAFE_SCREENS = ['landing', 'home', 'stepLocation', 'stepAddress', 'stepPace', 'workoutSetup', 'menu', 'settings'];

// Safe: a resting screen, or the choose screen before any walking has started (no position yet) or lifting.
export const isSafeMoment = ({ screen, walkingFix, speaking, busy }) => !speaking && !busy && (SAFE_SCREENS.includes(screen) || (screen === 'choose' && !walkingFix));

export function makeUpdater({ fetchVersion, safe, save, reload }) {
  let loaded = null;
  let waiting = false;
  return {
    async start() { try { const v = await fetchVersion(); loaded = v && v.id ? v.id : null; } catch { loaded = null; } },
    // Called every minute and when the page comes back. Returns what it did: 'same', 'failed', 'waiting' or 'reloading'.
    async check() {
      let v;
      try { v = await fetchVersion(); } catch { return waiting ? this.tryReload() : 'failed'; }
      if (!v || !v.id || loaded == null) { if (loaded == null && v && v.id) { loaded = v.id; return 'same'; } return 'failed'; }
      if (v.id === loaded) return 'same';
      waiting = true;
      return this.tryReload();
    },
    // Also called when the player moves to a resting screen, so a waiting update lands as soon as it is safe.
    tryReload() {
      if (!waiting) return 'same';
      if (!safe()) return 'waiting';
      save(); reload(); return 'reloading';
    },
    get waiting() { return waiting; },
  };
}
