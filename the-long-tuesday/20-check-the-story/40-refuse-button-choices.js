// The check refuses a button-made choice: a story choice is made only by going to a place or by turning. Reads the page's own files.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export function readPageSources(dir) {
  return readdirSync(dir).filter((f) => /\.(js|html)$/.test(f) && !/\.test\.js$/.test(f)).map((f) => ({ file: f, text: readFileSync(join(dir, f), 'utf8') }));
}

const RULES = [
  [/data-act="pick"/, 'a button with data-act="pick" picks a story'],
  [/data-beat=/, 'a control carrying data-beat picks a story'],
  [/class="choice"/, 'a "choice" button lists stories to pick from'],
  [/data-act="backToChoose"/, 'a button that goes back to pick another story'],
];
// Every chooseLead call names how the choice was made, and only 'place', 'turn' or 'rank' are allowed.
const CALL = /chooseLead\(([^()]*(?:\([^()]*\)[^()]*)*)\)/g;
const allowed = (args) => /,\s*'(place|turn|rank)'\s*$/.test(args.trim());

export function findButtonChoices(sources) {
  const out = [];
  for (const { file, text } of sources) {
    const code = text.replace(/\/\/.*$/gm, '');
    for (const [re, what] of RULES) if (re.test(code)) out.push({ file, what });
    for (const m of code.matchAll(CALL)) if (!allowed(m[1])) out.push({ file, what: `chooseLead(${m[1].trim()}) does not say it was made by going to a place or by turning` });
  }
  return out;
}
