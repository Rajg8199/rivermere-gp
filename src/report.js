import { MODES, placeOf } from './modes.js';
// What a friend can send when the game runs badly on a computer that nobody else can reach: what computer it is, how the loading went, and how the last race ran.
// It is gathered while the game runs and stays on this computer until the player copies it. No names, no addresses, and from the saved game only whether the graphics had to be reset.
const now = () => performance.now(), sec = ms => `${(ms / 1000).toFixed(1)} s`, by = (w, h) => `${Math.round(w)} x ${Math.round(h)}`, some = (...l) => l.filter(Boolean), full = t => new Date(t).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

// ---- the words
// the name of the graphics chip without what browsers wrap round it; nothing when there is no chip at work
export const chipName = s => {
  s = String(s || ''); if (/swiftshader|basic render|llvmpipe|softpipe|software/i.test(s)) return ''; const m = s.match(/^ANGLE \([^,]+, (.+?)(?:, [^,]*)?\)(?:,? or similar)?$/);
  return (m ? m[1] : s).replace(/^ANGLE Metal Renderer: /, '').replace(/\((?:R|TM|C)\)/gi, '').replace(/\(0x[0-9a-f]+\)/gi, '').replace(/\/PCIe.*$/i, '').replace(/\s*(?:Direct3D|OpenGL)\S*.*$/i, '').replace(/,? or similar$/, '').replace(/\s+/g, ' ').trim();
};
// browser and system, as the browser itself names them. u: its long name, h: the clearer answer that Chrome and Edge give
const CALLED = { Edg: 'Edge', OPR: 'Opera', CriOS: 'Chrome on iPhone', FxiOS: 'Firefox on iPhone', SamsungBrowser: 'Samsung Internet' };
export const browserName = (u, h) => {
  const l = (h?.fullVersionList || h?.brands || []).filter(b => !/not.?a.?brand/i.test(b.brand)), own = l.filter(b => b.brand !== 'Chromium'); if (l.length) return (own.length ? own : l).map(b => `${b.brand} ${b.version}`).join(', ');
  const m = String(u || '').match(/(Firefox|Edg|OPR|CriOS|FxiOS|SamsungBrowser)\/([\d.]+)/) || String(u || '').match(/(Chrome)\/([\d.]+)/), v = String(u || '').match(/Version\/([\d.]+).*Safari/); return m ? `${CALLED[m[1]] || m[1]} ${m[2]}` : v ? `Safari ${v[1]}` : 'not known';
};
export const systemName = (u, h) => {
  if (!h?.platform) return String(u || '').match(/\(([^)]*)\)/)?.[1] || 'not known'; const v = h.platformVersion, n = parseInt(v), name = h.platform !== 'Windows' ? some(h.platform, v).join(' ') : v === undefined ? 'Windows' : n >= 13 ? 'Windows 11' : n > 0 ? 'Windows 10' : 'Windows 8 or older';
  return some(name, h.model, some(h.architecture, h.bitness && `${h.bitness} bit`).join(' ')).join(', ');
};
// an error message without the address of the page or the names of folders: what is left says where in the game it happened
export const tidy = m => String(m ?? '').replace(/\b[a-z][\w+.-]*:\/\/[^\s)]*?((?::\d+){0,2})(?=[\s)]|$)/gi, 'page$1').replace(/(?:[A-Z]:)?[\\/](?:Users|home)[\\/][^\s):]+/gi, 'folder').replace(/\s+/g, ' ').trim().slice(0, 500);
// how a race ran, in one plain sentence
export const verdict = q => { if (!q?.s) return ''; const n = q.mean, still = q.long > 1 ? ` It stood still for ${q.long.toFixed(1)} s once.` : ''; return (n >= 50 ? 'The last race ran smoothly.' : n >= 28 ? 'The last race ran a little slowly.' : 'The last race ran very slowly.') + still; };

// the pictures of one race. real: how long each of them was on the screen, in seconds
export class Drive {
  constructor() { this.n = this.s = this.long = 0; this.low = Infinity; this.part = [0, 0]; }
  // true whenever a second is full
  add(real) { if (!(real > 0) || real > 30) return false; const p = this.part; this.n++; this.s += real; this.long = Math.max(this.long, real); p[0]++; p[1] += real; if (p[1] < 1) return false; this.low = Math.min(this.low, p[0] / p[1]); p[0] = p[1] = 0; return true; }
  get mean() { return this.s ? this.n / this.s : 0; }
  get worst() { return Math.min(this.low, this.mean); }
}

