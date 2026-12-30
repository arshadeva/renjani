/* Room & sinkronisasi. Host adalah "server": cek password, jalankan aturan game, sebar state. */
const PREFIX = 'renjani-games-v1-', MAXP = 8;
const $ = id => document.getElementById(id);
let peer, hostConn, isHost = false, myId = 'host', myName = 'Pemain', code = '', pass = '', locked = false;
let conns = new Map(), fails = [];
let room = { players: [], game: null, round: 0, gs: null, seats: [], results: {}, seed: 1 };
let shownRound = -1, cleanups = [], want = null, myAv = '', updater = null;

/* ---- profil (disimpan di browser) ---- */
const store = { get: k => { try { return localStorage.getItem('rg-' + k) || ''; } catch { return ''; } }, set: (k, v) => { try { localStorage.setItem('rg-' + k, v); } catch {} } };
const safeAv = a => typeof a === 'string' && a.length < 30000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(a) ? a : '';
function avatar(parent, av, cls = '') {
  if (safeAv(av)) { const i = el('img', parent, undefined, 'avatar ' + cls); i.src = av; i.alt = ''; return i; }
  return el('span', parent, '@user', 'avatar ' + cls);
}
function showProfile() {
  const c = $('chip'); c.innerHTML = ''; avatar(c, myAv); el('b', c, $('name').value || 'Profil');
  const p = $('preview'); p.innerHTML = ''; if (myAv) { const i = el('img', p, undefined, 'avatar xl'); i.src = myAv; i.alt = 'Foto profil'; } else put(p, '@user');
}

const say = t => $('msg').textContent = t || '';
const clean = s => String(s || '').replace(/@/g, '').trim().slice(0, 14) || 'Pemain';
const randCode = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), b => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b % 32]).join('');
const rng = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

function enter() {
  $('home').classList.add('hide'); $('menu').classList.add('hide'); $('room').classList.remove('hide'); say(''); render(); scrollTo(0, 0);
  if (isHost && want && !code) startGame(want);
}
const me0 = () => ({ id: 'host', name: myName, av: myAv, wins: 0 });
function readForm() { myName = clean($('name').value); pass = $('pass').value; code = $('code').value.toUpperCase().replace(/[^A-Z0-9]/g, ''); }

function solo() { readForm(); isHost = true; code = ''; room.players = [me0()]; enter(); }

$('bHost').onclick = () => {
  readForm(); if (!window.Peer) return say('Library online gagal dimuat, cek internet lalu refresh.');
  code = code || randCode(); say('Membuat room...');
  peer = new Peer(PREFIX + code);
  peer.on('open', () => { isHost = true; room.players = [me0()]; enter(); });
  peer.on('connection', onGuest);
  peer.on('disconnected', () => { if (!peer.destroyed) peer.reconnect(); });
  peer.on('error', e => say(e.type === 'unavailable-id' ? 'Team code sudah dipakai, ganti yang lain.' : 'Error koneksi: ' + e.type));
};

function onGuest(c) {
  let joined = false;
  c.on('data', m => {
    if (!m || typeof m !== 'object') return;
    if (!joined) {
      if (m.t !== 'join') return;
      const now = Date.now(); fails = fails.filter(t => now - t < 60000);
      let why = '';
      if (fails.length >= 10) why = 'Terlalu banyak salah password, tunggu 1 menit.';
      else if (pass && m.pass !== pass) { fails.push(now); why = 'Password salah.'; }
      else if (locked) why = 'Room dikunci host.';
      else if (room.players.length >= MAXP) why = 'Room penuh.';
      if (why) { c.send({ t: 'no', why }); setTimeout(() => c.close(), 500); return; }
      joined = true; conns.set(c.peer, c);
      room.players.push({ id: c.peer, name: clean(m.name), av: safeAv(m.av), wins: 0 }); sync();
    } else if (m.t === 'move') doMove(c.peer, m.a, m.round);
    else if (m.t === 'score') doScore(c.peer, m.v, m.round);
  });
  c.on('close', () => drop(c.peer));
}
function drop(id) {
  if (!conns.delete(id)) return;
  room.players = room.players.filter(p => p.id !== id); delete room.results[id];
  if (room.seats.includes(id)) { room.game = null; room.gs = null; say('Pemain keluar, game dihentikan.'); }
  sync();
}

