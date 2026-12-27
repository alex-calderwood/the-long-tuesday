// The words of /admin, as HTML. Pure: a view from 30-read-the-game in, a string out.
import { PLACE_KINDS } from '../check/20-find-the-gaps.js';
import { FIRST_METERS } from '../engine/78-pick-a-sighting.js';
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
const storyletLink = (key, words = key) => `<a href="#s-${esc(key)}" data-open="${esc(key)}">${esc(words)}</a>`;
const icon = (x) => (x.icon ? `<span class="icon" aria-hidden="true">${x.icon}</span>` : '');
// Every tag in the writing with its color, so a tag looks the same on an arc, on a storylet and in the filter.
export const colorsOf = (view) => tagColors([...view.arcs, ...view.storylets].flatMap((x) => x.tags || []));
const tagsHtml = (x, colors) => (x.tags || []).map((t) => tag(t, colors)).join(' ');
const names = (xs) => xs.map((x) => esc(x.name)).join(', ');

export function gameHtml(view) {
  if (!view.which) return '<p>No game is saved in this browser. Everything below shows the start of a walk.</p>';
  const game = view.which === 'test' ? 'Simulated walk' : 'Your walk';
  const where = { opening: 'playing the opening', choose: 'walking', effort: 'on the way', found: 'playing a scene', ended: 'finished' }[view.phase] || '';
  const going = view.arcs.filter((a) => a.state === 'in progress');
  const list = going.length ? `<p>Arcs in progress:</p><ul>${going.map((a) => `<li>${esc(a.name)}, ${a.done} of ${a.of} ${steps(a.done, a.of, { short: true })}</li>`).join('')}</ul>` : '<p>No arc is in progress.</p>';
  return `<p>${game}: round ${view.round}, ${where}.</p>${list}`;
}

// The distance to the next Sighting as a bar, what the player sees or is walking to now, and the arcs that are gone.
export function nextHtml(n) {
  if (!n) return '';
  const left = Math.max(0, n.after - n.walked), level = Math.min(100, Math.round((n.walked / Math.max(1, n.after)) * 100)), s = n.sighting;
  const head = s ? (s.chosen ? 'Turned toward' : 'On the screen') : left ? `in ${left} m` : 'at the next place that is close';
  const now = s ? `<p class="now-seen">${kindSign(s.kind)}<span>${storyletLink(s.key, s.text)}<small>${esc(s.name)}</small></span></p>`
    : `<div class="next-bar" role="img" aria-label="${level}% of the way" style="--level:${level}%"><i></i></div><p>${Math.min(n.walked, n.after)} of ${n.after} meters walked since the last thing.</p>`;
  return `<div class="next"><h3>Next Sighting <span data-next="${level}">${head}</span></h3>${now}${n.gone.length ? `<p>Walked past, and gone for this walk: ${n.gone.map(esc).join(', ')}.</p>` : ''}<p><a href="#how-part">How Sightings work</a></p></div>`;
}

// The numbers at the top: how much writing there is, and how much of it has each tag.
export function countsHtml(view) {
  const n = (state) => view.storylets.filter((x) => x.state === state).length;
  const cells = [[view.storylets.length, 'storylets'], [view.arcs.length, 'arcs'], [n('active'), 'storylets on offer in this game'], [n('played'), 'storylets played in this game']];
  return cells.map(([k, words]) => `<div><b>${k}</b>${words}</div>`).join('');
}

// How an arc begins, in a sentence.
export function beginsText(a) {
  if (a.loose) return 'No beginning. Each storylet plays by itself, when its condition is met.';
  const kinds = a.beginsAt.join(' or ');
  if ((a.openings || []).length && !a.openers.length) return `It is the first Sighting, after ${FIRST_METERS} meters of a walk that began with the opening ${a.openings.map((n) => `“${n}”`).join(' or ')}: at a place of the kind ${kinds} if one is close, else at any.`;
  const first = a.openers.length ? 'Once opened, it begins' : 'It begins';
  return a.begins === 'anywhere' ? `${first} at any place that is close.` : `${first} at a place of the kind ${kinds}, when one is close.`;
}
const workLine = (from) => (from.inspiration ? `${from.readMore.length > 1 ? `${esc(from.inspiration)}${from.by ? `, ${esc(from.by)}` : ''} (${from.readMore.map((u, i) => link(u, `page ${i + 1}`)).join(', ')})` : `${link(from.readMore[0] || '', from.inspiration)}${from.by ? `, ${esc(from.by)}` : ''}`}` : '');

