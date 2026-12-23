'use strict';
/* 後四個海域的佈景、十六種新障礙物、三種新的殼。
   原則跟 models.js 一樣：頂點上色、共用材質；障礙物遠遠就要分得出「跳／滾／換道」。 */
(() => {
  const { T, TAU, clamp, canvas, uber, smooth, Build, sweep, skin, blade, lathe, vessel, stick, onSurface } = G.paint, M = G.models, { lump, growCoral, star } = M, CF = G.CFG;
  const sph = (r = 1, w = 12, h = 8) => new T.SphereGeometry(r, w, h);
  const dome = (r = 1, w = 14, h = 4, k = .5) => new T.SphereGeometry(r, w, h, 0, TAU, 0, Math.PI * k);
  const cyl = (a, b, h, s = 10, open = false, hs = 1) => new T.CylinderGeometry(a, b, h, s, hs, open);
  const box = (x, y, z) => new T.BoxGeometry(x, y, z), disc = (r, s = 12) => new T.CircleGeometry(r, s), tor = (R, r, a = 6, b = 20) => new T.TorusGeometry(R, r, a, b);
  const V = (x, y, z) => new T.Vector3(x, y, z), C = h => new T.Color(h), UP = V(0, 1, 0);
  const mix = (a, b, t) => new T.Color().lerpColors(a, b, clamp(t, 0, 1)), step = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t;
  const one = f => { const b = new Build(); f(b); return b.done(); };

  const K = Object.fromEntries(Object.entries({
    white: '#ffffff', cream: '#fff1d2', dark: '#241a22', gold: '#f2a818', goldD: '#8a4a0a', goldL: '#ffe07a', red: '#dc3418', redD: '#7d1410', jade: '#0f9a84', jadeL: '#7fe6c8',
    frost: '#dbeef6', iceD: '#0f57ac', iceM: '#2f9bd8', iceL: '#9fdcf2', orange: '#ff6a34', ob: '#17131f', obM: '#3d3346', obL: '#8b7f90', hot: '#c2300a', lava: '#ff4e0e', lavaL: '#ffd34a',
    pinkL: '#d65fc0', oct: '#450a30', octM: '#86134a', octL: '#b8346e',
  }).map(([k, v]) => [k, C(v)]));
  // 每個海域路面旁的「地」：雪、火山灰、石板、星塵
  const SNOW = ['#5f9fc4', '#d3e6ee'], CAP = ['#8fc0da', '#d9eaf1'], ASH = ['#1a1220', '#5a4654'], STONE = ['#8f7a55', '#dcc89c'], DUST = ['#24104f', '#6a3fb0'], SAND = ['#b08d5c', '#f0d6a2'];
  const mound = (b, c, x, y, z, p = [0, 0, 0], w = 16) => b.add(dome(1, w, 3), { p, s: [x, y, z], c });

  /* ───────── 小零件 ───────── */
  // 圓角方塊：冰磚、石座。每條邊只多一道斜面，靠平滑法線看起來圓潤
  const rbox = (x, y, z, e = .08) => {
    let g = new T.BoxGeometry(1, 1, 1, 3, 3, 3); const P = g.attributes.position, h = [x / 2, y / 2, z / 2];
    for (let i = 0; i < P.count; i++) { const a = [P.getX(i), P.getY(i), P.getZ(i)], d = a.map(v => Math.abs(v) > .4 ? Math.sign(v) : 0), l = Math.hypot(...d); P.setXYZ(i, ...a.map((v, k) => Math.sign(v) * (h[k] - e) + d[k] / l * e)); }
    g = g.toNonIndexed(); g.computeVertexNormals(); smooth(g); return g;
  };
  // 冰的顏色：底下深、上面淺，稜線結霜，朝上的面積雪
  const ice = (h, snow = 1) => (v, n) => mix(mix(mix(K.iceD, K.iceM, v.y / h + .62), K.iceL, step(.06, .34, 1 - Math.max(Math.abs(n.x), Math.abs(n.y), Math.abs(n.z))) * .85 + step(.1, .6, v.y / h) * .25), K.frost, step(.55, .9, n.y) * snow);
  // 角柱晶體：d 是生長方向；flat 才有俐落的切面
  const shard = (b, p, d, r, h, c, o = {}) => b.add(lathe(o.ice ? [[r, 0], [r * .8, h * .34], [r * .42, h * .74], [0, h]] : [[r * .78, 0], [r, h * .2], [r * .86, h * .72], [0, h]], o.n || 6), { m: stick(V(...p), V(...d).normalize(), 1, o.a || 0), flat: true, c, glow: o.glow, gloss: o.gloss ?? .55 });
  const berg = h => (v, n) => mix(mix(K.iceD, K.iceM, v.y / h * 1.7 + n.x * .22 + .12), K.frost, step(.5, 1.05, v.y / h + n.z * .12) * .85);
  // 玄武岩六角柱：柱頂淺、柱腳被岩漿映紅
  const basaltGeo = (r, h) => { const q = Math.min(.16, h * .3) - h / 2; return lathe([[r, -h / 2], [r * .98, q], [r * .92, h / 2 - r * .16], [r * .74, h / 2], [0, h / 2]], 6); };
  const basalt = (b, x, z, r, h, o = {}) => b.add(basaltGeo(r, h), { p: [x, h / 2, z], r: [o.rx || 0, o.a ?? .5, o.rz || 0], flat: true, c: (v, n) => n.y > .6 ? K.obL : v.y < .02 - h / 2 ? K.hot : mix(K.ob, K.obM, .55 + n.x * .45), glow: v => v.y < .02 - h / 2 ? .6 : 0, gloss: .25 });
  // 省面版的星星：十邊剛好一尖一凹
  const starLo = (b, p, r, s, c, glow = .15) => { const a = C(c), l = C('#ffe3a8'); b.add(sph(1, 10, 3), { p, r, s, glow, c: v => mix(a, l, v.y * 2.2 - .1), warp: v => { const q = Math.hypot(v.x, v.z), k = Math.cos(Math.atan2(v.z, v.x) * 5) > 0 ? 1 : .4; v.y *= .26 * (1.25 - q); v.x *= k; v.z *= k; } }); };
  // 斜紋橫桿：跟限高門的紅白桿同一個意思「這裡要低頭」，每個海域換一種顏色
  const cane = (b, y, A, B, o = {}) => { const L = o.L || 8.7, r = o.r || .12; for (let k = 0; k < 4; k++) b.add(new T.CylinderGeometry(r, r, L, 2, Math.ceil(L * 3), true, k * TAU / 4, TAU / 4), { p: [0, y, o.z || 0], r: [0, 0, Math.PI / 2], c: k % 2 ? B : A, glow: o.glow ?? .45, gloss: .3, warp: v => { const a = v.y * 2.4, x = v.x * Math.cos(a) - v.z * Math.sin(a); v.z = v.x * Math.sin(a) + v.z * Math.cos(a); v.x = x; } }); };
  // 三角旗／流蘇
  const cloth = (b, x, y, z, w, h, c, point) => { const g = new T.PlaneGeometry(w, h, 1, 2), P = g.attributes.position; if (point) for (let i = 0; i < P.count; i++) P.setX(i, P.getX(i) * (.5 + P.getY(i) / h)); g.translate(0, -h / 2, 0); b.add(g, { p: [x, y, z], c, two: true, glow: .2, sway: v => -v.y * .1 }); };
  const eye = (b, p, n, r, o = {}) => { const q = V(...n).normalize(), at = (d, s) => stick(V(...p).addScaledVector(q, d), q, s); b.add(sph(1, 12, 6), { m: at(0, [r, r * .4, r]), c: '#ffffff', gloss: .8 }).add(sph(1, 10, 5), { m: at(r * .24, [r * .62, r * .26, r * .66]), c: '#1b1226', gloss: 1 }).add(sph(r * .2, 6, 4), { p: V(...p).addScaledVector(q, r * .5).add(V(r * .22, r * .26, 0)).toArray(), c: '#ffffff', glow: 1 }); void o; };
  // 金元寶：船形、兩頭翹、中間一個圓肚子。lo 是佈景用的省面版
  const ingotGeo = (nu, lo) => { const R = lo ? [[0, -.3], [.55, -.3], [1, .22], [.62, .08], [.42, .32], [0, .44]] : [[0, -.32], [.48, -.32], [.6, -.27], [.8, -.02], [.98, .2], [1.02, .27], [.95, .29], [.72, .13], [.58, .1], [.52, .2], [.4, .35], [.2, .43], [0, .46]]; return skin((u, v) => { const [q, y] = R[Math.round(v * (R.length - 1))], a = u * TAU, c = Math.cos(a), k = step(.6, 1, q); return V(q * c * .72 * (1 + .12 * k * c * c), y + k * .34 * Math.pow(Math.abs(c), 2.6), q * Math.sin(a) * .47); }, nu, R.length - 1); };
  const goldC = (v, n) => mix(mix(K.goldD, K.gold, v.y * 1.4 + .6 + n.y * .4), K.goldL, step(.6, 1, n.y) * .5);
  // 琉璃瓦屋頂：一道道瓦壟，四角往上翹。w 寬、d 半深、h 高
  const roof = (b, p, w, d, h, o = {}) => {
    const N = o.n || 14, g = new T.PlaneGeometry(1, 1, N * 2, o.m || 4), P = g.attributes.position, A = C(o.a || '#e8a01c'), B = C(o.b || '#b8700f');
    for (let i = 0; i < P.count; i++) { const X = P.getX(i) * 2, t = .5 - P.getY(i); P.setXYZ(i, X * w / 2 * (1 + .07 * t), h * Math.pow(1 - t, 1.5) + h * .55 * Math.pow(Math.abs(X), 6) * (.35 + .65 * t), d * t); }
    g.computeVertexNormals();
    for (const r of [0, Math.PI]) b.add(g, { p, r: [0, r, 0], face: true, two: o.two, gloss: .5, c: (v, n, uv) => uv[1] < 1 / (o.m || 4) ? K.jade : (uv[0] * N * 2 | 0) & 1 ? A : B });
    const e = [p[0], p[1] + h, p[2]]; b.add(sweep([[-w * .52, h * .62, 0], [-w * .42, .06, 0], [0, 0, 0], [w * .42, .06, 0], [w * .52, h * .62, 0]], t => h * (.13 + .05 * Math.abs(t - .5)), o.k || 12, 6, 'end'), { p: e, c: '#d8341c', gloss: .5 });
    for (const s of [-1, 1]) b.add(sph(h * .17, 8, 6), { p: [p[0] + s * w * .52, p[1] + h * 1.68, p[2]], c: '#ffd34a', gloss: .5, glow: .3 });
  };
  // 紅燈籠
  const lantern = (b, p, s = 1, c = '#d8200c') => { const a = C(c), h = C('#ff9a3a'); b.add(sph(.34 * s, 10, 7), { p, s: [1, .86, 1], c: v => mix(h, a, Math.abs(v.y) / s * 3.6 + .25), glow: .9 }); for (const q of [1, -1]) b.add(cyl(.15 * s, .15 * s, .1 * s, 8), { p: [p[0], p[1] + q * .3 * s, p[2]], c: '#f2a818', glow: .3 }); b.add(cyl(.05 * s, .09 * s, .34 * s, 5), { p: [p[0], p[1] - .5 * s, p[2]], c: '#f2a818', sway: .03 }).add(cyl(.012, .012, .3 * s, 3, true), { p: [p[0], p[1] + .48 * s, p[2]], c: '#7d1410' }); };
  // 霓虹配色：底色深、飽和，發光時才有顏色，不會整片變白
  const N1 = ['#6d0750', '#e01f92', '#58d8e8'], N2 = ['#241088', '#5a48e8', '#ffc928'], N3 = ['#064a78', '#0fa8d0', '#d8f6ff'], BULB = ['#12b4d8', '#e8309c', '#f5b81e', '#6ccc34'];
  // 發光蘑菇：扁扁的傘、點點、菌褶
  const shroom = (b, x, z, r, h, A, B, dot, o = {}) => {
    const lo = o.lo, y = (o.y || 0) + h, a = C(A), t = C(B);
    b.add(sweep([[x + (o.dx || 0), o.y || 0, z], [x + (o.dx || 0) * .4, (o.y || 0) + h * .5, z], [x, y, z]], q => r * (.26 - .08 * q), lo ? 2 : 3, lo ? 5 : 7, false), { c: ['#4a2a98', '#b58ae0'], glow: .08 });
    b.add(lathe(lo ? [[0, .5], [.45, .43], [.83, .2], [1, 0], [.9, -.08], [.1, .02]] : [[0, .5], [.34, .46], [.64, .34], [.87, .16], [1, 0], [.96, -.08], [.8, -.07], [.1, .02]], lo ? r > .4 ? 10 : 8 : 16), { p: [x, y - .02, z], s: r, r: [(o.tx || 0), 0, (o.tz || 0)], c: v => v.y < -.05 ? K.pinkL : mix(t, a, v.y * 2.2), glow: v => v.y < -.05 ? .8 : .3, gloss: .5 });
    for (let i = 0; i < (o.dots ?? 6); i++) { const q = i * 2.4 + 1, k = .3 + (i % 3) * .24, n = V(Math.cos(q) * k, 1 - k * .5, Math.sin(q) * k).normalize(); b.add(dome(1, lo ? 5 : 6, lo ? 1 : 2), { p: [x + Math.cos(q) * k * r, y + r * (.49 - k * k * .42), z + Math.sin(q) * k * r], s: [r * .14, r * .08, r * .14], r: [n.z * .9, 0, -n.x * .9], c: dot, glow: 1.1 }); }
  };

  /* ───────── 新障礙：外觀對齊 track.js 的碰撞盒 ───────── */
  M.obstaclesMore = () => {
    const g = {}, R = G.rng(4321);

    /* 冰晶峽 */
    g.iceblock = [0, 1].map(k => one(b => { // 矮胖的冰磚，裡面凍著一條嚇一跳的魚
      mound(b, SNOW, 1.04, .15, .62); const s = k ? -1 : 1;
      for (const [x, z, w, h, r] of [[-.47 * s, 0, .92, .78, .1 * s], [.5 * s, .03, .82, .68, -.16 * s]]) { b.add(rbox(w, h, .82, .09), { p: [x, h / 2, z], r: [0, r, 0], c: ice(h), gloss: .75 }); mound(b, CAP, w * .44, .14, .36, [x, h - .02, z], 12); }
      b.add(rbox(.34, .32, .34, .05), { p: [.06 * s, .16, .52], r: [0, .5, 0], c: ice(.32), gloss: .75 });
      const x = -.47 * s; b.add(sph(1, 14, 9), { p: [x, .38, .42], s: [.25, .23, .24], c: v => mix(K.orange, C('#ffd9a0'), step(.1, -.5, v.y)), gloss: .5, glow: .12 }).add(sph(1, 8, 5), { p: [x, .29, .645], s: [.07, .055, .03], c: '#7d1410' });
      for (const q of [-1, 1]) eye(b, [x + q * .1, .45, .6], [q * .3, .1, 1], .085);
      star(b, [.5 * s, .74, .2], [.5, .3, 0], .27, '#ff5a3c');
    }));
    g.icicle = [0, 1].map(k => one(b => { // 高大的冰錐叢
      const s = k ? -1 : 1;
      for (const [x, z, r, h, tx, tz] of [[0, -.08, .56, 3.02, .02, 0], [-.52, .1, .42, 2.35, -.1, .03], [.54, .06, .42, 2.1, .1, .02], [-.28, .48, .3, 1.5, -.06, .1], [.36, .5, .27, 1.15, .1, .12], [.1, -.52, .34, 2.0, .04, -.08]]) shard(b, [x * s, .02, z], [tx * s, 1, tz], r, h, berg(h), { ice: true, a: x * 3 + k, gloss: .7 });
      mound(b, SNOW, 1.02, .34, .92); mound(b, SNOW, .5, .32, .4, [-.5 * s, .06, .52], 12);
      star(b, [.44 * s, .42, .72], [1.0, .2 * s, 0], .28, '#ff5a3c');
      for (let i = 0; i < 3; i++) growCoral(b, R, V((-.75 + i * .17) * s, .16, .6 + i * .04), V(-.25 * s, 1, .3).normalize(), .2, .06, 2, 2, C('#d13a12'), C('#ffb27a'));
    }));
    g.icebar = [one(b => { // 冰柱撐著一根大冰樑，底下一排冰柱
      for (const s of [-1, 1]) { for (const [y, w, r] of [[.48, 1.0, .1], [1.42, .86, -.14], [2.3, .92, .12]]) b.add(rbox(w, .96, w, .1), { p: [s * 4.55, y, 0], r: [0, r * s, 0], c: ice(.96, .5), gloss: .75 }); mound(b, SNOW, .85, .3, .8, [s * 4.55, 0, .1]); mound(b, SNOW, .56, .26, .52, [s * 4.55, 2.98, 0]); star(b, [s * 4.4, 2.2, .5], [1.57, 0, .3], .26, '#ff5a3c'); }
      b.add(rbox(8.7, .62, .62, .1), { p: [0, 2.62, 0], c: ice(.62), gloss: .75 }); for (let i = 0; i < 6; i++) mound(b, CAP, .62 + R() * .3, .2, .34, [-3.6 + i * 1.44, 2.88, 0], 12);
      for (let i = 0; i < 21; i++) { const x = -4 + i * .4, h = .5 + ((i * 7) % 5) * .12; b.add(new T.ConeGeometry(.17, h, 5), { p: [x, 2.34 - h / 2, (i & 1 ? .1 : -.1)], r: [Math.PI, 0, 0], flat: true, c: v => mix(K.iceM, K.frost, v.y / h + .55), gloss: .7 }); }
      cane(b, 1.27, '#f0340c', '#e6eef2', { glow: .15 });
    })];

    /* 火山灶 */
    g.lavarock = [0, 1].map(k => one(b => { // 一截截的玄武岩，縫裡是岩漿
      b.add(dome(1, 18, 3), { s: [1.06, .1, .68], c: v => mix(K.lavaL, K.lava, Math.hypot(v.x, v.z) * 1.4 - .2), glow: 1.6 });
      b.add(dome(1, 12, 4), { s: [.82, .5, .42], c: ['#ff4e0e', '#ffb02e'], glow: 2 });
      for (let j = -1; j <= 1; j++) for (let i = -2; i <= 2; i++) { const x = i * .41 + (j & 1 ? .2 : 0) - .05, z = j * .36; if (Math.abs(x) > .86) continue; const h = clamp(.9 - Math.abs(x) * .32 - (j === 1 ? .26 : 0) + (R() - .5) * .22, .34, .91); basalt(b, x, z, .225, h, { a: .52 + (R() - .5) * .2, rx: (R() - .5) * .14, rz: (R() - .5) * .14 }); }
      for (let i = 0; i < 3; i++) b.add(sph(.05 + R() * .03, 6, 4), { p: [-.6 + i * .6 + (k ? .1 : 0), .14, .6], c: '#ffd34a', glow: 2.5 });
    }));
    g.chimney = [0, 1].map(k => one(b => { // 冒煙的海底煙囪，頂上一圈火口，岩漿往下流
      const pr = [[0, .98], [.06, .9], [.2, .74], [.4, .62], [.6, .55], [.78, .56], [.88, .66], [.95, .74], [1, .6]], rad = v => { let i = 0; while (i < pr.length - 2 && v > pr[i + 1][0]) i++; return lerp(pr[i][1], pr[i + 1][1], clamp((v - pr[i][0]) / (pr[i + 1][0] - pr[i][0]), 0, 1)); }, o = k * 5;
      const fn = (u, v) => { const a = u * TAU, y = v * 2.95, q = rad(v) * (1 + .13 * lump(Math.cos(a) * 1.6 + o, y * 1.5, Math.sin(a) * 1.6) + .05 * Math.sin(y * 7 + Math.cos(a) * 2)); return V(Math.cos(a) * q + Math.sin(y * 1.1 + o) * .1, y, Math.sin(a) * q); };
      b.add(skin(fn, 20, 22), { c: (v, n) => mix(mix(K.ob, K.obM, .45 + .6 * lump(v.x * 2, v.y * 3, v.z * 2)), v.y > 2.6 ? K.lava : K.obL, v.y > 2.6 ? step(2.6, 2.95, v.y) : step(.3, .9, n.y) * .8), glow: v => step(2.62, 2.95, v.y) * 1.4 });
      b.add(disc(.56, 14), { p: [Math.sin(3.2 + o) * .1, 2.86, 0], r: [-Math.PI / 2, 0, 0], c: '#ffc23a', glow: 2.6 });
      for (const [u, l] of [[.25, 1.75], [.16, 1.0], [.36, .75], [.06, .6], [.47, 1.2]]) { const pts = []; for (let i = 0; i <= 5; i++) { const v = .985 - i / 5 * l / 2.95, q = onSurface(fn, u + Math.sin(i * 1.7) * .012, v, V(0, v * 2.95, 0)); pts.push(q.p.addScaledVector(q.n, .02)); } b.add(sweep(pts, t => .075 + .05 * t * t, 8, 6, 'end'), { c: v => mix(K.lava, K.lavaL, step(1.6, 2.9, v.y)), glow: 2 }); }
      for (const [x, z, h, r] of [[-.72, .42, .62, .25], [.74, .36, .8, .24], [.5, .68, .4, .22], [-.4, .7, .34, .2]]) basalt(b, k ? -x : x, z, r, h);
      for (let i = 0; i < 4; i++) { const x = (k ? 1 : -1) * (.3 + i * .15), h = .5 + (i & 1) * .22; b.add(sweep([[x, 0, .8], [x * 1.05, h * .5, .84], [x * 1.12, h, .82]], .045, 2, 5, false), { c: ['#7a6a68', '#d9cbbd'] }).add(lathe([[.045, 0], [.11, .1], [.14, .24], [.08, .29], [0, .2]], 7), { p: [x * 1.12, h - .02, .82], c: v => mix(C('#7d0a1e'), C('#f0304a'), v.y * 3.6), glow: .3 }); }
      mound(b, ASH, 1.05, .16, .98);
    }));
    g.lavabar = [one(b => { // 橫躺的玄武岩柱，裂縫往下滴岩漿
      for (const s of [-1, 1]) { for (const [x, z, h, r] of [[4.55, 0, 3.15, .42], [5.1, .2, 2.3, .36], [4.75, .5, 1.3, .32], [4.2, .42, .6, .26]]) basalt(b, s * x, z, r, h); mound(b, ASH, 1.1, .2, .9, [s * 4.6, 0, .1]); }
      for (const [x, w, r, a] of [[-2.95, 3.0, .43, .1], [0, 3.1, .46, .55], [2.95, 3.0, .43, .3]]) b.add(cyl(r, r, w, 6), { p: [x, 2.5, 0], r: [a, 0, Math.PI / 2], flat: true, c: (v, n) => mix(mix(K.ob, K.obM, .5 + n.x * .5 + n.z * .3), K.obL, step(.6, 1, Math.abs(n.y)) * .7), gloss: .3 });
      for (const x of [-1.5, 1.45, -4.3, 4.3]) b.add(cyl(.46, .46, .13, 12), { p: [x, 2.5, 0], r: [0, 0, Math.PI / 2], c: '#ff7a1e', glow: 2 });
      for (const o of [0, 1]) { const pts = []; for (let i = 0; i <= 16; i++) pts.push([-4.1 + i * .512, 2.5 + (o ? .24 : -.06) + ((i * 5) % 4 - 1.5) * .1, .4 - (o ? .13 : 0)]); b.add(sweep(pts, .05, 32, 4, false), { c: '#ffb02e', glow: 2.4 }); }
      for (let i = 0; i < 13; i++) { const x = -3.9 + i * .65, l = .3 + ((i * 3) % 5) * .1; b.add(sweep([[x, 2.22, .1], [x, 2.22 - l * .6, .1], [x, 2.1 - l, .1]], t => .045 + .065 * t * t, 3, 6, 'end'), { c: ['#ffd34a', '#ff4e0e'], glow: 2 }); }
      cane(b, 1.27, '#ffb400', '#1c1220', { glow: .35 });
    })];

    /* 龍宮城 */
    const ING = ingotGeo(12, true), gold = (b, p, s, r = 0, t = 0) => b.add(ING, { p, r: [t, r, 0], s, c: goldC, gloss: .6 });
    g.goldpot = [0, 1].map(k => one(b => { // 滿出來的聚寶盆
      const s = k ? -1 : 1, blue = C('#1550b8'), P0 = [0, 0, -.06];
      b.add(vessel([[.02, .0], [.4, 0], [.46, .05], [.78, .24], [.82, .42], [.7, .55], [.74, .62], [.66, .62]], 24, 18), { p: P0, face: true, c: v => v.y > .55 || v.y < .06 ? K.gold : v.y > .46 || (v.y > .1 && v.y < .15) ? K.cream : blue, gloss: .8 }); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + .35; b.add(sph(1, 8, 4), { p: [Math.sin(a) * .805, .33, Math.cos(a) * .805 - .06], r: [0, a, 0], s: [.12, .08, .055], c: i % 3 ? '#f7ecd2' : '#e2492a', gloss: .8 }); }
      b.add(dome(1, 14, 3), { p: [0, .54, -.06], s: [.68, .13, .66], c: '#9a5a0c', gloss: .4 });
      gold(b, [-.3, .68, .1], .46, .35 * s, .1); gold(b, [.32, .68, .06], .46, -.4 * s, .1); gold(b, [0, .7, -.3], .46, .1, 0); gold(b, [0, .74, .26], .42, .05, .25);
      gold(b, [-.78 * s, .13, .36], .44, .5); gold(b, [.8 * s, .12, .34], .42, -.4); gold(b, [.72 * s, .13, -.3], .44, .3); gold(b, [-.74 * s, .13, -.3], .42, 1.2);
      for (const [x, y, z, r] of [[.42, .08, .62, .08], [-.38, .09, .64, .09], [.55, .72, -.12, .09], [-.52, .7, -.1, .1]]) b.add(sph(r, 9, 6), { p: [x, y, z], c: '#fff4e6', gloss: .9, glow: .3 });
    }));
    g.lion = [0, 1].map(k => one(b => { // 笑咪咪的石獅子，坐在紅座上
      const s = k ? -1 : 1, D = C('#937c5c'), L = C('#f0e4cb'), fur = (v, n) => mix(D, L, .62 + n.y * .4 + v.y * .15), at = (geo, p, sc, c, o) => b.add(geo, { p, s: sc, c, ...o });
      b.add(rbox(1.92, .36, 1.72, .06), { p: [0, .18, 0], c: ['#7a120c', '#d02a12'], gloss: .5 }).add(rbox(1.98, .1, 1.78, .04), { p: [0, .39, 0], c: '#f2a818', gloss: .5, glow: .08 }).add(rbox(1.7, .16, 1.5, .05), { p: [0, .5, 0], c: ['#0b6f70', '#3fc0a6'], gloss: .5 });
      at(sph(1, 14, 8), [0, 1.14, -.16], [.62, .64, .6], fur); at(sph(1, 12, 7), [0, 1.34, .16], [.5, .52, .38], fur);
      for (const q of [-1, 1]) { at(sph(1, 10, 7), [q * .52, .9, -.12], [.34, .38, .48], fur); at(sph(1, 8, 5), [q * .56, .68, .42], [.2, .14, .26], fur); }
      b.add(sweep([[-.34 * s, 1.42, .3], [-.38 * s, 1.0, .5], [-.36 * s, .7, .54]], .165, 3, 7, false), { c: fur }); at(sph(1, 8, 5), [-.36 * s, .68, .64], [.2, .14, .22], fur);
      b.add(sweep([[.34 * s, 1.42, .3], [.46 * s, 1.2, .56], [.46 * s, 1.1, .66]], .16, 3, 7, false), { c: fur }); at(sph(1, 8, 5), [.46 * s, 1.1, .7], [.18, .13, .18], fur);
      b.add(sph(.25, 16, 7), { p: [.46 * s, .82, .62], face: true, c: v => (Math.floor(Math.atan2(v.x, v.z) / TAU * 8 + 8) & 1) ? K.gold : K.red, gloss: .6 });
      at(sph(1, 16, 9), [0, 1.98, .2], [.58, .52, .52], fur); at(sph(1, 12, 6), [0, 1.82, .62], [.37, .23, .24], fur);
      at(sph(1, 10, 4), [0, 1.7, .74], [.27, .13, .14], '#8c160e'); at(sph(1, 8, 4), [0, 1.65, .8], [.16, .06, .1], '#ff8a7a'); for (const q of [-1, 1]) b.add(new T.ConeGeometry(.04, .1, 5), { p: [q * .18, 1.75, .85], r: [Math.PI, 0, 0], c: '#ffffff' });
      at(sph(1, 8, 5), [0, 1.98, .85], [.13, .085, .08], '#0b6f70', { gloss: .7 });
      for (const q of [-1, 1]) {
        eye(b, [q * .235, 2.1, .66], [q * .25, .12, 1], .135); b.add(sweep([[q * .08, 2.27, .68], [q * .27, 2.36, .64], [q * .46, 2.26, .54]], t => .055 + .02 * Math.sin(t * 3), 5, 6, 'end'), { c: '#f2a818', gloss: .5, glow: .08 });
        b.add(sph(1, 8, 6), { p: [q * .3, 1.86, .8], s: [.07, .05, .03], c: '#ff9a86' });
      }
      const mane = (v, n) => mix(C('#065a50'), C('#25c0a0'), n.y * .5 + n.z * .35 + .45);
      for (let i = 0; i < 12; i++) { const a = -.5 + i / 11 * (Math.PI + 1); b.add(sph(.2, 7, 5), { p: [Math.cos(a) * .67, 1.98 + Math.sin(a) * .6, .08], c: mane, gloss: .4 }); }
      for (let i = 0; i < 4; i++) { const a = .5 + i / 3 * 2.14; b.add(sph(.26, 6, 4), { p: [Math.cos(a) * .44, 2.06 + Math.sin(a) * .5, -.2], c: mane, gloss: .4 }); }
      b.add(tor(.46, .06, 4, 14), { p: [0, 1.52, .16], r: [1.35, 0, 0], c: '#e23c1c', gloss: .4 }).add(sph(.13, 10, 7), { p: [0, 1.42, .6], c: '#f2a818', gloss: .6, glow: .3 });
    }));
    g.archway = [one(b => { // 矮矮的牌樓，掛著一排紅金小旗
      const RED = ['#7a120c', '#d02a12'];
      for (const s of [-1, 1]) {
        b.add(cyl(.24, .26, 3.0, 14, true), { p: [s * 4.35, 1.5, 0], c: RED, gloss: .5 }).add(rbox(.86, .42, .86, .07), { p: [s * 4.35, .2, 0], c: STONE }).add(cyl(.32, .4, .16, 14), { p: [s * 4.35, .48, 0], c: '#f2a818', gloss: .5 });
        for (const y of [1.9, 2.72]) b.add(cyl(.275, .275, .14, 14, true), { p: [s * 4.35, y, 0], c: '#f2a818', gloss: .5, glow: .08 });
        lantern(b, [s * 5.0, 1.95, .1], .82); b.add(box(.9, .1, .1), { p: [s * 4.75, 2.42, .1], c: '#8c160e' });
      }
      b.add(rbox(9.3, .34, .36, .05), { p: [0, 2.58, 0], c: RED, gloss: .5 }).add(rbox(8.6, .2, .3, .04), { p: [0, 1.92, 0], c: RED, gloss: .5 });
      for (let i = 0; i < 15; i++) if (Math.abs(i - 7) > 1) b.add(box(.36, .4, .16), { p: [-4.06 + i * .58, 2.22, 0], c: i & 1 ? '#0f9a84' : '#1550b8', gloss: .5 }).add(sph(.09, 6, 4), { p: [-4.06 + i * .58, 2.22, .09], s: [1, 1, .4], c: '#f2a818', glow: .3 });
      for (let i = 0; i < 17; i++) b.add(box(.2, .15, .5), { p: [-4.32 + i * .54, 2.82, 0], c: i & 1 ? '#ffc62e' : '#0f9a84', gloss: .4 });
      roof(b, [0, 2.86, 0], 10.1, .78, .5, { n: 22, m: 3 });
      for (let i = 0; i < 16; i++) { const x = -3.9 + i * .52; if (Math.abs(x) < .8) continue; cloth(b, x, 1.86, .06, .46, .62, i & 1 ? ['#ffb81a', '#ffe05c'] : ['#e0301c', '#ff5a3a'], true); }
      b.add(box(1.86, 1.1, .1), { p: [0, 1.88, .19], c: '#f2a818', gloss: .5, glow: .08 });
    })];
    // 牌匾：借用木牌貼圖正中間「請低頭」那一塊
    { const p = new T.PlaneGeometry(1.7, .94), u = p.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, lerp(.305, .695, u.getX(i)), lerp(.08, .92, u.getY(i))); g.plaque = [one(b => b.add(p, { p: [0, 1.88, .25], c: '#ffffff', glow: .15 }))]; }

    /* 水母星河 */
    g.mushroom = [0, 1].map(k => one(b => { // 一叢胖蘑菇
      const s = k ? -1 : 1; mound(b, DUST, 1.03, .13, .6);
      shroom(b, -.44 * s, -.04, .56, .62, ...N1, { dots: 8 }); shroom(b, .52 * s, .06, .48, .5, ...N2, { dots: 7 });
      shroom(b, .06 * s, .42, .3, .3, ...N3, { dots: 5, tx: .15 }); shroom(b, -.86 * s, .4, .2, .22, ...N1, { dots: 3 }); shroom(b, .88 * s, .42, .17, .2, ...N3, { dots: 3 });
    }));
    const cry = (h, A, B, E) => (v, n) => mix(mix(C(A), C(B), v.y / h * 1.5 + n.x * .3 + .08), C(E), step(.6, 1.05, v.y / h + n.z * .1));
    g.crystal = [0, 1].map(k => one(b => { // 高高的水晶叢
      const s = k ? -1 : 1, P1 = ['#2a0d80', '#7a1fd8', '#d98cf5'], P2 = ['#07307f', '#0f98d8', '#9be8f5'], P3 = ['#6d0750', '#dc2590', '#f7a0d4'];
      for (const [x, z, r, h, tx, tz, p] of [[0, -.08, .5, 3.02, .03, 0, P1], [-.54, .08, .4, 2.3, -.16, .02, k ? P3 : P2], [.54, .04, .4, 2.05, .18, .02, k ? P2 : P3], [-.24, .52, .3, 1.35, -.12, .22, P3], [.36, .54, .27, 1.0, .2, .22, P2], [.12, -.5, .36, 2.1, .06, -.12, P2]]) shard(b, [x * s, 0, z], [tx * s, 1, tz], r, h, cry(h, ...p), { a: x * 4, glow: .35, gloss: .8 });
      mound(b, DUST, 1.03, .26, .94); for (let i = 0; i < 5; i++) { const a = .4 + i * .58; shard(b, [Math.cos(a) * .82, .08, Math.sin(a) * .74], [Math.cos(a) * .5, 1, Math.sin(a) * .5], .1, .42 + (i & 1) * .16, cry(.5, ...(i & 1 ? P3 : P2)), { glow: .5, n: 5 }); }
    }));
    g.vine = [one(b => { // 發光藤蔓門：上面三股藤，垂下一整片小燈
      for (const s of [-1, 1]) {
        b.add(sweep([[s * 4.7, -.2, 0], [s * 4.35, 1.2, .1], [s * 4.65, 2.3, 0], [s * 4.2, 3.1, 0], [s * 3.4, 3.0, 0]], t => .34 - .16 * t, 12, 8), { c: ['#24104f', '#7a35c0'], glow: .08 }); shroom(b, s * 4.95, .35, .62, .95, ...N1, { lo: true, dots: 7 }); shroom(b, s * 4.35, .6, .3, .42, ...N3, { lo: true, dots: 4 }); mound(b, DUST, 1.0, .2, .8, [s * 4.7, 0, .1]);
        shroom(b, s * 4.5, .0, .5, .3, ...N2, { lo: true, dots: 6, y: 2.95 });
      }
      for (let k = 0; k < 3; k++) { const pts = []; for (let i = 0; i <= 12; i++) { const x = -4.4 + i * .733; pts.push([x, 2.72 + .0 * x + Math.sin(i * 1.25 + k * TAU / 3) * .2, Math.cos(i * 1.25 + k * TAU / 3) * .2]); } b.add(sweep(pts, .13, 22, 5, false), { c: k === 1 ? '#b01f8a' : k ? '#3a1f98' : '#6428c8', glow: .3 }); }
      for (let i = 0; i < 20; i++) { const x = -3.99 + i * .42, l = .62 + ((i * 7) % 5) * .13, c = BULB[i % 4]; b.add(cyl(.016, .016, l, 3, true), { p: [x, 2.6 - l / 2, .06], c: '#5a3ab8', glow: .6 }).add(sph(.095, 6, 4), { p: [x, 2.58 - l, .06], s: [1, 1.25, 1], c, glow: 1.1 }); if (i & 1) b.add(sph(1, 5, 3), { p: [x + .09, 2.6 - l * .5, .08], r: [0, 0, .8], s: [.11, .04, .05], c: '#4fa82a', glow: .5 }); }
      for (const [x, c] of [[-2.7, '#e8309c'], [-.6, '#12b4d8'], [1.5, '#f5b81e'], [3.2, '#e8309c']]) for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + x; b.add(sph(1, 6, 3), { p: [x + Math.cos(a) * .16, 2.86 + Math.sin(a) * .16, .28], s: [.13, .13, .05], c, glow: .6 }); if (!i) b.add(sph(.09, 7, 5), { p: [x, 2.86, .33], c: '#ffe9a0', glow: 1.2 }); }
      cane(b, 1.27, '#e0188c', '#ead8f5', { glow: .3 });
    })];

    /* 到處都有的 */
    { // 河豚：鼓鼓的身體、圓眼睛、嘟嘴，頭頂一塊軟墊和一顆星星，看了就想踩
      const Y = C('#ffb21c'), O = C('#ff7a1c'), W = C('#fff6e0'), body = b => {
        b.add(sph(1, 24, 16), { p: [0, .47, 0], s: [.84, .47, .74], c: (v, n) => { const spot = Math.sin(v.x * 9 + 1) * Math.sin(v.z * 8) * step(.1, .5, v.y); return mix(W, mix(Y, O, step(.45, .7, spot) + step(.2, 1, v.y) * .35), step(-.3, -.04, v.y + Math.cos(Math.atan2(v.x, v.z) * 1) * -.06)); }, gloss: .45, glow: .1 });
        for (let i = 0; i < 26; i++) { const y = .62 - (i + .5) / 26 * 1.0, a = i * 2.39996 + .5, q = Math.sqrt(1 - y * y), n = V(Math.cos(a) * q, y, Math.sin(a) * q); if (n.z > .72 && n.y > -.35) continue; b.add(new T.ConeGeometry(.055, .17, 5), { m: stick(V(n.x * .86, .47 + n.y * .48, n.z * .76), V(n.x, n.y * 1.5, n.z).normalize()), c: n.y > -.1 ? ['#ff7a1c', '#fff3c0'] : ['#ffe2b0', '#ffffff'] }); }
        for (const s of [-1, 1]) { eye(b, [s * .34, .62, .585], [s * .38, .3, 1], .175); b.add(sph(1, 10, 5), { p: [s * .52, .43, .565], r: [0, s * .6, 0], s: [.11, .07, .04], c: '#ff8a7a' }).add(sweep([[s * .2, .86, .5], [s * .34, .9, .5], [s * .47, .84, .46]], .026, 4, 5, 'end'), { c: '#a8480c' }); }
        b.add(tor(.075, .042, 6, 12), { p: [0, .42, .735], s: [1.15, .9, 1], c: '#ff5a4a', gloss: .5 }).add(sph(.07, 8, 5), { p: [0, .42, .71], c: '#7d1410' });
        b.add(blade([[0, .5, -.66], [0, .56, -.9], [0, .62, -1.06]], t => .12 + .16 * t, () => .035, [0, 1, 0], [1, 0, 0], 4, 6), { c: ['#ff7a1c', '#ffd34a'] });
        // 頭頂的軟墊：扁圓、鑲邊，上面一顆亮亮的星
        b.add(sph(1, 18, 6), { p: [0, .89, 0], s: [.46, .085, .42], c: '#ff4f7a', gloss: .4, glow: .25 }).add(tor(.44, .04, 5, 20), { p: [0, .885, 0], r: [Math.PI / 2, 0, 0], s: [1, .92, 1], c: '#ffffff', glow: .08 }); star(b, [0, .965, .02], [.1, Math.PI / 2, 0], .36, '#ffb608');
      };
      g.puffer = [one(body)]; g.pufferFin = [one(b => b.add(blade([[0, 0, 0], [.16, .03, -.02], [.3, .05, -.06]], t => .1 + .1 * t, () => .03, [0, 1, 0], [0, 0, 1], 4, 6), { c: v => mix(C('#ff7a1c'), C('#ffe05c'), v.x * 3) }))];
    }
    // 滑冰塊：一大塊方冰，裡面凍著一條瞪大眼睛的胖魚
    g.slider = [one(b => {
      const H = 2.3, w = 1.86, d = 1.42, e = .075;
      for (const x of [-1, 1]) for (const z of [-1, 1]) b.add(box(e * 2, H - .1, e * 2), { p: [x * (w / 2 - e), .08 + H / 2, z * (d / 2 - e)], c: ['#0f57ac', '#8fd0ee'], gloss: .6 });                 // 結霜的稜線：遠遠就看得出是一塊方的
      for (const y of [.12, H]) { for (const z of [-1, 1]) b.add(box(w, e * 2, e * 2), { p: [0, y, z * (d / 2 - e)], c: y > 1 ? '#8fd0ee' : '#0f57ac', gloss: .6 }); for (const x of [-1, 1]) b.add(box(e * 2, e * 2, d), { p: [x * (w / 2 - e), y, 0], c: y > 1 ? '#8fd0ee' : '#0f57ac', gloss: .6 }); }
      b.add(rbox(w - .1, H - .1, d * .5, .1), { p: [0, .1 + H / 2, -d * .2], c: v => mix(K.iceD, K.iceM, v.y / H * .9 + .45), gloss: .6 });
      mound(b, CAP, .96, .2, .74, [0, H + .02, 0]); mound(b, CAP, .4, .24, .36, [.3, H + .1, 0], 12);
      b.add(sph(1, 20, 13), { p: [0, 1.16, .16], s: [.56, .5, .4], c: v => mix(C('#ff5418'), C('#ffd9a0'), step(-.1, -.7, v.y)), gloss: .5, glow: .4 });                                                 // 凍在裡面的胖魚
      for (const s of [-1, 1]) { eye(b, [s * .23, 1.3, .53], [s * .25, .05, 1], .16); b.add(blade([[s * .5, 1.14, .16], [s * .68, 1.2, .16], [s * .8, 1.3, .16]], t => .13 + .06 * t, () => .03, [0, 1, 0], [0, 0, 1], 3, 6), { c: '#ffb02e', glow: .3 }); }
      b.add(sph(1, 10, 6), { p: [0, .98, .55], s: [.1, .12, .05], c: '#7d1410' }).add(blade([[0, 1.6, .16], [0, 1.8, .16], [0, 1.95, .16]], t => .26 - .16 * t, () => .03, [1, 0, 0], [0, 0, 1], 3, 6), { c: '#ffb02e', glow: .3 });
    })];
    g.sliderGlint = [one(b => { for (const [x, w] of [[-.6, .15], [-.4, .06]]) { const q = new T.PlaneGeometry(w, .56), P = q.attributes.position; for (let i = 0; i < 4; i++) P.setX(i, P.getX(i) + P.getY(i) * .55); b.add(q, { p: [x, 1.92, .73], c: '#eefaff', glow: .3 }); } })];   // 冰面上兩道斜斜的反光
    g.sliderIce = [one(b => b.add(rbox(1.84, 2.28, 1.4, .1), { p: [0, 1.22, 0], c: ['#0f7fd0', '#8fe0ff'], gloss: 1 }))];
    g.tentacle = [tentGeo()];
    g.tentHole = [one(b => { b.add(dome(1, 16, 4), { s: [1.15, .34, 1.1], c: SAND, warp: v => { const q = Math.hypot(v.x, v.z); if (q < .62) v.y *= q * q * 2.2; } }); })];   // 沙灘上沒有水牆，觸手從沙堆裡鑽出來
    return g;
  };

  /* ───────── 章魚王的觸手 ─────────
     一條沿 +Y 的直管＋吸盤，用 15 根骨頭彎成各種姿勢：每格只動骨頭，不重建幾何 */
  const BN = 14, BL = .72, bodyR = t => .74 * (1 - .5 * t) * (t > .8 ? Math.sqrt(Math.max(.02, 1 - Math.pow((t - .8) / .205, 2.2))) : 1);
  function tentGeo() {
    const L = BN * BL, b = new Build();
    b.add(skin((u, v) => { const r = bodyR(v), a = u * TAU, z = Math.sin(a); return V(Math.cos(a) * r, v * L, z * r * (z > 0 ? .82 : 1)); }, 14, 44), { gloss: .45, glow: .08, c: (v, n) => { const sp = step(.35, .75, lump(v.x * 3.2, v.y * 2.1, v.z * 3.2)); return mix(mix(mix(K.oct, K.octM, .62 + n.x * .35 + n.z * .2), K.oct, sp * .8), K.octL, step(.5, .95, n.z) * .7); } });
    const cup = lathe([[1.06, 0], [.92, .38], [.68, .42], [.5, .16]], 9), pit = disc(.56, 8).rotateX(-Math.PI / 2);
    for (let i = 0; i < 17; i++) for (const s of [-1, 1]) { const t = .1 + i / 17 * .87 + (s > 0 ? .025 : 0), r = bodyR(t), q = r * .37, n = V(s * .42, 0, .85).normalize(), m = stick(V(s * r * .45, t * L, r * .7), n, q); b.add(cup, { m, c: '#ffedcf', gloss: .3, glow: .15 }).add(pit, { m: stick(V(s * r * .46, t * L, r * .7).addScaledVector(n, q * .2), n, q), c: '#b0406e' }); }
    const g = b.done(), P = g.attributes.position, n = P.count, I = new Uint16Array(n * 4), Q = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { const y = clamp(P.getY(i) / BL, 0, BN - .001), k = y | 0, f = y - k; I[i * 4] = k; I[i * 4 + 1] = k + 1; Q[i * 4] = 1 - f; Q[i * 4 + 1] = f; }
    g.setAttribute('skinIndex', new T.Uint16BufferAttribute(I, 4)); g.setAttribute('skinWeight', new T.Float32BufferAttribute(Q, 4)); return g;
  }
  const inv = Array.from({ length: BN + 1 }, (_, i) => new T.Matrix4().makeTranslation(0, -i * BL, 0)), _x = V(0, 0, 0), _y = V(0, 0, 0), _z = V(0, 0, 0), _b = new T.Matrix4();
  function makeTent(view, geo, mat, parent) {
    const m = new T.SkinnedMesh(geo, mat), bones = inv.map(() => new T.Bone()); for (const q of bones) m.add(q); m.bind(new T.Skeleton(bones, inv.map(q => q.clone())), new T.Matrix4());
    m.castShadow = m.receiveShadow = true; m.frustumCulled = false; parent.add(m); view.own.push(m.skeleton);
    const N = 9, pts = Array.from({ length: N }, () => V(0, 0, 0)), cv = new T.CatmullRomCurve3(pts, false, 'centripetal'); cv.arcLengthDivisions = 48;
    // pts 是控制點；fat(t) 是想要的粗細
    return { m, pts, pose(fat) {
      cv.needsUpdate = true; cv.updateArcLengths();
      for (let i = 0; i <= BN; i++) {
        const t = i / BN, q = bones[i]; cv.getPointAt(t, q.position); cv.getTangentAt(t, _y); _z.set(0, 0, 1).addScaledVector(_y, -_y.z).normalize(); _x.crossVectors(_y, _z);
        q.quaternion.setFromRotationMatrix(_b.makeBasis(_x, _y, _z)); const k = fat(t) / Math.max(.05, bodyR(t)); q.scale.set(k, 1, k);
      }
    } };
  }
  // 地上的警示：深色影子＋一圈虛線，觸手舉著的時候一閃一閃。滑冰塊的水痕也用同一種材質
  let decals = null;
  const decalMats = () => {
    if (decals) return decals;
    const mk = (w, h, draw) => new T.MeshBasicMaterial({ map: canvas(w, h, draw), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, toneMapped: false });
    return decals = {
      warn: mk(256, 256, (g, S) => { const r = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2); r.addColorStop(0, 'rgba(50,4,36,.78)'); r.addColorStop(.6, 'rgba(60,6,40,.6)'); r.addColorStop(.78, 'rgba(60,6,40,.0)'); g.fillStyle = r; g.fillRect(0, 0, S, S); g.lineCap = 'round'; for (const [c, w] of [['#fff3dc', 32], ['#f0184e', 21]]) { g.strokeStyle = c; g.lineWidth = w; for (let i = 0; i < 8; i++) { g.beginPath(); g.arc(S / 2, S / 2, S * .43, i * TAU / 8 + .12, (i + 1) * TAU / 8 - .12); g.stroke(); } } }),
      band: mk(512, 128, (g, W, H) => { const r = g.createLinearGradient(0, 0, 0, H); r.addColorStop(0, 'rgba(60,6,40,0)'); r.addColorStop(.3, 'rgba(50,4,36,.66)'); r.addColorStop(.7, 'rgba(50,4,36,.66)'); r.addColorStop(1, 'rgba(60,6,40,0)'); g.fillStyle = r; g.fillRect(0, 0, W, H); g.lineCap = 'round'; for (const y of [15, H - 15]) for (const [c, w] of [['#fff3dc', 24], ['#f0184e', 15]]) { g.strokeStyle = c; g.lineWidth = w; for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo((i + .24) * W / 9, y); g.lineTo((i + .76) * W / 9, y); g.stroke(); } } }),
      trail: mk(512, 128, (g, W, H) => { const R = G.rng(8); for (let i = 0; i < 46; i++) { const y = H * (.1 + R() * .8), x = R() * W * .5, l = W * (.2 + R() * .5), r = g.createLinearGradient(x, 0, x + l, 0); r.addColorStop(0, i % 3 ? 'rgba(20,120,210,0)' : 'rgba(255,255,255,0)'); r.addColorStop(1, i % 3 ? 'rgba(30,140,225,.8)' : 'rgba(255,255,255,.95)'); g.strokeStyle = r; g.lineWidth = 2 + R() * 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.lineTo(Math.min(W - 6, x + l), y); g.stroke(); } }),
    };
  };
  let iceM = null; const iceMat = () => iceM || (iceM = uber({ transparent: true, opacity: .3, roughness: .06, envMapIntensity: 1.8, depthWrite: false }, { rim: 2.2 }));   // 比玻璃浮球更透，看得清楚裡面的魚
  const flat = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const decal = (view, key, to, w, d, y = .035) => { const m = new T.Mesh(flat, decalMats()[key]); m.position.y = y; m.scale.set(w, 1, d); m.renderOrder = 1.3; to.add(m); void view; return m; };

  const flatPose = (P, i, x, y, z = 0) => P[i].set(x, y, z), ease = t => t * t * (3 - 2 * t);
  // 姿勢表：[離落點多遠, 高度]。0 在牆裡，8 是尖端；f 是從哪一側伸進來
  const UPA = [[1, 4.4], [.74, 6.2], [.5, 7.6], [.3, 8.8], [.12, 9.7], [-.35, 10.2, 1], [-1.0, 9.9, 1], [-1.15, 9.2, 1], [-.7, 8.8, 1]];
  const strike = (view, o, g, x, s, low, w) => {
    const f = o.from || 1, land = G.ZONES[view.seg.zone].land, tn = makeTent(view, w.models.tentacle[0], w.mats.matte, g), P = tn.pts, half = (o.x1 - o.x0) / 2, D = f * (land ? 5.6 : 6.9) - x, D0 = land ? D : f * 8.8 - x, far = Math.abs(D) > 5.5 && !low;         // 根部要深到水牆裡面，切口才不會露出來
    // 落定的姿勢：直立的繞過隔壁車道的上空再插下來，尾端捲一圈；橫掃的貼著地
    const top = far ? 7.3 : 5.5, h0 = land ? -.7 : low ? 1.3 : 4.4;
    const down = low ? [[D0, land ? -.6 : 1.7], [D * .84, land ? .9 : 1.0], [f * half * .92, .5], [f * half * .55, .44], [f * half * .15, .45], [-f * half * .3, .44], [-f * half * .68, .43], [-f * (half - .02), .52], [-f * (half - .22), .94]]
      : [[D0, h0], [D * .8, land ? top * .55 : top - .5], [D * .42 + f * .1, top], [f * .42, top - 1.3], [0, 3.1], [-f * .12, 1.75], [0, .84], [f * .44, .52], [f * .7, .9], [f * .4, 1.3]];
    const up = low ? [[D0, h0], [D * .86, 3.0], [f * half * .95, 4.6], [f * half * .5, 5.6], [f * half * .05, 6.0], [-f * half * .4, 5.8], [-f * half * .8, 5.2], [-f * (half + .2), 4.5], [-f * (half - .3), 4.1]]
      : UPA.map(([a, y, abs], i) => [abs ? f * a : i ? D * a : D0, land ? (i ? y - 1.4 : h0) : y]);
    const fat = low ? t => t > .93 ? .3 : .44 + (1 - ease(clamp(t * 3.4, 0, 1))) * .22 : t => t < .72 ? .62 + .2 * ease(t / .72) : lerp(.82, .36, (t - .72) / .28);
    const mark = decal(view, low ? 'band' : 'warn', g, low ? half * 2 + .3 : 2.3, low ? 1.9 : 2.3); let k = 0, hit = false, wob = 0, seen = 0;
    if (land) { const m = view.mesh(w.models.tentHole[0], w.mats.matte, { to: g, p: [D * .98, 0, 0], recv: true }); void m; }
    g.tick = (t, dt, run) => {
      const near = run.seg === view.seg, d = near ? s - run.s : 99, tm = d / Math.max(8, run.v), won = run.won || run.maxBoss && run.hpBoss <= 0;
      const q = clamp((.98 - tm) / .3, 0, 1); k = won ? Math.max(0, k - dt * 2) : q * q * q * (q > .999 ? 1 : .96);                 // 約 1 秒前開始往下甩，0.68 秒前一定落定
      const back = won ? 0 : Math.sin(clamp((1.5 - tm) / .52, 0, 1) * Math.PI) * .9;                                                       // 甩之前先往後仰一下
      if (k >= .999 && !hit) { hit = true; wob = 1; if (d > -3) for (let i = low ? 5 : 1; i > 0; i--) { const [X, Y, Z] = view.at(x + (low ? (i - 3) * half * .42 : 0), .15, s); w.burst(X, Y, Z, { n: low ? 7 : 22, v: 5, up: 4.5, size: .24, life: .7, spread: .8, col: '#e8d6aa' }); w.burst(X, Y, Z, { n: 3, v: 2.4, up: 1.4, size: 1.9, life: .7, spread: .7, a: .34, grav: 2, col: '#f3e6c8' }); } }
      wob = Math.max(0, wob - dt * 2.6);
      for (let i = 0; i < 9; i++) {
        const lag = clamp(k * 1.35 - (low ? i * .04 : (8 - i) * .02), 0, 1), e = lag, a = up[i], b = down[i], sw = (1 - e) * i / 8, w2 = Math.sin(t * 2.1 + i * .7 + o.r * 6) * sw;
        flatPose(P, i, lerp(a[0], b[0], e) + w2 * (low ? .25 : .7) + f * back * sw * (low ? 0 : 1.6), Math.max(i ? .2 : -9, lerp(a[1], b[1], e) + (low ? w2 * .5 : 0) + back * sw * (low ? 1.2 : .7)) + Math.sin(wob * 14 + i) * wob * .06 * Math.min(1, i / 3), Math.sin(t * 1.6 + i) * sw * .5 - (low ? 0 : back * sw * 1.2));
      }
      tn.pose(q => fat(q) * (1 + wob * .12 * Math.sin(wob * 16)) * (1 + (1 - k) * .04 * Math.sin(t * 3 + q * 9)));
      mark.visible = k < .97 && !won && tm < 3.2 || seen++ < 2; const pul = 1 + .07 * Math.sin(t * (tm < 1.5 ? 16 : 7)); if (low) mark.scale.z = 1.9 * pul; else mark.scale.set(2.3 * pul, 1, 2.3 * pul);
    }; g.tick(0, .016, { seg: null, v: 10 });
  };

  /* ───────── 每種障礙的擺法 ───────── */
  const flip = o => (o.r * 7 % 1 - .5);                                         // 一點點歪，才不像蓋章
  const still = (type, mat = 'matte', turn = .3) => ({ w, o, add, pick }) => { add(pick(w.models[type]), w.mats[mat], { r: [0, flip(o) * turn, 0] }); };
  G.OB_VIEW = Object.assign(G.OB_VIEW || {}, {
    iceblock: still('iceblock', 'glaze', .2), icicle: still('icicle', 'glaze', .5), icebar: still('icebar', 'glaze', 0),
    lavarock: still('lavarock', 'matte', .2), lavabar: still('lavabar', 'matte', 0),
    chimney: ({ view, w, o, g, x, s, add, pick }) => { // 煙囪一直冒煙，偶爾噴火星
      add(pick(w.models.chimney), w.mats.matte, { r: [0, flip(o) * .3, 0] }); let q = o.r; g.tick = (t, dt, run) => {
        const d = run.seg === view.seg ? s - run.s : 99; if (d < -2 || d > 60 || (q += dt * 5) < 1) return; q -= 1; const [X, Y, Z] = view.at(x, 3.0, s);
        w.burst(X, Y, Z, { n: 1, v: .5, up: 1.6, size: 1.5, life: 1.7, spread: .3, a: .42, grav: -1.6, col: '#4a3444' }); w.burst(X, Y - .1, Z, { n: 2, v: 1.4, up: 2.6, size: .1, life: 1, spread: .4, grav: .6, col: '#ffb84a' });
      };
    },
    goldpot: still('goldpot', 'glaze', .3), lion: still('lion', 'glaze', .16),
    archway: ({ w, add }) => { add(w.models.archway[0], w.mats.glaze); add(w.models.plaque[0], w.mats.board, { cast: false }); },
    mushroom: ({ w, o, g, add, pick }) => { const m = add(pick(w.models.mushroom), w.mats.matte, { r: [0, flip(o) * .2, 0] }); g.tick = t => { const q = Math.sin(t * 3 + o.r * 9) * .025; m.scale.set(1 - q, 1 + q, 1 - q); }; },
    vine: still('vine', 'matte', 0), crystal: still('crystal', 'glaze', .5),
    puffer: ({ view, w, o, g, s, add }) => { // 平常慢慢呼吸，螃蟹靠近就鼓得更圓
      const m = add(w.models.puffer[0], w.mats.matte), fin = [-1, 1].map(q => add(w.models.pufferFin[0], w.mats.matte, { to: m, p: [q * .8, .46, .1], s: [q, 1, 1], cast: false })); let pf = 0;
      g.tick = (t, dt, run) => {
        const tm = run.seg === view.seg ? (s - run.s) / Math.max(8, run.v) : 9, want = tm < 1.5 && tm > -.2 ? 1 : 0; pf += (want - pf) * Math.min(1, dt * 7); const br = Math.sin(t * 2.6 + o.r * 9) * .035;
        m.scale.set(1 + br + pf * .1, 1 - br * .7 + pf * .05, 1 + br + pf * .1); m.rotation.z = Math.sin(t * 1.7 + o.r * 5) * .05 * (1 - pf); m.rotation.y = Math.sin(t * .8 + o.r * 7) * .14 * (1 - pf); fin.forEach((f, i) => { f.rotation.y = (i ? 1 : -1) * (.3 + Math.sin(t * (9 + pf * 12) + i) * .5); });
      };
    },
    slider: ({ view, w, o, g, x, s, add }) => { // 從隔壁車道滑過來：往行進方向的反邊傾、後面拖一道水痕
      const m = new T.Group(); g.add(m); add(w.models.slider[0], w.mats.matte, { to: m }); add(w.models.sliderGlint[0], w.mats.glass, { to: m, cast: false, recv: false, order: 3.1 }); add(w.models.sliderIce[0], iceMat(), { to: m, cast: false, recv: false, order: 3 });
      const tr = decal(view, 'trail', g, 3.4, 1.5), sk = decal(view, 'warn', g, 2.1, 1.9, .03), f = o.from; tr.scale.x = 3.4 * f; let px = f * CF.LANE, vx = 0, stop = 0, seen = 0;
      g.tick = (t, dt, run) => {
        const near = run.seg === view.seg, ox = near ? run.obX(o) : f * CF.LANE, tm = near ? (s - run.s) / Math.max(8, run.v) : 9, v = dt > 0 ? (ox - px) / dt : 0; if (Math.abs(v) < .02 && Math.abs(vx) > 1.2) stop = 1; vx += (v - vx) * Math.min(1, dt * 14); px = ox; stop = Math.max(0, stop - dt * 2.2);
        g.position.x = x + ox; const go = clamp(Math.abs(vx) / 5, 0, 1); m.rotation.z = vx * .022 + Math.sin(stop * 15) * stop * .09; m.position.y = go * .04; m.position.x = Math.sin(t * 24) * .02 * (tm < 1.7 && tm > .6 ? 1 : 0);
        sk.position.x = -ox; sk.visible = tm < 2.4 && Math.abs(ox) > .12 || seen < 2; tr.visible = go > .06 || seen++ < 2; tr.position.x = f * 2.4; tr.scale.x = -f * (1 + go * 2.8);
        if (go > .15 && Math.random() < dt * 50) { const [X, Y, Z] = view.at(x + ox + f * .9, .12, s + (Math.random() - .5) * 1.2); w.burst(X, Y, Z, { n: 3, v: 1.6, up: 2.6, size: .17, life: .5, spread: .25 }); }
      }; g.tick(0, 0, { seg: null, v: 9 });
    },
    tentacle: ({ view, w, o, g, x, s }) => strike(view, o, g, x, s, false, w),
    tentlow: ({ view, w, o, g, x, s }) => strike(view, o, g, x, s, true, w),
  });

  /* ───────── 佈景：路邊一次上百個，面數要省 ───────── */
  M.decorMore = () => {
    const d = {}, R = G.rng(777);

    /* 冰晶峽 */
    d.icespike = one(b => { for (const [x, z, r, h, tx, tz] of [[0, 0, .3, 2.0, .04, .02], [.3, .12, .22, 1.3, .2, .08], [-.28, .1, .2, 1.05, -.2, .1], [.05, -.28, .2, 1.5, .02, -.12], [-.1, .34, .14, .6, -.1, .25]]) shard(b, [x, -.05, z], [tx, 1, tz], r, h, berg(h), { ice: true, a: x * 9, gloss: .7 }); mound(b, SNOW, .58, .2, .5, [0, 0, 0], 10); });
    d.snowpile = one(b => { mound(b, SNOW, .78, .42, .62, [0, -.04, 0], 12); mound(b, SNOW, .5, .34, .46, [.5, -.04, .2], 10); mound(b, SNOW, .42, .26, .4, [-.5, -.04, .22], 10); b.add(rbox(.34, .32, .34, .05), { p: [.62, .14, -.36], r: [.1, .5, .2], c: ice(.32), gloss: .7 }); });
    d.frostkelp = one(b => { // 結凍的海草：硬挺的葉片，尖端結霜
      for (let i = 0; i < 6; i++) { const h = .9 + R() * 1.3, a = i * 1.05, g = new T.PlaneGeometry(.3, h, 2, 5), P = g.attributes.position, q = R() * 6; for (let k = 0; k < P.count; k++) { const t = P.getY(k) / h + .5, x = P.getX(k); P.setXYZ(k, x * (.35 + 1.1 * Math.sin(Math.PI * Math.min(1, t * .8 + .08))) * (1 - t ** 5 * .9) + Math.sin(t * 5 + q) * .1, t * h, Math.abs(x) * .5 + Math.cos(t * 4 + q) * t * .16); }
        b.add(g, { p: [Math.cos(a) * .3, 0, Math.sin(a) * .28], r: [0, R() * 6, 0], flat: true, two: true, gloss: .6, c: v => mix(mix(C('#0c5a6e'), C('#2fa8a8'), v.y / h * 1.5), K.frost, step(.55, 1, v.y / h) * .9) }); }
      for (let i = 0; i < 4; i++) shard(b, [Math.cos(i * 1.7) * .3, 0, Math.sin(i * 1.7) * .3], [Math.cos(i * 1.7) * .6, 1, Math.sin(i * 1.7) * .6], .08, .42, berg(.42), { ice: true, n: 5 });
      mound(b, SNOW, .45, .13, .42, [0, 0, 0], 9);
    });
    d.icecoral = one(b => { for (let i = 0; i < 5; i++) { const q = i * 2.4 + R() * .6, k = i ? .7 : .15; growCoral(b, R, V(Math.cos(q) * .1 * k, 0, Math.sin(q) * .1 * k), V(Math.cos(q) * k, 1, Math.sin(q) * k).normalize(), .42 * (.85 + R() * .3), .09, 2, 2, C('#e8421a'), C('#ffc49a')); } mound(b, SNOW, .42, .14, .4, [0, 0, 0], 10); });
    d.snowman = one(b => { // 戴著貝殼帽的雪人，珊瑚橘圍巾
      b.add(sph(.46, 12, 8), { p: [0, .38, 0], c: ['#6fb0d0', '#dcebf1'] }).add(sph(.31, 12, 8), { p: [0, 1.0, 0], c: ['#9cc9de', '#e2eff4'] }).add(tor(.26, .075, 5, 14), { p: [0, .76, 0], r: [1.57, 0, 0], c: '#ff5a2c' }).add(box(.14, .34, .06), { p: [.16, .62, .34], r: [-.2, 0, .15], c: '#ff5a2c' });
      for (const s of [-1, 1]) b.add(sph(.042, 6, 4), { p: [s * .11, 1.06, .28], c: '#1b1226' }).add(sweep([[s * .36, .5, 0], [s * .62, .74, .04], [s * .78, .72, .04]], .03, 3, 4), { c: '#c4401a' }); b.add(new T.ConeGeometry(.055, .28, 6), { p: [0, .98, .4], r: [1.57, 0, 0], c: '#ff7a1c' });
      b.add(lathe([[.34, 0], [.3, .08], [.16, .22], [0, .34]], 10), { p: [0, 1.22, 0], r: [-.12, 0, .16], face: true, c: (v, n, uv) => (uv[0] * 10 | 0) & 1 ? C('#ff8f5a') : K.cream }).add(sph(.05, 6, 4), { p: [-.05, 1.56, -.04], c: '#ffffff' });
    });
    d.icearch = one(b => { // 冰拱門：大塊切面的冰，拱頂往外長冰晶、往內掛冰柱
      const cur = new T.CatmullRomCurve3([[-7.4, -.8, 0], [-6.8, 3.2, .2], [-5.9, 6.8, .1], [-3.3, 9.6, -.2], [.2, 10.7, -.2], [3.6, 9.7, 0], [5.8, 6.8, .2], [6.8, 3, .2], [7.4, -.8, 0]].map(p => V(...p)));
      const fn = (u, t) => { t = clamp(t, 0, 1); const p = cur.getPoint(t), q = cur.getTangent(t), a = u * TAU, ca = Math.cos(a), sa = Math.sin(a), l = Math.hypot(q.x, q.y), nx = -q.y / l, ny = q.x / l, k = (.8 + .85 * Math.pow(Math.abs(t * 2 - 1), 2)) * (.92 + .3 * lump(p.x * .8 + nx * ca * 2, p.y * .7, sa * 2)); return V(p.x + nx * ca * k, p.y + ny * ca * k, p.z + sa * k * 1.2); };
      b.add(skin(fn, 8, 26), { flat: true, gloss: .6, c: (v, n) => mix(mix(K.iceD, K.iceM, v.y * .06 + n.x * .25 + n.z * .3 + .3), K.frost, step(.25, .85, n.y) * .9 + step(5, 11, v.y) * .3) });
      for (let i = 0; i < 15; i++) { const t = .1 + i / 14 * .8, p = cur.getPoint(t), q = cur.getTangent(t), n = V(-q.y, q.x, (R() - .5) * .7).normalize(), h = 1.3 + R() * 1.5; shard(b, p.clone().addScaledVector(n, .35).toArray(), n.add(V((R() - .5) * .3, .3, 0)).toArray(), .3 + R() * .16, h, berg(h), { ice: true, a: i, gloss: .7 }); }
      for (let i = 0; i < 17; i++) { const t = .2 + i / 16 * .6, p = cur.getPoint(t), h = .6 + ((i * 7) % 5) * .22; b.add(new T.ConeGeometry(.2, h, 5), { p: [p.x * .93, p.y - .72 - h / 2, p.z + (i & 1 ? .3 : -.2)], r: [Math.PI, 0, 0], flat: true, c: v => mix(K.iceM, K.frost, v.y / h + .5), gloss: .7 }); }
      for (const s of [-1, 1]) { mound(b, SNOW, 1.9, .9, 1.9, [s * 6.5, -.1, .2], 12); for (const [x, z, h] of [[5.4, 1.4, 1.9], [5.5, -1.3, 1.5], [6.1, 1.9, 2.6]]) shard(b, [s * x, -.1, z], [-s * .12, 1, z * .08], .36, h, berg(h), { ice: true, gloss: .7 }); star(b, [s * 5.2, 2.9, .95], [1.3, s * -.3, .3], .5, '#ff5a3c'); }
      for (let i = 0; i < 4; i++) growCoral(b, R, V(-5.4 + i * .22, .6, 1.5), V(.2, 1, .3).normalize(), .5, .11, 2, 2, C('#e8421a'), C('#ffc49a'));
    });

    /* 火山灶 */
    d.basalt = one(b => { b.add(dome(1, 10, 2), { p: [0, -.02, 0], s: [.66, .12, .56], c: ['#ff4e0e', '#ffb02e'], glow: 1.6 }); for (const [x, z, r, h] of [[0, 0, .26, 1.5], [.4, .06, .22, 1.0], [-.38, .1, .23, 1.15], [.18, .36, .2, .62], [-.2, .4, .18, .42], [.2, -.34, .22, 1.2], [-.24, -.3, .2, .8], [.62, .28, .15, .36]]) basalt(b, x, z, r, h, { a: .5 + x }); });
    d.smoker = one(b => { // 小煙囪：頂端亮著，煙是一團團往上疊的灰泡泡
      b.add(lathe([[.42, 0], [.3, .3], [.24, .8], [.2, 1.2], [.26, 1.34], [.2, 1.38]], 9), { warp: v => { const k = 1 + .16 * lump(v.x * 5, v.y * 3, v.z * 5); v.x *= k; v.z *= k; }, c: v => mix(mix(K.ob, K.obM, .3 + v.y * .5), K.lava, step(1.15, 1.36, v.y)), glow: v => step(1.2, 1.36, v.y) * 1.8 }).add(disc(.22, 9), { p: [0, 1.32, 0], r: [-1.57, 0, 0], c: '#ffc23a', glow: 2.6 });
      b.add(lathe([[.24, 0], [.17, .4], [.14, .66], [.17, .74], [.12, .76]], 7), { p: [.4, 0, .18], c: v => mix(K.obM, K.lava, step(.6, .76, v.y)), glow: v => step(.62, .76, v.y) * 1.8 });
      for (const [x, y, z, r] of [[.02, 1.52, 0, .17], [-.05, 1.78, .05, .25], [.1, 2.02, -.04, .29], [-.1, 2.26, .06, .33], [.2, 2.4, .02, .3], [-.02, 2.66, 0, .4], [.3, 2.72, .03, .25]]) b.add(sph(r, 7, 5), { p: [x, y, z], c: ['#6b5566', y > 2.2 ? '#d6cdd8' : '#a898ac'], sway: .02 + y * .03 });
      b.add(sweep([[.2, 1.3, .1], [.24, .95, .16], [.3, .6, .2]], t => .035 + .03 * t, 3, 5, 'end'), { c: '#ff8a1e', glow: 2 });
    });
    d.tubeworm = one(b => { for (let i = 0; i < 6; i++) { const a = i * 2.4, q = .1 + i * .05, h = .45 + R() * .8, x = Math.cos(a) * q, z = Math.sin(a) * q, k = 1 + .4 * R(); b.add(sweep([[x, 0, z], [x * 1.4, h * .5, z * 1.4], [x * 1.9 * k, h, z * 1.9 * k]], .055, 3, 5, false), { c: ['#5a4a50', '#d9cbbd'], sway: v => v.y * .03 }); b.add(lathe([[.045, 0], [.13, .12], [.17, .3], [.1, .36], [0, .24]], 7), { p: [x * 1.9 * k, h - .02, z * 1.9 * k], r: [z * .5, 0, -x * .5], c: v => mix(C('#7d0a1e'), C('#f0304a'), v.y * 3), glow: .3, sway: h * .03 }); } });
    d.ember = one(b => { // 地上的熔岩裂縫：亮的縫、黑的硬殼
      b.add(dome(1, 14, 2), { s: [.86, .1, .7], c: v => mix(K.lavaL, K.lava, Math.hypot(v.x, v.z) * 1.3), glow: 2 });
      for (let i = 0; i < 9; i++) { const a = i * 2.4, q = i ? .22 + i * .065 : 0, r = .2 + R() * .08; b.add(cyl(r * .8, r, .13, 5), { p: [Math.cos(a) * q, .1, Math.sin(a) * q * .82], r: [(R() - .5) * .3, R() * 6, (R() - .5) * .3], flat: true, c: (v, n) => n.y > .6 ? K.obL : K.ob }); }
      for (let i = 0; i < 4; i++) b.add(sph(.05, 5, 4), { p: [(R() - .5) * .8, .3 + R() * .5, (R() - .5) * .6], c: '#ffd34a', glow: 3, sway: .06 });
    });
    d.lavaarch = one(b => { // 岩漿拱：黑曜石拱身，亮亮的裂縫一路爬上去
      const cur = new T.CatmullRomCurve3([[-7.5, -.8, 0], [-6.9, 3.0, .2], [-6.1, 6.6, .1], [-3.6, 9.5, -.2], [.3, 10.8, -.3], [3.8, 9.7, 0], [6.0, 6.6, .2], [6.9, 2.8, .3], [7.4, -.8, 0]].map(p => V(...p)));
      const fn = (u, t) => { t = clamp(t, 0, 1); const p = cur.getPoint(t), q = cur.getTangent(t), a = u * TAU, ca = Math.cos(a), sa = Math.sin(a), l = Math.hypot(q.x, q.y), nx = -q.y / l, ny = q.x / l, k = (.85 + 1.0 * Math.pow(Math.abs(t * 2 - 1), 1.8)) * (.9 + .32 * lump(p.x * .7 + nx * ca * 1.5, p.y * .8, sa * 2)); return V(p.x + nx * ca * k, p.y + ny * ca * k, p.z + sa * k * 1.2); };
      b.add(skin(fn, 9, 34), { flat: true, gloss: .45, c: (v, n) => mix(mix(K.ob, K.obM, .4 + n.x * .3 + n.z * .35), K.obL, step(.35, .95, n.y) * .75) });
      for (const [u0, t0, t1, w] of [[.24, .04, .4, .13], [.2, .5, .96, .13], [.3, .3, .66, .1], [.12, .1, .3, .08], [.36, .7, .95, .09]]) { const pts = []; for (let i = 0; i <= 11; i++) { const t = lerp(t0, t1, i / 11), q = onSurface(fn, u0 + ((i * 5) % 4 - 1.5) * .022, t, cur.getPoint(t)); pts.push(q.p.addScaledVector(q.n, .01)); } b.add(sweep(pts, t => w * (.35 + .65 * Math.sin(Math.PI * clamp(t, .03, .97))), 22, 5, 'tip'), { c: ['#ff4e0e', '#ffc23a'], glow: 2.2 }); }
      for (let i = 0; i < 9; i++) { const t = .28 + i / 8 * .44, p = cur.getPoint(t), l = .5 + ((i * 7) % 4) * .24; b.add(sweep([[p.x * .95, p.y - .8, p.z + .1], [p.x * .95, p.y - .9 - l * .5, p.z + .1], [p.x * .95, p.y - .9 - l, p.z + .1]], q => .06 + .11 * q * q, 3, 6, 'end'), { c: ['#ffd34a', '#ff4e0e'], glow: 2.2 }); }
      for (const s of [-1, 1]) { b.add(dome(1, 12, 2), { p: [s * 6.0, .12, 1.2], s: [1.5, .22, 1.3], c: ['#ff4e0e', '#ffb02e'], glow: 1.8 }); for (const [x, z, r, h] of [[5.3, 1.5, .4, 1.5], [5.7, 2.2, .36, 1.0], [6.2, 1.5, .44, 2.4], [5.1, .6, .34, .9], [5.4, -1.2, .42, 1.8]]) basalt(b, s * x, z, r, h, { a: x }); }
    });

    /* 龍宮城 */
    const ING = ingotGeo(8, true);
    d.potcoral = one(b => { // 盆栽：青瓷盆裡種紅珊瑚
      b.add(vessel([[.02, 0], [.24, 0], [.26, .05], [.4, .3], [.43, .4], [.35, .4]], 12, 8), { face: true, c: v => v.y > .34 ? K.gold : v.y < .06 ? K.gold : v.y > .16 && v.y < .22 ? K.cream : C('#1550b8'), gloss: .7 }).add(disc(.37, 12), { p: [0, .37, 0], r: [-1.57, 0, 0], c: '#fff0cf' });
      for (let i = 0; i < 4; i++) { const q = i * 2.1, k = i ? .55 : .1; growCoral(b, R, V(Math.cos(q) * .1 * k, .34, Math.sin(q) * .1 * k), V(Math.cos(q) * k, 1, Math.sin(q) * k).normalize(), .46, .075, 2, 2, C('#b01020'), C('#ff7a5a')); }
    });
    d.goldpile = one(b => { for (const [x, y, z, r, s] of [[-.3, .13, .1, .3, .46], [.34, .13, .14, -.5, .46], [0, .13, -.32, 1.2, .44], [.02, .4, 0, .2, .48], [.1, .13, .48, .05, .36]]) b.add(ING, { p: [x, y, z], r: [0, r, 0], s, c: goldC, gloss: .6 }); for (const [x, z] of [[-.5, .42], [.56, -.2], [-.44, -.3]]) b.add(sph(.1, 7, 5), { p: [x, .09, z], c: '#fff4e6', gloss: .9, glow: .3 }); });
    d.stonelamp = one(b => { // 石燈籠
      const st = (v, n) => mix(C('#77736e'), C('#d9cdb4'), .5 + n.y * .4 + v.y * .3); b.add(cyl(.34, .4, .2, 6), { p: [0, .1, 0], flat: true, c: st }).add(cyl(.13, .17, .72, 8, true), { p: [0, .54, 0], c: st }).add(cyl(.36, .2, .16, 6), { p: [0, .96, 0], flat: true, c: st }).add(cyl(.22, .22, .34, 6, true), { p: [0, 1.2, 0], flat: true, c: '#ffa63a', glow: 1.7 });
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; b.add(box(.06, .36, .06), { p: [Math.sin(a) * .235, 1.2, Math.cos(a) * .235], r: [0, a, 0], c: st }); }
      b.add(lathe([[.5, 0], [.46, .06], [.24, .18], [.08, .3], [0, .3]], 6), { p: [0, 1.36, 0], flat: true, c: ['#0b6f70', '#4fc8ac'], gloss: .4 }).add(sph(.09, 7, 5), { p: [0, 1.72, 0], c: '#f2a818', glow: .5, gloss: .5 });
    });
    d.redpost = one(b => { // 朱紅柱：金箍、瓦頂，挑出一盞燈籠
      b.add(rbox(.62, .34, .62, .05), { p: [0, .15, 0], c: STONE }).add(cyl(.15, .17, 2.5, 10, true), { p: [0, 1.5, 0], c: ['#7a120c', '#d02a12'], gloss: .5 }); for (const y of [.42, 1.3, 2.5]) b.add(cyl(.19, .19, .12, 10, true), { p: [0, y, 0], c: '#f2a818', gloss: .5, glow: .08 });
      b.add(lathe([[.5, 0], [.44, .04], [.2, .2], [0, .36]], 4), { p: [0, 2.72, 0], r: [0, Math.PI / 4, 0], flat: true, c: ['#a8640c', '#e8a01c'], gloss: .5 }).add(box(.66, .07, .07), { p: [.32, 2.42, 0], c: '#8c160e' }); lantern(b, [.56, 1.92, 0], .8);
    });
    d.paifang = one(b => { // 大牌樓：三開間、三重金瓦頂，底下淨空 8 公尺
      const RED = ['#7a120c', '#d02a12'];
      for (const s of [-1, 1]) {
        for (const [x, h, r] of [[5.5, 10.2, .44], [7.3, 8.6, .36]]) { b.add(cyl(r * .92, r, h, 14, true), { p: [s * x, h / 2, 0], c: RED, gloss: .5 }).add(rbox(r * 3.4, .9, r * 3.4, .1), { p: [s * x, .3, 0], c: STONE }).add(cyl(r * 1.2, r * 1.45, .3, 14), { p: [s * x, .88, 0], c: '#f2a818', gloss: .5 }); for (const y of [2.6, 5.6, h - 1.1]) b.add(cyl(r * 1.1, r * 1.1, .26, 14, true), { p: [s * x, y, 0], c: '#f2a818', gloss: .5, glow: .08 }); }
        b.add(rbox(2.6, .5, .5, .06), { p: [s * 6.5, 7.7, 0], c: RED, gloss: .5 }).add(rbox(2.2, .42, .4, .05), { p: [s * 6.4, 6.6, 0], c: ['#0b6f70', '#25b89a'], gloss: .5 }); roof(b, [s * 6.75, 8.1, 0], 3.3, 1.25, .8, { n: 6, m: 2, two: true, k: 6 });
        lantern(b, [s * 4.75, 6.9, .3], 1.7); b.add(box(1.0, .12, .12), { p: [s * 4.95, 7.85, .3], c: '#8c160e' }).add(cyl(.02, .02, .3, 3, true), { p: [s * 4.75, 7.9, .3], c: '#7d1410' });
      }
      b.add(rbox(11.4, .62, .6, .07), { p: [0, 8.4, 0], c: RED, gloss: .5 }).add(rbox(11.4, .5, .6, .07), { p: [0, 9.8, 0], c: RED, gloss: .5 });
      for (let i = 0; i < 9; i++) if (i !== 4) { const x = -4.8 + i * 1.2; b.add(box(1.0, .78, .24), { p: [x, 9.12, 0], c: i & 1 ? '#0f9a84' : '#1550b8', gloss: .5 }); for (const z of [-.13, .13]) b.add(sph(.24, 7, 3), { p: [x, 9.12, z], s: [1, 1, .3], c: '#f2a818', glow: .35, gloss: .5 }); }
      for (const z of [-.2, .2]) b.add(rbox(2.0, 1.2, .16, .05), { p: [0, 9.12, z], c: '#f2a818', gloss: .5, glow: .25 }); for (const z of [-.3, .3]) { b.add(box(1.66, .88, .06), { p: [0, 9.12, z], c: '#0e3f7a' }).add(sph(.3, 12, 8), { p: [0, 9.12, z * 1.1], s: [1, 1, .5], c: '#fff4e6', glow: .9, gloss: .9 }); for (const q of [-.58, .58]) starLo(b, [q, 9.12, z * 1.1], [z > 0 ? 1.57 : -1.57, 0, 0], .24, '#f2a818', 0); }
      for (let i = 0; i < 15; i++) b.add(box(.36, .3, 1.1), { p: [-5.25 + i * .75, 10.2, 0], c: i & 1 ? '#ffc62e' : '#0f9a84', gloss: .4 });
      roof(b, [0, 10.4, 0], 12.6, 1.7, 1.25, { n: 18, m: 3, two: true, k: 14 }); b.add(sph(.42, 12, 8), { p: [0, 12.1, 0], c: '#ff5a2c', glow: 1.3, gloss: .7 }).add(tor(.5, .08, 5, 16), { p: [0, 12.1, 0], c: '#ffd34a', glow: .6 });
    });

    /* 水母星河 */
    d.bigshroom = one(b => { shroom(b, 0, 0, .5, 1.45, ...N1, { lo: true, dx: .16, dots: 4 }); shroom(b, .42, .2, .32, .8, ...N2, { lo: true, dx: -.1, dots: 2, tz: -.15 }); shroom(b, -.36, .26, .24, .46, ...N3, { lo: true, dots: 1, tz: .15 }); });
    const glass = (h, A, B, E) => { const a = C(A), t = C(B), e = C(E); return (v, n) => mix(mix(a, t, v.y / h * 1.5 + n.x * .3 + .08), e, step(.6, 1.05, v.y / h)); };
    d.glowcrystal = one(b => { [[0, 0, .24, 1.6, .05, 0, 0], [.3, .1, .18, 1.05, .3, .1, 1], [-.28, .12, .18, .9, -.3, .1, 2], [.02, -.26, .18, 1.2, 0, -.2, 1], [-.08, .34, .13, .55, -.1, .4, 0], [.4, -.16, .1, .5, .5, -.2, 2]].forEach(([x, z, r, h, tx, tz, k]) => shard(b, [x, -.04, z], [tx, 1, tz], r, h, glass(h, ...[['#2a0d80', '#7a1fd8', '#d98cf5'], ['#07307f', '#0f98d8', '#9be8f5'], ['#6d0750', '#dc2590', '#f7a0d4']][k]), { a: x * 5, glow: .4, gloss: .8 })); });
    d.starcoral = one(b => { for (let i = 0; i < 4; i++) { const a = i * 1.57, h = .5 + R() * .75, x = Math.cos(a), z = Math.sin(a), c = ['#ffc21a', '#e8309c', '#12b4d8'][i % 3]; b.add(sweep([[x * .06, 0, z * .06], [x * .16, h * .55, z * .16], [x * .34, h, z * .34]], t => .05 - .015 * t, 2, 4, false), { c: ['#24104f', '#7a45c0'], glow: .2, sway: v => v.y * .03 }); starLo(b, [x * .36, h + .05, z * .36], [z * .7, 0, -x * .7], .27, c, .3); b.add(sph(.08, 5, 3), { p: [x * .37, h + .12, z * .37], c: '#ffe9a0', glow: 1.4, sway: h * .03 }); } });
    d.glowgrass = one(b => { for (let i = 0; i < 7; i++) { const a = i * 2.4, q = .07 * i, h = .5 + R() * .9, x = Math.cos(a) * q, z = Math.sin(a) * q, c = BULB[[0, 1, 3][i % 3]]; b.add(sweep([[x, 0, z], [x * 1.2, h * .5, z * 1.2], [x * 1.7 + .1, h, z * 1.7]], t => .036 * (1 - .6 * t), 3, 3, false), { c: ['#2c1470', c], glow: v => v.y > h * .4 ? .7 : .2, sway: v => v.y * .08 }).add(sph(.065, 4, 3), { p: [x * 1.7 + .1, h + .03, z * 1.7], c, glow: 1.5, sway: h * .08 }); } });
    d.starvine = one(b => { // 星河藤門：兩側大蘑菇，頭頂三股藤，掛滿垂下來的光
      const at = x => 10.6 - x * x * .05;
      for (const s of [-1, 1]) { b.add(sweep([[s * 7.2, -.8, 0], [s * 6.2, 2.6, .2], [s * 6.7, 6, 0], [s * 5.6, 8.8, 0], [s * 3.6, at(3.6), 0]], t => .62 - .3 * t, 14, 7, false), { c: ['#24104f', '#6a30b0'], glow: .15 }).add(sweep([[s * 6.4, -.8, .5], [s * 6.8, 2.8, -.1], [s * 6.0, 6.2, .4], [s * 5.8, 8.6, .1]], t => .26 - .1 * t, 14, 6, 'tip'), { c: ['#063a78', '#0fa0d0'], glow: .4 });
        shroom(b, s * 6.0, 1.7, 1.15, 2.5, ...N1, { lo: true, dots: 9 }); shroom(b, s * 5.3, 2.3, .55, 1.1, ...N3, { lo: true, dots: 5 }); shroom(b, s * 6.3, -1.3, .9, 3.6, ...N2, { lo: true, dots: 6 }); }
      for (let k = 0; k < 3; k++) { const pts = []; for (let i = 0; i <= 14; i++) { const x = -5.6 + i * .8; pts.push([x, at(x) + Math.sin(i * .95 + k * TAU / 3) * .34, Math.cos(i * .95 + k * TAU / 3) * .34]); } b.add(sweep(pts, .2, 24, 5, 'tip'), { c: ['#5a28c0', '#b01f8a', '#0f78c8'][k], glow: .35 }); }
      for (let i = 0; i < 25; i++) { const x = -6 + i * .5, side = Math.abs(x) > 4.7, y0 = at(x) - .1, l = side ? 3 + ((i * 7) % 5) * .55 : Math.min(y0 - 8.1, .7 + ((i * 7) % 5) * .32), c = BULB[i % 4], z = (i % 3 - 1) * .3; b.add(sweep([[x, y0, z], [x + .06, y0 - l * .5, z], [x, y0 - l, z]], .03, 2, 3, false), { c: '#6a4ad0', glow: .7, sway: v => (y0 - v.y) * .05 }).add(sph(.15, 6, 4), { p: [x, y0 - l - .1, z], s: [1, 1.3, 1], c, glow: 1.4, sway: l * .05 }); if (i % 2) b.add(sph(.08, 4, 3), { p: [x + .05, y0 - l * .5, z], c, glow: 1.2, sway: l * .025 }); }
      for (const [x, c] of [[-3.4, '#ffc21a'], [0, '#e8309c'], [3.4, '#12b4d8']]) { star(b, [x, at(x) + .1, .62], [1.57, 0, .3], .8, c); b.add(sph(.2, 9, 6), { p: [x, at(x) + .1, .8], c: '#ffe9a0', glow: 1.6 }); }
    });
    return d;
  };

  /* 每個海域的佈景：[模型, 出現比重, 最小大小, 最大大小] */
  G.DECOR_MORE = Object.assign(G.DECOR_MORE || {}, {
    ice: { side: [['snowpile', 5, .8, 1.35], ['icespike', 3.4, .6, 1.15], ['frostkelp', 2.6, .8, 1.3], ['icecoral', 2.2, .8, 1.3], ['snowman', .4, .85, 1.1], ['star', 1.2, .8, 1.2]],
      over: ['icearch', 'icearch', 'lantern'], fish: ['#ffffff', '#ff9a5a', '#9fe8ff', '#ffd0a8'], beasts: ['whale', 'whale', 'turtle', 'manta'], n: 1 },
    vent: { side: [['basalt', 3.4, .7, 1.35], ['smoker', 1.8, .8, 1.35], ['tubeworm', 1.8, .8, 1.35], ['ember', 3.2, .8, 1.2], ['stones', 1.4, .5, 1.0], ['coralB', 1, .7, 1.2]],
      over: ['lavaarch'], fish: ['#ffb04a', '#ff6a3a', '#ffe08a', '#ffd9c0'], beasts: ['manta', 'whale'], n: .9 },
    palace: { side: [['potcoral', 3, .85, 1.35], ['goldpile', 2.6, .75, 1.25], ['stonelamp', 1.8, .85, 1.25], ['redpost', 1.5, .85, 1.15], ['coralA', 2, .7, 1.4], ['grass', 2.2, .8, 1.5], ['fan', 1.4, .8, 1.5], ['jar', .8, .8, 1.3]],
      over: ['paifang', 'paifang', 'lantern'], fish: ['#ffcf3a', '#ff5a3a', '#ffffff', '#ff9a4a'], beasts: ['turtle', 'manta', 'whale'], n: .85 },
    bloom: { side: [['bigshroom', 3.4, .75, 1.45], ['glowcrystal', 2.8, .65, 1.2], ['starcoral', 2.6, .85, 1.4], ['glowgrass', 4, .85, 1.5], ['coralC', .8, .7, 1.3], ['lamp', 1, .8, 1.4]],
      over: ['starvine'], fish: ['#ff8fe0', '#6ff5ff', '#ffe96a', '#b28bff'], beasts: ['manta', 'whale', 'turtle'], n: .85 },
  });

  /* ───────── 三種新殼：半徑約 0.6 ───────── */
  M.shellsMore = mats => {
    const out = {}, group = (...ms) => { const g = new T.Group(); for (const [geo, mat] of ms) { const m = new T.Mesh(geo, mat); m.castShadow = true; g.add(m); } return g; };
    { // 太鼓：鼓面朝後，跑起來一直看得到三巴紋
      const face = canvas(256, 256, (g, S) => {
        const r = g.createRadialGradient(S / 2, S / 2, S * .1, S / 2, S / 2, S * .5); r.addColorStop(0, '#fffaf0'); r.addColorStop(1, '#f0dcb4'); g.fillStyle = r; g.fillRect(0, 0, S, S); g.translate(S / 2, S / 2); g.strokeStyle = '#d8301a'; g.lineWidth = S * .035; g.beginPath(); g.arc(0, 0, S * .4, 0, TAU); g.stroke(); g.fillStyle = '#1b2a6b';
        for (let i = 0; i < 3; i++) { const a = i * TAU / 3 - 1.2, q = (t, r) => [Math.cos(a + t) * r * S, Math.sin(a + t) * r * S]; g.beginPath(); g.arc(...q(0, .175), S * .115, 0, TAU); g.fill(); g.beginPath(); for (let k = 0; k <= 20; k++) g.lineTo(...q(k / 20 * 2.05, .29 + .015 * k / 20)); for (let k = 20; k >= 0; k--) g.lineTo(...q(k / 20 * 2.05, .29 - .2 * Math.pow(1 - k / 20, 1.3))); g.fill(); }   // 三巴紋：圓頭加一條繞著外圈的尾巴
      });
      const b = new Build(), H = .43, R1 = C('#8c120c'), R2 = C('#f0402a'), wood = (v, n, uv) => mix(R1, R2, .45 + n.y * .0 + ((uv[0] * 14 | 0) & 1 ? .32 : .12) + (1 - Math.abs(v.y) / H) * .3);
      b.add(vessel([[.5, -H], [.585, -H * .5], [.615, 0], [.585, H * .5], [.5, H]], 28, 10), { r: [Math.PI / 2, 0, 0], face: true, c: wood, gloss: .75 });
      for (const s of [-1, 1]) { b.add(tor(.505, .045, 6, 28), { p: [0, 0, s * H], c: '#fff1d2', gloss: .3 }).add(tor(.553, .022, 4, 28), { p: [0, 0, s * (H - .15)], c: '#f2a818', gloss: .6 }); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; b.add(sph(.036, 6, 4), { p: [Math.cos(a) * .53, Math.sin(a) * .53, s * (H - .075)], c: '#ffd34a', gloss: .7 }); } b.add(cyl(.09, .09, .05, 10), { p: [s * .61, .04, 0], r: [0, 0, 1.57], c: '#f2a818', gloss: .7 }).add(tor(.115, .026, 5, 16), { p: [s * .665, -.05, 0], r: [0, 1.57, 0], c: '#f2a818', gloss: .7 }); }
      b.add(disc(.5, 24), { p: [0, 0, -H - .01], r: [0, Math.PI, 0], c: '#fbeccb' });
      out.drum = group([b.done(), mats.glaze], [one(q => q.add(disc(.49, 32), { p: [0, 0, H + .025], c: '#ffffff', gloss: .2 })), uber({ map: face, roughness: .55 }, { cau: .5 })]);
    }
    { // 紙燈籠：一圈圈竹骨，正後方寫著「殼」
      const paper = canvas(512, 256, (g, W, H) => {
        const r = g.createLinearGradient(0, 0, 0, H); r.addColorStop(0, '#d83a10'); r.addColorStop(.3, '#ff9230'); r.addColorStop(.55, '#ffbe58'); r.addColorStop(.8, '#ff8a28'); r.addColorStop(1, '#cc3410'); g.fillStyle = r; g.fillRect(0, 0, W, H);
        for (let i = 1; i < 11; i++) { g.fillStyle = 'rgba(150,50,10,.34)'; g.fillRect(0, i * H / 11, W, 3); g.fillStyle = 'rgba(255,246,210,.4)'; g.fillRect(0, i * H / 11 + 3, W, 3); }
        for (const x of [0, .5, 1]) { g.fillStyle = '#ffe9b8'; g.beginPath(); g.arc(x * W, H * .5, H * .285, 0, TAU); g.fill(); g.fillStyle = '#980e04'; g.font = `900 ${H * .4}px "Game","Chiron GoRound TC","PingFang TC","Microsoft JhengHei",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('殼', x * W, H * .515); }
      });
      const b = new Build(), body = one(q => q.add(vessel([[.27, -.47], [.42, -.4], [.56, -.22], [.61, 0], [.56, .22], [.42, .4], [.27, .47]], 28, 16), { r: [0, Math.PI, 0], c: '#ffffff', glow: .6, gloss: .15 }));
      for (const s of [-1, 1]) b.add(cyl(.29, .29, .13, 18), { p: [0, s * .51, 0], c: '#2a1a22', gloss: .6 }).add(tor(.29, .028, 5, 20), { p: [0, s * .455, 0], r: [1.57, 0, 0], c: '#f2a818', gloss: .6 });
      for (let i = 0; i < 6; i++) for (const s of [0]) { const y = -.33 + i * .132, r = .61 * Math.sqrt(1 - (y / .62) ** 2) * .995 + s; b.add(tor(r, .011, 3, 28), { p: [0, y, 0], r: [1.57, 0, 0], c: '#b8541a' }); }
      b.add(sweep([[-.2, .56, 0], [-.16, .74, 0], [0, .81, 0], [.16, .74, 0], [.2, .56, 0]], .026, 10, 5), { c: '#c9863a' });
      for (const s of [-1, 1]) { b.add(sweep([[s * .26, .55, .06], [s * .54, .5, .12], [s * .68, .26, .14]], .014, 6, 4, false), { c: '#f2a818' }).add(sph(.055, 8, 6), { p: [s * .68, .22, .14], c: '#0f9a84', gloss: .8 }).add(cyl(.035, .085, .32, 8), { p: [s * .68, .03, .14], c: ['#ffc62e', '#e23c1c'], sway: .02 }); }
      out.lamp = group([body, uber({ map: paper, roughness: .6, emissive: '#ff7a1e', emissiveIntensity: .16 }, { cau: .3 })], [b.done(), mats.glaze]);
    }
    { // 金元寶：亮晃晃的，中間圓肚子像螃蟹背了一座小山
      const b = new Build().add(ingotGeo(36), { p: [0, -.06, 0], r: [.12, 0, 0], s: [1.04, 1.02, 1.2], c: (v, n) => mix(mix(C('#c25a04'), C('#ffae0c'), .7 + v.y * 1.1 + n.y * .3), C('#ffe27a'), step(.6, 1, n.y) * .7), gloss: .5, glow: .5 });
      for (const [x, y, z, s] of [[-.62, .56, .1, .1], [.26, .56, .3, .075], [.5, .12, .5, .06]]) b.add(star4(), { p: [x, y, z], s, c: '#ffffff', glow: 3 });
      out.ingot = group([b.done(), uber({ metalness: .3, roughness: .3, envMapIntensity: 1.1 }, { rim: 1.1, cau: .7 })]);
    }
    return out;
  };
  // 四角亮星：貼在金子上的閃光
  const star4 = () => { const g = new T.BufferGeometry(), p = []; for (const q of [0, 1]) for (let i = 0; i < 8; i++) { const a = i * TAU / 8, c = (i + 1) * TAU / 8, r = i & 1 ? .3 : 1.7, t = i & 1 ? 1.7 : .3; const A = [Math.cos(a) * r, Math.sin(a) * r, 0], B = [Math.cos(c) * t, Math.sin(c) * t, 0], Z = [0, 0, q ? -.3 : .3]; p.push(...Z, ...(q ? B : A), ...(q ? A : B)); } g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g; };

  Object.assign(M.shardColors, {
    iceblock: ['#c4f1ff', '#3fb0ea', '#ffffff', '#ff6a34'], icebar: ['#c4f1ff', '#3fb0ea', '#ffffff', '#ff4a22'], icicle: ['#ffffff', '#8fdcff', '#1565bd'], slider: ['#ffffff', '#8fe0ff', '#3fb0ea', '#ff6a34'],
    lavarock: ['#1c1526', '#453248', '#ff4e0e', '#ffd34a'], lavabar: ['#1c1526', '#8d6f7d', '#ff7a1e', '#ffc21a'], chimney: ['#453248', '#1c1526', '#ff4e0e', '#ff3a4e'],
    goldpot: ['#ffc62e', '#fff0a0', '#1550b8', '#fff1d2'], archway: ['#e23c1c', '#ffc62e', '#0f9a84'], lion: ['#fff6e2', '#25c0a0', '#e23c1c', '#ffc62e'],
    mushroom: ['#ff6ad0', '#6ff5ff', '#8f8dff', '#ffe96a'], vine: ['#c04ae0', '#38e8ff', '#ff6ad0', '#ffe96a'], crystal: ['#b03cff', '#28d8ff', '#ff5ac0', '#ffd0ff'],
    puffer: ['#ffb21c', '#ff7a1c', '#fff6e0', '#ff4f7a'], tentacle: ['#9c1c62', '#4d0d3a', '#ffedcf'], tentlow: ['#9c1c62', '#4d0d3a', '#ffedcf'],
    drum: ['#e0301c', '#fff1d2', '#ffc62e', '#1b2a6b'], lamp: ['#ff8a2a', '#ffd98a', '#c4200e', '#2a1a22'], ingot: ['#ffd02e', '#fff6b8', '#e08a10'],
  });
})();