$('bJoin').onclick = () => {
  readForm(); if (!code) return say('Isi team code dulu.');
  if (!window.Peer) return say('Library online gagal dimuat, cek internet lalu refresh.');
  say('Menyambung...'); if (peer) peer.destroy();
  peer = new Peer(); let ok = false;
  const fail = setTimeout(() => { if (!ok) say('Gagal nyambung. Cek code, atau coba ganti jaringan (WiFi/data).'); }, 12000);
  peer.on('error', e => say(e.type === 'peer-unavailable' ? 'Room tidak ditemukan.' : 'Error koneksi: ' + e.type));
  peer.on('open', id => {
    myId = id; hostConn = peer.connect(PREFIX + code, { reliable: true });
    hostConn.on('open', () => hostConn.send({ t: 'join', name: myName, av: myAv, pass }));
    hostConn.on('data', m => {
      clearTimeout(fail);
      if (m.t === 'no') { ok = true; say(m.why); }
      else if (m.t === 'seg') { if (room.gs && m.round === room.round && liveSeg) { room.gs.strokes.push(m.seg); liveSeg(m.seg); } }
      else if (m.t === 'state') { room = m.room; if (!ok) { ok = true; enter(); } else render(); }
    });
    hostConn.on('close', () => { if (ok && !$('room').classList.contains('hide')) { stopGame(); say('Terputus dari host. Refresh buat gabung lagi.'); $('room').classList.add('hide'); $('home').classList.remove('hide'); } });
  });
};

// tiap pemain cuma dikirimi info yang boleh dia lihat (kartu lawan disembunyikan)
let turnTimer = null, turnKey = '';
function watchTurn() {
  const g = VS[room.game], s = room.gs, key = g && g.secs && s.win === null ? room.round + ':' + s.tid : '';
  if (key === turnKey) return;
  clearTimeout(turnTimer); turnKey = key;
  if (key) turnTimer = setTimeout(() => {
    g.timeout(s);
    if (s.win !== null && s.win >= 0) { const w = room.players.find(x => x.id === room.seats[s.win]); if (w) w.wins++; }
    sync();
  }, g.secs * 1000);
}
function sync() {
  if (isHost) watchTurn();
  const v = VS[room.game];
  if (isHost) conns.forEach(c => c.send({ t: 'state', room: v && v.hide ? { ...room, gs: v.hide(room.gs, room.seats.indexOf(c.peer)) } : room }));
  render();
}

/* ---- aksi host ---- */
function startGame(id) {
  const v = VS[id], n = room.players.length;
  if (v && n < v.min) return say(`Game ini butuh minimal ${v.min} pemain.`);
  say(''); chessSel = -1; chessPromo = 'Q';
  room.game = id; room.round++; room.results = {}; room.seed = Math.random() * 1e9 | 0;
  room.seats = v ? room.players.slice(0, v.max).map(p => p.id) : [];
  room.gs = v ? v.init(room.seats.length) : null;
  if (v && 'n' in room.gs) room.gs.n = room.seats.length;
  sync();
}
function doMove(id, a, round) {
  const g = VS[room.game], s = room.gs, p = room.seats.indexOf(id);
  if (!g || round !== room.round || p < 0 || s.win !== null || (!g.simultaneous && s.turn !== p)) return;
  if (a && a.seg && g.seg) {
    const seg = g.seg(s, p, a.seg); if (!seg) return;
    if (id !== 'host' && liveSeg) liveSeg(seg);
    conns.forEach(c => { if (c.peer !== id) c.send({ t: 'seg', seg, round }); });
    return;
  }
  g.move(s, p, a);
  if (s.win !== null && s.win >= 0 && room.seats.length > 1) { const w = room.players.find(x => x.id === room.seats[s.win]); if (w) w.wins++; }
  sync();
}
function doScore(id, v, round) {
  const g = SC[room.game];
  if (!g || round !== room.round || id in room.results || !Number.isFinite(v)) return;
  room.results[id] = v;
  if (room.players.length > 1 && room.players.every(p => p.id in room.results)) {
    const vals = room.players.map(p => room.results[p.id]), top = (g.low ? Math.min : Math.max)(...vals);
    room.players.forEach(p => { if (room.results[p.id] === top) p.wins++; });
  }
  sync();
}
const sendMove = a => isHost ? doMove('host', a, room.round) : hostConn.send({ t: 'move', a, round: room.round });
const sendScore = (v, round) => isHost ? doScore('host', v, round) : hostConn.send({ t: 'score', v, round });

