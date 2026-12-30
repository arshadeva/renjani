/* Daftar game. VS = giliran/duel (diatur host). SC = adu skor (semua main tantangan yang sama). */
const VS = {}, SC = {};
const rep = (n, f) => Array.from({ length: n }, (_, i) => f ? f(i) : '');
const int = (r, n) => Math.floor(r() * n);
const shuffle = (a, r = Math.random) => { for (let i = a.length - 1; i > 0; i--) { const j = int(r, i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
/* '@nama' atau '@nama:warna' dirender jadi ikon SVG */
const TINT = { red: '#ff3b30', yellow: '#ffc400', black: '#0d0707', white: '#fff6e6', orange: '#ff7a00', green: '#4ade80', blue: '#4da3ff', pink: '#ff6fae' };
const put = (e, v) => {
  if (typeof v !== 'string' || v[0] !== '@') { e.textContent = v; return; }
  const [n, c] = v.slice(1).split(':'); e.textContent = '';
  const i = document.createElement('i'); i.className = 'ic' + (c ? ' t-' + c : ''); i.innerHTML = ICONS[n]; if (c) i.style.color = TINT[c]; e.appendChild(i);
};
const btn = (parent, icon, label, cls) => { const b = el('button', parent, undefined, cls); put(el('span', b), '@' + icon); if (label) el('span', b, ' ' + label); return b; };
const IMG = {};
const sprite = (g, name, color, x, y, size) => {
  const k = name + color;
  if (!IMG[k]) { IMG[k] = new Image(); IMG[k].src = 'data:image/svg+xml,' + encodeURIComponent(ICONS[name].replace(/currentColor/g, color).replace(/(height|width)="1em"/g, '$1="64"')); }
  if (IMG[k].complete && IMG[k].naturalWidth) g.drawImage(IMG[k], x, y, size, size);
};
const el = (tag, parent, text, cls) => { const e = document.createElement(tag); if (text !== undefined) put(e, String(text)); if (cls) e.className = cls; if (parent) parent.appendChild(e); return e; };
const grid = (root, cols, cells, onTap) => {
  const g = el('div', root, undefined, 'board'); g.style.gridTemplateColumns = `repeat(${cols},1fr)`;
  return cells.map((c, i) => { const b = el('button', g, c); b.dataset.v = c; b.onclick = () => onTap(i, b); return b; });
};
const MARK = ['@x:red', '@o:yellow'], DISC = ['@disc:red', '@disc:yellow'], STONE = ['@disc:black', '@disc:white'];
const DIRS = [[1, 0], [0, 1], [1, 1], [1, -1]];
const run = (b, w, h, i, dx, dy) => { let n = 0, x = i % w + dx, y = Math.floor(i / w) + dy; while (x >= 0 && x < w && y >= 0 && y < h && b[y * w + x] === b[i]) { n++; x += dx; y += dy; } return n; };
const lineWin = (b, w, h, i, k) => DIRS.some(([x, y]) => 1 + run(b, w, h, i, x, y) + run(b, w, h, i, -x, -y) >= k);
const best = s => { const m = Math.max(...s); const w = s.map((v, i) => v === m ? i : -1).filter(i => i >= 0); return w.length === 1 ? w[0] : -1; };

/* ---------- VS ---------- */
function lineGame(name, w, h, k, marks, gravity) {
  return {
    name, marks, min: 2, max: 2,
    init: () => ({ b: rep(w * h), turn: 0, win: null }),
    move(s, p, i) {
      if (gravity) { let y = h - 1; while (y >= 0 && s.b[y * w + i % w] !== '') y--; if (y < 0) return; i = y * w + i % w; }
      if (s.b[i] !== '') return;
      s.b[i] = marks[p];
      if (lineWin(s.b, w, h, i, k)) s.win = p; else if (s.b.every(c => c !== '')) s.win = -1; else s.turn = 1 - p;
    },
    view(root, s, me, send) { grid(root, w, s.b, send); }
  };
}
VS.ttt = lineGame('Tic Tac Toe', 3, 3, 3, MARK);
VS.ttt5 = lineGame('TTT 5x5 (4 sejajar)', 5, 5, 4, MARK);
VS.gomoku = lineGame('Gomoku (5 sejajar)', 11, 11, 5, STONE);
VS.connect = lineGame('Connect Four', 7, 6, 4, DISC, true);

const flips = (b, i, c) => {
  if (b[i] !== '') return [];
  const out = [];
  for (const [dx, dy] of [...DIRS, ...DIRS.map(([x, y]) => [-x, -y])]) {
    let x = i % 8 + dx, y = Math.floor(i / 8) + dy; const t = [];
    while (x >= 0 && x < 8 && y >= 0 && y < 8 && b[y * 8 + x] && b[y * 8 + x] !== c) { t.push(y * 8 + x); x += dx; y += dy; }
    if (t.length && x >= 0 && x < 8 && y >= 0 && y < 8 && b[y * 8 + x] === c) out.push(...t);
  }
  return out;
};
VS.reversi = {
  name: 'Reversi', marks: STONE, min: 2, max: 2,
  init() { const b = rep(64); b[27] = b[36] = STONE[1]; b[28] = b[35] = STONE[0]; return { b, turn: 0, win: null }; },
  move(s, p, i) {
    const f = flips(s.b, i, STONE[p]); if (!f.length) return;
    [i, ...f].forEach(j => s.b[j] = STONE[p]);
    const can = q => s.b.some((_, j) => flips(s.b, j, STONE[q]).length);
    if (can(1 - p)) s.turn = 1 - p;
    else if (!can(p)) s.win = best(STONE.map(c => s.b.filter(x => x === c).length));
  },
  view(root, s, me, send) { grid(root, 8, s.b.map((c, i) => c || (flips(s.b, i, STONE[s.turn]).length ? '·' : '')), send); }
};
VS.sos = {
  name: 'SOS', min: 2, max: 4,
  init: n => ({ b: rep(36), turn: 0, sc: rep(n, () => 0), win: null }),
  move(s, p, a) {
    const [i, ch] = a || []; if (s.b[i] !== '' || (ch !== 'S' && ch !== 'O')) return;
    s.b[i] = ch;
    const at = (x, y) => x >= 0 && x < 6 && y >= 0 && y < 6 ? s.b[y * 6 + x] : '';
    const x = i % 6, y = Math.floor(i / 6); let got = 0;
    for (const [dx, dy] of DIRS) {
      if (ch === 'O') { if (at(x - dx, y - dy) === 'S' && at(x + dx, y + dy) === 'S') got++; }
      else for (const d of [1, -1]) if (at(x + dx * d, y + dy * d) === 'O' && at(x + 2 * dx * d, y + 2 * dy * d) === 'S') got++;
    }
    s.sc[p] += got; if (!got) s.turn = (p + 1) % s.sc.length;
    if (s.b.every(c => c)) s.win = best(s.sc);
  },
  view(root, s, me, send) {
    const r = el('div', root, undefined, 'row'); let ch = view_sos;
    const bs = ['S', 'O'].map(c => { const b = el('button', r, 'Huruf ' + c); b.onclick = () => { ch = view_sos = c; paint(); }; return b; });
    const paint = () => bs.forEach((b, i) => b.className = 'SO'[i] === ch ? 'p' : ''); paint();
    grid(root, 6, s.b, i => send([i, ch]));
  }
};
let view_sos = 'S';
VS.dots = {
  name: 'Dots & Boxes', min: 2, max: 4,
  // grid 9x9: (ganjil,ganjil)=kotak, satu koordinat ganjil=garis
  init: n => ({ b: rep(81), turn: 0, sc: rep(n, () => 0), win: null }),
  move(s, p, i) {
    const x = i % 9, y = Math.floor(i / 9); if (s.b[i] !== '' || (x + y) % 2 !== 1) return;
    s.b[i] = x % 2 ? '━' : '┃'; let got = 0;
    for (let by = 1; by < 9; by += 2) for (let bx = 1; bx < 9; bx += 2) {
      const c = by * 9 + bx;
      if (!s.b[c] && [c - 1, c + 1, c - 9, c + 9].every(e => s.b[e])) { s.b[c] = String(p + 1); got++; }
    }
    s.sc[p] += got; if (!got) s.turn = (p + 1) % s.sc.length;
    if (s.sc.reduce((a, b) => a + b) === 16) s.win = best(s.sc);
  },
  view(root, s, me, send) { grid(root, 9, s.b.map((c, i) => (i % 9) % 2 === 0 && Math.floor(i / 9) % 2 === 0 ? '•' : c), send); }
};
VS.memory = {
  name: 'Memory Kartu', min: 1, max: 8,
  hide: s => ({ ...s, d: s.d.map((c, i) => s.done[i] || s.open.includes(i) ? c : null) }),
  init: n => ({ d: shuffle(['@fire:orange', '@crown:yellow', '@gem:blue', '@leaf:green', '@rocket:white', '@ghost:pink', '@heart:red', '@bolt:yellow'].flatMap(c => [c, c])), open: [], done: rep(16, () => 0), turn: 0, sc: rep(n, () => 0), win: null }),
  move(s, p, i) {
    if (!(i >= 0 && i < 16) || s.done[i]) return;
    if (s.open.length === 2) s.open = [];
    if (s.open.includes(i)) return;
    s.open.push(i);
    if (s.open.length < 2) return;
    const [a, b] = s.open;
    if (s.d[a] === s.d[b]) { s.done[a] = s.done[b] = 1; s.sc[p]++; s.open = []; if (s.done.every(Boolean)) s.win = best(s.sc); }
    else s.turn = (p + 1) % s.sc.length;
  },
  view(root, s, me, send) { grid(root, 4, s.d.map((c, i) => s.done[i] || s.open.includes(i) ? c : '?'), send); }
};
function race(name, goal, jumps) {
  return {
    name, min: 1, max: 8,
    init: n => ({ pos: rep(n, () => 1), turn: 0, die: 0, last: 'Lempar dadu!', win: null }),
    move(s, p) {
      const d = 1 + int(Math.random, 6); let t = s.pos[p] + d;
      if (t > goal) t = goal - (t - goal);
      const j = jumps[t]; s.die = d; s.last = `Dadu ${d}, ke kotak ${t}` + (j ? (j > t ? `, naik tangga ke ${j}` : `, digigit ular turun ke ${j}`) : '');
      s.pos[p] = j || t;
      if (s.pos[p] === goal) s.win = p; else if (d !== 6) s.turn = (p + 1) % s.pos.length;
    },
    view(root, s, me, send, names) {
      el('div', root, s.die ? '@d' + s.die + ':yellow' : '@dice:yellow', 'big'); el('div', root, s.last, 'mid');
      const g = el('div', root, undefined, 'track');
      for (let row = 0, rows = goal / 10; row < rows; row++) {
        const base = (rows - 1 - row) * 10, order = rep(10, i => base + i + 1);
        if ((rows - 1 - row) % 2) order.reverse();
        order.forEach(n => {
          const c = el('div', g, undefined, 'cell' + (jumps[n] ? (jumps[n] > n ? ' up' : ' dn') : '') + (n === goal ? ' goal' : ''));
          el('small', c, n);
          if (jumps[n]) { put(el('span', c), jumps[n] > n ? '@ladder:green' : '@snake:red'); el('small', c, jumps[n]); }
          s.pos.forEach((v, i) => { if (v === n) el('b', c, i + 1, 'pawn p' + i); });
        });
      }
      names.forEach((n, i) => { const r = el('div', root); el('b', r, i + 1, 'pawn p' + i); el('span', r, ` ${n}: kotak ${s.pos[i]}/${goal}`); });
      btn(root, 'dice', 'Lempar', 'p full').onclick = () => send(1);
    }
  };
}
VS.ular = race('Ular Tangga', 100, { 4: 25, 13: 46, 33: 49, 42: 63, 50: 69, 62: 81, 74: 92, 27: 5, 40: 3, 54: 31, 66: 45, 76: 58, 89: 53, 99: 41 });
VS.sprint = race('Balap Dadu', 50, {});
VS.pig = {
  name: 'Dadu Babi (target 50)', min: 1, max: 8,
  init: n => ({ sc: rep(n, () => 0), pot: 0, turn: 0, last: 'Angka 1 = hangus!', win: null }),
  move(s, p, a) {
    const next = () => { s.pot = 0; s.turn = (p + 1) % s.sc.length; };
    if (a === 'hold') { s.sc[p] += s.pot; if (s.sc[p] >= 50) s.win = p; else next(); return; }
    if (a !== 'roll') return;
    const d = 1 + int(Math.random, 6); s.die = d; s.last = 'Dadu: ' + d;
    if (d === 1) next(); else s.pot += d;
  },
  view(root, s, me, send, names) {
    el('div', root, s.die ? '@d' + s.die + ':yellow' : '@dice:yellow', 'big'); el('div', root, `${s.last} | Pot: ${s.pot}`, 'mid');
    s.sc.forEach((v, i) => el('div', root, `${names[i]}: ${v}`));
    const r = el('div', root, undefined, 'row');
    btn(r, 'dice', 'Lempar', 'p').onclick = () => send('roll');
    btn(r, 'pig', 'Simpan').onclick = () => send('hold');
  }
};
VS.nim = {
  name: 'Nim (jangan ambil terakhir)', min: 2, max: 8,
  init: () => ({ left: 21, turn: 0, n: 0, win: null }),
  move(s, p, k) { if (![1, 2, 3].includes(k) || k > s.left) return; s.left -= k; if (!s.left) s.lose = p; else s.turn = (p + 1) % s.n; if (!s.left) s.win = s.n === 2 ? 1 - p : -2; },
  view(root, s, me, send, names) {
    const pile = el('div', root, s.left ? undefined : `${names[s.lose]} ambil yang terakhir!`, 'big'); for (let k = 0; k < s.left; k++) put(el('span', pile), '@stick:orange');
    const r = el('div', root, undefined, 'row');
    [1, 2, 3].forEach(k => el('button', r, 'Ambil ' + k).onclick = () => send(k));
  }
};
// duel serentak: semua pilih, lalu dibuka
function duel(name, opts, beats) {
  return {
    name, min: 2, max: 2, simultaneous: true,
    hide: (s, me) => ({ ...s, pick: s.pick.map((v, i) => v && (i === me ? v : true)) }),
    init: () => ({ pick: [null, null], sc: [0, 0], last: 'Pertama 3 poin menang', win: null }),
    move(s, p, a) {
      if (!opts.includes(a) || s.pick[p]) return;
      s.pick[p] = a; if (!s.pick[0] || !s.pick[1]) return;
      const [x, y] = s.pick; const w = x === y ? -1 : beats[x] === y ? 0 : 1;
      if (w >= 0) s.sc[w]++;
      s.last = `${LABEL[x]} vs ${LABEL[y]}`; s.pick = [null, null];
      if (w >= 0 && s.sc[w] === 3) s.win = w;
    },
    view(root, s, me, send, names) {
      el('div', root, s.last, 'big');
      el('div', root, `${names[0]} ${s.sc[0]} - ${s.sc[1]} ${names[1]}`, 'mid');
      const r = el('div', root, undefined, 'row');
      opts.forEach(o => { const b = btn(r, o, LABEL[o], 'hand'); b.disabled = !!s.pick[me]; b.onclick = () => send(o); });
    }
  };
}
const LABEL = { rock: 'Batu', scissors: 'Gunting', paper: 'Kertas', elephant: 'Gajah', person: 'Orang', ant: 'Semut' };
VS.suit = duel('Batu Gunting Kertas', ['rock', 'scissors', 'paper'], { rock: 'scissors', scissors: 'paper', paper: 'rock' });
VS.suitjawa = duel('Suit Gajah Orang Semut', ['elephant', 'person', 'ant'], { elephant: 'person', person: 'ant', ant: 'elephant' });

/* ---------- SC: run(root, c) ; c.r = acak seragam, c.done(skor) ---------- */
const add = (id, name, unit, fn, low) => SC[id] = { name, unit, run: fn, low };

function quiz(id, name, make, secs = 30) {
  add(id, name, 'poin', (root, c) => {
    let score = 0;
    const t = el('div', root, '', 'mid'), q = el('div', root, '', 'big'), box = el('div', root, undefined, 'games');
    const next = () => {
      const [text, ans, wrong, color] = make(c.r);
      put(q, text); q.style.color = color || ''; box.innerHTML = '';
      shuffle([ans, ...wrong], c.r).forEach(o => el('button', box, o).onclick = () => { score += o === ans ? 1 : -1; next(); });
    };
    c.timer(secs, left => t.textContent = `Sisa ${left} dtk | Skor ${score}`, () => c.done(score));
    next();
  });
}
const near = (r, a) => { const s = new Set(); while (s.size < 3) { const v = a + int(r, 13) - 6; if (v !== a) s.add(String(v)); } return [...s]; };
const pickQ = (list) => r => { const i = int(r, list.length); const others = shuffle(list.filter((_, j) => j !== i), r).slice(0, 3); return [list[i][0], list[i][1], others.map(x => x[1])]; };
quiz('tambah', 'Hitung Cepat +/-', r => { const a = int(r, 50) + 1, b = int(r, 50) + 1, m = r() < .5, v = m ? a - b : a + b; return [`${a} ${m ? '−' : '+'} ${b}`, String(v), near(r, v)]; });
quiz('kali', 'Perkalian Kilat', r => { const a = int(r, 11) + 2, b = int(r, 11) + 2; return [`${a} × ${b}`, String(a * b), near(r, a * b)]; });
quiz('deret', 'Tebak Deret', r => { const a = int(r, 20), d = int(r, 9) + 2; return [`${a}, ${a + d}, ${a + 2 * d}, ${a + 3 * d}, ?`, String(a + 4 * d), near(r, a + 4 * d)]; });
quiz('warna', 'Tebak Warna Huruf', r => { const C = [['MERAH', '#ff5252'], ['BIRU', '#4d8dff'], ['HIJAU', '#3ddc84'], ['KUNING', '#ffe14d']]; const w = int(r, 4), k = int(r, 4); return [C[w][0], C[k][0], C.filter((_, i) => i !== k).map(x => x[0]), C[k][1]]; });
quiz('ibukota', 'Kuis Ibu Kota', pickQ([['Jepang', 'Tokyo'], ['Prancis', 'Paris'], ['Thailand', 'Bangkok'], ['Mesir', 'Kairo'], ['Korea Selatan', 'Seoul'], ['Italia', 'Roma'], ['Inggris', 'London'], ['Rusia', 'Moskow'], ['Filipina', 'Manila'], ['Australia', 'Canberra'], ['Kanada', 'Ottawa'], ['Brasil', 'Brasília'], ['Turki', 'Ankara'], ['Vietnam', 'Hanoi'], ['Spanyol', 'Madrid']]));
quiz('provinsi', 'Ibu Kota Provinsi', pickQ([['Jawa Barat', 'Bandung'], ['Jawa Tengah', 'Semarang'], ['Jawa Timur', 'Surabaya'], ['Sumatera Utara', 'Medan'], ['Sumatera Barat', 'Padang'], ['Sumatera Selatan', 'Palembang'], ['Bali', 'Denpasar'], ['Sulawesi Selatan', 'Makassar'], ['Kalimantan Barat', 'Pontianak'], ['Riau', 'Pekanbaru'], ['Lampung', 'Bandar Lampung'], ['Aceh', 'Banda Aceh'], ['Maluku', 'Ambon'], ['Banten', 'Serang'], ['Sulawesi Utara', 'Manado']]));
quiz('inggris', 'Tebak Arti Inggris', pickQ([['library', 'perpustakaan'], ['kitchen', 'dapur'], ['borrow', 'meminjam'], ['cheap', 'murah'], ['heavy', 'berat'], ['rain', 'hujan'], ['window', 'jendela'], ['hungry', 'lapar'], ['bridge', 'jembatan'], ['forget', 'lupa'], ['ladder', 'tangga'], ['quiet', 'sunyi'], ['wallet', 'dompet'], ['lazy', 'malas']]));
quiz('tebakikon', 'Tebak Gambar', pickQ([['@lion', 'Singa'], ['@elephant', 'Gajah'], ['@giraffe', 'Rusa'], ['@croc', 'Buaya'], ['@shark', 'Hiu'], ['@pineapple', 'Nanas'], ['@corn', 'Jagung'], ['@heli', 'Helikopter'], ['@anchor', 'Jangkar'], ['@volcano', 'Gunung api'], ['@magnet', 'Magnet']]));
quiz('banding', 'Mana Hasilnya?', r => { const a = int(r, 90) + 10, b = int(r, 90) + 10; return [`${a} ? ${b}`, a > b ? '>' : a < b ? '<' : '=', ['>', '<', '='].filter(x => x !== (a > b ? '>' : a < b ? '<' : '='))]; }, 20);
quiz('ganjil', 'Ganjil atau Genap', r => { const n = int(r, 9999); return [String(n), n % 2 ? 'Ganjil' : 'Genap', [n % 2 ? 'Genap' : 'Ganjil']]; }, 20);

add('tap', 'Tap Secepatnya', 'tap', (root, c) => {
  let n = 0, over = false; const t = el('div', root, 'Tap tombolnya!', 'big'), b = btn(root, 'tap', 'TAP', 'p full'); b.style.height = '180px';
  let started = false;
  b.onpointerdown = () => { if (over) return; n++; if (!started) { started = true; c.timer(10, l => t.textContent = `${l} dtk | ${n}`, () => { over = true; b.disabled = true; c.done(n); }); } };
});
add('reaksi', 'Uji Refleks', 'ms', (root, c) => {
  const times = []; let state, t0, id;
  const b = el('button', root, '', 'full'); b.style.height = '220px';
  const wait = () => { state = 'wait'; b.style.background = '#8b1e2d'; b.textContent = `Tunggu hijau... (${times.length + 1}/3)`; id = c.after(() => { state = 'go'; t0 = performance.now(); b.style.background = '#178a46'; b.textContent = 'TAP!'; }, 1200 + int(c.r, 2500)); };
  b.onpointerdown = () => {
    if (state === 'wait') { clearTimeout(id); b.textContent = 'Kecepetan! Tap lagi'; state = 'early'; }
    else if (state === 'early') wait();
    else if (state === 'go') { times.push(performance.now() - t0); if (times.length === 3) { state = 'end'; const avg = Math.round(times.reduce((a, x) => a + x) / 3); b.textContent = avg + ' ms'; c.done(avg); } else wait(); }
  };
  wait();
}, true);
add('urut', 'Urutkan 1-25', 'detik', (root, c) => {
  let next = 1; const t0 = performance.now(), info = el('div', root, 'Tap dari 1 sampai 25', 'mid');
  const nums = shuffle(rep(25, i => i + 1), c.r);
  grid(root, 5, nums, (i, b) => { if (nums[i] !== next) return; b.disabled = true; info.textContent = 'Berikutnya: ' + (++next); if (next === 26) c.done(+((performance.now() - t0) / 1000).toFixed(1)); });
}, true);
add('beda', 'Cari Warna Beda', 'level', (root, c) => {
  let lv = 0; const t = el('div', root, '', 'mid'), box = el('div', root);
  const next = () => {
    box.innerHTML = ''; const n = Math.min(3 + Math.floor(lv / 3), 7), h = int(c.r, 360), odd = int(c.r, n * n);
    grid(box, n, rep(n * n), i => { if (i === odd) { lv++; next(); } }).forEach((b, i) => b.style.background = `hsl(${h} 65% ${i === odd ? 50 + Math.max(4, 22 - lv) : 50}%)`);
  };
  c.timer(30, l => t.textContent = `Sisa ${l} dtk | Level ${lv}`, () => c.done(lv)); next();
});
add('ikonbeda', 'Cari Ikon Beda', 'level', (root, c) => {
  let lv = 0; const P = [['@face', '@face2'], ['@cat', '@dog'], ['@sun', '@fire'], ['@clock', '@stopwatch'], ['@tree', '@leaf'], ['@gem', '@crown']];
  const t = el('div', root, '', 'mid'), box = el('div', root);
  const next = () => { box.innerHTML = ''; const [a, b] = P[int(c.r, P.length)], odd = int(c.r, 36); grid(box, 6, rep(36, i => i === odd ? b : a), i => { if (i === odd) { lv++; next(); } }); };
  c.timer(30, l => t.textContent = `Sisa ${l} dtk | Level ${lv}`, () => c.done(lv)); next();
});
add('simon', 'Ingat Urutan', 'level', (root, c) => {
  const seq = []; let pos = 0, busy = true;
  const info = el('div', root, '', 'mid');
  const bs = grid(root, 2, ['', '', '', ''], i => { if (busy) return; flash(i); if (i !== seq[pos]) { busy = true; return c.done(seq.length - 1); } if (++pos === seq.length) { busy = true; c.after(round, 700); } });
  const flash = i => { bs[i].classList.add('lit'); c.after(() => bs[i].classList.remove('lit'), 250); };
  bs.forEach((b, i) => b.classList.add('sim', 's' + i));
  const round = () => { seq.push(int(c.r, 4)); pos = 0; info.textContent = 'Perhatikan... level ' + seq.length; seq.forEach((v, k) => c.after(() => flash(v), k * 500 + 300)); c.after(() => { busy = false; info.textContent = 'Giliran lu!'; }, seq.length * 500 + 300); };
  round();
});
add('angka', 'Ingat Angka', 'digit', (root, c) => {
  let len = 3; const q = el('div', root, '', 'big'), inp = el('input', root), ok = el('button', root, 'Jawab', 'p full'); inp.inputMode = 'numeric';
  const next = () => { const s = rep(len, () => int(c.r, 10)).join(''); q.textContent = s; inp.value = ''; inp.disabled = ok.disabled = true; c.after(() => { q.textContent = '?'; inp.disabled = ok.disabled = false; inp.focus(); }, 900 + len * 350); ok.onclick = () => { if (inp.value === s) { len++; next(); } else { ok.disabled = true; q.textContent = s; c.done(len - 1); } }; };
  next();
});
function holes(id, name, bomb) {
  add(id, name, 'poin', (root, c) => {
    let score = 0, at = -1, bad = false; const t = el('div', root, '', 'mid');
    const bs = grid(root, 3, rep(9), i => { if (i !== at) return; score += bad ? -3 : 1; put(bs[i], bad ? '@boom:red' : '@spark:yellow'); at = -1; });
    const pop = () => { bs.forEach(b => b.textContent = ''); at = int(c.r, 9); bad = bomb && c.r() < .3; put(bs[at], bad ? '@bomb:white' : (bomb ? '@apple:green' : '@mole:orange')); };
    c.every(pop, 700); c.timer(25, l => t.textContent = `Sisa ${l} dtk | Skor ${score}`, () => c.done(score));
  });
}
holes('tikus', 'Pukul Tikus', false);
holes('bom', 'Buah vs Bom', true);
function scramble(id, name, words) {
  add(id, name, 'kata', (root, c) => {
    let n = 0, word; const t = el('div', root, '', 'mid'), q = el('div', root, '', 'big'), inp = el('input', root), skip = el('button', root, 'Lewati', 'full');
    const list = shuffle([...words], c.r); let k = 0;
    const next = () => { word = list[k++ % list.length]; let s; do s = shuffle([...word], c.r).join(''); while (s === word); q.textContent = s.toUpperCase(); inp.value = ''; };
    inp.oninput = () => { if (inp.value.trim().toLowerCase() === word) { n++; next(); } }; skip.onclick = next;
    c.timer(45, l => t.textContent = `Sisa ${l} dtk | Benar ${n}`, () => { inp.disabled = skip.disabled = true; c.done(n); }); next();
  });
}
scramble('acak', 'Susun Kata', ['rumah', 'sekolah', 'kucing', 'gunung', 'pantai', 'sepeda', 'jendela', 'bintang', 'pisang', 'kereta', 'pelangi', 'sepatu', 'lampu', 'kamera', 'payung', 'semangka']);
scramble('scramble', 'Word Scramble (Inggris)', ['house', 'school', 'river', 'planet', 'orange', 'window', 'guitar', 'rocket', 'summer', 'friend', 'bottle', 'castle', 'garden', 'monkey']);
add('ketik', 'Balap Ngetik', 'detik', (root, c) => {
  const S = ['kucing hitam itu tidur di atas meja makan', 'besok pagi kita main bola di lapangan desa', 'jangan lupa minum air putih yang cukup hari ini', 'hujan turun deras sejak sore sampai tengah malam'];
  const s = S[int(c.r, S.length)]; el('h2', root, s); const inp = el('input', root); inp.autocapitalize = 'off'; let t0;
  inp.oninput = () => { t0 = t0 || performance.now(); if (inp.value.trim().toLowerCase() === s) { inp.disabled = true; c.done(+((performance.now() - t0) / 1000).toFixed(1)); } };
}, true);
add('tebak', 'Tebak Angka 1-100', 'tebakan', (root, c) => {
  const n = 1 + int(c.r, 100); let k = 0; const q = el('div', root, '?', 'big'), inp = el('input', root), b = el('button', root, 'Tebak', 'p full'); inp.type = 'number';
  b.onclick = () => { const v = +inp.value; if (!v) return; k++; inp.value = ''; if (v === n) { q.textContent = `Bener! ${n}`; b.disabled = true; c.done(k); } else q.textContent = `${v} terlalu ${v < n ? 'kecil' : 'besar'}`; };
}, true);
add('hilo', 'Tinggi atau Rendah', 'streak', (root, c) => {
  let cur = 1 + int(c.r, 13), n = 0; const q = el('div', root, cur, 'big'), r = el('div', root, undefined, 'row');
  const go = up => { let v; do v = 1 + int(c.r, 13); while (v === cur); if ((v > cur) === up) { n++; cur = v; q.textContent = `${v} (streak ${n})`; } else { q.textContent = `${v} — salah!`; r.remove(); c.done(n); } };
  btn(r, 'up', 'Tinggi').onclick = () => go(true); btn(r, 'down', 'Rendah').onclick = () => go(false);
});
add('lampu', 'Matikan Lampu', 'langkah', (root, c) => {
  const b = rep(25, () => 0); let n = 0;
  const hit = i => [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => { const x = i % 5 + dx, y = Math.floor(i / 5) + dy; if (x >= 0 && x < 5 && y >= 0 && y < 5) b[y * 5 + x] ^= 1; });
  do for (let k = 0; k < 8; k++) hit(int(c.r, 25)); while (!b.some(Boolean));
  const info = el('div', root, 'Matikan semua lampu', 'mid'); let over = false;
  const bs = grid(root, 5, rep(25), i => { if (over) return; hit(i); n++; paint(); info.textContent = 'Langkah: ' + n; if (!b.some(Boolean)) { over = true; c.done(n); } });
  const paint = () => bs.forEach((x, i) => x.style.background = b[i] ? '#ffd84d' : ''); paint();
}, true);
add('geser', 'Puzzle Geser 3x3', 'langkah', (root, c) => {
  const a = [1, 2, 3, 4, 5, 6, 7, 8, 0]; let e = 8, n = 0, over = false;
  const adj = i => Math.abs(i % 3 - e % 3) + Math.abs(Math.floor(i / 3) - Math.floor(e / 3)) === 1;
  const swap = i => { [a[i], a[e]] = [a[e], a[i]]; e = i; };
  do for (let k = 0; k < 60; k++) swap(shuffle(rep(9, i => i).filter(adj), c.r)[0]); while (a.every((v, i) => v === (i + 1) % 9));
  const info = el('div', root, 'Urutkan 1-8', 'mid');
  const bs = grid(root, 3, rep(9), i => { if (over || !adj(i)) return; swap(i); n++; paint(); info.textContent = 'Langkah: ' + n; if (a.every((v, j) => v === (j + 1) % 9)) { over = true; c.done(n); } });
  const paint = () => bs.forEach((b, i) => b.textContent = a[i] || ''); paint();
}, true);
add('ranjau', 'Cari Ranjau', 'kotak', (root, c) => {
  const N = 8, mines = new Set(); while (mines.size < 10) mines.add(int(c.r, N * N));
  const around = i => rep(9, k => [i % N + k % 3 - 1, Math.floor(i / N) + Math.floor(k / 3) - 1]).filter(([x, y]) => x >= 0 && x < N && y >= 0 && y < N).map(([x, y]) => y * N + x);
  let open = 0, over = false; el('div', root, 'Buka semua kotak aman', 'mid');
  const bs = grid(root, N, rep(N * N), i => dig(i));
  const dig = i => {
    if (over || bs[i].disabled) return;
    if (mines.has(i)) { over = true; mines.forEach(m => put(bs[m], '@bomb:red')); return c.done(open); }
    const n = around(i).filter(j => mines.has(j)).length; bs[i].disabled = true; bs[i].textContent = n || '·'; open++;
    if (!n) around(i).forEach(dig);
    if (open === N * N - 10 && !over) { over = true; c.done(open); }
  };
});
add('2048', '2048', 'poin', (root, c) => {
  let a = rep(16, () => 0), score = 0, over = false;
  const spawn = () => { const f = a.map((v, i) => v ? -1 : i).filter(i => i >= 0); if (f.length) a[f[int(c.r, f.length)]] = c.r() < .9 ? 2 : 4; };
  const info = el('div', root, '', 'mid'), cells = grid(root, 4, rep(16), () => {});
  const paint = () => { cells.forEach((b, i) => { b.textContent = a[i] || ''; b.style.background = a[i] ? `hsl(${Math.max(0, 55 - Math.log2(a[i]) * 6)} 90% 42%)` : ''; }); info.textContent = 'Skor ' + score; };
  const lines = d => rep(4, i => rep(4, j => [i * 4 + j, i * 4 + 3 - j, j * 4 + i, (3 - j) * 4 + i][d]));
  const slide = (d, dry) => { let moved = false; for (const L of lines(d)) { const v = L.map(i => a[i]).filter(Boolean), o = []; let gain = 0; for (let k = 0; k < v.length; k++) { if (v[k] === v[k + 1]) { o.push(v[k] * 2); gain += v[k] * 2; k++; } else o.push(v[k]); } L.forEach((i, k) => { const n = o[k] || 0; if (a[i] !== n) { moved = true; if (!dry) a[i] = n; } }); if (!dry) score += gain; } return moved; };
  const move = d => { if (over || !slide(d)) return; spawn(); paint(); if (![0, 1, 2, 3].some(x => slide(x, true))) { over = true; c.done(score); } };
  c.dpad(root, move);
  el('button', root, 'Selesai', 'full').onclick = () => { if (!over) { over = true; c.done(score); } };
  spawn(); spawn(); paint();
});
const canvas = (root, w, h) => { const cv = el('canvas', root); cv.width = w; cv.height = h; return [cv, cv.getContext('2d')]; };
add('snake', 'Snake', 'apel', (root, c) => {
  const [, g] = canvas(root, 300, 300); let s = [[7, 7]], d = 1, nd = 1, n = 0, food;
  const put = () => { do food = [int(c.r, 15), int(c.r, 15)]; while (s.some(p => p[0] === food[0] && p[1] === food[1])); };
  put(); c.dpad(root, x => { if ((x ^ d) !== 1) nd = x; });
  const id = c.every(() => {
    d = nd; const [x, y] = s[0], h = [x + [-1, 1, 0, 0][d], y + [0, 0, -1, 1][d]];
    if (h[0] < 0 || h[1] < 0 || h[0] > 14 || h[1] > 14 || s.some(p => p[0] === h[0] && p[1] === h[1])) { clearInterval(id); return c.done(n); }
    s.unshift(h); if (h[0] === food[0] && h[1] === food[1]) { n++; put(); } else s.pop();
    g.clearRect(0, 0, 300, 300); sprite(g, 'apple', '#ff3b30', food[0] * 20, food[1] * 20, 19); g.fillStyle = '#ffc400'; s.forEach(p => g.fillRect(p[0] * 20, p[1] * 20, 18, 18));
  }, 170);
});
add('flappy', 'Flappy Kotak', 'pipa', (root, c) => {
  const [cv, g] = canvas(root, 300, 360); let y = 180, v = 0, n = 0, go = false, pipes = [], f = 0;
  el('div', root, 'Tap layar game buat terbang', 'mid');
  cv.onpointerdown = () => { go = true; v = -5; };
  const id = c.every(() => {
    if (go) { v += .3; y += v; if (f++ % 100 === 0) pipes.push({ x: 300, h: 40 + int(c.r, 180), ok: false }); }
    let dead = y < 0 || y > 344;
    for (const p of pipes) { p.x -= go ? 2 : 0; if (p.x < 66 && p.x + 45 > 50 && (y < p.h || y + 16 > p.h + 120)) dead = true; if (!p.ok && p.x + 45 < 50) { p.ok = true; n++; } }
    pipes = pipes.filter(p => p.x > -50);
    g.clearRect(0, 0, 300, 360); g.fillStyle = '#d7261c'; pipes.forEach(p => { g.fillRect(p.x, 0, 45, p.h); g.fillRect(p.x, p.h + 120, 45, 360); });
    g.fillStyle = '#ffe14d'; g.fillRect(50, y, 16, 16); g.fillStyle = '#fff'; g.font = '24px sans-serif'; g.fillText(n, 10, 28);
    if (dead) { clearInterval(id); c.done(n); }
  }, 16);
});
function paddle(id, name, setup) {
  add(id, name, 'poin', (root, c) => {
    const [cv, g] = canvas(root, 300, 360); let px = 150;
    const mv = e => { const r = cv.getBoundingClientRect(); px = (e.clientX - r.left) * 300 / r.width; };
    cv.onpointermove = cv.onpointerdown = mv; el('div', root, 'Geser jari di layar game', 'mid');
    const step = setup(c, g); const t = c.every(() => { g.clearRect(0, 0, 300, 360); const res = step(px); g.fillStyle = '#ffc400'; g.fillRect(px - 35, 340, 70, 10); if (res !== undefined) { clearInterval(t); c.done(res); } }, 16);
  });
}
paddle('tangkap', 'Tangkap Buah', (c, g) => {
  let items = [], n = 0, miss = 0, f = 0;
  return px => {
    if (f++ % 40 === 0) items.push({ x: 20 + int(c.r, 260), y: 0 });
    g.font = 'bold 20px sans-serif'; g.textAlign = 'left';
    items = items.filter(i => { i.y += 2.5 + n / 15; sprite(g, 'apple', '#ff3b30', i.x - 12, i.y - 20, 24); if (i.y > 335) { if (Math.abs(i.x - px) < 45) n++; else miss++; return false; } return true; });
    g.fillStyle = '#fff'; g.fillText(`Skor ${n}   Nyawa ${3 - miss}`, 8, 26);
    if (miss >= 3) return n;
  };
});
paddle('bata', 'Pecah Bata', (c, g) => {
  let x = 150, y = 300, dx = 2.2, dy = -3, n = 0, b = rep(30, i => ({ x: (i % 6) * 50, y: 30 + Math.floor(i / 6) * 18 }));
  return px => {
    x += dx; y += dy; if (x < 6 || x > 294) dx = -dx; if (y < 6) dy = -dy;
    if (dy > 0 && y > 334 && y < 344 && Math.abs(x - px) < 40) { dy = -dy; dx = (x - px) / 10; }
    const k = b.findIndex(q => x > q.x && x < q.x + 50 && y > q.y && y < q.y + 18); if (k >= 0) { b.splice(k, 1); dy = -dy; n++; }
    g.fillStyle = '#ff5a1f'; b.forEach(q => g.fillRect(q.x + 2, q.y + 2, 46, 14)); g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill();
    if (y > 360 || !b.length) return n;
  };
});
paddle('meteor', 'Hindari Meteor', (c, g) => {
  let items = [], f = 0;
  return px => {
    if (f++ % Math.max(8, 30 - Math.floor(f / 200)) === 0) items.push({ x: int(c.r, 300), y: -10, s: 3 + c.r() * 2 });
    g.font = '22px sans-serif'; g.fillStyle = '#fff'; let hit = false;
    items = items.filter(i => { i.y += i.s; sprite(g, 'meteor', '#ff7a00', i.x - 12, i.y - 20, 26); if (i.y > 340 && i.y < 362 && Math.abs(i.x - px) < 40) hit = true; return i.y < 380; });
    g.fillText(Math.floor(f / 60) + ' dtk', 8, 26);
    if (hit) return Math.floor(f / 60);
  };
});
