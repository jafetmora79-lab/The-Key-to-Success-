# The Key to Success

<img src="assets/menu/logo.png" alt="The Key to Success" width="420">

A rented room in a tired city, a worn file, and an unread message. Clients write to an old computer and post their keys through your door. Cut copies by hand, buy better equipment, and decide how much you want to know about the people who pay you.

## Play it

- **Windows:** get the game from the [Releases page](https://github.com/jafetmora79-lab/The-Key-to-Success-/releases/latest). `The-Key-to-Success-Setup.exe` installs it. `The-Key-to-Success-Windows.zip` only needs extracting; then start `The Key to Success.exe`. F11 switches full screen. The program is not signed, so Windows may ask once whether you trust it.
- **In the browser:** <https://jafetmora79-lab.github.io/The-Key-to-Success-/>, once GitHub Pages is on (Settings, Pages, Deploy from a branch, `claude/sweet-ritchie-2sxujx`, `/ (root)`).

Each place keeps its own save. **Save a copy** and **Load a copy** in the settings carry a game from one to the other.

## Run it from the source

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

**A night** runs from 10 PM to 6 AM, which is ten minutes of play (twelve on the first). It waits for you: read, plan and buy, then press Start night. The clock stops for menus, reading, cutscenes, the first-time lessons and a hidden tab. At six you get 30 seconds to finish what is in your hands. Anything half done is kept for the next night. Going to bed early is fine and earns nothing.

**The job board** always has a few commissions to choose from, and fills itself as you take them. Each one shows the pay, the time it will take with your equipment, and whether a machine could do it. The mail is for people with something to say.

**Aims** are one or two small extras a night. Ignore them if you like. The account at the end of the night counts profit apart from equipment, because equipment stays.

**The end, and after:** the story closes when the Black Vault opens. Then you can switch to limitless mode: commissions never run out, there is no rent, and every rank pays 5% more and asks for a closer match.

**BlindBid** (level 4) sells locked containers unopened. Some are worth it and most are not. They are left outside your door: carry one in, unwrap it on the side table and solve its lock, which is different for each of the 18 kinds. Then sell, keep or display what was inside. The **Mystery Drop** ($100) is one sealed box with one unknown thing in it; its chances are on its page, and `node scripts/mystery.js` tests them.

**The service hatch** ($130, level 5) lets clients bring locked objects. The locks are invented puzzles. Forcing them works too, and costs you.

**The back room** ($600, level 5) is where the machines stand. Give a machine an ordinary order and it works while you do something else. A vehicle bench and an electronics bench bring the better-paid assembly jobs. The electronics are abstract puzzles and copy no real system.

**Lot 000, the Black Vault** is listed at $1,000,000 from level 4. Five marks, found in five commissions, each take $170,000 off. You can keep playing after it opens.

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

`simulate` has a casual, an average and an optimized player play the real rules until they own the vault, and prints income, levels and purchases by night. `node scripts/simulate.js 75 15` sets the most nights and the number of seeds. What is assumed about each player is at the top of the file; how long work takes is in `src/pace.js`. `node scripts/blindbid.js` shows what each container returns.

- `test/gallery.html?show=keys` (or `vise`, `tools`, `work`, `machines`) shows models on their own.
- `http://localhost:8080/?dev` exposes `dev.grant({ money: 2000, rep: 50 })` in the browser console. `dev.jump({ type: 'larch', stage: 'file', tool: 'needle', done: 1 })` goes straight to a step. It only works on localhost.

`npm run build` makes the Windows program in `desktop/dist`. On GitHub, every change to the game builds it again, runs it once on Windows and updates the Releases page.

### Where things are

| File | What it holds |
| --- | --- |
| `src/clients.js`, `src/story.js` | The 20 clients, 48 written commissions, letters and their conditions. Add entries here to add to the game |
| `src/jobs.js` | Offers, arrivals, payment, relationships, heat, follow-ups. No graphics |
| `src/economy.js`, `src/save.js` | Catalog, deliveries, grading, pay, reputation, saving and migration |
| `src/levels.js` | The 12 workshop levels, what each opens, and the goals panel |
| `src/balance.js`, `src/pace.js`, `src/aims.js` | Length of the night, how long work takes, and the small aims and round numbers |
| `src/keep.js` | Half-finished work, as it is saved |
| `src/os.js`, `src/apps.js`, `src/store.js` | The computer, its apps, and the equipment catalogue |
| `src/art.js`, `scripts/extract_assets.py` | Which illustration stands for what, and the script that cuts them out of `art/source` |
| `src/menuscene.js`, `src/inkmenu.js` | The desk behind the main menu, and the menu printed on the paper |
| `src/market.js`, `src/items.js`, `src/salvage.js`, `src/things.js`, `src/crates.js` | BlindBid, the containers, what is in them, and opening them |
| `src/line.js`, `src/annex.js`, `src/backroom.js` | The production line and the back room |
| `src/puzzles.js`, `src/boxlocks.js` | The rules and the looks of the 18 box locks |
| `src/delivery.js`, `src/carry.js`, `src/packing.js`, `src/layout.js` | Boxes at the door, carrying, wrapping, and where things lie inside |
| `src/tech.js`, `src/techbench.js`, `src/circuits.js`, `src/parts.js` | Vehicle and electronic products, their bench and test puzzles |
| `src/collection.js`, `src/cabinet.js` | The collection and its display cabinet |
| `src/vault.js`, `src/vaultroom.js` | The Black Vault and the ending |
| `src/apartment.js`, `src/pixel.js` | The room, and the low-resolution picture |
| `src/table.js`, `src/containers.js` | The hatch, visitors, locked objects, lock puzzles and contents |
| `src/profile.js` | The height profile files cut into, every tool's bite, scoring |
| `src/keytypes.js`, `src/keys.js` | The twelve key families and their geometry |
| `src/vise.js`, `src/tools.js`, `src/machines.js`, `src/equipment.js` | Equipment models and where they stand |
| `src/filing.js`, `src/powered.js`, `src/see.js`, `src/lens.js` | What your hands do, the see-through tool, the magnifier |
| `src/dims.js` | Units: 1 world unit is 1 m, keys are modelled in 3 mm units, tools in mm |
| `src/main.js` | Cameras, input and the order things happen in |

Three.js 0.188 (MIT) is included in `vendor/`. Fonts (OFL 1.1, see `assets/fonts/LICENSES.txt`) and the client portraits are in `assets/`. All models, textures and sounds are made in code, and every key pattern, name and brand is fictional.
