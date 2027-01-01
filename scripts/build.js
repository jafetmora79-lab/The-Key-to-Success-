// Packs the whole game into one HTML file that runs from a double-click, and zips it for Windows.
// node scripts/build.js   ->  download/The-Key-to-Success-Windows.zip
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname, read = (f) => readFileSync(join(root, f)), data = (f, type) => `data:${type};base64,${read(f).toString('base64')}`;
const tmp = mkdtempSync(join(tmpdir(), 'key-')), js = join(tmp, 'game.js');
execFileSync('npx', ['--yes', 'esbuild@0.25.0', join(root, 'src/main.js'), '--bundle', '--minify', '--format=esm', '--charset=utf8', `--outfile=${js}`], { stdio: 'inherit' });
const portraits = Object.fromEntries(readdirSync(join(root, 'assets/portraits')).map((f) => [`assets/portraits/${f}`, data(`assets/portraits/${f}`, 'image/png')]));
const css = read('style.css').toString().replace(/url\((assets\/fonts\/[^)]+)\)/g, (_, f) => `url(${data(f, 'font/woff2')})`);
const code = readFileSync(js, 'utf8').replace(/<\/script/gi, '<\\/script');
const html = read('index.html').toString()
  .replace(/<meta name="claude:search"[^>]*>\n/, '')
  .replace('<link rel="stylesheet" href="style.css">', () => `<style>${css}</style>`)
  .replace('<script type="module" src="src/main.js"></script>', () => `<script>window.PACKED=${JSON.stringify(portraits)}</script>\n<script type="module">${code}</script>`);
const dir = join(tmp, 'The Key to Success'); mkdirSync(dir);
writeFileSync(join(dir, 'The Key to Success.html'), html);
writeFileSync(join(dir, 'READ ME.txt'), ['THE KEY TO SUCCESS', '', '1. Right-click the ZIP, choose "Extract All".', '2. Double-click "The Key to Success.html". It opens in your browser and needs no internet.', '', 'Press F11 for full screen.', 'Your progress is kept in that browser. Keep the file in the same folder, or the browser may start a new game.', 'Use Edge, Chrome or Firefox from the last two years.', '', 'Three.js is MIT licensed. The fonts are under the SIL Open Font License; see LICENSES.txt.', ''].join('\r\n'));
writeFileSync(join(dir, 'LICENSES.txt'), `${read('vendor/three.LICENSE')}\n\n${read('assets/fonts/LICENSES.txt')}`);
mkdirSync(join(root, 'download'), { recursive: true });
const zip = join(root, 'download/The-Key-to-Success-Windows.zip'); rmSync(zip, { force: true });
execFileSync('zip', ['-q', '-9', '-r', zip, 'The Key to Success'], { cwd: tmp });
rmSync(tmp, { recursive: true }); console.log(zip, `${Math.round(readFileSync(zip).length / 1024)} KB`);
