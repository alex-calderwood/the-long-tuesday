// Reads the plain-text writing in 10-write-the-story/ into one story object: the opening, the people,
// the small stories (a folder each, one file per beat), the moves and the endings.
// Files are Markdown with a small front matter block (key: value) and
// "## section" headings. No dependencies.
import { readdirSync, readFileSync, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { markStorylet } from '../30-tell-the-story/42-say-who-speaks.js';

const scalar = (v) => {
  v = v.trim();
  if (/^-?(\d+\.?\d*|\.\d+)$/.test(v)) return Number(v);
  if (v === 'null' || v === '~' || v === '') return v === '' ? '' : null;
  return v;
};

const inlineList = (v) =>
  v.slice(1, -1).split(',').map((s) => s.trim()).filter((s) => s !== '');

export function parseWritingFile(raw) {
  const text = raw.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  let meta = {};
  let body = text;
  const m = text.match(/^---\n([\s\S]*?)\n---[ \t]*(?:\n|$)([\s\S]*)$/);
  if (m) {
    body = m[2];
    let listKey = null;
    for (const line of m[1].split('\n')) {
      if (/^\s*#/.test(line) || line.trim() === '') continue;
      const dash = line.match(/^\s*-\s+(.*)$/);
      if (dash && listKey) { meta[listKey].push(scalar(dash[1])); continue; }
      const kv = line.match(/^([A-Za-z0-9_-]+)\s*:\s*(.*)$/);
      if (!kv) continue;
      const [, key, value] = kv;
      if (value.trim() === '') { meta[key] = []; listKey = key; continue; }
      listKey = null;
      meta[key] = value.trim().startsWith('[') && value.trim().endsWith(']') ? inlineList(value.trim()) : scalar(value);
    }
  }
  const sections = {};
  let name = null;
  let buf = [];
  let intro = ''; // what stands before the first heading (a thing's description)
  const flush = () => {
    if (name === null) { intro = buf.map((l) => l.trim()).filter(Boolean).join(' '); return; }
    const lines = buf.join('\n').trim().split('\n');
    const nonBlank = lines.filter((l) => l.trim() !== '');
    if (nonBlank.length && nonBlank.every((l) => /^\s*-\s+/.test(l))) {
      sections[name] = nonBlank.map((l) => l.replace(/^\s*-\s+/, '').trim());
    } else {
      sections[name] = buf.join('\n').trim()
        .split(/\n\s*\n/).map((p) => p.split('\n').map((l) => l.trim()).filter(Boolean).join(' '))
        .filter(Boolean).join('\n\n');
    }
  };
  for (const line of body.split('\n')) {
    const h = line.match(/^##\s+(.+?)\s*$/);
    if (h) { flush(); name = h[1].toLowerCase(); buf = []; } else buf.push(line);
  }
  flush();
  return { meta, sections, intro };
}

export const FOLDERS = {
  opening: '10-open-the-story',
  people: '20-meet-the-people',
  things: '25-carry-the-things',
  stories: '30-follow-the-stories',
  goals: '35-set-goals',
  moves: '40-choose-moves',
  fragments: '37-chain-the-fragments',
  endings: '50-end-the-story',
};

const textFiles = (dir) =>
  existsSync(dir)
    ? readdirSync(dir).filter((f) => f.endsWith('.md') && !/^(README|_)/i.test(f)).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
    : [];
const folders = (dir) =>
  existsSync(dir)
    ? readdirSync(dir).filter((f) => statSync(join(dir, f)).isDirectory()).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
    : [];

const ENDING_KEYS = ['id', 'name', 'closed', 'min_closed', 'min_avg'];
const str = (v) => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '');
const list = (v) => (Array.isArray(v) ? v.map(String).filter((x) => x.trim()) : typeof v === 'string' && v.trim() ? [v.trim()] : []);
const yes = (v) => v === true || v === 'true' || v === 'yes';
const levelsOf = (s) => ({ success: str(s.success), slip: str(s.slip), fail: str(s.fail) });

// A storylet in the new format: it has a scene, or anything else that only the new format has.
const isScene = (f) => ['scene', 'glimpse', 'more'].some((k) => k in f.sections) || ['source', 'by', 'read_more', 'drawn_from', 'opens', 'names'].some((k) => k in f.meta);
const notesOf = (s) => ({ why: str(s['why it is here']), feel: str(s['what the player should feel']), goals: list(s['goals for the writing']) });

export function readStory(root) {
  const read = (rel) => ({ file: rel, ...parseWritingFile(readFileSync(join(root, rel), 'utf8')) });
  const readAll = (folder) => textFiles(join(root, folder)).map((f) => read(`${folder}/${f}`));
  // An icon is the .svg drawing with the same file name, beside its .md file.
  const iconOf = (file) => {
    const p = join(root, file.replace(/\.md$/, '.svg'));
    return existsSync(p) ? readFileSync(p, 'utf8').trim() : '';
  };

  const openFile = readAll(FOLDERS.opening)[0];
  const o = openFile ? openFile.sections : {};
  const opening = {
    opening: str(o.opening),
    file: openFile ? openFile.file : `${FOLDERS.opening}/opening.md`,
  };

  const people = readAll(FOLDERS.people).map((f) => ({
    id: str(f.meta.id),
    name: str(f.meta.name),
    seenAs: str(f.meta.seen_as), // what you can see of them before their name is known
    icon: iconOf(f.file),
    appearsMost: yes(f.meta.appears_most),
    file: f.file,
  }));

  // Things the player can carry: "gives:" hands one over and "takes:" takes it back.
  const things = readAll(FOLDERS.things).map((f) => ({ id: str(f.meta.id), name: str(f.meta.name), text: f.intro, icon: iconOf(f.file), file: f.file }));

  // A story is a folder: story.md (its id and name), story.svg (its icon), then one file per beat, in file order.
// A story.md with "kind: loose" holds storylets that each play on their own, whenever what they need holds.
  const stories = folders(join(root, FOLDERS.stories)).map((dir) => {
    const base = `${FOLDERS.stories}/${dir}`;
    const head = existsSync(join(root, base, 'story.md')) ? read(`${base}/story.md`) : { file: `${base}/story.md`, meta: {}, sections: {} };
    const id = str(head.meta.id);
    const beats = textFiles(join(root, base)).filter((f) => f !== 'story.md').map((f, i) => {
      const b = read(`${base}/${f}`);
      const storylet = {
        n: i + 1,
        key: `${id}/${i + 1}`,
        isScene: isScene(b), // the new format; an old beat has a lead and three levels instead
        glimpse: str(b.sections.glimpse),
        scene: str(b.sections.scene),
        more: str(b.sections.more),
        names: list(b.meta.names),
        opens: list(b.meta.opens),
        gives: list(b.meta.gives),
        takes: list(b.meta.takes),
        source: str(b.meta.source),
        by: str(b.meta.by),
        readMore: str(b.meta.read_more),
        drawnFrom: str(b.meta.drawn_from),
        with: list(b.meta.with),
        livesAt: list(b.meta.lives_at),
        after: list(b.meta.after),
        needs: list(b.meta.needs),
        sets: list(b.meta.sets),
        promise: str(b.sections.promise),
        icon: iconOf(b.file),
        closes: yes(b.meta.closes),
        lead: str(b.sections.lead),
        lines: Array.isArray(b.sections.lines) ? b.sections.lines : [],
        levels: levelsOf(b.sections),
        recap: str(b.sections.recap),
        callbacks: Object.keys(b.sections).filter((k) => /^if\s+/.test(k)).map((k) => ({ when: k.replace(/^if\s+/, '').trim(), text: str(b.sections[k]) })),
        file: b.file,
      };
      return storylet.isScene ? markStorylet(storylet) : storylet;
    });
    return { id, name: str(head.meta.name), loose: str(head.meta.kind) === 'loose', tone: str(head.meta.tone), notes: notesOf(head.sections), icon: iconOf(head.file), beats, file: head.file };
  });

  const exercises = readAll(FOLDERS.moves).map((f) => ({
    id: str(f.meta.id),
    name: str(f.meta.name),
    seconds: typeof f.meta.seconds === 'number' ? f.meta.seconds : 0,
    doText: str(f.meta.do),
    swap: str(f.sections.swap),
    lines: Array.isArray(f.sections.lines) ? f.sections.lines : [],
    file: f.file,
  }));

  const endings = readAll(FOLDERS.endings).map((f) => ({
    id: str(f.meta.id),
    name: str(f.meta.name),
    closed: list(f.meta.closed),
    minClosed: f.meta.min_closed === undefined ? 0 : f.meta.min_closed,
    minAvg: f.meta.min_avg === undefined ? 0 : f.meta.min_avg,
    unknownKeys: Object.keys(f.meta).filter((k) => !ENDING_KEYS.includes(k)),
    text: str(f.sections.ending),
    file: f.file,
  }));

  // A goal points at one story (thing: its id, so the goal is met by reaching any of its beats) or one kind of place.
  const goals = readAll(FOLDERS.goals).map((f) => ({
    id: str(f.meta.id),
    thing: str(f.meta.thing),
    kind: str(f.meta.kind),
    short: str(f.meta.short),
    leg: str(f.meta.leg) || 'plain',
    line: str(f.sections.line),
    promise: str(f.sections.promise),
    payoff: str(f.sections.payoff),
    success: str(f.sections.success),
    miss: str(f.sections.miss),
    // What the player reads afterwards, exactly as written.
    reached: str(f.sections.reached),
    missed: str(f.sections.missed),
    late: str(f.sections.late),
    needs: list(f.meta.needs),
    file: f.file,
  }));

  // Micro-events: each arc is a folder (arc.md names it), each fragment one file in it with the drawing beside it.
  // A fragment with no "arcs:" belongs to the arc whose folder it is in.
  let arcs, fragments;
  if (existsSync(join(root, FOLDERS.fragments))) {
    arcs = []; fragments = [];
    for (const dir of folders(join(root, FOLDERS.fragments))) {
      const base = `${FOLDERS.fragments}/${dir}`;
      const head = existsSync(join(root, base, 'arc.md')) ? read(`${base}/arc.md`) : { file: `${base}/arc.md`, meta: {}, sections: {} };
      const arc = str(head.meta.id);
      arcs.push({ id: arc, name: str(head.meta.name), file: head.file });
      for (const f of textFiles(join(root, base)).filter((x) => x !== 'arc.md')) {
        const m = read(`${base}/${f}`);
        const own = list(m.meta.arcs);
        fragments.push({
          id: str(m.meta.id), arcs: own.length ? own : (arc ? [arc] : []), at: str(m.meta.at), fits: list(m.meta.fits), with: list(m.meta.with),
          needs: list(m.meta.needs), after: list(m.meta.after), takes: list(m.meta.takes), gives: list(m.meta.gives), sets: list(m.meta.sets),
          settles: yes(m.meta.settles), text: str(m.sections.text), icon: iconOf(m.file), file: m.file,
        });
      }
    }
  }

  return { opening, people, things, stories, exercises, endings, goals, arcs, fragments };
}
