/* ---------- CATUR ---------- */
const PIECE = { P: 'pawn', N: 'knight', B: 'bishop', R: 'rook', Q: 'queen', K: 'king' };
const SIDE = ['w', 'b'];
const Chess = {
  start() {
    const back = 'RNBQKBNR', b = rep(64);
    for (let i = 0; i < 8; i++) { b[i] = 'b' + back[i]; b[8 + i] = 'bP'; b[48 + i] = 'wP'; b[56 + i] = 'w' + back[i]; }
    return { b, turn: 0, cr: { wk: 1, wq: 1, bk: 1, bq: 1 }, ep: -1, half: 0, seen: {}, last: [], check: false, win: null };
  },
  attacked(b, sq, by) {
    const r = sq >> 3, f = sq & 7, at = (y, x) => y >= 0 && y < 8 && x >= 0 && x < 8 ? b[y * 8 + x] : null;
    const pr = by === 'w' ? r + 1 : r - 1;
    if (at(pr, f - 1) === by + 'P' || at(pr, f + 1) === by + 'P') return true;
    for (const [y, x] of [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]]) if (at(r + y, f + x) === by + 'N') return true;
    for (const [y, x] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      if (at(r + y, f + x) === by + 'K') return true;
      for (let k = 1; k < 8; k++) { const p = at(r + y * k, f + x * k); if (p === null) break; if (p) { if (p[0] === by && (p[1] === 'Q' || p[1] === (y && x ? 'B' : 'R'))) return true; break; } }
    }
    return false;
  },
  pseudo(s, i) {
    const b = s.b, me = b[i][0], t = b[i][1], foe = me === 'w' ? 'b' : 'w', r = i >> 3, f = i & 7, out = [];
    const ok = (y, x) => y >= 0 && y < 8 && x >= 0 && x < 8;
    if (t === 'P') {
      const d = me === 'w' ? -1 : 1, y = r + d;
      if (ok(y, f) && !b[y * 8 + f]) { out.push(y * 8 + f); if (r === (me === 'w' ? 6 : 1) && !b[(y + d) * 8 + f]) out.push((y + d) * 8 + f); }
      for (const x of [f - 1, f + 1]) if (ok(y, x)) { const j = y * 8 + x; if ((b[j] && b[j][0] === foe) || j === s.ep) out.push(j); }
      return out;
    }
    const dirs = { N: [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]], B: [[1, 1], [1, -1], [-1, 1], [-1, -1]], R: [[1, 0], [-1, 0], [0, 1], [0, -1]] };
    dirs.Q = dirs.K = [...dirs.B, ...dirs.R];
    for (const [y, x] of dirs[t]) for (let k = 1; k < 8; k++) {
      const yy = r + y * k, xx = f + x * k; if (!ok(yy, xx)) break; const p = b[yy * 8 + xx];
      if (!p || p[0] === foe) out.push(yy * 8 + xx);
      if (p || t === 'N' || t === 'K') break;
    }
    if (t === 'K') {
      const h = me === 'w' ? 56 : 0;
      if (i === h + 4 && !this.attacked(b, i, foe)) {
        if (s.cr[me + 'k'] && b[h + 7] === me + 'R' && !b[h + 5] && !b[h + 6] && !this.attacked(b, h + 5, foe)) out.push(h + 6);
        if (s.cr[me + 'q'] && b[h] === me + 'R' && !b[h + 1] && !b[h + 2] && !b[h + 3] && !this.attacked(b, h + 3, foe)) out.push(h + 2);
      }
    }
    return out;
  },
  apply(s, from, to, promo = 'Q') {
    const b = s.b.slice(), p = b[from], me = p[0], n = { ...s, b, cr: { ...s.cr }, ep: -1 };
    n.half = (p[1] === 'P' || b[to]) ? 0 : s.half + 1;
    b[to] = p; b[from] = '';
    if (p[1] === 'P') {
      if (to === s.ep) b[to + (me === 'w' ? 8 : -8)] = '';
      if (Math.abs(to - from) === 16) n.ep = (to + from) / 2;
      if (to < 8 || to > 55) b[to] = me + promo;
    }
    if (p[1] === 'K') { n.cr[me + 'k'] = n.cr[me + 'q'] = 0; if (to - from === 2) { b[from + 1] = b[from + 3]; b[from + 3] = ''; } if (from - to === 2) { b[from - 1] = b[from - 4]; b[from - 4] = ''; } }
    for (const [sq, k] of [[63, 'wk'], [56, 'wq'], [7, 'bk'], [0, 'bq']]) if (from === sq || to === sq) n.cr[k] = 0;
    return n;
  },
  legal(s, i) {
    const me = SIDE[s.turn]; if (!s.b[i] || s.b[i][0] !== me) return [];
    return this.pseudo(s, i).filter(to => { const n = this.apply(s, i, to); return !this.attacked(n.b, n.b.indexOf(me + 'K'), SIDE[1 - s.turn]); });
  }
};
let chessSel = -1, chessPromo = 'Q';
VS.catur = {
  name: 'Catur', min: 2, max: 2,
  init: () => Chess.start(),
  move(s, p, a) {
    const [from, to, pr] = a || []; if (!Chess.legal(s, from).includes(to)) return;
    const n = Chess.apply(s, from, to, ['Q', 'R', 'B', 'N'].includes(pr) ? pr : 'Q');
    Object.assign(s, n, { turn: 1 - p, last: [from, to] });
    const key = s.b.join() + s.turn + Object.values(s.cr).join('') + s.ep; s.seen[key] = (s.seen[key] || 0) + 1;
    s.check = Chess.attacked(s.b, s.b.indexOf(SIDE[s.turn] + 'K'), SIDE[p]);
    const any = s.b.some((_, i) => Chess.legal(s, i).length), left = s.b.filter(x => x && x[1] !== 'K');
    if (!any) s.win = s.check ? p : -1;
    else if (s.half >= 100 || s.seen[key] >= 3 || !left.length || (left.length === 1 && 'BN'.includes(left[0][1]))) s.win = -1;
  },
  view(root, s, me, send) {
    const info = el('div', root, s.check ? 'SKAK!' : me === 1 ? 'Lu pegang hitam' : me === 0 ? 'Lu pegang putih' : '', 'mid');
    const mine = me === s.turn && s.win === null;
    const r = el('div', root, undefined, 'row promo'); el('small', r, 'Promosi jadi:');
    ['Q', 'R', 'B', 'N'].forEach(k => btn(r, PIECE[k], '', k === chessPromo ? 'p' : '').onclick = e => { chessPromo = k; [...r.querySelectorAll('button')].forEach(x => x.className = ''); e.currentTarget.className = 'p'; });
    const g = el('div', root, undefined, 'board chess'); g.style.gridTemplateColumns = 'repeat(8,1fr)';
    const paint = () => {
      g.innerHTML = ''; const moves = mine && chessSel >= 0 ? Chess.legal(s, chessSel) : [];
      for (let k = 0; k < 64; k++) {
        const i = me === 1 ? 63 - k : k, p = s.b[i];
        const c = el('button', g, p ? '@' + PIECE[p[1]] + ':' + (p[0] === 'w' ? 'white' : 'black') : '', 'sq ' + (((i >> 3) + i) % 2 ? 'dark' : 'light'));
        c.dataset.i = i;
        if (s.last.includes(i)) c.classList.add('last');
        if (i === chessSel && mine) c.classList.add('sel');
        if (moves.includes(i)) c.classList.add('hint');
        c.onclick = () => { if (!mine) return; if (moves.includes(i)) { const f = chessSel; chessSel = -1; send([f, i, chessPromo]); } else { chessSel = p && p[0] === SIDE[me] ? i : -1; paint(); } };
      }
    };
    paint();
  }
};

