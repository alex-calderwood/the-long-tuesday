// The words of /admin, as HTML. Pure: a view from 30-read-the-game in, a string out.
import { PLACE_KINDS } from '../check/20-find-the-gaps.js';
import { esc, badge, tag, tagColors, steps, kindSign } from '../ui/48-draw-the-parts.js';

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

export { esc };
const paras = (text) => String(text || '').split(/\n\s*\n/).filter(Boolean).map((p) => `<p>${esc(p)}</p>`).join('');
const link = (url, text) => (/^https:\/\//.test(url) ? `<a href="${esc(url)}">${esc(text)}</a>` : esc(text));
const fileLink = (file) => (file ? link(`${REPO}story/${file}`, file) : '');
const storyletLink = (key) => `<a href="#s-${esc(key)}" data-open="${esc(key)}">${esc(key)}</a>`;
const icon = (x) => (x.icon ? `<span class="icon" aria-hidden="true">${x.icon}</span>` : '');
// Every tag in the writing with its color, so a tag looks the same on an arc, on a storylet and in the filter.
export const colorsOf = (view) => tagColors([...view.arcs, ...view.storylets].flatMap((x) => x.tags || []));
const tagsHtml = (x, colors) => (x.tags || []).map((t) => tag(t, colors)).join(' ');
const names = (xs) => xs.map((x) => esc(x.name)).join(', ');

export function gameHtml(view) {
  if (!view.which) return '<p>No game is saved in this browser, so everything below is as at the start of a walk.</p>';
  const game = view.which === 'test' ? 'the test walk' : 'your real walk';
  const where = { opening: 'the opening is being told', choose: 'choosing the next place', effort: 'on the way', found: 'a scene has been told', ended: 'the walk has ended' }[view.phase] || '';
  const going = view.arcs.filter((a) => a.state === 'in progress');
  const list = going.length ? `<p>In progress:</p><ul>${going.map((a) => `<li>${esc(a.name)}, ${a.done} of ${a.of} ${steps(a.done, a.of, { short: true })}</li>`).join('')}</ul>` : '<p>No arc is in progress.</p>';
  return `<p>Reading ${game}: round ${view.round}, ${where}.</p>${list}`;
}

// The numbers at the top: how much writing there is, and how much of it has each tag.
export function countsHtml(view) {
  const n = (state) => view.storylets.filter((x) => x.state === state).length;
  const cells = [[view.storylets.length, 'storylets'], [view.arcs.length, 'arcs'], [n('active'), 'storylets on offer in this game'], [n('past'), 'storylets told in this game']];
  return cells.map(([k, words]) => `<div><b>${k}</b>${words}</div>`).join('');
}

export function arcsHtml(view) {
  const colors = colorsOf(view);
  return view.arcs.map((a) => {
    const how = !a.openers.length ? 'Open from the start.' : a.openedBy ? `Opened by ${storyletLink(a.openedBy)}.` : `Not opened yet. ${a.openers.map(storyletLink).join(' or ')} opens it.`;
    const tie = [a.spokes.length ? `It opens other arcs: ${names(a.spokes)}.` : '', a.hubs.length ? `Opened from: ${names(a.hubs)}.` : ''].filter(Boolean).join(' ');
    const notes = [['Why this arc is in the game', a.notes.why], ['What the player should feel', a.notes.feel], ['Goals for the writing', [].concat(a.notes.goals || []).join(' ')]];
    return `<details data-key="arc ${esc(a.id)}"><summary>${icon(a)}<span class="title">${esc(a.name)}</span> ${tagsHtml(a, colors)} <span class="quiet">${a.done} of ${a.of}</span> ${steps(a.done, a.of, { short: true })} ${badge(a.state)}</summary><div class="inside"><p>${how} ${tie}</p><p>Tone: ${esc(a.tone || 'not said')}</p>${notes.map(([h, t]) => (t ? `<h3>${h}</h3>${paras(t)}` : '')).join('')}<h3>Storylets</h3><p class="keys">${a.keys.map(storyletLink).join(' ')}</p></div></details>`;
  }).join('');
}

// Each text by when the player gets it, with the name it has in the writer's file.
const part = (label, field, html) => (html ? `<h3>${label} <code>${field}</code></h3><div class="scene">${html}</div>` : '');

// For a storylet already told, what matters is how it was then: every condition held, and each added paragraph was added or was not.
const holding = (c, past) => (past ? (c.added === undefined ? 'held when it was told' : c.added ? 'added when it was told' : 'not added when it was told') : c.holds ? 'holds now' : c.trigger ? 'not yet' : 'does not hold');
const conditionLine = (c, past) => `<li${(past ? c.added !== false : c.holds) ? ' class="held"' : ''}>${c.trigger ? 'trigger' : 'condition'}, ${holding(c, past)}: ${esc(c.says)} <code>${esc(c.text)}</code></li>`;

// copy: shown a second time, under the map, so it has no address of its own.
export function storyletHtml(x, open = false, copy = false, colors = null) {
  const past = x.state === 'past';
  const source = x.source ? `<h3>Source</h3><p>${link(x.readMore, x.source)}${x.by ? `, ${esc(x.by)}` : ''}</p>${paras(x.drawnFrom)}` : '';
  return `<details data-state="${esc(x.state)}" data-key="${esc(x.key)}"${open ? ' open' : ''}><summary${copy ? '' : ` id="s-${esc(x.key)}"`}>${icon(x)}<span class="title">${esc(x.promise)}</span> ${tagsHtml(x, colors || tagColors(x.tags || []))} <span class="kinds-here">${x.kinds.map(kindSign).join('')}</span> <span class="key">${esc(x.key)}</span> ${badge(x.state)}</summary><div class="inside">`
    + `<p>${esc(x.arcName)}. Happens at: ${esc(x.kinds.join(', '))}.</p>`
    + part('Shown next to the arrow', 'promise', paras(x.promise)) + part('Told when you run past', 'glimpse', paras(x.glimpse)) + part('Told when you arrive', 'scene', paras(x.scene)) + part('Told if you stay or come back', 'more', paras(x.more))
    + `<h3>Conditions for this storylet to come up</h3><ul class="waits">${x.conditions.map((c) => conditionLine(c, past)).join('')}</ul>`
    + (x.ifs.length ? `<h3>Extra paragraphs told on arrival, each with its condition <code>if</code></h3><ul class="waits">${x.ifs.map((c) => conditionLine(c, past).replace('</li>', `<br>${esc(c.words)}</li>`)).join('')}</ul>` : '')
    + source + `<p class="quiet">File: ${fileLink(x.file)}</p></div></details>`;
}

// Under the name of its arc, each arc's in order.
export const storyletsHtml = (list, { open = new Set(), colors = null } = {}) => (list.length ? list.map((x, i) => (i && list[i - 1].arc === x.arc ? '' : `<h3 class="group">${esc(x.arcName)}</h3>`) + storyletHtml(x, open.has(x.key), false, colors)).join('') : '<p>No storylet matches.</p>');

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
  return `<p class="kind">${kindSign(k)}<b>${k}</b> <span class="keys">${here.length ? here.map((x) => storyletLink(x.key)).join(' ') : 'nothing yet'}</span></p>`;
}).join('');

export const readingHtml = () => `<ul>${READING.map((r) => `<li>${link(r.url, r.title)}. ${esc(r.good)}</li>`).join('')}</ul>`;
