import { TRACKS } from './tracks.js';
import { STEP, TIMES, SKIES, keyOf, placeOf } from './modes.js';
// A lap to beat, packed into a link. The whole lap travels in the address itself, after the #, so no server ever sees it and nobody needs an account.
export const HOME = 'https://rivermere-gp.vercel.app/play/';
const ORDER = ['rivermere', 'meridian', 'zahra', 'kessel', 'thornwick'], SKY = ['dry', 'rain', 'snow'], CLOCK = ['day', 'sunset', 'night'], VERSION = 1, EVERY = 2; // the order may only ever grow at the end, or old links would lead to the wrong circuit
const check = b => { let x = 1, y = 0; for (const v of b) { x = (x + v) % 251; y = (y + x) % 251; } return [x, y]; };
const text = b => { let s = ''; for (const v of b) s += String.fromCharCode(v); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }, bytes = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
export const cleanNick = s => String(s || '').replace(/[^\p{L}\p{N} .'-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14);
// lap: { track, reverse, sky, time: of day, help, name, ghost: { time, t, d } } as packGhost makes it
export function pack(lap) {
  const { ghost: g } = lap, out = [VERSION, ORDER.indexOf(lap.track), (lap.reverse ? 1 : 0) | Math.max(0, SKY.indexOf(lap.sky)) << 1 | Math.max(0, CLOCK.indexOf(lap.time)) << 3 | (lap.help & 3) << 5], ms = Math.round(g.time * 1000), nick = new TextEncoder().encode(cleanNick(lap.name)), num = v => { while (v > 127) { out.push(v & 127 | 128); v >>>= 7; } out.push(v); }, both = v => num(v < 0 ? -v * 2 - 1 : v * 2);
  out.push(ms >> 16 & 255, ms >> 8 & 255, ms & 255, nick.length, ...nick); num(g.t.length); let t = 0, d = 0; for (let i = 0; i < g.t.length; i += EVERY) { num(Math.max(0, g.t[i] - t)); both(g.d[i] - d); t = Math.max(t, g.t[i]); d = g.d[i]; } out.push(...check(out)); return text(out);
}
// the lap out of a link, an address or the code alone; null when anything about it is wrong
export function unpack(link) {
  try {
    const code = String(link).trim().replace(/^.*[#&?]c=/s, '').match(/^[\w-]+/)?.[0], b = code && bytes(code); if (!b || b.length < 40 || b.length > 6000) return null; const body = b.subarray(0, -2), c = check(body); if (c[0] !== b.at(-2) || c[1] !== b.at(-1) || b[0] !== VERSION) return null;
    let i = 3; const num = () => { let v = 0, s = 0, x; do { x = body[i++]; v |= (x & 127) << s; s += 7; } while (x > 127 && s < 28); return v; }, both = () => { const v = num(); return v & 1 ? -(v + 1) / 2 : v / 2; }, track = ORDER[b[1]], f = b[2]; if (!TRACKS[track]) return null; const lap = { track, reverse: !!(f & 1), sky: SKY[f >> 1 & 3] || 'dry', time: CLOCK[f >> 3 & 3] || 'day', help: f >> 5 & 3 }, time = (b[3] << 16 | b[4] << 8 | b[5]) / 1000; i = 6; const n = body[i++]; lap.name = cleanNick(new TextDecoder().decode(body.subarray(i, i + n))) || 'A friend'; i += n;
    const N = num(), want = Math.round(TRACKS[track].length / STEP); if (Math.abs(N - want) > 3 || time < 20 || time > 600) return null; const T = [], D = []; let t = 0, d = 0; for (let k = 0; k < N; k += EVERY) { t += num(); d += both(); T.push(t); D.push(d); } if (i !== body.length || t > time * 100 + 60 || D.some(v => Math.abs(v) > 700)) return null;
    const mid = (l, k, end) => { const a = Math.floor(k / EVERY), p = k % EVERY / EVERY, x = l[a], y = l[a + 1] ?? end; return Math.round(x + (y - x) * p); }; lap.ghost = { time, team: 0, t: Array.from({ length: N }, (_, k) => mid(T, k, time * 100)), d: Array.from({ length: N }, (_, k) => mid(D, k, D.at(-1))) }; return lap;
  } catch { return null; }
}
export const linkOf = lap => `${HOME}#c=${pack(lap)}`;
export const words = lap => [placeOf(lap), lap.help === 0 ? 'without driving help' : ''].filter(Boolean).join(', ');
export { keyOf, TIMES, SKIES };

// ---- the two dialogs: sending a lap, and being sent one
export function setupDuel({ save, store, plan, mine, fmt, go, changed }) {
  const $ = id => document.getElementById(id); let foe = unpack(save.dare), lap = null; const say = (t, bad) => { $('duS').textContent = t; $('duS').className = bad ? 'bad' : ''; };
  const now = () => foe && plan().mode === 'trial' && keyOf(foe) === keyOf(plan()) ? foe : null; // the friend's lap, if it was driven here and in this weather
  const link = () => linkOf({ ...lap, help: save.help, name: save.nick }), box = () => {
    const p = plan(), g = p.mode === 'trial' ? mine(keyOf(p)) : null; lap = g ? { track: p.track, reverse: p.reverse, sky: p.sky, time: p.time, ghost: g } : null; $('duT').textContent = lap ? `Your best time trial lap here is ${fmt(g.time)}. The link holds the whole lap, and your friend races against it.` : p.mode === 'trial' ? 'Drive a clean lap here first. Then you can send it to a friend.' : 'Laps are sent from the time trial.'; $('duSend').hidden = !lap; $('duName').value = save.nick || ''; $('duIn').value = ''; $('duShare').hidden = !navigator.share; say('');
  };
  const name = () => { save.nick = cleanNick($('duName').value); store(); if (!save.nick) { say('Write your name first, so your friend knows who it is from.', true); $('duName').focus(); } return !!save.nick; };
  const copy = async t => { try { await navigator.clipboard.writeText(t); return true; } catch { const a = Object.assign(document.createElement('textarea'), { value: t }); $('duel').append(a); a.select(); let done = false; try { done = document.execCommand('copy'); } catch { /* not allowed here */ } a.remove(); return done; } };
  $('duCopy').onclick = async () => { if (!lap || !name()) return; const t = link(); if (await copy(t)) say('The link is copied. Paste it into a message.'); else { $('duIn').value = t; $('duIn').select(); say('Copy the link from the box below.'); } $('duCopy').focus(); };
  $('duShare').onclick = async () => { if (!lap || !name()) return; try { await navigator.share({ title: 'Rivermere GP', text: `Beat my lap: ${fmt(lap.ghost.time)} at ${words(lap)}.`, url: link() }); } catch { /* closed without sending */ } };
  const meet = q => { if (!q) return false; $('daH').textContent = `${q.name} challenges you`; $('daT').textContent = `A lap in ${fmt(q.ghost.time)} at ${words(q)}. Both cars are equal. Beat it.`; $('dare').showModal(); $('daGo').onclick = () => { foe = q; save.dare = pack(q); save.mode = 'trial'; Object.assign(save, { track: q.track, reverse: q.reverse, sky: q.sky, time: q.time }); store(); $('dare').close(); $('duel').close(); changed(); go(); }; return true; };
  $('daNo').onclick = () => $('dare').close(); $('duIn').oninput = () => { const t = $('duIn').value; if (!t.trim()) return say(''); const q = unpack(t); if (q) { $('duIn').value = ''; meet(q); } else if (t.length > 40) say('That is not a complete link. Copy it again, from the first letter to the last.', true); };
  const open = () => { box(); $('duel').showModal(); }; $('duOk').onclick = () => $('duel').close(); $('openDuel').onclick = $('pDuel').onclick = open; $('duDrop').onclick = () => { foe = null; save.dare = null; store(); changed(); };
  const fromAddress = () => { if (!/[#&]c=/.test(location.hash)) return false; const q = unpack(location.hash); try { history.replaceState(null, '', location.pathname + location.search); } catch { /* the address stays as it is */ } return meet(q); };
  return { now, open, fromAddress, meet, get foe() { return foe; } };
}
