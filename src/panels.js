import { STYLES, SUITS } from './music.js';
import { ENGINES } from './engines.js';
import { CustomCar, vault } from './custom.js';
import { clamp } from './spec.js';
import { seg } from './menu.js';
import { $, num } from './ui.js';
import { setupKeys, bindings, keyName } from './keys.js';
import { report } from './report.js';
export const SOUND = { engine: 'v6', tone: 0, eng: 0.7, tunes: 0.7, fx: 0.7, amb: 0.7, style: 'auto' };
export const pieceFor = save => save.style === 'auto' ? SUITS[save.track] || 'dnb' : save.style; // 'auto': every circuit has its own piece
export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Controls and settings, sound and music, and loading your own car.
export function setupPanels({ save, store, snd, music, pv, view, inp, wake, mood, race, recar, keysAre, touch, easy }) {
  const pickS = (id, name, list, get, set) => seg(id, name, list, get, v => { set(v); store(); });
  // ---- the picture: how much is drawn, how finely, and what to do when the computer cannot keep up
  const by = (a, b) => `${num(a)} \u00d7 ${num(b)}`, picture = () => { view.modest = 0; view.quality(save.gfx, save.lines, save.steady); sayLook(); }, sayLook = () => {
    const d = view.drawn, w = Math.round(screen.width * devicePixelRatio), h = Math.round(screen.height * devicePixelRatio), more = d.W > w * 1.02;
    $('gfxT').textContent = { low: 'Fewer shadows and reflections, and no blades of grass. For older computers.', medium: 'Simpler shadows and less grass. Easy on a laptop battery.', high: 'Everything switched on.', ultra: 'The finest shadows, and far-away cars in full detail. For strong graphics chips.' }[detail()] + (save.picked ? '' : ' Chosen to suit this computer.');
    $('linesT').textContent = save.lines && view.modest ? 'Too much for this computer during a race, so the picture has about the size of your screen for now. The detail stays as it is.' : !save.lines ? 'As fine as your window can show. A strong graphics chip draws up to 4K by itself.' : save.lines === 2160 ? `Four times the points of Full HD. ${more ? `Your screen shows ${by(w, h)}, so you will see it as cleaner edges.` : 'Needs a strong graphics chip to stay quick.'}` : more ? `Your screen shows ${by(w, h)}, so the extra points give cleaner edges.` : 'Fewer points are quicker to draw.';
    $('steadyT').textContent = save.steady ? 'When the game cannot hold 60 frames per second, it draws the scene a little smaller for a moment. It returns to full size by itself.' : 'The scene is always drawn at full size, even when that makes the game slower.';
    const b = t => Object.assign(document.createElement('b'), { textContent: t }), full = d.w >= d.W - 2; $('drawn').replaceChildren('Picture ', b(by(d.W, d.H)), full ? ', drawn at full size.' : ', drawn at ', ...(full ? [] : [b(by(d.w, d.h)), ' and enlarged.']), ...(view.ran ? [' Last drive: ', b(`${Math.round(view.ran)} frames per second`), '.'] : []));
  };
  const detail = () => save.picked ? save.gfx : view.q, gfxPick = () => pickS('gfx', 'gfx', [['low', 'Low'], ['medium', 'Medium'], ['high', 'High'], ['ultra', 'Ultra']], detail, v => { save.gfx = v; save.picked = true; picture(); }); gfxPick(); // until the player chooses, the game picks the detail itself
  pickS('lines', 'lines', [[0, 'Automatic'], [1080, 'Full HD'], [1440, '1440p'], [2160, '4K']], () => save.lines, v => { save.lines = v; picture(); });
  pickS('steady', 'steady', [[true, 'On'], [false, 'Off']], () => save.steady, v => { save.steady = v; picture(); });
  pickS('smear', 'smear', [[true, 'On'], [false, 'Off']], () => save.smear, v => { save.smear = view.smear = v; });
  pickS('mirrors', 'mirrors', [[true, 'On'], [false, 'Off']], () => save.mirrors, v => { save.mirrors = view.mirrors.on = v; });
  $('sLook').onclick = () => { $('set').close(); gfxPick(); sayLook(); report.panel(); $('look').showModal(); }; $('lookOk').onclick = () => $('look').close();
  pickS('cine', 'cine', [[true, 'On'], [false, 'Off']], () => save.cine, v => { save.cine = v; });
  pickS('scSet', 'sc', [[true, 'On'], [false, 'Off']], () => save.safety, v => { save.safety = v; });
  pickS('radioSet', 'radio', [['voice', 'Voice'], ['text', 'Text only'], ['off', 'Off']], () => save.radio, v => { save.radio = v; });
  pickS('gearSet', 'gears', [[false, 'Automatic'], [true, 'Manual']], () => save.manual, v => { save.manual = v; race().manual = inp.manual = v; $('gMode').textContent = v ? 'rpm, manual' : 'rpm'; });
  $('gasF').hidden = !touch; pickS('gasSet', 'gas', [[true, 'Automatic'], [false, 'By hand']], () => save.easy, v => { save.easy = v; easy(v); });
  const helpText = () => { $('helpT').textContent = ['No assists at all, and jump starts are punished. Best with a controller.', 'The car holds its lane through bends and limits wheelspin. You steer, brake and pass.', 'Adds automatic braking. Good for a first race.'][save.help]; }; pickS('help', 'help', [[0, 'Off'], [1, 'Standard'], [2, 'Full']], () => save.help, v => { save.help = v; race().help = v; race().tc = v > 0; helpText(); }); helpText();
  const guide = () => pickS('guideSet', 'guide', [[2, 'Full line'], [1, 'Corners'], [0, 'Off']], () => save.guide, v => { save.guide = v; }); guide();
  // ---- the keys, as they are now
  const list = () => { const b = bindings(save.keys), n = (...l) => l.map(k => keyName(b[k][0], save.keyNames)).join(' '), arrows = ['gas', 'brake', 'left', 'right'].every(k => /^Arrow/.test(b[k][1] || '')), rows = [['Drive', `${n('gas', 'left', 'brake', 'right')}${arrows ? ' or arrow keys' : ''}`], ['Drift', `Hold ${n('drift')} and steer`], ['ERS boost', `Hold ${b.boost.every(c => /^Shift/.test(c || '')) ? 'Shift' : n('boost')}`], ['DRS wing', `${n('drs')}, when it lights up`], ['Change view', `${n('view')}, or hold ${n('back')} to look back`], ['Manual gears', `${n('down')} down, ${n('up')} up`], ['Pit stop', `${n('pit')}, then 1 to 5 for soft, medium, hard, inter, wet`], ['Back on track', n('reset')], ['Racing line', n('line')], ['Music, pause', `${n('music')}, Esc`], ['Skip a scene', 'Any key'], ['Controller', 'Triggers and left stick. A ERS, B drift, X DRS, Y view, LB and RB gears, D\u2011pad down to pit, left and right for the tyres']];
    $('keyList').replaceChildren(...rows.map(([a, t]) => { const d = document.createElement('div'), x = document.createElement('dt'), y = document.createElement('dd'); x.textContent = a; y.textContent = t; d.append(x, y); return d; })); keysAre(); };
  setupKeys({ save, store, inp, changed: list }); list();
  // ---- sound panel: every change is heard at once, on a car lapping out of sight
  const show = () => { const c = pv.on ? pv.car : null; $('pvR').style.transform = `scaleX(${c ? clamp((c.rpm - 3500) / 8500, 0, 1).toFixed(3) : 0})`; const t = c ? `Gear ${c.gear + 1}, ${Math.round(c.v * 3.6)} km/h` : 'Hear a flying lap'; if ($('pvT').textContent !== t) $('pvT').textContent = t; };
  const listen = () => { if (pv.on) return; wake(); pv.start(save.cam); music.mood('listen'); $('pvGo').textContent = 'Stop preview'; }, quiet = () => { if (!pv.on) return; pv.stop(); snd.hush(); music.mood(mood()); $('pvGo').textContent = 'Play preview'; show(); };
  const musText = () => { const p = music.piece; $('musT').textContent = music.state === 'failed' ? 'The music could not be prepared in this browser' : music.state === 'ready' ? `${save.style === 'auto' ? 'Each circuit has its own piece. Here it is ' : ''}${p.title}, written for this game in ${p.key} at ${p.bpm} beats per minute` : `Preparing ${p.title}`; }; music.onstate = musText;
  const LEVELS = [['eng', 'Engine loudness', v => snd.volume('eng', v)], ['tunes', 'Music loudness', v => music.volume(v)], ['fx', 'Tyres, wind and kerbs', v => { snd.volume('fx', v); pv.skid = 0.5; }], ['amb', 'Crowd, places and weather', v => { snd.volume('amb', v); snd.cheer(0.6); }]];
  const tuneIn = () => { for (const k of ['eng', 'fx', 'amb']) snd.volume(k, save[k]); snd.tone(save.tone); music.volume(save.tunes); };
  const fill = () => {
    const tone = () => { $('vTone').textContent = save.tone ? `${Math.round(Math.abs(save.tone) * 100)}% ${save.tone < 0 ? 'deeper' : 'brighter'}` : 'As designed'; }, about = () => { $('engT').textContent = ENGINES[save.engine].about; };
    pickS('engs', 'engine', Object.entries(ENGINES).map(([k, e]) => [k, e.name]), () => save.engine, v => { save.engine = v; about(); snd.engine(v); listen(); }); about();
    pickS('styles', 'style', [['auto', 'Fits the circuit'], ...Object.values(STYLES).map(s => [s.id, s.name])], () => save.style, v => { save.style = v; listen(); music.choose(pieceFor(save)); musText(); }); musText();
    $('oTone').value = save.tone; tone(); $('oTone').oninput = e => { save.tone = +e.target.value; tone(); snd.tone(save.tone); listen(); store(); };
    const rows = LEVELS.map(([k, name, set]) => { const l = document.createElement('label'), r = document.createElement('span'), o = document.createElement('output'), i = document.createElement('input'); i.type = 'range'; i.min = 0; i.max = 1; i.step = 0.05; i.id = 'o_' + k; i.value = save[k]; l.htmlFor = i.id; r.className = 'lv'; r.append(name, o); const say = () => { o.textContent = save[k] ? Math.round(save[k] * 100) + '%' : 'Off'; }; say(); i.oninput = () => { save[k] = +i.value; say(); listen(); set(save[k]); store(); }; l.append(r, i); return l; }); $('loudL').replaceChildren(rows[0], rows[2], rows[3]); $('loudR').replaceChildren(rows[1]);
  };
  const open = () => { if (!music.vol) music.volume(save.tunes); fill(); show(); $('sound').showModal(); }; $('openSnd').onclick = $('pSnd').onclick = open; $('sSnd').onclick = () => { $('set').close(); open(); }; $('sndOk').onclick = () => { quiet(); $('sound').close(); }; $('sound').addEventListener('close', quiet); $('pvGo').onclick = () => pv.on ? quiet() : listen();
  $('sndReset').onclick = () => { Object.assign(save, SOUND); store(); tuneIn(); snd.engine(save.engine); music.choose(pieceFor(save)); fill(); };
  $('openSet').onclick = $('pSet').onclick = () => $('set').showModal(); $('setOk').onclick = () => $('set').close();
  // ---- the player's own GLB car
  const say = (t, bad) => { $('ownT').textContent = t; $('ownT').className = bad ? 'bad' : ''; $('ownTurn').hidden = $('ownDrop').hidden = !view.own; }, info = () => { const o = view.own; say(`${o.name}: ${num(o.tris)} triangles. ${o.wheels ? 'Wheels found, so they will roll and steer.' : 'No separate wheels found, so they will not turn.'}${o.tris > 500000 ? ' This is a heavy model and may slow the game.' : ''}`); };
  const useOwn = async (data, name, turned, keep) => { try { view.own = await CustomCar.read(data, name, turned); if (keep) vault.put({ data, name, turned }); recar(); info(); } catch (e) { say(e.message, true); } };
  $('ownLoad').onclick = () => $('ownFile').click(); $('ownFile').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; if (f.size > 80e6) { say('That file is over 80 MB. Try a lighter model.', true); return; } say('Loading'); await useOwn(await f.arrayBuffer(), f.name.slice(0, 40), false, true); };
  $('ownTurn').onclick = async () => { const v = await vault.get(); view.own.turn(); if (v) vault.put({ ...v, turned: view.own.turned }); recar(); info(); }; $('ownDrop').onclick = () => { view.own = null; vault.clear(); recar(); say('Back to the team car.'); };
  vault.get().then(v => v?.data && useOwn(v.data, v.name, v.turned, false));
  return { quiet, show, tuneIn, useOwn, guide };
}
