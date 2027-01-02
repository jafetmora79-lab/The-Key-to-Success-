// The Windows version: the same game in a window of its own, with its files beside it and nothing fetched from the internet.
const { app, BrowserWindow, ipcMain, protocol, session } = require('electron');
const fs = require('node:fs'), path = require('node:path');

const ROOT = path.join(__dirname, 'game'), SMOKE = process.argv.includes('--smoke');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.woff2': 'font/woff2' };
protocol.registerSchemesAsPrivileged([{ scheme: 'game', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);
if (SMOKE) { app.setPath('userData', fs.mkdtempSync(path.join(app.getPath('temp'), 'key-smoke-'))); app.commandLine.appendSwitch('enable-unsafe-swiftshader'); }
app.commandLine.appendSwitch('disable-component-update');
app.commandLine.appendSwitch('force_high_performance_gpu');

let win;
function open() {
  win = new BrowserWindow({ width: 1366, height: 800, minWidth: 800, minHeight: 540, backgroundColor: '#05070a', title: 'The Key to Success', icon: path.join(__dirname, 'icon.png'), autoHideMenuBar: true, show: false, fullscreen: !SMOKE, webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false } });
  win.removeMenu();
  win.once('ready-to-show', () => win.show());
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('game://app/')) e.preventDefault(); });
  win.webContents.on('before-input-event', (e, k) => { if (k.type === 'keyDown' && (k.key === 'F11' || (k.key === 'Enter' && k.alt))) { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); } });
  win.loadURL('game://app/index.html');
  if (SMOKE) smoke();
}
// Started by the build to prove that the finished program runs: opens the game, starts it, takes a picture, and quits.
async function smoke() {
  const bad = [], out = process.env.SMOKE_OUT || app.getPath('temp');
  win.webContents.on('console-message', (e) => { if (e.level === 'error') bad.push(e.message); });
  const js = (code) => win.webContents.executeJavaScript(code, true), wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const until = async (code, ms) => { for (const t0 = Date.now(); Date.now() - t0 < ms; await wait(250)) if (await js(code).catch(() => false)) return; throw new Error(`never true: ${code}`); };
  const picture = async (name) => { for (let i = 0; ; i++) try { return fs.writeFileSync(path.join(out, name), (await win.webContents.capturePage()).toPNG()); } catch (e) { if (i > 8) throw e; await wait(500); } };
  let code = 0;
  try {
    await until("!document.getElementById('start').disabled", 90000); await wait(1500); await picture('title.png');
    await js("document.getElementById('start').click()"); await until("document.getElementById('film-text').textContent.length > 5", 30000); await wait(1500); await picture('intro.png');
    await js("document.getElementById('film-skip').click()"); await until("!document.getElementById('hud').hidden && document.getElementById('film').hidden", 60000); await wait(2000); await picture('room.png');
    if (!(await js("!!localStorage.getItem('key-to-success')"))) throw new Error('nothing was saved');
    if (bad.length) throw new Error(bad.join(' | '));
  } catch (e) { code = 1; fs.writeFileSync(path.join(out, 'error.txt'), String(e.stack || e)); await picture('error.png').catch(() => {}); }
  fs.writeFileSync(path.join(out, 'result.txt'), code ? 'failed' : 'ok'); app.exit(code);
}

if (!SMOKE && !app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(() => {
    session.defaultSession.setPermissionRequestHandler((_, what, done) => done(what === 'fullscreen'));
    // Only files of the game are ever served, and no request leaves the computer
    session.defaultSession.webRequest.onBeforeRequest((d, done) => done({ cancel: !/^(game|data|blob|devtools):/.test(d.url) }));
    protocol.handle('game', async (req) => {
      const file = path.normalize(path.join(ROOT, decodeURIComponent(new URL(req.url).pathname))), type = TYPES[path.extname(file)];
      if (!file.startsWith(ROOT + path.sep) || !type) return new Response('Not found', { status: 404 });
      try { return new Response(await fs.promises.readFile(file), { headers: { 'content-type': type } }); } catch { return new Response('Not found', { status: 404 }); }
    });
    ipcMain.on('quit', () => app.quit());
    open();
  });
  app.on('window-all-closed', () => app.quit());
}
