// Rivermere GP, the website. Everything can be read and downloaded without this file; it adds what moves.
const $ = (s, e = document) => e.querySelector(s), all = (s, e = document) => [...e.querySelectorAll(s)], root = document.documentElement;
const still = matchMedia('(prefers-reduced-motion: reduce)'), frugal = !!navigator.connection?.saveData, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
// runs once, as soon as something is about to come into view. near: how many screens ahead
const before = (el, near, run) => { const o = new IntersectionObserver(l => { if (l.some(e => e.isIntersecting)) { o.disconnect(); run(); } }, { rootMargin: `${near * 100}% 0px` }); o.observe(el); };
const visible = (el, tell, part = 0.2) => new IntersectionObserver(l => tell(l.at(-1).isIntersecting), { threshold: part }).observe(el);
// a picture that is missing gives way to another one, or leaves dark ground instead of a broken frame
for (const i of all('img')) i.addEventListener('error', () => { if (i.dataset.else) { i.src = i.dataset.else; i.alt = ''; delete i.dataset.else; } else i.style.visibility = 'hidden'; });

// a friend's lap that is opened while this page is there already
addEventListener('hashchange', () => { if (/[#&]c=/.test(location.hash)) location.replace('play/' + location.search + location.hash); });

// ---- the visitor's own system comes first
const ready = root.dataset.apps === 'ready', os = (() => { const p = navigator.userAgentData?.platform || navigator.platform || '', a = navigator.userAgent; return /android|iphone|ipad|ipod/i.test(a) || (/mac/i.test(p) && navigator.maxTouchPoints > 1) ? 'phone' : /win/i.test(p) ? 'windows' : /mac/i.test(p) ? 'mac' : 'browser'; })();
{
  // until the apps can be downloaded, playing in the browser is what a computer can do right away: it goes first, and the visitor's own system second
  const mine = $(`[data-way=${os}]`), own = ready || os === 'phone' ? mine : $('[data-way=browser]'), play = $('[data-act=play]'), get = $('[data-act=get]'), a = $('a.btn', own); mine.parentElement.prepend(mine); own.parentElement.prepend(own); own.classList.add('own'); a.classList.add('go');
  if (ready && (os === 'windows' || os === 'mac')) { get.href = a.href; get.textContent = os === 'mac' ? 'Download for Mac' : 'Download for Windows'; get.classList.add('go'); play.classList.remove('go'); play.before(get); }
  if (os === 'phone') { play.textContent = 'Play now'; get.textContent = 'Watch the film'; get.href = '#film'; } // the downloads are for computers
}

// ---- the film behind the titles: fetched after the page itself, stopped when nobody sees it, and never started for people who ask for less motion or fewer bytes
{
  const reel = $('.reel'), hold = $('.hold'), v = Object.assign(document.createElement('video'), { muted: true, loop: true, playsInline: true, preload: 'auto', tabIndex: -1 }); v.setAttribute('aria-hidden', 'true'); v.setAttribute('muted', ''); v.setAttribute('playsinline', '');
  let want = !still.matches && !frugal, seen = true;
  const sync = () => { hold.textContent = want ? 'Pause the film' : 'Play the film'; if (want && seen) { if (!v.src) { v.src = matchMedia('(max-width: 64rem) and (orientation: portrait)').matches ? 'media/hero-tall.mp4' : 'media/hero.mp4'; reel.append(v); } v.play().catch(() => {}); } else v.pause(); };
  // five red lights, one after another, for as long as the film needs to load, but never shorter than it takes to see them. Then they go out, and it starts
  const lights = $('.lights'), lamps = all('i', lights); let lit = 0, came = false; const light = () => { if (lit < lamps.length) { lamps[lit++].classList.add('on'); setTimeout(light, 260); } else if (came) go(); }, go = () => { if (lit < lamps.length || lights.classList.contains('out')) return; setTimeout(() => { for (const l of lamps) l.classList.remove('on'); lights.classList.add('out'); v.currentTime = 0; v.classList.add('on'); hold.hidden = false; setTimeout(() => lights.remove(), 1200); }, 420); };
  v.addEventListener('playing', () => { came = true; if (v.classList.contains('on')) return; if (lights.isConnected && !lights.hidden) go(); else { v.classList.add('on'); hold.hidden = false; } }); v.addEventListener('error', () => { v.remove(); lights.remove(); hold.hidden = true; }); hold.onclick = () => { want = !want; sync(); }; if (!want) hold.hidden = frugal;
  const begin = () => { sync(); visible($('.titles'), s => { seen = s; sync(); }, 0.1); }; if (want) { lights.hidden = false; setTimeout(light, 500); } if (document.readyState === 'complete') begin(); else addEventListener('load', begin, { once: true });
}

// ---- the film with sound: one button until it is pressed, the browser's own controls after that
{
  const v = $('.screen video'), b = $('.screen .btn'), src = $('source', v), start = () => { v.controls = true; b.hidden = true; v.play().catch(() => {}); v.focus({ preventScroll: true }); };
  // how quick the line is, in megabits a second, from what this page has loaded so far; the browser's own guess is worth nothing on a first visit
  const line = () => { let bits = 0, busy = 0, till = 0; for (const e of performance.getEntriesByType('resource').filter(q => q.encodedBodySize > 30000).sort((a, b) => a.responseStart - b.responseStart)) { bits += e.encodedBodySize * 8; busy += Math.max(0, e.responseEnd - Math.max(e.responseStart, till)); till = Math.max(till, e.responseEnd); } return busy > 40 ? bits / busy / 1000 : 99; };
  // phones and slow lines get a lighter copy of the film, half as large
  const pick = () => { if (!v.controls && (os === 'phone' || frugal || line() < 8)) { src.src = 'media/teaser-small.mp4'; v.load(); } before(v, 1, () => { v.preload = 'metadata'; }); }; if (document.readyState === 'complete') pick(); else addEventListener('load', pick, { once: true });
  v.controls = false; b.hidden = false; b.onclick = start; v.onclick = () => { if (!v.controls) start(); };
  // without the film its poster stays, as a picture, and without that one the picture of the titles
  src.addEventListener('error', () => { b.hidden = true; v.controls = false; v.onclick = null; v.setAttribute('aria-label', 'A picture from the game'); const p = new Image(); p.onerror = () => { v.poster = 'media/hero.webp'; }; p.src = v.poster; });
  visible(v, s => { if (!s && !v.paused && !document.fullscreenElement && !document.pictureInPictureElement) v.pause(); }, 0.05);
}

// ---- the car: 48 pictures of one turn. The page turns it while it is scrolled, the hand turns it further
{
  const N = 48, car = $('.car'), spin = $('.spin'), first = $('img', spin), cv = Object.assign(document.createElement('canvas'), { width: 1600, height: 900 }), g = cv.getContext('2d', { alpha: false }), pics = Array(N).fill(null), parts = all('.parts li'), turn = $('.turn');
  // from where each part can be seen, in degrees round the car, as [middle, how far to either side]: 0 is the nose, 180 the rear wing
  const SEEN = [[[0, 100]], [[0, 115]], [[0, 135]], [[0, 130]], [[0, 65]], [[90, 65], [270, 65]], [[180, 140]], [[180, 125]], [[180, 40]], [[180, 32]], [[0, 180]], [[0, 180]]], FROM = 30, WAY = -1;
  // the pictures begin with the nose turned a little to one side, and the car turns the other way round than the angles are counted
  let base = 0, hand = 0, speed = 0, shown = -1, at = 0, on = false, grip = null;
  const near = f => { for (let d = 0; d < N / 2; d++) for (const k of [f + d, f - d]) { const i = ((k % N) + N) % N; if (pics[i]) return i; } return -1; };
  const draw = () => { const f = ((Math.round(at) % N) + N) % N, i = near(f); if (i < 0) return; if (i !== shown) { shown = i; g.drawImage(pics[i], 0, 0, 1600, 900); } const a = ((FROM + WAY * f / N * 360) % 360 + 360) % 360; parts.forEach((p, k) => p.classList.toggle('on', SEEN[k].some(([m, w]) => Math.abs((a - m + 540) % 360 - 180) <= w))); };
  const loop = () => { if (!on) return; hand += speed; speed *= 0.94; if (Math.abs(speed) < 0.002) speed = 0; at += (base + hand - at) * 0.16; if (Math.abs(base + hand - at) < 0.02) at = base + hand; draw(); requestAnimationFrame(loop); };
  const scrolled = () => { const r = car.getBoundingClientRect(), way = r.height - innerHeight; base = way > 40 ? clamp(-r.top / way, 0, 1) * N * 0.92 : 0; };
  const load = i => new Promise(done => { const p = new Image(); p.onload = () => p.decode().catch(() => {}).then(() => { pics[i] = p; if (on) draw(); done(true); }); p.onerror = () => done(false); p.src = `media/spin/${String(i).padStart(2, '0')}.webp`; });
  before(car, 0.5, async () => {
    if (!await load(0)) { parts.forEach(p => p.classList.add('on')); first.src = 'media/shots/garage.webp'; first.style.visibility = ''; car.style.height = 'auto'; return; }
    spin.append(cv); draw(); turn.hidden = false; const order = []; for (const s of [8, 4, 2, 1]) for (let i = 0; i < N; i += s) if (i && !order.includes(i)) order.push(i); if (frugal) order.length = 12; for (let i = 0; i < order.length; i += 4) await Promise.all(order.slice(i, i + 4).map(load));
  });
  visible(car, s => { if (s && !on) { on = true; scrolled(); loop(); } on = s; }, 0); addEventListener('scroll', scrolled, { passive: true }); addEventListener('resize', scrolled);
  cv.addEventListener('pointerdown', e => { grip = [e.clientX, hand, e.clientX, performance.now()]; speed = 0; cv.setPointerCapture(e.pointerId); }); cv.addEventListener('pointermove', e => { if (!grip) return; hand = grip[1] - (e.clientX - grip[0]) / cv.clientWidth * N * 0.9; const t = performance.now(); if (t > grip[3]) speed = clamp(-(e.clientX - grip[2]) / cv.clientWidth * N * 0.9 / Math.max(1, (t - grip[3]) / 16), -1.2, 1.2); grip[2] = e.clientX; grip[3] = t; });
  for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, () => { if (grip && performance.now() - grip[3] > 80) speed = 0; grip = null; }); all('button', turn).forEach((b, i) => { b.onclick = () => { speed = 0; hand += i ? N / 8 : -N / 8; }; });
}

// ---- the circuits: one open at a time, also in browsers that do not know that by themselves. Their pictures are fetched when the reader comes near, so that none has to be waited for
if (!frugal) before($('.places'), 0.75, () => { for (const i of all('.places img')) i.loading = 'eager'; });
for (const d of all('.places details')) {
  const s = $('summary', d); let was = null; s.addEventListener('click', () => { was = s.getBoundingClientRect().top; });
  d.addEventListener('toggle', () => {
  if (!d.open) return; for (const o of all('.places details[open]')) if (o !== d) o.open = false;
  // the row that was pressed stays under the pointer, although the picture above it has gone. Then the page glides on, if that is needed to see the new picture whole
  if (was !== null) { scrollBy({ top: s.getBoundingClientRect().top - was, behavior: 'instant' }); was = null; const r = d.getBoundingClientRect(), more = Math.min(r.bottom + 24 - innerHeight, r.top - 84); if (more > 4) scrollBy({ top: more, behavior: still.matches ? 'instant' : 'smooth' }); } if (still.matches) return; const line = $('.view div svg', d), img = $('img', d);
  // a picture that is still on its way comes in when it has arrived
  const wipe = () => { img.style.opacity = ''; img.animate([{ clipPath: 'polygon(0 0, 0 0, -12.45% 100%, 0 100%)' }, { clipPath: 'polygon(0 0, 100% 0, 87.55% 100%, 0 100%)' }], { duration: 650, easing: 'cubic-bezier(.2,.8,.2,1)' }); }; if (img.complete && img.naturalWidth) wipe(); else { img.style.opacity = 0; img.loading = 'eager'; img.addEventListener('load', wipe, { once: true }); }
  line.animate([{ strokeDasharray: '1100', strokeDashoffset: '1100' }, { strokeDasharray: '1100', strokeDashoffset: '0' }], { duration: 1100, easing: 'cubic-bezier(.4,0,.2,1)' });
  });
}

// ---- the skies: the new one is wiped over the old one, with the same cut as everything else
{
  const box = $('.sky'), pics = Object.fromEntries(all('img', box).map(i => [i.dataset.sky, i])), radios = all('.skies input'); let now = radios.find(r => r.checked)?.value || 'day';
  before(box, 1, () => { for (const i of Object.values(pics)) i.loading = 'eager'; }); for (const [k, i] of Object.entries(pics)) i.addEventListener('error', () => { radios.find(r => r.value === k)?.closest('label').remove(); });
  for (const r of radios) r.addEventListener('change', () => { const a = pics[now], b = pics[r.value]; now = box.parentElement.dataset.now = r.value; if (still.matches || !b.animate) return; const w = box.clientWidth, h = box.clientHeight, s = h * 0.2493, cut = x => `polygon(-1px 0, ${x + s}px 0, ${x}px 100%, -1px 100%)`; for (const i of Object.values(pics)) i.style.cssText = ''; a.style.cssText = 'opacity:1;z-index:1'; b.style.cssText = 'opacity:1;z-index:2'; b.animate([{ clipPath: cut(-s) }, { clipPath: cut(w) }], { duration: 720, easing: 'cubic-bezier(.5,0,.15,1)' }).finished.then(() => { if (now === r.value) { a.style.cssText = ''; b.style.cssText = ''; } }, () => {}); });
}

// ---- the engines: one at a time. The number fills while it plays
{
  const list = all('.voice').map(e => [e, $('button', e), $('audio', e)]), hush = keep => { for (const [, , a] of list) if (a !== keep) a.pause(); };
  for (const [e, b, a] of list) { const show = () => { const on = !a.paused && !a.ended; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); if (!on) b.style.setProperty('--played', 0); }, fill = () => { if (a.paused || a.ended) return; b.style.setProperty('--played', a.duration ? a.currentTime / a.duration : 0); requestAnimationFrame(fill); }; b.onclick = () => { if (a.paused) { a.currentTime = 0; hush(a); a.play().catch(() => {}); } else a.pause(); }; a.onplay = () => { show(); fill(); }; a.onpause = a.onended = show; a.addEventListener('error', () => { b.disabled = true; }); before(e, 1, () => { a.preload = 'metadata'; }); visible(e, s => { if (!s) a.pause(); }, 0); }
}

// ---- reading this page is one lap: the clock starts with the first scroll and stops at the line, where the reader joins the rivals in the timing tower.
// Their times are the game's own, for a dry lap of Rivermere at the highest difficulty
{
  const RIVALS = [['CAS', 85.073, '#0b3fd6'], ['MOR', 85.173, '#d3161d'], ['REY', 85.340, '#0a6a45'], ['VOS', 85.507, '#0b3fd6'], ['ISH', 85.540, '#12a3dd'], ['HAD', 85.557, '#0a6a45'], ['EKL', 85.573, '#12a3dd'], ['SAL', 85.607, '#ffc60b'], ['DUA', 85.740, '#ff7a0a'], ['MAR', 85.790, '#eceeee'], ['KOW', 85.857, '#ffc60b'], ['FAR', 85.907, '#ff7a0a'], ['RAM', 85.990, '#eceeee'], ['BRA', 86.023, '#ff4f93'], ['NOV', 86.140, '#6a35d9'], ['WHI', 86.240, '#ff4f93'], ['DEL', 86.357, '#6a35d9'], ['OKA', 86.607, '#c3f000'], ['LIN', 87.040, '#c3f000']];
  // five rows: the front of the field, and the reader with whoever is next to them
  const rank = s => { const list = [...RIVALS, ['YOU', s, '']].sort((a, b) => a[1] - b[1]), me = list.findIndex(q => q[0] === 'YOU'), rows = me < 4 ? [0, 1, 2, 3, 4] : me === 19 ? [0, 1, 17, 18, 19] : [0, 1, me - 1, me, me + 1]; $('.tower').replaceChildren(...rows.map((n, i) => { const [code, t, c] = list[n], li = document.createElement('li'), b = document.createElement('b'), f = document.createElement('i'), k = document.createElement('span'), z = document.createElement('span'); b.textContent = n + 1; k.textContent = code; z.textContent = say(t, 3); li.style.setProperty('--i', i); if (n === me) li.className = 'me'; else f.style.setProperty('--team', c); if (i && n - rows[i - 1] > 1) li.classList.add('gap'); li.append(b, f, k, z); return li; })); };
  const lap = $('.lap'), done = $('.done', lap), dot = $('circle', lap), face = $('b', lap), end = $('.finish'), out = $('.clock'), long = done.getTotalLength(); let t0 = 0, time = 0; done.style.strokeDasharray = `0 ${long}`;
  const say = (s, n) => `${Math.floor(s / 60)}:${(s % 60).toFixed(n).padStart(3 + n, '0')}`, tick = () => { if (!t0 || time) return; face.textContent = say((performance.now() - t0) / 1000, 1); if (!still.matches) setTimeout(tick, 100); };
  const move = () => { const line = end.getBoundingClientRect().top + scrollY - innerHeight * 0.45, k = clamp(scrollY / Math.max(1, line), 0, 1), p = done.getPointAtLength(long * k); dot.setAttribute('cx', p.x); dot.setAttribute('cy', p.y); done.style.strokeDasharray = `${long * k} ${long}`; if (!t0 && scrollY > 8) { t0 = performance.now(); tick(); } if (!time && t0 && k >= 1) { time = (performance.now() - t0) / 1000; face.textContent = say(time, 1); if (time >= 1) { const b = $('b', out); b.textContent = say(time, 2); b.hidden = false; $('span', out).textContent = 'Your lap of this page, next to the rivals\u2019 times for Rivermere.'; rank(time); } } };
  let due = false; addEventListener('scroll', () => { if (!due) { due = true; requestAnimationFrame(() => { due = false; move(); }); } }, { passive: true }); addEventListener('resize', move); move();
}

// ---- title plates come in from the edge when their section does. All those of the car together: its screen stands still, so the lowest of them would never pass a line
if (!still.matches) for (const p of all('.pin h2, .pin > p, .parts, .turn, .skies .third > *, .sound h2')) { p.classList.add('late'); const pin = p.closest('.pin'), o = new IntersectionObserver(l => { if (l.some(e => e.isIntersecting)) { o.disconnect(); p.classList.add('in'); } }, pin ? { threshold: 0.4 } : { rootMargin: '0px 0px -12% 0px' }); o.observe(pin || p); }

// ---- where the reader is
{ const links = all('.bar nav a').filter(a => a.hash), o = new IntersectionObserver(l => { for (const e of l) if (e.isIntersecting) for (const a of links) a.hash === '#' + e.target.id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'); }, { rootMargin: '-45% 0px -50% 0px' }); for (const s of all('main > section')) o.observe(s); }