/* ---- tampilan ---- */
function stopGame() { cleanups.forEach(f => f()); cleanups = []; }

function context() {
  const round = room.round; let finished = false;
  const every = (f, ms) => { const id = setInterval(f, ms); cleanups.push(() => clearInterval(id)); return id; };
  const after = (f, ms) => { const id = setTimeout(f, ms); cleanups.push(() => clearTimeout(id)); return id; };
  return {
    r: rng(room.seed), every, after,
    timer(secs, tick, end) { let left = secs; tick(left); const id = every(() => { tick(--left); if (left <= 0) { clearInterval(id); end(); } }, 1000); },
    done(v) { if (finished || round !== room.round) return; finished = true; stopGame(); $('area').querySelectorAll('button,input').forEach(e => e.disabled = true); sendScore(v, round); },
    dpad(root, f) { // 0 kiri, 1 kanan, 2 atas, 3 bawah
      const r = el('div', root, undefined, 'row');
      ['left', 'right', 'up', 'down'].forEach((t, i) => btn(r, t).onpointerdown = () => f(i));
      const key = e => { const i = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].indexOf(e.key); if (i >= 0) { e.preventDefault(); f(i); } };
      addEventListener('keydown', key); cleanups.push(() => removeEventListener('keydown', key));
    }
  };
}

