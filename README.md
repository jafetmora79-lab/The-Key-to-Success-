# The Key to Success

A 3D key-cutting booth sim for the browser. Three.js and plain JavaScript modules; every model, texture
and sound is made in code. About 2.3 MB in total and it makes no outside requests.

## Run it

With [Node.js](https://nodejs.org) 18 or newer there is nothing to install:

```bash
npm start
```

Open http://localhost:8080. To test touch, open the "Same Wi-Fi" address it prints on a phone or tablet.
Any static server works too, for example `python3 -m http.server 8080`. Opening `index.html` directly
from disk does not, because browsers block JavaScript modules there.

Run the filing and scoring tests with `npm test`.

## How to play (milestone 1)

1. Tap the key in the customer's hand.
2. Tap the wall panel whose blanks match its head and groove. A wrong pick costs $0.50.
3. Tap the blank to load it, then tap the red handle to clamp it.
4. Chisel a mark under each notch of the original, by eye.
5. Aim the file at a mark, hold, and rub up and down. Let go to compare. Drag sideways to steer off the mark.
6. Press Finished to hand it over, get scored and get paid.

## Where things are

| File | What it does |
| --- | --- |
| `src/profile.js` | The height profile the file lowers, plus scoring and pay. No 3D, unit tested. |
| `src/filing.js` | The feel of chiselling and filing. Tuning numbers are at the top. |
| `src/keytypes.js` | The three blank styles and their notch positions. |
| `src/keys.js`, `src/tools.js` | Key, file, chisel and press models. |
| `src/booth.js`, `src/customer.js` | The booth and the modular customer. |
| `src/main.js` | Lighting, input, and the order from greeting to payment. |
| `src/audio.js`, `src/ui.js`, `src/rig.js`, `src/shavings.js` | Sound, on-screen text, camera, metal shavings. |
| `vendor/` | Three.js r188 (MIT). |
