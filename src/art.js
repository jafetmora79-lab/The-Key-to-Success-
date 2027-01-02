// Every illustration in the interface is asked for here, by what it means and never by file name.
import { CATALOG } from './economy.js';

const ICONS = 'assets/ui/icons/';
// What the interface calls a thing -> the drawing of it
export const ICON_ART = {
  computer: 'computer', bag: 'briefcase', wrench: 'workbench', moon: 'night', mail: 'mail', undo: 'back', back: 'back', check: 'confirm', close: 'cancel', lock: 'locked', star: 'reputation',
  heat: 'heat', zoom: 'inspect', eye: 'inspect', gear: 'settings', menu: 'settings', coin: 'cash', key: 'key', file: 'file', crate: 'market', truck: 'market', bid: 'market', play: 'play', contract: 'briefcase', tree: 'workbench',
};
export const ICON_FILES = [...new Set(Object.values(ICON_ART))];
export const hasArt = (name) => name in ICON_ART;
export const artIcon = (name, size = 26) => `<img class="ico art" src="${ICONS}${ICON_ART[name]}.png" width="${size}" height="${size}" alt="" draggable="false">`;

// One illustration for each thing the supplier sells, by the id it has in the catalogue
export const STORE_ART = Object.fromEntries(CATALOG.map((c) => [c.id, `assets/store/${c.id}.png`]));
export const storePic = (id) => STORE_ART[id];
// What lies on the belt. The coarse file comes in the same roll as the fine one; the worn one was never for sale.
const FILE_ART = { worn: `${ICONS}file.png`, tri: 'tri', needle: 'needle', flat: 'flat', half: 'half', premium: 'premium', coarse: 'premium', rotary: 'rotary', assist: 'assist' };
export const toolPic = (kind) => STORE_ART[FILE_ART[kind]] || FILE_ART[kind];
// The shelves of the catalogue, by tier, in the order the supplier prints them
export const SHELVES = [[1, 'Hand tools'], [2, 'Workstation'], [3, 'Machinery'], [4, 'Business'], [5, 'Specialization'], [6, 'Expansion'], [7, 'Automotive'], [8, 'Automation']];