function render() {
  if ($('room').classList.contains('hide')) return;
  const info = $('info'); info.innerHTML = '';
  el('div', info, code ? `Team code: ${code}` : 'Mode sendiri', 'big');
  if (code && isHost) {
    const r = el('div', info, undefined, 'row');
    btn(r, 'copy', 'Salin link').onclick = () => navigator.clipboard.writeText(`${location.origin}${location.pathname}?code=${code}`).then(() => say('Link disalin.'), () => say('Gagal salin, kasih code-nya aja.'));
    btn(r, locked ? 'lock' : 'unlock', locked ? 'Terkunci' : 'Terbuka').onclick = () => { locked = !locked; render(); };
  }
  const pl = $('players'); pl.innerHTML = '';
  room.players.forEach(p => {
    const r = el('div', pl, undefined, 'row');
    avatar(r, p.av); el('span', r, `${p.name}${p.id === myId ? ' (lu)' : ''} · menang ${p.wins}`, 'grow');
    if (isHost && p.id !== 'host') el('button', r, 'Kick').onclick = () => { const c = conns.get(p.id); drop(p.id); if (c) c.close(); };
  });

  const lobby = $('lobby'), stage = $('stage');
  lobby.classList.toggle('hide', !!room.game); stage.classList.toggle('hide', !room.game);
  if (!room.game) {
    stopGame(); shownRound = -1; lobby.innerHTML = '';
    if (!isHost) return el('div', lobby, 'Menunggu host pilih game...', 'glass big');
    library(lobby, startGame, want);
    return;
  }
  const v = VS[room.game], s = SC[room.game], area = $('area'), sc = $('scores');
  $('title').textContent = (v || s).name; sc.innerHTML = '';
  $('bAgain').classList.toggle('hide', !isHost); $('bBack').classList.toggle('hide', !isHost);
  const fresh = shownRound !== room.round;
  if (fresh) { stopGame(); shownRound = room.round; area.innerHTML = ''; updater = null; }
  if (v && v.persist) {
    const names = room.seats.map(id => (room.players.find(p => p.id === id) || {}).name || '?');
    if (!updater) { area.innerHTML = ''; const top = el('h2', area, ''), body = el('div', area), up = v.view(body, room.gs, room.seats.indexOf(myId), sendMove, names);
      updater = (gs, nm) => { top.textContent = gs.win === null ? (gs.drawer === room.seats.indexOf(myId) ? 'Giliran lu gambar!' : `${nm[gs.drawer]} lagi gambar`) : gs.win < 0 ? 'Seri!' : `${nm[gs.win]} menang!`; up(gs, nm); }; }
    updater(room.gs, names);
  } else if (v) {
    area.innerHTML = '';
    const gs = room.gs, me = room.seats.indexOf(myId);
    const names = room.seats.map(id => (room.players.find(p => p.id === id) || {}).name || '?');
    const status = gs.win === null ? (me < 0 ? 'Lu nonton dulu' : v.simultaneous ? (gs.pick[me] ? 'Menunggu lawan...' : 'Pilih!') : gs.turn === me ? 'Giliran lu!' : 'Giliran ' + names[gs.turn])
      : gs.win === -1 ? 'Seri!' : gs.win === -2 ? 'Selesai!' : `${names[gs.win]} menang!`;
    el('h2', area, status);
    if (names.length > 1) {
      const line = el('div', area, undefined, 'mid');
      names.forEach((n, i) => { if (v.marks) put(el('span', line), v.marks[i]); else el('span', line, i + 1 + '.'); el('span', line, ` ${n}${gs.sc && !v.simultaneous ? ': ' + gs.sc[i] : ''}   `); });
    }
    v.view(area, gs, me, sendMove, names);
  } else {
    if (fresh) s.run(area, context());
    const list = room.players.filter(p => p.id in room.results).sort((a, b) => (room.results[a.id] - room.results[b.id]) * (s.low ? 1 : -1));
    if (list.length) el('h2', sc, 'Hasil');
    list.forEach((p, i) => el('div', sc, `${i + 1}. ${p.name}: ${room.results[p.id]} ${s.unit}`));
  }
}
$('bAgain').onclick = () => startGame(room.game);
$('bBack').onclick = () => { room.game = null; room.gs = null; sync(); };
$('code').value = new URLSearchParams(location.search).get('code') || '';

