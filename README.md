# The Key to Success

A rented room in a tired city, a worn file, and an unread message. Clients write to an old computer and post their keys through your door. Cut copies by hand, buy better equipment, and decide how much you want to know about the people who pay you.

## Run it

You need [Node.js](https://nodejs.org) 18 or newer. There is nothing to install.

```bash
npm start
```

Open <http://localhost:8080>. The terminal also prints an address for a phone on the same Wi-Fi.

## Play

| Step | Mouse | Touch |
| --- | --- | --- |
| Use the computer, door, envelopes, boxes and panels | Click them, or the buttons below | Tap |
| Turn a key over | Drag | Drag |
| Place the blank | Drag it to the jaws, or click it | Same |
| Tighten or open the vise | Drag around the T-handle, or click it a few times | Same |
| Mark | Click each notch in the key above, or the blank below it | Tap |
| File | Hold on a mark and rub up and down | Same |
| Look closer | Mouse wheel | **Look closer** button |
| Return to the normal view, step back, or leave the computer | Right-click | **Step back** or **LEAVE** |
| Lock plates | Drag the rings, click the pegs, press on the needle | Same |

**A job:** accept it in the inbox, collect the envelope at the door, find the blank, cut the copy, then seal both keys in the envelope and post it. Payment arrives by email. Orders from Ferrow Supply come in boxes by the door.

**The service hatch** ($360, after 11 jobs) lets clients bring locked objects. The locks are invented puzzles. Forcing them works too, and costs you.

**Heat** rises with suspicious jobs and with what you keep or read. At four, the shadier clients stop writing until ordinary work cools it.

Let go of the file at any time to compare with the original above. Metal never grows back. **Start again** bins the blank, charges a few dollars and gives you a fresh one.

**Files** all cut the same shape, so none is ever the wrong one. They differ in speed and finish: flat or coarse to remove metal fast, needle for the last few strokes to leave it smooth, triangular or fine-cut for everything. Each button says what its file is for.

While you file, the tool thins out where it touches the key and the magnifier shows the same spot without the tool. The camera never moves during a stroke.

Progress saves itself in the browser. A save from the earlier mall version carries over, and the original is kept beside it. **Menu** has picture quality, four volumes, switches for the see-through tool and the magnifier, a left-handed view, a shortcut that skips the optional steps, and a reset.

## Development

```bash
npm test
```

```bash
npm run simulate
```

`simulate` plays a few hundred rough careers and prints when each purchase becomes affordable.

- `test/gallery.html?show=keys` (or `vise`, `tools`, `work`, `machines`) shows models on their own.
- `http://localhost:8080/?dev` exposes `dev.grant({ money: 2000, rep: 50 })` in the browser console. `dev.jump({ type: 'larch', stage: 'file', tool: 'needle', done: 1 })` goes straight to a step. It only works on localhost.

### Where things are

| File | What it holds |
| --- | --- |
| `src/clients.js`, `src/story.js` | The 20 clients, 48 written commissions, letters and their conditions. Add entries here to add to the game |
| `src/jobs.js` | Offers, arrivals, payment, relationships, heat, follow-ups. No graphics |
| `src/economy.js`, `src/save.js` | Catalog, deliveries, grading, pay, reputation, saving and migration |
| `src/os.js` | The computer's screens |
| `src/apartment.js`, `src/pixel.js` | The room, and the low-resolution picture |
| `src/table.js`, `src/containers.js` | The hatch, visitors, locked objects, lock puzzles and contents |
| `src/profile.js` | The height profile files cut into, every tool's bite, scoring |
| `src/keytypes.js`, `src/keys.js` | The twelve key families and their geometry |
| `src/vise.js`, `src/tools.js`, `src/machines.js`, `src/equipment.js` | Equipment models and where they stand |
| `src/filing.js`, `src/powered.js`, `src/see.js`, `src/lens.js` | What your hands do, the see-through tool, the magnifier |
| `src/dims.js` | Units: 1 world unit is 1 m, keys are modelled in 3 mm units, tools in mm |
| `src/main.js` | Cameras, input and the order things happen in |

Three.js 0.188 (MIT) is included in `vendor/`. Fonts (OFL 1.1, see `assets/fonts/LICENSES.txt`) and the client portraits are in `assets/`. All models, textures and sounds are made in code, and every key pattern, name and brand is fictional.