// the whole report. d: what has been gathered, see Report.gather; whatever is missing is left out
export function write(d) {
  const out = ['Rivermere GP report', some(d.wrote && `Written ${full(d.wrote)}`, d.game && `game from ${full(d.game)}`, d.how && `played ${d.how}`).join(', ')], part = (head, ...l) => out.push('', head, ...some(...l).map(t => '  ' + t)), L = d.load || {}, P = d.programs || {}, R = d.race, q = R?.drive;
  part('This computer', `Browser: ${d.browser || 'not known'}`, `System: ${d.system || 'not known'}`, d.chipless ? 'Graphics chip: none at work, the browser draws without it' : `Graphics chip: ${chipName(d.chip) || 'not known'}`, d.chip && `In full: ${d.chip}`, some(d.cores && `Processor cores: ${d.cores}`, d.memory && `memory: ${d.memory} GB${d.memory >= 8 ? ' or more' : ''}`).join(', '), some(d.window && `Window: ${by(...d.window)}`, d.screen && `screen: ${by(...d.screen)}`, d.ratio && `pixel ratio: ${+d.ratio.toFixed(2)}`).join(', '), some(d.largest && `Largest picture: ${d.largest}`, P.beside !== undefined && `programs beside the page: ${P.beside ? 'yes' : 'no'}`).join(', '));
  part('Loading', L.done ? `Menu after ${sec(L.done)}` : `Not finished after ${sec(L.now || 0)}, now at "${L.stages?.at(-1)?.[0] || 'the beginning'}"`, L.page && `The page itself had arrived after ${sec(L.page)}`, `Longest standstill: ${sec(L.long || 0)}, all together: ${sec(L.all || 0)}`, L.stages?.length && L.stages.filter(s => s[1] >= 50).map(([t, ms]) => `${t}: ${sec(ms)}`).join(', '), L.hidden > 500 && `Out of sight for ${sec(L.hidden)}`);
  part('Graphics programs', `Made: ${P.made ?? 'not known'}`, `Waited for them: ${sec(P.front || 0)} behind the loading screen, ${sec(P.back || 0)} in the background`);
  if (!R) part('Last race', 'None on this visit'); else part('Last race', [R.place, R.mode, R.cars > 1 ? `${R.cars} cars` : 'alone'].filter(Boolean).join(', '), `To the grid: ${sec(R.trip || 0)}`, R.detail && `Detail: ${R.detail}, chosen by the ${R.picked ? 'player' : 'game'}. Resolution: ${R.lines ? `${R.lines} lines` : 'automatic'}, ${R.steady ? 'smaller when it has to be' : 'never smaller'}`, R.size && `Drawn at ${by(R.size.w, R.size.h)} for a picture of ${by(R.size.W, R.size.H)}`, R.took && `One picture took ${Math.round(R.took * 1000)} ms when it was measured`, q?.s ? `Pictures a second: ${q.mean.toFixed(0)}, in the worst second ${q.worst.toFixed(0)}, over ${q.s.toFixed(0)} s` : 'Not driven yet', q?.s && `Longest standstill: ${q.long.toFixed(2)} s`);
  part('Trouble', `Graphics resets: ${d.resets ? `${d.resets.n}, the last one ${Math.max(0, Math.round((d.wrote - d.resets.t) / 6e4))} minutes ago` : 'none'}`, ...(d.errors?.length ? ['Errors:', ...d.errors.map(e => '  ' + e)] : ['Errors: none'])); return out.join('\n') + '\n';
}

