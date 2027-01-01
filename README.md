# The Key to Success

A key-cutting booth in your browser. Take a customer's key, find the matching blank, clamp it in the vise, chisel marks and file the notches by hand. Spend what you earn on better tools, up to a key duplicator.

## Run it

You need [Node.js](https://nodejs.org) 18 or newer. There is nothing to install.

```bash
npm start
```

Open <http://localhost:8080>. The terminal also prints an address for a phone on the same Wi-Fi.

## Play

| Step | Mouse | Touch |
| --- | --- | --- |
| Take the key, choose a panel | Click | Tap |
| Turn a key over | Drag | Drag |
| Place the blank | Drag it to the jaws, or click it | Same |
| Tighten or open the vise | Drag around the T-handle, or click it a few times | Same |
| Mark | Click below each notch | Tap |
| File | Hold on a mark and rub up and down | Same |
| Look closer | Mouse wheel | **Look closer** button |
| Return to the normal view, or step back | Right-click | **Step back** button |

Let go of the file at any time to compare with the original above. Metal never grows back, but a spoiled blank only costs you a blank.

While you file, the tool thins out where it touches the key and the magnifier shows the same spot without the tool. The camera never moves during a stroke.

Progress saves itself in the browser. **Menu** has sound, switches for the see-through tool and the magnifier, a left-handed view, a shortcut that skips the optional steps, and a reset.

## Development

```bash
npm test
```

```bash
npm run simulate
```

`simulate` plays 600 rough careers and prints when each purchase becomes affordable.

- `test/gallery.html?show=keys` (or `vise`, `tools`, `work`, `machines`) shows models on their own.
- `http://localhost:8080/?dev` exposes `dev.grant({ money: 2000, rep: 50 })` in the browser console. `dev.jump({ type: 'larch', stage: 'file', tool: 'needle', done: 1 })` goes straight to a step. It only works on localhost.

### Where things are

| File | What it holds |
| --- | --- |
| `src/profile.js` | The height profile files cut into, every tool's bite, scoring |
| `src/economy.js`, `src/save.js` | Catalog, orders, grading, pay, reputation, saving |
| `src/dims.js` | Units: 1 world unit is 1 m, keys are modelled in 3 mm units, tools in mm |
| `src/keytypes.js`, `src/keys.js` | The twelve key families and their geometry |
| `src/vise.js`, `src/tools.js`, `src/machines.js` | Equipment models |
| `src/see.js`, `src/lens.js` | The see-through tool and the magnifier |
| `src/filing.js`, `src/powered.js` | What your hands do at each step |
| `src/main.js` | The order from customer to payment |

Three.js 0.188 (MIT) is included in `vendor/`. All models, textures and sounds are made in code, and every key pattern, name and brand is fictional.
