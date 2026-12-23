'use strict';
/* 模型：五種殼、障礙物、海底裝飾、魚群與大型海洋生物。
   座標約定：-Z 是前方、+X 是右邊、+Y 是上面，單位公尺。 */
(() => {
  const { T, TAU, clamp, Build, sweep, skin, loft, blade, table, onSurface, stick, lathe, vessel } = G.paint;
  const sph = (r = 1, w = 12, h = 8) => new T.SphereGeometry(r, w, h);
  const dome = (r = 1, w = 14, h = 4, k = .5) => new T.SphereGeometry(r, w, h, 0, TAU, 0, Math.PI * k);   // 只有上半，底下看不到
  const cyl = (a, b, h, s = 10, open = false, hs = 1) => new T.CylinderGeometry(a, b, h, s, hs, open);
  const cone = (r, h, s = 8) => new T.ConeGeometry(r, h, s);
  const box = (x, y, z) => new T.BoxGeometry(x, y, z);
  const disc = (r, s = 12) => new T.CircleGeometry(r, s);
  const ico = (r, d = 1) => new T.IcosahedronGeometry(r, d);
  const tor = (R, r, a = 6, b = 20) => new T.TorusGeometry(R, r, a, b);
  const V = (x, y, z) => new T.Vector3(x, y, z), C = h => new T.Color(h);
  const mix = (a, b, t) => new T.Color().lerpColors(a, b, clamp(t, 0, 1));
  const step = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  // 便宜的立體雜訊（場景的沙丘也用同一個）
  const lump = (x, y, z) => (Math.sin(x * 1.7 + y * 2.3) * Math.cos(z * 1.9 - y * 1.1) + Math.sin(z * 3.1 + x * 2.7) * .5 + Math.sin(y * 4.3 - z * 2.2 + x) * .35) / 1.85;
  // 海蝕層理：慢慢鼓出來，再一刀切回去
  const ledge = p => { const f = p - Math.floor(p); return f < .72 ? step(0, .72, f) : 1 - step(.72, 1, f); };

  // 常用顏色先轉好，不用每個頂點解析字串
  const K = Object.fromEntries(Object.entries({
    cream: '#fff1d2', cobalt: '#1c4fd6', bone: '#fbf0d2', boneD: '#a5834f', wood: '#a8652f', woodD: '#5a2f14', white: '#ffffff', dark: '#241a22',
    rockD: '#241f3d', rockM: '#5b4f7a', rockL: '#c2a5b4', sand: '#efd3a0', rust: '#c4622a', rustD: '#4a2a2a', gold: '#f0b440', goldD: '#8a5518', patina: '#2f9f8c',
    teal: '#0d8f8c', red: '#e0401c', rope: '#e2ae5c', ropeD: '#8f5f28',
  }).map(([k, v]) => [k, C(v)]));
  const SAND = ['#b08d5c', '#f0d6a2'], PAL = [['#a30f3c', '#ff6a86'], ['#b8380a', '#ffb347'], ['#5a1d94', '#dd92ff']];
  const bone = (v, n) => mix(K.boneD, K.bone, .62 + n.y * .3 + lump(v.x * 3, v.y * 3, v.z * 3) * .22);
  const wood = v => mix(K.woodD, K.wood, .5 + .5 * Math.sin(v.y * 5 + v.x * 8 + v.z * 7));
  // 岩石：f 是每公尺幾層，凹處暗、凸處亮，朝上的面積沙
  const rock = (o = 0, f = 1) => (v, n) => { const l = ledge(v.y * f + o), g = .5 + .5 * lump(v.x * .9 + o, v.y * .6, v.z * .9); return mix(mix(mix(K.rockD, K.rockM, .15 + l * .85), K.rockL, g * l * .7), K.sand, step(.6, .95, n.y)); };

  const M = G.models = {}, one0 = f => { const b = new Build(); f(b); return b.done(); };

  /* ───────── 小零件 ───────── */
  // 一段一段往外分岔；細枝用少邊的管子，靠平滑法線維持圓潤
  function growCoral(b, R, p, d, len, r, depth, max, base, tip, squash = 1) {
    const q = p.clone().addScaledVector(d, len), t0 = 1 - depth / max, t1 = 1 - (depth - 1) / max, leaf = depth <= 1, lean = max > 3;   // 分很多層的（扇珊瑚）每枝更省
    const mid = p.clone().lerp(q, .5).add(V((R() - .5) * len * .25, 0, (R() - .5) * len * .25 * squash));
    b.add(sweep(leaf || lean ? [p, q] : [p, mid, q], t => r * (1 - .22 * t), leaf || lean ? 1 : 2, r > .085 ? 6 : lean ? 4 : 5, leaf && r > .06 ? 'end' : 'tip'), { c: v => mix(base, tip, t0 + (t1 - t0) * Math.min(1, v.distanceTo(p) / len)), glow: .25 + t1 * .6 });
    if (leaf) return;
    const k = lean ? 2 : r < .085 ? 3 : 2 + (R() < .4 ? 1 : 0), a0 = lean ? R() * .6 : R() * TAU;
    for (let i = 0; i < k; i++) {                                    // 分枝平均散開，少少幾枝也飽滿
      const a = a0 + i / k * TAU, nd = d.clone().add(V(Math.cos(a) * (.5 + R() * .3), R() * .25, Math.sin(a) * (.5 + R() * .3) * squash)).normalize();
      growCoral(b, R, q, nd, len * (.66 + R() * .22), r * .78, depth - 1, max, base, tip, squash);
    }
  }
  // 從曲面上長出一叢珊瑚
  const coralOn = (b, R, s, len, r, [a, t], dep = 2) => growCoral(b, R, s.p.addScaledVector(s.n, -r * .5), s.n.clone().multiplyScalar(.85).add(V(0, .35, 0)).normalize(), len, r, dep, dep, C(a), C(t));
  const starWarp = v => { const q = Math.atan2(v.z, v.x), k = Math.pow(.5 + .5 * Math.cos(q * 5), 1.6) * .72 + .28; v.x *= k; v.z *= k; v.y *= .26 * (1.25 - Math.hypot(v.x, v.z)); };
  const star = (b, p, r, s, c = '#ff7a2e') => { const a = C(c), l = C('#ffe3a8'), at = p.isMatrix4 ? { m: p } : { p, r, s }; return b.add(sph(1, 20, 5), { ...at, c: v => mix(a, l, v.y * 2.2 - .1), glow: .15, warp: starWarp }); };
  const barnacle = (b, p, n, r) => { b.add(cyl(r * .5, r, r, 6, true), { m: stick(p.clone().addScaledVector(n, r * .4), n), c: ['#7d7078', '#d6c8b8'] }); b.add(disc(r * .5, 6), { m: stick(p.clone().addScaledVector(n, r * .82), n).multiply(new T.Matrix4().makeRotationX(-Math.PI / 2)), c: '#85767c' }); };
  const barnacles = (b, R, n, at) => { for (let i = 0; i < n; i++) { const [p, r] = at(R); b.add(cyl(r * .45, r, r * 1.1, 6, true), { p, r: [(R() - .5) * .9, 0, (R() - .5) * .9], c: ['#9aa39a', '#e8e4d4'] }); } };
  // 腦珊瑚：只做露出來的部分
  const brain = (b, p, r, c1, c2, w = 16, h = 8) => { const a = C(c1), c = C(c2); b.add(dome(1, w, h, .64), { p, s: [r, r * .78, r], c: v => mix(a, c, .5 + .8 * Math.sin(v.x * 9 + Math.sin(v.z * 6) * 2) * Math.cos(v.z * 7 + v.y * 4)), glow: .15 }); };
  // 葉片：根部細、中段寬、尖端收攏，微微扭轉
  const ribbon = (h, w, tw, n = 8) => {
    const g = new T.PlaneGeometry(w, h, 1, n), P = g.attributes.position;
    for (let i = 0; i < P.count; i++) { const y = P.getY(i) + h / 2, t = y / h, x = P.getX(i) * (.22 + .9 * Math.pow(Math.sin(Math.PI * Math.min(1, t * .82 + .06)), .8)) * (1 - t ** 6 * .8), a = t * tw * .45; P.setXYZ(i, Math.cos(a) * x + Math.sin(t * 4.5 + tw) * t * .16, y, Math.sin(a) * x + Math.cos(t * 4 + tw) * t * .14); }
    g.computeVertexNormals(); return g;
  };
  // 三角旗／布條：上緣固定、下緣飄
  const cloth = (b, x, y, z, w, h, c, point) => { const g = new T.PlaneGeometry(w, h, 1, 2), P = g.attributes.position; if (point) for (let i = 0; i < P.count; i++) P.setX(i, P.getX(i) * (.5 + P.getY(i) / h)); g.translate(0, -h / 2, 0); b.add(g, { p: [x, y, z], c, two: true, sway: v => -v.y * .1 }); };

  /* ───────── 五種殼：半徑約 0.6，開口或特徵都要從背後看得出來 ───────── */
  M.shells = mats => {
    const out = {}, group = (...ms) => { const g = new T.Group(); for (const [geo, mat] of ms) { const m = new T.Mesh(geo, mat); m.castShadow = true; g.add(m); } return g; };
    { // 茶壺：壺嘴在左、把手在右
      const o = [0, -.46, 0];
      const body = new Build().add(vessel([[.02, 0], [.3, 0], [.37, .035], [.55, .16], [.66, .4], [.6, .64], [.44, .8], [.36, .845]], 32, 22), { p: o, r: [0, Math.PI / 6, 0], c: '#ffffff', gloss: .9 }).done();   // 轉到一朵花正對後方
      const rest = new Build()
        .add(vessel([[.4, .81], [.4, .87], [.28, .96], [.12, 1.005], [.02, 1.01]], 28, 10), { p: o, c: v => v.y < .885 ? K.cream : K.cobalt, face: true, gloss: .9 })
        .add(sph(.11, 12, 8), { p: [0, .63, 0], c: '#ff4a1c', gloss: .9 })
        .add(sweep([[-.5, .28, 0], [-.76, .34, 0], [-.9, .62, 0], [-1.08, .84, 0]], t => .175 - .1 * t, 12, 10), { p: o, c: v => v.y > .74 ? K.cream : K.cobalt, face: true, gloss: .9 })
        .add(sweep([[.5, .68, 0], [.8, .8, 0], [1.02, .58, 0], [.9, .28, 0], [.54, .2, 0]], t => .068 + .022 * Math.sin(t * Math.PI), 16, 8), { p: o, c: '#fff1d2', gloss: .9 }).done();
      out.teapot = group([body, mats.teapot], [rest, mats.glaze]);
    }
    { // 海螺：螺塔、肩上角突、外翻的粉紅開口
      const rings = [[1.5, .8, 1], [.9, .84, 1], [.4, .88, 1], [.05, .93, 1], [-.04, 1.02, .5]], A = C('#ffe2b4'), B = C('#ff7a30'), D = C('#d3203f'), IN = C('#ff2f6e'), LIP = C('#ffa79a');   // [轉角, 粗細, 內壁]
      for (let a = 0; a < 3.6 * TAU; a += TAU / (30 - 18 * Math.min(1, a / TAU / 2.4))) rings.push([a, 1, 0]);
      const tilt = new T.Matrix4().makeRotationX(-.42).scale(V(1.14, 1.14, 1.14)), at = v => rings[Math.min(rings.length - 1, Math.round(v * (rings.length - 1)))];
      const g = skin((u, v) => {
        const [a, s, inn] = at(v), q = u * TAU, k = Math.pow(.5, a / TAU), up = Math.sin(q), co = Math.cos(q), wall = inn === 1 && up > 0 ? .5 : 1, lip = 1 + .34 * Math.exp(-Math.max(0, a) * 4), r = .43 * k * s * lip;
        const kn = 1 + .24 * Math.pow(Math.max(0, Math.cos(q - .8)), 3) * Math.pow(.5 + .5 * Math.cos(a * 8), 2), x = .27 * k + co * r * kn * (inn === 1 && co < 0 ? .6 : 1);
        return V(Math.cos(a) * x - .1, Math.sin(a) * x + .04, .7 - .96 * k + up * r * kn * wall).applyMatrix4(tilt);
      }, 16, rings.length - 1);
      out.conch = group([new Build().add(g, { c: (v, n, uv) => { const [a, , inn] = at(uv[1]); if (inn) return inn === 1 ? IN : LIP; const q = uv[0] * TAU; return mix(mix(A, B, .12 + a / 16 + .75 * step(.2, 1, Math.cos(q - 2.3))), D, step(.75, .97, Math.cos(q * 2 - 1.2)) * .9); }, gloss: .75 }).done(), mats.glazeDS]);
    }
    { // 玻璃浮球：菱形繩網，看得到裡面
      const r = .6, rope = (v, n) => mix(K.ropeD, K.rope, n.y * .5 + .6), b = new Build(), glass = new Build().add(sph(r, 28, 18), { c: '#17c2a0', gloss: 1 }).done();
      for (let i = 0; i < 7; i++) for (const s of [-1, 1]) {
        const pts = []; for (let k = 0; k <= 8; k++) { const t = k / 8, th = .16 + t * (Math.PI - .32), a = i / 7 * TAU + s * t * 1.7, q = r + .015; pts.push([Math.sin(th) * Math.cos(a) * q, Math.cos(th) * q, Math.sin(th) * Math.sin(a) * q]); }
        b.add(sweep(pts, .026, 12, 4, false), { c: rope });
      }
      b.add(sph(.12, 10, 6), { p: [0, .62, 0], c: rope }).add(tor(.1, .032, 5, 12), { p: [0, .78, 0], c: rope }).add(sph(.1, 10, 6), { p: [0, -.62, 0], c: rope });
      out.float = group([b.done(), mats.matte], [glass, mats.glass]); out.float.children[1].castShadow = false; out.float.children[1].renderOrder = 3;
    }
    { // 銅鈴：一筆畫的輪廓，從內壁繞到外壁，稜線擦得發亮、凹處長銅綠
      const b = new Build(), rim = y => (y > -.21 && y < -.165) || (y > .11 && y < .155) || (y > .265 && y < .31);
      b.add(lathe([[0, .3], [.3, .28], [.41, .1], [.46, -.2], [.54, -.46], [.6, -.53], [.66, -.53], [.685, -.5], [.665, -.44], [.585, -.3], [.545, -.215], [.572, -.205], [.572, -.17], [.53, -.155], [.5, -.02], [.475, .1], [.5, .115], [.5, .15], [.465, .165], [.445, .255], [.468, .27], [.468, .305], [.43, .32], [.38, .39], [.28, .445], [.14, .475], [0, .48]], 28),
        { c: v => rim(v.y) ? K.gold : mix(mix(K.goldD, K.gold, .55 + lump(v.x * 3, v.y * 3, v.z * 3) * .4 + v.y * .3), K.patina, step(.25, .8, lump(v.x * 2 + 4, v.y * 5, v.z * 2)) * .55), gloss: .35 });
      for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; b.add(sph(.05, 7, 5), { p: [Math.cos(a) * .505, -.06, Math.sin(a) * .505], c: '#ffd45e', gloss: .4 }); }
      b.add(tor(.13, .05, 6, 16), { p: [0, .57, 0], c: '#d99a34', gloss: .3 }).add(sph(.13, 10, 7), { p: [0, -.5, 0], c: '#8a5518', gloss: .3 });
      out.bell = group([b.done(), mats.bronze]);
    }
    { // 汽水罐：開口朝後當噴射引擎；標籤轉到「汽水」從背後看是正的
      const lab = cyl(.46, .46, .96, 32, true), b = new Build(); lab.rotateY(-Math.PI / 2);
      for (const s of [1, -1]) b.add(cyl(.39, .46, .1, 32, true), { p: [0, 0, s * .53], r: [s * Math.PI / 2, 0, 0], c: '#dfe8ee', gloss: .6 }).add(tor(.39, .026, 5, 28), { p: [0, 0, s * .58], c: '#ffffff', gloss: .6 }).add(disc(.38, 28), { p: [0, 0, s * .55], r: [0, s > 0 ? 0 : Math.PI, 0], c: '#b4c2cc', gloss: .5 });
      b.add(sph(1, 14, 6), { p: [0, .17, .555], s: [.15, .115, .02], c: '#14202a' }).add(tor(.08, .024, 5, 14), { p: [0, -.08, .58], s: [1, 1.3, 1], c: '#ffffff', gloss: .6 });
      out.can = group([new Build().add(lab, { r: [-Math.PI / 2, 0, 0], c: '#ffffff', gloss: .5 }).done(), mats.can], [b.done(), mats.metal]);
    }
    return out;
  };
  M.shardColors = {
    teapot: ['#1c4fd6', '#fff1d2', '#0c2f96', '#ff4a1c'], conch: ['#ffe6c0', '#ff8a4a', '#d92f4c', '#ff3d74'], float: ['#17c2a0', '#c9fff0', '#e2ae5c'], bell: ['#f0b440', '#8a5518', '#2f9f8c'], can: ['#ffc21a', '#ee3f1d', '#dfe8ee', '#0b8c94'],
    coral: ['#ff6a86', '#ffb347', '#dd92ff'], urchin: ['#2c1345', '#a45cf0'], roller: ['#5c0f3a', '#ff5fb0'], crate: ['#a8652f', '#d08a48', '#5a2f14'], column: ['#fff3d8', '#1d5fb8'], jelly: ['#ff4f9e', '#ffc4e2'], beam: ['#a8652f', '#e0401c', '#f3e4c2'], ribs: ['#fbf0d2', '#a5834f', '#e0401c'],
    vase: ['#fdf6e6', '#1546b4'], anchor: ['#c4622a', '#4a2a2a'], rock: ['#5b4f7a', '#c2a5b4', '#241f3d'], bones: ['#fbf0d2', '#a5834f'], hull: ['#a8652f', '#d08a48', '#0d8f8c'], jetlow: ['#e6fffb'], jethigh: ['#e6fffb'], flyfish: ['#5fb4ff', '#e6fffb'],
  };

  /* 殼的圖示：借遊戲的 renderer 畫成去背 PNG，畫完把狀態全部還原 */
  M.icons = (r, shells, env) => {
    const N = 512, U = G.U, uni = ['uCau', 'uGlow', 'uLit', 'uSun', 'uTop'].filter(k => U[k]), was = uni.map(k => { const v = U[k].value; return v && v.clone ? v.clone() : v; });
    const keep = { size: r.getSize(new T.Vector2()), ratio: r.getPixelRatio(), color: r.getClearColor(new T.Color()), alpha: r.getClearAlpha(), target: r.getRenderTarget(), auto: r.autoClear, tone: r.toneMapping, expo: r.toneMappingExposure };
    const sc = new T.Scene(), key = new T.DirectionalLight('#fff3dc', 3.2), cam = new T.PerspectiveCamera(24, 1, .1, 20), s = key.shadow;
    sc.environment = env; sc.fog = new T.FogExp2(0xffffff, 0);                        // 燈光種類跟遊戲場景一樣，編好的著色器可以共用
    key.position.set(-2.4, 4.2, 3.4); key.castShadow = r.shadowMap.enabled; s.mapSize.set(512, 512); s.normalBias = .03; Object.assign(s.camera, { left: -1.4, right: 1.4, top: 1.4, bottom: -1.4, near: 1, far: 12 });
    sc.add(key, key.target, new T.HemisphereLight('#e8fbff', '#86b7b0', 1.1)); cam.position.z = 5.2;
    const rt = new T.WebGLRenderTarget(N, N, { type: T.HalfFloatType, samples: G.game && G.game.phone ? 2 : 4 }), flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), qs = new T.Scene();
    const qm = new T.ShaderMaterial({ uniforms: { t: { value: rt.texture } }, blending: T.NoBlending, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: `uniform sampler2D t; varying vec2 v; void main(){ vec4 c=texture2D(t,v); gl_FragColor=vec4(c.rgb/max(c.a,.001),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      gl_FragColor=vec4(gl_FragColor.rgb*c.a,c.a); }` }), quad = new T.Mesh(new T.PlaneGeometry(2, 2), qm); qs.add(quad);
    const look = { teapot: [.2, .2, .08], conch: [.35, -.6, .1], float: [.2, .3, .12], bell: [.12, .3, -.12], can: [.95, .3, .3] }, bx = new T.Box3(), out = {}, cv = document.createElement('canvas'), g = cv.getContext('2d'); cv.width = cv.height = 256; g.imageSmoothingQuality = 'high';
    const set = { uCau: 0, uGlow: .2, uLit: 1, uSun: '#fff0cf', uTop: '#bff5ea' }; for (const k of uni) U[k].value.set ? U[k].value.set(set[k]) : U[k].value = set[k];
    r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.05; r.autoClear = true; r.setPixelRatio(1); r.setSize(N, N, false); r.setClearColor(0, 0);
    for (const k in shells) {
      const o = shells[k].clone(); o.rotation.set(...(look[k] || look.teapot)); bx.setFromObject(o, true); const c = bx.getCenter(V()), z = bx.getSize(V()), q = 1.8 / Math.max(z.x, z.y); o.scale.setScalar(q); o.position.copy(c).multiplyScalar(-q); sc.add(o);   // 置中、填滿
      r.setRenderTarget(rt); r.render(sc, cam); r.setRenderTarget(null); r.render(qs, flat); g.clearRect(0, 0, 256, 256); g.drawImage(r.domElement, 0, 0, 256, 256); out[k] = cv.toDataURL('image/png'); sc.remove(o);
    }
    s.dispose(); rt.dispose(); qm.dispose(); quad.geometry.dispose();
    r.setPixelRatio(keep.ratio); r.setSize(keep.size.x, keep.size.y, false); r.setClearColor(keep.color, keep.alpha); r.autoClear = keep.auto; r.toneMapping = keep.tone; r.toneMappingExposure = keep.expo; r.setRenderTarget(keep.target);
    uni.forEach((k, i) => { U[k].value && U[k].value.copy ? U[k].value.copy(was[i]) : U[k].value = was[i]; }); return out;
  };

  /* ───────── 障礙物：外觀對齊 track.js 的碰撞盒，一條車道寬 2.4 ───────── */
  M.obstacles = () => {
    const g = {}, R = G.rng(1234), URCH = ['#1d0c30', '#4a1f78', '#d08cff'], one = f => { const b = new Build(); f(b); return b.done(); };
    // 尖刺：五角錐，尖端發亮
    const spike = (r, h, n = 5) => { const p = [], G_ = new T.BufferGeometry(); for (let i = 0; i < n; i++) { const a = i / n * TAU, c = (i + 1) / n * TAU; p.push(Math.sin(a) * r, 0, Math.cos(a) * r, Math.sin(c) * r, 0, Math.cos(c) * r, 0, h, 0); } G_.setAttribute('position', new T.Float32BufferAttribute(p, 3)); G_.computeVertexNormals(); return G_; };
    const urchin = (b, p, r, n, len, col) => {
      b.add(sph(r, 14, 9), { p, c: [col[0], col[1]], gloss: .3 }); const s = spike(r * .15, len * 1.1);
      for (let i = 0; i < n; i++) { const y = 1 - (i + .5) / n * 2, a = i * 2.39996, q = Math.sqrt(1 - y * y), d = V(Math.cos(a) * q, y, Math.sin(a) * q); b.add(s, { m: stick(V(...p).addScaledVector(d, r * .9), d), c: [col[1], col[2]], glow: v => v.y > 0 ? .9 : .1 }); }
    };

    /* 要跳過去的（高約 0.95） */
    g.coral = PAL.map(([a, t], k) => one(b => { // 珊瑚矮籬，長滿整條車道
      b.add(dome(1, 16, 3), { s: [1.03, .17, .56], c: SAND });
      for (let i = 0; i < 9; i++) { const x = -.86 + i * .215; growCoral(b, R, V(x, .04, (i & 1 ? .14 : -.14) + (R() - .5) * .1), V(x * .2 + (R() - .5) * .2, 1, (R() - .5) * .3).normalize(), .4 + R() * .08, .11, 2, 2, C(a), C(t)); }
      brain(b, [k === 1 ? -.62 : .6, .14, .34], .28, ...[['#c77a00', '#ffe05c'], ['#0b6f70', '#5fe0c4'], ['#a30f3c', '#ff9ab0']][k]);
    }));
    g.urchin = [1, -1].map(s => one(b => { urchin(b, [s * .38, .36, 0], .34, 80, .28, URCH); urchin(b, [s * -.52, .28, .06], .26, 56, .24, URCH); urchin(b, [s * -.06, .16, .44], .15, 34, .17, URCH); }));
    g.roller = [one(b => urchin(b, [0, 0, 0], .36, 92, .24, ['#3d0726', '#8a1552', '#ff8cc6']))];
    g.crate = [0, 1].map(k => one(b => {
      const crate = (p, r, s) => {
        const m0 = new T.Matrix4().compose(V(...p), new T.Quaternion().setFromEuler(new T.Euler(0, r, 0)), V(s, s, s)), put = (geo, x, y, z, c, ry = 0) => b.add(geo, { m: m0.clone().multiply(new T.Matrix4().makeRotationY(ry)).multiply(new T.Matrix4().makeTranslation(x, y, z)), c });
        put(box(.8, .84, .8), 0, .45, 0, '#3a1d0c');
        for (let f = 0; f < 4; f++) { const ry = f * Math.PI / 2; for (let i = 0; i < 4; i++) put(box(.84, .19, .05), 0, .12 + i * .215, .41, i & 1 ? ['#8a4d20', '#a8652f'] : ['#a8652f', '#cf8a48'], ry); for (const x of [-.41, .41]) put(box(.1, .92, .09), x, .46, .42, ['#5a2f14', '#94582a'], ry); }
        for (let i = 0; i < 4; i++) put(box(.86, .05, .2), 0, .88, -.32 + i * .215, i & 1 ? '#b8753a' : '#d49452');
        for (const z of [-.3, .3]) put(box(.94, .05, .1), 0, .915, z, '#5a2f14');
      };
      crate([-.47, 0, 0], .1 + k * .16, .98); crate([.5, 0, .04], -.18 + k * .26, .88); star(b, [.5, .86, .02], [0, .4, 0], .24, '#ff4f6a');
    }));
    g.column = [1, 2, 3].map(n => one(b => { // 倒在路上的瓷柱，佔 1～3 條車道
      const L = n * 2.4 - .3, h = L / 2, ys = [-h]; for (let i = 0; i < n; i++) for (const c of [.05, .1, .17, .2, .5, .8, .83, .9, .95]) ys.push(-h + (i + c) * L / n); ys.push(h);
      const blue = C('#1d5fb8'), stain = C('#c9b48a'), band = q => (q > .05 && q < .1) || (q > .17 && q < .2) || (q > .8 && q < .83) || (q > .9 && q < .95);
      b.add(lathe(ys.map(y => [.41, y]), 32), { p: [0, .43, 0], r: [0, 0, Math.PI / 2], face: true, gloss: .6, warp: v => { const k = 1 + .035 * Math.cos(Math.atan2(v.z, v.x) * 16); v.x *= k; v.z *= k; }, c: v => band(((v.y + h) / L * n) % 1) ? blue : mix(K.cream, stain, step(.3, .9, lump(v.x * 3, v.y * 1.3, v.z * 3)) * .7) });
      b.add(cyl(.5, .5, .1, 28), { p: [-h + .03, .47, 0], r: [0, 0, Math.PI / 2], c: '#1d5fb8', gloss: .6 }).add(box(.14, .92, .92), { p: [-h - .07, .46, 0], c: ['#d9c69c', '#fff1d2'], gloss: .5 });
      b.add(sph(.4, 12, 6), { p: [h, .43, 0], s: [.42, 1, 1], flat: true, warp: v => v.multiplyScalar(1 + lump(v.x * 6, v.y * 6, v.z * 6) * .22), c: ['#8f3f22', '#d9744a'] });
      for (const s of [-1, 1]) b.add(dome(1, 12, 3), { p: [s * (h - .5), 0, .1], s: [.72, .17, .62], c: SAND });
      growCoral(b, R, V(h * .55, .8, .05), V(.1, 1, .1).normalize(), .09, .035, 2, 2, C(PAL[1][0]), C(PAL[1][1])); star(b, [-h * .3, .82, .14], [.35, .3, 0], .22, '#ff4f6a');
      for (let i = 0; i < 4 * n; i++) { const a = .2 + R() * 1.2; barnacle(b, V((R() - .5) * L * .85, .43 + Math.sin(a) * .42, Math.cos(a) * .42), V(0, Math.sin(a), Math.cos(a)), .04 + R() * .04); }
    }));

    /* 過不去、只能閃開的（高 2.5～3.4，塞滿整條車道） */
    g.vase = [new Build().add(vessel([[.02, 0], [.5, 0], [.56, .06], [.72, .5], [.93, 1.25], [.96, 1.75], [.82, 2.3], [.5, 2.62], [.42, 2.78], [.52, 2.98], [.56, 3.04], [.48, 3.02], [.36, 2.8]], 32, 36), { c: '#ffffff', gloss: .95 }).add(disc(.4, 20), { p: [0, 2.82, 0], r: [-Math.PI / 2, 0, 0], c: '#0a1630' }).done()];
    g.vaseBase = [one(s => { s.add(dome(1, 16, 3), { s: [1.0, .24, .92], c: SAND }); star(s, [.3, .62, .72], [1.25, .4, .2], .27); for (let i = 0; i < 4; i++) growCoral(s, R, V(-.8 + i * .16, .1, .42 + R() * .3), V(-.3, 1, .3).normalize(), .2, .06, 2, 2, C(PAL[0][0]), C(PAL[0][1])); })];
    g.anchor = [one(b => { // 插在沙裡的鐵錨
      const rust = v => mix(K.rustD, K.rust, .55 + lump(v.x * 5, v.y * 3.3, v.z * 5) * .8), arm = []; for (let i = 0; i <= 8; i++) { const a = Math.PI * (1.12 + i / 8 * .76); arm.push([Math.cos(a) * .94, 1.32 + Math.sin(a) * 1.02, 0]); }
      b.add(sweep([[0, .3, 0], [0, 1.5, 0], [0, 2.75, 0]], t => .18 - .05 * t, 8, 10), { c: rust }).add(sweep(arm, t => .11 + .1 * Math.sin(t * Math.PI), 18, 9), { c: rust }).add(sweep([[-.84, 2.45, 0], [0, 2.5, 0], [.84, 2.45, 0]], .095, 6, 8), { c: rust }).add(tor(.25, .065, 7, 20), { p: [0, 3.03, 0], c: rust });
      for (const s of [-1, 1]) b.add(sph(.15, 10, 7), { p: [s * .86, 2.45, 0], c: rust }).add(cone(.32, .66, 4), { p: [s * .92, 1.12, 0], r: [0, 0, s * -.42], s: [1, 1, .42], c: rust, flat: true });
      const chain = new T.CatmullRomCurve3([[0, 2.86, .1], [.2, 2.2, .3], [.42, 1.3, .36], [.6, .5, .42], [.86, .3, .62]].map(p => V(...p))), link = tor(.105, .036, 5, 9).applyMatrix4(new T.Matrix4().makeScale(1, 1.5, 1));      // 一環扣一環
      for (let i = 0; i < 12; i++) b.add(link, { m: stick(chain.getPointAt(i / 11), chain.getTangentAt(i / 11), 1, i & 1 ? Math.PI / 2 : 0), c: '#66524e' });
      b.add(dome(1, 16, 4), { s: [.98, .36, .62], c: SAND });
      for (let i = 0; i < 12; i++) { const a = -.6 + R() * 1.2 + Math.PI / 2, y = .6 + R() * 1.7; barnacle(b, V(Math.cos(a) * .16, y, Math.sin(a) * .16), V(Math.cos(a), 0, Math.sin(a)), .05 + R() * .05); }
      growCoral(b, R, V(-.42, .26, .25), V(-.2, 1, .2).normalize(), .3, .085, 3, 3, C(PAL[1][0]), C(PAL[1][1]));
    })];
    { // 蕈狀岩：腳下被浪掏空、頭重腳輕，頂端長著珊瑚
      const prof = table([[0, .98], [.07, .86], [.15, .74], [.26, .71], [.38, .82], [.52, .94], [.68, .97], [.81, .9], [.91, .72], [.97, .42], [1, .02]]);
      g.rock = [0, 1, 2].map(k => one(b => {
        const o = k * 3.7, fn = (u, v) => { const a = u * TAU, y = v * 2.66 + Math.sin(a * 2 + o) * .08 * v, cx = Math.cos(a), cz = Math.sin(a), q = prof(v)[0] * (.95 + .2 * lump(cx * 1.5 + o, y * 1.1, cz * 1.5) + .1 * lump(cx * 4 + o, y * 2.6, cz * 4) + .07 * (ledge(y * 2.1 + o + cx * .3) - .5)); return V(clamp(cx * q + Math.sin(v * 4 + o) * .09 * v, -.99, .99), y - .06, clamp(cz * q + Math.cos(v * 3 + o) * .08 * v, -.95, .95)); };
        b.add(skin(fn, 28, 26), { c: rock(o, 2.1) }).add(dome(1, 16, 3), { s: [1.05, .16, 1.0], c: SAND });
        const on = (u, v) => onSurface(fn, u, v, V(0, v * 2.6, 0));
        for (const [u, v, l] of [[.1, .9, .3], [.3, .93, .36], [.6, .9, .3], [.85, .92, .32]]) coralOn(b, R, on(u, v), l, l * .3, PAL[k]);
        for (const s of [-1, 1]) growCoral(b, R, V(s * (.62 + k * .06), .08, .72), V(s * .5, 1, .5).normalize(), .2, .06, 2, 2, C(PAL[(k + 1) % 3][0]), C(PAL[(k + 1) % 3][1]));
        const s = on(.2 + k * .03, .66); star(b, stick(s.p.addScaledVector(s.n, .03), s.n, .3, k), 0, 0, ['#ff7a2e', '#ffb02e', '#ff4f6a'][k]);
        for (let i = 0; i < 9; i++) { const q = on(.08 + R() * .34, .2 + R() * .35); barnacle(b, q.p, q.n, .05 + R() * .05); }
      }));
    }
    g.bones = [one(b => { // 大魚頭骨：張著嘴、下巴埋在沙裡，正對跑過來的人
      const head = v => { if (v.y < 0) v.x *= 1 + v.y * .2; if (v.z > 0) v.z += .3 * Math.exp(-Math.pow((v.y + .42) / .34, 2)) * (1 - v.x * v.x); v.set(v.x * .95, v.y * .88 + 1.42, v.z * .8 - .12); };
      b.add(sph(1, 26, 18), { warp: head, c: bone }).add(sph(1, 14, 9), { p: [0, .46, .06], s: [.74, .36, .7], c: '#2c1222' });
      const jaw = (w, y, z, k) => [[-w, y + k, -.45], [-w * .92, y + k * .5, .2], [-w * .52, y, z - .12], [0, y - .02, z], [w * .52, y, z - .12], [w * .92, y + k * .5, .2], [w, y + k, -.45]].map(p => V(...p)), top = new T.CatmullRomCurve3(jaw(.8, .8, .92, .1)), low = new T.CatmullRomCurve3(jaw(.9, .14, .9, .12)), tooth = spike(1, 1, 6);
      b.add(sweep(jaw(.8, .8, .92, .1), .1, 16, 8), { c: bone }).add(sweep(jaw(.9, .14, .9, .12), .13, 16, 8), { c: bone });
      for (let i = 0; i < 9; i++) { const p = top.getPointAt(.14 + i * .09); b.add(tooth, { p: [p.x, p.y - .06, p.z], r: [Math.PI, 0, 0], s: [.075, .27 + (i & 1) * .09, .075], c: ['#fffaf0', '#fff3d2'] }); }
      for (let i = 0; i < 8; i++) { const p = low.getPointAt(.18 + i * .0915); b.add(tooth, { p: [p.x, p.y + .08, p.z], s: [.07, .2 + (i & 1) * .07, .07], c: ['#fff3d2', '#fffaf0'] }); }
      for (const s of [-1, 1]) { // 眼窩裡亮著一點光
        const n = V(s * .5, .16, .82).normalize(), p = V(s * .43, 1.5, .52), at = (d, x, y, z) => stick(p.clone().addScaledVector(n, d), n).scale(V(x, y, z));
        b.add(sph(1, 16, 7), { m: at(.05, .29, .07, .31), c: '#2c1222' }).add(tor(1, .2, 6, 20), { m: at(.06, .31, .31, .33).multiply(new T.Matrix4().makeRotationX(Math.PI / 2)), c: bone }).add(sph(.07, 8, 6), { m: at(.12, 1, 1, 1), c: '#8dfff0', glow: 2.2 });
        b.add(sph(1, 7, 5), { p: [s * .12, 1.06, .86], r: [0, 0, s * .4], s: [.045, .09, .05], c: '#2c1222' });
        b.add(blade([[s * .8, 1.5, -.2], [s * .95, 1.05, -.12], [s * .9, .62, -.1]], t => .3 + .1 * Math.sin(t * 3), t => .06, [0, 0, 1], [1, 0, 0], 5, 8), { c: bone });     // 鰓蓋
      }
      for (let i = 0; i < 4; i++) b.add(sweep([[0, 2.2 - i * i * .05, .3 - i * .28], [0, 2.52 - i * i * .05, .2 - i * .32], [0, 2.7 - i * i * .06, -.02 - i * .34]], t => .085 * (1 - t * .5), 3, 6, 'end'), { c: bone });      // 背上的刺
      b.add(dome(1, 16, 3), { s: [1.03, .3, .98], c: SAND }); growCoral(b, R, V(-.62, 2.0, -.1), V(-.5, 1, .1).normalize(), .2, .07, 2, 2, C(PAL[2][0]), C(PAL[2][1])); star(b, stick(V(.5, 2.04, .28), V(.5, .72, .48).normalize(), .22, .4), 0, 0, '#ff4f6a');
    })];

    /* 翻過來的舢舨：底朝天，跳上去可以踩著跑 */
    g.hull = [one(b => {
      const L = 4.55, nv = 20, tone = ['#a8652f', '#c4803f', '#935224', '#b87238'].map(C);
      const fn = (u, v) => { const a = clamp(u, 0, 1) * Math.PI, q = v * 2 - 1, e = Math.pow(Math.abs(q), 3.2), w = .98 * Math.sqrt(Math.max(.03, 1 - e * .92)), h = 1.72 * (1 - .4 * Math.pow(Math.abs(q), 7)); return V(-Math.sign(Math.cos(a)) * Math.pow(Math.abs(Math.cos(a)), .62) * w, Math.pow(Math.sin(a), .72) * h, q * L); };
      b.add(skin(fn, nv, 34), { face: true, c: (v, n, q) => { const p = Math.min(nv - 1, q[0] * nv | 0), e = Math.min(p, nv - 1 - p); return e < 2 ? K.teal : e === 2 ? K.cream : e === 3 ? K.red : tone[(p * 7 + (q[1] * 5 | 0) * 3) % 4]; } });
      b.add(box(.13, .16, L * 1.78), { p: [0, 1.73, 0], c: ['#5a2f14', '#d08a48'] });
      for (const e of [-1, 1]) b.add(skin((u, v) => { const p = fn(u, e < 0 ? 0 : 1); return V(p.x * v, .1 + (p.y - .1) * v, p.z + e * .02 * (1 - v)); }, nv, 1), { two: true, c: ['#5a2f14', '#935224'] });
      for (const s of [0, 1]) { // 船頭的眼睛
        const q = onSurface(fn, s ? .73 : .27, .885, V(0, .6, 3.5)), at = (d, k) => stick(q.p.clone().addScaledVector(q.n, d), q.n, k);
        b.add(sph(1, 16, 6), { m: at(0, [.3, .05, .3]), c: '#fffaf0' }).add(sph(1, 12, 6), { m: at(.03, [.16, .05, .16]), c: '#1b1226' }).add(sph(1, 8, 5), { m: at(.07, [.05, .03, .05]), c: '#ffffff' }).add(tor(.3, .035, 5, 20), { m: at(.02, 1).multiply(new T.Matrix4().makeRotationX(Math.PI / 2)), c: '#e0401c' });
      }
      star(b, [.38, 1.62, 1.2], [.1, .4, -.35], .32); star(b, [-.42, 1.58, -1.4], [0, .9, .4], .26, '#ff4f6a');
      for (let i = 0; i < 14; i++) { const q = onSurface(fn, R() < .5 ? .1 + R() * .12 : .78 + R() * .12, .15 + R() * .6, V(0, .6, 0)); barnacle(b, q.p, q.n, .05 + R() * .05); }
    })];

    /* 要縮殼滾過去的（下緣約 1.12，橫跨三條車道） */
    g.beam = [one(b => { // 低矮的木門架，掛往下箭頭的板子
      b.add(sweep([[-4.5, 2.85, 0], [0, 2.95, 0], [4.5, 2.82, 0]], t => .24 + .03 * Math.sin(t * 20), 18, 9), { c: wood });
      for (const s of [-1, 1]) {
        b.add(sweep([[s * 4.0, -.2, 0], [s * 4.05, 1.5, .04], [s * 3.95, 3.3, 0]], .21, 6, 9), { c: wood }).add(sph(1, 14, 9), { p: [s * 4.2, .16, .05], s: [.85, .7, .85], warp: v => v.multiplyScalar(1 + lump(v.x * 2, v.y * 2, v.z * 2) * .25), c: rock(2, 2) });
        b.add(tor(.28, .055, 5, 14), { p: [s * 3.95, 2.86, 0], r: [0, Math.PI / 2, 0], c: '#e2ae5c' }).add(tor(.28, .055, 5, 14), { p: [s * 3.85, 2.86, 0], r: [.2, Math.PI / 2, 0], c: '#b9843f' }).add(sweep([[s * 2.5, 2.9, .02], [s * 2.5, 2.3, .03]], .04, 2, 5), { c: '#e2ae5c' });
        for (let i = 0; i < 4; i++) cloth(b, s * (3.45 + i * .12), 2.78, .24 + R() * .06, .14, .5 + R() * .4, ['#9ccc3c', '#1d5a30'], true);
      }
      for (let i = 0; i < 10; i++) barnacle(b, V((R() - .5) * 7, 2.92, .24), V(0, .2, 1).normalize(), .05 + R() * .05);
    })];
    g.board = [new Build().add(box(6.7, 1.28, .14), { p: [0, 1.82, .03], c: '#ffffff' }).done()];
    g.ribs = [one(b => { // 橫在路上的脊椎，掛一排紅白三角旗
      const vert = vessel([[.02, -.32], [.46, -.32], [.52, -.24], [.38, 0], [.52, .24], [.46, .32], [.02, .32]], 12, 12);
      for (let i = 0; i < 10; i++) {
        const x = -3.42 + i * .76, y = 2.24 + Math.sin(i * .8) * .05;
        b.add(vert, { p: [x, y, 0], r: [0, 0, Math.PI / 2], c: bone }).add(sweep([[0, .3, 0], [.05, .68, 0], [.14, .98, 0]], t => .15 * (1 - .55 * t), 3, 6, 'end'), { p: [x, y, 0], s: [1, 1, .7], c: bone });
        if (i < 9) cloth(b, x + .38, 1.72, .3, .62, .58, i & 1 ? ['#ffb81a', '#ffd34a'] : ['#e0301c', '#ff5a3a'], true);
      }
      b.add(sweep([[-3.6, 1.74, .3], [0, 1.71, .3], [3.6, 1.74, .3]], .035, 10, 4), { c: '#8f5f28' });
      for (const s of [-1, 1]) b.add(sweep([[s * 3.5, 2.26, 0], [s * 4.45, 2.22, 0], [s * 4.98, 1.2, 0], [s * 4.6, -.3, 0]], t => .26 - .1 * t, 12, 8), { c: bone });
    })];
    return g;
  };

  M.jelly = () => one0(b => { // 水母：腳下是空的，滾過去
    const A = C('#ff2f8e'), B = C('#ffc0e0'), S = C('#c4146a');
    b.add(vessel([[.02, 1.0], [.45, .93], [.8, .62], [.94, .2], [.88, .02], [.74, .08], [.4, .3], [.02, .36]], 24, 20), { p: [0, 1.78, 0], c: v => mix(mix(A, B, v.y * 1.05), S, step(.55, 1, Math.cos(Math.atan2(v.z, v.x) * 8)) * step(.95, .3, v.y) * .5), glow: .9 });
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, r = i & 1 ? .8 : .58; b.add(sweep([[0, 0, 0], [.05, -.22, .05], [-.05, -.44, 0], [.03, -.62 + (i % 3) * .05, .04]], t => .046 * (1 - .7 * t), 6, 4, false), { p: [Math.cos(a) * r, 1.84, Math.sin(a) * r], r: [0, a, 0], c: ['#ffc0e0', '#ff2f8e'], glow: 1, sway: v => -v.y * .14 }); }
    for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + .4; b.add(sph(.18, 9, 6), { p: [Math.cos(a) * .32, 2.38, Math.sin(a) * .32], s: [1, .6, 1], c: '#ffe98a', glow: 1.4 }); }
  });

  /* ───────── 裝飾：路邊一次會出現上百個，面數要省 ───────── */
  M.decor = () => {
    const d = {}, R = G.rng(99), one = f => { const b = new Build(); f(b); return b.done(); };
    const bush = ([a, t], n, len, r) => one(b => { for (let i = 0; i < n; i++) { const q = i * 2.4 + R() * .6, k = i ? .75 : .15; growCoral(b, R, V(Math.cos(q) * .1 * k, 0, Math.sin(q) * .1 * k), V(Math.cos(q) * k, 1, Math.sin(q) * k).normalize(), len * (.85 + R() * .3), r, 2, 2, C(a), C(t)); } });

    d.kelp = one(b => { for (let i = 0; i < 5; i++) { const h = 1.8 + R() * 2.4, a = i * 1.26; b.add(ribbon(h, .25, 2 + R() * 4), { p: [Math.cos(a) * .34, 0, Math.sin(a) * .32], r: [0, R() * 6, 0], c: ['#0d4430', i % 3 ? '#8fcf3a' : '#c8d840'], sway: v => v.y * .07, glow: .12, two: true }); } });
    d.grass = one(b => { for (let i = 0; i < 8; i++) b.add(ribbon(.55 + R() * .7, .15, R() * 4, 4), { p: [(R() - .5) * .8, 0, (R() - .5) * .6], r: [0, R() * 6, 0], c: ['#136040', '#a6e04c'], sway: v => v.y * .1, glow: .1, two: true }); });
    d.coralA = bush(PAL[0], 6, .44, .07);
    d.coralB = bush(PAL[1], 4, .42, .125);
    d.coralC = one(b => { const a = C(PAL[2][0]), t = C(PAL[2][1]); for (let i = 0; i < 10; i++) { const q = i * 2.4, r = .06 * Math.sqrt(i) + .02, h = .78 - i * .045 + R() * .2; b.add(sweep([[Math.cos(q) * r, 0, Math.sin(q) * r], [Math.cos(q) * r * 2.4, h * .5, Math.sin(q) * r * 2.4], [Math.cos(q) * r * 3.1, h, Math.sin(q) * r * 3.1]], s => .085 + .035 * s, 2, 6, 'end'), { c: v => mix(a, t, v.y / .8), glow: v => v.y > .5 ? .9 : .2 }); } });
    d.fan = one(b => { for (let i = 0; i < 3; i++) growCoral(b, R, V((i - 1) * .1, 0, 0), V((i - 1) * .55, 1, 0).normalize(), .4, .056, 4, 4, C('#7d0f2c'), C('#ff5a3c'), .32); });
    d.tubes = one(b => { const lo = C('#b84a00'), hi = C('#ffd02e'); for (let i = 0; i < 5; i++) { const h = .5 + R() * .9, r = .14 + R() * .06, a = i * 1.26; b.add(lathe([[r * .7, 0], [r, h * .5], [r * 1.18, h * .96], [r * 1.0, h], [r * .7, h * .86], [0, h * .7]], 8), { p: [Math.cos(a) * .27, 0, Math.sin(a) * .27], r: [Math.sin(a) * .2, 0, -Math.cos(a) * .2], c: (v, n, uv) => uv[1] > .75 ? K.woodD : mix(lo, hi, v.y / h), glow: .35 }); } });
    d.brain = one(b => brain(b, [0, .2, 0], .55, '#9c2f34', '#ffbf8a', 18, 8));
    d.stones = one(b => { for (let i = 0; i < 3; i++) { const s = .42 + R() * .28; b.add(sph(1, 8, 6), { p: [(i - 1) * .55, .1, (R() - .5) * .5], s: [s * 1.25, s * .72, s], warp: v => v.multiplyScalar(1 + lump(v.x * 1.6 + i * 3, v.y * 1.6, v.z * 1.6) * .2), c: rock(i * 2, 1.4) }); } });
    d.star = one(b => star(b, [0, .06, 0], [0, 0, 0], .36));
    d.jar = one(b => { const blue = C('#1d5fb8'), clay = C('#f7e2b6'); b.add(lathe([[0, 0], [.14, 0], [.27, .14], [.34, .37], [.345, .47], [.28, .62], [.17, .78], [.16, .86], [.235, .93], [.17, .92], [.12, .8], [0, .62]], 14), { p: [0, .2, 0], r: [1.2, .3, .2], face: true, c: (v, n, uv) => uv[1] > .82 ? K.dark : (v.y > .37 && v.y < .47) || (v.y > .78 && v.y < .86) ? blue : clay, gloss: .4 }); });
    d.lamp = one(b => { for (let i = 0; i < 5; i++) { const a = i * 1.26, h = .5 + R() * .8; b.add(sweep([[0, 0, 0], [Math.cos(a) * .15, h * .5, Math.sin(a) * .15], [Math.cos(a) * .36, h, Math.sin(a) * .36]], .036, 3, 3, false), { c: ['#0b4a60', '#38c4c8'], sway: v => v.y * .04 }); b.add(sph(.13, 7, 5), { p: [Math.cos(a) * .36, h + .06, Math.sin(a) * .36], c: '#8dfff0', glow: 2.6, sway: h * .04 }); } });
    d.barrel = one(b => {
      const m = new T.Matrix4().compose(V(-.12, .4, -.45), new T.Quaternion().setFromEuler(new T.Euler(1.5, .35, 0, 'YXZ')), V(1, 1, 1)), put = (g, o) => b.add(g, { ...o, m: o.at ? m.clone().multiply(new T.Matrix4().makeTranslation(...o.at)) : m }), dk = C('#8a4d20');
      put(lathe([[.33, 0], [.41, .22], [.44, .5], [.41, .78], [.33, 1]], 14), { face: true, c: (v, n, uv) => ((uv[0] * 14 | 0) & 1 ? K.wood : dk) });
      for (const y of [.2, .8]) put(cyl(.418, .418, .08, 14, true), { at: [0, y, 0], c: '#3d454d', gloss: .3 });
      const lid = [], N = 8, X = i => -Math.cos(i / N * Math.PI) * .33, Z = i => Math.sin(i / N * Math.PI) * .33;           // 桶蓋：一條條木板拼成的圓
      for (let i = 0; i < N; i++) for (const q of [[X(i), Z(i), X(i + 1), Z(i + 1), X(i), -Z(i)], [X(i), -Z(i), X(i + 1), Z(i + 1), X(i + 1), -Z(i + 1)]]) lid.push(q[0], 0, q[1], q[2], 0, q[3], q[4], 0, q[5]);
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(lid, 3)); g.computeVertexNormals();
      for (const [y, s] of [[1, 1], [0, -1]]) b.add(g, { m: m.clone().multiply(new T.Matrix4().makeTranslation(0, y, 0)).multiply(new T.Matrix4().makeScale(1, s, 1)), face: true, c: v => [dk, K.wood, C('#c98345')][Math.round((Math.acos(clamp(-v.x / .33, -1, 1)) / Math.PI) * N) % 3] });
    });

    /* 跨在頭頂上的大型佈景 */
    d.arch = one(b => { // 海水磨出來的石拱，珊瑚直接長在石面上
      const cur = new T.CatmullRomCurve3([[-7.5, -.8, 0], [-6.9, 3.0, .2], [-5.9, 6.6, .1], [-3.2, 9.3, -.2], [.4, 10.3, -.3], [3.7, 9.4, 0], [5.8, 6.6, .2], [6.7, 2.8, .3], [7.2, -.8, 0]].map(p => V(...p)));
      const fn = (u, t) => {
        t = clamp(t, 0, 1); const p = cur.getPoint(t), q = cur.getTangent(t), a = u * TAU, ca = Math.cos(a), sa = Math.sin(a), l = Math.hypot(q.x, q.y), nx = -q.y / l, ny = q.x / l, base = .95 + (t < .5 ? 1.05 : .65) * Math.pow(Math.abs(t * 2 - 1), 1.7), y = p.y + ny * ca * base;
        const k = base * (.86 + .24 * lump(p.x * .5 + nx * ca, y * .42, sa * 1.2 + p.z) + .24 * ledge(y * .56)); return V(p.x + nx * ca * k, p.y + ny * ca * k, p.z + sa * k * 1.25);
      };
      b.add(skin(fn, 12, 62), { c: rock(0, .56) });
      const on = (u, t) => onSurface(fn, u, t, cur.getPoint(t));
      [[.16, .16, .8], [.1, .33, .95], [.3, .42, .7], [.04, .52, .95], [.22, .6, .8], [.12, .72, .9], [.27, .84, .75]].forEach(([u, t, l], i) => coralOn(b, R, on(u, t), l, l * .2, PAL[i % 3]));
      brain(b, [-5.3, .25, 2.1], .85, '#c77a00', '#ffe05c', 12, 5); brain(b, [5.3, .2, 1.7], .65, '#0b6f70', '#5fe0c4', 12, 5);
      for (const [u, t] of [[.46, .36], [.5, .45], [.47, .56], [.52, .65]]) { const s = on(u, t); b.add(ribbon(1.1 + R() * .8, .26, 1 + R() * 3, 6), { p: s.p.toArray(), r: [Math.PI, R() * 6, 0], c: ['#0d4430', '#8fcf3a'], sway: v => v.y * .09, two: true }); }
    });
    d.wreck = one(b => { // 沉船肋骨，掛著破掉的橘色帆布
      const w = v => mix(K.woodD, K.wood, .5 + .6 * lump(v.x * 2, v.y * 2, v.z * 6));
      for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { if (i === 2 && s > 0) continue; const h = 7.6 - i * .7; b.add(sweep([[s * 5.0, -.4, i * 1.9], [s * 6.1, h * .4, i * 1.9], [s * 5.7, h * .8, i * 1.9], [s * 4.4, h * 1.06, i * 1.9]], t => .26 - .1 * t, 9, 6, 'tip'), { c: w }); }
      for (const [y, x] of [[1.1, 5.7], [3.0, 6.05], [4.8, 6.0]]) for (const s of [-1, 1]) b.add(box(.12, .34, 6.6), { p: [s * x, y, 2.9], r: [.03 * s, 0, 0], c: ['#5a2f14', '#a8652f'] });
      for (const [s, z, h] of [[-1, .12, 3.6], [1, .12, 2.7], [-1, 3.9, 2.4]]) { const g = new T.PlaneGeometry(1.7, h, 5, 3), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i) - h / 2; P.setXYZ(i, x, y * (1 - .4 * Math.pow(Math.sin(x * 4.3 + z), 2)), Math.sin(x * 2.4 + y) * .2); } g.computeVertexNormals(); b.add(g, { p: [s * 5.05, 7.4 - z * .36, z], r: [0, s * -.3, s * -.2], c: ['#b8380a', '#ff9a3c'], two: true, sway: v => -v.y * .05 }); }
    });
    d.lantern = one(b => { // 橫跨水道的一串魚燈籠
      const at = x => 7.6 + x * x * .05, pts = []; for (let i = 0; i <= 6; i++) { const x = -6.6 + i * 2.2; pts.push([x, at(x), 0]); } b.add(sweep(pts, .04, 10, 3, false), { c: '#5a2f14' });
      ['#ff6a1c', '#ffc21a', '#ff3d3d', '#ffc21a', '#ff6a1c'].forEach((c, i) => {
        const x = -4.4 + i * 2.2, y = at(x) - .95, s = i & 1 ? -1 : 1, a = C(c), hot = C('#fff0a8'), flat = p => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p.flatMap(q => [x + s * q[0], y + q[1], 0]), 3)); g.computeVertexNormals(); return g; };
        b.add(cyl(.02, .02, .5, 3, true), { p: [x, y + .68, 0], c: '#5a2f14' }).add(sph(.58, 10, 6), { p: [x, y, 0], s: [1.12, .8, .78], c: v => mix(a, hot, .55 - Math.abs(v.y) * 1.4), glow: 1.5 });
        b.add(flat([[-.52, 0], [-1.12, .4], [-.92, 0], [-.52, 0], [-.92, 0], [-1.12, -.4], [-.3, .38], [.2, .42], [-.12, .72]]), { c, two: true, glow: 1.1 });
        for (const z of [0, Math.PI]) for (const [r, o, col] of [[.12, .43, '#fffaf0'], [.066, .445, '#1b1226']]) b.add(disc(r, 7), { p: [x + s * .34, y + .1, z ? -o : o], r: [0, z, 0], c: col });
      });
    });
    d.cage = one(b => { // 鯨魚肋骨隧道
      for (const s of [-1, 1]) b.add(sweep([[s * 4.9, -.6, 0], [s * 6.0, 3.4, .1], [s * 5.4, 7.4, .3], [s * 2.6, 10.2, .5], [s * .25, 10.9, .6]], t => .22 + .32 * Math.sin(Math.min(1, t * 1.25) * Math.PI * .62), 13, 8, false), { c: bone });
      b.add(lathe([[.02, -.55], [.62, -.55], [.68, -.42], [.48, 0], [.68, .42], [.62, .55], [.02, .55]], 12), { p: [0, 11.1, .6], r: [Math.PI / 2, 0, 0], c: bone }).add(sweep([[0, 0, 0], [0, .9, .1], [0, 1.7, .45]], t => .3 * (1 - t * .6), 4, 6, 'tip'), { p: [0, 11.4, .6], c: bone });
    });
    return d;
  };

  /* 轉角箭頭牌的柱子（牌面由場景另外貼） */
  M.signPost = () => one0(b => b.add(cyl(.075, .095, 2.2, 8, true), { p: [0, 1.1, -.08], c: ['#5a2f14', '#c98345'] }).add(dome(1, 12, 3), { s: [.5, .2, .5], c: SAND }).add(sph(.11, 10, 7), { p: [0, 2.74, -.05], c: '#ffc21a', glow: 2 }));

  /* ───────── 魚與大型生物：頭朝 -Z，擺動由場景的著色器處理 ───────── */
  // 沿 z 軸放樣的身體。rows：[t, 半寬, 上半高, 下半高, 中心高]
  const bodyLoft = (rows, z0, len, n, m, pow = 1) => { const f = table(rows); return loft(Array.from({ length: n + 1 }, (_, i) => { const t = Math.pow(i / n, pow), [w, a, d, y] = f(t); return { p: [0, y, z0 + t * len], u: [w, 0, 0], v: [0, a, 0], w: [0, d, 0] }; }), m); };
  // 薄片（尾鰭、背鰭）：座標三個一組
  const fin = pts => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pts.flat(), 3)); g.computeVertexNormals(); return g; };

  // 魚群的實例幾何只複製屬性、不帶索引，所以要展開（共用頂點量過，沒有比較快）
  M.fish = () => { const g = fishGeo().toNonIndexed(); g.computeBoundingSphere(); return g; };
  const fishGeo = () => one0(b => { // 以白色為主，實際顏色由每條魚決定
    const back = C('#5f7480'), band = C('#8b9aa3');
    b.add(bodyLoft([[0, .02, .03, .03, 0], [.12, .1, .16, .15, 0], [.4, .16, .3, .28, 0], [.75, .08, .15, .14, 0], [1, .03, .06, .06, 0]], -.5, 1, 7, 8), { c: v => mix(Math.abs(v.z + .12) < .06 || Math.abs(v.z - .2) < .05 ? band : K.white, back, v.y * 2.4 - .1) });
    b.add(fin([[0, .02, .44], [0, .34, .84], [0, .06, .7], [0, -.02, .44], [0, -.06, .7], [0, -.34, .84], [0, .02, .44], [0, .06, .7], [0, -.06, .7]]), { two: true, c: '#dfe6ea' }).add(fin([[0, .26, -.2], [0, .5, .22], [0, .18, .24]]), { two: true, c: '#c4d0d6' }).add(fin([[0, -.24, -.05], [0, -.42, .24], [0, -.16, .22]]), { two: true, c: '#c4d0d6' });
    for (const s of [-1, 1]) b.add(sph(.05, 6, 4), { p: [s * .115, .05, -.33], c: '#101018' });
  });

  M.flyfish = () => one0(b => {
    const A = C('#1a5fe0'), B = C('#f4fdff'), W = C('#59b8ff');
    b.add(bodyLoft([[0, .02, .03, .03, 0], [.12, .12, .13, .12, 0], [.4, .17, .18, .17, 0], [.75, .1, .11, .1, .01], [1, .03, .05, .05, .02]], -.55, 1.15, 8, 10), { c: v => mix(B, A, step(-.04, .07, v.y)), gloss: .6, glow: .2 });
    b.add(fin([[0, .03, .54], [0, .3, .95], [0, .05, .76], [0, 0, .54], [0, -.05, .76], [0, -.42, 1.0], [0, .03, .54], [0, .05, .76], [0, -.05, .76]]), { two: true, c: '#59b8ff', glow: .2 });
    for (const s of [-1, 1]) {
      b.add(blade([[.1, .05, -.14], [.5, .2, -.08], [.98, .36, .16]], t => .3 * Math.sqrt(1 - t * t * .96), () => .014, [0, 0, 1], [0, 1, 0], 5, 5), { s: [s, 1, 1], c: v => mix(W, K.white, v.x * .9), glow: .3 }).add(blade([[.08, 0, .3], [.3, .05, .42]], t => .1 * (1 - t * .8), () => .012, [0, 0, 1], [0, 1, 0], 2, 6), { s: [s, 1, 1], c: '#59b8ff' });
      b.add(sph(.05, 6, 4), { p: [s * .115, .035, -.36], c: '#fffaf0' }).add(sph(.033, 6, 3), { p: [s * .143, .035, -.38], c: '#101018' });
    }
  });

  M.whale = () => one0(b => { // 會躍過頭頂：深藍背、白肚、喉部有溝紋
    const A = C('#0f2f58'), B = C('#2d6ea8'), Wt = C('#fbf4e4'), Gr = C('#8fa9bb'), AB = mix(B, A, .5), m = 22;
    const rows = [[0, .06, .05, .06, -.16], [.03, .48, .26, .4, -.14], [.09, .92, .56, .86, -.08], [.2, 1.28, .92, 1.3, 0], [.36, 1.42, 1.12, 1.36, .02], [.52, 1.24, 1.04, 1.04, .08], [.68, .84, .78, .64, .2], [.83, .43, .47, .37, .36], [.94, .2, .27, .23, .47], [1, .1, .18, .16, .52]], f = table(rows);
    const at = (t, s, k = 1) => { const [w, a, d, y] = f(t); return [Math.sqrt(1 - s * s) * w * k, y + s * (s < 0 ? d : a) * k, -5 + t * 9.2]; };       // 身體表面上的一點
    b.add(bodyLoft(rows, -5, 9.2, 24, m, 1.25), { gloss: .3, c: (v, n, uv) => {
      const s = Math.sin(uv[0] * TAU), t = Math.pow(uv[1], 1.25), e = -.16 - .5 * step(.5, .95, t) + .06 * Math.sin(t * 26), j = Math.round(uv[0] * m);
      return mix(mix(Wt, Gr, j & 1 && t < .56 ? .85 * (1 - step(-.45, -.2, s)) : 0), mix(B, A, s * .9 + .1), step(e - .1, e + .1, s));
    } });
    const wing = blade([[.95, -.62, -2.5], [2.1, -1.0, -2.05], [3.2, -1.25, -1.1], [3.95, -1.2, -.1]], t => .56 * Math.sqrt(Math.max(.004, 1 - t * t)) + .035 * Math.sin(t * 24) * (1 - t), t => .17 * (1 - t) + .02, [0, 0, 1], [0, 1, 0], 10, 8);
    const fluke = blade([[0, .52, 3.95], [.75, .54, 4.2], [1.55, .62, 4.7], [2.25, .74, 5.45]], t => .5 * Math.sqrt(Math.max(.004, 1 - t * t)) + .1 * Math.sin(t * 3.1), t => .13 * (1 - t) + .015, [0, 0, 1], [0, 1, 0], 8, 8);
    for (const s of [-1, 1]) {
      b.add(wing, { s: [s, 1, 1], c: (v, n) => mix(Wt, AB, step(-.15, .3, n.y)), gloss: .3 }).add(fluke, { s: [s, 1, 1], c: (v, n) => mix(Wt, AB, step(-.4, .1, n.y)), gloss: .3 });
      b.add(sweep([at(.012, -.1, 1.01), at(.06, -.2, 1.012), at(.13, -.35, 1.012), at(.195, -.4, 1.012), at(.24, -.27, 1.012)], .03, 9, 4, 'end'), { s: [s, 1, 1], c: '#0a1c38' });     // 嘴角微微上揚
      const e = at(.2, -.12); b.add(sph(1, 10, 6), { p: [s * e[0], e[1], e[2]], s: [.09, .17, .17], c: '#fbf4e4' }).add(sph(1, 8, 6), { p: [s * (e[0] + .045), e[1], e[2] - .01], s: [.075, .115, .115], c: '#0a1020', gloss: 1 }).add(sph(.035, 6, 4), { p: [s * (e[0] + .115), e[1] + .045, e[2] - .05], c: '#ffffff', glow: .6 });
      for (let i = 0; i < 2; i++) { const q = at(.04 + i * .06, .45 + i * .2); b.add(sph(.06, 5, 4), { p: [s * q[0], q[1], q[2]], c: '#cfe0e6' }); }
    }
    b.add(blade([[0, 1.0, 1.0], [0, 1.4, 1.4], [0, 1.62, 1.95]], t => .5 * (1 - t) + .04, t => .1 * (1 - t) + .02, [0, 0, 1], [1, 0, 0], 5, 7), { c: '#0f2f58', gloss: .3 });
  });

  M.manta = () => one0(b => {
    const A = C('#13294a'), B = C('#2f5a86'), Wt = C('#f1f7f2');
    const body = (u, v) => { // 翼展 5.3 m 的菱形身體，翅尖收尖
      const x = v * 2 - 1, a = Math.abs(x), z0 = -1.35 + 2.1 * Math.pow(a, 1.7), z1 = 1.2 - .5 * Math.pow(a, .55) + .55 * a * a - .48 * Math.pow(a, 12), c = Math.max(.01, (z1 - z0) / 2), q = u * TAU, t = .36 * Math.pow(1 - a, 1.25) + .008, s = Math.sin(q);
      return V(x * 2.65, s * t * (s > 0 ? 1.1 : .75) + a * a * .12, (z0 + z1) / 2 - Math.cos(q) * c);
    };
    b.add(skin(body, 16, 30), { gloss: .3, c: (v, n) => { const a = Math.abs(v.x); if (n.y < 0) return mix(Wt, A, step(1.5, 2.4, a)); return mix(mix(A, B, .5 - v.y + a * .2), Wt, (1 - step(.05, .62, Math.hypot(a - .95, (v.z + .2) * 1.2))) * .85); } });
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const q = onSurface(body, .69 + i * .025, .5 + s * (.075 - i * .006), V(0, 0, 0)); b.add(new T.PlaneGeometry(.26 - i * .02, .035), { m: stick(q.p.addScaledVector(q.n, .012), q.n).multiply(new T.Matrix4().makeRotationX(-Math.PI / 2)), c: '#5d7384' }); }
    b.add(sweep([[0, .02, 1.05], [0, .06, 2.3], [0, 0, 3.7]], t => .055 * (1 - .8 * t), 8, 5), { c: '#13294a' });
    for (const s of [-1, 1]) b.add(blade([[.32, 0, -1.2], [.4, -.03, -1.55], [.3, -.08, -1.85]], t => .15 - .06 * t, () => .05, [0, 1, 0], [1, 0, 0], 5, 7), { s: [s, 1, 1], c: '#13294a' }).add(sph(.05, 6, 4), { p: [s * .47, .08, -1.12], c: '#ffffff' }).add(sph(.034, 6, 4), { p: [s * .5, .085, -1.14], c: '#0a1020' });
  });

  M.turtle = () => one0(b => {
    const S = C('#f3e2a0'), Gr = C('#4d8f42'), Wt = C('#f2dfa2'), shell = V(.8, .42, 1);
    b.add(sph(1, 20, 12), { s: shell.toArray(), gloss: .35, c: v => v.y < -.12 ? Wt : v.y < .1 ? C('#6f9a34') : C('#d9cf86') }).add(sph(1, 10, 7), { p: [0, .06, -1.18], s: [.22, .2, .3], c: ['#f2dfa2', '#6aa84a'] });
    for (const [x, z, r] of [[0, -.68, .19], [0, -.35, .22], [0, 0, .23], [0, .35, .22], [0, .68, .18], [.4, -.52, .19], [.45, -.17, .21], [.45, .19, .21], [.38, .53, .18]]) for (const s of x ? [-1, 1] : [1]) { // 一片片凸起的龜甲
      const y = .42 * Math.sqrt(1 - (x / .8) ** 2 - z * z), n = V(s * x / .64, y / .1764, z).normalize(); b.add(cyl(r * .68, r * 1.02, .055, 6), { m: stick(V(s * x, y, z).addScaledVector(n, .012), n, 1, x ? s * .3 : 0), c: v => mix(C('#1f5a2e'), C('#8fc23f'), v.y > 0 ? .8 - Math.hypot(v.x, v.z) * 1.6 : 0), flat: true, gloss: .35 });
    }
    const f1 = blade([[.45, -.02, -.68], [.95, .02, -.82], [1.4, .02, -.45], [1.72, 0, .1]], t => .25 * Math.sqrt(Math.max(.01, 1 - t * t)) + .03, t => .06 * (1 - t) + .012, [0, 0, 1], [0, 1, 0], 7, 7), f2 = blade([[.4, -.02, .62], [.72, 0, .9], [.92, 0, 1.2]], t => .19 * (1 - t * .75), t => .045 * (1 - t) + .01, [0, 0, 1], [0, 1, 0], 4, 6), hide = (v, n) => mix(S, Gr, n.y * .5 + .55);
    for (const s of [-1, 1]) b.add(f1, { s: [s, 1, 1], c: hide }).add(f2, { s: [s, 1, 1], c: hide }).add(sph(.055, 6, 4), { p: [s * .17, .13, -1.3], c: '#ffffff' }).add(sph(.038, 6, 4), { p: [s * .195, .135, -1.325], c: '#101018' });
  });

  Object.assign(M, { lump, growCoral, star });
})();
