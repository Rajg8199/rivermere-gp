import { GEAR, KINDS } from './shop.js';
import { PARTS } from './career.js';
// The garage tab of the menu, where the player's own car is made quicker, dressed and painted.
// o: { save, store(), changed(): refresh the menu after money or parts have changed, refit(kinds, trying): show the car with these kinds of parts made again (see shop.js; trying: parts only looked at),
//   look(view): turn the car, found(): give a new team its name and colours, paint(): change them, drive(): race with this car }
export function setupWorkshop(o) {
  const open = () => { /* the tab was opened */ }, leave = () => { /* another tab was opened: put away what was only tried on */ }, fill = () => { /* money, parts or colours have changed */ };
  return { open, leave, fill };
}
export { GEAR, KINDS, PARTS };
