/* ---------- GAMBAR & TEBAK ---------- */
const WORDS = ['kucing', 'rumah', 'pohon', 'mobil', 'sepeda', 'ikan', 'matahari', 'bulan', 'bintang', 'gunung', 'payung', 'kacamata', 'jam', 'sepatu', 'topi', 'pisang', 'apel', 'semangka', 'gajah', 'jerapah', 'ular', 'kupu-kupu', 'laba-laba', 'pesawat', 'kapal', 'kereta', 'roket', 'gitar', 'bola', 'kunci', 'gembok', 'lampu', 'kursi', 'meja', 'tangga', 'jembatan', 'pelangi', 'hujan', 'api', 'es krim', 'donat', 'pizza', 'bakso', 'sate', 'robot', 'hantu', 'mahkota', 'pedang', 'layang-layang', 'becak'];
const PEN = ['#111111', '#e5231b', '#ff8a00', '#ffc400', '#17984a', '#1666d9', '#ffffff'], PENW = [5, 12, 28];
const newWord = old => { let w; do w = WORDS[int(Math.random, WORDS.length)]; while (w === old); return w; };
const nextTurn = s => {
  s.chat.push(`Jawabannya: ${s.word}`);
  s.tid++;
  if (s.tid >= s.sc.length * 2) { s.win = best(s.sc); return; }
  s.drawer = s.tid % s.sc.length; s.word = newWord(s.word); s.got = []; s.strokes = []; s.swapped = false;
};
let liveSeg = null; // dipasang oleh view buat gambar garis yang baru masuk
VS.gambar = {
  name: 'Gambar & Tebak', min: 2, max: 8, simultaneous: true, persist: true, secs: 80,
  init: n => ({ sc: rep(n, () => 0), drawer: 0, tid: 0, word: newWord(), got: [], strokes: [], chat: [], swapped: false, win: null }),
  hide: (s, me) => ({ ...s, word: me === s.drawer || s.got.includes(me) ? s.word : s.word.replace(/[a-z]/g, '_') }),
  timeout: s => nextTurn(s),
  seg(s, p, g) {
    if (p !== s.drawer || s.win !== null || s.strokes.length > 2500) return null;
    if (!g || !PEN[g.c] || !PENW[g.w] || !Array.isArray(g.p) || g.p.length < 4 || g.p.length > 200 || !g.p.every(Number.isFinite)) return null;
    const clean = { c: g.c, w: g.w, p: g.p }; s.strokes.push(clean); return clean;
  },
  move(s, p, a) {
    if (!a) return;
    if (p === s.drawer) {
      if (a.clear) s.strokes = [];
      if (a.swap && !s.swapped && !s.got.length) { s.word = newWord(s.word); s.swapped = true; s.strokes = []; }
      return;
    }
    if (typeof a.guess !== 'string' || s.got.includes(p)) return;
    const t = a.guess.trim().slice(0, 30); if (!t) return;
    if (t.toLowerCase() === s.word) {
      s.sc[p] += Math.max(10 - s.got.length * 2, 4); s.sc[s.drawer] += 3; s.got.push(p); s.chat.push({ ok: p });
      if (s.got.length === s.sc.length - 1) nextTurn(s);
    } else s.chat.push({ p, t });
    s.chat = s.chat.slice(-30);
  },
  view(root, s, me, send, names) {
    const head = el('div', root, undefined, 'drawhead'), time = el('b', head, '', 'timer'), word = el('div', head, '', 'word');
    const cv = el('canvas', root, undefined, 'paper'); cv.width = cv.height = 600; const g = cv.getContext('2d');
    const tools = el('div', root, undefined, 'tools'), chat = el('div', root, undefined, 'chat'), form = el('form', root, undefined, 'guess');
    const input = el('input', form); input.placeholder = 'Ketik tebakan...'; input.maxLength = 30; el('button', form, 'Kirim', 'p');
    const sc = el('div', root, undefined, 'mid');
    let color = 0, size = 1, last = null, buf = [], tid = -1, left = 0;
    const line = k => { g.strokeStyle = PEN[k.c]; g.lineWidth = PENW[k.w]; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(k.p[0], k.p[1]); for (let i = 2; i < k.p.length; i += 2) g.lineTo(k.p[i], k.p[i + 1]); g.stroke(); };
    liveSeg = line;
    const swatch = PEN.map((c, i) => { const b = el('button', tools, i === 6 ? 'Hapus' : '', 'sw'); b.type = 'button'; if (i < 6) b.style.background = c; b.onclick = () => { color = i; mark(); }; return b; });
    const sizes = PENW.map((w, i) => { const b = el('button', tools, ['Kecil', 'Sedang', 'Besar'][i], 'sz'); b.onclick = () => { size = i; mark(); }; return b; });
    const clear = el('button', tools, 'Bersihkan'), swap = el('button', tools, 'Ganti kata');
    const mark = () => { swatch.forEach((b, i) => b.classList.toggle('on', i === color)); sizes.forEach((b, i) => b.classList.toggle('on', i === size)); }; mark();
    let cur = s;
    const mine = () => me === cur.drawer && cur.win === null;
    const pos = e => { const r = cv.getBoundingClientRect(); return [Math.round((e.clientX - r.left) * 600 / r.width), Math.round((e.clientY - r.top) * 600 / r.height)]; };
    const flush = () => { if (buf.length >= 4) { send({ seg: { c: color, w: size, p: buf } }); buf = buf.slice(-2); } };
    cv.onpointerdown = e => { if (!mine()) return; cv.setPointerCapture(e.pointerId); last = pos(e); buf = [...last]; };
    cv.onpointermove = e => { if (!last || !mine()) return; const n = pos(e); line({ c: color, w: size, p: [...last, ...n] }); buf.push(...n); last = n; if (buf.length >= 24) flush(); };
    cv.onpointerup = cv.onpointercancel = () => { if (!last) return; if (buf.length === 2) buf.push(buf[0] + 1, buf[1]); flush(); last = null; buf = []; };
    clear.onclick = () => send({ clear: 1 }); swap.onclick = () => send({ swap: 1 });
    form.onsubmit = e => { e.preventDefault(); if (input.value.trim()) send({ guess: input.value }); input.value = ''; };
    const clock = setInterval(() => { if (left > 0 && cur.win === null) left--; time.textContent = left; }, 1000);
    cleanups.push(() => { clearInterval(clock); liveSeg = null; });
    return (ns, nm) => {
      cur = ns;
      if (ns.tid !== tid) { tid = ns.tid; left = ns.win === null ? 80 : 0; time.textContent = left; last = null; buf = []; }
      g.fillStyle = '#fff'; g.fillRect(0, 0, 600, 600); ns.strokes.forEach(line); if (last) line({ c: color, w: size, p: buf.length >= 4 ? buf : [...last, ...last] });
      const draws = me === ns.drawer, got = ns.got.includes(me);
      word.textContent = ns.win !== null ? 'Selesai!' : draws ? 'Gambar: ' + ns.word : got ? 'Bener! ' + ns.word : ns.word.split('').join(' ');
      tools.classList.toggle('hide', !mine()); form.classList.toggle('hide', me < 0 || draws || got || ns.win !== null);
      swap.disabled = ns.swapped || ns.got.length > 0;
      chat.innerHTML = ''; ns.chat.forEach(m => el('div', chat, typeof m === 'string' ? m : 'ok' in m ? `${nm[m.ok]} menebak benar!` : `${nm[m.p]}: ${m.t}`, typeof m === 'object' && 'ok' in m ? 'good' : '')); chat.scrollTop = chat.scrollHeight;
      sc.textContent = nm.map((n, i) => `${i === ns.drawer && ns.win === null ? '(gambar) ' : ''}${n}: ${ns.sc[i]}`).join('  |  ');
    };
  }
};

