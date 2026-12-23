// 用法: node bot-test.js <專案 js 資料夾> stages|endless [從第幾關] [到第幾關] [無盡模式跑幾公尺]
const path = require('path'), dir = process.argv[2]; globalThis.G = {};
for (const f of ['config', 'meta', 'track', 'run']) require(path.join(dir, f + '.js')); require('./bot.js');
const mode = process.argv[3], from = +(process.argv[4] || 0), to = +(process.argv[5] || 40);
function go(o, maxT, maxD) { const r = new G.Run(o), ev = {}; let t = 0; while (!r.dead && !(r.won && r.wonT > 2) && t < maxT && r.dist < maxD) { BOT.tick(r, 1 / 60); r.update(1 / 60); t += 1 / 60; for (const e of r.events) { ev[e.t] = (ev[e.t] || 0) + 1; if (e.t === 'break') (ev.why = ev.why || []).push(e.why + '@' + Math.round(r.dist)); if (e.t === 'die') ev.die = e.why + (e.o ? ':' + e.o.type : ''); } r.events.length = 0; } return { r, ev, t }; }
const show = (n, { r, ev, t }, st) => console.log(n.padEnd(5), r.won ? 'WIN ' : r.dead ? 'DEAD' : 'time', Math.round(r.dist) + 'm', t.toFixed(0) + 's', 'pearls', r.pearls, 'score', Math.round(r.score), 'x' + r.topMult, 'fever', r.fevers, 'spring', r.springs, 'surge', ev.surge | 0, 'stomp', r.stomps, 'near', r.near, 'perf', r.perfects, 'pow', r.powers, 'let', ev.letter | 0, 'word', r.words, 'chest', r.chests, 'brk', r.breaks, (ev.why || []).join(','), ev.die || '', st ? 'stars ' + G.judge(st, r).map(b => b ? '★' : '☆').join('') : '');
if (mode === 'stages') for (const s of G.STAGES.slice(from, to)) show(s.id, go({ stage: s, seed: s.seed }, 200, 1e9), s);
else for (let i = from; i < to; i++) show('#' + i, go({ seed: 100 + i }, 400, +(process.argv[6] || 4000)));
