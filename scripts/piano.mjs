// Draws the player piano at the top of the README.
//
// The paper carries Bach's Prelude in C, 35 bars. The last 35 weeks on GitHub
// run underneath it, one week a bar, Sunday first. A day with contributions
// punches its note, and a busier day punches a longer hole. Days off stay in
// print, unplayed. A key nobody has played in those 35 weeks stays rusty.
//
//   node scripts/piano.mjs                 reads the calendar from GitHub (needs GITHUB_TOKEN)
//   node scripts/piano.mjs days.json       uses a saved list of [date, count]
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const here = new URL('.', import.meta.url), LOGIN = process.env.LOGIN || 'RustyPiano';
const GL = JSON.parse(readFileSync(new URL('glyphs.json', here)));

/* ---------- the calendar ---------- */
async function calendar() {
  if (process.argv[2]) return JSON.parse(readFileSync(process.argv[2]));
  const r = await fetch('https://api.github.com/graphql', {
    method: 'POST', headers: { authorization: `bearer ${process.env.GITHUB_TOKEN}`, 'content-type': 'application/json' },
    body: JSON.stringify({ query: 'query($login:String!){user(login:$login){contributionsCollection{contributionCalendar{weeks{contributionDays{date contributionCount}}}}}}', variables: { login: LOGIN } }),
  });
  const j = await r.json(), w = j.data?.user?.contributionsCollection?.contributionCalendar?.weeks;
  if (!w) throw new Error('No calendar came back: ' + JSON.stringify(j.errors || j).slice(0, 300));
  return w.flatMap(x => x.contributionDays.map(d => [d.date, d.contributionCount]));
}

/* ---------- the score, BWV 846, first eight notes of every bar ---------- */
const FIG = [0, 1, 2, 3, 4, 2, 3, 4];
const BARS = '60 64 67 72 76|60 62 69 74 77|59 62 67 74 77|60 64 67 72 76|60 64 69 76 81|60 62 66 69 74|59 62 67 74 79|59 60 64 67 72|57 60 64 67 72|50 57 62 66 72|55 59 62 67 71|55 58 64 67 73|53 57 62 69 74|53 56 62 65 71|52 55 60 67 72|52 53 57 60 65|50 53 57 60 65|43 50 55 59 65|48 52 55 60 64|48 55 58 60 64|41 53 57 60 64|42 48 57 60 63|44 53 59 60 62|43 53 55 59 62|43 52 55 60 64|43 50 55 60 65|43 50 55 59 65|43 51 57 60 66|43 52 55 60 67|43 50 55 60 65|43 50 55 59 65|36 48 55 58 64'
  .split('|').map(b => b.split(' ').map(Number)).map(b => FIG.map(i => b[i]))
  .concat([[36, 48, 53, 57, 60, 65, 60, 57], [36, 47, 67, 71, 74, 77, 74, 71], [36, 48, 64, 67, 72, 67, 64, 60]]);
const MONTHS = 'JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'.split(' ');