// An arc: what it is about and everything its storylets have in common, then the storylets.
export function arcHtml(a, list, { open = new Set(), colors = null } = {}) {
  const said = (a.openings || []).map((n) => `the opening “${esc(n)}”`), openers = [...said, ...a.openers.map((k) => storyletLink(k))];
  const how = !openers.length ? 'Open from the start.' : a.begunWith ? 'Opened by how this walk began.' : a.openedBy ? `Opened by ${storyletLink(a.openedBy)}.` : `Not opened yet. It is opened by ${openers.join(' or ')}.`;
  const tie = a.spokes.length ? ` It opens other arcs: ${names(a.spokes)}.` : '';
  const notes = [['Why this arc is in the game', a.notes.why], ['What the player should feel', a.notes.feel], ['Goals for the writing', [].concat(a.notes.goals || []).join(' ')]];
  const facts = [a.hook && ['Hook', esc(a.hook)], ['Begins', esc(beginsText(a))], a.from.inspiration && ['Inspiration', workLine(a.from)]].filter(Boolean);
  const key = `arc ${a.id}`;
  return `<section class="arc" id="a-${esc(a.id)}"><header>${icon(a)}<h3>${esc(a.name)}</h3>${tagsHtml(a, colors)}<span class="quiet">${a.done} of ${a.of}</span>${steps(a.done, a.of, { short: true })}${badge(a.state)}</header>`
    + `<div class="inside">${paras(a.description)}<dl>${facts.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl></div>`
    + `<details class="more" data-key="${esc(key)}"${open.has(key) ? ' open' : ''}><summary>More about this arc</summary><div class="inside"><p>${how}${tie}</p><p>Tone: ${esc(a.tone || 'none given')}</p>${notes.map(([h, t]) => (t ? `<h3>${h}</h3>${paras(t)}` : '')).join('')}`
    + `${a.from.inspiration && a.takes.length ? `<h3>What each storylet takes from the inspiration</h3><ul>${a.takes.map((t) => `<li>${storyletLink(t.key)} ${esc(t.words)}</li>`).join('')}</ul>` : ''}<p class="quiet">File: ${fileLink(a.file)}</p></div></details>`
    + `${list.map((x) => storyletHtml(x, open.has(x.key), false, colors, a.tags)).join('')}</section>`;
}
// Every arc that has a storylet in the list, in the order of the writing.
export const arcsHtml = (view, list, opts = {}) => (list.length ? view.arcs.map((a) => [a, list.filter((x) => x.arc === a.id)]).filter(([, xs]) => xs.length).map(([a, xs]) => arcHtml(a, xs, { colors: colorsOf(view), ...opts })).join('') : '<p>No storylet matches.</p>');

// Each text by when the player gets it, with the name it has in the writer's file.
const part = (label, field, html) => (html ? `<h3>${label} <code>${field}</code></h3><div class="scene">${html}</div>` : '');

// For a storylet already played, what matters is how it was then: every condition was met, and each added paragraph was added or was not.
const holding = (c, past) => (past ? (c.added === undefined ? 'met when it played' : c.added ? 'added when it played' : 'not added when it played') : c.holds ? 'met' : 'not met');
const conditionLine = (c, past) => `<li${(past ? c.added !== false : c.holds) ? ' class="held"' : ''}>${c.trigger ? 'trigger' : 'condition'}, ${holding(c, past)}: ${esc(c.says)} <code>${esc(c.text)}</code></li>`;

// copy: shown a second time, under the map, so it has no address of its own. known: tags its arc already shows.
export function storyletHtml(x, open = false, copy = false, colors = null, known = []) {
  const past = x.state === 'played';
  const own = { ...x, tags: (x.tags || []).filter((t) => !known.includes(t)) };
  // What it shares with its arc is said there. An inspiration of its own is said here.
  const inspiration = x.inspiration && x.ownInspiration ? `<h3>Inspiration</h3><p>${link(x.readMore, x.inspiration)}${x.by ? `, ${esc(x.by)}` : ''}</p>${paras(x.drawnFrom)}` : '';
  return `<details data-state="${esc(x.state)}" data-key="${esc(x.key)}"${open ? ' open' : ''}><summary${copy ? '' : ` id="s-${esc(x.key)}"`}>${icon(x)}<span class="title">${esc(x.promise)}</span> ${tagsHtml(own, colors || tagColors(own.tags))} <span class="kinds-here">${x.kinds.map(kindSign).join('')}</span> <span class="key">${esc(x.key)}</span> ${badge(x.state)}</summary><div class="inside">`
    + `<p>${copy ? `${esc(x.arcName)}. ` : ''}Place: ${esc(x.kinds.join(', '))}.</p>`
    + part('When the player runs past', 'glimpse', paras(x.glimpse)) + part('On arrival', 'scene', paras(x.scene)) + part('If the player stays or comes back', 'more', paras(x.more))
    + `<h3>Conditions</h3><ul class="waits">${x.conditions.map((c) => conditionLine(c, past)).join('')}</ul>`
    + (x.ifs.length ? `<h3>Extra paragraphs on arrival, each with its condition <code>if</code></h3><ul class="waits">${x.ifs.map((c) => conditionLine(c, past).replace('</li>', `<br>${esc(c.words)}</li>`)).join('')}</ul>` : '')
    + inspiration + `<p class="quiet">File: ${fileLink(x.file)}</p></div></details>`;
}

// A table cell can hold an ending: its inspiration, linked, and what is taken from it.
const inspirationLine = (e) => `${link(e.readMore, e.inspiration)}${e.by ? `, ${esc(e.by)}` : ''}. ${esc(e.drawnFrom)}`;

export function howHtml(parts) {
  return parts.map((x) => {
    if (x.h) return `<h3>${esc(x.h)}</h3>`;
    if (x.p) return `<p>${esc(x.p)}</p>`;
    const row = (tag, cells) => `<tr>${cells.map((c) => `<${tag}>${c && c.inspiration ? inspirationLine(c) : esc(c)}</${tag}>`).join('')}</tr>`;
    return `<div class="wide"><table><thead>${row('th', x.table.head)}</thead><tbody>${x.table.rows.map((r) => row('td', r)).join('')}</tbody></table></div>`;
  }).join('');
}

export const kindsHtml = (storylets) => PLACE_KINDS.map((k) => {
  const here = storylets.filter((x) => x.kinds.includes(k));
  return `<p class="kind">${kindSign(k)}<b>${k}</b> <span class="keys">${here.length ? here.map((x) => storyletLink(x.key)).join(' ') : 'none'}</span></p>`;
}).join('');

export const readingHtml = () => `<ul>${READING.map((r) => `<li>${link(r.url, r.title)}. ${esc(r.good)}</li>`).join('')}</ul>`;
