// The settings: what is on, as bands that are solid while they are on, and the credits page. Pure.
// The link to the page behind the game is there only in dev mode (DEV_SITE in build/10-bundle-the-game.js).
import { esc, backButton, bottomBar } from './48-draw-the-parts.js';

// Three bars, each with a block on it that slides (08-share-the-look.css).
export const settingsSign = (moving = false) => `<svg class="settings-sign${moving ? ' moving' : ''}" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 4H22V6H2ZM2 11H22V13H2ZM2 18H22V20H2Z"/><path class="block a" d="M4 1H10V9H4Z"/><path class="block b" d="M14 8H20V16H14Z"/><path class="block c" d="M7 15H13V23H7Z"/></svg>`;

const onOff = (act, name, on, flipped) => `<button data-act="${act}" aria-pressed="${on}"${flipped === act ? ' class="flipped"' : ''}><span>${name}</span><span>${on ? 'On' : 'Off'}</span></button>`;
export const settingsHtml = ({ music = true, sounds = true, muted = false, narrator = '', reader = '', units = 'feet', dev = false, pretending = false, tmp = {} } = {}) => `<h1 class="big-sign" aria-label="Settings">${settingsSign(!tmp.flipped)}</h1>
<div class="row">${onOff('music', 'Music', music, tmp.flipped)}${onOff('sounds', 'Sounds', sounds, tmp.flipped)}${onOff('mute', 'Voice', !muted, tmp.flipped)}${reader && !muted ? `<button data-act="reader"><span>Narrator</span><span>${esc(reader)}</span></button>` : ''}${narrator && !muted ? `<button data-act="narrator"><span>${reader ? 'Device voice' : 'Narrator'}</span><span>${esc(narrator)}</span></button>` : ''}<button data-act="units"><span>Distance</span><span>${units === 'meters' ? 'Meters' : 'Feet'}</span></button>${dev ? onOff('pretend', 'Simulated walk', pretending, tmp.flipped) : ''}</div>
<div class="row apart"><button class="onward" data-act="credits">Credits</button>${dev ? '<a class="band" href="./admin/">Admin</a>' : ''}</div>
${bottomBar(backButton('backFromSettings'))}`;

// Everybody whose work is in the game, what leaves the phone, and the licence. None of it is anywhere else in the game.
const link = (words, url) => `<a href="${url}">${words}</a>`;
const maker = (name, url, what) => `<div><a href="${url}">${name}</a><i>${what}</i></div>`;
// Every work or event a storylet or an ending is drawn from, once each, by title. It comes from the "inspiration", "by" and "read_more"
// lines of the files in story/, so a new arc is on the credits as soon as it is written.
const byTitle = (x) => x.title.replace(/^(the|an?) /i, '');
export function inspirationsOf(story) {
  const found = new Map();
  const add = (x) => { if (x && x.inspiration && !found.has(x.inspiration)) found.set(x.inspiration, { title: x.inspiration, by: x.by || '', url: [].concat(x.readMore || [])[0] || '' }); };
  ((story && story.openings) || []).forEach(add);
  for (const arc of (story && story.stories) || []) { add(arc.from); arc.beats.forEach(add); }
  ((story && story.endings) || []).forEach(add);
  return [...found.values()].sort((a, b) => byTitle(a).localeCompare(byTitle(b), 'en'));
}
const inspirationHtml = ({ title, by, url }) => `<li>${/^https:\/\//.test(url) ? link(esc(title), esc(url)) : esc(title)}${by ? `<small>${esc(by)}</small>` : ''}</li>`;
// Neither of the two comes first: which one is on the left is drawn by lot whenever the credits are opened (60).
const DEVELOPERS = [maker('Alex<br>Calderwood', 'https://nonsens.ing', 'Developer'), maker('Eric<br>Bolton', 'https://www.ericdidierbolton.com', 'Developer')];
// narrated: the recorded voices are part of this copy of the game.
export const creditsHtml = (build, story, ericFirst = false, narrated = false) => `<section class="makers">${(ericFirst ? [...DEVELOPERS].reverse() : DEVELOPERS).join('')}
<div class="track"><i>Music</i><a class="artist" href="https://opengameart.org/users/tricksntraps">tricksntraps</a><a href="https://opengameart.org/content/free-surrealdream-music-pack">“Endless Moons”</a><small>Public domain, CC0</small></div>${narrated ? `
<div class="track"><i>Narration</i><span class="artist">Michael and Fable</span>${link('Kokoro', 'https://huggingface.co/hexgrad/Kokoro-82M')}<small>Computer-made voices, Apache 2.0</small></div>` : ''}</section>
<section class="sources"><dl>
<dt>${link('RiTa', 'https://rednoise.org/rita')}</dt><dd>By Daniel C. Howe. GPL&#8209;3.0. ${link('Licences of its parts', './language/LICENSES.txt')}</dd>
<dt>Map</dt><dd>© ${link('OpenStreetMap contributors', 'https://www.openstreetmap.org/copyright')}, under the ODbL. Where the game has no map of its own, by way of ${link('OpenFreeMap', 'https://openfreemap.org')}, © ${link('OpenMapTiles', 'https://www.openmaptiles.org/')}.</dd>
<dt>Addresses</dt><dd>${link('Photon', 'https://photon.komoot.io')}, by komoot, and the ${link('US Census Bureau', 'https://geocoding.geo.census.gov')}.</dd>
<dt>Your data</dt><dd class="small">The game and your progress stay on this phone. The places of your last 100 walks stay on this phone too, to suggest them again. An address you type goes to an address lookup (Photon, OpenStreetMap data) through this site, with roughly where you are, to about 10 km. A house number it does not know also goes to the US Census Bureau’s lookup. Where the game has no map of its own, the map comes from OpenFreeMap (OpenStreetMap data) through this site, by the square of about 5 km you are in. To limit lookups, this site counts them by a scrambled form of your network address, used for an hour at most.</dd>
</dl>
<h2>How it was made</h2>
<p>This game was vibecoded over the course of a week. Eric and Alex had the idea over a year earlier, to make a game that incentivized running and used a storylet architecture.</p>
<p>For more on storylets, read Emily Short’s ${link('Storylets: You Want Them', 'https://emshort.blog/2019/11/29/storylets-you-want-them/')} and ${link('Beyond Branching', 'https://emshort.blog/2016/04/12/beyond-branching-quality-based-and-salience-based-narrative-structures/')}, Max Kreminski and Noah Wardrip-Fruin’s ${link('Sketching a Map of the Storylets Design Space', 'https://mkremins.github.io/publications/Storylets_SketchingAMap.pdf')}, and Failbetter Games on ${link('the structures in Echo Bazaar', 'https://www.failbettergames.com/news/echo-bazaar-narrative-structures-part-two')}.</p>
<h2>Storylet Inspiration</h2>
<ul class="works">${inspirationsOf(story).map(inspirationHtml).join('')}</ul>
<p class="small">GPL-3.0-only. ${link('Licence', './LICENSE.txt')}, ${link('attribution', './ATTRIBUTION.txt')}, ${link('source code', 'https://github.com/alex-calderwood/propper')}.${build ? ` Build ${build}.` : ''}</p></section>
${bottomBar(backButton('backFromCredits'))}`;
