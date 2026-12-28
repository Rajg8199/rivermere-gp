import { TEAMS, TYRES, clamp } from './spec.js';
import { drawMap, drawClimb, boxOf, fit } from './charts.js';
import { bindings, keyName, spoken } from './keys.js';
export const $ = id => document.getElementById(id);
export const fmt = t => t == null || !Number.isFinite(t) ? '-' : `${Math.floor(t / 60)}:${(t % 60).toFixed(3).padStart(6, '0')}`;
export const ord = n => ['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] || 'th';
export const num = n => Math.round(n).toLocaleString('en-US');
const css = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
// two slanted bars in a team's colour
export const badge = c => { const i = document.createElement('i'); i.className = 'tm'; i.style.setProperty('--c', c); return i; };
// what a new player needs to know, for whatever they are holding: the keys or buttons, then what they do
const ARROW = { up: 'M12 20V5m-6 6 6-6 6 6', down: 'M12 4v15m-6-6 6 6 6-6', left: 'M20 12H5m6-6-6 6 6 6', right: 'M4 12h15m-6-6 6 6-6 6' }, CONTROLS = {
  keys: [], // filled in from the player's own keys, see keysAre
  touch: [], // the buttons on the screen already say what they do
  pad: [[['Right trigger'], 'Go'], [['Left trigger'], 'Brake'], [['Left stick'], 'Steer'], [['A'], 'Boost'], [['B'], 'Drift'], [['Menu'], 'All controls']],
}, REVS = 14, SHIFT = [7400, 11500];
export class UI {
  constructor(T, font) {
    this.font = font; this.cache = new Map(); this.q = []; this.els = new Map(); this.cols = Object.fromEntries(['paper', 'ink', 'signal', 'ember', 'mute', 'pb', 'boost', 'cool', 'lamp', 'amber'].map(k => [k, css('--' + k)]));
    $('revs').replaceChildren(...Array.from({ length: REVS }, () => document.createElement('li'))); this.revs = [...$('revs').children]; this.secs = [...$('secs').children]; this.wheels = [0, 1, 2, 3].map(i => [...$('wh' + i).children, $('wr' + i)]); this.since = 0; addEventListener('resize', () => { this.high = 0; }); this.setTrack(T);
  }
  setTrack(T) {
    this.T = T; const cv = $('map'), o = Object.assign(document.createElement('canvas'), { width: cv.width, height: cv.height }); drawMap(o, T, this.cols, this.font); this.base = o; this.mctx = cv.getContext('2d'); this.at = fit(boxOf(T), cv.width, cv.height, 26); drawMap($('mapBig'), T, this.cols, this.font, true); drawClimb($('climb'), T, this.cols, this.font);
  }
  el(id) { let e = this.els.get(id); if (!e) this.els.set(id, e = $(id)); return e; }
  set(id, v) { if (this.cache.get(id) !== v) { this.cache.set(id, v); this.el(id).textContent = v; } }
  cls(id, v) { if (this.cache.get('c' + id) !== v) { this.cache.set('c' + id, v); this.el(id).className = v; } }
  hide(id, v) { if (this.cache.get('h' + id) !== v) { this.cache.set('h' + id, v); this.el(id).hidden = v; } }
  bar(id, v, axis = 'X') { v = Math.round(clamp(v, 0, 1) * 100); if (this.cache.get('b' + id) !== v) { this.cache.set('b' + id, v); this.el(id).style.transform = `scale${axis}(${v / 100})`; } }
  message(text, kind = '', t = 2.4) { if (this.q.some(m => m.text === text)) return; const m = { text, kind, t }; if (kind === 'warn' && this.q.length) { this.q.splice(0, this.q.length, m); this.show(); return; } this.q.push(m); if (this.q.length > 3) this.q.splice(1, 1); if (this.q.length === 1) this.show(); }
  show() { const m = this.q[0]; $('msg').replaceChildren(); if (m) { const p = document.createElement('p'); p.className = m.kind; p.textContent = m.text; $('msg').append(p); } }
  clear() { this.q = []; this.show(); }
  // the race engineer, in writing; null ends the call
  radio(text) { this.set('radioT', text || ''); this.hide('radio', !text); }
  flag(kind, text) { this.hide('flag', !kind); if (kind) { this.cls('flag', kind); this.set('flagT', text); } }
  // own, seen: the keys the player has chosen, and what is printed on them
  keysAre(own, seen) { const b = bindings(own), cap = (...l) => l.flatMap(k => b[k]).filter(Boolean).map(c => /^Arrow/.test(c) ? c.slice(5).toLowerCase() : /^Shift/.test(c) ? 'Shift' : keyName(c, seen)).filter((c, i, a) => a.indexOf(c) === i); CONTROLS.keys = [[cap('gas'), 'Go'], [cap('brake'), 'Brake'], [[...cap('left').slice(0, 1), ...cap('right').slice(0, 1), ...cap('left').slice(1), ...cap('right').slice(1)], 'Steer'], [cap('boost'), 'Boost'], [cap('drift'), 'Drift'], [['Esc'], 'All controls']]; this.taught = null; this.sayDrift = `Hold ${spoken(own, 'drift', seen)} and steer`; }
  // the controls, shown to somebody who has not driven yet; null puts them away
  teach(t) {
    const k = t ? [t.by, t.title, t.now, t.drift, t.guide].join() : ''; if (this.taught === k) return; this.taught = k; $('teach').hidden = !t; document.querySelector('#touch [data-t=gas]').classList.toggle('ok', !!t?.now); if (!t) return; $('teachT').textContent = t.title; $('teach').className = t.now ? 'now' : ''; $('teachG').hidden = !t.guide;
    $('teachL').hidden = t.by === 'touch'; $('teachL').replaceChildren(...CONTROLS[t.by].filter(([, what]) => what !== 'Drift' || t.drift).map(([caps, what]) => { const li = document.createElement('li'), row = document.createElement('span'); for (const c of caps) { const e = document.createElement('kbd'); if (ARROW[c]) { e.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ARROW[c]}"/></svg>`; e.setAttribute('aria-label', `${c} arrow`); } else e.textContent = c; row.append(e); } li.append(row, what); return li; }));
  }
  begin(race, keys) {
    this.clear(); this.cache.clear(); this.race = race; this.keysOf = keys; this.lit = -1; this.ln = -1; const solo = race.cars.length === 1; for (const [k, v] of [['qual', race.mode === 'qualify'], ['solo', solo], ['drifting', race.mode === 'drift']]) document.body.classList.toggle(k, v); this.solo = solo; $('goal').hidden = !(race.rule || race.mode === 'drift'); const ol = $('rows'); ol.replaceChildren(); this.rows = new Map(); this.high = 0; this.fitTower();
    for (const c of race.cars) { const li = document.createElement('li'), a = document.createElement('span'), b = document.createElement('b'), d = document.createElement('span'); b.textContent = c.code; li.append(a, badge(TEAMS[c.team].ui), b, d); if (c.isPlayer) li.className = 'me'; ol.append(li); this.rows.set(c, li); } this.slow = 9; $('gMode').textContent = race.manual ? 'rpm, manual' : 'rpm';
    for (const e of this.secs) { e.className = ''; e.lastChild.textContent = ''; } for (const id of ['drift', 'spotL', 'spotR', 'pit', 'flag', 'radio']) this.hide(id, true);
  }
  // How many names there is room for, between the top of the screen and the map, with three lines from the engineer in between. A long list gets lower rows first, and so does a low window
  fitTower() {
    const touch = document.body.classList.contains('touching'); if (this.high && this.wasTouch === touch) return; const tall = this.high = innerHeight, n = this.solo ? 0 : this.race.cars.length; this.wasTouch = touch; /* asking for the height makes the browser lay out the page, so only when it may have changed */
    this.rowH = touch ? 19 : n > 14 || tall < 592 ? 21 : n > 10 ? 23 : 27; this.shown = Math.min(n, touch ? (tall < 430 ? 5 : 8) : Math.max(6, Math.floor((tall - 376) / this.rowH))); const s = $('hud').style; s.setProperty('--n', this.shown); s.setProperty('--h', this.rowH + 'px');
  }
  // the names in order. If they do not all fit, the first three stay, and below them come the cars around the player
  tower(order, me, fill) {
    const n = order.length, k = this.shown, from = n <= k ? 3 : clamp(order.indexOf(me) - ((k - 3) >> 1), 3, n - (k - 3)); order.forEach((q, i) => { const li = this.rows.get(q), at = i < 3 ? i : i - from + 3, out = at < 0 || at >= k || (i >= 3 && at < 3); li.style.transform = `translateY(${clamp(at, 3 > i ? 0 : 3, k - 1) * this.rowH}px)`; li.classList.toggle('away', out); li.classList.toggle('gap', n > k && i === from && from > 3); if (out) return; li.children[0].textContent = i + 1; fill(q, i, li); });
  }
  // DRS and ERS in words: what they are doing, or what the driver needs to do
  drsText(r, c) {
    if (r.sky.wet > 0.5 || r.sky.snow > 0.3) return ['', 'Too wet']; if (c.drs) return ['on', 'Open']; if (c.drsOk) return ['ok', this.keysOf.drs]; const L = this.T.length;
    if (c.det >= 0 && c.drsNext && !(c.zone >= 0)) { let d = this.T.drs[c.det].start - c.s; if (d < 0) d += L; if (d < 400) return ['soon', `In ${Math.round(d / 10) * 10} m`]; }
    if (r.mode === 'race') { if (c.total < L * 0.4) return ['', 'From lap 2']; const a = r.ahead(c); if (a && a.gap < 1) return ['soon', 'In range']; } return ['', 'Closed'];
  }
  // every change of a word makes the browser lay out and paint the page again, which takes a phone longer than the race itself. Nobody reads faster than twenty times a second
  update(dt, best) {
    const r = this.race, c = r.me, g = r.phase === 'grid'; if (this.q.length && (this.q[0].t -= dt * (this.q.length > 1 ? 1.6 : 1)) <= 0) { this.q.shift(); this.show(); } if (dt > 0 && (this.since += dt) < (this.wasTouch ? 0.048 : 0.031)) return; dt = this.since; this.since = 0;
    this.set('spd', String(Math.round(Math.abs(c.v) * 3.6))); this.set('gear', c.vx < -0.5 ? 'R' : g ? 'N' : String(c.gear + 1)); this.set('rpm', num(Math.round(c.rpm / 50) * 50)); this.bar('pTh', c.throttle || 0, 'Y'); this.bar('pBr', c.brake || 0, 'Y');
    const up = c.rpm > 11450 && c.gear < 7 && !g, lit = up ? REVS : Math.round(clamp((c.rpm - SHIFT[0]) / (SHIFT[1] - SHIFT[0]), 0, 1) * REVS); if (this.lit !== lit) { this.lit = lit; this.revs.forEach((e, i) => { e.className = i < lit ? i < 6 ? 'a' : i < 10 ? 'b' : 'c' : ''; }); } this.cls('revs', up ? 'shift' : '');
    const [dk, dt2] = this.drsText(r, c); this.cls('drs', dk); this.set('drsT', dt2); const eb = this.touchDrs ||= document.querySelector('#touch [data-k=KeyE]'); if (this.dk !== dk) { this.dk = dk; eb.classList.toggle('ok', dk === 'ok'); eb.classList.toggle('live', dk === 'on'); }
    this.set('ersP', Math.round(c.battery * 100) + '%'); this.cls('ers', c.boosting ? 'use' : c.harvest || c.dr > 0.3 ? 'gain' : c.battery < 0.06 ? 'low' : ''); this.set('ersT', c.boosting ? 'Deploying' : c.dr > 0.3 ? 'Charging from the drift' : c.harvest ? 'Charging' : c.battery < 0.06 ? 'Empty' : this.keysOf.ers); this.bar('bat', c.battery);
    const L = this.el('lights'); if (L.hidden === g) L.hidden = !g; if (g && this.ln !== r.lights) { this.ln = r.lights; [...L.children].forEach((e, i) => { e.className = i < r.lights ? 'on' : ''; }); }
    const t = c.total < 0 && r.mode === 'qualify' ? null : g ? 0 : c.lapT; this.set('tNow', t === null ? 'Out lap' : c.done ? fmt(c.last) : fmt(t).slice(0, -2)); this.cls('tNow', c.dirty ? 'bad' : '');
    const d = c.drift; if (d?.on && d.pts > 60) { this.hide('drift', false); this.set('dPts', num(d.pts)); this.set('dAng', `${Math.round(d.ang)}° drift`); } else this.hide('drift', true);
    this.slow = (this.slow || 0) + dt; if (this.slow > 0.15) { this.slow = 0; this.often(r, c, g, best); }
    const m = this.mctx, cv = this.el('map'); m.clearRect(0, 0, cv.width, cv.height); m.drawImage(this.base, 0, 0); for (const q of r.cars) if (q !== c && !q.gone) { const [x, y] = this.at(q.x, q.z); m.beginPath(); m.arc(x, y, r.cars.length > 12 ? 7 : 8, 0, 7); m.fillStyle = TEAMS[q.team].ui; m.fill(); m.lineWidth = 3; m.strokeStyle = this.cols.ink; m.stroke(); }
    { const q = r.safety?.car; if (q?.shown) { const [x, y] = this.at(q.x, q.z); m.beginPath(); m.arc(x, y, 9, 0, 7); m.fillStyle = this.cols.amber; m.fill(); m.lineWidth = 4; m.strokeStyle = this.cols.paper; m.stroke(); } }
    { const [x, y] = this.at(c.x, c.z); m.save(); m.translate(x, y); m.rotate(c.h || 0); m.beginPath(); m.moveTo(17, 0); m.lineTo(-12, 12); m.lineTo(-6, 0); m.lineTo(-12, -12); m.closePath(); m.fillStyle = this.cols.signal; m.strokeStyle = this.cols.paper; m.lineWidth = 3; m.lineJoin = 'round'; m.fill(); m.stroke(); m.restore(); }
  }
  often(r, c, g, best) { // things that only need refreshing a few times a second
    const race = r.mode === 'race', solo = this.solo, L = this.T.length; this.fitTower(); let pos = c.pos || c.start + 1;
    if (solo) this.often1(r, c); else if (!race) { // the times to beat, with the player slotted in once a lap counts
      const rows = r.cars.map(q => [q, q === c ? c.best : r.board?.find(b => b.code === q.code)?.time ?? null]).sort((a, b) => (a[1] ?? 1e9) - (b[1] ?? 1e9)); pos = rows.findIndex(q => q[0] === c) + 1; this.tower(rows.map(q => q[0]), c, (q, i, li) => { const t = rows[i][1]; li.children[3].textContent = t ? fmt(t).slice(0, -1) : 'On lap'; });
    } else { // gaps are to the player: minus for cars ahead, plus for cars behind
      const at = r.order.indexOf(c); this.tower(r.order, c, (q, i, li) => { const laps = Math.trunc(Math.abs(q.total - c.total) / L), gap = i < at ? r.gapBetween(q, c) : r.gapBetween(c, q); li.children[3].textContent = q.out ? 'Out' : q.pit ? 'In pit' : q === c || g ? '' : laps && !q.done && !c.done ? `${i < at ? '-' : '+'}${laps} lap${laps > 1 ? 's' : ''}` : (i < at ? '-' : '+') + gap.toFixed(1); li.classList.toggle('pen', !!q.pen); li.classList.toggle('out', !!q.out); });
    }
    this.set('posN', 'P' + pos); this.set('posS', `/ ${r.cars.length}`); if (!solo) this.set('lapN', !race ? 'Qualifying' : r.rule ? (c.out ? 'You are out' : 'Elimination') : c.done ? 'Finished' : `Lap ${clamp(r.lapOf(c) + 1, 1, r.laps)} / ${r.laps}`);
    const up = c.start + 1 - pos; if (!solo) this.set('posD', c.pen ? `+${c.pen} s penalty` : !race ? 'Set a time' : up > 0 ? `Up ${up}` : up < 0 ? `Down ${-up}` : ''); if (!solo) this.cls('posD', c.pen ? 'bad' : race && up > 0 ? 'good' : '');
    this.set('tLast', c.last ? (c.lastDirty ? 'Deleted' : fmt(c.last)) : '-'); this.set('tBest', fmt(c.best ?? (race ? null : best))); this.cls('tLast', c.last && c.last === r.fast?.time ? 'fl' : c.last && c.last === c.best ? 'pb' : ''); const pole = !race && r.board?.[0]; this.set('lFast', pole ? 'Pole' : solo ? 'Ghost' : 'Fastest'); this.set('tFast', solo ? fmt(r.ghost?.time ?? null) : pole ? `${pole.code} ${fmt(pole.time)}` : r.fast ? `${r.fast.car.code} ${fmt(r.fast.time)}` : '-');
    const S = r.sky, due = S.due, road = S.snow > 0.3 ? 'Snow' : S.rain > 0.15 ? `${S.word}, raining` : due !== null && due < 60 ? `Rain in ${Math.max(5, Math.ceil(due / 5) * 5)} s` : S.kind === 'mixed' && S.wet > 0.12 ? `${S.word}, drying` : S.word; this.set('tRoad', road); this.cls('roadRow', 'row road' + (road === 'Dry' ? ' dry' : '')); if (r.rule || r.mode === 'drift') this.goal(r, c, g);
    const dl = g || c.done ? null : r.delta(c); this.set('tDelta', dl === null ? '' : (dl >= 0 ? '+' : '-') + Math.abs(dl).toFixed(2)); this.cls('tDelta', dl === null ? '' : dl < 0 ? 'good' : 'bad');
    const now = c.sec ?? -1; this.secs.forEach((e, i) => { const s = c.secs?.[i], k = s ? s.c : i === now && c.total >= 0 && !c.done ? 'run' : ''; if (e.className !== k) e.className = k; const v = s ? s.t.toFixed(2) : k === 'run' ? Math.max(0, c.lapT - (c.split || 0)).toFixed(1) : ''; if (e.lastChild.textContent !== v) e.lastChild.textContent = v; });
    // tyres: each wheel's own heat, and how much rubber is left on it
    const ty = c.tyre; this.set('tyName', TYRES[ty.c].name); this.cls('tyre', ty.c); this.wheels.forEach(([a, b, box], i) => { const T = Math.round(ty.heat?.[i] ?? ty.t ?? 88), left = `${Math.round((1 - (ty.worn?.[i] ?? ty.wear)) * 100)}%`, k = T < 70 ? 'cold' : T < 112 ? 'good' : T < 122 ? 'warm' : 'hot'; if (a.textContent !== `${T}°`) a.textContent = `${T}°`; if (b.textContent !== left) b.textContent = left; if (box.getAttribute('class') !== k) box.setAttribute('class', k); }); this.set('dmgT', `Car ${Math.round((1 - c.damage) * 100)}%`); this.cls('dmgT', c.damage > 0.35 ? 'bad' : ''); for (const [id, bits] of [['wgL', 5], ['wgR', 10], ['wgB', 112]]) { const k = c.lost & bits ? 'car gone' : 'car'; if (this.cache.get('c' + id) !== k) { this.cache.set('c' + id, k); this.el(id).setAttribute('class', k); } }
    // spotter: a rival alongside that the driver may not be able to see
    let l = false, rt = false; if (!g && !c.pit && !c.done) for (const q of r.cars) if (q !== c && !q.pit) { let s = q.s - c.s; if (s > L / 2) s -= L; if (s < -L / 2) s += L; if (s > -7.5 && s < 3.5 && Math.abs(q.d - c.d) < 5.5) { if (q.d < c.d) l = true; else rt = true; } } this.hide('spotL', !l); this.hide('spotR', !rt);
    const txt = c.pit?.phase === 'stop' ? `Stopped ${(c.pit.total - c.pit.t).toFixed(1)} s, ${c.pit.t > c.pit.total - (c.pit.pen || 0) ? `serving ${c.pit.pen} s penalty` : `fitting ${TYRES[c.nextTyre].name.toLowerCase()}`}` : c.pit ? 'Pit lane limiter on' : c.wantPit ? `Pit this lap for ${TYRES[c.nextTyre].name.toLowerCase()}. ${this.keysOf.pit}` : ''; this.hide('pit', !txt); if (txt) this.set('pit', txt);
  }
  often1(r, c) { // alone on the circuit
    this.cls('posD', ''); const d = c.drift; if (r.mode === 'drift') { this.set('lapN', 'Drift challenge'); this.set('posD', d?.best ? `Best drift ${num(d.best)}` : document.body.classList.contains('touching') ? 'Hold Drift and steer' : this.sayDrift); } else { this.set('lapN', c.total < 0 ? 'Out lap' : `Lap ${r.lapOf(c) + 1}`); this.set('posD', r.ghost ? `${r.foe ? r.foe + ' did' : 'Chasing'} ${fmt(r.ghost.time)}` : 'Set the first time'); }
  }
  goal(r, c, g) { // the clock that matters in an elimination or a drift challenge
    if (r.mode === 'drift') { const t = Math.ceil(r.left); this.set('gL', 'Time left'); this.set('gV', `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`); this.set('gS', `${num(c.drift?.total || 0)} points`); this.cls('goal', t <= 10 ? 'hot' : ''); return; }
    const live = r.order.filter(q => !q.out), last = live.at(-1), t = Math.ceil(r.knock), me = last === c && !c.out && !r.over; this.set('gL', 'Next car out in'); this.set('gV', `${t} s`); this.set('gS', live.length < 2 || r.over ? '' : g ? 'Do not be last' : me ? 'You are last' : `${last.code} is last`); this.cls('goal', me && !g ? 'hot' : '');
  }
  table(head, rows) { const row = (cells, tag) => { const tr = document.createElement('tr'); cells.forEach((c, i) => { const d = document.createElement(tag), o = c && typeof c === 'object' ? c : { t: c }; if (o.sw) d.append(badge(o.sw)); d.append(o.t); if (o.c) d.className = o.c; if (i > 1 && !o.txt) d.classList.add('n'); if (o.opt) d.classList.add('opt'); tr.append(d); }); return tr; }; $('rHead').replaceChildren(row(head, 'th')); $('rBody').replaceChildren(...rows.map(r => { const tr = row(r.cells, 'td'); if (r.me) tr.className = 'me'; return tr; })); $('rBody').parentNode.classList.toggle('many', rows.length > 10); }
}
