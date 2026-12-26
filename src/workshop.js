import { GEAR, KINDS, itemOf, fitted, has, tintOf, costOf, take, tintIt } from './shop.js';
import { PARTS, STEPS, carOf, stepOf, price, buy } from './career.js';
import { seg } from './menu.js';
import { cash } from './hq.js';
import { $ } from './ui.js';
// The garage tab of the menu, where the player's own car is made quicker, dressed and painted.
// o: { save, store(), changed(): refresh the menu after money or parts have changed, refit(kinds, trying): show the car with these kinds of parts made again (see shop.js; trying: parts only looked at),
//   look(view): turn the car, found(): give a new team its name and colours, paint(): change them, drive(): race with this car }
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text !== undefined) e.textContent = text; if (cls) e.className = cls; return e; }, all = (...n) => { const f = document.createDocumentFragment(); f.append(...n); return f; };
// small things are shown from closer by than the rest of the car, see CLOSE in garage.js
const NEAR = { mirrors: 'mirror', halo: 'halo', helmet: 'head', suit: 'head', exhaust: 'pipe' };
const UP = 'up', short = (cost, money) => Math.max(0.1, Math.round((cost - money) * 10) / 10);
export function setupWorkshop(o) {
  // at: what is open on the right, the upgrades or one kind of accessory; seen and tone: the accessory and the colour that are on the car just now, bought or not
  const { save, store } = o, ca = () => save.career, spin = $('spin'), home = spin.parentNode; let on = false, at = UP, seen = null, tone = null, due = 0;
  const own = () => { seen = at === UP ? null : fitted(ca(), at); tone = at === UP ? null : tintOf(ca(), at); };
  // what is only being tried on, or undefined when the car wears nothing but its own
  const trial = () => { if (at === UP || !ca()) return; const t = {}; if (seen !== fitted(ca(), at)) t[at] = seen; if (tone !== tintOf(ca(), at)) t[at + 'C'] = tone; return Object.keys(t).length ? t : undefined; };
  // the last of several quick choices is the one that is shown
  const show = () => { clearTimeout(due); due = setTimeout(() => { due = 0; if (on && at !== UP && ca()) o.refit([at], trial()); }, 40); };
  const putAway = () => { const was = trial(); if (!was) return; clearTimeout(due); due = 0; own(); o.refit([at]); }, face = () => o.look(at === UP ? 'quarter' : NEAR[at] || GEAR[at].view), say = t => { $('shS').textContent = t || ''; };
  const go = v => { putAway(); at = v; own(); say(); panel(); state(); face(); reveal(); };

  // what has been chosen is always in sight, even in a list that has to be scrolled
  const reveal = () => { $('shV').scrollTop = 0; for (const id of ['shG', 'shC']) $(id).querySelector('label:has(:checked)')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); };
  // ---- on the left: the money, and what can be worked on
  const groups = () => {
    const c = ca(), done = Object.keys(PARTS).reduce((n, k) => n + stepOf(c, k), 0), row = (name, what) => all(el('b', name), el('span', what)), here = document.activeElement?.closest?.('#shG') ? document.activeElement.value : null;
    seg('shG1', 'shG', [[UP, row('Upgrades', done ? `${done} of ${STEPS * Object.keys(PARTS).length}` : 'None yet')]], () => at, go); seg('shG2', 'shG', KINDS.map(k => [k, row(GEAR[k].name, itemOf(k, fitted(c, k))[1])]), () => at, go); if (here !== null) $('shG').querySelector(`input[value="${here}"]`)?.focus();
  };
  // ---- on the right: eight upgrades, or the choices for one kind of accessory with their colours
  const upgrade = k => { const p = PARTS[k], cost = price(ca(), k); if (!buy(ca(), k)) return cost === null ? say(`${p.name}: there is nothing left to improve.`) : say(`You need ${cash(short(cost, ca().money))} more for this step.`); store(); o.changed(); state(); say(`${p.name} improved. Now ${p.say(carOf(ca().parts))}.`); };
  const parts = () => $('shU').replaceChildren(...Object.entries(PARTS).map(([k, p]) => {
    const li = el('li'), words = el('div'), pips = el('span', undefined, 'pips'), b = el('button'); li.dataset.k = k; words.append(el('b', p.name), el('span', p.about)); pips.setAttribute('role', 'img'); for (let i = 0; i < STEPS; i++) pips.append(el('i')); b.type = 'button'; b.onclick = () => upgrade(k); li.append(words, b, el('span', undefined, 'n'), pips); return li;
  }));
  const goods = () => {
    const G = GEAR[at], t = G.tints; seg('shC', 'shC', G.list.map(([id, name, , few]) => { const w = el('span'); w.append(el('b', name), el('small', few)); return [id, all(w, el('em'))]; }), () => seen, v => { seen = v; say(); state(); show(); face(); });
    if (t) { seg('shKD', 'shK', t.ids.map(id => [id, el('span', t.from[id][0], 'vh')]), () => tone, v => { tone = v; say(); if (seen === fitted(ca(), at)) { tintIt(ca(), at, v); store(); o.refit([at]); o.changed(); } else show(); state(); }); for (const l of $('shKD').children) { const id = l.querySelector('input').value; l.style.setProperty('--c', t.from[id][1] || ca()[id]); } }
  };
  const panel = () => { const up = at === UP; $('shH').textContent = up ? 'Upgrades' : GEAR[at].name; $('shU').hidden = !up; $('shF').hidden = up; $('shA').hidden = up; if (up) parts(); else goods(); };
  // prices, steps and buttons as they stand now. Nothing is built again here, so the focus stays where it was
  const state = () => {
    const c = ca(); $('shN').textContent = c.name; $('shM').textContent = cash(c.money); groups(); if (at === UP) {
      for (const li of $('shU').children) { const k = li.dataset.k, p = PARTS[k], n = stepOf(c, k), cost = price(c, k), b = li.querySelector('button'), pips = li.querySelector('.pips'); li.querySelector('.n').textContent = cost === null ? p.say(carOf({ [k]: n })) : `${p.say(carOf({ [k]: n }))}, then ${p.brief(carOf({ [k]: n + 1 }))}`; [...pips.children].forEach((q, i) => q.classList.toggle('on', i < n)); pips.setAttribute('aria-label', `Step ${n} of ${STEPS}`);
        b.textContent = cost === null ? 'Finished' : cash(cost); b.setAttribute('aria-disabled', cost === null || cost > c.money + 1e-9); b.setAttribute('aria-label', cost === null ? `${p.name} is finished` : `Improve ${p.name.toLowerCase()} for ${cash(cost)}`); }
      $('shK').hidden = true; return;
    }
    const now = fitted(c, at), G = GEAR[at]; for (const l of $('shC').children) { const id = l.querySelector('input').value, e = l.querySelector('em'); e.textContent = id === now ? 'Fitted' : has(c, at, id) ? 'Yours' : cash(costOf(c, at, id)); e.className = id === now ? 'now' : has(c, at, id) ? 'got' : ''; }
    $('shK').hidden = !G.tints || seen === 'none'; if (G.tints) $('shKL').textContent = `${G.tints.name || 'Colour'}: ${G.tints.from[tone][0].toLowerCase()}`;
    const cost = costOf(c, at, seen), dear = cost > c.money + 1e-9, b = $('shB'); b.textContent = !trial() ? 'Fitted' : !cost ? 'Fit' : dear ? `You need ${cash(short(cost, c.money))} more` : `Buy for ${cash(cost)}`; b.setAttribute('aria-disabled', !trial() || dear); b.classList.toggle('go', !!trial() && !dear);
  };
  // buys or fits what is on the car just now
  const act = () => { if (at === UP || !trial()) return; const k = at, id = seen, t = tone, how = take(ca(), k, id); if (!how) return; if (GEAR[k].tints) tintIt(ca(), k, t); store(); clearTimeout(due); due = 0; o.refit([k]); o.changed(); own(); state(); say(how === 'bought' ? 'Bought. It is on the car now.' : 'It is on the car now.'); };

  // money, parts or colours have changed, or there is a team now
  const fill = () => { const c = ca(); $('shL').hidden = $('shR').hidden = !c; $('shNew').hidden = !!c; if (!c) return; if (at !== UP && !trial()) own(); panel(); state(); reveal(); };
  const open = () => { on = true; $('pane-garage').insertBefore(spin, $('shR')); own0(); fill(); if (ca()) setTimeout(() => { if (on) face(); }); }, own0 = () => { if (ca()) own(); };
  const leave = () => { if (!on) return; putAway(); on = false; clearTimeout(due); due = 0; home.insertBefore(spin, home.querySelector('.side.r')); };
  // a race begins: what was only being looked at stays behind
  const rest = () => { if (!on || !trial()) return; putAway(); fill(); };
  $('shB').onclick = act; $('shP').onclick = () => { putAway(); state(); o.paint(); }; $('shD').onclick = () => { putAway(); o.drive(); }; $('shGo').onclick = () => o.found(); for (const id of ['team', 'hq']) $(id).addEventListener('close', () => { if (on) { own0(); fill(); } });
  // Enter would start a race from here. On an accessory it does what the button says, on a group it moves on to its choices
  $('pane-garage').addEventListener('keydown', e => { if (e.key !== 'Enter' || !e.target.matches('input')) return; e.preventDefault(); if (e.target.name === 'shG') (at === UP ? $('shU').querySelector('button') : $('shC').querySelector('input:checked'))?.focus(); else act(); });
  return { open, leave, fill, rest };
}
export { GEAR, KINDS, PARTS };
