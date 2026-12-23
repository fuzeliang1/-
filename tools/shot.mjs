// 截圖工具。用法: node shot.mjs <輸出前綴> <腳本.js> [寬x高]
// 腳本是一段 async 函式內容，可用：shot(名稱)、sleep(毫秒)、run(在頁面執行的程式字串)、play({stage:'3-1'|null, at:公尺, zone, shell, bot:true})
import puppeteer from 'puppeteer-core'; import fs from 'fs'; import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const [, , out, script, size = '1280x720'] = process.argv, [w, h] = size.split('x').map(Number), here = path.dirname(fileURLToPath(import.meta.url));
const root = process.env.GAME || path.resolve(here, '..');
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=metal', '--allow-file-access-from-files', '--autoplay-policy=no-user-gesture-required', '--mute-audio', `--window-size=${w},${h}`], defaultViewport: { width: w, height: h, isMobile: h > w, hasTouch: h > w } });
const kill = setTimeout(() => { console.log('TIMEOUT'); b.close(); process.exit(1); }, 110000);
try {
  const p = await b.newPage(); const errs = new Set(); p.on('console', m => { if (['error', 'warn'].includes(m.type())) errs.add(m.type() + ': ' + m.text().slice(0, 600)); }); p.on('pageerror', e => errs.add('PAGEERR ' + (e.stack || e.message).slice(0, 700)));
  await p.evaluateOnNewDocument(s => { if (!localStorage.getItem('jieke.v1')) localStorage.setItem('jieke.v1', s); }, process.env.SAVE || JSON.stringify({ learned: true, runs: 3, pearls: 500 }));
  await p.goto(pathToFileURL(root + '/index.html').href); await p.addScriptTag({ path: here + '/bot.js' });
  await p.waitForFunction(() => G.game && G.game.state === 'title', { timeout: 60000 }).catch(() => errs.add('沒有進到標題畫面'));
  const sleep = ms => new Promise(r => setTimeout(r, ms)), shot = async n => { await p.screenshot({ path: `${out}-${n}.png` }); console.log(`${out}-${n}.png`); }, run = s => p.evaluate(s);
  // at：無畫面快轉到那個距離；bot：之後由自動駕駛操作
  const play = o => p.evaluate(o => { const g = G.game; g.stage = o.stage ? G.stage(o.stage) : null; g.tut = false; if (o.shell) { g.testShell = o.shell; } if (g.state !== 'title') g.toTitle(); g.stage = o.stage ? G.stage(o.stage) : null; g.newRun(); g.start(); g.orbit = 0; const r = g.run; if (o.shell) { r.shell = o.shell; r.hp = G.SHELLS[o.shell].hp || 1; g.crab.setShell(o.shell); }
    let n = 0; while (r.dist < (o.at || 0) && !r.dead && n++ < 2e4) { BOT.tick(r, 1 / 60); r.update(1 / 60); } r.events.length = 0; g.world.clear(); if (o.at) { g.waveAt = null; g.world.wave.visible = false; } g.world.setZone(r.zone, true); g.world.sync(r, true); g.yaw = g.crabYaw = r.seg.yaw;
    if (o.bot !== false && !g.botOn) { g.botOn = 1; const T = g.tick.bind(g); g.tick = d => { if (g.state === 'run' && g.botOn) BOT.tick(g.run, d); T(d); }; } return { dist: r.dist, dead: r.dead, s: r.s, items: r.seg.items.map(i => i.type + '@' + Math.round(i.s)), pads: r.seg.pads.map(i => i.type + '@' + Math.round(i.s)), obs: r.seg.obs.map(i => i.type + '@' + Math.round(i.s0)) }; }, o);
  const F = Object.getPrototypeOf(async function () {}).constructor; const res = await new F('shot', 'sleep', 'run', 'play', 'p', fs.readFileSync(script, 'utf8'))(shot, sleep, run, play, p); if (res !== undefined) console.log(JSON.stringify(res));
  console.log(errs.size ? [...errs].join('\n') : 'no console errors');
} finally { clearTimeout(kill); await b.close(); }