// ---- the gathering
const BEAT = 250, SENT = 'Copied. Paste it into a message to the person who shared the game with you.';
class Report {
  constructor() { this.load = { stages: [], long: 0, all: 0, hidden: 0, done: 0 }; this.errors = []; this.front = this.back = 0; this.race = this.view = this.save = null; }
  // begins with the page itself, before anything else of the game
  start() {
    const D = document, L = D.getElementById('load'), T = D.getElementById('loadT'), Q = this.load; if (!L || window.shell) return this; Q.page = performance.getEntriesByType?.('navigation')[0]?.responseEnd || 0; navigator.userAgentData?.getHighEntropyValues(['platformVersion', 'architecture', 'bitness', 'model', 'fullVersionList']).then(h => { this.hints = h; }).catch(() => { /* the long name will do */ });
    // error messages: the last five different ones
    const note = (...a) => { const m = tidy(a.map(q => q?.stack || String(q)).join(' ')); if (!m || this.errors.includes(m)) return; this.errors.push(m); if (this.errors.length > 5) this.errors.shift(); }, was = console.error; console.error = (...a) => { note(...a); was.apply(console, a); }; addEventListener('error', e => note(e.error || e.message)); addEventListener('unhandledrejection', e => note(e.reason));
    // the steps of the loading screen and how long each of them took, until the menu is there
    let since = 0; const step = () => { if (Q.done) return; const t = now(), s = Q.stages, last = s.at(-1); if (last) last[1] += t - since; since = t; if (L.classList.contains('gone')) Q.done = t; else if (last?.[0] !== T.textContent) s.push([T.textContent, 0]); }; step(); new MutationObserver(step).observe(T, { childList: true, characterData: true, subtree: true }); new MutationObserver(step).observe(L, { attributes: true, attributeFilter: ['class'] });
    // a heartbeat: when it comes late, the page stood still. A page out of sight is slowed down by the browser, so that does not count
    let last = now(), away = D.hidden; setInterval(() => { const t = now(), all = t - last, late = all - BEAT, off = away || D.hidden; last = t; away = D.hidden; if (!Q.done) { if (off) Q.hidden += all; else if (late > 100) { Q.long = Math.max(Q.long, late); Q.all += late; } } try { if (this.view?.warmth?.left) this[L.classList.contains('gone') ? 'back' : 'front'] += all; } catch { /* the chip is gone */ } }, BEAT);
    // when loading takes very long, style.css brings out this button: a stuck computer would be stuck here
    const b = D.getElementById('loadR'); b.onclick = () => this.copy(done => this.tell(b, done)); D.getElementById('repOk').onclick = () => D.getElementById('rep').close(); return this;
  }
  // the button says that it has worked, for a moment
  tell(b, done) { b.textContent = done ? 'Copied' : 'Copy a report'; clearTimeout(this.soon); this.soon = setTimeout(() => { b.textContent = 'Copy a report'; }, 4000); }
  watch(view, save) { this.view = view; this.save = save; }
  // a race is about to begin. ms: how long the way to the grid took, p: what was planned
  grid(ms, p) { this.race = { place: placeOf(p), mode: MODES[p.mode]?.name, cars: p.solo ? 1 : p.cars, trip: ms, drive: new Drive() }; this.look(); }
  frame(real) { if (this.race?.drive.add(real)) this.look(); }
  // how it is drawn just now
  look() { const v = this.view, R = this.race; Object.assign(R, { detail: v.q, size: v.drawn, took: v.took, picked: !!this.save.picked, steady: !!this.save.steady, lines: this.save.lines }); }
  gather() {
    const v = this.view, N = navigator, Q = this.load, gl = v?.r.getContext(), app = !!window.webkit?.messageHandlers?.rivermere, own = matchMedia('(display-mode: fullscreen), (display-mode: standalone), (display-mode: window-controls-overlay)').matches && !document.fullscreenElement, made = Date.parse(document.lastModified); /* a server that does not say it makes the browser answer with the time of the visit */
    return { wrote: Date.now(), game: performance.timeOrigin - made > 5000 ? made : 0, how: app ? 'in the Mac app' : own ? 'as an installed app' : location.protocol === 'file:' ? 'from a file' : 'in the browser', browser: browserName(N.userAgent, this.hints || N.userAgentData), system: systemName(N.userAgent, this.hints || N.userAgentData), chip: v?.chip, chipless: v?.chipless, cores: N.hardwareConcurrency, memory: N.deviceMemory, window: [innerWidth, innerHeight], screen: [screen.width, screen.height], ratio: devicePixelRatio, largest: gl?.getParameter(gl.MAX_TEXTURE_SIZE), load: { ...Q, now: now() }, programs: { made: v?.r.info.programs?.length, beside: v?.warmth?.beside, front: this.front, back: this.back }, race: this.race, resets: this.save?.hurt, errors: this.errors };
  }
  // onto the clipboard, or into a box to copy from by hand where the game is not allowed to do that. say: called with true when it is done
  async copy(say) {
    const D = document, t = write(this.gather()), from = D.activeElement; let done = false; try { await navigator.clipboard.writeText(t); done = true; } catch { const a = Object.assign(D.createElement('textarea'), { value: t }); ([...D.querySelectorAll('dialog[open]')].at(-1) || D.body).append(a); a.select(); try { done = D.execCommand('copy'); } catch { /* not allowed here */ } a.remove(); from?.focus?.(); }
    say(done); if (done) return; const box = D.getElementById('repBox'); box.value = t; D.getElementById('rep').showModal(); box.focus(); box.select();
  }
  // the lines in the graphics settings
  panel() {
    const $ = id => document.getElementById(id), hint = this.hint ||= $('repS').textContent, chip = chipName(this.view.chip); $('repS').textContent = hint; $('repS').classList.remove('done'); $('repT').textContent = this.view.chipless ? 'This browser is not using a graphics chip, so the game runs slowly.' : some(chip ? `Drawn by ${chip}.` : 'The browser does not name the graphics chip.', verdict(this.race?.drive)).join(' ');
    $('repGo').onclick = () => this.copy(done => { this.tell($('repGo'), done); $('repS').textContent = done ? SENT : hint; $('repS').classList.toggle('done', done); $('look').scrollTop = 1e4; });
  }
}
export const report = typeof document === 'undefined' ? null : new Report().start();
