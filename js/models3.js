'use strict';
/* 竹滑軌、珍珠小偷、章魚王的炸彈：模型和各自的動作。
   顏色各有分工，遠遠就分得開：嫩綠＝踩上去滑，金色光圈＝追上去抓，桃紅軟墊加星星＝踩下去。 */
(() => {
  const { T, TAU, clamp, Build, sweep, skin, vessel, stick } = G.paint, M = G.models, CF = G.CFG, U = G.U;
  const V = (x, y, z) => new T.Vector3(x, y, z), C = h => new T.Color(h), mix = (a, b, t) => new T.Color().lerpColors(a, b, clamp(t, 0, 1));
  const step = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
  const sph = (r = 1, w = 12, h = 8) => new T.SphereGeometry(r, w, h), cyl = (a, b, h, s = 12, open = false) => new T.CylinderGeometry(a, b, h, s, 1, open), tor = (R, r, a = 6, b = 20) => new T.TorusGeometry(R, r, a, b), box = (x, y, z) => new T.BoxGeometry(x, y, z);
  const one = f => { const b = new Build(); f(b); return b.done(); }, star = M.star, HP = Math.PI / 2;
  const _m = new T.Matrix4(), _q = new T.Quaternion(), _p = V(0, 0, 0), _s = V(1, 1, 1), _e = new T.Euler(), _w = V(0, 0, 0);
  const RY = () => CF.RAIL_Y || 3.5, RR = .18, PITCH = 2, RAMP = 4.6;             // 軌道頂面的高度、竹筒半徑、竹節間隔、從跳板到上面的斜段長

  /* ───────── 模型 ───────── */
  M.extras = () => {
    const g = {}, L1 = C('#a8dc22'), L2 = C('#3fa81c'), L3 = C('#0b5a2c'), GOLD = C('#ffc21a'), RED = C('#ff4a2a'), CREAM = C('#fff3dc');
    const bam = (v, n) => n.y > 0 ? mix(L2, L1, n.y * 1.1) : mix(L2, L3, -n.y);
    // 一節竹子：沿 Z 躺著，中段微微收腰，節上一圈奶油色的凸起
    g.railSeg = one(b => {
      b.add(new T.CylinderGeometry(RR, RR, PITCH, 12, 4, true), { r: [HP, 0, 0], warp: v => { const k = 1 - .13 * Math.sin((v.y / PITCH + .5) * Math.PI); v.x *= k; v.z *= k; }, gloss: .55, glow: .22, c: v => { const y = -v.z / RR; return y > 0 ? mix(L2, L1, y * 1.1) : mix(L2, L3, -y); } });
      b.add(tor(RR * .98, .045, 6, 14), { p: [0, 0, PITCH / 2], c: CREAM.getStyle(), gloss: .5, glow: .5 }).add(tor(RR * .99, .022, 5, 14), { p: [0, 0, PITCH / 2 - .10], c: '#2f9a34', glow: .3 });
    });
    // 吊在下面的玻璃浮球：軌道靠它浮著，路面上不用立柱子
    g.railBuoy = one(b => {
      b.add(sph(.30, 16, 12), { p: [0, -.62, 0], c: ['#0a7f92', '#7ff0e0'], gloss: 1, glow: .5 }).add(tor(.305, .022, 5, 20), { p: [0, -.62, 0], r: [HP, 0, 0], c: '#fff3dc' });
      for (let i = 0; i < 3; i++) b.add(tor(.305, .020, 5, 20), { p: [0, -.62, 0], r: [0, i * TAU / 6, 0], c: '#fff3dc' });
      b.add(cyl(.05, .09, .16, 8), { p: [0, -.29, 0], c: '#e2ae5c' }); for (const z of [-.07, 0, .07]) b.add(tor(RR * 1.12, .042, 5, 14), { p: [0, 0, z], c: '#ff4a2a', gloss: .3, glow: .3 });
    });
    // 起點的喇叭口、盡頭的紅球：紅色＝到底了
    g.railHead = one(b => b.add(vessel([[RR * .9, 0], [RR * 1.15, .16], [RR * 1.9, .42], [RR * 2.0, .5], [RR * 1.6, .5], [RR * .8, .2]], 18, 14), { r: [HP, 0, 0], c: v => v.y > .36 ? CREAM : GOLD, gloss: .6, glow: .8 }));
    g.railEnd = one(b => {
      b.add(sph(.34, 18, 12), { p: [0, 0, -.12], c: v => Math.abs(v.y) < .07 ? CREAM : RED, gloss: .6, glow: .9 }).add(tor(RR * 1.3, .06, 6, 16), { p: [0, 0, .2], c: '#ffc21a', gloss: .6, glow: .7 });
      for (const s of [-1, 1]) b.add(sph(1, 8, 6), { p: [s * .34, .02, -.12], s: [.10, .10, .10], c: '#ffc21a', glow: .9 });
    });
    // 滑到最後穿過去的大金圈
    g.railHoop = one(b => {
      const D = C('#e08a00'), Y = C('#ffd23a'); b.add(tor(1.55, .13, 10, 44), { c: v => mix(D, Y, .5 + v.y * .4 + v.z * 2), gloss: .7, glow: 1.0 }).add(tor(1.55, .05, 6, 44), { p: [0, 0, .13], c: '#fff6d8', glow: 1.4 });
      for (let i = 0; i < 10; i++) { const a = (i + .5) / 10 * TAU, c = ['#ff3d72', '#12b5a6', '#fff6e0', '#2f7bff', '#ff8a1c'][i % 5]; b.add(sph(1, 10, 7), { p: [Math.cos(a) * 1.55, Math.sin(a) * 1.55, .15], s: [.13, .13, .09], c, gloss: .9, glow: .9 }); }
      star(b, [0, 1.62, .16], [0, 0, 0], .62, '#ffb608');
    });
    // 上軌點：一塊往上翹的竹筏跳板，兩根小旗竿夾道
    g.railPad = one(b => {
      const n = 7, y = z => .05 + .32 * Math.pow(clamp((1.1 - z) / 2.2, 0, 1), 1.7);
      for (let i = 0; i < n; i++) { const x = (i - 3) * .27, pts = []; for (let k = 0; k <= 4; k++) { const z = 1.1 - k * .55; pts.push([x, y(z) + .06, z]); } b.add(sweep(pts, .125, 8, 8), { c: (v, nn) => mix(bam(v, nn), CREAM, i & 1 ? .0 : .42), gloss: .5, glow: .3 }); }
      for (const z of [.72, -.62]) b.add(sweep([[-.98, y(z) + .10, z], [-.5, y(z) + .20, z], [.5, y(z) + .20, z], [.98, y(z) + .10, z]], .05, 10, 6), { c: '#ff4a2a', glow: .4 });
      for (const s of [-1, 1]) { b.add(cyl(.05, .06, 1.7, 8), { p: [s * 1.06, .85, -.2], c: ['#12733c', '#a8e650'], gloss: .6, glow: .4 }).add(sph(.10, 10, 8), { p: [s * 1.06, 1.74, -.2], c: '#ffc21a', gloss: .7, glow: 1.2 });
        const f = new T.BufferGeometry(); f.setAttribute('position', new T.Float32BufferAttribute([0, .34, 0, 0, -.34, 0, .74, .02, 0], 3)); f.computeVertexNormals(); b.add(f, { p: [s * 1.10, 1.40, -.2], s: [s, 1, 1], c: '#ff4a2a', two: true, glow: .7, sway: v => v.x * .25 }); }
    });
    // 從跳板彎上去接到第一截的斜竹。弧度照著螃蟹被彈上去的路線
    g.railRamp = H => one(b => {
      const pts = [[0, .16, .3], [0, .34, -.25], [0, H * .40, -1.15], [0, H * .72, -2.2], [0, H - RR - .16, -3.5], [0, H - RR, -RAMP + .5], [0, H - RR, -RAMP - .1]]; b.add(sweep(pts, RR, 22, 10), { c: bam, gloss: .55, glow: .22 });
      const cv = new T.CatmullRomCurve3(pts.map(p => V(...p))); for (const t of [.12, .34, .56, .78]) { const p = cv.getPointAt(t), d = cv.getTangentAt(t); b.add(cyl(RR * 1.16, RR * 1.16, .08, 12), { m: stick(p, d), c: '#fff3dc', glow: .5 }); }
    });

    /* 珍珠小偷：頭上綁頭巾、戴黑眼罩的小章魚，背一大包綠底白卷草紋的布包。原點在腳底，臉朝 -Z */
    const S1 = C('#d2c4ff'), S2 = C('#8d6cff'), S3 = C('#5a3bd0'), CL = C('#14964a'), CD = C('#0a6a38'), HY = 0;
    const hr = .43, head = (v, n) => mix(mix(S2, S1, step(-.4, .9, n.y)), S3, step(-.2, -.9, n.y) * .6), on = (x, y, k = 1) => { const r = hr * k; return [x, y, -Math.sqrt(Math.max(.001, r * r - x * x - y * y))]; };
    g.thiefHead = one(b => {
      b.add(sph(hr, 24, 16), { p: [0, HY, 0], s: [1, 1.04, 1], c: head, gloss: .5, glow: .3 });
      // 眼罩：貼著臉的一條黑帶，後腦打結
      b.add(new T.SphereGeometry(hr * 1.03, 28, 5, 0, TAU, 1.20, .52), { c: '#17121f', gloss: .3, glow: .1 }); for (const s of [-1, 1]) b.add(sph(1, 10, 6), { p: [s * .11, .06, hr * 1.06], r: [0, 0, s * .5], s: [.12, .06, .05], c: '#17121f' });
      // 頭巾：包住頭頂的白底藍點布，下巴打結
      b.add(new T.SphereGeometry(hr * 1.07, 24, 7, 0, TAU, 0, 1.02), { c: '#fffaf0', glow: .25 }).add(tor(hr * .93, .035, 5, 26), { p: [0, hr * .56, 0], r: [HP, 0, 0], c: '#2456d8', glow: .3 });
      for (const s of [-1, 1]) b.add(sph(1, 10, 6), { p: [s * .15, .40, .20], r: [0, s * .5, s * .7], s: [.17, .07, .09], c: '#fffaf0', glow: .25 });
      for (const s of [-1, 1]) b.add(sph(1, 9, 5), { p: on(s * .27, -.15, 1.0), r: [0, -s * .7, 0], s: [.07, .045, .03], c: '#ff8fb8', glow: .5 });
    });
    const eyes = f => one(b => { for (const s of [-1, 1]) f(b, s); });
    g.thiefSly = eyes((b, s) => { // 半瞇眼、斜斜的賊笑
      const p = on(s * .165, .055, 1.02); b.add(sph(1, 14, 10), { p, s: [.125, .105, .06], c: '#ffffff', gloss: 1, glow: .7 }).add(sph(1, 10, 8), { p: [p[0] + .035, p[1] - .015, p[2] - .045], s: [.05, .062, .03], c: '#17121f', gloss: 1 }).add(box(.27, .075, .07), { p: [p[0], p[1] + .085, p[2] - .015], r: [0, 0, -s * .38], c: '#17121f' });
      if (s > 0) b.add(sweep([[-.11, -.19], [0, -.225], [.13, -.15]].map(q => on(q[0], q[1], 1.03)), .02, 8, 5, 'end'), { c: '#3a1f86' });
    });
    g.thiefPanic = eyes((b, s) => { // 被追到了：眼睛瞪圓、嘴巴張開
      const p = on(s * .175, .07, 1.02); b.add(sph(1, 16, 12), { p, s: [.165, .185, .08], c: '#ffffff', gloss: 1, glow: .8 }).add(sph(1, 9, 7), { p: [p[0], p[1], p[2] - .075], s: [.045, .05, .025], c: '#17121f', gloss: 1 });
      if (s > 0) b.add(sph(1, 12, 8), { p: on(0, -.19, 1.0), s: [.085, .11, .05], c: '#3a0f4a' }).add(sph(1, 8, 5), { p: [0, -.235, -.40], s: [.05, .04, .03], c: '#ff6f9a', glow: .4 });
    });
    g.thiefDizzy = eyes((b, s) => { // 轉圈圈眼
      const p = on(s * .175, .06, 1.0), q = []; b.add(sph(1, 14, 10), { p, s: [.17, .17, .07], c: '#ffffff', glow: .7 }); for (let i = 0; i <= 22; i++) { const a = i / 22 * TAU * 2.1 * s, r = .02 + i / 22 * .115; q.push([p[0] + Math.cos(a) * r, p[1] + Math.sin(a) * r, p[2] - .072 + r * .16]); } b.add(sweep(q, .017, 32, 4), { c: '#17121f' });
      if (s > 0) b.add(sweep([[-.12, -.20], [-.06, -.17], [0, -.21], [.06, -.17], [.12, -.20]].map(e => on(e[0], e[1], 1.03)), .02, 12, 5, 'end'), { c: '#3a1f86' });
    });
    g.thiefBody = one(b => b.add(sph(1, 18, 10), { p: [0, .58, -.05], s: [.32, .46, .30], c: ['#5a3bd0', '#a58cff'], gloss: .5, glow: .3 }).add(sweep([[-.27, .90, .10], [-.18, .86, -.25], [.10, .58, -.37], [.34, .38, -.02]], .05, 14, 7), { c: '#0f8a44', glow: .3 }));      // 斜背的布帶
    g.thiefBag = one(b => { // 原點在布包中心
      const E = [.56, .50, .50], at = (x, y, k = 1) => V(x * E[0] * k, y * E[1] * k, Math.sqrt(Math.max(.02, 1 - x * x - y * y)) * E[2] * k);
      b.add(sph(1, 26, 16), { s: E, warp: v => { const h = step(.55, 1, v.y); v.x *= 1 - h * .35; v.z *= 1 - h * .35; }, c: v => mix(CD, CL, .55 + v.y * .6), gloss: .15, glow: .4 });
      // 白色卷草紋：一個個漩渦貼在布面上，背面朝鏡頭那側最多
      const curl = (x, y, r, dir) => { const q = []; for (let i = 0; i <= 14; i++) { const t = i / 14, a = dir * t * TAU * 1.25 + x * 3, k = r * (1 - t * .82); q.push(at(clamp(x + Math.cos(a) * k, -.93, .93), clamp(y + Math.sin(a) * k, -.9, .75), 1.015)); } b.add(sweep(q, .026, 20, 4), { c: '#f4fff2', glow: .5 }); };
      curl(-.40, .22, .26, 1); curl(.34, .36, .24, -1); curl(.02, -.18, .27, 1); curl(.56, -.20, .22, 1); curl(-.55, -.34, .22, -1); curl(.22, -.62, .2, -1); curl(-.12, .56, .17, 1);
      // 包巾頂端的結，縫裡塞滿珍珠
      for (const s of [-1, 1]) b.add(sph(1, 12, 7), { p: [s * .26, .54, 0], r: [0, 0, s * .55], s: [.27, .10, .13], c: ['#0a6a38', '#1fb45c'], glow: .4 }); b.add(sph(.13, 10, 8), { p: [0, .50, 0], c: '#14964a', glow: .4 });
      for (const [x, y, z, r] of [[-.17, .50, .20, .14], [.12, .52, .22, .155], [.0, .58, .10, .13], [.30, .42, .20, .12], [-.34, .40, .18, .115]]) b.add(sph(r, 12, 9), { p: [x, y, z], c: ['#ffb84a', '#fff0c0'], gloss: .9, glow: 1.4 });
    });
    g.thiefLeg = one(b => b.add(sweep([[0, 0, 0], [.14, -.08, 0], [.22, -.24, .01], [.25, -.38, 0], [.36, -.41, 0]], t => .085 * (1 - t * .55), 10, 7, 'end'), { c: (v) => mix(S1, S2, .3 - v.y * 1.6), gloss: .5, glow: .3 }));

    /* 炸彈：圓滾滾的深藍身體、大眼睛，頭頂是跟河豚同一套的桃紅軟墊加星星＝踩我。引線從後面冒火花 */
    const N1 = C('#5a62d8'), N2 = C('#1c1f5c');
    g.bomb = one(b => {
      b.add(sph(1, 26, 18), { p: [0, .47, 0], s: [.64, .47, .62], c: (v, n) => mix(N2, N1, .28 + n.y * .5 + Math.max(0, n.z) * .3), gloss: .85, glow: .35 }).add(tor(.655, .055, 7, 34), { p: [0, .40, 0], r: [HP, 0, 0], s: [1, .97, 1], c: '#ff7a1c', gloss: .5, glow: .9 });
      for (const s of [-1, 1]) b.add(sph(1, 10, 6), { p: [s * .40, .30, .51], r: [0, s * .7, 0], s: [.10, .06, .04], c: '#ff6f86', glow: .6 }).add(sph(1, 12, 7), { p: [s * .30, .035, .12], s: [.20, .07, .26], c: '#ff7a1c', glow: .4 });
      b.add(sweep([[-.08, .27, .625], [0, .245, .64], [.08, .27, .625]], .02, 6, 5), { c: '#0c0e30' });
      b.add(sweep([[.30, .66, -.42], [.44, .84, -.50], [.60, .86, -.46], [.68, .98, -.40]], .035, 10, 6), { c: '#ffe0a0', glow: .5 }).add(cyl(.10, .12, .1, 10), { p: [.29, .67, -.41], r: [-.6, 0, -.4], c: '#ff7a1c', gloss: .5 });
    });
    g.bombTop = one(b => { // 大按鈕：原點在貼著身體的那一面，被踩、倒數都會彈
      b.add(cyl(.46, .50, .07, 26), { p: [0, .0, 0], c: '#fffaf0', gloss: .5, glow: .6 }).add(sph(1, 22, 8), { p: [0, .04, 0], s: [.42, .115, .40], c: ['#d81a56', '#ff5f8f'], gloss: .6, glow: .9 }); star(b, [0, .15, .01], [.12, HP, 0], .42, '#ffb608');
    });
    const bp = s => [s * .215, .53, .555];
    g.bombEye = eyes((b, s) => { const p = bp(s); b.add(sph(1, 16, 12), { p, r: [-.1, s * .32, 0], s: [.15, .17, .07], c: '#ffffff', gloss: 1, glow: .9 }).add(sph(1, 12, 8), { p: [p[0] - s * .015, p[1] - .01, p[2] + .055], s: [.075, .09, .03], c: '#12092a', gloss: 1 }).add(sph(.026, 7, 5), { p: [p[0] + .02, p[1] + .04, p[2] + .085], c: '#ffffff', glow: 2 }); });
    g.bombShut = eyes((b, s) => { const p = bp(s); for (const k of [-1, 1]) b.add(box(.20, .05, .05), { p: [p[0], p[1] + k * .045, p[2] + .035], r: [0, s * .32, k * s * .5], c: '#fffaf0', glow: 1.2 }); });       // 「＞＜」緊閉
    return g;
  };
  Object.assign(M.shardColors, { bomb: ['#3a42b8', '#1c1f5c', '#ff7a1c', '#ff4f8a', '#ffc21a'] });

  /* ───────── 滑軌 ─────────
     沒踩上去、或滑完了，整條就一節節縮掉：竹子跟鏡頭差不多高，留著會從眼前掃過去 */
  G.RailView = class {
    constructor(v, r, p) {
      const w = v.w, K = w.models, mt = w.mats.matte, Y = RY(), y = Y - RR, first = r.parts[0], last = r.parts[r.parts.length - 1], X = q => G.laneX(q.lane); Object.assign(this, { v, r, p, off: 0, t: -1, hoopT: 0, seen: 0, Y });
      const segs = this.segs = [], buoys = this.buoys = [], ends = this.ends = [], heads = this.heads = [];
      r.parts.forEach((q, i) => {
        const s0 = i || !p ? q.s0 - (i ? 1 : 0) : p.s + RAMP, len = q.s1 - s0, n = Math.max(1, Math.round(len / PITCH)), d = len / n, x = X(q);
        for (let k = 0; k < n; k++) { segs.push({ x, y, s: s0 + (k + .5) * d, z: d / PITCH }); if (k % 3 === 1) buoys.push({ x, y, s: s0 + k * d, z: 1 }); }
        if (i) heads.push({ x, y, s: s0, z: 1 }); if (q !== last) ends.push({ x, y, s: q.s1, z: 1 });
      });
      const mk = (geo, list, cast) => { const m = v.inst(geo, mt, list.map(e => _m.compose(_p.set(e.x, e.y, -e.s), _q.identity(), _s.set(1, 1, e.z)).clone()), { cast }); if (m) list.m = m; return list; };
      this.sets = [mk(K.railSeg, segs, true), mk(K.railBuoy, buoys, !w.opt.phone), mk(K.railHead, heads, false), mk(K.railEnd, ends, false)];
      if (!K.railRampG) K.railRampG = K.railRamp(Y); this.ramp = v.mesh(K.railRampG, mt, { p: [X(first), 0, -(p ? p.s : first.s0 - RAMP)], cast: true });
      this.hoop = v.mesh(K.railHoop, mt, { p: [X(last), Y + 1.0, -last.s1], cast: false });
      this.glow = v.mesh(this.lights(r, X, Y), this.mat = w.shine.rail.clone(), { own: true, order: 5.1 }); Object.assign(this.mat.uniforms, U, { uK: { value: 1 }, uS: { value: -99 } }); v.own.push(this.mat);
    }
    // 光：竹子兩側往前跑的箭羽、換軌處指向隔壁的大箭頭，全部併成一次畫
    lights(r, X, Y) {
      const p = [], u = [], a = [], idx = [], g = new T.BufferGeometry(), quad = (c, uv, k) => { const n = p.length / 3; c.forEach((q, i) => { p.push(...q); u.push(...uv[i]); a.push(...k[i]); }); idx.push(n, n + 1, n + 2, n + 2, n + 1, n + 3); }, UV = [[0, 0], [1, 0], [0, 1], [1, 1]], y = Y - RR * .7;
      r.parts.forEach((q, i) => {
        const x = X(q), next = r.parts[i + 1], n = Math.ceil((q.s1 - q.s0) / 12), kind = next ? 0 : 2;                                                     // 2：最後一截，尾端轉金色。小數是竹子前面那段引道：早一點換過去也有光接住
        for (let k = 0; k < n; k++) { const a0 = i ? q.s0 - 7 : q.s0 + 3, A = a0 + (q.s1 - a0) * k / n, B = a0 + (q.s1 - a0) * (k + 1) / n; quad([[x - .62, y, -A], [x + .62, y, -A], [x - .62, y, -B], [x + .62, y, -B]], UV, [A, A, B, B].map(s => [kind + (i ? clamp((q.s0 - s) / 7, 0, .9) : 0), q.s1 - s, s])); }
        if (!next) return; const dir = Math.sign(next.lane - q.lane), x0 = x + dir * .38, x1 = X(next) - dir * .30, h = .78, top = Y + 1.25, from = Math.max(q.s0 + 2, next.s0 - 2), rows = Math.max(2, Math.round((q.s1 - from) / 6));
        for (let k = 0; k < rows; k++) { const s = from + (q.s1 - .4 - from) * k / (rows - 1); quad([[x0, top - h, -s], [x1, top - h, -s], [x0, top + h, -s], [x1, top + h, -s]], UV, [0, 1, 2, 3].map(() => [1, k, s])); }
      });
      g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setAttribute('aR', new T.Float32BufferAttribute(a, 3)); g.setIndex(idx); g.computeBoundingSphere(); return g;
    }
    tick(t, dt, run, near) {
      const r = this.r, on = run.rail === r; this.mat.uniforms.uS.value = near ? run.s : -99;
      const h = this.hoop, last = r.parts[r.parts.length - 1]; if (near && run.s > last.s1 - .3 && !this.hoopT && (on || run.y > this.Y - .8)) this.hoopT = .001;
      if (this.hoopT) { this.hoopT += dt; const k = this.hoopT / .32; h.visible = k < 1; h.scale.setScalar(1 + k * 2.2); h.scale.z = 1 - k * .9; } else if (h.visible) { const q = 1 + Math.sin(t * 5) * .04; h.scale.set(q, q, q); h.rotation.z = Math.sin(t * 1.4) * .22; }        // 穿過去就往外炸開，不會套到鏡頭
      if (this.t < 0) { if (!near || on || run.s < (this.p ? this.p.s : r.s0) + .95) return; this.t = 0; this.at = run.s; }
      if (this.off) return; this.t += dt; let live = false;
      for (const list of this.sets) if (list.m) { for (let i = 0; i < list.length; i++) { const e = list[i], k = 1 - clamp((this.t - Math.max(0, e.s - this.at) * .012) / .22, 0, 1), q = k * k * (3 - 2 * k); if (k > 0) live = true; list.m.setMatrixAt(i, _m.compose(_p.set(e.x, e.y, -e.s), _q.identity(), _s.set(q, q, e.z * (k > 0 ? 1 : 0)))); } list.m.instanceMatrix.needsUpdate = true; }
      const k = Math.max(0, 1 - this.t / .25); this.mat.uniforms.uK.value = k; this.glow.visible = k > 0; const rk = Math.max(0, 1 - this.t / .12); this.ramp.scale.x = this.ramp.scale.y = Math.max(.001, rk); this.ramp.visible = rk > 0; if (!this.hoopT) { h.scale.setScalar(Math.max(.001, k)); h.visible = k > 0; }
      if (!live) { this.off = 1; for (const l of this.sets) if (l.m) l.m.visible = false; }
    }
  };
  // 螃蟹在軌道上：腳邊的火花和水沫，做花招時甩出一圈星星
  const GRN = C('#b8ff5a'), YEL = C('#ffe08a'), WHT = C('#ffffff'), HOT = C('#ffa52a');
  G.railSpray = (w, dt, run, f) => {
    const R = Math.random, v = w.vel, rx = -f.dz, rz = f.dx, low = w.opt.low, tk = run.trick > 0 ? run.trick : 0, was = w.trickWas || 0; w.trickWas = tk;
    if (tk > was) { // 剛開始轉
      w.ring(f.x, run.y + .7, f.z, '#4fc010', 1.5, 1, .26); for (let i = 0, n = low ? 9 : 18; i < n; i++) { const a = i / n * TAU, c = Math.cos(a) * 6, s = Math.sin(a); w.spark(1, f.x, run.y + .8, f.z, rx * c + v.x, s * 6 + 1.5, rz * c + v.z, .34 + R() * .3, .5, i % 3 ? GRN : WHT, 6, 1.4); }
    }
    if (!run.rail || tk > 0 || run.y < RY() - .5) return;
    for (let i = (low ? 34 : 80) * dt; i > R(); i--) { const s = R() < .5 ? -1 : 1, o = s * .16, b = .1 + R() * .5; w.spark(R() < .3 ? 1 : 3, f.x + rx * o - f.dx * b, run.y + .02, f.z + rz * o - f.dz * b, v.x * .45 + rx * s * (1 + R() * 3), 1.2 + R() * 3.4, v.z * .45 + rz * s * (1 + R() * 3), .16 + R() * .22, .26 + R() * .28, R() < .5 ? YEL : HOT, 12, .6); }
    for (let i = (low ? 12 : 30) * dt; i > R(); i--) { const s = R() < .5 ? -1 : 1; w.drop(f.x + rx * s * .22, run.y - .05, f.z + rz * s * .22, v.x * .5 + rx * s * (1.5 + R() * 2), 1 + R() * 2, v.z * .5 + rz * s * (1.5 + R() * 2), .06 + R() * .1, .5, WHT, .85, 12); }
  };

  /* ───────── 珍珠小偷 ───────── */
  const SWEAT = C('#bff0ff'), PEARL = C('#ffc65a'), LEGS = 6, HEAD = 1.36, BAG = .68;      // 頭要高過布包，從背後才看得到牠回頭的表情
  G.Thief = class {
    constructor(w) {
      const K = w.models, mt = w.mats.matte, sh = !w.opt.low; this.w = w; this.g = new T.Group(); this.g.visible = false; this.g.rotation.order = 'YXZ'; w.scene.add(this.g);
      const mk = (geo, to) => { const m = new T.Mesh(geo, mt); m.castShadow = sh; to.add(m); return m; }, grp = (to, y) => { const g = new T.Group(); g.position.y = y; to.add(g); return g; };
      this.b = grp(this.g, 0); mk(K.thiefBody, this.b); this.head = grp(this.b, HEAD); this.head.position.z = -.10; mk(K.thiefHead, this.head); this.faces = { sly: mk(K.thiefSly, this.head), panic: mk(K.thiefPanic, this.head), dizzy: mk(K.thiefDizzy, this.head) }; this.bag = mk(K.thiefBag, this.b); this.bag.position.set(0, BAG, .44);
      this.legs = new T.InstancedMesh(K.thiefLeg, mt, LEGS); this.legs.castShadow = sh; this.legs.frustumCulled = false; this.b.add(this.legs);
      this.mark = new T.Mesh(w.kitGeo.beam, w.shine.beam.thief); this.mark.frustumCulled = false; this.mark.renderOrder = 5; this.mark.visible = false; w.scene.add(this.mark);
      this.at = {}; this.warm = false; this.reset();
    }
    reset() { this.th = null; this.in = this.ph = this.yaw = this.hy = this.pan = this.vx = this.step = 0; this.lookT = .5; this.look = 0; this.state = ''; this.g.visible = this.mark.visible = false; this.bag.visible = true; this.bag.scale.setScalar(1); }
    face(n) { for (const k in this.faces) this.faces[k].visible = k === n; }
    pose(run, lift) { // 規則給的位置換成畫面座標；lift 之外的位移由各狀態自己加
      const q = run.thiefAt ? run.thiefAt(this.at) || this.at : null; if (!q || !q.seg) return false; const s = q.seg, B = this.w.base; this.seg = s; this.g.position.set(s.wx(q.x, q.s) - B.x, (q.y || 0) + lift, s.wz(q.x, q.s) - B.z); this.lx = q.x; return true;
    }
    push(side, ahead) { const s = this.seg, p = this.g.position; p.x += s.rx * side + s.dx * ahead; p.z += s.rz * side + s.dz * ahead; }
    update(dt, run) {
      const g = this.g, T0 = U.uTime.value;
      if (this.warm) { g.visible = this.mark.visible = true; g.position.set(1, 1, -15); this.mark.position.set(1, 0, -15); for (const k in this.faces) this.faces[k].visible = true; this.run6(0, 1); return; }
      const th = run.thief; if (!th) { if (this.th) this.reset(); return; }
      if (this.th !== th) { this.reset(); this.th = th; this.side = th.x > 0 ? 1 : -1; this.px = th.x; }
      if (!this.pose(run, 0)) return; const s = this.seg, near = clamp(1 - (th.gap - 5) / 9, 0, 1), first = th.state !== this.state; this.state = th.state; g.visible = true;
      const vx = dt > 0 ? clamp((this.lx - this.px) / dt, -16, 16) : 0; this.px = this.lx; this.vx = damp(this.vx, vx, 12, dt);
      let dy = (s.yaw - this.yaw) % TAU; if (dy > Math.PI) dy -= TAU; if (dy < -Math.PI) dy += TAU; this.yaw += dy * (this.in ? 1 - Math.exp(-dt * 11) : 1);
      const far = step(9, 26, th.gap), sc = 1.22 + .72 * far;                     // 遠的畫大一點，才看得出是誰
      if (th.state === 'run') this.running(dt, th, near, sc, T0); else if (th.state === 'caught') this.caught(dt, th.st || 0, first, sc, T0, -th.gap); else this.gone(dt, th.st || 0, first, sc);
    }
    run6(ph, k) { for (let i = 0; i < LEGS; i++) { const a = (i + .5) / LEGS * TAU, o = ph + (i & 1 ? Math.PI : 0) + i * .5; this.legs.setMatrixAt(i, _m.compose(_p.set(Math.cos(a) * .17, .40, Math.sin(a) * .15), _q.setFromEuler(_e.set(Math.cos(o) * .75 * k, -a + Math.sin(o) * .35 * k, Math.max(0, Math.sin(o)) * .75 * k, 'YXZ')), _s.setScalar(1))); } this.legs.instanceMatrix.needsUpdate = true; }
    running(dt, th, near, sc, t) {
      const w = this.w, g = this.g, R = Math.random, v = w.vel; this.pan = damp(this.pan, near > .35 ? 1 : 0, 8, dt); const pan = this.pan;
      if (!this.in) { const p = g.position; for (let i = 0; i < 3; i++) w.burst(p.x - this.seg.rx * this.side, .3 + i * .5, p.z - this.seg.rz * this.side, { n: 14, v: 4, up: 6, size: .28, life: .8, spread: .8, vx: v.x * .7, vz: v.z * .7 }); }
      this.in = Math.min(1, this.in + dt / .5 + 1e-6); const e = 1 - this.in; if (e > 0) g.position.y += Math.sin(this.in * Math.PI) * 1.9;     // 從路邊翻進來
      const air = (th.y || 0) > .15 || e > .02, f = this.ph += dt * (13 + pan * 7), bob = air ? 0 : Math.abs(Math.sin(f)) * .13; g.position.y += bob;
      g.scale.setScalar(sc); g.rotation.set(-.16 - pan * .10 - (air ? .15 : 0), this.yaw - clamp(this.vx * .05, -.6, .6), -clamp(this.vx * .035, -.4, .4) + Math.sin(f) * .07);
      // 一下一下回頭偷看；快被追上時猛回頭
      if ((this.lookT -= dt) < 0) { this.look = this.look ? 0 : 1; this.lookT = this.look ? .55 + R() * .5 : pan > .5 ? .25 + R() * .3 : .9 + R() * 1.1; this.lookS = R() < .5 ? -1 : 1; }
      this.hy = damp(this.hy, this.look ? 2.75 * (this.lookS || 1) : 0, 13, dt); this.head.rotation.set(this.look * .10, this.hy, Math.sin(f) * .06); this.head.position.y = HEAD + Math.abs(Math.sin(f + .7)) * .05 + pan * .04; this.face(pan > .4 ? 'panic' : 'sly');
      const q = Math.sin(f * 1 - .8) * .08; this.bag.position.set(Math.sin(f - .5) * .05, BAG + Math.abs(Math.sin(f - .9)) * .10, .44); this.bag.rotation.set(-q, 0, Math.sin(f - .6) * .12); this.bag.scale.set(1 + q * .4, 1 - q * .5, 1); this.run6(f, air ? .5 : 1);
      if (!air && (this.step += dt) > .11) { this.step = 0; const p = g.position; w.burst(p.x - this.seg.dx * .3, .08, p.z - this.seg.dz * .3, { n: 3, v: 1.4, up: 2, size: .17, life: .45, col: '#f3e6c8', vx: v.x * .55, vz: v.z * .55 }); }
      if (pan > .3 && R() < dt * 16) { const p = g.position, a = R() * TAU; w.drop(p.x + Math.cos(a) * .3, p.y + 1.7 * sc, p.z + Math.sin(a) * .3, v.x * .8 + Math.cos(a) * 2.4, 3 + R() * 2, v.z * .8 + Math.sin(a) * 2.4, .13, .5, SWEAT, 1, 14); }
      if (R() < dt * 9) { const p = g.position; w.spark(1, p.x + (R() - .5) * .8, p.y + (.7 + R() * .7) * sc, p.z - this.seg.dz * .7, v.x * .9, .5, v.z * .9, .34 + R() * .2, .4, YEL); }
      // 腳下的金色光圈：跟寶物同一種記號，看了就想撞上去；越近越大越急
      const m = this.mark, k = (1.25 + near * .25 + Math.sin(t * (6 + near * 14)) * .05) * (1 - e * e); m.visible = true; m.position.set(g.position.x, 0, g.position.z); m.scale.set(k, .62, k);
    }
    caught(dt, st, first, sc, t, back) {
      const w = this.w, g = this.g, R = Math.random, v = w.vel, p = g.position; if (first) { this.dir = this.lx > .5 ? 1 : this.lx < -.5 ? -1 : this.side; this.mark.visible = false; this.face('dizzy'); }
      const u = clamp(st / .95, 0, 1); this.push(this.dir * (.6 + u * 3.6), back + 3 + u * 4); p.y += Math.sin(Math.min(1, u * 1.15) * Math.PI) * 2.1;                    // 彈到前面一側，不擋路
      if (first) { // 布包炸開，珍珠全灑出來
        w.ring(p.x, p.y + .9, p.z, '#ffd257', 5, 1, .45); w.ring(p.x, .08, p.z, '#ffffff', 5, 0, .5); for (let i = 0, n = w.opt.low ? 16 : 34; i < n; i++) { const a = R() * TAU, h = 1.5 + R() * 5; w.spark(2, p.x, p.y + 1, p.z, Math.cos(a) * h + v.x * .9, 5 + R() * 8, Math.sin(a) * h + v.z * .9, .28 + R() * .14, 1.1 + R() * .5, PEARL, 19, .3); if (i & 1) w.spark(1, p.x, p.y + 1, p.z, Math.cos(a) * h * 1.6 + v.x, R() * 7, Math.sin(a) * h * 1.6 + v.z, .5 + R() * .4, .55, i % 3 ? YEL : WHT, 4, 1.5); }
        w.burst(p.x, p.y + .8, p.z, { n: 16, v: 5, up: 5, size: .3, life: .6, spread: .5, col: '#1fb45c', vx: v.x * .8, vz: v.z * .8 });
      }
      const b = clamp(st / .14, 0, 1); this.bag.visible = b < 1; this.bag.scale.setScalar(1 + b * .7); this.hy = damp(this.hy, 0, 10, dt); this.head.rotation.set(Math.sin(t * 13) * .2, 0, Math.cos(t * 13) * .25);
      g.scale.setScalar(sc * (1 - step(.78, 1, u))); g.rotation.set(-.5 * Math.sin(u * 5), this.yaw + Math.PI + t * 11, this.dir * u * 1.4); this.run6(t * 24, .8);
      if (R() < dt * 26) { const a = t * 9 + R(); w.spark(1, p.x + Math.cos(a) * .6, p.y + 1.7, p.z + Math.sin(a) * .6, v.x * .9, .4, v.z * .9, .42, .35, YEL); }
    }
    gone(dt, st, first, sc) { // 溜了：回頭看一眼，翻個跟斗鑽進水牆（岸上就鑽進沙裡）
      const w = this.w, g = this.g, dry = w.seaside, v = w.vel, p = g.position; if (first) { this.dir = this.lx > .5 ? 1 : this.lx < -.5 ? -1 : this.side; this.mark.visible = false; this.wet = false; this.face('sly'); }
      const u = clamp(st / .62, 0, 1), W = (dry ? 5.3 : CF.W + .9) * this.dir - this.lx; this.push(W * u, u * 3); p.y += Math.sin(Math.min(1, u * (dry ? 1.0 : .86)) * Math.PI) * 2.9 - (dry && u > .9 ? (u - .9) * 12 : 0);
      this.hy = damp(this.hy, this.dir * 2.6 * (u < .8 ? 1 : 0), 14, dt); this.head.rotation.set(.1, this.hy, 0); g.scale.setScalar(sc); g.rotation.set(-u * u * TAU * .9, this.yaw - this.dir * u * .8, -this.dir * u * .4); this.run6(this.ph += dt * 24, .9);
      if (u >= 1) { if (!this.wet) { this.wet = true; w.burst(p.x, dry ? .4 : p.y + .5, p.z, { n: 40, v: 5.5, up: 7, size: .34, life: 1, spread: .8, vx: v.x * .5, vz: v.z * .5, col: dry ? '#f0d9a0' : null }); w.burst(p.x, dry ? .4 : p.y + .5, p.z, { n: 5, v: 3, up: 2.5, size: 2, life: .8, spread: .8, a: .4, grav: 4, vx: v.x * .5, vz: v.z * .5, col: dry ? '#f3e6c8' : null }); } g.visible = false; }
    }
  };

  /* ───────── 章魚王丟過來的炸彈 ─────────
     離螃蟹 .95 秒前落定；落點先亮紅圈。落地後兩顆往下的箭頭指著頭頂的星星按鈕 */
  let bombMat = null; const LAND = .95, FLY = .95;
  G.OB_VIEW = Object.assign(G.OB_VIEW || {}, {
    bomb: ({ view, w, o, g, x, s, add }) => {
      const K = w.models, mt = bombMat || (bombMat = G.paint.uber({ emissive: '#ff2a08', emissiveIntensity: 0, roughness: .6 }, { rim: 1.3 })), b = new T.Group(); g.add(b);
      add(K.bomb, mt, { to: b }); const top = add(K.bombTop, w.mats.matte, { to: b, p: [0, .90, 0] }), open = add(K.bombEye, w.mats.matte, { to: b, cast: false }), shut = add(K.bombShut, w.mats.matte, { to: b, cast: false });
      const mark = view.mesh(w.kitGeo.disk, w.shine.beam.bomb, { to: g, order: 1.4 }), hint = view.mesh(w.kitGeo.down, w.shine.beam.stomp, { to: g, p: [0, 1.25, 0], order: 5 }), from = V(0, 0, 0); let air = 0, hit = false, sq = 1, sv = 0, beat = 0, seen = 0, thrown = false, seed = o.r * 9;
      g.tick = (t, dt, run) => {
        const near = run.seg === view.seg, d = near ? s - run.s : 99, tm = d / Math.max(8, run.v), k = clamp((LAND + FLY - tm) / FLY, 0, 1), won = run.won, warm = seen < 2; seen++;
        mark.visible = warm || !won && tm < 3.1 && tm > -.1 && !hit; const pu = (1.02 + .10 * Math.sin(t * (6 + 12 * k))) * (.55 + .45 * clamp((3.1 - tm) * 3, 0, 1)); mark.scale.set(pu, 1, pu);
        if (!warm && (k <= 0 || won && !hit)) { b.visible = hint.visible = false; return; } b.visible = true;
        if (!thrown && !warm) { // 從章魚王手上丟出來；記在這段路的座標裡，搬世界時不用另外改
          thrown = true; const q = w.king, S = view.seg; if (q && q.alive) { const P = q.root.position, X = P.x + w.base.x - S.ox, Z = P.z + w.base.z - S.oz; from.set(X * S.rx + Z * S.rz - x, P.y - 1.5, -(X * S.dx + Z * S.dz - s)); q.toss && q.toss(from.x + x); } else from.set(0, 13, -16);
        }
        if (k < 1) { const e = k; b.position.set(from.x * (1 - e), from.y * (1 - e) + Math.sin(e * Math.PI) * 3.4, from.z * (1 - e)); b.rotation.set(-(1 - e) * 9, 0, (1 - e) * 2.5); b.scale.setScalar(1.5 - .35 * e); hint.visible = warm; top.scale.y = 1; open.visible = true; shut.visible = warm; mt.emissiveIntensity = 0;
          if (Math.random() < dt * 50) { b.getWorldPosition(_w); w.spark(3, _w.x, _w.y + .6, _w.z, 0, 1, 0, .5, .35, HOT); } return; }
        if (!hit && !warm) { hit = true; sq = .55; sv = 0; b.position.set(0, 0, 0); b.rotation.set(0, 0, 0); const [X, Y, Z] = view.at(x, .1, s); w.ring(X, .08, Z, '#ff8a3a', 3.2, 0, .45); w.burst(X, Y, Z, { n: 16, v: 4.5, up: 3.6, size: .24, life: .6, spread: .6, col: '#e8d6aa' }); w.onBomb && w.onBomb(o); }
        const h = Math.min(dt, .03); sv += ((1 - sq) * 240 - sv * 11) * h; sq = clamp(sq + sv * h, .4, 1.6);
        beat += dt * (2.0 + clamp(1 - tm / LAND, 0, 1) * 5.5); const q = beat % 1, pop = Math.exp(-q * 6), blink = q < .30;                                        // 倒數：越近眨得越快，每眨一下鼓一下、紅一下
        const wd = 1.15 * (1 + pop * .07) / Math.sqrt(sq); b.scale.set(wd, 1.12 * sq * (1 + pop * .05), wd); b.rotation.z = Math.sin(t * 5 + seed) * .05; open.visible = !blink; shut.visible = blink; top.scale.set(1 + pop * .12, 1 + Math.sin(t * 9) * .15 + pop * .4, 1 + pop * .12); mt.emissiveIntensity = pop * .55;
        hint.visible = d > -.5 && !won; hint.position.y = 1.42 + Math.sin(t * 7) * .10;
        if (d > -1 && Math.random() < dt * 40) { const [X, Y, Z] = view.at(x + .78, 1.12, s + .46); w.spark(Math.random() < .4 ? 1 : 3, X, Y, Z, (Math.random() - .5) * 2.4, 1 + Math.random() * 2, (Math.random() - .5) * 2.4, .22 + Math.random() * .2, .3, Math.random() < .5 ? YEL : HOT, 7, .6); }
      };
    },
  });
  // 踩中之後彈回去的那顆：身體、按鈕、眼睛併成一個（彈回去時閉著眼）
  G.bombBall = (K, mt) => { const g = new T.Group(); for (const k of ['bomb', 'bombTop', 'bombShut']) { const m = new T.Mesh(K[k], mt); m.position.y = (k === 'bombTop' ? .90 : 0) - .5; g.add(m); } return g; };
})();