/* ---------- KARTU WARNA (aturan gaya UNO) ---------- */
const COL = ['red', 'yellow', 'green', 'blue'], COLNAME = { red: 'Merah', yellow: 'Kuning', green: 'Hijau', blue: 'Biru' };
const deck = () => {
  const d = [];
  for (const c of COL) { d.push([c, '0']); for (const v of ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'skip', 'rev', '+2']) d.push([c, v], [c, v]); }
  for (let i = 0; i < 4; i++) d.push(['wild', 'wild'], ['wild', '+4']);
  return shuffle(d);
};
const fits = (s, c) => c[0] === 'wild' || c[0] === s.color || c[1] === s.top[1];
const draw = (s, p, n) => {
  while (n--) {
    if (!s.deck.length) { s.deck = shuffle(s.pile); s.pile = []; }
    if (s.deck.length) s.hands[p].push(s.deck.pop());
  }
};
const face = (parent, c, cls = '') => {
  const b = el('button', parent, undefined, `ucard u-${c[0]} ${cls}`);
  put(el('span', b), c[1] === 'skip' || c[1] === 'rev' || c[1] === 'wild' ? '@' + c[1] : c[1]);
  return b;
};
let pending = -1;
VS.kartu = {
  name: 'Kartu Warna (gaya UNO)', min: 2, max: 8,
  init(n) {
    const d = deck(), hands = rep(n, () => d.splice(0, 7));
    const i = d.findIndex(c => c[0] !== 'wild' && c[1].length === 1), top = d.splice(i, 1)[0];
    return { deck: d, pile: [], hands, top, color: top[0], turn: 0, dir: 1, drew: false, last: 'Cocokkan warna atau angka', win: null };
  },
  hide: (s, me) => ({ ...s, deck: s.deck.map(() => 0), pile: [], hands: s.hands.map((h, i) => i === me ? h : h.map(() => 0)) }),
  move(s, p, a) {
    const n = s.hands.length, step = k => ((p + s.dir * k) % n + n) % n;
    if (a === 'draw') { if (s.drew) return; draw(s, p, 1); s.drew = true; s.last = 'Ambil 1 kartu'; return; }
    if (a === 'pass') { if (!s.drew) return; s.drew = false; s.turn = step(1); return; }
    const [i, color] = a || [], c = s.hands[p][i];
    if (!c || !fits(s, c) || (c[0] === 'wild' && !COL.includes(color))) return;
    if (s.drew && i !== s.hands[p].length - 1) return;
    s.hands[p].splice(i, 1); s.pile.push(s.top); s.top = c; s.color = c[0] === 'wild' ? color : c[0]; s.drew = false;
    s.last = c[0] === 'wild' ? 'Warna jadi ' + COLNAME[color] : 'Kartu dimainkan';
    let k = 1;
    if (c[1] === 'rev') { s.dir *= -1; if (n === 2) k = 2; }
    if (c[1] === 'skip') k = 2;
    if (c[1] === '+2' || c[1] === '+4') { draw(s, step(1), +c[1][1]); k = 2; }
    if (!s.hands[p].length) s.win = p; else s.turn = step(k);
  },
  view(root, s, me, send, names) {
    el('div', root, s.last, 'mid');
    const t = el('div', root, undefined, 'table'); face(t, s.top, 'big-card').disabled = true;
    el('div', t, 'Warna: ' + COLNAME[s.color], 'tag t-bg-' + s.color);
    el('div', root, s.hands.map((h, i) => `${names[i]}: ${h.length} kartu${h.length === 1 ? ' (tinggal satu!)' : ''}`).join('  |  '), 'mid');
    if (me < 0) return;
    const mine = s.turn === me && s.win === null, hand = el('div', root, undefined, 'hand-cards'), pick = el('div', root, undefined, 'row');
    s.hands[me].forEach((c, i) => {
      const b = face(hand, c); b.disabled = !mine || !fits(s, c) || (s.drew && i !== s.hands[me].length - 1);
      b.onclick = () => {
        if (c[0] !== 'wild') return send([i]);
        pick.innerHTML = ''; el('small', pick, 'Pilih warna:'); COL.forEach(k => el('button', pick, COLNAME[k], 't-bg-' + k).onclick = () => send([i, k]));
      };
    });
    if (mine) btn(root, 'cards', s.drew ? 'Lewati giliran' : 'Ambil kartu', 'p full').onclick = () => send(s.drew ? 'pass' : 'draw');
  }
};

/* ikon tiap game untuk halaman depan */
const GICON = { catur: 'knight', kartu: 'cards', ttt: 'grid', ttt5: 'grid5', gomoku: 'stones', connect: 'connect', reversi: 'yin', sos: 'letters', dots: 'boxes', memory: 'brain', ular: 'snake', sprint: 'flag', pig: 'pig', nim: 'stick', suit: 'scissors', suitjawa: 'elephant',
  tambah: 'plus', kali: 'times', deret: 'series', warna: 'color', ibukota: 'city', provinsi: 'map', inggris: 'lang', tebakikon: 'picture', banding: 'scale', ganjil: 'parity', tap: 'tap', reaksi: 'bolt', urut: 'sort', beda: 'eye', ikonbeda: 'search', simon: 'memo', angka: 'numbers', tikus: 'mole', bom: 'bomb', acak: 'word', scramble: 'letters', ketik: 'keyboard', tebak: 'target', hilo: 'updown', lampu: 'bulb', geser: 'puzzle', ranjau: 'boom', '2048': 'tiles', snake: 'snake', flappy: 'bird', tangkap: 'basket', bata: 'brick', meteor: 'meteor' };
