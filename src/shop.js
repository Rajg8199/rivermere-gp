// What can be bought for the player's own car, besides the upgrades in career.js. The things here change how the car looks, not how fast it is,
// and every one of them is really there: another shape, another paint or another light on the model. No page or graphics code here, so the tests can use it.
//
// TEAMS[MINE].look is how the model hears about it: { rims, rimC, front, rear, cover, mirrors, halo, finish, decal, decalC, helmet, visor, suit, exhaust, sparks }.
// Colours are written out as #rrggbb. A part that is missing there, or a car without any look at all, is as the factory made it.

// colours that some of the parts can have; the two of the car itself are filled in later
export const TINTS = { graphite: ['Graphite', '#2b2d32'], silver: ['Silver', '#c6cbd1'], gold: ['Gold', '#d8a33a'], bronze: ['Bronze', '#98613a'], white: ['White', '#f1f1ed'], black: ['Black', '#121316'], red: ['Red', '#d3161d'], main: ['Main colour', null], deep: ['Second colour', null] };
const VISORS = { dark: ['Dark', '#0a0d14'], gold: ['Gold', '#d9a02c'], blue: ['Blue', '#1f6fe0'], red: ['Red', '#d8262c'], silver: ['Silver', '#cfd6dd'] };
// view: how the car is shown while choosing, see VIEWS in garage.js. tints: the colours to choose from, free with the part; the first is the usual one.
// list: id, name, price in millions, a few words about it. The first of each list came with the car.
export const GEAR = {
  rims: { name: 'Wheels', view: 'wheel', tints: { from: TINTS, ids: ['graphite', 'silver', 'gold', 'bronze', 'white', 'red', 'main', 'deep'] }, list: [
    ['factory', 'Factory', 0, 'Dark open spokes'], ['blade', 'Five blades', 0.6, 'Five broad blades with a twist'], ['split', 'Split spokes', 0.8, 'Seven spokes that fork at the rim'], ['needle', 'Needles', 1, 'Twenty thin spokes'],
    ['mesh', 'Crossed mesh', 1.4, 'A net of crossed spokes, as on old racers'], ['retro', 'Seventies', 1.6, 'Four fat spokes and a deep polished lip'], ['turbo', 'Turbofan', 2.2, 'A fan that draws hot air off the brakes'], ['disc', 'Full cover', 2.6, 'Smooth covers with one bright stripe']] },
  front: { name: 'Front wing', view: 'nose', list: [
    ['factory', 'Factory', 0, 'Four elements, swept back'], ['arrow', 'Arrow', 1.2, 'Long tips that sweep back to a point'], ['razor', 'Razor', 1.4, 'Two thin blades and nothing more'], ['stack', 'Five-deck', 1.8, 'Five steep flaps and tall end plates'], ['canard', 'Canards', 2.2, 'Little wings on the end plates, horns on the nose']] },
  rear: { name: 'Rear wing', view: 'tail', list: [
    ['factory', 'Factory', 0, 'Deep, with end plates that lean in'], ['spoon', 'Spoon', 1.4, 'Deep in the middle, shallow at the tips'], ['razor', 'Razor', 1.6, 'One thin blade for long straights'], ['swan', 'Swan neck', 1.8, 'Hung from above on two curved arms'], ['stack', 'Triple-deck', 2.4, 'Three planes and slotted end plates']] },
  cover: { name: 'Engine cover', view: 'side', list: [
    ['factory', 'Factory', 0, 'A spine with a low fin'], ['bare', 'Bare spine', 0.4, 'No fin at all'], ['gills', 'Gills', 0.8, 'Open louvres that let the heat out'], ['shark', 'Shark fin', 1.2, 'A tall fin all the way to the wing'], ['twing', 'T-wing', 1.6, 'A small wing standing on the fin']] },
  mirrors: { name: 'Mirrors', view: 'cockpit', list: [
    ['factory', 'Factory', 0, 'Flat pods on two stays'], ['blade', 'Blades', 0.6, 'Wide and thin, with a winglet on top'], ['bullet', 'Bullets', 0.8, 'Round and polished, as on old racers']] },
  halo: { name: 'Halo', view: 'cockpit', list: [
    ['body', 'Main colour', 0, 'Painted like the car'], ['second', 'Second colour', 0.3, 'Painted in your second colour'], ['white', 'White', 0.3, 'Easy to see in any crowd'], ['carbon', 'Bare carbon', 0.5, 'The weave under clear lacquer'], ['chrome', 'Chrome', 1.2, 'Polished like a mirror'], ['gold', 'Gold leaf', 1.8, 'For those who win']] },
  finish: { name: 'Paint finish', view: 'quarter', list: [
    ['gloss', 'Gloss', 0, 'Deep clear lacquer'], ['satin', 'Satin', 1, 'Soft, with hardly a reflection'], ['flake', 'Metal flake', 1.6, 'Glitters when the light moves'], ['pearl', 'Pearl', 2.4, 'Changes colour as you walk round it'], ['chrome', 'Chrome', 3.5, 'A mirror on wheels']] },
  decal: { name: 'Decals', view: 'side', tints: { from: TINTS, ids: ['white', 'black', 'silver', 'gold', 'red', 'main', 'deep'] }, list: [
    ['none', 'None', 0, 'Just the paint'], ['stripes', 'Racing stripes', 0.4, 'Two stripes from nose to tail'], ['stars', 'Stars', 0.5, 'Scattered over the back'], ['check', 'Checkers', 0.6, 'The finishing flag on the side pods'], ['splash', 'Paint splash', 0.7, 'As if somebody threw a bucket'], ['teeth', 'Shark teeth', 0.9, 'A grin on the nose'], ['flames', 'Flames', 1, 'From the side pods to the tail']] },
  helmet: { name: 'Helmet', view: 'cockpit', tints: { from: VISORS, ids: ['dark', 'gold', 'blue', 'red', 'silver'], name: 'Visor' }, list: [
    ['factory', 'Team', 0, 'The colours of your team'], ['halves', 'Two halves', 0.2, 'One side in each colour'], ['rings', 'Rings', 0.2, 'Bands all the way round'], ['star', 'Star', 0.3, 'One big star on the crown'], ['check', 'Checkers', 0.3, 'A band of black and white'], ['bolt', 'Lightning', 0.4, 'A bolt down each side'], ['flames', 'Flames', 0.5, 'Fire from the visor back']] },
  suit: { name: 'Suit and gloves', view: 'cockpit', list: [
    ['team', 'Main colour', 0, 'As your team wears them'], ['second', 'Second colour', 0.2, 'In your second colour'], ['white', 'White', 0.2, 'Clean until the first pit stop'], ['black', 'Black', 0.2, 'Goes with everything'], ['silver', 'Silver', 0.4, 'As in the space age']] },
  exhaust: { name: 'Exhaust', view: 'tail', list: [
    ['factory', 'Steel pipe', 0, 'Plain and grey'], ['burnt', 'Burnt titanium', 0.7, 'Blue and violet from the heat'], ['twin', 'Twin pipes', 1.1, 'Two smaller pipes side by side'], ['flame', 'Flame tuned', 2.8, 'Spits fire when you lift or change gear']] },
  sparks: { name: 'Skid plates', view: 'tail', list: [
    ['factory', 'Titanium', 0, 'Orange sparks when the floor touches down'], ['white', 'Magnesium', 0.9, 'White-hot sparks'], ['green', 'Copper', 0.9, 'Green sparks'], ['blue', 'Zinc', 0.9, 'Blue sparks']] },
};
export const KINDS = Object.keys(GEAR), itemOf = (kind, id) => GEAR[kind].list.find(q => q[0] === id) || null, firstOf = kind => GEAR[kind].list[0][0];

