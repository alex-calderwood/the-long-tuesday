// Which of the device's own voices reads the story: the most natural one there is, or the one the player picked. A phone or computer comes with
// good voices, robotic ones and joke ones, and lists them all together. Only voices that work on the device are used: the others send every
// sentence to a company's server, and the sentences say which street the player is on. Pure.

// Apple's joke voices, and its old or robotic ones.
const POOR = /^(albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|fred|junior|kathy|ralph|eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley)\b/i;
const GOOD = /^(ava|zoe|allison|evan|nathan|joelle|noelle|susan|tom|samantha|serena|jamie|daniel|kate|karen|matilda|lee|moira|fiona|tessa|aria|jenny|guy)\b/i;
const says = (v) => `${v.name} ${v.voiceURI || ''}`;
export const plainName = (v) => v.name.replace(/^(Microsoft|Google) /, '').replace(/\s*[(-].*$/, '').trim();

function score(v, lang) {
  const way = v.lang.replace('_', '-').toLowerCase();
  const quality = /premium/i.test(says(v)) ? 100 : /natural|neural/i.test(says(v)) ? 95 : /siri/i.test(says(v)) ? 90 : /enhanced/i.test(says(v)) ? 80 : GOOD.test(v.name) ? 40 : 20;
  return quality + (way === lang.toLowerCase() ? 15 : way === 'en-us' ? 8 : 0) + (v.default ? 3 : 0);
}
// The voices worth reading a story with, best first, each name once. lang: the player's own, which decides between accents.
export function goodVoices(voices, lang = 'en-US') {
  const best = [...(voices || [])].filter((v) => /^en\b/i.test(v.lang.replace('_', '-')) && v.localService !== false && !POOR.test(v.name)).map((v) => ({ v, s: score(v, lang) })).sort((a, b) => b.s - a.s).map((x) => x.v);
  return best.filter((v, i) => best.findIndex((o) => plainName(o) === plainName(v)) === i);
}
// picked: the voiceURI kept in the settings. Null when there is no good one: then the browser's own choice reads.
export const voiceFor = (voices, picked, lang) => { const good = goodVoices(voices, lang); return good.find((v) => v.voiceURI === picked) || good[0] || null; };
export function voiceAfter(voices, picked, lang) { const good = goodVoices(voices, lang), now = voiceFor(voices, picked, lang); return good.length ? good[(good.indexOf(now) + 1) % good.length] : null; }

// Written signs as words, so that no voice has to guess.
export const forSpeech = (text) => String(text).replace(/\s*&\s*/g, ' and ').replace(/(\d) ft\b/g, '$1 feet').replace(/(\d) mi\b/g, '$1 miles').replace(/(\d) km\b/g, '$1 kilometers').replace(/(\d) m\b/g, '$1 meters').replace(/\b1(?:\.0)? miles\b/g, '1 mile');
