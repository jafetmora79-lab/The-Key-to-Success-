// World scale: one Three.js unit is one metre.
// Every family of objects has its own modelling unit, so none of them can drag another's size around.
export const KEY = 0.003; // one key unit (the unit of the filing maths) is 3 mm: a 10-unit blade is 30 mm
export const MM = 0.001;  // tools, vise and machines are modelled in millimetres
export const MM_IN_KEY = MM / KEY; // for millimetre models parented to the key-unit work space

export const BENCH = { top: 0.9, depth: 0.65, back: -1.8 };
export const COUNTER = { top: 1.0, z: 0.9, depth: 0.6, width: 2.6 };

// Design targets in millimetres, checked by the tests against the real geometry.
export const TARGET_MM = {
  keyLength: [48, 65], keyHead: [16, 28.5], bladeLength: [25, 35], bladeWidth: [7, 10], keyThickness: [2, 3.2],
  viseLength: [160, 220], viseJaw: [45, 75], viseHeight: [80, 130],
  fileLength: [180, 260], fileHandle: [80, 110],
};
