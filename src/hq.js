import { TEAMS, MINE } from './spec.js';
import { CALENDAR } from './modes.js';
import { PARTS, STEPS, START, MATES, PAINTS, COLOURS, PRIZES, BONUS, purse, carOf, stepOf, price, buy, hire, found, register, teamTable, goalOf, cleanName } from './career.js';
import { seg, eventName } from './menu.js';
import { $, badge, ord } from './ui.js';
// The team's headquarters, where the prize money is spent, and the form in which a team gets its name and its colours.
export const cash = v => `${v < 0 ? '\u2212' : ''}$${Math.abs(v).toFixed(1)}M`;
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text !== undefined) e.textContent = text; if (cls) e.className = cls; return e; }, place = n => n + ord(n);
// what a race brought in and what it cost, as words and amounts
export const reportLines = (last, ca) => last.lines.map(([k, n, v, out]) => [{ you: `Your result, ${place(n)}`, mate: `${MATES.find(m => m.code === ca.mate)?.name || 'Your second car'}, ${out ? 'out of the race' : place(n)}`, sponsor: `The sponsor asked for ${n === 1 ? 'a win' : `${place(n)} or better`}`, wage: 'Wages for your second driver', repairs: 'Repairs' }[k], v]);
// o: { save, store, changed(): refresh the menu, repaint(): the car has new colours, picture(): the car as it looks now, from the front and the back, race(): go to the next round }
export function setupHQ(o) {
  const { save, store } = o; let draft = null, fresh = false, here = false, due = 0;
  const parts = () => $('hqP').replaceChildren(...Object.entries(PARTS).map(([k, p]) => {
    const ca = save.career, n = stepOf(ca, k), cost = price(ca, k), li = el('li'), nm = el('div'), pips = el('span', undefined, 'pips'), b = el('button', cost === null ? 'Finished' : cash(cost)), now = p.say(carOf({ [k]: n })); nm.append(el('b', p.name), el('span', cost === null ? now : `${now}, then ${p.brief(carOf({ [k]: n + 1 }))}`)); pips.setAttribute('role', 'img'); pips.setAttribute('aria-label', `Step ${n} of ${STEPS}`); for (let i = 0; i < STEPS; i++) pips.append(el('i', undefined, i < n ? 'on' : '')); b.type = 'button'; b.disabled = cost === null || cost > ca.money + 1e-9; b.setAttribute('aria-label', cost === null ? `${p.name} is finished` : `Improve ${p.name.toLowerCase()} for ${cash(cost)}`); b.title = p.about;
    b.onclick = () => { if (!buy(ca, k)) return; store(); fill(); o.changed(); const again = $('hqP').children[Object.keys(PARTS).indexOf(k)]?.querySelector('button'); (again?.disabled ? $('hqGo') : again)?.focus(); }; li.append(nm, pips, b); return li;
  }));
  const fill = () => {
    const ca = save.career, next = CALENDAR[ca.round], goal = goalOf(ca); $('hqN').textContent = ca.name; $('hqW').textContent = `Season ${ca.season}, round ${ca.round + 1} of ${CALENDAR.length}. The sponsor pays ${cash(BONUS)} for ${goal === 1 ? 'a win' : `${place(goal)} or better`}.`; $('hqM').textContent = cash(ca.money); parts();
    $('hqD').replaceChildren(...MATES.map(m => { const l = el('label'), i = el('input'), t = el('span'); i.type = 'radio'; i.name = 'mate'; i.value = m.code; i.checked = ca.mate === m.code; i.onchange = () => { hire(ca, m.code); store(); o.changed(); }; t.append(el('b', m.name), el('span', m.about)); l.append(i, t, el('em', `${cash(m.wage)} a race`)); return l; }));
    $('hqT').replaceChildren(...teamTable(ca).map(q => { const li = el('li', undefined, q.me ? 'me' : ''); li.append(el('span', q.pos), badge(TEAMS[q.team].ui), el('b', TEAMS[q.team].name), el('span', String(q.pts))); return li; }));
    const L = ca.last, line = ([a, v]) => { const li = el('li'); li.append(el('span', a), el('b', typeof v === 'number' ? cash(v) : v, v < 0 ? 'bad' : '')); return li; }; $('hqL').textContent = L ? 'The last race' : 'How a team earns money'; $('hqI').replaceChildren(...(L ? [...reportLines(L, ca), ['Together', L.sum]] : [['A win, for each car', PRIZES[0]], ['Tenth place', PRIZES[9]], ['Last place', PRIZES.at(-1)], ['When the sponsor is happy', BONUS]]).map(line)); $('hqGo').textContent = `Race the ${eventName(next.track)}`;
  };
  const open = () => { if (!save.career) return edit(true); fill(); if (!$('hq').open) $('hq').showModal(); };
  // ---- name and paint. The car in the picture is the real one, so every change is painted on it first
  const show = () => { if (due) return; due = setTimeout(() => { due = 0; if (!draft) return; register(draft); o.repaint(); const [a, b] = o.picture(); for (const [c, side] of [[a, 'front'], [b, 'back']]) { c.setAttribute('role', 'img'); c.setAttribute('aria-label', `Your car from the ${side}`); } $('tmPic').replaceChildren(a, b); }, 40); };
  const dots = (id, name, k) => seg(id, name, COLOURS.map(([n, c]) => { const s = el('span', n, 'vh'); return [c, s]; }), () => draft[k], v => { draft[k] = v; show(); }), tint = id => { for (const l of $(id).children) l.style.setProperty('--c', l.querySelector('input').value); };
  // garage: the car is wanted for the garage, not for a career, so everything stays where it is
  const edit = (neu, garage) => { fresh = neu; here = !!garage; draft = neu ? found({}) : { ...save.career }; $('tmH').textContent = !neu ? 'Name and paint' : here ? 'Your own car' : 'Found your team'; $('tmOk').textContent = !neu ? 'Save' : here ? 'Build this car' : 'Start the career'; $('tmName').value = neu ? '' : draft.name; $('tmNum').value = draft.num; dots('tmMain', 'tmMain', 'main'); dots('tmDeep', 'tmDeep', 'deep'); tint('tmMain'); tint('tmDeep'); seg('tmPaint', 'tmPaint', PAINTS, () => draft.paint, v => { draft.paint = v; show(); }); $('tmPic').replaceChildren(); $('team').showModal(); show(); };
  $('tmName').oninput = () => { draft.name = cleanName($('tmName').value) || 'My Team'; show(); }; $('tmNum').oninput = () => { draft.num = found({ num: $('tmNum').value }).num; show(); };
  const away = () => { clearTimeout(due); due = 0; draft = null; $('team').close(); register(save.career); if (save.career) o.repaint(); else TEAMS.length = Math.min(TEAMS.length, 10); o.changed(); };
  $('tmNo').onclick = away; $('team').addEventListener('cancel', e => { e.preventDefault(); away(); });
  $('tmOk').onclick = () => { const d = draft; d.name = cleanName($('tmName').value) || 'My Team'; if (fresh) { const old = save.career; d.cars = save.cars; d.money = Math.max(START, old ? purse(save) : START + purse(save)); if (old) for (const k of ['own', 'fit', 'tint']) d[k] = old[k] || {}; save.purse = 0; save.career = d; if (here) save.team = MINE; else save.mode = 'career'; } else for (const k of ['name', 'num', 'main', 'deep', 'paint']) save.career[k] = d[k]; store(); away(); if (!here) open(); };
  $('openHq').onclick = open; $('hqOk').onclick = () => $('hq').close(); $('hqPaint').onclick = () => { $('hq').close(); edit(false); }; $('hqGo').onclick = () => { $('hq').close(); o.race(); };
  // giving up a team is asked about first, on the same button
  let sure = 0; $('caNew').onclick = () => { if (!sure) { $('caNew').textContent = 'Press again to give up this team'; sure = setTimeout(() => { sure = 0; $('caNew').textContent = 'Start a new career'; }, 4000); return; } clearTimeout(sure); sure = 0; $('caNew').textContent = 'Start a new career'; edit(true); };
  return { open, edit };
}
