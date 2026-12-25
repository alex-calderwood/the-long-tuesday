// Who the player can call by name. A proper name ("Teo", "The Clerk") has to be learned in a storylet that "names:" them;
// a description ("The cat", "The mail carrier") is what anybody could see. Pure.
export function properName(person) {
  const bare = String((person && person.name) || '').trim().replace(/^the\s+/i, '');
  return /^\p{Lu}/u.test(bare) ? bare : '';
}
export function mentions(text, person) {
  const name = properName(person);
  if (!name) return false;
  return new RegExp(`(?<![\\p{L}\\p{N}])${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}])`, 'u').test(String(text || ''));
}
export const calledNow = (person, named) => ((named || []).includes(person.id) || !person.seenAs ? person.name : person.seenAs);
