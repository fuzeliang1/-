'use strict';
/* 特效與獎勵：道具、彈床、終點拱門、章魚王的模型，以及狂潮光焰、拖尾、震波、碎光。
   發亮的東西都用「預乘透明度」：淺色路面上也看得到顏色，不會只剩一片白。 */
(() => {
  const { T, TAU, Build, sweep, skin, onSurface, stick, vessel, lathe, uber, canvas, clamp } = G.paint, U = G.U, S = G.sea, OUT = S.OUT;
  const C = h => new T.Color(h), V = (x, y, z) => new T.Vector3(x, y, z), mix = (a, b, t) => new T.Color().lerpColors(a, b, clamp(t, 0, 1));
  const step = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
  const sph = (r = 1, w = 12, h = 8) => new T.SphereGeometry(r, w, h), cyl = (a, b, h, s = 12, open = false) => new T.CylinderGeometry(a, b, h, s, 1, open), tor = (R, r, a = 6, b = 20) => new T.TorusGeometry(R, r, a, b), box = (x, y, z) => new T.BoxGeometry(x, y, z);
  const _m = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(), _p = new T.Vector3(), _s = new T.Vector3();
  const FX = G.fx = { calm: matchMedia('(prefers-reduced-motion: reduce)').matches };

  /* ───────── 字與格子都畫在同一張貼圖，全部道具共用一個材質 ───────── */
  const N = 1024, cell = (x, y, w, h) => [x / N, 1 - (y + h) / N, (x + w) / N, 1 - y / N], WHITE = cell(320, 320, 0, 0);
  const TEX = { L: [0, 1, 2, 3].map(i => cell(i * 256 + 3, 3, 250, 250)), x2: cell(3, 259, 250, 250), check: cell(512, 256, 512, 256), goal: cell(2, 516, 1020, 248) };
  const FONT = '"Game","Chiron GoRound TC","PingFang TC","Microsoft JhengHei",sans-serif';
  const frame = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); g.stroke(); };
  const atlas = () => canvas(N, N, g => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, N, N); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    G.WORD.forEach((ch, i) => { // 瓷磚：奶油底、鈷藍框、紅字
      const x = i * 256; g.fillStyle = '#fff3d6'; g.fillRect(x, 0, 256, 256); g.strokeStyle = '#1c4fd6'; g.lineWidth = 9; frame(g, x + 20, 20, 216, 216, 34);
      g.font = `900 172px ${FONT}`; g.fillStyle = '#e8260c'; g.fillText(ch, x + 128, 136);
    });
    g.fillStyle = '#e8260c'; g.fillRect(0, 256, 256, 256); g.font = `900 150px ${FONT}`; g.fillStyle = '#fffaf0'; g.fillText('×2', 128, 392);
    for (let j = 0; j < 4; j++) for (let i = 0; i < 8; i++) { g.fillStyle = (i + j) & 1 ? '#fffaf0' : '#12305c'; g.fillRect(512 + i * 64, 256 + j * 64, 64, 64); }
    // 終點布條：鈷藍底、奶油字，兩側畫扇貝
    g.fillStyle = '#1c4fd6'; g.fillRect(0, 512, N, 256); g.strokeStyle = '#fff1d2'; g.lineWidth = 12; frame(g, 22, 534, N - 44, 212, 40);
    g.font = `900 176px ${FONT}`; g.lineWidth = 30; g.strokeStyle = '#0c2a8a'; g.strokeText('終 點', N / 2, 650); g.fillStyle = '#fff6df'; g.fillText('終 點', N / 2, 650);
    for (const x of [170, N - 170]) { g.save(); g.translate(x, 700); for (let k = -3; k <= 3; k++) { g.save(); g.rotate(k * .3); g.fillStyle = k & 1 ? '#ffc21a' : '#ff6a4a'; g.beginPath(); g.ellipse(0, -70, 17, 56, 0, 0, TAU); g.fill(); g.restore(); } g.fillStyle = '#fff1d2'; g.beginPath(); g.arc(0, -4, 20, 0, TAU); g.fill(); g.restore(); }
  });
  // 沒有指定 tex 的零件，貼圖座標全部指到白色那一格
  class Kit extends Build {
    add(geo, o = {}) { const k = this.u.length, r = o.tex || WHITE; super.add(geo, o); for (let i = k; i < this.u.length; i += 2) { this.u[i] = r[0] + this.u[i] * (r[2] - r[0]); this.u[i + 1] = r[1] + this.u[i + 1] * (r[3] - r[1]); } return this; }
  }
  const kit = f => { const b = new Kit(); f(b); return b.done(); };

  /* 扇貝：面向 +Z 的一片扇子，有放射狀的肋。p 是中心、s 是大小 */
  const scallop = (b, { p, r = [0, 0, 0], s, c, c2, glow = 0, n = 28 }) => {
    const c1 = C(c), c3 = C(c2), white = C('#fff6ea'), m = new T.Matrix4().compose(V(...p), new T.Quaternion().setFromEuler(new T.Euler(...r)), V(s, s, s)), rib = a => Math.cos(a * 11.3);
    const g = skin((u, v) => { // u 繞截面一圈（正面、背面）、v 從左到右
      const a = (v - .5) * 2.5, q = u < .5 ? u * 2 : 2 - u * 2, f = u < .5, d = .06 + q * 1.18 * (1 - .1 * Math.pow(Math.abs(v * 2 - 1), 3)) * (1 + .035 * rib(a)), bulge = Math.sin(Math.min(1, q) * Math.PI * .86) * .30;
      return V(Math.sin(a) * d, Math.cos(a) * d - .62, f ? bulge + .05 * rib(a) * q : bulge - .10 * Math.sin(q * Math.PI));
    }, 14, n);
    b.add(g, { m, c: v => { const d = Math.hypot(v.x, v.y + .62), a = Math.atan2(v.x, v.y + .62); return d > .99 ? white : mix(c1, c3, rib(a) < -.35 ? 0 : d * .95); }, gloss: .5, glow });
    return b.add(sph(1, 12, 6), { m: m.clone().multiply(new T.Matrix4().makeTranslation(0, -.6, .04)).scale(V(.36, .17, .17)), c, glow });
  };
  // 胖胖的五角星，面向 +Z
  const puffy = (b, o) => b.add(sph(1, 30, 10), { ...o, warp: v => { const a = Math.atan2(v.x, v.y), k = .50 + .56 * Math.pow(.5 + .5 * Math.cos(a * 5), 1.35), r = Math.hypot(v.x, v.y); v.x *= k; v.y *= k; v.z *= .36 * (1.08 - r * .35); } });

  /* ───────── 模型 ───────── */
  FX.models = () => {
    const m = {}, GOLD = '#ffc21a', DK = C('#e06a00'), LG = C('#ffb81c');
    // 吸珠貝：粉紅扇貝夾著珍珠，外緣一圈白，像磁鐵的兩極
    m.magnet = kit(b => {
      scallop(b, { p: [0, .10, -.1], r: [-.12, 0, 0], s: .95, c: '#ff1f68', c2: '#ff8fb0', glow: .5 });
      b.add(sph(.29, 18, 12), { p: [0, -.16, .36], c: ['#ffd9a0', '#fffdf4'], gloss: 1, glow: .7 });
      for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + .5; b.add(sph(.13, 10, 8), { p: [Math.cos(a) * 1.15, .05 + Math.sin(a * 2) * .2, Math.sin(a) * .9], c: '#ffc65a', gloss: .9, glow: 1 }); }
    });
    // 雙倍海星：金色大星星，正反面都有 ×2 的紅牌子
    m.double = kit(b => {
      puffy(b, { s: 1.05, c: v => mix(DK, LG, .5 + v.y * .45 + v.z * .6), gloss: .55, glow: .8 });
      for (const s of [1, -1]) b.add(cyl(.49, .49, .1, 28), { p: [0, -.02, s * .40], r: [Math.PI / 2, 0, 0], c: '#fff1d2', gloss: .5 }).add(new T.CircleGeometry(.42, 28), { p: [0, -.02, s * .458], r: [0, s > 0 ? 0 : Math.PI, 0], tex: TEX.x2, c: '#ffffff', gloss: .4, glow: .6 });
    });
    // 泡泡盾：水藍盾牌、白框、三顆泡泡
    m.bubble = kit(b => {
      const sh = k => { const s = new T.Shape(); s.moveTo(0, -1.02 * k); s.bezierCurveTo(-.62 * k, -.66 * k, -.84 * k, -.2 * k, -.8 * k, .62 * k); s.quadraticCurveTo(-.36 * k, .60 * k, 0, .92 * k); s.quadraticCurveTo(.36 * k, .60 * k, .8 * k, .62 * k); s.bezierCurveTo(.84 * k, -.2 * k, .62 * k, -.66 * k, 0, -1.02 * k); return s; };
      const ex = (k, d, bv) => { const g = new T.ExtrudeGeometry(sh(k), { depth: d, bevelEnabled: true, bevelSize: bv, bevelThickness: bv, bevelSegments: 3, curveSegments: 10 }); g.translate(0, 0, -d / 2); return g; };
      b.add(ex(.92, .16, .08), { c: '#f4ffff', gloss: .6 }).add(ex(.74, .30, .05), { c: ['#0a7fc4', '#3fd8ff'], gloss: .8, glow: .6 });
      for (const s of [1, -1]) for (const [x, y, r] of [[-.17, .1, .26], [.26, -.16, .18], [.2, .32, .12]]) b.add(sph(r, 14, 10), { p: [x, y, s * .2], s: [1, 1, .6], c: ['#aef3ff', '#ffffff'], gloss: 1, glow: .7 });
    });
    // 慢慢沙漏：紫框、淡紫玻璃、下半截是發亮的沙
    m.slow = kit(b => {
      const sand = C('#ffb52e'), gl = C('#e9dcff'), wall = [[.06, 0], [.12, .06], [.44, .36], [.50, .62], [.46, .78]];
      for (const s of [1, -1]) {
        const full = v => s < 0 ? v.y > .26 : v.y < .30;                                                       // 上面剩一點、下面積了一堆
        b.add(cyl(.66, .66, .16, 24), { p: [0, s * .88, 0], c: ['#5a2ab8', '#8a55ee'], gloss: .5 }).add(tor(.66, .055, 6, 28), { p: [0, s * .82, 0], r: [Math.PI / 2, 0, 0], c: GOLD, gloss: .6 }).add(sph(.12, 10, 7), { p: [0, s * 1.0, 0], c: GOLD, gloss: .6 })
          .add(vessel(wall, 24, 14), { s: [1, s, 1], c: v => full(v) ? sand : gl, gloss: .8, glow: v => full(v) ? 1.4 : .3 });
      }
      for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + .4; b.add(cyl(.055, .055, 1.66, 8), { p: [Math.cos(a) * .58, 0, Math.sin(a) * .58], c: ['#5a2ab8', '#b48bff'], gloss: .5 }); }
    });
    // 集字瓷磚
    const tile = (() => { const s = new T.Shape(), k = .56, r = .16; s.moveTo(-k + r, -k); s.lineTo(k - r, -k); s.quadraticCurveTo(k, -k, k, -k + r); s.lineTo(k, k - r); s.quadraticCurveTo(k, k, k - r, k); s.lineTo(-k + r, k); s.quadraticCurveTo(-k, k, -k, k - r); s.lineTo(-k, -k + r); s.quadraticCurveTo(-k, -k, -k + r, -k); const g = new T.ExtrudeGeometry(s, { depth: .12, bevelEnabled: true, bevelSize: .1, bevelThickness: .08, bevelSegments: 3, curveSegments: 5 }); g.translate(0, 0, -.06); return g; })();
    for (let i = 0; i < 4; i++) m['L' + i] = kit(b => {
      b.add(tile, { s: 1.12, c: v => mix(DK, LG, .55 + v.y * .5), gloss: .6, glow: .9 });
      for (const s of [1, -1]) b.add(new T.PlaneGeometry(1.14, 1.14), { p: [0, 0, s * .164], r: [0, s > 0 ? 0 : Math.PI, 0], tex: TEX.L[i], c: '#ffffff', gloss: .5, glow: .55 });
      for (const [x, y, s] of [[-.78, .72, .17], [.8, .5, .12], [.7, -.76, .15]]) puffy(b, { p: [x, y, 0], s, c: '#fff0a8', glow: 2.5 });
    });
    // 寶箱：蓋子開一條縫，裡面透出金光
    m.chest = kit(b => {
      const wd = v => mix(C('#7a3d14'), C('#c47a35'), .5 + .3 * Math.sin(v.y * 22) + v.x * .1), half = (r, w) => { const g = new T.CylinderGeometry(r, r, w, 18, 1, false, 0, Math.PI); g.rotateZ(Math.PI / 2); return g; }, tl = -.26;   // 半圓柱躺平當蓋子
      b.add(box(1.3, .62, .92), { p: [0, -.18, 0], c: wd }).add(box(1.2, .12, .8), { p: [0, .17, .02], c: '#ffe27a', glow: 5 }).add(half(.46, 1.3), { p: [0, .30, -.02], r: [tl, 0, 0], c: wd }).add(box(1.3, .07, .92), { p: [0, .29, -.02], r: [tl, 0, 0], c: '#7a3d14' });
      for (const x of [-.5, .5]) b.add(box(.13, .66, .98), { p: [x, -.18, 0], c: ['#c98a10', GOLD], gloss: .6 }).add(half(.49, .13), { p: [x, .30, -.02], r: [tl, 0, 0], c: GOLD, gloss: .6, glow: .4 });
      b.add(box(1.36, .1, .98), { p: [0, -.47, 0], c: '#d99410', gloss: .6 }).add(box(1.36, .09, .98), { p: [0, .1, 0], c: GOLD, gloss: .6 }).add(sph(1, 16, 10), { p: [0, .06, .48], s: [.19, .21, .09], c: '#ffd84a', gloss: .7, glow: .6 }).add(sph(1, 8, 6), { p: [0, .07, .565], s: [.05, .075, .03], c: '#4a2408' });
      for (const [x, y, z, r] of [[-.3, .25, .34, .11], [.1, .26, .38, .13], [.36, .24, .32, .1]]) b.add(sph(r, 12, 8), { p: [x, y, z], c: '#ffe9b8', gloss: .9, glow: 1.4 });
    });
    // 海膽砲彈：亮橘色、黃尖刺、頭上一截點著的引線，跟路上深紫色的海膽完全不同
    m.ammo = kit(b => {
      const n = 26; b.add(sph(.52, 20, 14), { c: ['#d81e00', '#ff7a1c'], gloss: .7, glow: .6 });
      for (let i = 0; i < n; i++) { const y = 1 - (i + .5) / n * 2, r = Math.sqrt(1 - y * y), a = i * 2.4, d = V(Math.cos(a) * r, y, Math.sin(a) * r); if (y < .86) b.add(new T.ConeGeometry(.1, .42, 7), { m: stick(d.clone().multiplyScalar(.66), d), c: ['#ff9a1c', '#fff2a0'], glow: .8 }); }
      b.add(cyl(.15, .17, .14, 12), { p: [0, .55, 0], c: '#2b3440', gloss: .5 }).add(sweep([[0, .6, 0], [.03, .78, 0], [.16, .88, 0]], .035, 5, 6), { c: '#e2ae5c' }).add(sph(.13, 8, 6), { p: [.2, .92, 0], c: '#fff6b0', glow: 5 });
    });
    m.star = kit(b => puffy(b, { s: .3, c: v => mix(DK, LG, .6 + v.y), glow: 1.6, gloss: .5 }));

    // 水母彈床：貼地的粉紅軟墊，同心圓像靶心，前面有張小臉
    /* 坐騎小鯨魚：原點是背上站人的地方，頭朝 -Z。尾巴和胸鰭分開做，動起來像在游。起飛點豎起來招手的也是同一條尾巴 */
    const WA = C('#1c86e8'), WB = C('#0d56bd'), WC = C('#fff4de'), WG = C('#bcd7e4'), skinW = (v, n) => mix(mix(WA, WB, step(.1, -.7, v.y)), WC, step(-.02, .10, -v.y - .30 - .10 * Math.sin(v.z * 1.6)));
    m.whale = kit(b => {
      const at = (x, y, z) => { // 前半圓胖，後半一路收細到尾巴根部
        const k = z > 0 ? (.40 + .60 * Math.pow(1 - z * z, .9)) / Math.max(.16, Math.sqrt(1 - z * z)) : 1 - .10 * z * z; return V(x * 1.24 * k, (y > 0 ? y * .80 : y) * k + (z > 0 ? .02 * z : 0), z * (z > 0 ? 1.70 : 2.05)); };
      b.add(sph(1, 40, 24), { p: [0, -.80, -.15], warp: v => v.copy(at(v.x, v.y, v.z)), gloss: .55, glow: .12, c: (v, n) => { const c = skinW(v, n), g = v.y < -.42 && v.z < .2 && Math.sin(v.x * 21) > .45; return g ? mix(c, WG, .85) : c; } });
      const out = (y, z) => { const q = (z + .15) / 2.05; return 1.24 * (1 - .10 * q * q) * Math.sqrt(Math.max(0, 1 - (y + .80) ** 2 - q * q)); };        // 頭部表面在這個高度、前後位置的半寬
      for (const s of [-1, 1]) { // 大眼睛、腮紅、微笑，都貼在表面上
        const ex = out(-.80, -1.15); b.add(sph(1, 16, 12), { p: [s * (ex - .01), -.80, -1.15], r: [0, s * .42, 0], s: [.10, .27, .25], c: '#ffffff', gloss: 1 }).add(sph(1, 14, 10), { p: [s * (ex + .035), -.81, -1.19], r: [0, s * .42, 0], s: [.085, .20, .185], c: '#0a1430', gloss: 1 }).add(sph(.07, 8, 6), { p: [s * (ex + .085), -.71, -1.26], c: '#ffffff', glow: 1.5 }).add(sph(1, 10, 6), { p: [s * out(-1.14, -.86), -1.14, -.86], r: [0, s * .3, 0], s: [.045, .09, .15], c: '#ff86a4', glow: .3 });
        b.add(sweep([[-1.10, -1.12], [-1.20, -1.36], [-1.25, -1.66], [-1.24, -1.90]].map(([y, z]) => [s * (out(y, z) + .008), y, z]), .028, 10, 5), { c: '#0a2f6e' });
        for (const [x, z, q] of [[.62, -1.15, .10], [.84, -.80, .07], [.70, .95, .09], [.88, .45, .065]]) b.add(sph(1, 8, 5), { p: [s * x, -.80 + .80 * Math.sqrt(Math.max(.05, 1 - (x / 1.2) ** 2 - (z / 2.1) ** 2)) - .02, z - .15], s: [q, .035, q], c: '#a8e4ff', glow: .4 });
      }
      b.add(sph(1, 14, 10), { p: [0, -.36, 1.08], warp: v => { const h = clamp((v.y + 1) / 2, 0, 1); v.set(v.x * .10 * (1 - h * .7), h * .46 - .12, v.z * .34 * (1 - h * .75) + h * h * .34); }, c: v => mix(WB, WA, v.y * 2), gloss: .55, glow: .12 });      // 小背鰭
      // 背上的小紅毯，鑲金邊
      const rug = k => v => { const x = v.x * k, z = v.z * k * 1.15 + .06; v.set(x, -.80 + .80 * Math.sqrt(Math.max(.02, 1 - (x / 1.24) ** 2 - ((z + .15) / 2.05) ** 2)) + v.y, z); };
      b.add(cyl(1, 1, .05, 32), { warp: rug(.80), c: '#ffc21a', gloss: .6, glow: .3 }).add(cyl(1, 1, .09, 32), { warp: rug(.70), c: '#f02a4a', gloss: .3, glow: .2 });
    });
    m.whaleTail = kit(b => {
      b.add(sweep([[0, 0, -.35], [0, .02, .30], [0, .16, .85], [0, .42, 1.35], [0, .62, 1.62]], t => .36 * Math.pow(1 - t, .9) + .115, 14, 16, 'end'), { c: v => mix(mix(WA, WB, step(.1, -.7, v.y - v.z * .3)), WC, step(-.02, .10, -v.y + v.z * .34 - .30)), gloss: .55, glow: .12 });
      for (const s of [-1, 1]) b.add(sph(1, 16, 8), { p: [0, .62, 1.62], s: [s, 1, 1], warp: v => { const a = clamp((v.x + 1) / 2, 0, 1), w = .52 * Math.sqrt(Math.max(.01, 1 - Math.pow(a, 2.4))) * (1 - .15 * a); v.set(a * 1.18, v.y * .085 + a * a * .26, v.z * w + a * a * .55 + .12); }, c: v => mix(WA, WB, v.x * .5 + .1), gloss: .55, glow: .15 });
    });
    m.whaleFin = kit(b => b.add(sph(1, 16, 8), { warp: v => { const a = clamp((v.x + 1) / 2, 0, 1), w = .40 * Math.sqrt(Math.max(.01, 1 - Math.pow(a, 2.2))) + .03; v.set(a * 1.35, v.y * .10 - a * a * .22, v.z * w + a * a * .62); }, c: (v, n) => n.y < -.2 ? WC : mix(WA, WB, v.x * .6), gloss: .5, glow: .12 }));
    // 起飛點的水圈：一池深藍的水、白浪花邊
    m.pool = kit(b => {
      b.add(new T.CircleGeometry(1.0, 36).rotateX(-Math.PI / 2), { p: [0, .045, 0], c: v => mix(C('#0a4fb8'), C('#39c8ff'), Math.hypot(v.x, v.z) ** 2), gloss: .9, glow: .9 });
      for (let i = 0; i < 22; i++) { const a = i / 22 * TAU, k = .12 + .05 * Math.sin(i * 2.4); b.add(sph(1, 9, 6), { p: [Math.cos(a) * 1.06, .05, Math.sin(a) * 1.06], s: [k * 1.25, k, k * 1.25], c: i % 3 ? '#ffffff' : '#bff0ff', glow: .7 }); }
    });
    m.spring = kit(b => {
      const A = C('#ff3d92'), B = C('#ffd0e6'), rim = [[.02, .43], [.36, .42], [.68, .35], [.92, .21], [1.02, .09], [.95, .01]];
      b.add(vessel(rim, 40, 24), { c: v => { const r = Math.hypot(v.x, v.z); return mix(A, B, step(.30, .33, r) * step(.56, .53, r) + step(.78, .81, r) * step(1.0, .96, r) * .9 + step(.12, .1, r)); }, glow: .7, gloss: .6 });
      for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; b.add(sph(1, 8, 5), { p: [Math.cos(a) * .99, .08, Math.sin(a) * .99], r: [0, -a, 0], s: [.13, .10, .16], c: i & 1 ? '#ff86bb' : '#ff3d92', glow: .5 }); }
      for (const s of [-1, 1]) b.add(sph(1, 10, 8), { p: [s * .2, .33, .72], r: [.6, 0, 0], s: [.07, .10, .05], c: '#3a0a2a', gloss: 1 }).add(sph(.022, 6, 4), { p: [s * .2 + .025, .39, .765], c: '#ffffff', glow: 2 }).add(sph(1, 8, 5), { p: [s * .4, .25, .76], r: [.6, 0, 0], s: [.09, .05, .03], c: '#ff1f76' });
      b.add(sweep([[-.07, .275, .815], [0, .235, .85], [.07, .275, .815]], .017, 6, 5), { c: '#3a0a2a' });
    });

    /* 終點：扇貝彩旗拱門、布條、格子地線。中間留 5.6 公尺高給鏡頭過 */
    m.goal = kit(b => {
      const R = G.rng(12), cur = new T.CatmullRomCurve3([[-5.0, -.3, 0], [-5.15, 3.2, 0], [-4.5, 6.4, 0], [-2.4, 8.3, 0], [0, 8.9, 0], [2.4, 8.3, 0], [4.5, 6.4, 0], [5.15, 3.2, 0], [5.0, -.3, 0]].map(p => V(...p))), blue = C('#1c4fd6'), cream = C('#fff1d2');
      b.add(sweep(cur.getPoints(16), .37, 60, 12), { face: true, c: (v, n, uv) => (uv[1] * 26 + uv[0]) % 2 < 1 ? blue : cream, gloss: .6, glow: .25 });
      const cs = [['#ff3d72', '#ff9ab8'], ['#ffb000', '#ffe27a'], ['#0fb4a6', '#8ff0dc'], ['#ff6a1c', '#ffc07a']];
      for (let i = 1; i < 12; i++) if (i !== 6) { const p = cur.getPointAt(i / 12), q = cur.getTangentAt(i / 12), a = Math.atan2(q.y, q.x), [c, c2] = cs[i & 3]; scallop(b, { p: [p.x - Math.sin(a) * .35, p.y + Math.cos(a) * .35, .3], r: [0, 0, a], s: .62, c, c2, glow: .4, n: 20 }); }
      scallop(b, { p: [0, 9.75, .25], s: 1.4, c: '#ffb000', c2: '#fff0a8', glow: .7 }); b.add(sph(.36, 16, 10), { p: [0, 9.2, .85], c: '#fffaf0', gloss: 1, glow: 1.2 });
      b.add(box(6.5, 1.72, .16), { p: [0, 6.72, .12], c: '#ffc21a', gloss: .5, glow: .3 }); for (const s of [1, -1]) b.add(new T.PlaneGeometry(6.24, 1.5), { p: [0, 6.72, .12 + s * .09], r: [0, s > 0 ? 0 : Math.PI, 0], tex: TEX.goal, c: '#ffffff', glow: .55 });
      for (const s of [-1, 1]) b.add(cyl(.035, .035, 1.0, 5), { p: [s * 2.7, 7.9, .1], c: '#e2ae5c' }).add(cyl(.62, .8, .7, 14), { p: [s * 5.0, .25, 0], c: ['#0c2a8a', '#1c4fd6'], gloss: .5 }).add(tor(.66, .1, 6, 20), { p: [s * 5.0, .62, 0], r: [Math.PI / 2, 0, 0], c: '#ffc21a', gloss: .6, glow: .5 });
      // 三排彩旗，掛在布條底下和兩側柱子上
      const flag = (x, y, z, s, c, t) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-.26 * s, 0, 0, 0, -.62 * s, 0, .26 * s, 0, 0], 3)); g.computeVertexNormals(); b.add(g, { p: [x, y, z], r: [0, 0, t], c, two: true, glow: .5, sway: v => -v.y * .22 }); };
      const FC = ['#ff3d3d', '#ffc21a', '#12b5a6', '#ff6fb0', '#fffaf0', '#2f7bff'];
      for (const [x0, y0, x1, y1, n, dip] of [[-3.2, 5.85, 3.2, 5.85, 13, .16], [-5.0, 5.0, -3.25, 6.2, 5, .3], [3.25, 6.2, 5.0, 5.0, 5, .3]]) for (let i = 0; i < n; i++) { const t = (i + .5) / n; flag(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t - dip * 4 * t * (1 - t), .16, .9, FC[(i + (n > 6 ? 0 : 3)) % 6], Math.atan2(y1 - y0, x1 - x0)); }
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) b.add(sph(.18 + R() * .06, 10, 7), { p: [s * (4.55 + i * .42), .12, .75 - i * .2], c: ['#ffc65a', '#fff0c8'], gloss: .8, glow: .6 });
      const line = new T.PlaneGeometry(8, 2.6); line.rotateX(-Math.PI / 2); b.add(line, { p: [0, .018, 0], tex: TEX.check, c: '#ffffff', glow: .3 });
      for (const s of [-1, 1]) b.add(box(8, .03, .12), { p: [0, .02, s * 1.36], c: '#ffc21a', glow: .6 });
    });
    // 站在拱門兩邊招手的大螯；轉軸在手腕
    m.wave = kit(b => {
      const RD = C('#f5330c'), DP = C('#b81a06'), CR = C('#ffe7bd'), sk = (v, n) => mix(RD, DP, n.y * .5);
      b.add(sweep([[0, -1.0, 0], [0, -.4, 0], [0, .1, 0]], t => .2 + t * .1, 6, 10), { c: sk, gloss: .4 }).add(tor(.31, .1, 8, 18), { p: [0, .02, 0], r: [Math.PI / 2, 0, 0], c: '#1747c9' }).add(sph(1, 20, 14), { p: [0, .62, 0], s: [.62, .7, .42], c: sk, gloss: .45 });
      b.add(sweep([[.26, .9, 0], [.62, 1.4, 0], [.34, 2.02, 0]], t => .3 * (1 - t * .8), 10, 9, 'end'), { c: v => mix(RD, CR, step(1.5, 1.75, v.y)), gloss: .4 }).add(sweep([[-.3, .95, 0], [-.52, 1.32, 0], [-.22, 1.75, 0]], t => .22 * (1 - t * .8), 10, 9, 'end'), { c: v => mix(RD, CR, step(1.35, 1.55, v.y)), gloss: .4 });
      for (const [x, y] of [[-.2, .7], [.1, .86], [.22, .5], [-.05, .42]]) for (const s of [1, -1]) b.add(sph(1, 8, 5), { p: [x, y, s * .4], s: [.08, .08, .03], c: '#ffe7bd' });
    });
    return m;
  };

  /* ───────── 章魚王的模型：深紫紅配奶油吸盤，面向 +Z ───────── */
  const kingModel = () => {
    const SK = C('#8e1446'), DK = C('#520a2c'), LT = C('#cf3f74'), m = {}, one = f => { const b = new Build(); f(b); return b.done(); };
    const prof = new T.SplineCurve([[.02, -1.0], [.52, -.98], [.86, -.76], [.98, -.4], [1.0, -.02], [1.13, .4], [1.2, .82], [1.07, 1.24], [.72, 1.55], [.32, 1.7], [.02, 1.72]].map(p => new T.Vector2(...p)));
    const surf = (u, v) => { const p = prof.getPointAt(clamp(v, 0, 1)), a = u * TAU, k = Math.max(0, p.x) * (1 + .025 * Math.sin(a * 3 + p.y * 3)); return V(Math.cos(a) * k, p.y, Math.sin(a) * .95 * k - .16 * Math.pow(Math.max(0, p.y), 1.6)); };
    const ER = m.ER = .37, EYE = m.EYE = s => [s * .44, .06, .72], dark = '#2a0414';
    m.head = one(b => {
      b.add(skin(surf, 40, 30), { c: (v, n) => mix(mix(LT, SK, step(-.9, .25, v.y)), DK, step(.7, 1.7, v.y) * .75 + clamp(-n.z, 0, 1) * .25), gloss: .55, glow: .16 });
      for (const [u, v, r] of [[.30, .80, .17], [.19, .74, .11], [.36, .70, .09], [.24, .88, .10], [.10, .80, .16], [.42, .83, .13], [.05, .66, .12], [.47, .66, .14], [.02, .84, .10], [.62, .75, .17], [.88, .74, .17], [.75, .82, .18], [.70, .6, .14], [.82, .58, .12]]) { const q = onSurface(surf, u, v, V(0, .3, 0)); b.add(sph(1, 12, 6), { m: stick(q.p, q.n, [r, .035, r * 1.1]), c: '#e8709a', gloss: .4, glow: .25 }); }
      for (const s of [-1, 1]) {
        const e = EYE(s); b.add(sph(1, 20, 14), { p: [e[0] * 1.02, e[1] - .01, e[2] - .09], s: [ER * 1.17, ER * 1.17, ER * 1.05], c: '#6d0f38', gloss: .4 }).add(sph(ER, 24, 16), { p: e, c: '#fffdf6', gloss: 1, glow: .28 });
        b.add(sph(1, 14, 7), { p: [s * .77, -.36, .575], r: [0, s * .85, 0], s: [.17, .10, .05], c: '#ff7f9e', glow: .35 });
      }
      for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; b.add(sph(.3, 10, 7), { p: [Math.cos(a) * .62, -.86, Math.sin(a) * .58], c: ['#520a2c', '#9c1a4e'], gloss: .4 }); }   // 觸手根部的皺褶
    });
    // 眼珠：金色虹膜、大黑瞳，會跟著玩家轉
    const cap = (r, a) => new T.SphereGeometry(r, 26, 5, 0, TAU, 0, a);
    m.iris = one(b => b.add(cap(ER * 1.012, .80), { r: [Math.PI / 2, 0, 0], c: '#ffb400', gloss: .9, glow: .5 }).add(cap(ER * 1.04, .50), { r: [Math.PI / 2, 0, 0], c: '#1b0713', gloss: 1 }).add(sph(.085, 10, 7), { p: [-.085, .12, ER * .965], c: '#ffffff', glow: 2.2 }).add(sph(.042, 8, 5), { p: [.085, -.09, ER * .985], c: '#ffffff', glow: 1.6 }));
    // 上眼皮連著粗眉毛，往中間壓下來就是兇
    m.lid = one(b => b.add(new T.SphereGeometry(ER * 1.07, 22, 9, 0, TAU, 0, Math.PI * .56), { c: ['#a21c52', '#7a113d'], gloss: .5, glow: .1 }).add(sweep([[-.42, .30, .14], [-.16, .30, .31], [.12, .20, .385], [.37, .04, .33]], t => .05 + .055 * Math.sin(Math.min(1, t * 1.15) * 2.6), 12, 8, 'end'), { c: '#3a0620', gloss: .4 }));
    m.ouch = one(b => { for (const s of [1, -1]) b.add(box(.38, .09, .06), { p: [0, s * .085, ER * .98], r: [0, 0, s * -.5], c: dark }); });                                                             // 「＞」被打到
    m.dizzy = one(b => { const p = []; for (let i = 0; i <= 30; i++) { const a = i / 30 * TAU * 2.4, r = .03 + i / 30 * .24; p.push([Math.cos(a) * r, Math.sin(a) * r, Math.sqrt(Math.max(.01, ER * ER * 1.06 - r * r))]); } b.add(sweep(p, .034, 46, 5), { c: dark }); });
    m.grim = one(b => { // 往下彎的嘴，露出兩顆小虎牙
      b.add(sweep([[-.34, -.09, -.07], [-.16, .03, .02], [.04, .055, .04], [.24, .0, 0], [.38, -.11, -.08]], t => .03 + .022 * Math.sin(t * Math.PI), 16, 7, 'end'), { c: dark });
      for (const [x, y, z] of [[-.17, .10, .035], [.2, .085, .02]]) b.add(new T.ConeGeometry(.062, .16, 8), { p: [x, y, z], c: '#fffaf0', gloss: .7, glow: .3 });
    });
    m.open = one(b => { b.add(sph(1, 20, 12), { s: [.27, .20, .07], c: '#3a0516' }).add(sph(1, 14, 8), { p: [0, -.10, .035], s: [.16, .085, .05], c: '#ff6f86', glow: .3 }); for (const s of [-1, 1]) b.add(new T.ConeGeometry(.055, .13, 8), { p: [s * .12, .13, .05], r: [Math.PI, 0, 0], c: '#fffaf0', glow: .3 }); });
    m.crown = one(b => { // 歪掉的小皇冠
      const G1 = C('#b86f00'), G2 = C('#ffd23a'); b.add(lathe([[.40, 0], [.44, .02], [.45, .10], [.42, .13], [.44, .28], [.41, .28], [.39, .12], [.38, .0]], 30), { c: v => mix(G1, G2, .4 + v.y * 2.6), gloss: .75, glow: .7 });
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, x = Math.sin(a), z = Math.cos(a); b.add(new T.ConeGeometry(.17, .42, 4), { m: _m.clone().makeRotationY(a).multiply(new T.Matrix4().makeTranslation(0, .42, .43)).scale(V(1.15, 1, .32)), c: ['#ffb81a', '#ffe27a'], gloss: .75, glow: .7 }).add(sph(.075, 10, 8), { p: [x * .435, .65, z * .435], c: i & 1 ? '#ff3d5a' : '#fff6e0', gloss: 1, glow: 1 }).add(sph(.058, 8, 6), { p: [Math.sin(a + .52) * .455, .13, Math.cos(a + .52) * .455], c: i & 1 ? '#19c8b4' : '#ff3d5a', gloss: 1, glow: .8 }); }
    });
    // 觸手：x 往外、內側（捲起來那一面）有兩排奶油吸盤；face 是把吸盤轉向玩家
    const tent = (pts, r0, n, face) => one(b => {
      const cv = new T.CatmullRomCurve3(pts.map(p => V(...p))), rad = t => r0 * Math.pow(1 - t, .8) * .9 + .045, len = Math.max(...pts.map(p => Math.hypot(p[0], p[1]))), sw = v => .035 * Math.pow(Math.hypot(v.x, v.y) / len, 2);
      b.add(sweep(pts, rad, 26, 10, 'end'), { c: (v, nn, uv) => mix(mix(DK, SK, uv[1] * 2.2), LT, step(.45, 1, uv[1])), gloss: .5, glow: .14, sway: sw });
      for (let i = 0; i < n; i++) for (const s of [-1, 1]) {
        const t = .2 + .78 * i / (n - 1), p = cv.getPointAt(t), q = cv.getTangentAt(t), k = rad(t), d = V(-q.y, q.x, 0).multiplyScalar(face ? .35 + s * .42 : 1).add(V(0, 0, face ? 1 : s * .55)).normalize(), at = p.clone().addScaledVector(d, k * .93);
        b.add(sph(1, 9, 5), { m: stick(at, d, [k * .40, k * .2, k * .40]), c: '#ffe7bd', gloss: .4, glow: .3, sway: sw(p) }).add(sph(1, 7, 3), { m: stick(at.clone().addScaledVector(d, k * .13), d, [k * .2, k * .1, k * .2]), c: '#d98a8a', sway: sw(p) });
      }
    });
    m.leg = tent([[0, 0, 0], [.2, -.42, 0], [.56, -.80, 0], [1.02, -.98, 0], [1.42, -.80, 0], [1.5, -.42, 0], [1.24, -.26, 0], [1.08, -.44, 0]], .27, 11);
    m.arm = tent([[0, 0, 0], [.42, -.18, .1], [.86, .02, .2], [1.12, .50, .26], [1.02, 1.02, .28], [.66, 1.16, .28], [.52, .88, .28], [.70, .76, .28]], .26, 13, true);
    return m;
  };

  /* ───────── 發光材質 ───────── */
  FX.mats = ({ low } = {}) => {
    const m = {}, HDR = low ? '1.' : '1.75', glow = (vs, fs, o = {}) => S.mat(vs, fs, { transparent: true, depthWrite: false, premultipliedAlpha: true, side: T.DoubleSide, forceSinglePass: true, ...o });
    const flat = 'varying vec2 vU; varying float vD; void main(){ vU=uv; vec4 mv=modelViewMatrix*vec4(position,1.); vD=-mv.z; gl_Position=projectionMatrix*mv; }', deck = k => ({ polygonOffset: true, polygonOffsetFactor: -k, polygonOffsetUnits: -2 * k });
    const A = m.A = Object.fromEntries(['uFev', 'uMag', 'uSlow', 'uSur', 'uBub', 'uMul'].map(k => [k, { value: 0 }]));   // 光環的各種強度，下面幾個材質共用
    const DECL = 'uniform float uFev,uMag,uSlow,uSur,uBub,uMul;', per = n => (n / TAU).toFixed(5);                          // per：一圈分成 n 份

    /* 道具的記號。aK：0 光柱（永遠面向鏡頭）、1 地上光圈、2 往上跑的箭頭 */
    const beam = (c, aim = 0) => glow(/* glsl */`
      attribute float aK; varying vec2 vU; varying float vK, vD;
      void main(){ vU=uv; vK=aK; vec4 w=modelMatrix*vec4(position,1.);
        if(abs(aK-1.)>.5){ vec3 o=(modelMatrix*vec4(0.,position.y,0.,1.)).xyz, v=cameraPosition-o; w.xyz=o+normalize(vec3(v.z,0.,-v.x))*position.x*length(modelMatrix[0].xyz); }
        vec4 mv=viewMatrix*w; vD=-mv.z; gl_Position=projectionMatrix*mv; }`, /* glsl */`
      uniform vec3 uC; uniform float uAim; varying vec2 vU; varying float vK, vD;
      void main(){ vec3 c; float a, t=uTime;
        if(vK<.5){ float x=(vU.x-.5)*2., n=texture2D(uNoise, vec2(vU.x*.9, vU.y*.35-t*.22)).r;
          a=(exp(-x*x*5.)*.62+exp(-x*x*60.)*.35)*pow(max(0.,1.-vU.y),1.5)*smoothstep(0.,.06,vU.y)*(.62+.75*n); a*=1.-x*x; c=mix(uC,vec3(1.),.04+.38*exp(-x*x*50.))*${low ? '1.' : '1.2'}; a=min(a*1.15,.85); }
        else if(vK<1.5){ vec2 q=vU*2.-1.; float r=length(q), an=atan(q.y,q.x), w=fract(t*.8), dash=smoothstep(.12,.2,abs(fract(an*${per(8)}+t*.35)-.5));
          float aim=smoothstep(.05,.03,min(abs(q.x),abs(q.y)))*smoothstep(.42,.46,r)*smoothstep(1.,.97,r)*uAim;
          float ln=smoothstep(.115,.085,abs(r-.80))*max(dash,uAim), core=smoothstep(.05,.02,abs(r-.80))*max(dash,uAim), rip=smoothstep(.09,.0,abs(r-.80*w))*(1.-w);
          a=clamp(ln+rip*.75+aim+.36*smoothstep(.80,.25,r),0.,1.); c=mix(uC*.60, mix(uC,vec3(1.),.22)*${low ? '1.' : '1.15'}, clamp(core+rip*.5+aim,0.,1.)); }
        else { float y=vU.y*3.-t*1.5, x=abs(vU.x-.5)*2., f=fract(y+x*.55); a=smoothstep(.0,.07,f)*smoothstep(.42,.34,f)*smoothstep(1.,.9,x)*smoothstep(0.,.2,vU.y)*smoothstep(1.,.45,vU.y)*.95; c=mix(uC,vec3(1.),.10)*${low ? '1.' : '1.15'}; }
        a*=1.-fogK(vD)*.55; gl_FragColor=vec4(c*a, a*(vK<.5?.62:.95));
        ${OUT}
      }`, { uniforms: { uC: { value: C(c) }, uAim: { value: aim } }, ...deck(2) });
    m.beam = { ...Object.fromEntries(Object.entries(G.POWERS).map(([k, p]) => [k, beam(p.color)])), letter: beam('#ff8a1c'), chest: beam('#ffb000'), ammo: beam('#ff3a10', 1), spring: beam('#ff4f9e'), goal: beam('#ffd23a'), whale: beam('#12a8ff'), rail: beam('#22a80a'), thief: beam('#ffc21a', 1), bomb: beam('#ff2a1c', 1), stomp: beam('#ffc21a') };

    /* 滑軌的光。aR＝(種類, 離這截盡頭幾公尺, 沿路第幾公尺)。種類 0 竹子兩側往前跑的箭羽、2 同上但是最後一截、1 換軌的大箭頭；0 和 2 的小數是引道，越前面越淡 */
    m.rail = glow(/* glsl */`
      attribute vec3 aR; varying vec2 vU; varying vec3 vR; varying float vD; void main(){ vU=uv; vR=aR; vec4 mv=modelViewMatrix*vec4(position,1.); vD=-mv.z; gl_Position=projectionMatrix*mv; }`, /* glsl */`
      uniform float uK,uS; varying vec2 vU; varying vec3 vR; varying float vD;
      void main(){ float t=uTime, a, cov; vec3 c;
        if(vR.x>.95&&vR.x<1.05){ // 三個箭頭輪流亮，往隔壁車道跑
          float u=vU.x*3., f=fract(u)-.5, v=abs(vU.y-.5)*2., d=f+v*.42-.14, body=smoothstep(.27,.21,abs(d))*smoothstep(1.,.92,v), core=smoothstep(.17,.11,abs(d))*smoothstep(.90,.82,v), run=fract(floor(u)/3.-t*1.9), hot=smoothstep(.55,1.,run);
          float see=smoothstep(.2,2.4,vR.z-uS)*smoothstep(36.,24.,vR.z-uS); c=mix(vec3(.0,.10,.04), mix(vec3(.20,.72,.02), vec3(1.25,1.65,.25), hot), core); a=body*see*(.62+.38*hot); cov=.95; }
        else { float last=step(1.95,vR.x), lead=vR.x-last*2., x=abs(vU.x-.5)*2., f=fract(vR.z*.36-t*2.1+x*.62), wing=smoothstep(.0,.08,f)*smoothstep(.52,.40,f)*smoothstep(.98,.86,x), soft=exp(-x*x*3.2)*smoothstep(1.,.7,x);
          float e=smoothstep(11.,3.,vR.y), bl=.55+.45*step(.5,fract(t*4.5)); vec3 g=vec3(.12,.78,.04), w=mix(vec3(1.35,.20,.05)*bl, vec3(1.5,.95,.12), last); c=mix(g,w,e); c=mix(c*.75, c*1.25+.10, wing);
          a=clamp(soft*.42+wing*.60,0.,1.)*(1.-lead)*smoothstep(0.,.5,vR.y); cov=.72; }
        a*=uK*(1.-fogK(vD)*.5)*smoothstep(1.2,3.2,vD); gl_FragColor=vec4(c*a, a*cov);
        ${OUT}
      }`, { uniforms: { uK: { value: 1 }, uS: { value: -99 } } });

    /* 加速水流：往前（uv.y 變大的方向）跑的箭頭。aK 1 是兩側立起來的水簾 */
    m.surge = glow(/* glsl */`
      attribute float aK; varying vec2 vU; varying float vD, vK; void main(){ vU=uv; vK=aK; vec3 p=position; if(aK>.5) p.y*=.7+.6*texture2D(uNoise, vec2(uv.y*.5-uTime*.9, .3)).r; vec4 mv=modelViewMatrix*vec4(p,1.); vD=-mv.z; gl_Position=projectionMatrix*mv; }`, /* glsl */`
      varying vec2 vU; varying float vD, vK;
      void main(){ float t=uTime, a; vec3 c;
        float n=texture2D(uNoise, vec2(vU.x*.55, vU.y*.55-t*1.3)).g, l=texture2D(uNoise, vec2(vU.x*1.7, vU.y*.28-t*1.05)).r, ends=smoothstep(0.,.10,vU.y)*smoothstep(1.,.90,vU.y);
        if(vK<.5){ float x=abs(vU.x-.5)*2., y=vU.y*4.2+x*.95, f=fract(y*.72-t*2.6), ar=smoothstep(.0,.05,f)*smoothstep(.50,.44,f)*smoothstep(.80,.74,x), rim=smoothstep(.80,.93,x+(n-.5)*.18);
          c=mix(vec3(.0,.10,.40), vec3(.0,.34,.72), smoothstep(.3,.7,l)); c=mix(c, vec3(.16,1.05,1.30)*${low ? '.8' : '1.'}, ar); c=mix(c, vec3(.85,1.25,1.35), max(rim, smoothstep(.70,.78,l)*.55*(1.-ar)));
          a=(.88+.12*max(ar,rim))*ends*smoothstep(1.,.96,x); }
        else { float k=1.-vU.x; a=k*k*ends*(.35+.9*smoothstep(.35,.7,l)); c=vec3(.35,1.15,1.35); }
        a*=1.-fogK(vD)*.6; gl_FragColor=vec4(c*a, a*(vK<.5?1.:.35));
        ${OUT}
      }`, deck(3));

    /* 腳底的光：狂潮的濺光、吸珠的收縮圓、慢動作的鐘面、水流的水花。前方（uv.y 大）刻意收淡，不擋路 */
    m.halo = glow(flat, /* glsl */`
      ${DECL} varying vec2 vU; varying float vD;
      vec4 over(vec4 a, vec3 c, float k, float cov){ k=clamp(k,0.,1.); return vec4(c*k,k*cov)+a*(1.-k*cov); }
      void main(){ vec2 q=(vU-.5)*9.; float r=length(q), an=atan(q.y,q.x), t=uTime; vec4 o=vec4(0.);
        if(uSlow>.01){ float tick=smoothstep(.16,.10,abs(fract(an*${per(12)})-.5)*2.)*smoothstep(1.95,2.0,r)*smoothstep(2.42,2.36,r), ln=smoothstep(.07,.03,abs(r-2.55)), h=an+t*1.1, hand=smoothstep(.09,.05,abs(sin(h))*r)*step(0.,cos(h))*smoothstep(2.2,2.1,r);
          o=over(o, vec3(.34,.16,.80), smoothstep(2.6,.4,r)*.42*uSlow, .9); o=over(o, vec3(.95,.80,1.6)*${low ? '.8' : '1.1'}, max(max(tick,ln),hand)*uSlow, .9); }
        if(uMag>.01){ float w=fract(r*.42+t*.95), ln=smoothstep(.30,.0,w)*smoothstep(3.7,2.4,r)*smoothstep(.9,1.4,r), sp=.55+.45*sin(an*10.+r*2.);
          o=over(o, mix(vec3(1.5,.18,.48),vec3(1.9,1.1,1.4),smoothstep(.16,.0,w)), ln*sp*.85*uMag, .75); }
        if(uSur>.01){ float n=texture2D(uNoise, vec2(q.x*.16, q.y*.11+t*1.7)).r, w=smoothstep(1.7,.5,abs(q.x))*smoothstep(1.2,-.4,q.y)*smoothstep(-4.4,-1.,q.y); o=over(o, mix(vec3(.05,.65,.95),vec3(1.3,1.6,1.6),smoothstep(.5,.62,n)), w*smoothstep(.30,.60,n)*uSur, .7); }
        if(uFev>.01){ float n=texture2D(uNoise, vec2(an*${per(3)}, r*.11-t*.8)).r, ray=smoothstep(.42,.70,texture2D(uNoise, vec2(an*${per(5)}+t*.05, .37-t*.06)).g), pul=.85+.15*sin(t*17.);
          float body=exp(-r*r*.20)*pul, fl=smoothstep(.40+r*.075,.62+r*.075,n+.22), fw=mix(1.,.42,smoothstep(.4,2.6,q.y)), ed=smoothstep(4.4,2.6,r);
          o=over(o, vec3(1.02,.40,.03), (body*.62+fl*.40)*fw*ed*uFev, .92); o=over(o, vec3(1.45,.88,.16)*${low ? '.8' : '1.'}, (ray*smoothstep(.9,1.8,r)*.55+fl*body*.40)*fw*ed*uFev, .85); }
        gl_FragColor=o*(1.-fogK(vD));
        ${low ? 'gl_FragColor.rgb*=.42; gl_FragColor.a=min(1.,gl_FragColor.a*1.1);' : ''}${OUT}
      }`, { uniforms: A, ...deck(4) });

    /* 光焰：包住螃蟹、往後甩的火。uv.x 繞圈、uv.y 前 → 後；uLayer 1 是外面那層 */
    const flame = l => glow(/* glsl */`
      uniform float uLayer; varying vec2 vU; varying vec3 vN, vV; varying float vH;
      void main(){ float v=uv.y, a=uv.x*6.28318, t=uTime, n=texture2D(uNoise, vec2(uv.x*2., v*.55-t*1.15+uLayer*.4)).r, n2=texture2D(uNoise, vec2(uv.x*4.+.3, v*.9-t*1.9)).g;
        float r=(v<.30? sin(v/.30*1.5708)*1.12 : mix(1.12,.30,pow((v-.30)/.70,1.25)))*(1.+uLayer*.16); r*=1.+((n-.5)*1.5+(n2-.5)*.7)*smoothstep(.12,1.,v);
        vec3 p=vec3(cos(a)*r, .86+sin(a)*r*.88+v*v*(.55+n*.8), -1.12+v*(3.3+uLayer*.6)); p.y=max(p.y,.04);
        vU=uv; vN=normalMatrix*vec3(cos(a),sin(a),.25); vec4 mv=modelViewMatrix*vec4(p,1.), o=modelViewMatrix*vec4(0.,.95,0.,1.); vV=-mv.xyz; vH=length(mv.xy*o.z/min(mv.z,-.5)-o.xy)/length(modelViewMatrix[0].xyz); gl_Position=projectionMatrix*mv; }`, /* glsl */`
      ${DECL} uniform float uLayer; varying vec2 vU; varying vec3 vN, vV; varying float vH;       // vH：畫面上離螃蟹中心多遠，中間挖空才看得到螃蟹
      void main(){ float v=vU.y, t=uTime, fr=max(0.,1.-abs(dot(normalize(vN),normalize(vV))));       // 底數小於 0 會算出壞點，泛光再把它擴成黑塊

        float n=texture2D(uNoise, vec2(vU.x*3., v*.60-t*1.5+uLayer*.3)).r, n2=texture2D(uNoise, vec2(vU.x*7., v*1.0-t*2.3)).b;
        float f=smoothstep(v*.62+.10, v*.62+.42, n*.72+n2*.28+.16*(1.-v)), a=f*(.10+.90*pow(fr,1.3))*smoothstep(1.,.72,v)*smoothstep(0.,.07,v)*smoothstep(.95,1.55,vH);
        vec3 c=mix(vec3(1.9,1.35,.38), vec3(1.55,.62,.05), smoothstep(.10,.50,v+(1.-f)*.3)); c=mix(c, vec3(1.15,.17,.02), smoothstep(.45,.90,v+(.5-n)*.4));
        a=clamp(a*uFev,0.,1.)*(uLayer>.5?.40:.72); gl_FragColor=vec4(c*a*${low ? '.8' : '1.'}, a*.80);
        ${low ? 'gl_FragColor.rgb*=.42; gl_FragColor.a=min(1.,gl_FragColor.a*1.1);' : ''}${OUT}
      }`, { uniforms: { ...A, uLayer: { value: l } } });
    m.flame = flame(0); m.flame2 = flame(1);

    /* 拖尾緞帶。aR：(橫向 0~1, 離頭多遠 0~1, 第幾條) */
    m.trail = glow(/* glsl */`
      attribute vec3 aR; varying vec3 vR; varying float vD; void main(){ vR=aR; vec4 mv=viewMatrix*vec4(position,1.); vD=-mv.z; gl_Position=projectionMatrix*mv; }`, /* glsl */`
      ${DECL} varying vec3 vR; varying float vD;
      void main(){ float x=abs(vR.x-.5)*2., v=vR.y, t=uTime, n=texture2D(uNoise, vec2(vR.x*.5+vR.z*.37, v*.9-t*1.6)).r;
        float a=smoothstep(1.,.2,x)*pow(max(0.,1.-v),1.3)*smoothstep(.0,.05,v)*(.45+.9*smoothstep(.35,.65,n)), core=smoothstep(.45,.0,x);
        vec3 c=mix(vec3(.20,.95,1.1), vec3(1.5,.30,.75), smoothstep(.25,.75,uMul)); float k=uMul*.55;                     // 倍率越高，拖尾越亮越粉
        c=mix(c, vec3(.30,1.15,1.45), uSur); k=max(k,uSur*.95); c=mix(c, mix(vec3(1.35,.32,.03),vec3(1.7,1.0,.22),core), uFev); k=max(k,uFev);
        a*=k*smoothstep(1.6,4.4,vD); gl_FragColor=vec4(c*a, a*mix(.45,.80,uFev));
        ${low ? 'gl_FragColor.rgb*=.42; gl_FragColor.a=min(1.,gl_FragColor.a*1.1);' : ''}${OUT}
      }`, { uniforms: A });

    /* 速度線：只在兩側和頭頂飛過，路中間留空。iA＝(角度, 半徑, 起點, 長度) */
    m.streak = glow(/* glsl */`
      ${DECL} attribute vec4 iA; varying vec2 vU; varying float vA;
      void main(){ float L=34., z=mod(iA.z*L+uTime*(26.+iA.w*22.),L)-27., len=1.6+iA.w*3.; vec3 o=vec3(cos(iA.x)*iA.y, .25+sin(iA.x)*iA.y*.95, z);
        vec3 c=(modelMatrix*vec4(o,1.)).xyz, d=normalize(mat3(modelMatrix)*vec3(0.,0.,1.)), s=normalize(cross(d, cameraPosition-c));
        vec3 w=c+d*position.y*len+s*position.x*(.05+.05*iA.w); vU=uv; vA=smoothstep(-27.,-18.,z)*smoothstep(7.,2.,z)*max(uFev,uSur)*(.5+.5*iA.w); vec4 mv=viewMatrix*vec4(w,1.); vA*=smoothstep(.8,3.,-mv.z); gl_Position=projectionMatrix*mv; }`, /* glsl */`
      ${DECL} varying vec2 vU; varying float vA;
      void main(){ float a=vA*smoothstep(1.,.0,abs(vU.x-.5)*2.)*smoothstep(0.,.5,vU.y)*smoothstep(1.,.8,vU.y); vec3 c=mix(vec3(.7,1.5,1.7), vec3(1.8,1.05,.24), clamp(uFev,0.,1.)); gl_FragColor=vec4(c*a, a*.55);
        ${low ? 'gl_FragColor.rgb*=.42; gl_FragColor.a=min(1.,gl_FragColor.a*1.1);' : ''}${OUT}
      }`, { uniforms: A });

    /* 泡泡盾：邊緣亮、中間透，表面有六角紋閃過 */
    m.shield = glow(/* glsl */`
      varying vec3 vN, vV, vP; void main(){ vec3 p=position*(1.+.03*sin(uTime*3.+position.y*4.)+.025*sin(uTime*2.3+position.x*5.)); vP=position; vN=normalMatrix*normal; vec4 mv=modelViewMatrix*vec4(p,1.); vV=-mv.xyz; gl_Position=projectionMatrix*mv; }`, /* glsl */`
      ${DECL} varying vec3 vN, vV, vP;
      float hex(vec2 p){ p=abs(p); return max(dot(p,vec2(.5,.8660)),p.x); }
      void main(){ vec3 N=normalize(vN), V=normalize(vV); float f=pow(max(0.,1.-abs(dot(N,V))),2.), t=uTime;
        vec2 u=vec2(atan(vP.x,vP.z)*1.9, vP.y*2.1)*1.7, r=vec2(1.,1.7320), h=r*.5, ga=mod(u,r)-h, gb=mod(u-h,r)-h, g=dot(ga,ga)<dot(gb,gb)?ga:gb;
        float e=smoothstep(.42,.49,hex(g)), sw=smoothstep(.35,.0,abs(fract(vP.y*.32-t*.45)-.5)), hl=smoothstep(.93,.98,dot(N,normalize(vec3(-.45,.62,.64))));
        float a=clamp(.06+.9*f+e*(.10+.5*sw)*(.35+f)+hl*.9,0.,1.)*uBub; vec3 c=mix(vec3(.10,.72,1.15), vec3(1.2,1.7,1.8), clamp(f*.7+e*sw*.7+hl,0.,1.)); gl_FragColor=vec4(c*a, a*.45);
        ${OUT}
      }`, { uniforms: A, side: T.FrontSide });

    /* 碎光：位置全部在顯示卡上算，丟出去之後 CPU 不用再管。種類 0 彩紙、1 四芒星、2 珍珠、3 光點 */
    m.glit = glow(/* glsl */`
      attribute vec4 aP, aV, aC, aK; varying vec2 vU; varying vec3 vC; varying float vA, vK;
      mat3 rot(float a, float b){ float c=cos(a),s=sin(a),d=cos(b),e=sin(b); return mat3(c,0.,-s, s*e,d,c*e, s*d,-e,c*d); }
      void main(){ float t=uTime-aP.w, k=t/aV.w; vK=aK.x; vU=position.xy*2.; vC=aC.rgb; vA=0.;
        if(t<0.||k>1.){ gl_Position=vec4(2.,2.,2.,1.); return; }
        float g=max(aK.w,.05), d=(1.-exp(-g*t))/g, s=aC.w; vec3 p=aP.xyz+aV.xyz*d; p.y-=aK.z/g*(t-d); bool ball=aK.x>1.5&&aK.x<2.5;
        s*=smoothstep(1.4,5.,distance(p,cameraPosition));       // 太靠近鏡頭的縮小，不會變成一大塊擋住畫面
        if(aK.x<.5){ mat3 R=rot(t*aK.y,t*aK.y*1.37+aK.y); p.x+=sin(t*2.6+aK.y*3.)*.22*min(t,1.); p.y=max(p.y,.05+.02*fract(aK.y*7.)); vC*=.62+.55*abs(dot(R*vec3(0.,0.,1.),normalize(vec3(.3,.8,.5)))); vA=smoothstep(1.,.85,k); gl_Position=projectionMatrix*viewMatrix*vec4(p+R*vec3(position.x*s,position.y*s*.62,0.),1.); return; }
        if(ball&&p.y<s*.5) p.y=s*.5+abs(sin(t*7.))*.25*(1.-k);
        s*=ball?min(1.,(1.-k)*5.):sin(min(1.,k*1.15+.12)*3.1416); vA=ball?1.:min(1.,(1.-k)*2.5);
        vec4 mv=viewMatrix*vec4(p,1.); float an=aK.x<1.5?aK.y*.15*t:0.; mv.xy+=mat2(cos(an),sin(an),-sin(an),cos(an))*position.xy*s; vA*=smoothstep(.5,1.8,-mv.z); gl_Position=projectionMatrix*mv; }`, /* glsl */`
      varying vec2 vU; varying vec3 vC; varying float vA, vK;
      void main(){ float r=length(vU), a, cov=1.; vec3 c=vC; if(vA<=0.) discard;
        if(vK<.5) a=vA;
        else if(vK<1.5){ vec2 q=abs(vU); float g=max(0.,1.-(sqrt(q.x)+sqrt(q.y))); a=clamp(g*3.2+max(0.,exp(-r*7.)-.02)*1.3,0.,1.)*vA; c=mix(vC,vec3(1.),clamp(g*2.2,0.,.8))*${HDR}; cov=.30; }
        else if(vK<2.5){ if(r>1.) discard; float z=sqrt(1.-r*r), l=clamp(dot(vec3(vU,z),normalize(vec3(-.4,.7,.6))),0.,1.); a=smoothstep(1.,.92,r)*vA; c=vC*(.55+.6*l)+pow(l,24.)*1.1+vec3(.5,.28,.08)*(1.-z)*.6; }
        else { a=pow(max(0.,1.-r),1.7)*vA; c=mix(vC,vec3(1.),.35*(1.-r))*${HDR}; cov=.35; }
        gl_FragColor=vec4(c*a, a*cov);
        ${OUT}
      }`);
    /* 震波環。aP＝(位置, 開始時間) aC＝(顏色, 半徑) aV＝(跟著飄的速度 x, z, 0 貼地 1 面向鏡頭, 壽命) */
    m.wave = glow(/* glsl */`
      attribute vec4 aP, aC, aV; varying vec2 vU; varying vec3 vC; varying float vA, vF;
      void main(){ float t=uTime-aP.w, k=t/aV.w; vU=uv*2.-1.; vC=aC.rgb; vA=1.-k; vF=aV.z; if(t<0.||k>1.){ gl_Position=vec4(2.,2.,2.,1.); return; }
        float r=aC.w*(1.-pow(1.-k,2.6)); vec3 o=aP.xyz+vec3(aV.x,0.,aV.y)*t; vec4 mv=viewMatrix*vec4(aV.z<.5? o+vec3(position.x,0.,-position.y)*r*2.+vec3(0.,.03+.10*k,0.) : o, 1.); if(aV.z>.5) mv.xy+=position.xy*r*2.; gl_Position=projectionMatrix*mv; }`, /* glsl */`
      varying vec2 vU; varying vec3 vC; varying float vA, vF;
      void main(){ float r=length(vU), n=texture2D(uNoise, vec2(atan(vU.y,vU.x)*${per(4)}, vA*.6)).r, w=mix(.04,.20,vA), e=.93-(n-.5)*.10*(1.-vF);
        float ln=smoothstep(e+.03,e-.01,r)*smoothstep(e-w,e-.02,r), a=clamp(ln+smoothstep(e-.5,e,r)*step(r,e)*.10,0.,1.)*min(1.,vA*1.3); vec3 c=mix(vC,vec3(1.),smoothstep(e-.08,e-.02,r)*.45)*${HDR}; if(a<.004) discard; gl_FragColor=vec4(c*a, a*.55);
        ${low ? 'gl_FragColor.rgb*=.42; gl_FragColor.a=min(1.,gl_FragColor.a*1.1);' : ''}${OUT}
      }`, deck(4));
    return m;
  };

  /* ───────── 幾何 ───────── */
  const quads = list => { // [[四個角], aK]
    const p = [], u = [], k = [], idx = [], g = new T.BufferGeometry(); for (const [c, a] of list) { const n = p.length / 3; for (let i = 0; i < 4; i++) { p.push(...c[i]); u.push(i & 1, i >> 1); k.push(a); } idx.push(n, n + 1, n + 2, n + 2, n + 1, n + 3); }
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setAttribute('aK', new T.Float32BufferAttribute(k, 1)); g.setIndex(idx); g.computeBoundingSphere(); g.boundingSphere.radius += 1; return g;
  };
  const bill = (w, y0, y1, k) => [[[-w, y0, 0], [w, y0, 0], [-w, y1, 0], [w, y1, 0]], k], disk = (r, y) => [[[-r, y, r], [r, y, r], [-r, y, -r], [r, y, -r]], 1];
  FX.geo = () => {
    const g = { beam: quads([bill(1.0, .02, 5.4, 0), disk(1.28, .04)]), whaleBeam: quads([disk(1.75, .03), bill(1.25, .02, 9, 0), bill(.72, 2.2, 6.4, 2)]), springBeam: quads([disk(1.62, .03), bill(.62, .5, 3.6, 2)]), goalBeam: quads([bill(1.5, 0, 15, 0)]), railBeam: quads([disk(1.7, .03), bill(.80, .5, 4.6, 2)]), disk: quads([disk(1.18, .04)]), down: quads([bill(.42, 1.45, 0, 2)]), halo: new T.PlaneGeometry(9, 9).rotateX(-Math.PI / 2), shield: new T.SphereGeometry(1.34, 32, 22) };
    // 加速水流：貼地一塊，加上兩側矮矮的水簾
    const z0 = 1.9, z1 = -2.5, x = 1.1; g.surge = quads([[[[-x, .035, z0], [x, .035, z0], [-x, .035, z1], [x, .035, z1]], 0], ...[-1, 1].map(s => [[[s * x, .03, z0], [s * (x + .16), .42, z0], [s * x, .03, z1], [s * (x + .16), .42, z1]], 1])]);
    const nu = 28, nv = 18, u = [], idx = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { u.push(i / nu, j / nv); if (i < nu && j < nv) { const a = j * (nu + 1) + i, b = a + nu + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); } }
    g.flame = new T.BufferGeometry(); g.flame.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(u.length / 2 * 3), 3)); g.flame.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.flame.setIndex(idx); return g;
  };
  const instQuad = (n, atts) => { const q = new T.PlaneGeometry(1, 1), g = new T.InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); for (const k of atts) { const a = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4); a.setUsage(T.DynamicDrawUsage); g.setAttribute(k, a); } g.instanceCount = n; return g; };

  /* 丟出去就不用管的粒子：n 個輪流用，全部過期就整批不畫。第一個屬性固定是 (位置, 開始時間) */
  FX.Pool = class {
    constructor(scene, mat, n, atts, order) { this.n = n; this.i = 0; this.end = -1; const g = instQuad(n, atts); this.a = atts.map(k => g.attributes[k]); this.arr = this.a.map(a => a.array); this.arr[0].fill(-1e6); this.mesh = new T.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = order; this.mesh.visible = false; scene.add(this.mesh); }
    next(end) { const i = this.i * 4; this.i = (this.i + 1) % this.n; this.end = Math.max(this.end, end); this.dirty = true; return i; }        // 下一個空位在陣列的哪裡
    step() { this.mesh.visible = U.uTime.value < this.end; if (this.dirty) { this.dirty = false; for (const a of this.a) a.needsUpdate = true; } }
    shift(dx, dz) { const p = this.a[0].array; for (let i = 0; i < p.length; i += 4) { p[i] -= dx; p[i + 2] -= dz; } this.dirty = true; }
    clear() { this.a[0].array.fill(-1e6); this.end = -1; this.dirty = true; this.mesh.visible = false; }
  };

  /* ───────── 包在螃蟹身上的光環：狂潮、吸珠、泡泡盾、雙倍、慢動作、水流 ───────── */
  const TN = 24, RIB = [[-.98, .34, .17], [.98, .34, .17], [-.86, 1.16, .10], [.86, 1.16, .10]], KEYS = ['fever', 'magnet', 'bubble', 'double', 'surge', 'slow', 'ride'];   // 緞帶：[橫向, 高度, 半寬]
  FX.Aura = class {
    constructor(w, geo, mats, model, low) {
      this.A = mats.A; this.low = low; this.g = new T.Group(); this.g.rotation.order = 'YXZ'; w.scene.add(this.g); this.k = { fever: 0, magnet: 0, bubble: 0, double: 0, surge: 0, slow: 0, ride: 0, mult: 0 };
      const add = (geo, mat, order, to = this.g) => { const m = new T.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = order; m.visible = false; to.add(m); return m; };
      this.halo = add(geo.halo, mats.halo, 1.3); this.flame = add(geo.flame, mats.flame, 6.4); this.flame2 = add(geo.flame, mats.flame2, 6.3); this.shield = add(geo.shield, mats.shield, 6.6);
      this.stars = [0, 1].map(() => { const m = add(model.star, w.mats.fx, 0); m.frustumCulled = true; return m; });
      const n = low ? 26 : 56, sg = instQuad(n, ['iA']), R = G.rng(5); for (let i = 0; i < n; i++) { const a = -.12 + R() * (Math.PI + .24); sg.attributes.iA.array.set([a, 3.5 + R() * 2.0 + Math.sin(a) * 1.6, R(), R()], i * 4); }
      this.streak = add(sg, mats.streak, 6.1);
      const tg = new T.BufferGeometry(), nv = RIB.length * TN * 2, aR = new Float32Array(nv * 3), idx = []; this.tp = new T.BufferAttribute(new Float32Array(nv * 3), 3).setUsage(T.DynamicDrawUsage);
      RIB.forEach((r, b) => { for (let i = 0; i < TN; i++) for (const s of [0, 1]) { const k = (b * TN + i) * 2 + s; aR.set([s, i / (TN - 1), b], k * 3); if (i < TN - 1 && !s) idx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); } });
      tg.setAttribute('position', this.tp); tg.setAttribute('aR', new T.BufferAttribute(aR, 3)); tg.setIndex(idx); this.trail = add(tg, mats.trail, 6.2, w.scene);
      this.hist = Array.from({ length: TN }, () => [0, 0, 0, 1, 0]); this.fresh = true;
    }
    set(o, dt) {
      const k = this.k, A = this.A, t = U.uTime.value, all = this.all;
      for (const n of KEYS) { // 快用完的時候閃爍提醒
        const v = o[n] || 0, on = v <= 0 ? 0 : n === 'fever' || n === 'surge' || n === 'ride' || v > .98 ? 1 : FX.calm ? v : Math.sin(t * (30 - v * 12)) < 0 ? .12 : 1;      // 剩一秒多就開始閃，越閃越快
        k[n] = all ? 1 : damp(k[n], on, n === 'fever' ? 7 : v > 0 && v < .98 ? 26 : 11, dt);
      }
      const rl = this.rail = all ? 1 : damp(this.rail || 0, o.rail ? 1 : 0, 8, dt); k.mult = all ? 1 : damp(k.mult, clamp(((o.mult || 1) - 2) / 6, 0, 1), 5, dt);
      A.uFev.value = k.fever; A.uMag.value = k.magnet; A.uSlow.value = k.slow; A.uSur.value = Math.max(k.surge, k.ride * .8, rl * .6); A.uBub.value = k.bubble; A.uMul.value = k.mult;
      const v = n => k[n] > .02; this.halo.visible = v('fever') || v('magnet') || v('slow') || v('surge') || v('ride'); this.flame.visible = v('fever'); this.flame2.visible = v('fever') && !this.low || !!all; this.shield.visible = v('bubble'); this.streak.position.y = o.y * .85; this.streak.visible = (v('fever') || v('surge') || v('ride') || rl > .02) && !FX.calm || !!all;
      this.trail.visible = v('fever') || v('surge') || v('ride') || rl > .02 || k.mult > .05; for (const s of this.stars) s.visible = v('double');
      const big = 1 + .42 * k.fever; this.g.position.set(o.x, 0, o.z); this.g.rotation.y = o.yaw; this.flame.position.y = this.flame2.position.y = o.y; this.flame.scale.setScalar(big * 1.02); this.flame2.scale.setScalar(big * 1.06); this.shield.position.y = o.y + .92 * big; this.shield.scale.setScalar(big * (.7 + .3 * k.bubble)); this.halo.position.y = .045;
      if (v('double')) for (let i = 0; i < 2; i++) { const s = this.stars[i], a = t * 3.4 + i * Math.PI; s.position.set(Math.cos(a) * 1.25 * big, o.y + 1.55 * big + Math.sin(t * 5 + i) * .12, Math.sin(a) * .8); s.rotation.set(0, Math.sin(a) * .7, t * 2); s.scale.setScalar(k.double * (1.15 + .2 * Math.sin(a))); }
      if (this.trail.visible) this.ribbon(o, big); else this.fresh = true;
    }
    ribbon(o, big) {
      const H = this.hist, rx = Math.cos(o.yaw), rz = -Math.sin(o.yaw), put = q => { q[0] = o.x; q[1] = o.y; q[2] = o.z; q[3] = rx; q[4] = rz; return q; }, d = Math.hypot(o.x - H[1][0], o.z - H[1][2]);
      if (this.fresh || d > 7) { this.fresh = false; H.forEach(put); } else if (d > .38) H.unshift(put(H.pop())); else put(H[0]);     // d > 7：瞬間移動（重新開始），不要拉出一條長線
      const p = this.tp.array, wide = 1 + this.k.ride * 1.15, low = 1 - this.k.ride; let j = 0;                  // 騎鯨魚時緞帶從兩邊鰭尖拉出去
      for (const [x, y, w] of RIB) for (let i = 0; i < TN; i++) { const q = H[i], ww = w * big * (1 - i / TN * .55); for (let s = -1; s < 2; s += 2) { const c = x * big * wide + s * ww; p[j++] = q[0] + q[3] * c; p[j++] = q[1] * (1 - i / TN * low) + y * big * low; p[j++] = q[2] + q[4] * c; } }
      this.tp.needsUpdate = true;
    }
    shift(dx, dz) { for (const q of this.hist) { q[0] -= dx; q[2] -= dz; } }
    clear() { for (const n in this.k) this.k[n] = 0; this.rail = 0; this.fresh = true; for (const n of ['halo', 'flame', 'flame2', 'shield', 'streak', 'trail']) this[n].visible = false; for (const s of this.stars) s.visible = false; }
  };

  /* ───────── 騎鯨魚：從路面底下衝上來托住螃蟹，結束後往旁邊潛走 ───────── */
  const AQUA = C('#5fd8ff'), FOAM = C('#f2ffff');
  FX.Ride = class {
    constructor(w, low) {
      this.w = w; this.low = low; const g = this.g = new T.Group(), k = w.kit, mk = (geo, x, y, z) => { const m = new T.Mesh(geo, w.mats.fx); m.position.set(x, y, z); m.castShadow = !low; g.add(m); return m; };
      g.rotation.order = 'YXZ'; g.visible = false; w.scene.add(g); mk(k.whale, 0, 0, 0); this.tail = mk(k.whaleTail, 0, -.80, 1.42); this.fins = [-1, 1].map(s => { const m = mk(k.whaleFin, s * 1.02, -1.10, -.35); m.scale.x = s; return m; });
      this.state = 0; this.t = this.in = this.roll = this.pitch = this.lat = 0; this.last = V(0, 0, 0); this.warm = false;
    }
    get on() { return this.state === 1; }
    step(o, dt) {
      const w = this.w, g = this.g, L = this.last, rx = Math.cos(o.yaw), rz = -Math.sin(o.yaw), R = Math.random, jump = Math.hypot(o.x - L.x, o.z - L.z) > 9;
      const lat = dt > 0 && !jump ? clamp(((o.x - L.x) * rx + (o.z - L.z) * rz) / dt, -18, 18) : 0, vy = dt > 0 && !jump ? clamp((o.y - L.y) / dt, -20, 24) : 0; L.set(o.x, o.y, o.z); this.lat = damp(this.lat, lat, 14, dt);     // 橫移速度，夥伴也會用到
      if (this.warm) { g.visible = true; g.position.set(0, 2, -14); return; }
      if (o.ride > 0 && this.state !== 1) { this.state = 1; this.in = this.t = 0; this.pitch = .7; this.splash(o.x, 0, o.z, 1); } else if (!(o.ride > 0) && this.state === 1) { this.state = 2; this.t = 0; this.wet = false; this.side = w.seaside ? -1 : R() < .5 ? -1 : 1; this.rx = rx; this.rz = rz; this.p0 = g.position.y; }
      if (!this.state) return; const t = this.t += dt, v = w.vel, tm = U.uTime.value; g.visible = true;
      if (this.state === 1) {
        this.in = Math.min(1, this.in + dt / .55); const q = this.in - 1, e = 1 + 2.4 * q * q * q + 1.4 * q * q, end = o.ride < 1 ? 1 - o.ride : 0;                                       // 往上衝過頭一點再托住
        g.position.set(o.x, o.y + .04 - (1 - e) * 4.6 - end * .10 + Math.sin(tm * 3.1) * .03, o.z); this.roll = damp(this.roll, clamp(-this.lat * .045, -.55, .55), 9, dt); this.pitch = damp(this.pitch, clamp(vy * .055, -.5, .6), 7, dt);
        g.rotation.set(this.pitch + Math.sin(tm * 2.4) * .035 - end * .12, o.yaw + clamp(-this.lat * .018, -.25, .25), this.roll + (end ? Math.sin(tm * 26) * .03 * end : 0));       // 快結束時抖一抖提醒
        for (let i = (this.low ? 26 : 60) * dt; i > R(); i--) { const a = (R() - .5) * 1.8, b = 2.9 + R() * .4; w.drop(o.x + rx * a - w.fx.x * b, g.position.y - .1 + R() * .4, o.z + rz * a - w.fx.z * b, v.x * .55 + rx * a, 1.5 + R() * 2, v.z * .55 + rz * a, .07 + R() * .11, .9, w.foamC(), .9, 13); }     // 尾巴灑水
        if (R() < dt * 16) w.spark(1, o.x + rx * (R() - .5) * 5, g.position.y - 1 + R() * 2, o.z + rz * (R() - .5) * 5, v.x * .4, .5, v.z * .4, .4 + R() * .4, .6, AQUA, 0, .5);
      } else { // 側翻，甩著尾巴鑽進旁邊的水牆（沙灘就飛回海裡）
        const k = v.v * 1.06, s = 7 + t * 24; g.position.x += (v.dx * k + this.rx * this.side * s) * dt; g.position.z += (v.dz * k + this.rz * this.side * s) * dt; g.position.y = this.p0 + t * .6 - t * t * 8.5; this.roll = damp(this.roll, -this.side * .8, 6, dt); this.pitch = damp(this.pitch, -.5, 4, dt);
        g.rotation.set(this.pitch, o.yaw - this.side * Math.min(1.1, t * 1.9), this.roll); if (t > .72 && !this.wet) { this.wet = true; this.splash(g.position.x, g.position.y, g.position.z, .7); } if (t > 1.15) return this.gone();
      }
      const f = this.state === 1 ? 5.2 : 11; this.tail.rotation.x = Math.sin(tm * f) * .26 + .10; this.tail.rotation.y = clamp(this.lat * .02, -.3, .3); for (let i = 0; i < 2; i++) this.fins[i].rotation.z = (i ? 1 : -1) * (Math.sin(tm * f - .9) * .34 + .06);
    }
    splash(x, y, z, k) {
      const w = this.w, v = w.vel, R = Math.random, n = this.low ? .5 : 1; w.ring(x, .08, z, '#6fe0ff', 6 * k, 0, .7); w.ring(x, .1, z, '#ffffff', 3.6 * k, 0, .45);
      for (let i = 0; i < 4; i++) w.burst(x + v.x * i * .03, y + .2 + i * .9, z + v.z * i * .03, { n: 26 * n * k | 0, v: 6.5 - i, up: 9 + i * 1.5, size: .34, life: 1.1, spread: 1.5, vx: v.x * .8, vz: v.z * .8 }); w.burst(x, y + .4, z, { n: 7, v: 4, up: 4, size: 2.6 * k, life: .9, spread: 1.6, a: .45, grav: 4, vx: v.x * .7, vz: v.z * .7 });
      for (let i = 0; i < 26 * n; i++) { const a = R() * TAU, s = 3 + R() * 5; w.spark(i % 3 ? 3 : 1, x, y + R() * 3, z, Math.cos(a) * s + v.x * .95, 4 + R() * 9, Math.sin(a) * s + v.z * .95, .3 + R() * .5, .6 + R() * .6, i & 1 ? AQUA : FOAM, 8, .8); }
    }
    shift(dx, dz) { this.last.x -= dx; this.last.z -= dz; this.g.position.x -= dx; this.g.position.z -= dz; }
    gone() { this.state = 0; this.wet = false; this.g.visible = false; this.roll = 0; }
  };

  /* ───────── 夥伴：跟在螃蟹側後方漂浮。模型由 G.models.pets 提供，沒有就什麼都不顯示 ───────── */
  FX.Pet = class {
    constructor(w) {
      this.w = w; this.all = G.models.pets ? G.models.pets(w.mats) : {}; this.g = new T.Group(); this.g.rotation.order = 'YXZ'; w.scene.add(this.g); this.g.visible = false; this.type = null; this.warm = false; this.t = 0; this.side = -1; this.sideK = -1; this.lagX = this.joy = 0; this.y0 = null; this.pop = 0; this.to = V(0, 0, 0); this.x = this.front = this.faceK = this.sx = this.sz = 0; this.parts = {};
      for (const k in this.all) { const m = this.all[k]; m.visible = false; this.g.add(m); m.traverse(o => { if (o.isMesh) o.castShadow = !w.opt.low; }); this.parts[k] = ['finL', 'finR', 'tail'].map(n => { const o = m.getObjectByName(n); return o && { o, y: o.rotation.y, z: o.rotation.z, s: o.scale.y }; }); }
    }
    set(type) { this.type = this.all[type] ? type : null; for (const k in this.all) this.all[k].visible = k === this.type; this.g.visible = !!this.type; this.y0 = null; this.pop = 0; }
    poke(x, y, z) { if (this.type) { this.to.set(x, y, z); this.pop = 1; } }
    step(o, dt, lat) {
      const g = this.g; if (this.warm) { g.visible = true; for (const k in this.all) this.all[k].visible = true; g.position.set(0, 2, -13); return; }
      if (!this.type) return; const w = this.w, t = this.t += dt, rx = Math.cos(o.yaw), rz = -Math.sin(o.yaw), fv = this.joy = damp(this.joy, o.fever > 0 ? 1 : 0, 5, dt), big = 1 + .42 * fv;
      if (this.x < -1.4) this.side = 1; else if (this.x > 1.4) this.side = -1; this.sideK = damp(this.sideK, this.side, 4, dt); if (this.y0 === null) this.y0 = o.y; this.y0 = damp(this.y0, o.y, 8, dt); this.lagX = damp(this.lagX, clamp(lat * .085, -1.2, 1.2), 7, dt);
      const over = 1 - Math.abs(this.sideK), spin = t * 7, cx = this.sideK * 1.28 * big * (1 - fv) + Math.sin(spin) * 1.85 * fv - this.lagX, cz = .55 * (1 - fv) + Math.cos(spin) * .9 * fv + over * .9, y = this.y0 + 1.35 * big + Math.sin(t * 2.6) * .11 + over * .7;
      g.position.set(o.x + rx * cx - w.fx.x * cz, y, o.z + rz * cx - w.fx.z * cz); let sc = 1.1 + .15 * fv;
      const face = this.faceK = damp(this.faceK, this.front, 5, dt);                   // 鏡頭在正面（標題、過關跳舞）：飄到殼的上方，臉朝鏡頭，不要疊在大螯上
      if (face > .01) { g.position.x += (o.x + this.sx * 1.15 - g.position.x) * face; g.position.z += (o.z + this.sz * 1.15 - g.position.z) * face; g.position.y += (this.y0 + 2.75 + Math.sin(t * 2.2) * .14 - g.position.y) * face; sc += .25 * face; }
      if (this.pop > 0) { this.pop = Math.max(0, this.pop - dt / .55); const q = 1 - this.pop, k = q < .3 ? q / .3 : 1 - Math.pow((q - .3) / .7, 2); g.position.lerp(this.to, k); g.position.y += Math.sin(q * Math.PI) * .6; sc *= 1 + Math.sin(Math.min(1, q * 2.2) * Math.PI) * 1.1; }     // 衝出去，鼓成一大顆再飛回來
      g.scale.setScalar(sc); g.rotation.set(Math.sin(t * 2.6 + 1) * .08, o.yaw + face * (Math.PI + .35) - this.lagX * .5 + Math.sin(spin) * .5 * fv, -this.lagX * .4 + Math.sin(t * 9) * .18 * fv);
      const [a, b, c] = this.parts[this.type], f = Math.sin(t * (8 + fv * 8)); if (a) a.o.rotation.z = a.z + f * .4; if (b) b.o.rotation.z = b.z - f * .4; if (c) if (this.type === 'jelly') c.o.scale.y = c.s * (1 + Math.sin(t * 6) * .16); else c.o.rotation.y = c.y + Math.sin(t * 7 + 1) * .3;
      if (fv > .3 && Math.random() < dt * 14) w.spark(1, g.position.x, g.position.y, g.position.z, w.vel.x * .5, .6, w.vel.z * .5, .3, .5, FOAM, 0, .5);
    }
    shift(dx, dz) { this.to.x -= dx; this.to.z -= dz; }
  };

  /* ───────── 章魚王 ───────── */
  const INKY = C('#1c0b34'), INKB = C('#4a2390'), SC = 3.0, Y0 = 9.4;                               // 放大倍數、身體中心的高度：觸手比鏡頭略低一點點而已，不會擋到路面障礙，皇冠也不會被血條蓋住
  FX.King = class {
    constructor(w) {
      this.w = w; const M = kingModel(), mt = this.mat = uber({ roughness: .5, emissive: '#ffffff', emissiveIntensity: 0 }, { rim: 1.0, cau: .45 });
      const G0 = p => { const g = new T.Group(); p.add(g); return g; }, mk = (geo, p, at) => { const m = new T.Mesh(geo, mt); if (at) m.position.set(...at); p.add(m); return m; };
      this.root = new T.Group(); this.root.visible = false; w.scene.add(this.root); this.body = G0(this.root); this.head = G0(this.body); mk(M.head, this.head);
      this.eyes = [-1, 1].map(s => { const g = G0(this.head), e = { s, iris: mk(M.iris, g), lid: mk(M.lid, g), ouch: mk(M.ouch, g), dizzy: mk(M.dizzy, g) }; g.position.set(...M.EYE(s)); e.lid.scale.x = e.ouch.scale.x = -s; return e; });
      this.grim = mk(M.grim, this.head, [0, -.50, .905]); this.open = mk(M.open, this.head, [0, -.50, .885]);
      this.crown = mk(M.crown, this.head); this.crownAt = [.34, 1.56, -.18]; this.arms = [-1, 1].map(s => { const g = G0(this.body); g.position.set(s * .72, -.55, .34); g.scale.x = s; mk(M.arm, g); return { g, s }; });
      this.legA = [[.42, 1], [-.42, 1], [1.18, .92], [-1.18, .92], [1.95, .84], [-1.95, .84], [Math.PI, .9]];                       // [角度（0 正對玩家）, 大小]
      this.legs = new T.InstancedMesh(M.leg, mt, this.legA.length); this.legs.frustumCulled = false; this.body.add(this.legs);
      this.off = V(0, 0, -34); this.to = V(0, 0, 0); this.state = 0; this.k = 1; this.f = 34; this.dx = 0; this.dz = -1; this.reset(); this.anim(0, 0);
    }
    // state：0 不在、1 對戰、2 退場、3 被打倒
    reset() { this.t = this.inT = this.inkT = this.hitT = this.downT = this.blink = this.look = this.slam = this.rage = 0; this.hp = 1; this.blinkT = 1.5; this.slamT = 2; this.snap = true; this.splashed = false; this.crown.position.set(...this.crownAt); this.crown.rotation.set(-.22, .2, -.36); this.crown.scale.setScalar(1.06); this.mat.emissiveIntensity = 0; this.mat.color.setRGB(1, 1, 1); this.body.rotation.set(0, 0, 0); this.body.scale.setScalar(1); }
    show(on) { if (on) { this.reset(); this.state = 1; this.root.visible = true; } else if (this.snap) this.gone(); else if (this.state === 1) this.state = 2; }        // snap：場景剛清掉（重新開始），直接收走不演退場
    gone() { this.state = 0; this.root.visible = false; }
    toss(x) { if (this.state !== 1 || this.slam > .5) return; this.slam = .9; this.slamS = x < 0 ? -1 : 1; this.slamT = Math.max(this.slamT, 1); }        // 丟炸彈：靠近落點那隻手抬高甩下來
    spit() { if (this.state === 1) { this.inkT = 1; this.inkN = 0; } }
    hit(k) { this.hp = k; this.hitT = 1; this.slamT = Math.max(this.slamT, .8); }
    down() { if (this.state && this.state !== 3) { this.state = 3; this.downT = 0; this.side = Math.random() < .5 ? -1 : 1; this.splashed = false; } }
    get alive() { return this.state === 1; }
    aim(o) { return o.copy(this.root.position); }              // 臉的位置（世界座標），給砲彈瞄準

    // 想去的地方：鏡頭正前方 D 公尺。路快到底時不能飛進牆裡，就停在牆前，同時按比例縮小、降低，
    // 畫面上看起來一樣大、一樣高，轉角前後都不會不見。this.k 是縮小的比例
    goal(run, out, dt, near = 0) {
      const w = this.w, s = run.seg, v = w.vel, D = 33.5 - 3.5 * clamp((run.v - 16) / 16, 0, 1) + Math.sin(this.t * .55) * 1.4 - near, a = this.snap ? 1 : 1 - Math.exp(-dt * 9.5); this.dx += (v.dx - this.dx) * a; this.dz += (v.dz - this.dz) * a;
      const h = Math.hypot(this.dx, this.dz) || 1, dx = this.dx / h, dz = this.dz / h, f0 = clamp(s.len - run.s + 2.6, 4.6, D); this.f = this.snap || f0 < this.f ? f0 : this.f + (f0 - this.f) * (1 - Math.exp(-dt * 5));
      const k = this.k = (this.f + w.camBack) / (D + w.camBack), g = (Math.sin(this.t * .8) * .9 - run.x) * k, y = Y0 + Math.sin(this.t * 1.7) * .4 - ((w.kingScale || 1) - 1) * 11;
      return out.set(dx * this.f - dz * g, w.camH + (y - w.camH) * k, dz * this.f + dx * g);
    }
    update(dt, run, fx, fz) {
      if (!this.state) return; const w = this.w, r = this.root, o = this.off, v = w.vel, s = run.seg, dry = !!G.ZONES[s.zone].land; this.t += dt; let boom = false;
      if (this.state === 3) { // 打倒：慢下來、打轉，摔進旁邊的水牆；沙灘上沒有牆，就一頭栽進沙裡
        const q = this.downT += dt, u = clamp((q - .15) / .72, 0, 1), g = this.goal(run, this.to, dt, Math.min(q * 9, 12)), side = this.side * u * u * (dry ? 6.5 : 13) * Math.max(.5, this.k), k = 1 - Math.exp(-dt * 12); 
        this.sx = (this.sx || 0) + (g.x - (this.sx || 0)) * k; this.sz = (this.sz || 0) + (g.z - (this.sz || 0)) * k; o.set(this.sx + s.rx * side, this.y0 + Math.sin(clamp(q / .87, 0, 1) * Math.PI) * 2.2 - u * u * (dry ? 16 : 7), this.sz + s.rz * side);
        if (u > .72 && !this.splashed) boom = this.splashed = true; if (q > 1.5) return this.gone();
      } else { o.copy(this.goal(run, this.to, dt)); this.snap = false; this.sx = o.x; this.sz = o.z; this.y0 = o.y; }
      this.inT = this.state === 2 ? this.inT - dt / .8 : Math.min(1, this.inT + dt / 1.25); if (this.inT < 0) return this.gone();
      const q = this.inT - 1, rise = this.state === 3 ? 0 : -(3.2 * q * q * q + 2.2 * q * q) * 20;                          // 從天上落下來，超過一點再彈回去
      r.position.set(fx + o.x, o.y + rise * this.k, fz + o.z); r.scale.setScalar(SC * (w.kingScale || 1) * this.k);
      let d = (Math.atan2(-o.x, -o.z) - r.rotation.y) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; r.rotation.y += d * (this.t <= dt ? 1 : 1 - Math.exp(-dt * 9));
      this.anim(dt, clamp((run.x || 0) / 2.4, -1, 1));
      if (boom) { // 水花和珍珠往路中間噴
        const rx = s.rx * this.side, rz = s.rz * this.side, X = r.position.x, Z = r.position.z, n = dry ? 0 : 5;
        for (const h of dry ? [.5, 1.5] : [4, 8]) { w.burst(X, h, Z, { n: 45, v: 9, up: dry ? 15 : 10, size: .5, life: 1.4, spread: 2.4, vx: -rx * n + v.x * .5, vz: -rz * n + v.z * .5, col: dry && h < 1 ? '#f0d9a0' : null }); w.burst(X, h, Z, { n: 6, v: 4, up: 4, size: 3.2, life: 1.2, spread: 2, a: .5, grav: 4, vx: v.x * .5, vz: v.z * .5 }); }
        w.jackpot(X, dry ? 2 : 7, Z, 34, -rx, -rz); w.onSplash && w.onSplash();
      }
      if (this.inkT > 0 && this.state === 1) this.ink(dt, fx, fz);
      if (this.state === 1 && Math.random() < dt * 14) { const a = Math.random() * TAU; w.drop(r.position.x + Math.cos(a) * 4 * this.k, r.position.y - 4.5 * this.k, r.position.z + Math.sin(a) * 3 * this.k, v.x * .7, -1, v.z * .7, .16 + Math.random() * .12, 1, w.foamC(), .8, 12); }     // 身上一直滴水
    }
    // 噴墨：先鼓成一顆球憋氣，再對著鏡頭吐一大口。inkT 從 1 倒數到 0，全長 .85 秒，前三成在憋
    ink(dt, fx, fz) {
      const w = this.w, r = this.root, R = Math.random, v = w.vel, k = 1 - (this.inkT = Math.max(0, this.inkT - dt / .85)); if (k < .26 || k > .74) return;
      const p = r.position, X = p.x - v.dx * 3 * this.k, Y = p.y - 1.5 * r.scale.y, Z = p.z - v.dz * 3 * this.k, tx = fx - v.dx * 3 - X, ty = w.camH - .4 - Y, tz = fz - v.dz * 3 - Z, T = .42, low = w.opt.low;       // 飛到鏡頭前要 T 秒
      if (!this.inkN) { this.inkN = 1; w.ring(X, Y, Z, '#7a3cff', 9 * this.k, 1, .4); w.burst(X, Y, Z, { n: 14, v: 6, up: 3, size: 1.6, life: .5, spread: 1, a: .8, grav: 2, col: INKY, vx: v.x, vz: v.z }); }
      for (let i = (low ? 70 : 150) * dt; i > R(); i--) { const q = R() * TAU, s = Math.sqrt(R()) * 4.5, big = R() < .4; w.drop(X + (R() - .5) * 1.2, Y + (R() - .5) * 1.0, Z + (R() - .5) * 1.2, tx / T + v.x + Math.cos(q) * s, ty / T + Math.sin(q) * s * .7 + 3.2, tz / T + v.z + Math.sin(q) * s, big ? .7 + R() * 1.1 : .2 + R() * .35, T * (.8 + R() * .35), i & 1 ? INKY : INKB, .96, 15); }
    }
    anim(dt, side) {
      const t = this.t, down = this.state === 3, q = this.downT, b = this.body, h = this.hitT = Math.max(0, this.hitT - dt * 1.7), hurt = h > .25 && !down, mad = this.rage = damp(this.rage, down ? 0 : clamp(1.15 - this.hp, 0, 1), 3, dt), warm = !!this.warm;
      if ((this.blinkT -= dt) < 0) { this.blinkT = 1.8 + Math.random() * 2.6; this.blink = 1; } this.blink = Math.max(0, this.blink - dt * 5.5); this.look = damp(this.look, side, 7, dt);
      if ((this.slamT -= dt) < 0) { this.slamT = 2.3 + Math.random() * 1.6; this.slam = 1; this.slamS = Math.random() < .5 ? -1 : 1; } const fl = this.slam = Math.max(0, this.slam - dt / .95);
      const br = Math.sin(t * (2.2 + mad * 1.6)), sq = 1 + br * .025 - Math.sin(h * 9) * h * .16, ik = this.inkT > 0 ? 1 - this.inkT : 0, puff = ik ? step(0, .24, ik) * step(.42, .28, ik) : 0, blow = ik > .26 && ik < .78, roar = blow || !ik && fl > .30 && fl < .92 || this.inT < 1 && this.inT > .55;
      this.mat.emissiveIntensity = down ? Math.max(0, .5 - q * 2) : Math.pow(h, 4) * .8; this.mat.color.setRGB(1 + mad * .28, 1 - mad * .12, 1 - mad * .16);                       // 血越少臉越紅
      const wd = (1 + puff * .34) / Math.sqrt(sq); this.head.scale.set(wd, sq * (1 + puff * .10 - (blow ? .10 : 0)), wd * (blow ? 1.16 : 1)); this.head.position.y = br * .03 - h * .08; this.head.rotation.set(-h * .30 * Math.cos(h * 8) + .06 + (roar ? .08 : 0), this.look * -.14, Math.sin(t * 1.1) * .05 + (mad > .3 ? Math.sin(t * 31) * .012 * mad : 0));
      if (down) { b.rotation.set(Math.sin(q * 5) * .25, q * 7.5, q * 1.5 * -this.side); b.scale.setScalar(1 - step(1.2, 2.1, q) * .5); } else b.rotation.set(0, 0, Math.sin(t * .9) * .04);
      for (const e of this.eyes) {
        e.iris.visible = e.lid.visible = !hurt && !down; e.ouch.visible = hurt || warm; e.dizzy.visible = down || warm; e.dizzy.rotation.z = -t * 9 * e.s;
        e.iris.rotation.set(.20, this.look * .42 - e.s * .10, 0); const bl = Math.sin(Math.min(1, this.blink) * Math.PI); e.lid.rotation.set(-.42 + bl * 1.25 - (roar ? .12 : 0) + mad * .10, 0, e.s * (.36 + mad * .10) * (1 - bl * .7));
      }
      this.open.visible = hurt || down || roar || warm; this.grim.visible = !(hurt || down || roar) || warm; this.open.scale.set(1 + (roar ? .35 : 0), roar ? 1.55 : 1 + Math.sin(t * 12) * .1, 1); if (blow) this.open.scale.set(.95 + Math.sin(t * 40) * .08, 1.35, 2.2);
      if (down) { const c = this.crown, k = Math.min(q, 1.6); c.position.set(this.crownAt[0] + k * .9 * this.side, this.crownAt[1] + k * 3.4 - k * k * 2.6, this.crownAt[2] + k * .6); c.rotation.x = k * 7; }      // 皇冠飛掉
      else this.crown.rotation.z = -.36 - Math.sin(t * 2.2 + .6) * .04 - h * .35 * Math.sin(h * 14);
      // 舉起來的兩隻手：平常慢慢晃，偶爾抬高再拍下去
      for (const a of this.arms) { const me = a.s === this.slamS ? fl : 0, up = me > 0 ? step(1, .62, me) * step(.42, .56, me) * .5 - Math.sin(clamp((.45 - me) / .45, 0, 1) * Math.PI) * .75 : 0; a.g.rotation.set(-up * .7, a.s * .12, a.s * (Math.sin(t * 1.9 + a.s) * .10 + up + h * .3 - (down ? .5 + Math.sin(t * 14) * .2 : 0))); }
      for (let i = 0; i < this.legA.length; i++) { const [a, k] = this.legA[i], s = Math.sin(t * 2.0 + i * 1.7); this.legs.setMatrixAt(i, _m.compose(_p.set(Math.sin(a) * .52, -.80 + br * .02, Math.cos(a) * .46), _q.setFromEuler(_e.set(0, a - Math.PI / 2, s * .09 + (down ? .55 : 0) + h * .22, 'YXZ')), _s.setScalar(k * (1 + s * .03)))); }
      this.legs.instanceMatrix.needsUpdate = true;
    }
  };

  FX.kitMat = () => uber({ map: atlas(), roughness: .5 }, { rim: .8, cau: .7 });
})();
