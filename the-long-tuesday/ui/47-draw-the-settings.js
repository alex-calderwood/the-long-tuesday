// The settings: what is on, as bands that are solid while they are on, and the credits page. Pure.
// The link to the page behind the game is there only in dev mode (DEV_SITE in build/10-bundle-the-game.js).

// Three bars, each with a block on it that slides (12-draw-the-parts.css).
export const settingsSign = (moving = false) => `<svg class="settings-sign${moving ? ' moving' : ''}" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 4H22V6H2ZM2 11H22V13H2ZM2 18H22V20H2Z"/><path class="block a" d="M4 1H10V9H4Z"/><path class="block b" d="M14 8H20V16H14Z"/><path class="block c" d="M7 15H13V23H7Z"/></svg>`;

const onOff = (act, name, on, flipped) => `<button data-act="${act}" aria-pressed="${on}"${flipped === act ? ' class="flipped"' : ''}><span>${name}</span><span>${on ? 'On' : 'Off'}</span></button>`;
export const settingsHtml = ({ music = true, muted = false, dev = false, tmp = {} } = {}) => `<h1 class="big-sign" aria-label="Settings">${settingsSign(!tmp.flipped)}</h1>
<div class="row">${onOff('music', 'Music', music, tmp.flipped)}${onOff('mute', 'Voice', !muted, tmp.flipped)}</div>
<div class="row apart"><button class="onward" data-act="credits">Credits</button>${dev ? '<a class="band" href="./admin/">Admin</a>' : ''}</div>
<div class="row"><button class="primary" data-act="backFromSettings">Back</button></div>`;

// Everybody whose work is in the game, what leaves the phone, and the licence. None of it is anywhere else in the game.
const link = (words, url) => `<a href="${url}">${words}</a>`;
const maker = (name, url, what) => `<div><a href="${url}">${name}</a><i>${what}</i></div>`;
export const creditsHtml = (build) => `<section class="makers">${maker('Alex<br>Calderwood', 'https://nonsens.ing', 'Developer')}${maker('Eric<br>Bolton', 'https://www.ericdidierbolton.com', 'Developer')}
<div class="track"><a href="https://opengameart.org/content/free-surrealdream-music-pack">Endless Moons</a><i>Music by tricksntraps</i><small>Public domain, CC0</small></div></section>
<section class="sources"><dl>
<dt>Words</dt><dd>${link('RiTa', 'https://rednoise.org/rita')}, by Daniel C. Howe. GPL-3.0. ${link('Licences of its parts', './language/LICENSES.txt')}</dd>
<dt>Map</dt><dd>© ${link('OpenStreetMap contributors', 'https://www.openstreetmap.org/copyright')}, under the ODbL.</dd>
<dt>Addresses</dt><dd>${link('Photon', 'https://photon.komoot.io')}, by komoot, and the ${link('US Census Bureau', 'https://geocoding.geo.census.gov')}.</dd>
<dt>Your data</dt><dd class="small">The game and your progress stay on this phone. An address you type goes to an address lookup (Photon, OpenStreetMap data) through this site, with roughly where you are, to about 10 km. A house number it does not know also goes to the US Census Bureau’s lookup. Where the game has no map of its own, the map comes from OpenStreetMap by the square of about 5 km you are in.</dd>
</dl>
<p class="vibe">Vibecoded with Claude</p>
<p class="small">GPL-3.0-only. ${link('Licence', './LICENSE.txt')}, ${link('attribution', './ATTRIBUTION.txt')}, ${link('source code', 'https://github.com/alex-calderwood/propper')}.${build ? ` Build ${build}.` : ''}</p></section>
<div class="row"><button class="primary" data-act="backToSettings">Back</button></div>`;
