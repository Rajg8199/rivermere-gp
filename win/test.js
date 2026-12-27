// Runs inside the finished Windows app, see Rehearsal in App.cs: does the program around the game do everything the game expects from it?
// The graphics of a rented computer are worked out by its processor, so nothing here depends on speed.
const wait = ms => new Promise(r => setTimeout(r, ms)), until = async (f, s) => { const t = performance.now(); while (!f() && performance.now() - t < s * 1000) await wait(150); return !!f(); }, ask = w => chrome.webview.postMessage('test:' + w), $ = id => document.getElementById(id);
const out = [], check = (name, good, note = '') => { out.push(`${good ? 'ok  ' : 'FAIL'} ${name}${note === '' ? '' : `  (${note})`}`); console.log(out.at(-1)); }, clock = () => (performance.now() / 1000).toFixed(1) + ' s';
check('the page has the address that saved progress belongs to', location.origin === 'https://rivermere-gp.example', location.href);
check('the game opens', await until(() => window.GP && $('load').hidden && !GP.busy, 500), `${clock()}, ${$('loadT').textContent}`); if (!window.GP) throw new Error(out.join('\n'));
// waking the sound is the last thing the game does while it opens, and only inside an app
check('the sound begins by itself', await until(() => GP.snd.ac?.state === 'running', 300), `${GP.snd.ac?.state || 'nothing there'}, ${clock()}`);
if ($('plain')?.open) { ask('shot:slow'); await wait(3000); out.push(`     it says: ${$('plain').querySelector('p').textContent}`); $('plainOk').click(); check('the word about slow graphics can be put away', !$('plain').open); } const x = GP.view.r.getContext(), info = x.getExtension('WEBGL_debug_renderer_info'); out.push(`     graphics: ${info ? x.getParameter(info.UNMASKED_RENDERER_WEBGL) : 'unknown'}, detail ${GP.view.q}`);
check('it knows that it runs inside an app', !!window.webkit?.messageHandlers?.rivermere); await wait(1500); ask('shot:menu'); ask('state');
// progress survives: this page writes, the second run of this test reads
const before = localStorage.getItem('rivermere-test'); localStorage.setItem('rivermere-test', String(Date.now())); out.push(`     progress from an earlier start: ${before ? 'there' : 'none yet'}`);
// while the processor draws the garage by itself, a key takes seconds to arrive: so nothing is drawn during these checks
const drawing = GP.view.indoors; GP.view.indoors = () => {}; await wait(2500);
const size = () => `${innerWidth}x${innerHeight}`, small = size(); ask('key:{F11}'); const grew = await until(() => size() !== small, 60); check('F11 fills the whole screen', grew && innerWidth >= screen.width && innerHeight >= screen.height, `${small}, then ${size()} on ${screen.width}x${screen.height}`); ask('state'); await wait(900);
ask('key:%{ENTER}'); check('Alt and Enter goes back', grew && await until(() => size() === small, 60), size()); const here = location.href; ask('key:{F5}'); ask('key:^r'); ask('key:^w'); await wait(2500); check('the keys of a browser do nothing', location.href === here && performance.now() > 3000 && !!window.GP); GP.view.indoors = drawing;
// a race, begun the way a player does
Object.assign(GP.save, { cars: 8, cine: false }); GP.auto = true; const pressed = performance.now(); await (GP.begin || GP.start)(); check('a race begins', await until(() => GP.state === 'play' && GP.race.raceT > 0.5, 500), `on the grid after ${((performance.now() - pressed) / 1000).toFixed(1)} s, state ${GP.state}`); ask('shot:race'); ask('state'); check('the pointer is out of the way', document.documentElement.style.cursor === 'none', document.documentElement.style.cursor || 'visible');
// a photograph
const esc = () => document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape', bubbles: true })); esc(); await until(() => GP.state === 'pause', 20); $('pPhoto').click(); await until(() => GP.state === 'photo', 20); $('phSave').click(); check('a photograph arrives in Pictures', await until(() => /^Saved in Pictures/.test($('phDone').textContent), 500), $('phDone').textContent);
// a page of somebody else must not open in here
try { location.href = 'https://example.com/'; } catch { /* refused at once */ } await wait(1500); check('it never leaves the game', location.origin === 'https://rivermere-gp.example', location.href);
if (out.some(l => l.startsWith('FAIL'))) throw new Error(out.join('\n')); return out.join('\n');