/* ---------- small helpers ---------- */
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const n = v => String(Math.round(v * 10) / 10);
const rect = (x, y, w, h, fill, more = '') => `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" fill="${fill}" ${more}/>`;
const line = (d, c, w = 2, more = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" ${more}/>`;
function word(s, x, y, size, fill, { track = 0, anchor = 0, more = '' } = {}) {
  const k = size / GL.cap; let w = 0, out = '';
  for (const c of s) { const g = GL.g[c]; if (g[1]) out += `<path transform="translate(${n(w / k)})" d="${g[1]}"/>`; w += g[0] * k + track; }
  return `<g fill="${fill}" transform="translate(${n(x - (w - track) * anchor)} ${n(y)}) scale(${k.toFixed(4)} ${(-k).toFixed(4)})" ${more}>${out}</g>`;
}
// stipple: throw dots at a box and keep them where the density says so
function dots(x, y, w, h, count, density, color, size = 2.4, op = 1) {
  let d = ''; for (let i = 0; i < count; i++) { const px = x + rnd() * w, py = y + rnd() * h; if (rnd() < density(px, py)) d += `M${Math.round(px)} ${Math.round(py)}h0`; }
  return `<path d="${d}" stroke="${color}" stroke-width="${size}" stroke-linecap="round" opacity="${op}"/>`;
}
const clamp = v => Math.max(0, Math.min(1, v));

/* ---------- two times of day ---------- */
const DAY = { wall: '#48807b', wall2: '#3f746f', dark: '#264f4e', ink: '#122a2a', trim: '#86b5a6', sky: ['#fff6e0', '#f5e6c4', '#ecd3a4'], glow: '#fff6e0', body: '#5b3122', body2: '#6d3d2a', bodyLit: '#a5673f', bodyInk: '#1d0f0b', panel: '#43241a', paper: '#efe3c6', paperInk: '#8a7f66', recess: '#170d0a', ivory: '#f6ecd3', ivoryInk: '#2c3a36', rust: '#b9552a', rustInk: '#7d3216' };
const NIGHT = { wall: '#1d3b3c', wall2: '#193435', dark: '#10262a', ink: '#081416', trim: '#3d6d69', sky: ['#0d1a2c', '#16304a', '#2c5668'], glow: '#ffcf87', body: '#37201a', body2: '#452a20', bodyLit: '#7d4a2e', bodyInk: '#0d0706', panel: '#28160f', paper: '#dccba4', paperInk: '#857655', recess: '#0c0706', ivory: '#e0d2b0', ivoryInk: '#1b2422', rust: '#93431f', rustInk: '#5c2410' };
const BRASS = '#c79743', BRASS_LIT = '#ffe09a', BRASS_DARK = '#7d5522';

/* ---------- where things are ---------- */
const W = 1600, H = 880;
const ARCH = { x: 800, r: 560, y: 616 };
const OPEN = { x: 384, y: 252, w: 832, h: 342 }, PAPER = { x: 412, w: 776 }, STRIKE = 486;
const KEY = { x: 440, y: 668, w: 720 / 28, h: 100 };
const SLOT = 13, BAR = 8 * SLOT, SPEED = 58;          // roll units, units a second
const LEN = 35 * BAR + 380, DUR = LEN / SPEED;
const isBlack = m => [1, 3, 6, 8, 10].includes(m % 12);
const whites = []; for (let m = 36; m < 84; m++) if (!isBlack(m)) whites.push(m);
const keyX = m => isBlack(m) ? KEY.x + (whites.indexOf(m - 1) + 1) * KEY.w : KEY.x + (whites.indexOf(m) + .5) * KEY.w;
const holeLen = c => c >= 30 ? 36 : c >= 15 ? 29 : c >= 5 ? 22 : 15;

/* ---------- the roll ---------- */
function roll(days, T) {
  const weeks = []; for (const [date, count] of days) { const wd = new Date(date + 'T00:00:00Z').getUTCDay(); if (!wd || !weeks.length) weeks.push([]); weeks.at(-1)[wd] = { date, count }; }
  const last = weeks.slice(-35); while (last.length < 35) last.unshift([]);
  const hits = new Map(); let holes = '', printed = '', bars = '', labels = '', month = -1;
  last.forEach((week, b) => {
    const c0 = b * BAR; bars += `M${PAPER.x + 26} ${-c0}H${PAPER.x + PAPER.w - 26}`;
    const first = week.find(Boolean); if (first) { const mo = +first.date.slice(5, 7) - 1; if (mo !== month) { month = mo; labels += `<g transform="translate(${PAPER.x + 22} ${-c0 - 5}) rotate(-90)">${word(MONTHS[mo], 0, 0, 16, T.paperInk, { track: 1.5 })}</g>`; } }
    BARS[b].forEach((m, i) => {
      const c = c0 + i * SLOT + 2, x = keyX(m), day = i < 7 ? week[i] : null, on = day && day.count > 0, h = on ? holeLen(day.count) : 11, w = 15;
      const y0 = -(c + h), r = w / 2;
      if (on) {
        holes += `M${n(x - r)} ${n(y0 + r)}a${r} ${r} 0 0 1 ${w} 0V${n(-c - r + .2)}a${r} ${r} 0 0 1 ${-w} 0z`;
        if (!hits.has(m)) hits.set(m, []); hits.get(m).push([c, c + h]);
      } else printed += `M${n(x - 5.5)} ${n(-c - 1)}v-10h11v10z`;
    });
  });
  // the blank end of the roll carries its label
  const y = -35 * BAR - 92;
  const title = `<g>${word('J. S. BACH', 800, y - 112, 26, T.paperInk, { track: 4, anchor: .5 })}${word('PRELUDE IN C', 800, y - 48, 52, T.paperInk, { track: 5, anchor: .5 })}${word('PUNCHED BY RUSTYPIANO', 800, y, 22, T.paperInk, { track: 4, anchor: .5 })}</g>`;
  const L = PAPER.x, R = PAPER.x + PAPER.w;
  const sheet = `<path fill-rule="evenodd" fill="${T.paper}" d="M${L} 110V${-LEN}H${R}V110z${holes}"/>`
    + line(bars, T.paperInk, 1.2, 'opacity=".45"') + line(printed, T.paperInk, 2, 'opacity=".7"') + line(`M${L + 26} 110V${-LEN}M${R - 26} 110V${-LEN}`, T.paperInk, 1, 'opacity=".35"') + labels + title;
  return { sheet, hits };
}

/* ---------- keys: each one gets its own little timetable ---------- */
function keyboard(hits, T) {
  let css = '', white = '', black = '', glow = '';
  const pct = c => (c / LEN * 100).toFixed(2);
  for (let m = 36; m < 84; m++) {
    const h = hits.get(m), rusty = !h, x = keyX(m), b = isBlack(m);
    let attr = '';
    if (h) {
      const merged = []; for (const [a, z] of h.sort((p, q) => p[0] - q[0])) { const l = merged.at(-1); if (l && a - l[1] < 3) l[1] = z; else merged.push([a, z]); }
      css += `@keyframes k${m}{0%{transform:none}` + merged.map(([a, z]) => `${pct(a - 1.5)}%{transform:none}${pct(a + 1)}%,${pct(z)}%{transform:translateY(${b ? 6 : 7}px)}${pct(z + 3)}%{transform:none}`).join('') + `to{transform:none}}.k${m}{animation-name:k${m}}`;
      css += `@keyframes g${m}{0%{opacity:0}` + merged.map(([a, z]) => `${pct(a - .5)}%{opacity:0}${pct(a)}%{opacity:1}${pct(z)}%{opacity:.9}${pct(z + 9)}%{opacity:0}`).join('') + `to{opacity:0}}.g${m}{animation-name:g${m}}`;
      attr = `class="k k${m}"`;
      glow += `<use href="#spark" x="${n(x)}" y="${STRIKE}" class="k g${m}" opacity="0"/>`;
    }
    if (b) {
      const w = 15, y = KEY.y - 4;
      black += `<g ${attr}>${rect(x - w / 2, y, w, 64, rusty ? '#35201a' : '#121516', 'rx="2"')}${rect(x - w / 2 + 3, y, w - 6, 54, rusty ? '#5a3222' : '#2c3535', 'rx="1.5"')}${h ? rect(x - w / 2 + 3, y, w - 6, 54, BRASS, `rx="1.5" opacity="0" class="k g${m}"`) : ''}</g>`;
    } else {
      const w = KEY.w - 1.6, f = rusty ? T.rust : T.ivory;
      let spots = '';
      if (rusty) { const sx = x - w / 2; for (let i = 0; i < 26; i++) spots += `M${n(sx + 2 + rnd() * (w - 4))} ${n(KEY.y + 4 + rnd() * (KEY.h - 10))}h0`; }
      white += `<g ${attr}>${rect(x - w / 2, KEY.y, w, KEY.h, f, 'rx="2.5"')}${rect(x - w / 2, KEY.y + KEY.h - 9, w, 9, rusty ? T.rustInk : '#c9bd9c', 'rx="2"')}${spots ? line(spots, T.rustInk, 3.2, 'stroke-linecap="round" opacity=".75"') : ''}${h ? rect(x - w / 2, KEY.y, w, KEY.h - 9, '#ffd27a', `rx="2.5" opacity="0" class="k g${m}"`) : ''}</g>`;
    }
  }
  return { css, white, black, glow };
}

/* ---------- the room ---------- */
function room(T, night) {
  const { x, r, y } = ARCH; let o = rect(0, 0, W, H, T.wall);
  const arch = q => `M${x - q} ${H}V${y}A${q} ${q} 0 0 1 ${x + q} ${y}V${H}z`;
  // panels on the wall
  for (const s of [-1, 1]) {
    const px = s < 0 ? 24 : W - 164; o += rect(px, 60, 140, 500, T.wall2) + line(`M${px} 60h140v500h-140zM${px + 12} 72h116v476h-116z`, T.dark, 2.5) + line(`M${px + 3} 557h134V63`, T.trim, 1.6, 'opacity=".6"');
    o += rect(px, 668, 140, 210, T.wall2) + line(`M${px} 668h140v210h-140zM${px + 12} 680h116v186h-116z`, T.dark, 2.5) + line(`M${px + 3} 875h134V671`, T.trim, 1.6, 'opacity=".6"');
  }
  o += rect(0, 596, W, 14, T.trim, 'opacity=".55"') + rect(0, 610, W, 16, T.dark) + line(`M0 596H${W}M0 640H${W}`, T.ink, 2);
  o += dots(0, 0, W, H, 15000, (a, b) => { const q = Math.hypot(a - x, (b - y) * .95); return q < 606 ? 0 : clamp((q - 600) / 330) ** 1.3; }, T.ink, 2.7, .5);
  o += dots(0, 0, W, 640, 9000, (a, b) => { const q = Math.hypot(a - x, b - y); return q > 604 ? clamp(1 - (q - 604) / 210) ** 1.5 : 0; }, T.trim, 2.5, night ? .5 : .85);
  // the arch, its moulding and the light in it
  o += `<path d="${arch(r + 40)}" fill="${T.wall2}"/>` + line(arch(r + 40), T.ink, 3) + `<path d="${arch(r + 28)}" fill="${T.trim}" opacity=".55"/>` + line(arch(r + 16), T.dark, 5) + line(arch(r + 28), T.ink, 1.6);
  o += `<path d="M${x - 34} 0H${x + 34}L${x + 24} ${y - r + 6}H${x - 24}z" fill="${T.trim}"/>` + line(`M${x - 34} 0L${x - 24} ${y - r + 6}H${x + 24}L${x + 34} 0`, T.ink, 2.5);
  o += `<path d="${arch(r)}" fill="url(#sky)"/>` + line(arch(r), T.ink, 3);
  if (night) {
    let st = '', tw = ''; for (let i = 0; i < 90; i++) { const a = Math.PI * (1 + rnd()), q = 330 + rnd() * 215, sx = x + Math.cos(a) * q, sy = y + Math.sin(a) * q; st += `M${n(sx)} ${n(sy)}h0`; }
    o += line(st, '#f7e9c6', 2.6, 'stroke-linecap="round" opacity=".8"');
    [[430, 232], [585, 128], [968, 104], [1180, 262], [760, 112]].forEach(([sx, sy], i) => tw += `<path class="tw" style="animation-delay:${-i * 1.3}s" d="M${sx} ${sy - 9}l2.2 6.8 6.8 2.2-6.8 2.2-2.2 6.8-2.2-6.8-6.8-2.2 6.8-2.2z" fill="#fff3d6"/>`); o += tw;
    o += `<path d="M896 98a44 44 0 1 0 28 62a37 37 0 1 1-28-62z" fill="#fff3d6"/>`;
  } else o += `<circle cx="800" cy="330" r="190" fill="#fffaf0" opacity=".55"/>` + dots(240, 60, 1120, 560, 5200, (a, b) => { const q = Math.hypot(a - x, b - y); return q < r - 4 ? clamp((q - 380) / 260) * .75 : 0; }, '#cfa56c', 2.3, .6);
  return o;
}

/* ---------- things on the lid ---------- */
function lidThings(T, night) {
  let o = '';
  // four roll boxes, one for each project below
  [['#264f4e', 160, 1016], ['#a5594a', 172, 1004], ['#efe3c6', 150, 1022], ['#1c1b25', 142, 1030]].forEach(([c, w, bx], i) => { const by = 190 - (i + 1) * 24; o += rect(bx, by, w, 24, c, `stroke="${T.bodyInk}" stroke-width="2.4"`) + rect(bx + 12, by + 6, 44, 12, i === 2 ? '#264f4e' : '#efe3c6') + `<circle cx="${bx + w - 14}" cy="${by + 12}" r="5" fill="none" stroke="${i === 2 ? '#5b3122' : '#efe3c6'}" stroke-width="2"/>`; });
  // a metronome, keeping the roll's time
  o += `<path d="M452 190L474 78H510L532 190z" fill="${T.body2}" stroke="${T.bodyInk}" stroke-width="3"/><path d="M470 172L484 92H500L514 172z" fill="${T.bodyInk}"/><path d="M492 98V168" stroke="${BRASS}" stroke-width="2"/>`;
  o += `<g class="metro"><path d="M492 176V62" stroke="${BRASS_LIT}" stroke-width="3.4" stroke-linecap="round"/><path d="M484 96h16l-3 18h-10z" fill="${BRASS}" stroke="${T.bodyInk}" stroke-width="2"/></g>` + rect(446, 178, 92, 13, T.body, `stroke="${T.bodyInk}" stroke-width="3"`);
  return o;
}

function sconce(x, T, night) {
  let o = `<path d="M${x - 15} 470q15-22 30 0v44q-15 24-30 0z" fill="${BRASS_DARK}" stroke="${T.bodyInk}" stroke-width="2.4"/>` + line(`M${x} 494q-2 30 0 26M${x - 24} 456h48M${x - 18} 463h36`, BRASS, 5, 'stroke-linecap="round"') + line(`M${x} 463V512`, BRASS, 6);
  o += rect(x - 9, 392, 18, 62, '#efe3c6', `stroke="${T.bodyInk}" stroke-width="2.2"`) + line(`M${x - 5} 394v26M${x + 5} 394v12`, '#c9bd9c', 3, 'stroke-linecap="round"') + line(`M${x} 392v-9`, T.bodyInk, 2.4);
  if (night) o += `<circle cx="${x}" cy="370" r="210" fill="url(#candle)" class="halo"/><g class="fl" style="transform-origin:${x}px 386px;animation-delay:${x > 800 ? '-.7s' : '0s'}"><path d="M${x} 336c14 18 15 32 9 42a10.500 10.500 0 0 1-18 0c-6-10-5-24 9-42z" fill="#ffb24d"/><path d="M${x} 356c7 9 7 16 4 21a5 5 0 0 1-8 0c-3-5-3-12 4-21z" fill="#fff3d6"/></g>`;
  return o;
}

const RABBIT = 'M31 52C20 54 13 62 15 69C17 75 26 75 32 77C31 90 25 102 27 118C28 128 30 136 27 143C22 146 18 150 20 153L86 153C100 150 104 132 98 116C92 98 74 90 62 80C56 74 57 62 50 55C58 42 62 20 56 3C48 10 43 24 42 36C42 22 38 8 31 0C27 16 28 38 34 51z';

/* ---------- the piano ---------- */
function piano(T, night, days) {
  const { sheet, hits } = roll(days, T), K = keyboard(hits, T), ink = T.bodyInk, L = 290, R = 1310;
  const pilaster = x => rect(x, 232, 94, 372, T.body2) + line(`M${x + 10} 246h74v344h-74z`, ink, 2.4) + line(`M${x + 13} 587h68V249`, T.bodyLit, 1.8, 'opacity=".8"');
  let o = rect(L, 206, R - L, H - 206, T.body, `stroke="${ink}" stroke-width="4"`);
  o += rect(L - 22, 190, R - L + 44, 18, T.body2, `rx="4" stroke="${ink}" stroke-width="3.5"`) + rect(L - 14, 193, R - L + 28, 4, T.bodyLit) + rect(L - 6, 208, R - L + 12, 12, T.panel, `stroke="${ink}" stroke-width="2.4"`);
  o += pilaster(L) + pilaster(R - 94);
  // the opening: spool, bar, paper
  o += rect(OPEN.x, OPEN.y - 20, OPEN.w, OPEN.h + 20, T.recess);
  o += rect(398, STRIKE - 13, 804, 26, BRASS) + rect(398, STRIKE - 13, 804, 5, BRASS_LIT) + rect(398, STRIKE + 8, 804, 5, BRASS_DARK);
  let ports = ''; for (let m = 36; m < 84; m++) ports += `M${n(keyX(m))} ${STRIKE - 3}v6`; o += line(ports, ink, 10, 'stroke-linecap="round"') + K.glow;
  o += `<g clip-path="url(#open)"><g class="roll"><g id="sheet">${sheet}</g><use href="#sheet" y="${-LEN}"/></g></g>`;
  // (the second copy hides the seam where the roll starts over)
  // the paper rounds off over the two spools
  o += rect(PAPER.x, 268, PAPER.w, 74, 'url(#top)') + rect(PAPER.x, 512, PAPER.w, 80, 'url(#bot)');
  o += line(`M${PAPER.x} ${STRIKE - 14}h${PAPER.w}M${PAPER.x} ${STRIKE + 15}h${PAPER.w}`, ink, 1.6, 'opacity=".28"');
  o += line(`M${PAPER.x} 300h${PAPER.w}M${PAPER.x} 560h${PAPER.w}`, ink, 2, 'opacity=".5"');
  for (const sx of [OPEN.x + 5, OPEN.x + OPEN.w - 25]) o += rect(sx, 262, 20, 52, BRASS, `rx="4" stroke="${ink}" stroke-width="2.4"`) + rect(sx + 5, 266, 4, 44, BRASS_LIT) + rect(sx, 540, 20, 50, BRASS, `rx="4" stroke="${ink}" stroke-width="2.4"`) + rect(sx + 5, 544, 4, 42, BRASS_LIT);
  o += line(`M${OPEN.x} 232h${OPEN.w}v362h${-OPEN.w}z`, ink, 5) + rect(OPEN.x, 232, OPEN.w, 28, T.panel, `stroke="${ink}" stroke-width="2.4"`) + line(`M${OPEN.x + 8} 256h${OPEN.w - 16}`, T.bodyLit, 2);
  // fallboard with the name on it
  o += rect(L, 594, R - L, 66, T.panel, `stroke="${ink}" stroke-width="3.5"`) + line(`M${L + 4} 599H${R - 4}`, T.bodyLit, 3);
  o += word('RUSTY', 770, 646, 36, BRASS, { track: 9, anchor: 1 }) + word('PIANO', 830, 646, 36, BRASS, { track: 9 }) + `<path transform="translate(782 604) scale(.31)" d="${RABBIT}" fill="${BRASS}"/>`;
  // keys
  o += rect(L, 658, R - L, 118, ink) + rect(KEY.x - 4, 658, 728, 8, '#a83530');
  for (const bx of [L + 4, 1166]) o += rect(bx, 660, 140, 112, T.body2, `stroke="${ink}" stroke-width="2.4"`) + line(`M${bx + 4} 665h132`, T.bodyLit, 3) + `<circle cx="${bx + 70}" cy="716" r="8" fill="${BRASS}" stroke="${ink}" stroke-width="2"/>`;
  o += K.white + K.black + rect(KEY.x, 666, 720, 9, ink, 'opacity=".35"');
  // keyslip and everything under it
  o += rect(L - 14, 774, R - L + 28, 30, T.body2, `rx="4" stroke="${ink}" stroke-width="3.5"`) + rect(L - 6, 779, R - L + 12, 4, T.bodyLit) + rect(L, 804, R - L, 18, ink, 'opacity=".6"');
  for (const bx of [340, 640, 940]) o += rect(bx + 10, 842, 260, 120, T.panel) + line(`M${bx + 10} ${H}V842h260V${H}`, ink, 3) + line(`M${bx + 14} 846h252`, T.bodyLit, 2, 'opacity=".7"');
  // wood grain and shading, in dots
  o += dots(L, 820, R - L, 60, 2200, (a, b) => clamp((b - 815) / 60), ink, 2.7, .6);
  for (const px of [L, R - 94]) o += dots(px + 12, 250, 70, 336, 1500, (a, b) => clamp((b - 330) / 300), ink, 2.6, .55) + dots(px + 12, 250, 70, 150, 160, () => .5, T.bodyLit, 2.4, .7);
  o += dots(L, 602, R - L, 54, 1700, a => clamp(Math.abs(a - 800) / 480 - .25), ink, 2.6, .7) + dots(L + 6, 208, R - L - 12, 22, 500, () => .5, ink, 2.4, .5) + dots(L, 602, R - L, 14, 500, a => clamp(1 - Math.abs(a - 800) / 500), T.bodyLit, 2.2, .7);
  o += sconce(L + 47, T, night) + sconce(R - 47, T, night);
  return { art: o, css: K.css };
}

export function draw(days, { night = false, phone = false } = {}) {
  seed = 7; const T = night ? NIGHT : DAY, P = piano(T, night, days), start = 24 * BAR / SPEED;
  const v = phone ? [262, 42, 1076, 838] : [0, 0, W, H];
  const css = `.roll{animation:r ${n(DUR)}s linear infinite}@keyframes r{from{transform:translateY(${STRIKE}px)}to{transform:translateY(${STRIKE + LEN}px)}}.k{animation:${n(DUR)}s linear infinite}.roll,.k{animation-delay:${n(-start)}s}`
    + P.css + `.metro{transform-origin:492px 176px;animation:m .87s ease-in-out infinite alternate}@keyframes m{from{transform:rotate(-19deg)}to{transform:rotate(19deg)}}`
    + (night ? `.fl{animation:f 1.9s ease-in-out infinite alternate}@keyframes f{0%{transform:none}30%{transform:scale(.94,1.05) skewX(2deg)}60%{transform:scale(1.03,.95)}to{transform:scale(.97,1.07) skewX(-2.5deg)}}.tw{animation:t 4s ease-in-out infinite alternate}@keyframes t{from{opacity:1}to{opacity:.25}}` : '')
    + `@media(prefers-reduced-motion:reduce){*{animation-play-state:paused!important}}`;
  const alt = 'A player piano. Its paper roll carries Bach’s Prelude in C; the punched holes are RustyPiano’s contributions over the last 35 weeks.';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${v.join(' ')}" width="${v[2]}" height="${v[3]}" role="img" aria-label="${alt}"><style>${css}</style><defs>`
    + `<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">${T.sky.map((c, i) => `<stop offset="${i * .38}" stop-color="${c}"/>`).join('')}</linearGradient>`
    + `<linearGradient id="top" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${T.recess}" stop-opacity=".8"/><stop offset=".42" stop-color="${T.recess}" stop-opacity=".12"/><stop offset="1" stop-color="${T.recess}" stop-opacity="0"/></linearGradient>`
    + `<linearGradient id="bot" x1="0" y1="1" x2="0" y2="0"><stop stop-color="${T.recess}" stop-opacity=".85"/><stop offset=".45" stop-color="${T.recess}" stop-opacity=".15"/><stop offset="1" stop-color="${T.recess}" stop-opacity="0"/></linearGradient>`
    + `<radialGradient id="candle"><stop stop-color="#ffcf87" stop-opacity=".62"/><stop offset=".35" stop-color="#ffb45e" stop-opacity=".22"/><stop offset="1" stop-color="#ff9d3c" stop-opacity="0"/></radialGradient>`
    + `<g id="spark"><rect x="-10" y="-13" width="20" height="26" rx="6" fill="#fff3c9"/></g>`
    + `<clipPath id="open"><rect x="${OPEN.x}" y="268" width="${OPEN.w}" height="324"/></clipPath><clipPath id="edge"><rect x="${v[0]}" y="${v[1]}" width="${v[2]}" height="${v[3]}" rx="${phone ? 26 : 22}"/></clipPath></defs>`
    + `<g clip-path="url(#edge)">${room(T, night)}${lidThings(T, night)}${P.art}</g></svg>\n`;
}

if (import.meta.url === new URL(process.argv[1], 'file:').href) {
  const days = await calendar(), out = new URL('../assets/', here); mkdirSync(out, { recursive: true });
  for (const night of [false, true]) for (const phone of [false, true]) writeFileSync(new URL(`piano-${night ? 'night' : 'day'}${phone ? '-phone' : ''}.svg`, out), draw(days, { night, phone }));
}