/* ---------- TEBAK KATA (hangman bareng) ---------- */
const HANG = ['komputer', 'sekolah', 'pelabuhan', 'matahari', 'perpustakaan', 'kendaraan', 'semangka', 'jendela', 'petualangan', 'lapangan', 'kelapa', 'pahlawan', 'kerupuk', 'bendera', 'harimau', 'angkasa'];
VS.hangman = {
  name: 'Tebak Kata', min: 1, max: 8,
  init: n => ({ word: HANG[int(Math.random, HANG.length)], used: [], lives: 7, sc: rep(n, () => 0), turn: 0, win: null }),
  hide: s => ({ ...s, word: s.win !== null ? s.word : [...s.word].map(c => s.used.includes(c) ? c : '_').join('') }),
  move(s, p, c) {
    if (typeof c !== 'string' || !/^[a-z]$/.test(c) || s.used.includes(c)) return;
    s.used.push(c); const hit = [...s.word].filter(x => x === c).length;
    if (hit) s.sc[p] += hit; else { s.lives--; s.turn = (p + 1) % s.sc.length; }
    if ([...s.word].every(x => s.used.includes(x))) s.win = best(s.sc);
    else if (!s.lives) s.win = -2;
  },
  view(root, s, me, send) {
    el('div', root, `Nyawa: ${s.lives}`, 'mid');
    const shown = s.win !== null ? s.word : [...s.word].map(c => s.used.includes(c) ? c : '_').join('');
    el('div', root, shown.toUpperCase().split('').join(' '), 'big');
    const keys = 'abcdefghijklmnopqrstuvwxyz'.split('');
    grid(root, 7, keys.map(k => k.toUpperCase()), i => send(keys[i])).forEach((b, i) => b.disabled = s.used.includes(keys[i]) || s.win !== null || s.turn !== me);
  }
};

/* ---------- TEBAK SILUET (gambar buram pelan-pelan jelas) ---------- */
const PICS = [['lion', 'Singa'], ['elephant', 'Gajah'], ['shark', 'Hiu'], ['pineapple', 'Nanas'], ['corn', 'Jagung'], ['heli', 'Helikopter'], ['anchor', 'Jangkar'], ['volcano', 'Gunung api'], ['magnet', 'Magnet'], ['rocket', 'Roket'], ['ghost', 'Hantu'], ['crown', 'Mahkota'], ['cat', 'Kucing'], ['dog', 'Anjing'], ['fish', 'Ikan'], ['tree', 'Pohon'], ['apple', 'Apel'], ['snake', 'Ular']];
add('siluet', 'Tebak Gambar Buram', 'poin', (root, c) => {
  let score = 0, k = 0, blur = 0;
  const info = el('div', root, '', 'mid'), stage = el('div', root, '', 'siluet'), box = el('div', root, undefined, 'answers');
  const list = shuffle([...PICS], c.r).slice(0, 8);
  const paint = () => stage.style.filter = `blur(${blur}px)`;
  const next = () => {
    if (k === list.length) return c.done(score);
    const [icon, name] = list[k]; blur = 22; paint(); put(stage, '@' + icon); info.textContent = `Gambar ${k + 1}/8 | Skor ${score}`; box.innerHTML = '';
    shuffle([name, ...shuffle(PICS.filter(x => x[1] !== name), c.r).slice(0, 3).map(x => x[1])], c.r).forEach(o => el('button', box, o).onclick = () => { score += o === name ? 5 + Math.round(blur) : -3; k++; next(); });
  };
  c.every(() => { if (blur > 0) { blur = Math.max(0, blur - 1); paint(); } }, 300);
  next();
});
Object.assign(GICON, { gambar: 'pen', hangman: 'word', siluet: 'eye' });