/* ---- halaman depan ---- */
const TEBAK = ['gambar', 'siluet', 'hangman', 'tebakikon', 'ikonbeda', 'tebak'];
const tile = (parent, id, g, onTap) => {
  const b = el('button', parent, undefined, 'tile ' + (TEBAK.includes(id) ? 'c-yellow' : VS[id] ? 'c-red' : 'c-orange'));
  el('span', b, '@' + GICON[id], 'logo-game'); el('b', b, g.name);
  el('small', b, VS[id] ? `${g.min}-${g.max} pemain` : '1-8 pemain'); b.onclick = () => onTap(id); return b;
};
const TOP = ['gambar', 'kartu', 'catur', 'siluet', 'hangman'];
const rank = ([id]) => TOP.includes(id) ? TOP.indexOf(id) : 99;
const ALL = () => [...Object.entries(VS), ...Object.entries(SC)].sort((a, b) => rank(a) - rank(b));
function library(root, onTap, marked) {
  [['Duel & giliran', VS], ['Adu skor (bisa rame-rame)', SC]].forEach(([title, list]) => {
    el('h2', root, title);
    const box = el('div', root, undefined, 'games');
    ALL().filter(([id]) => list[id]).forEach(([id, g]) => { const b = tile(box, id, g, onTap); if (id === marked) b.classList.add('want'); });
  });
}
let filter = 'all';
function drawList() {
  const q = $('search').value.toLowerCase(), box = $('list'); box.innerHTML = '';
  ALL().filter(([id, g]) => (filter === 'all' || (filter === 'tebak' ? TEBAK.includes(id) : (filter === 'vs') === !!VS[id])) && g.name.toLowerCase().includes(q)).forEach(([id, g]) => tile(box, id, g, openGame));
  if (!box.children.length) el('p', box, 'Game tidak ditemukan.');
}
function openGame(id) {
  const g = VS[id] || SC[id], d = $('dlg'); d.innerHTML = '';
  el('div', d, '@' + GICON[id], 'logo-game'); el('h2', d, g.name);
  el('p', d, VS[id] ? `${g.min}-${g.max} pemain` : 'Adu skor, 1-8 pemain');
  if (!(g.min > 1)) btn(d, 'play', 'Main sendiri').onclick = () => { d.close(); want = id; solo(); };
  btn(d, 'users', 'Main bareng (buat room)', 'p').onclick = () => { d.close(); want = id; $('bHost').click(); };
  el('button', d, 'Tutup').onclick = () => d.close();
  d.showModal();
}
document.querySelectorAll('[data-icon]').forEach(e => e.innerHTML = ICONS[e.dataset.icon]);
document.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { filter = b.dataset.f; document.querySelectorAll('[data-f]').forEach(x => x.className = x === b ? 'p' : ''); drawList(); });
$('search').oninput = drawList;
$('name').value = store.get('name'); myAv = safeAv(store.get('av'));
$('name').oninput = () => { store.set('name', $('name').value); showProfile(); };
$('photo').onchange = e => {
  const f = e.target.files[0]; if (!f) return;
  const url = URL.createObjectURL(f), img = new Image();
  img.onload = () => {
    const cv = document.createElement('canvas'); cv.width = cv.height = 96; const m = Math.min(img.width, img.height);
    cv.getContext('2d').drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 0, 0, 96, 96);
    myAv = cv.toDataURL('image/jpeg', .8); store.set('av', myAv); URL.revokeObjectURL(url); showProfile(); say('Foto profil tersimpan.');
  };
  img.onerror = () => say('File itu bukan gambar yang bisa dibaca.');
  img.src = url; e.target.value = '';
};
$('delPhoto').onclick = () => { myAv = ''; store.set('av', ''); showProfile(); };
$('discord').onclick = () => navigator.clipboard.writeText('gabrielhndsm').then(() => say('Username Discord disalin.'), () => say('Discord: gabrielhndsm'));
$('bLeave').onclick = () => { if (confirm('Keluar dari room?')) { if (peer) peer.destroy(); location.href = location.pathname; } };
$('count').textContent = `${ALL().length} game ringan, main sendiri atau bareng teman.`;
drawList(); showProfile();
$('bDraw').onclick = () => openGame('gambar');
$('bRandom').onclick = () => { const l = ALL().filter(([, g]) => !(g.min > 1)); openGame(l[Math.random() * l.length | 0][0]); };
/* dekorasi latar: bentuk tajam supaya efek kaca kelihatan */
['pad', 'dice', 'knight', 'cards', 'pen', 'rocket', 'crown', 'fire', 'bomb', 'puzzle', 'ghost', 'spark'].forEach((n, i) => {
  const e = el('i', $('bg'), undefined, 'float f' + i % 3); e.innerHTML = ICONS[n];
  e.style.cssText = `left:${(i * 37 + 4) % 94}%;top:${(i * 53 + 8) % 92}%;font-size:${60 + (i % 4) * 34}px;animation-delay:${-i * 1.7}s`;
});
$('code').value = new URLSearchParams(location.search).get('code') || '';
