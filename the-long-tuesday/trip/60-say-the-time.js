// The few words about the time: on the walking screen, at setup, and out loud.
const mins = (s) => Math.max(0, Math.round(s / 60));
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

// "6:30", the phone's own clock, no seconds.
export const clockText = (ms) => { const d = new Date(ms); const h = d.getHours() % 12 || 12; return `${h}:${String(d.getMinutes()).padStart(2, '0')}`; };

export const sayLate = (name, seconds) => `Straight to ${name}. ${plural(Math.max(1, mins(seconds)), 'minute')} late.`;
export const sayStraight = (name) => `Straight to ${name}.`;

// Under where you are: "To Union Square by 6:30. 12 min to spare." or "... 4 min late."
export function tripLine({ name, by, spare }) {
  const tail = spare >= 0 ? `with ${plural(mins(spare), 'minute')} to spare` : `and you are ${plural(Math.max(1, mins(-spare)), 'minute')} late`;
  return `To ${name} by ${clockText(by)}, ${tail}.`;
}

// The setup verdict, one line. v from setupVerdict.
export function verdictLine(v, by) {
  switch (v.kind) {
    case 'ok': case 'tight': return `It is ${plural(Math.max(1, mins(v.need)), 'minute')} straight there, with ${mins(v.spare)} to spare.`;
    case 'late': return `Can't make ${clockText(by)}. Straight there: ${clockText(Math.ceil(v.arrive / 60000) * 60000)}.`;
    case 'window': return 'Pick a time in the next 3 hours.';
    case 'far': return 'Too far to walk.';
    case 'loop': return `A loop that brings you back by ${clockText(by)}, in ${plural(mins(v.left), 'minute')}.`;
    case 'short': return 'That is too little time for a loop.';
    default: return '';
  }
}