// ---- what a car owns and wears. Everything is read through here, so cars saved before the garage had a shop simply have nothing in it yet
const wears = (ca, kind) => itemOf(kind, ca?.fit?.[kind]) ? ca.fit[kind] : firstOf(kind);
export const has = (ca, kind, id) => id === firstOf(kind) || !!ca?.own?.[kind]?.includes(id);
export const fitted = (ca, kind) => { const id = wears(ca, kind); return has(ca, kind, id) ? id : firstOf(kind); };
export const tintOf = (ca, kind) => { const t = GEAR[kind].tints; return !t ? null : t.ids.includes(ca?.tint?.[kind]) ? ca.tint[kind] : t.ids[0]; };
export const costOf = (ca, kind, id) => has(ca, kind, id) ? 0 : itemOf(kind, id)?.[2] ?? null;
const tenth = v => Math.round(v * 10) / 10;
// fits a part, and buys it first if need be. Says what happened: 'bought', 'fitted', or null when there is no such part or not enough money
export function take(ca, kind, id) {
  const cost = GEAR[kind] ? costOf(ca, kind, id) : null; if (cost === null || cost > ca.money + 1e-9) return null;
  if (cost) { ca.money = tenth(ca.money - cost); ((ca.own ||= {})[kind] ||= []).push(id); } (ca.fit ||= {})[kind] = id; return cost ? 'bought' : 'fitted';
}
export function tintIt(ca, kind, id) { const t = GEAR[kind]?.tints; if (!t?.ids.includes(id)) return false; (ca.tint ||= {})[kind] = id; return true; }
export const spentOn = ca => tenth(KINDS.reduce((a, k) => a + (ca?.own?.[k] || []).reduce((b, id) => b + (itemOf(k, id)?.[2] || 0), 0), 0));

// how the car looks, for the model. trying: parts that are only being looked at, { kind: id }, and colours, { kind + 'C': tint }
export function lookOf(ca, trying = {}) {
  const on = k => trying[k] ?? fitted(ca, k), own = { main: ca.main, deep: ca.deep }, shade = (k, map) => { const id = trying[k + 'C'] ?? tintOf(ca, k); return own[id] || map[id][1]; }, plain = { second: ca.deep, white: '#f1f1ed', black: '#16171a', silver: '#c6cbd1' }, o = {};
  for (const k of ['rims', 'front', 'rear', 'cover', 'mirrors', 'finish', 'decal', 'helmet', 'exhaust', 'sparks']) if (on(k) !== firstOf(k)) o[k] = on(k);
  if (o.rims || (trying.rimsC ?? tintOf(ca, 'rims')) !== GEAR.rims.tints.ids[0]) o.rimC = shade('rims', TINTS); if (o.decal) o.decalC = shade('decal', TINTS); if ((trying.helmetC ?? tintOf(ca, 'helmet')) !== 'dark') o.visor = shade('helmet', VISORS);
  const halo = on('halo'); if (halo !== 'body') o.halo = plain[halo] || halo; const suit = on('suit'); if (suit !== 'team') o.suit = plain[suit]; return Object.keys(o).length ? o : null;
}
export { VISORS };
