// The words of /admin, as HTML. Pure: a view from 30-read-the-game in, a string out.
import { PLACE_KINDS } from '../20-check-the-story/20-find-the-gaps.js';

export const REPO = 'https://github.com/alex-calderwood/the-long-tuesday/blob/main/the-long-tuesday/';

// Each page was opened and read before it was listed.
export const READING = [
  { title: 'Emily Short, Storylets: You Want Them', url: 'https://emshort.blog/2019/11/29/storylets-you-want-them/', good: 'What a storylet is, and which branching shapes you can build from them.' },
  { title: 'Emily Short, Beyond Branching', url: 'https://emshort.blog/2016/04/12/beyond-branching-quality-based-and-salience-based-narrative-structures/', good: 'Choosing the next piece by qualities or by salience, with the risks of each.' },
  { title: 'Max Kreminski and Noah Wardrip-Fruin, Sketching a Map of the Storylets Design Space', url: 'https://mkremins.github.io/publications/Storylets_SketchingAMap.pdf', good: 'Four ways storylet systems differ: conditions, repeats, inner shape and how one is picked.' },
  { title: 'Kreminski, Dickinson and Wardrip-Fruin, Felt: A Simple Story Sifter', url: 'https://mkremins.github.io/publications/Felt_SimpleStorySifter.pdf', good: 'Sifting patterns: finding the story in a log of what happened.' },
  { title: 'Kreminski, Dickinson and Mateas, Winnow', url: 'https://mkremins.github.io/publications/Winnow_AIIDE2021.pdf', good: 'Noticing a pattern while it is still under way, so it can be foreshadowed.' },
  { title: 'Failbetter Games, Echo Bazaar narrative structures, part two', url: 'https://www.failbettergames.com/news/echo-bazaar-narrative-structures-part-two', good: 'Working shapes made of storylets and qualities, such as one that can only be played once.' },
  { title: 'Failbetter Games, StoryNexus developer diary 2', url: 'https://www.failbettergames.com/news/storynexus-developer-diary-2-fewer-spreadsheets-less-swearing', good: 'Quality-based narrative in plain words, and why a world can grow a storylet at a time.' },
  { title: 'Failbetter Games, Narrative engineering principles, part 1', url: 'https://www.failbettergames.com/dont-poke-that-narrative-engineering-principles-part-1', good: 'Keep conditions few and use each one the same way everywhere.' },
  { title: 'Guy Debord, Introduction to a Critique of Urban Geography', url: 'https://bopsecrets.org/SI/urbgeog.htm', good: 'Where psychogeography starts: what places do to how people feel and act.' },
  { title: 'Guy Debord, Theory of the Dérive', url: 'https://bopsecrets.org/SI/2.derive.htm', good: 'Walking led by the pull of places instead of by errands.' },
];

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const paras = (text) => String(text || '').split(/\n\s*\n/).filter(Boolean).map((p) => `<p>${esc(p)}</p>`).join('');
const link = (url, text) => (/^https:\/\//.test(url) ? `<a href="${esc(url)}">${esc(text)}</a>` : esc(text));
const fileLink = (file) => (file ? link(`${REPO}10-write-the-story/${file}`, file) : '');
const storyletLink = (key) => `<a href="#s-${esc(key)}" data-open="${esc(key)}">${esc(key)}</a>`;
const names = (xs) => xs.map((x) => esc(x.name)).join(', ');

export function gameHtml(view) {
  if (!view.which) return '<p>No game is saved in this browser, so everything below is as at the start of a walk.</p>';
  const game = view.which === 'test' ? 'the test walk' : 'your real walk';
  const where = { opening: 'the opening is being told', choose: 'choosing the next place', effort: 'on the way', found: 'a scene has been told', ended: 'the walk has ended' }[view.phase] || '';
  const going = view.arcs.filter((a) => a.state === 'in progress');
  const list = going.length ? `<p>In progress:</p><ul>${going.map((a) => `<li>${esc(a.name)}, ${a.done} of ${a.of}</li>`).join('')}</ul>` : '<p>No arc is in progress.</p>';
  return `<p>Reading ${game}: round ${view.round}, ${where}.</p>${list}`;
}

export function arcsHtml(view) {
  return view.arcs.map((a) => {
    const how = !a.openers.length ? 'Open from the start.' : a.openedBy ? `Opened by ${storyletLink(a.openedBy)}.` : `Not opened yet. ${a.openers.map(storyletLink).join(' or ')} opens it.`;
    const tie = [a.spokes.length ? `A hub. Its spokes: ${names(a.spokes)}.` : '', a.hubs.length ? `A spoke of ${names(a.hubs)}.` : ''].filter(Boolean).join(' ');
    const notes = [['Why it is here', a.notes.why], ['What the player should feel', a.notes.feel], ['Goals for the writing', [].concat(a.notes.goals || []).join(' ')]];
    return `<details data-key="arc ${esc(a.id)}"><summary>${esc(a.name)}: ${a.state}, ${a.done} of ${a.of}</summary><p>${how} ${tie}</p><p>Tone: ${esc(a.tone || 'not said')}</p>${notes.map(([h, t]) => (t ? `<h3>${h}</h3>${paras(t)}` : '')).join('')}<p>Storylets: ${a.keys.map(storyletLink).join(', ')}</p></details>`;
  }).join('');
}

// For a storylet already told, what matters is how it was then: every condition held, and each added paragraph was added or was not.
const holding = (c, past) => (past ? (c.added === undefined ? 'held when it was told' : c.added ? 'added when it was told' : 'not added when it was told') : c.holds ? 'holds now' : c.trigger ? 'not yet' : 'does not hold');
const conditionLine = (c, past) => `<li>${c.trigger ? 'trigger' : 'condition'}, ${holding(c, past)}: ${esc(c.says)} <code>${esc(c.text)}</code></li>`;

// copy: shown a second time, under the map, so it has no address of its own.
export function storyletHtml(x, open = false, copy = false) {
  const past = x.state === 'past';
  const source = x.source ? `<h3>Source</h3><p>${link(x.readMore, x.source)}${x.by ? `, ${esc(x.by)}` : ''}</p>${paras(x.drawnFrom)}` : '';
  return `<details data-key="${esc(x.key)}"${open ? ' open' : ''}><summary${copy ? '' : ` id="s-${esc(x.key)}"`}>${esc(x.key)}: ${x.state}. ${esc(x.promise)}</summary>`
    + `<p>${esc(x.arcName)}. Happens at: ${esc(x.kinds.join(', '))}.</p>`
    + `<h3>Promise</h3><p>${esc(x.promise)}</p><h3>Glimpse</h3>${paras(x.glimpse)}<h3>Scene</h3>${paras(x.scene)}${x.more ? `<h3>More</h3>${paras(x.more)}` : ''}`
    + `<h3>What it waits on</h3><ul>${x.conditions.map((c) => conditionLine(c, past)).join('')}</ul>`
    + (x.ifs.length ? `<h3>Added to the scene</h3><ul>${x.ifs.map((c) => conditionLine(c, past).replace('</li>', `<br>${esc(c.words)}</li>`)).join('')}</ul>` : '')
    + source + `<p>File: ${fileLink(x.file)}</p></details>`;
}

export const storyletsHtml = (list, { open = new Set() } = {}) => (list.length ? list.map((x) => storyletHtml(x, open.has(x.key))).join('') : '<p>No storylet matches.</p>');

// A table cell can hold an ending: its source, linked, and what is taken from it.
const sourceLine = (e) => `${link(e.readMore, e.source)}${e.by ? `, ${esc(e.by)}` : ''}. ${esc(e.drawnFrom)}`;

export function howHtml(parts) {
  return parts.map((x) => {
    if (x.h) return `<h3>${esc(x.h)}</h3>`;
    if (x.p) return `<p>${esc(x.p)}</p>`;
    const row = (tag, cells) => `<tr>${cells.map((c) => `<${tag}>${c && c.source ? sourceLine(c) : esc(c)}</${tag}>`).join('')}</tr>`;
    return `<div class="wide"><table><thead>${row('th', x.table.head)}</thead><tbody>${x.table.rows.map((r) => row('td', r)).join('')}</tbody></table></div>`;
  }).join('');
}

export const kindsHtml = (storylets) => PLACE_KINDS.map((k) => {
  const here = storylets.filter((x) => x.kinds.includes(k));
  return `<p>${k}: ${here.length ? here.map((x) => storyletLink(x.key)).join(', ') : 'nothing yet'}</p>`;
}).join('');

export const readingHtml = () => `<ul>${READING.map((r) => `<li>${link(r.url, r.title)}. ${esc(r.good)}</li>`).join('')}</ul>`;
