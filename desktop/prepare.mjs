// Copies the game next to the program: node prepare.mjs
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url)), root = join(here, '..'), out = join(here, 'game');
rmSync(out, { recursive: true, force: true }); mkdirSync(out);
for (const f of ['index.html', 'style.css', 'src', 'vendor', 'assets']) cpSync(join(root, f), join(out, f), { recursive: true });
writeFileSync(join(out, 'LICENSES.txt'), ['vendor/three.LICENSE', 'assets/fonts/LICENSES.txt'].map((f) => readFileSync(join(root, f), 'utf8')).join('\n\n'));
console.log('game files copied');
