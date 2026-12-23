'use strict';
/* 場景：把 track.js 的路線資料蓋成 3D 世界，並負責燈光、海域變化、粒子。 */
(() => {
  const { T, TAU, uber, clamp } = G.paint, P = G.paint, U = G.U, C = G.CFG, W = C.W, FX = G.fx;
  const C3 = h => new T.Color(h);
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const FIRE = C3('#ff6a10'), SPARK = C3('#ffe08a'), WHITE = C3('#ffffff'), TINT = {}, _v = new T.Vector3();
  const _m = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(), _p = new T.Vector3(), _s = new T.Vector3(), _c = new T.Color();
  const compose = (x, y, z, rx, ry, rz, s, order = 'XYZ') => _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, order)), typeof s === 'number' ? _s.setScalar(s) : _s.set(...s));

  const HIDE = new T.Matrix4().makeScale(0, 0, 0);

  /* 每個海域的佈景：[模型, 出現比重, 最小大小, 最大大小] */
  const DECOR = {
    reef:  { side: [['coralA', 3, .7, 1.5], ['coralB', 3, .7, 1.5], ['coralC', 2, .7, 1.4], ['fan', 2, .8, 1.6], ['kelp', 2, .7, 1.2], ['tubes', .8, .7, 1.2], ['brain', 2, .6, 1.3], ['grass', 4, .8, 1.6], ['stones', 1.6, .5, .95], ['star', 1.5, .7, 1.2], ['jar', .6, .8, 1.3]],
      over: ['arch'], fish: ['#ffb52e', '#ff6f4a', '#ffe96a', '#7fe3ff', '#ff8fb8'], beasts: ['whale', 'turtle', 'manta'], n: 1 },
    wreck: { side: [['barrel', 2.4, .8, 1.3], ['jar', 2, .8, 1.5], ['kelp', 2, .7, 1.3], ['grass', 3, .8, 1.5], ['stones', 2, .5, 1.0], ['coralB', 2, .7, 1.3], ['tubes', .4, .7, 1.1], ['lamp', 1, .8, 1.2], ['star', 1, .7, 1.2]],
      over: ['lantern', 'wreck', 'lantern'], fish: ['#ffd08a', '#ff8f5a', '#c9f0e6', '#f7e3a0'], beasts: ['manta', 'whale'], n: .85 },
    night: { side: [['lamp', 5, .8, 1.7], ['coralC', 3, .8, 1.5], ['coralA', 2, .7, 1.3], ['kelp', 2.4, .8, 1.4], ['grass', 3, .8, 1.6], ['tubes', .7, .7, 1.2], ['stones', 1.6, .5, 1.0]],
      over: ['arch', 'lantern'], fish: ['#6ff5ff', '#b28bff', '#4fd0ff', '#ff8fe0'], beasts: ['manta', 'manta', 'whale'], n: .95 },
    bone:  { side: [['stones', 3.4, .5, 1.15], ['star', 2, .8, 1.3], ['kelp', 1.6, .7, 1.2], ['grass', 3, .8, 1.5], ['coralA', 1.2, .7, 1.2], ['brain', 1.5, .6, 1.2], ['jar', .7, .8, 1.3]],
      over: ['cage', 'cage', 'cage'], fish: ['#ffffff', '#cfe6ea', '#ffd9b0'], beasts: ['whale'], n: .8 },
    ...G.DECOR_MORE,                                   // 後四個海域的佈景在 models2.js
  };

  class World {
    constructor(renderer, opt) {
      this.renderer = renderer; this.opt = opt;
      this.scene = new T.Scene(); this.scene.fog = new T.FogExp2(0xffffff, .008);
      this.base = { x: 0, z: 0 }; this.views = new Map();
      U.uNoise.value = P.noiseTexture();
      this.sea = G.sea.make(opt);

      const road = P.roadTextures(opt.low ? 512 : 1024), plain = { vertexColors: false };
      const m = this.mats = {
        ...P.propMats(),
        road: uber({ ...plain, map: road.color, roughnessMap: road.rough, roughness: 1, color: '#ded8cc', envMapIntensity: .62 }, { rim: .1, cau: .5 }),
        sand: uber({ ...plain, map: P.sandTexture(), roughness: .95, color: '#e2d8c6', envMapIntensity: .62 }, { rim: .1, cau: .7 }),
        plaza: uber({ ...plain, map: P.plazaTexture(opt.low ? 512 : 1024), roughness: .5, color: '#ded8cc', envMapIntensity: .62 }, { rim: .12, cau: .5 }),
        pearl: uber({ ...plain, color: '#ffc65a', roughness: .22, metalness: .35, emissive: '#ff9d2e', emissiveIntensity: .38 }, { rim: 1.4, cau: .3 }),
        pearlBig: uber({ ...plain, color: '#ffe6b4', roughness: .12, metalness: .1, emissive: '#ffb347', emissiveIntensity: .62 }, { rim: 2.6, cau: .3 }),
        fx: FX.kitMat(),
      };

      // 海域
      this.zones = G.ZONES.map(z => ({ ...z, ...Object.fromEntries(['skyA', 'skyB', 'sun', 'fog', 'deep', 'mid', 'top'].map(k => [k, C3(z[k])])), sand: C3(z.sand || '#e2d8c6').multiplyScalar(z.sandK || 1), road: C3(z.road || '#ded8cc') }));      // sand／road 是地面材質的顏色，乘在貼圖上；冰原要提亮所以可以超過 1
      this.bakeEnv(); this.shine = FX.mats(opt); if (G.LAND && G.LAND.prep) G.LAND.prep(this); if (G.prewarm) G.prewarm(renderer, this);      // 著色器先送去編譯，趁它在背景編的時候做模型

      this.models = { ...G.models.obstacles(), ...(G.models.obstaclesMore ? G.models.obstaclesMore() : null), jelly: G.models.jelly(), flyfish: G.models.flyfish(), decor: { ...G.models.decor(), ...(G.models.decorMore ? G.models.decorMore() : null) }, ...(G.models.extras ? G.models.extras() : null), post: G.models.signPost(), fish: G.models.fish(), whale: G.models.whale(), manta: G.models.manta(), turtle: G.models.turtle(), ...this.jetRigs() };
      this.shells = { ...G.models.shells(m), ...(G.models.shellsMore ? G.models.shellsMore(m) : null) };
      this.geo = {
        pearl: new T.SphereGeometry(.21, 14, 10), bubble: new T.SphereGeometry(1.02, 32, 24), box: new T.BoxGeometry(1, 1, 1),
        jet: new T.CylinderGeometry(.5, .5, 8.3, 20, 36, true), floor: new T.PlaneGeometry(8.6, 1).rotateX(-Math.PI / 2), blob: new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), board: new T.PlaneGeometry(1.35, 1.35), plaza: new T.PlaneGeometry(2 * W, 2 * W),
        shard: new T.TetrahedronGeometry(1, 0),
      };

      // 天空
      this.sky = new T.Mesh(new T.SphereGeometry(50, 32, 20), this.sea.sky); this.sky.frustumCulled = false; this.sky.renderOrder = -10; this.scene.add(this.sky);
      // 燈光
      this.sun = new T.DirectionalLight(0xffffff, 3); this.hemi = new T.HemisphereLight(0xffffff, 0x888888, 1);
      this.scene.add(this.sun, this.sun.target, this.hemi);
      this.sun.castShadow = !opt.low; const sh = this.sun.shadow; sh.mapSize.set(opt.phone ? 1024 : 2048, opt.phone ? 1024 : 2048);
      Object.assign(sh.camera, { left: -17, right: 17, top: 26, bottom: -14, near: 1, far: 90 }); sh.bias = -.0005; sh.normalBias = .035; sh.radius = 3;

      // 大浪、碎浪、光點
      this.wave = new T.Mesh(G.sea.waveGeo(), this.sea.wave); this.wave.renderOrder = 4; this.scene.add(this.wave);
      const sg = new T.PlaneGeometry(2 * W + .6, 13); sg.rotateX(-Math.PI / 2); sg.rotateY(Math.PI); sg.translate(0, .05, -12.5); const sh0 = new T.Mesh(sg, this.sea.shade); sh0.renderOrder = 1.5; this.wave.add(this.waveShade = sh0);
      const wg = new T.PlaneGeometry(2 * W + 1, 15, 36, 30); wg.rotateX(-Math.PI / 2); wg.translate(0, .02, 7.5);
      this.wash = new T.Mesh(wg, this.sea.wash); this.wash.renderOrder = 5; this.wash.frustumCulled = false; this.scene.add(this.wash);
      this.makeMotes(); this.makeDrops(); this.makeShards(); this.makeFx();

      this.cur = null; this.setZone(0, true);
      this.land = G.LAND || {}; if (this.land.init) this.land.init(this);        // 上岸之後的沙灘在 beach.js：共用材質、海平線
    }

    // 水柱的機關。要低頭的是紅白斜紋限高門，要跳的是埋在沙裡的銅管：還沒噴水就分得出來
    jetRigs() {
      const RED = '#ee3f26', CREAM = '#fff3dc', gate = new P.Build(), spout = new P.Build(), cyl = (a, b, h, n = 16) => new T.CylinderGeometry(a, b, h, n);
      const pole = (r, h, tw, o) => { for (let k = 0; k < 4; k++) gate.add(new T.CylinderGeometry(r, r, h, 4, Math.ceil(h * 5), true, k * TAU / 4, TAU / 4), { c: k % 2 ? CREAM : RED, glow: .4, gloss: .3, warp: v => { const a = v.y * tw, x = v.x * Math.cos(a) - v.z * Math.sin(a); v.z = v.x * Math.sin(a) + v.z * Math.cos(a); v.x = x; }, ...o }); };
      pole(.13, 8.8, 2.2, { p: [0, 2.56, 0], r: [0, 0, Math.PI / 2] });
      for (const sd of [-1, 1]) {
        pole(.21, 2.75, 2.1, { p: [sd * 4.42, 1.3, 0] });
        gate.add(new T.SphereGeometry(.27, 16, 12), { p: [sd * 4.42, 2.78, 0], c: RED, gloss: .6, glow: .5 }).add(cyl(.34, .46, .34), { p: [sd * 4.42, .12, 0], c: ['#7d8a86', '#c9cdbd'] })
          .add(cyl(.27, .40, .5), { p: [sd * 4.16, 1.71, 0], r: [0, 0, sd * Math.PI / 2], c: '#35626d', gloss: .7 }).add(new T.TorusGeometry(.41, .07, 8, 20), { p: [sd * 3.96, 1.71, 0], r: [0, Math.PI / 2, 0], c: CREAM, gloss: .7 });
        spout.add(cyl(.52, .52, 1.1, 20), { p: [sd * 4.9, .42, 0], r: [0, 0, Math.PI / 2], c: ['#1c6b68', '#4db3a2'], gloss: .5 }).add(new T.TorusGeometry(.52, .13, 10, 24), { p: [sd * 4.34, .42, 0], r: [0, Math.PI / 2, 0], c: '#ffc21a', gloss: .5, glow: 1.2 })
          .add(new T.TorusGeometry(.54, .08, 8, 24), { p: [sd * 5.0, .42, 0], r: [0, Math.PI / 2, 0], c: '#ffc21a', gloss: .5, glow: .8 }).add(new T.CircleGeometry(.5, 20), { p: [sd * 4.33, .42, 0], r: [0, -sd * Math.PI / 2, 0], c: '#0b2a33' })
          .add(new T.SphereGeometry(1, 18, 10), { p: [sd * 5.3, .1, 0], s: [.95, .5, .95], c: ['#b89a68', '#ead6a6'] });
      }
      // 斷路旁的黃色浮標，1.25 公尺高
      const YEL = '#ffc21a', buoy = new P.Build(), ves = (pts, n) => P.vessel(pts, 18, n);
      buoy.add(ves([[.02, 0], [.30, .02], [.36, .22], [.30, .44], [.17, .74], [.11, .98], [.02, 1.0]], 26), { c: v => v.y > .40 && v.y < .60 ? C3('#fff8e6') : C3(YEL), glow: 1.0, gloss: .4 }).add(new T.SphereGeometry(.15, 14, 10), { p: [0, 1.1, 0], c: '#fff0b0', glow: 3 }).add(new T.TorusGeometry(.35, .055, 8, 22), { p: [0, .2, 0], r: [Math.PI / 2, 0, 0], c: '#17394a' });
      return { gate: gate.done(), spout: spout.done(), buoy: buoy.done() };
    }

    /* ── 海域顏色 ── */
    bakeEnv() { // 每個海域先烤一張反射用的環境圖
      const pm = new T.PMREMGenerator(this.renderer), sc = new T.Scene();
      const mat = new T.ShaderMaterial({ side: T.BackSide, uniforms: { a: { value: new T.Color() }, b: { value: new T.Color() }, c: { value: new T.Color() }, d: { value: new T.Color() }, s: { value: new T.Color() }, sd: U.uSunDir },
        vertexShader: 'varying vec3 v; void main(){ v=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader: `varying vec3 v; uniform vec3 a,b,c,d,s,sd; void main(){ vec3 n=normalize(v); float slit=smoothstep(.95,.35,abs(n.x)/(max(n.y,.001)+.15));
          vec3 sky=mix(b,a,clamp(n.y,0.,1.)), wall=mix(c,d,smoothstep(-.1,.85,n.y)); vec3 k=n.y<0.? mix(wall*.6,vec3(.55,.47,.34)*.6,smoothstep(0.,-.4,n.y)) : mix(wall,sky,slit);
          k+=s*pow(max(dot(n,sd),0.),40.)*3.; gl_FragColor=vec4(k*.72,1.); }` });
      const ball = new T.Mesh(new T.SphereGeometry(5, 32, 20), mat); sc.add(ball);
      this.envs = this.zones.map(z => { const u = mat.uniforms; u.a.value.copy(z.skyA); u.b.value.copy(z.skyB); u.c.value.copy(z.deep); u.d.value.copy(z.top); u.s.value.copy(z.sun); return pm.fromScene(sc, .03).texture; });
      pm.dispose(); mat.dispose(); ball.geometry.dispose();
    }
    setZone(i, now) {
      const z = this.zones[i]; this.goal = z; this.goalI = i;
      if (now || !this.cur) { this.cur = { sunI: z.sunI, hemi: z.hemi, fogD: z.fogD, glow: z.glow, cau: z.cau, stars: z.stars }; for (const k of ['skyA', 'skyB', 'sun', 'fog', 'deep', 'mid', 'top', 'sand', 'road']) this.cur[k] = z[k].clone(); this.scene.environment = this.envs[i]; this.envI = i; this.applyZone(); }
    }
    applyZone() {
      const c = this.cur; U.uSkyA.value.copy(c.skyA); U.uSkyB.value.copy(c.skyB); U.uSun.value.copy(c.sun).multiplyScalar(c.sunI / 3); U.uDeep.value.copy(c.deep); U.uMid.value.copy(c.mid); U.uTop.value.copy(c.top); U.uFogC.value.copy(c.fog);
      this.mats.sand.color.copy(c.sand); this.mats.road.color.copy(c.road); this.mats.plaza.color.copy(c.road);
      U.uFogD.value = c.fogD; U.uGlow.value = c.glow; U.uCau.value = c.cau; U.uStars.value = c.stars;
      this.scene.fog.color.copy(c.fog); this.scene.fog.density = c.fogD;
      this.sun.color.copy(c.sun); this.sun.intensity = c.sunI * .82; this.hemi.intensity = c.hemi * .8; this.hemi.color.copy(c.skyB).lerp(c.top, .4); this.hemi.groundColor.copy(c.mid).lerp(_c.set('#c9ad78'), .5);
    }

    /* ── 浮游光點 ── */
    makeMotes() {
      const n = this.opt.low ? 160 : 420, p = new Float32Array(n * 3), r = new Float32Array(n);
      for (let i = 0; i < n; i++) { p[i * 3] = Math.random(); p[i * 3 + 1] = Math.random(); p[i * 3 + 2] = Math.random(); r[i] = Math.random(); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('aR', new T.BufferAttribute(r, 1));
      this.motes = new T.Points(g, this.sea.motes); this.motes.frustumCulled = false; this.motes.renderOrder = 8; this.scene.add(this.motes);
    }
    /* ── 水珠粒子 ── */
    makeDrops() {
      const n = this.dropN = this.opt.low ? 640 : 900, g = new T.InstancedBufferGeometry(); g.index = new T.PlaneGeometry(1, 1).index; g.setAttribute('position', new T.PlaneGeometry(1, 1).attributes.position);
      this.dPos = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4); this.dCol = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4);
      this.dPos.setUsage(T.DynamicDrawUsage); this.dCol.setUsage(T.DynamicDrawUsage); g.setAttribute('aPos', this.dPos); g.setAttribute('aCol', this.dCol); g.instanceCount = n;
      this.dVel = new Float32Array(n * 6); this.dI = 0;                                  // vx vy vz 壽命 總壽命 重力
      this.dBuf = new T.InstancedInterleavedBuffer(this.dVel, 6, 1); this.dBuf.setUsage(T.DynamicDrawUsage); g.setAttribute('aVel', new T.InterleavedBufferAttribute(this.dBuf, 3, 0)); g.setAttribute('aG', new T.InterleavedBufferAttribute(this.dBuf, 1, 5));
      this.drops = new T.Mesh(g, this.sea.drops); this.drops.frustumCulled = false; this.drops.renderOrder = 7; this.scene.add(this.drops);
    }
    drop(x, y, z, vx, vy, vz, size, life, col, a = 1, grav = 14) {
      const i = this.dI; this.dI = (i + 1) % this.dropN;
      const p = this.dPos.array, c = this.dCol.array, q = this.dVel, j = i * 4, k = i * 6; p[j] = x; p[j + 1] = y; p[j + 2] = z; p[j + 3] = size; c[j] = col.r; c[j + 1] = col.g; c[j + 2] = col.b; c[j + 3] = a; q[k] = vx; q[k + 1] = vy; q[k + 2] = vz; q[k + 3] = q[k + 4] = life; q[k + 5] = grav;     // 一秒上千顆，不用陣列包裝，少一點記憶體回收
      this.dA = this.dA || new Float32Array(this.dropN); this.dA[i] = a;
    }
    // 一次噴一把。o: n 數量, v 速度, up 往上, size, life, col, spread
    burst(x, y, z, o = {}) {
      const col = o.col ? (o.col.isColor ? o.col : TINT[o.col] || (TINT[o.col] = C3(o.col))) : this.foamC();
      for (let i = 0; i < (o.n || 14); i++) {
        const a = Math.random() * TAU, r = Math.sqrt(Math.random()), v = (o.v ?? 4) * (.4 + Math.random() * .8), sp = o.spread ?? .3;
        this.drop(x + Math.cos(a) * r * sp, y + Math.random() * sp * .6, z + Math.sin(a) * r * sp, Math.cos(a) * r * v + (o.vx || 0), (o.up ?? 4) * (.4 + Math.random() * .8), Math.sin(a) * r * v + (o.vz || 0), (o.size ?? .16) * (.5 + Math.random()), (o.life ?? .7) * (.6 + Math.random() * .7), col, o.a ?? .95, o.grav ?? 14);
      }
    }
    foamC() { return _c.copy(U.uTop.value).lerp(WHITE, .72).clone().multiplyScalar(clamp(this.cur.sunI / 2.6, .55, 1.15)); }
    stepDrops(dt) {
      const p = this.dPos.array, c = this.dCol.array, v = this.dVel; let live = 0;
      for (let i = 0; i < this.dropN; i++) {
        const k = i * 6; if (v[k + 3] <= 0) { if (c[i * 4 + 3]) c[i * 4 + 3] = 0; continue; } live++;
        v[k + 3] -= dt; v[k + 1] -= v[k + 5] * dt; const j = i * 4;
        p[j] += v[k] * dt; p[j + 1] += v[k + 1] * dt; p[j + 2] += v[k + 2] * dt;
        c[j + 3] = Math.max(0, Math.min(1, v[k + 3] / v[k + 4] * 1.6)) * (this.dA ? this.dA[i] : 1);
      }
      if (this.drops.visible = live > 0 || !!this.hold) this.dPos.needsUpdate = this.dCol.needsUpdate = this.dBuf.needsUpdate = true;
    }
    /* ── 碎片 ── */
    makeShards() {
      this.depth2 = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking });      // 雙面的東西（水母、飛魚）用自己的影子材質：共用的那份會跟著畫的順序改單雙面，跑到一半才編譯
      const n = this.shardN = this.opt.low ? 110 : 200; this.shardM = new T.InstancedMesh(this.geo.shard, uber({ vertexColors: false, roughness: .4, flatShading: true }), n); this.shardM.frustumCulled = false; this.shardM.castShadow = true;
      this.shard = []; for (let i = 0; i < n; i++) { this.shard.push({ life: 0 }); this.shardM.setMatrixAt(i, _m.makeScale(0, 0, 0)); this.shardM.setColorAt(i, _c.set('#fff')); } this.shI = 0; this.scene.add(this.shardM);
    }
    shatter(x, y, z, cols, n, fx, fz, big = 1) {
      for (let i = 0; i < n; i++) {
        const k = this.shI; this.shI = (k + 1) % this.shardN; const a = Math.random() * TAU, v = 2 + Math.random() * 5;
        Object.assign(this.shard[k], { x: x + Math.cos(a) * .4, y: y + Math.random() * .6, z: z + Math.sin(a) * .4, vx: Math.cos(a) * v + fx, vy: 3 + Math.random() * 6, vz: Math.sin(a) * v + fz, r: Math.random() * 6, w: (Math.random() - .5) * 18, s: (.1 + Math.random() * .2) * big, life: 1.5 + Math.random() * .6 });
        this.shardM.setColorAt(k, _c.set(cols[Math.random() * cols.length | 0]));
      }
      this.shardM.instanceColor.needsUpdate = true;
    }
    stepShards(dt) {
      let live = 0; this.shard.forEach((s, i) => {
        if (s.life <= 0) return; live++; s.life -= dt; s.vy -= 20 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; s.r += s.w * dt;
        if (s.y < .08 && s.vy < 0) { s.y = .08; s.vy *= -.42; s.vx *= .6; s.vz *= .6; s.w *= .6; }
        const q = s.s * clamp(s.life * 3, 0, 1); this.shardM.setMatrixAt(i, compose(s.x, s.y, s.z, s.r, s.r * .7, s.r * 1.3, [q, q * .45, q]));
      });
      if (this.shardM.visible = live > 0 || !!this.hold) this.shardM.instanceMatrix.needsUpdate = true;
    }

    /* ── 獎勵特效（模型和材質在 fx.js） ── */
    makeFx() {
      const sc = this.scene, low = this.opt.low; this.kit = FX.models(); this.kitGeo = FX.geo(); this.vel = { x: 0, z: 0, v: 0, dx: 0, dz: -1 }; this.camH = 4.5; this.camBack = 6.8; this.dt = 0;
      this.glit = new FX.Pool(sc, this.shine.glit, low ? 240 : 460, ['aP', 'aV', 'aC', 'aK'], 7.2); this.waves = new FX.Pool(sc, this.shine.wave, 14, ['aP', 'aC', 'aV'], 5.2);
      this.glow = new FX.Aura(this, this.kitGeo, this.shine, this.kit, low); this.king = new FX.King(this); this.fx = { x: 0, z: -1 }; this.whale = new FX.Ride(this, low); this.pet = new FX.Pet(this);
      this.thief = G.Thief ? new G.Thief(this) : null; this.shots = Array.from({ length: 3 }, () => { const g = new T.Group(), a = new T.Mesh(this.kit.ammo, this.mats.fx), b = G.bombBall ? G.bombBall(this.models, this.mats.matte) : a; g.add(a); g.add(b); g.visible = false; g.traverse(o => { o.frustumCulled = false; }); sc.add(g); return { m: g, a, b, t: 0, from: new T.Vector3(), on: false, done: null }; });
    }
    // 丟一顆碎光。kind：0 彩紙、1 四芒星、2 珍珠、3 光點；wait 是幾秒後才出現
    spark(kind, x, y, z, vx, vy, vz, size, life, col, grav = 0, drag = 1.5, wait = 0) {
      const G4 = this.glit, k = G4.next(U.uTime.value + wait + life), [p, v, c, q] = G4.arr; p[k] = x; p[k + 1] = y; p[k + 2] = z; p[k + 3] = U.uTime.value + wait; v[k] = vx; v[k + 1] = vy; v[k + 2] = vz; v[k + 3] = life;
      c[k] = col.r; c[k + 1] = col.g; c[k + 2] = col.b; c[k + 3] = size; q[k] = kind; q[k + 1] = 2 + Math.random() * 7; q[k + 2] = grav; q[k + 3] = drag;
    }
    // 貼地擴散的震波環；螃蟹在跑，環也跟著往前飄一點才不會一下就被甩到鏡頭後面。face：面向鏡頭
    ring(x, y, z, col, r = 3, face = 0, life = .55) { const c = _c.set(col).multiplyScalar(this.run && (this.run.fever > 0 || this.run.ride > 0) ? .5 : 1), v = this.vel, t = U.uTime.value, k = this.waves.next(t + life), [p, q, e] = this.waves.arr; p[k] = x; p[k + 1] = y; p[k + 2] = z; p[k + 3] = t; q[k] = c.r; q[k + 1] = c.g; q[k + 2] = c.b; q[k + 3] = r; e[k] = v.x * .72; e[k + 1] = v.z * .72; e[k + 2] = face; e[k + 3] = life; }
    // 撿到東西：光環、星芒和彩色光點一起炸開，跟著螃蟹往前
    pickup(kind, type, x, y, z, col) {
      if (type === 'bubble' && this.run && !(this.run.pow.bubble > 0)) return this.popShield(x, y, z);
      const c = C3(col || (G.POWERS[type] ? G.POWERS[type].color : '#ffd257')), white = C3('#fff6d8'), big = kind === 'pearl' ? .7 : kind === 'chest' ? 1.25 : 1, v = this.vel, R = Math.random, n = Math.round((this.opt.low ? 9 : 17) * big);
      this.ring(x, y, z, c, 2.3 * big, 1, .42); this.ring(x, .06, z, c, 3.4 * big, 0, .6); if (kind !== 'pearl') this.ring(x, y, z, white, 1.5, 1, .3);
      for (let i = 0; i < n; i++) {
        const a = (i + R() * .6) / n * TAU, e = (R() - .25) * 1.6, sp = (4.5 + R() * 4) * big, h = Math.cos(e);
        this.spark(1, x, y, z, Math.cos(a) * h * sp + v.x * .95, Math.sin(e) * sp + 2, Math.sin(a) * h * sp + v.z * .95, (.34 + R() * .4) * big, .45 + R() * .35, i % 3 ? c : white, 5, 1.6);
        this.spark(3, x, y, z, Math.cos(a + .2) * sp * .6 + v.x, 1 + R() * 5, Math.sin(a + .2) * sp * .6 + v.z, .22 + R() * .2, .5 + R() * .5, c, 9, 1.0);
      }
      if (kind === 'chest' || kind === 'pearl') for (let i = 0; i < (kind === 'chest' ? 12 : 5); i++) { const a = R() * TAU; this.spark(2, x, y, z, Math.cos(a) * 3 + v.x, 5 + R() * 4, Math.sin(a) * 3 + v.z, .26, 1, C3('#ffc65a'), 18, .3); }
    }
    // 泡泡盾擋下撞擊：整顆破掉，薄膜碎片和水珠往外炸，螃蟹身上的泡泡立刻不見
    popShield(x, y, z) {
      const R = Math.random, v = this.vel, a = C3('#7fe6ff'), b = C3('#ffffff'), n = this.opt.low ? 16 : 34; this.glow.k.bubble = 0; this.ring(x, y, z, '#ffffff', 4.2, 1, .34); this.ring(x, y, z, '#4fd0ff', 3.2, 1, .5); this.ring(x, .06, z, '#4fd0ff', 5, 0, .55);
      for (let i = 0; i < n; i++) { const u = R() * TAU, e = R() * 2 - 1, h = Math.sqrt(1 - e * e), dx = Math.cos(u) * h, dz = Math.sin(u) * h, s = 5 + R() * 5; this.spark(i % 3 ? 0 : 1, x + dx * 1.3, y + e * 1.3, z + dz * 1.3, dx * s + v.x * .8, e * s + 2, dz * s + v.z * .8, .22 + R() * .3, .5 + R() * .4, i & 1 ? a : b, 7, 1.6); }
      this.burst(x, y, z, { n: 40, v: 8, up: 3, size: .24, life: .7, spread: 1.6, vx: v.x * .7, vz: v.z * .7 });
    }
    // 珍珠大噴發：打倒章魚王時從水牆噴回路上
    jackpot(x, y, z, n, dx, dz) { const c = C3('#ffc65a'), v = this.vel, R = Math.random; for (let i = 0; i < n; i++) this.spark(2, x + (R() - .5) * 2, y + R() * 3, z + (R() - .5) * 2, dx * (3 + R() * 7) + (R() - .5) * 5 + v.x * .5, 5 + R() * 9, dz * (3 + R() * 7) + (R() - .5) * 5 + v.z * .5, .3 + R() * .16, 1.8 + R() * .6, c, 16, .4, R() * .3); }
    // 慶祝噴泉：兩側各一道彩紙＋珍珠，分幾次噴。先算好螃蟹跑到哪裡，彩紙才會在牠身邊落下
    fountain(x, y, z) {
      const COL = ['#ff3d72', '#ffc21a', '#12b5a6', '#2f7bff', '#ff8a1c', '#fffaf0', '#b48bff'].map(C3), gold = C3('#ffd257'), pearl = C3('#ffc65a'), v = this.vel, R = Math.random, k = 1 / Math.max(1, v.v), dx = v.x * k, dz = v.z * k, N = this.opt.low ? 40 : 84;
      this.ring(x, .08, z, '#ffd257', 7, 0, .7);
      for (let i = 0; i < N; i++) {
        const sd = i & 1 ? 1 : -1, wait = (i >> 1) / N * 1.1, X = x + v.x * wait - dz * sd * 3 + dx * 5, Z = z + v.z * wait + dx * sd * 3 + dz * 5, a = R() * TAU, up = 9 + R() * 7, out = R() * 3.2, vx = Math.cos(a) * out + v.x * .8 + dz * sd * 1.6, vz = Math.sin(a) * out + v.z * .8 - dx * sd * 1.6;
        this.spark(0, X, y, Z, vx, up, vz, .24 + R() * .16, 2.3 + R() * .8, COL[i % 7], 9, .75, wait);
        if (i % 4 === 0) this.spark(2, X, y, Z, vx, up * .85, vz, .3, 1.5, pearl, 17, .2, wait); if (i % 4 === 1) this.spark(1, X, y + 1 + R() * 3, Z, vx, up * .5, vz, .5 + R() * .5, .7, gold, 3, 1, wait);
      }
    }
    // 每格由主程式呼叫：螃蟹的位置和身上的各種狀態。鯨魚和夥伴也跟著這個位置走
    aura(st) { const dt = this.dt; st.rail = !!(this.run && this.run.rail); this.fx.x = -Math.sin(st.yaw); this.fx.z = -Math.cos(st.yaw); this.glow.set(st, dt); this.whale.step(st, dt); this.pet.step(st, dt, this.whale.lat); }
    setPet(type) { this.pet.set(type); }
    petPop(o) { for (const v of this.views.values()) if (v.obs.has(o)) { const [x, y, z] = v.at((o.x0 + o.x1) / 2, .9, o.s0); this.pet.poke(x, y, z); this.ring(x, y, z, '#ffd257', 2.4, 1, .4); } }

    /* ── 章魚王 ── */
    boss(on) { this.king.show(on); }
    bossHit(k) { const q = this.king; if (!q.state) return; q.hit(k); const p = q.aim(_v), c = C3('#ff8a1c'), w = C3('#fff2b0'), R = Math.random; this.ring(p.x, p.y, p.z, '#ffb030', 8 * q.k, 1, .5); this.ring(p.x, p.y, p.z, '#ffffff', 5 * q.k, 1, .32); for (let i = 0; i < (this.opt.low ? 14 : 30); i++) { const a = R() * TAU, s = 6 + R() * 10; this.spark(i & 1 ? 1 : 3, p.x, p.y, p.z + 0, Math.cos(a) * s + this.vel.x, Math.sin(a) * s, (R() - .5) * 6 + this.vel.z, .9 + R() * .9, .5 + R() * .4, i % 3 ? c : w, 4, 2); } this.burst(p.x, p.y, p.z, { n: 22, v: 9, up: 6, size: .45, life: .8, spread: 2, vx: this.vel.x, vz: this.vel.z, col: '#5a1238' }); }
    bossInk() { this.king.spit(); }                             // 鼓起來，往鏡頭吐一口墨
    bossDown() { const q = this.king; if (!q.state) return; this.bossHit(0); q.down(); }
    // 海膽砲彈：從螃蟹拋向章魚王，尾巴拖著火花；沒有頭目就直接算命中。剛踩完炸彈就改飛那顆炸彈
    shoot(x, y, z, done) {
      const q = this.shots.find(s => !s.on); if (!this.king.alive || !q) { done && done(); return; }
      q.on = true; q.t = 0; q.done = done; q.a.visible = !(q.b.visible = q.b !== q.a && U.uTime.value - this.parryT < .3); if (q.b === q.a) q.a.visible = true; q.from.set(x, y, z); q.m.position.copy(q.from); q.m.visible = true; this.ring(x, y, z, '#ff8a1c', 1.8, 1, .3);
    }
    stepShots(dt) {
      for (const q of this.shots) if (q.on) {
        q.t += dt / .45; const k = Math.min(1, q.t), to = this.king.aim(_v), m = q.m; m.position.lerpVectors(q.from, to, k); m.position.y += Math.sin(k * Math.PI) * 4.5; m.scale.setScalar(.8 + k * .9); m.rotation.set(-q.t * 9, q.t * 4, 0);
        for (let i = 0; i < 3; i++) this.spark(i ? 3 : 1, m.position.x, m.position.y, m.position.z, this.vel.x * .6 + (Math.random() - .5) * 3, (Math.random() - .5) * 3, this.vel.z * .6 + (Math.random() - .5) * 3, i ? .8 : .5, .35, i === 1 ? FIRE : SPARK, 0, 2);
        if (q.t >= 1) { q.on = false; m.visible = false; const f = q.done; q.done = null; f && f(); }
      }
    }

    /* ── 路段的生與死 ── */
    // 只保留：剛離開的、現在的、下一段（岔路就兩條）
    sync(run, force) {
      this.bossy = run.maxBoss > 0; const keep = new Set([run.seg]); if (this.prev && (run.s < 26 || force)) keep.add(this.prev);
      for (const e of run.seg.exits) if (e.seg) keep.add(e.seg);
      for (const [seg, v] of this.views) if (!keep.has(seg)) { v.dispose(); this.views.delete(seg); }
      let made = 0;
      for (const s of keep) if (!this.views.has(s) && (force || made++ < 1)) this.views.set(s, new SegView(this, s));
    }
    turned(from) { this.prev = from; }
    // 跑太遠就把世界整個搬回原點附近，避免浮點誤差
    rebase(x, z) {
      const q = 1 / .11 * 100;                                                             // 光網貼圖剛好整數倍，搬移時看不出來
      const nx = Math.round(x / q) * q, nz = Math.round(z / q) * q, dx = nx - this.base.x, dz = nz - this.base.z;
      if (!dx && !dz) return null;
      this.base = { x: nx, z: nz };
      for (const v of this.views.values()) v.place();
      for (let i = 0; i < this.dropN; i++) { this.dPos.array[i * 4] -= dx; this.dPos.array[i * 4 + 2] -= dz; }
      for (const s of this.shard) { s.x -= dx; s.z -= dz; }
      this.glit.shift(dx, dz); this.waves.shift(dx, dz); this.glow.shift(dx, dz); this.whale.shift(dx, dz); this.pet.shift(dx, dz); for (const q of this.shots) { q.from.x -= dx; q.from.z -= dz; }
      return { dx, dz };
    }
    // 開場前把頭目、光環、碎光全部亮一次，讓顯示卡先編好著色器；道具、彈床、終點由假路段負責
    warmFx() {
      this.hold = true; this.glow.all = this.king.warm = this.whale.warm = this.pet.warm = true; if (this.thief) this.thief.warm = true; this.king.spit(); this.aura({ x: 0, y: 0, z: -14, yaw: 0, mult: 8 }); this.king.show(true); this.pickup('power', 'magnet', 0, 1, -14); this.fountain(0, 0, -20); for (const q of this.shots) { q.m.visible = q.a.visible = q.b.visible = true; q.m.position.set(0, 3, -16); }
      this.fork = new T.Group(); this.fork.add(new T.Mesh(this.geo.bubble, this.sea.bubble), new T.Mesh(this.geo.pearl, this.mats.pearl)); this.fork.position.set(0, 3, -12); this.scene.add(this.fork);      // 岔路預告用的泡泡和單顆珍珠
      if (this.land.warm) this.land.warm(this, true);
    }
    coolFx() {
      const kept = new Set(); for (const v of this.views.values()) v.own = v.own.filter(m => !m.isShaderMaterial || kept.has(m.fragmentShader) || !kept.add(m.fragmentShader));     // 魚群、水柱這些每段路各一份的材質留一份不收，程式才不會被顯示卡丟掉又重編
      if (this.fork) { this.scene.remove(this.fork); this.fork = null; }
      if (this.thief) { this.thief.warm = false; this.thief.reset(); } this.hold = this.glow.all = this.king.warm = this.whale.warm = this.pet.warm = false; this.pet.set(this.pet.type); this.calmDown(); if (this.land.warm) this.land.warm(this, false); }
    calmDown(keep) { this.glow.clear(); if (this.thief) this.thief.reset(); this.trickWas = 0; this.parryT = -9; this.whale.gone(); if (keep) this.king.snap = true; else this.king.gone();      // 清路段時頭目留著，由 boss(false) 決定牠何時走
      this.glit.clear(); this.waves.clear(); for (const q of this.shots) { q.on = q.m.visible = false; q.done = null; } }
    clear() { for (const v of this.views.values()) v.dispose(); this.views.clear(); this.prev = null; this.base = { x: 0, z: 0 }; this.calmDown(true); }

    update(dt, run, cam, focus) {
      if (this.opt.low && !this.hot) { this.hot = true; this.renderer.compile(this.scene, cam); }   // 著色器一次全部送出去編譯，比邊畫邊編快
      U.uTime.value += dt; this.dt = dt; const V = this.vel; V.v = run.v || 0; V.x = focus.dx * V.v; V.z = focus.dz * V.v; V.dx = focus.dx; V.dz = focus.dz; this.run = run; this.pet.x = run.x || 0; { const e = cam.matrixWorld.elements; this.pet.front = -(e[8] * focus.dx + e[10] * focus.dz) < -.2 ? 1 : 0; this.pet.sx = e[0]; this.pet.sz = e[2]; } this.seaside = !!(run.seg && G.ZONES[run.seg.zone].land); if (!run.won) { this.camH = cam.position.y; this.camBack = clamp(Math.hypot(cam.position.x - focus.x, cam.position.z - focus.z), 5, 9.5); } this.kingScale = 1 + .12 * clamp((1.25 - cam.aspect) / .75, 0, 1);      // 直式畫面視野高，頭目放大一點
      const c = this.cur, g = this.goal, k = 1 - Math.exp(-dt * .9);
      for (const n of ['skyA', 'skyB', 'sun', 'fog', 'deep', 'mid', 'top', 'sand', 'road']) c[n].lerp(g[n], k);
      for (const n of ['sunI', 'hemi', 'fogD', 'glow', 'cau', 'stars']) c[n] += (g[n] - c[n]) * k;
      if (this.envI !== this.goalI && Math.abs(c.sunI - g.sunI) + c.sun.r - g.sun.r < .9) { this.scene.environment = this.envs[this.goalI]; this.envI = this.goalI; }
      this.applyZone(); if (this.opt.low) this.plainMood(run);
      this.sky.position.set(0, 0, 0);
      // 影子跟著主角，對齊像素避免閃爍
      const q = 34 / this.sun.shadow.mapSize.x * 4, fx = Math.round((focus.x + focus.dx * 9) / q) * q, fz = Math.round((focus.z + focus.dz * 9) / q) * q;
      this.sun.target.position.set(fx, 0, fz); this.sun.position.set(fx, 0, fz).addScaledVector(U.uSunDir.value, 45);
      for (const v of this.views.values()) v.update(dt, run, cam);
      if (this.wave.visible) this.spray(dt);
      this.king.update(dt, run, focus.x, focus.z); this.stepShots(dt); if (this.thief) this.thief.update(dt, run); if (G.railSpray) G.railSpray(this, dt, run, focus); this.stepDrops(dt); this.stepShards(dt); this.glit.step(); this.waves.step();
      if (this.land.update) this.land.update(this, dt, run, cam);
    }
    // 輕量畫面沒有後製：狂潮的金光、慢動作的冷色、夜路的昏暗改用燈光表現
    plainMood(run) {
      const f = this.glow.k.fever, s = this.glow.k.slow, d = run.stage && run.stage.mods.includes('dark') ? 1 : 0; if (f + s + d < .02) return;
      this.sun.color.lerp(_c.set('#ffc04a'), f * .45); this.hemi.color.lerp(_c.set('#ffd98a'), f * .4).lerp(_c.set('#9db4ff'), s * .5); this.sun.intensity *= 1 + f * .25 - d * .35; this.hemi.intensity *= 1 - d * .35; if (d) { this.scene.fog.density *= 1.35; U.uFogD.value = this.scene.fog.density; }
    }
    // 浪頂被風吹起的飛沫、浪唇甩出的水珠、腳邊的水霧
    spray(dt) {
      const w = this.wave, c = Math.cos(w.rotation.y), s = Math.sin(w.rotation.y), col = this.foamC(), haze = _c.copy(U.uTop.value).lerp(WHITE, .35).clone(), r = Math.random;
      for (this.sprayT = (this.sprayT || 0) + dt * 190; this.sprayT > 1; this.sprayT--) {
        const k = r(), x = (r() * 2 - 1) * 6.2, mist = r() < .10;
        const [y, z, f, up] = k < .4 ? [16 + r() * 1.5, -1 - r() * 6, 1 + r() * 3, 1 + r() * 2.5] : k < .7 ? [7.5 + r() * 5, -10 - r(), -1 - r() * 3, r() * 1.5] : [.8 + r() * 1.6, -5.5 - r() * 2.6, -2 - r() * 3.5, 2.5 + r() * 3.5];
        this.drop(w.position.x + x * c + z * s, y, w.position.z - x * s + z * c, f * s + (r() - .5) * 2, up * (mist ? .4 : 1), f * c + (r() - .5) * 2, mist ? 1.8 + r() * 2.2 : .035 + r() ** 3 * .17, .9 + r() * .9, mist ? haze : col, mist ? .055 : .9, mist ? .6 : 7);
      }
    }
  }

  /* ───────────────────────── 一段路 ───────────────────────── */
  class SegView {
    constructor(w, seg) {
      this.w = w; this.seg = seg; this.g = new T.Group(); this.own = []; this.obs = new Map(); this.items = []; this.live = []; this.walls = [];
      this.R = G.rng(seed(seg.seed)); this.zone = G.ZONES[seg.zone].id;
      const land = this.land = G.ZONES[seg.zone].land && w.land.build;          // 沙灘區：沒有水牆、海床和魚，由 beach.js 接手
      this.place(); this.g.rotation.y = seg.yaw;
      this.first = seg.id === 0;
      this.s0 = this.first ? -18 : W; this.s1 = seg.len - W;
      this.ground(); if (land) land(this); else { this.seabed(); this.water(); } this.corner(); this.decor(); if (!land) this.swim();
      for (const o of seg.obs) this.obstacle(o);
      this.pads = seg.pads.map(p => this.pad(p)); this.rails = (G.RailView && seg.rails || []).map(r => new G.RailView(this, r, seg.pads.find(p => p.rail === r))); if (seg.goal) this.finish(seg.goal);
      this.pearls();
      w.scene.add(this.g);
    }
    place() { this.g.position.set(this.seg.ox - this.w.base.x, 0, this.seg.oz - this.w.base.z); this.g.updateMatrixWorld(true); }
    mesh(geo, mat, o = {}) {
      const m = new T.Mesh(geo, mat); if (o.p) m.position.set(...o.p); if (o.r) m.rotation.set(...o.r); if (o.s) Array.isArray(o.s) ? m.scale.set(...o.s) : m.scale.setScalar(o.s);
      if (m.castShadow = !!o.cast) if (mat.side === T.DoubleSide) m.customDepthMaterial = this.w.depth2; m.receiveShadow = !!o.recv; if (o.order) m.renderOrder = o.order; if (o.own) this.own.push(geo); (o.to || this.g).add(m); return m;
    }
    // 局部座標 → 世界座標（已扣掉原點偏移）
    at(x, y, s) { return [this.seg.wx(x, s) - this.w.base.x, y, this.seg.wz(x, s) - this.w.base.z]; }

    /* 路面、沙岸、斷路 */
    ground() {
      const { seg, s0, s1, w } = this, road = strip(), sand = strip(), foam = strip();
      const cuts = [...new Set([s0, s1, ...seg.gaps.flatMap(g => [g.s0, g.s1])])].sort((a, b) => a - b);
      const X = [-4, -3.6, -1.2, 1.2, 3.6, 4];
      const hill = this.hill = (ax, s, sd) => { const k = smooth(3.95, 6.9, ax) * Math.min(this.first ? 1 : smooth(s0, s0 + 4, s), smooth(s1, s1 - 4, s)); return k * .62 + k * .3 * G.models.lump(s * .32, sd * 3, ax * .7) - .015 * Math.min(1, k * 9); };
      for (let i = 0; i < cuts.length - 1; i++) {
        const a = cuts[i], b = cuts[i + 1]; if (b - a < .01) continue;
        const here = seg.gaps.filter(g => g.s0 <= a + .01 && g.s1 >= b - .01);          // 同一排可能左右各有一個洞
        for (let c = 0; c < 5; c++) {
          if (here.some(g => c >= (g.a === 0 ? 0 : g.a + 1) && c <= (g.b === 2 ? 4 : g.b + 1))) continue;
          road.quad([X[c], 0, -a], [X[c + 1], 0, -a], [X[c], 0, -b], [X[c + 1], 0, -b], [(X[c] + 4) / 8, a / 7.2], [(X[c + 1] + 4) / 8, a / 7.2], [(X[c] + 4) / 8, b / 7.2], [(X[c + 1] + 4) / 8, b / 7.2]);
        }
        if (here.some(g => g.full)) continue;
        const n = Math.max(1, Math.ceil((b - a) / 2)), ax = [3.95, 4.5, 5.2, 6.0, 6.5];
        for (const sd of [-1, 1]) for (let j = 0; j < n; j++) for (let k = 0; k < 4; k++) {
          const p = a + (b - a) * j / n, q = a + (b - a) * (j + 1) / n, l = sd < 0 ? ax[k + 1] : ax[k], r = sd < 0 ? ax[k] : ax[k + 1];
          const v = (x, s) => [[sd * x, hill(x, s, sd), -s], [sd * x * .16, s * .16]];
          const [A, B, D, E] = [v(l, p), v(r, p), v(l, q), v(r, q)]; sand.quad(A[0], B[0], D[0], E[0], A[1], B[1], D[1], E[1]);
        }
        if (!this.land) this.swash(foam, a, b);
      }
      // 外側的牆會繞過轉角廣場，浪花也要跟過去
      if (!this.land) for (const sd of [-1, 1]) { if (!this.first && seg.inDir !== sd) this.swash(foam, seg.fork ? 0 : -W, W, sd); if (seg.exits.length === 1 && seg.exits[0].dir !== sd) this.swash(foam, s1, seg.len + W, sd); }
      const L = w.land; if (!this.land) this.mesh(foam.done(), w.sea.swash, { own: true, order: 1 });
      this.mesh(road.done(), this.land && L.road && L.road[this.zone] || w.mats.road, { recv: true, own: true });
      this.mesh(sand.done(true), this.land && L.sand || w.mats.sand, { recv: true, own: true });

      if (seg.gaps.length) {
        const flags = [], warn = strip();
        for (const g of seg.gaps) {
          const r0 = g.a === 0 ? -4 : X[g.a + 1], r1 = g.b === 2 ? 4 : X[g.b + 2], x0 = g.full ? -W - .5 : r0, x1 = g.full ? W + .5 : r1, L = g.s1 - g.s0;
          this.mesh(w.geo.box, w.sea.gap, { p: [(x0 + x1) / 2, -3.0, -(g.s0 + g.s1) / 2], s: [x1 - x0, 6, L] });
          // 近端是微微翹起的黃白斜坡（低鏡頭也看得到），對岸是一條細邊
          const y = .2, n = -g.s0, q = (a, b, c, d) => warn.quad(a, b, c, d, [a[0], (a[2] - n) < .4 ? 1 : 0], [b[0], (b[2] - n) < .4 ? 1 : 0], [c[0], 1], [d[0], 1]);
          q([r0, .01, n + .8], [r1, .01, n + .8], [r0, y, n], [r1, y, n]); q([r1, y, n], [r0, y, n], [r1, -.02, n], [r0, -.02, n]);
          for (const x of [r0, r1]) q([x, .0, n + .8], [x, .01, n + .8], [x, .0, n], [x, y, n]);
          warn.quad([r0, .015, -g.s1], [r1, .015, -g.s1], [r0, .015, -g.s1 - .3], [r1, .015, -g.s1 - .3], [r0, .7], [r1, .7], [r0, .3], [r1, .3]);
          if (g.full) for (const sd of [-1, 1]) flags.push(compose(sd * 4.5, this.hill(4.5, g.s0 - .5, sd), n + .5, 0, sd * .5, 0, 1).clone());
        }
        this.inst(w.models.buoy, w.mats.matte, flags, { cast: true }); this.mesh(warn.done(), w.sea.warn, { own: true });
      }
    }

    // 牆後面的海床：透過水牆看得到，轉角內側也不會露出空洞
    seabed() {
      const q = strip(), { seg, s0, s1 } = this, D = 9, fork = seg.exits.length > 1, ax = [6.42, 7.4, 10.5, W + D], land = s => smooth(s0 - .5, s0 + .5, s) * smooth(s1 + .5, s1 - .5, s);
      const yy = (k, x, s, sd) => k === 0 ? this.hill(6.42, clamp(s, s0, s1), sd) * land(s) - .03 : .62 + (x - 7.4) * .13 + .5 * G.models.lump(s * .21, sd * 4, x * .5) * smooth(7.3, 9, x);
      for (const sd of [-1, 1]) {
        const in0 = !this.first && seg.inDir === sd, in1 = fork || seg.exits[0].dir === sd;
        const a = this.first ? -70 : in0 ? W : seg.fork ? 0 : -W - D, b = in1 ? seg.len - W : seg.len + W + D;
        const S = [...new Set([a, b, ...[s0 - .5, s0 + .5, s1 - .5, s1 + .5].filter(s => s > a && s < b)])].sort((m, n) => m - n), cut = S.flatMap((s, i) => { const e = S[i + 1]; if (e === undefined) return [s]; const n = Math.ceil((e - s) / 4); return Array.from({ length: n }, (_, j) => s + (e - s) * j / n); });
        for (let j = 0; j < cut.length - 1; j++) for (let k = 0; k < 3; k++) {
          const K = sd < 0 ? [k + 1, k] : [k, k + 1], v = (i, s) => { const x = i ? ax[i] : 6.05 + .37 * land(s); if (in0) s = Math.max(s, x); if (in1) s = Math.min(s, seg.len - x); return [      // 內側轉角沿對角線收邊，兩段剛好接上
            [sd * x, yy(i, x, s, sd), -s], [clamp((x - W) / D, 0, 1), s]]; };
          const [A, B, E, F] = [v(K[0], cut[j]), v(K[1], cut[j]), v(K[0], cut[j + 1]), v(K[1], cut[j + 1])]; q.quad(A[0], B[0], E[0], F[0], A[1], B[1], E[1], F[1]);
        }
      }
      this.mesh(q.done(), this.w.sea.bed, { own: true });
    }
    swash(q, a, b, only) {
      const ax = [4.7, 5.5, 6.2, 6.9], n = Math.max(1, Math.ceil((b - a) / 2)), off = this.seg.seed % 97;
      for (const sd of only ? [only] : [-1, 1]) for (let j = 0; j < n; j++) for (let k = 0; k < 3; k++) {
        const s = [a + (b - a) * j / n, a + (b - a) * (j + 1) / n], x = sd < 0 ? [ax[k + 1], ax[k]] : [ax[k], ax[k + 1]];
        const flat = s[0] < this.s0 - .01 || s[1] > this.s1 + .01, v = (x, s) => [[sd * x, (flat ? 0 : this.hill(x, s, sd)) + .03, -s], [(x - 4.7) / 2.2, s + off + sd * 40]];
        const [A, B, D, E] = [v(x[0], s[0]), v(x[1], s[0]), v(x[0], s[1]), v(x[1], s[1])]; q.quad(A[0], B[0], D[0], E[0], A[1], B[1], D[1], E[1]);
      }
    }

    inst(geo, mat, list, o = {}) {
      if (!list.length) return null;
      const m = new T.InstancedMesh(geo, mat, list.length); list.forEach((x, i) => m.setMatrixAt(i, x));
      m.castShadow = !!o.cast; m.receiveShadow = !!o.recv; m.computeBoundingSphere(); this.g.add(m); this.live.push(m); return m;
    }

    /* 水牆與背後的深海 */
    water() {
      const { seg, w } = this, D = 8.5, x = seg.exits, fork = x.length > 1, off = seg.seed % 300;
      for (const sd of [-1, 1]) {
        const inner0 = !this.first && seg.inDir === sd, outer0 = !this.first && !inner0, inner1 = fork || x[0].dir === sd;
        const a = this.first ? -46 : inner0 ? W : seg.fork ? 0 : -W - 1.6, b = inner1 ? seg.len - W : seg.len + W + 1.6;
        const m = this.mesh(G.sea.wallGeo(sd, a, b, off + sd * 50, inner0, inner1, outer0 && seg.fork), w.sea.wall, { own: true, order: 2 });
        this.walls.push({ m, x: sd * W, a, b });
        const da = this.first ? -70 : inner0 ? W + D : seg.fork ? 0 : -W - D, db = inner1 ? seg.len - W - D : seg.len + W + D;
        this.mesh(G.sea.deepGeo(sd, da, db, off + sd * 50, inner0, inner1), w.sea.deep, { own: true });
      }
      // 斜射光束
      const q = strip(), n = Math.round(seg.len / 13), sun = U.uSunDir.value.clone().applyAxisAngle(new T.Vector3(0, 1, 0), -seg.yaw), R = this.R;
      for (let i = 0; i < n; i++) {
        const s = this.s0 + (i + R()) / n * (this.s1 - this.s0), x0 = (R() - .5) * 11, wd = 1.1 + R() * 2.2, h = 15, bx = x0, tx = x0 + sun.x / sun.y * h, tz = sun.z / sun.y * h, hor = Math.abs(sun.x) > Math.abs(sun.z) ? [0, 1] : [1, 0];
        const u = i * 3; if (this.first && s < 8) continue;                       // 起點留給大浪，光束插進浪裡會有硬邊
        q.quad([bx, 0, -s], [bx + hor[0] * wd, 0, -s + hor[1] * wd], [tx, h, -s + tz], [tx + hor[0] * wd, h, -s + tz + hor[1] * wd], [u, 0], [u + .999, 0], [u, 1], [u + .999, 1]);
      }
      this.mesh(q.done(), w.sea.rays, { own: true, order: 6 });
    }

    /* 轉角：瓷盤廣場、地上箭頭、指示牌 */
    corner() {
      const { seg, w } = this, L = seg.len, dirs = seg.exits.map(e => e.dir);
      this.mesh(w.geo.plaza, w.mats.plaza, { p: [0, 0, -L], r: [-Math.PI / 2, 0, 0], recv: true });
      // 標線要整排落在「可以轉彎」的範圍內（離轉角 18 公尺以內）
      const q = strip(), n = dirs.length > 1 ? 2 : 3, len = 4.9;
      for (let k = 0; k < 2; k++) for (const d of dirs) {
        const s = L - W - .7 - k * (len + .9), x0 = dirs.length > 1 ? .55 : -3.45, x1 = 3.45, X = d > 0 ? [x0, x1] : [-x1, -x0];
        q.quad([X[0], .02, -(s - len)], [X[1], .02, -(s - len)], [X[0], .02, -s], [X[1], .02, -s], ...[[0, 0], [n, 0], [0, 1], [n, 1]].map(([u, v]) => [d > 0 ? u : n - u, v]));
      }
      this.mesh(q.done(), w.sea.arrow, { own: true, order: 1 });
      for (const e of seg.exits) for (let k = 0; k < (dirs.length > 1 ? 2 : 3); k++) {
        const x = dirs.length > 1 ? e.dir * (1.5 + k * 2.1) : e.dir * (-2.4 + k * 2.4), z = -(L + W - 1.35);
        this.mesh(w.models.post, w.mats.matte, { p: [x, 0, z], cast: true });
        this.mesh(w.geo.board, w.mats.chevron, { p: [x, 2.0, z + .05], r: [0, 0, e.dir < 0 ? Math.PI : 0], cast: true });
      }
      if (dirs.length > 1) for (const e of seg.exits) { // 岔路預告：哪邊珍珠多、哪邊有殼
        const o = new T.Group(); this.g.add(o); o.position.set(e.dir * 2.6, 4.1, -(L + W - 1.5));
        const bub = new T.Mesh(w.geo.bubble, w.sea.bubble); bub.renderOrder = 6; o.add(bub);
        if (e.rich) for (const [x, y] of [[-.3, -.2], [.3, -.2], [0, .28]]) { const p = new T.Mesh(w.geo.pearl, w.mats.pearl); p.position.set(x, y, 0); p.scale.setScalar(1.5); o.add(p); }
        else { const it = e.seg && e.seg.items.find(i => i.kind === 'shell'); const sh = (w.shells[it ? it.type : 'teapot'] || w.shells.teapot).clone(); sh.scale.setScalar(.75); o.add(sh); }
        this.live.push({ tick: t => { o.position.y = 4.1 + Math.sin(t * 2 + e.dir) * .15; o.rotation.y = Math.sin(t * .9 + e.dir) * .5; } });
      }
    }

    /* 沿路的珊瑚、海草、頭頂的大型佈景 */
    decor() {
      const { w, R, seg } = this, D = DECOR[this.zone] || DECOR.reef, sets = {}, total = D.side.reduce((a, d) => a + d[1], 0), lo = w.opt.low ? .55 : 1;
      const cutAt = s => seg.gaps.some(g => g.full && s > g.s0 - .8 && s < g.s1 + .8) || seg.obs.some(o => o.type.startsWith('jet') && s > o.s0 - 2.4 && s < o.s1 + 1);
      const tall = { kelp: 1, fan: 1, coralB: 1, icespike: 1, frostkelp: 1, glowcrystal: 1, bigshroom: 1, smoker: 1, basalt: 1, redpost: 1, stonelamp: 1 };
      for (const sd of [-1, 1]) for (let s = this.first ? .5 : this.s0 + 1; s < this.s1 - .6; s += (.42 + R() * .62) / (D.n * lo)) {
        if (cutAt(s) || seg.goal && Math.abs(s - seg.goal) < 1.1) continue;
        let r = R() * total, d = D.side[0]; for (const q of D.side) if ((r -= q[1]) <= 0) { d = q; break; }
        if (this.first && sd > 0 && s > 9 && s < 27 && (tall[d[0]] || d[0] === 'jar' || d[0] === 'tubes')) continue;     // 起跑時鏡頭從右側繞過去，不要被高的東西擋住
        // 高的靠牆、矮的靠路，前後錯開
        const back = tall[d[0]] || R() < .45, ax = back ? 5.3 + R() * .75 : 4.5 + R() * .75, sc = (d[2] + R() * (d[3] - d[2])) * (back ? 1.12 : .8);
        (sets[d[0]] = sets[d[0]] || []).push(compose(sd * ax, this.hill(ax, s, sd) - .05, -s, (R() - .5) * .2, d[0] === 'fan' ? sd * .5 + (R() - .5) : R() * TAU, -sd * R() * .16, sc).clone());
      }
      for (const k in sets) this.inst(w.models.decor[k], w.mats.matte, sets[k], { recv: true, cast: !w.opt.phone && (k === 'barrel' || k === 'jar' || k === 'stones') });
      this.over = seg.goal ? [seg.goal] : []; this.tops = [];                                    // tops：騎鯨魚時要讓開的大型佈景
      const top = (k, m) => this.tops.push({ m, y: m.position.y, s: -m.position.z, d: /lantern|web|vine/.test(k) ? 13 : -15, k: 0 });
      let s = this.s0 + (this.first ? 46 : 16) + R() * 14; if (w.bossy) s = 1e9;                    // 頭目關頭頂留空給章魚王
      while (s < this.s1 - 8) {
        const rl = (seg.rails || []).find(r => s > r.s0 - 12 && s < r.s1 + 14); if (rl) { s = rl.s1 + 14; continue; }                                              // 滑軌上空也留白，鏡頭才不會撞進拱門
        if (seg.goal && s > seg.goal - 26 && s < seg.goal + 46) { s = seg.goal + 46; continue; }          // 終點拱門前後也留空，遠遠就看得到
        const k = D.over[R() * D.over.length | 0];
        if (k === 'cage') { for (let i = 0; i < 4; i++) if (s + i * 4.2 < this.s1 - 3) top(k, this.mesh(w.models.decor.cage, w.mats.matte, { p: [0, 0, -(s + i * 4.2)], r: [0, R() < .5 ? Math.PI : 0, (R() - .5) * .05], s: 1 - i * .02, cast: !w.opt.phone, recv: true })); this.over.push(s + 6.3); s += 16; }
        else if (!cutAt(s)) this.over.push(s), top(k, this.mesh(w.models.decor[k], w.mats.matte, { p: [0, k === 'lantern' ? 1.6 : 0, -s], r: [0, k === 'wreck' ? 0 : R() < .5 ? Math.PI : 0, 0], cast: !w.opt.phone && k !== 'lantern', recv: k === 'arch' }));
        s += (k === 'lantern' ? 14 : 34) + R() * 24;
      }
    }

    /* 牆裡的魚、大型生物、偶爾跳過頭頂的鯨魚 */
    swim() {
      const { w, R, seg } = this, D = DECOR[this.zone] || DECOR.reef, len = this.s1 - this.s0, n = Math.round(len * (w.opt.low ? .5 : 1.1));
      const g = new T.InstancedBufferGeometry(); for (const k of ['position', 'normal', 'color']) g.setAttribute(k, w.models.fish.attributes[k]);
      const A = new Float32Array(n * 4), B = new Float32Array(n * 4), K = new Float32Array(n * 3); let i = 0;
      while (i < n) { // 一群一群地游
        const m = Math.min(n - i, 3 + (R() * 9 | 0)), s0 = R() * len, y0 = 1.6 + R() * 8.5, d0 = .9 + R() * 5, sp = (R() < .5 ? -1 : 1) * (1 + R() * 2.6), sd = R() < .5 ? -1 : 1, col = C3(D.fish[R() * D.fish.length | 0]), sz = .35 + R() * R() * 1.0;
        for (let k = 0; k < m; k++, i++) { A.set([s0 + (R() - .5) * 5, y0 + (R() - .5) * 2, d0 + R() * 1.6, sz * (.8 + R() * .4)], i * 4); B.set([sp * (.93 + R() * .14), R() * TAU, this.zone === 'night' ? 1.1 : .15, sd], i * 4); K.set([col.r, col.g, col.b], i * 3); }
      }
      g.setAttribute('aA', new T.InstancedBufferAttribute(A, 4)); g.setAttribute('aB', new T.InstancedBufferAttribute(B, 4)); g.setAttribute('aC', new T.InstancedBufferAttribute(K, 3)); g.instanceCount = n;
      g.boundingSphere = new T.Sphere(new T.Vector3(0, 6, -len / 2), len / 2 + 22);
      const m = w.sea.fish.clone(); Object.assign(m.uniforms, U); m.uniforms.uLen = { value: len }; m.uniforms.uNoise = U.uNoise;
      const f = this.mesh(g, m, { p: [0, 0, -this.s0], own: true }); this.own.push(m);

      const beast = (kind, id, inn) => { const mt = w.sea.beast.clone(); Object.assign(mt.uniforms, U); mt.uniforms.uKind = { value: id }; mt.uniforms.uIn = { value: inn }; this.own.push(mt); return this.mesh(w.models[kind], mt); };
      const ID = { whale: 1, manta: 2, turtle: 3 };
      if (R() < .75 && !this.first || this.first) {
        const k = this.first ? 'turtle' : D.beasts[R() * D.beasts.length | 0], sd = R() < .5 ? -1 : 1, depth = k === 'whale' ? 4.6 : 2.6, y = 3.5 + R() * 4.5, b = beast(k, ID[k], k === 'whale' ? .34 : .22), v = 2.5 + R() * 2.5;
        let s = this.s0 + len * (.25 + R() * .3); b.scale.setScalar(k === 'whale' ? 1.0 : 1.15); b.rotation.y = -sd * .08;
        this.live.push({ tick: (t, dt) => { s += v * dt; b.position.set(sd * (W + depth), y + Math.sin(t * .5) * .8, -s); b.rotation.z = Math.sin(t * .6) * .12; } });
      }
      const spots = []; for (let s = this.s0 + 48; s < this.s1 - 12; s += 3) if (!(seg.rails || []).some(r => s > r.s0 - 10 && s < r.s1 + 10) && this.over.every(q => Math.abs(q - s) > (this.zone === 'bone' ? 12 : 8))) spots.push(s);   // 不要從石拱或燈籠中間穿過去
      if (!this.first && !w.bossy && spots.length && R() < (this.zone === 'bone' ? .3 : .42)) {
        const at = spots[R() * spots.length | 0], b = beast('whale', 1, 0), sd = R() < .5 ? -1 : 1; b.visible = false; b.castShadow = !w.opt.phone; b.customDepthMaterial = w.depth2; b.rotation.order = 'YXZ'; b.scale.setScalar(.92);
        let t0 = -1;
        this.leap = { tick: (t, dt, run) => {
          if (t0 < 0) { if (run.seg === seg && !w.whale.on && run.s > at - run.v * 2.9 - 6) { t0 = 0; b.visible = true; w.onLeap && w.onLeap(); } else return; }
          const p0 = t0 / 2.7; t0 += dt; const p = t0 / 2.7; if (p > 1) { b.visible = false; return; }
          const x = -sd * (W + 8.5) + sd * (2 * W + 17) * p, y = -1.5 + 4 * 12.2 * p * (1 - p), vy = 4 * 12.2 * (1 - 2 * p), vx = 2 * W + 17;
          b.position.set(x, y, -at); b.rotation.set(Math.atan2(vy, vx), -sd * Math.PI / 2, 0);
          const cross = q => (p0 < q && p >= q), e = 8.5 / (2 * W + 17);
          for (const q of [e, 1 - e]) if (cross(q) || cross(q + .14)) { const [X, Y, Z] = this.at(-sd * (W - .3) * (q < .5 ? 1 : -1), y, at); w.burst(X, Y, Z, { n: 70, v: 7, up: 7, size: .26, life: 1.3, spread: 1.6 }); w.burst(X, Y, Z, { n: 7, v: 3, up: 2, size: 2.6, life: 1.1, spread: 1.5, a: .4, grav: 4 }); w.onSplash && w.onSplash(); }
          if (p > .2 && p < .85) { const [X, Y, Z] = this.at(x + (Math.random() - .5) * 5, y - 1.3, at + (Math.random() - .5) * 3); w.burst(X, Y, Z, { n: 2, v: .8, up: -1, size: .16, life: 1.2 }); }
        } }; this.live.push(this.leap);
      }
      void f;
    }

    /* 障礙物 */
    obstacle(o) {
      const { w } = this, M = w.models, mt = w.mats, x = (o.x0 + o.x1) / 2, s = (o.s0 + o.s1) / 2, g = new T.Group(), n = o.b - o.a + 1;
      g.position.set(x, 0, -s); this.g.add(g); this.obs.set(o, g);
      const add = (geo, mat, q = {}) => this.mesh(geo, mat, { cast: true, recv: true, to: g, ...q }), pick = a => a[o.r * a.length | 0], face = o.r < .5 ? 0 : Math.PI;
      switch (o.type) {
        case 'coral': case 'crate': case 'anchor': case 'rock': case 'skull': case 'urchin': add(pick(M[o.type] || M.bones), mt.matte, { r: [0, o.type === 'anchor' ? (o.r - .5) * .7 : o.type === 'rock' ? (o.r - .5) * .4 : 0, o.type === 'anchor' ? (o.r - .5) * .22 : 0] }); break;
        case 'column': add(M.column[n - 1], mt.glaze, { r: [0, (o.r - .5) * .06 + face, 0] }); break;
        case 'vase': add(M.vase[0], mt.vase, { r: [0, o.r * TAU, (o.r - .5) * .14] }); add(M.vaseBase[0], mt.matte); break;
        case 'hull': add(M.hull[0], mt.matte); break;
        case 'beam': add(M.beam[0], mt.matte); add(M.board[0], mt.board); break;
        case 'ribs': add(M.ribs[0], mt.matte); break;
        case 'jelly': { const j = add(M.jelly, w.sea.jelly, { order: 3, recv: false }); g.tick = t => { j.position.y = Math.sin(t * 2.2 + o.r * 9) * .06; j.rotation.y = t * .3 + o.r * 6; }; break; }
        case 'roller': { const r = add(M.roller[0], mt.matte, { p: [0, .62, 0] }); r.scale.setScalar(1.05); g.tick = (t, dt, run) => { const ox = run.seg === this.seg ? run.obX(o) : o.from * 7; g.position.x = x + ox; r.rotation.z = -ox / .6; g.position.y = Math.abs(Math.sin(ox * 1.4)) * .14; }; break; }
        case 'jetlow': case 'jethigh': {
          const low = o.type === 'jetlow', y = low ? .42 : 1.71, own = m => { m = m.clone(); Object.assign(m.uniforms, U, { uOn, uLow: { value: low ? 1 : 0 } }); this.own.push(m); return m; }, uOn = { value: 0 };
          add(low ? M.spout : M.gate, mt.matte);
          const j = this.mesh(w.geo.jet, own(w.sea.jet), { p: [0, y, 0], r: [0, 0, face ? Math.PI / 2 : -Math.PI / 2], s: low ? [.86, 1, 1.15] : [1.04, 1, 1], to: g, order: 3 });
          const f = this.mesh(w.geo.floor, own(w.sea.jetfloor), { p: [0, .03, 0], r: [0, face, 0], s: [1, 1, low ? 2.7 : 1.7], to: g, order: 1.2 });
          let on = 0, seen = 0; g.tick = (t, dt, run) => {
            const d = run.seg === this.seg ? s - run.s : 99, tm = d / Math.max(8, run.v);
            on = tm < 1.9 ? Math.min(1.1, on + dt * 2.6) : 0; uOn.value = on; j.visible = on > .01 || seen++ < 2; if (low) f.visible = j.visible;    // 剛建好先畫兩格，讓顯示卡把著色器編好
            if (on > .1 && d > -3 && Math.random() < dt * (low ? 60 : 26)) { const [X, Y, Z] = this.at(x + (Math.random() - .5) * 8 * Math.min(1, on), low ? .5 : 1.3, s + (Math.random() - .5) * .9); w.burst(X, Y, Z, low ? { n: 3, v: 1.5, up: 3.4, size: .2, life: .5, spread: .3 } : { n: 2, v: .5, up: -.3, size: .11, life: .5, spread: .2 }); }
          }; break;
        }
        case 'flyfish': { // 兩邊輪流跳出來、一直不斷的魚流，整個路寬都是魚
          const N = 28, H = N / 2, T0 = 1.15, X = W + .8, im = new T.InstancedMesh(M.flyfish, mt.glazeDS, N), sh = new T.InstancedMesh(w.geo.blob, w.sea.blob, N);
          im.frustumCulled = sh.frustumCulled = false; sh.renderOrder = 1.2; g.add(im, sh); this.live.push(im, sh);
          const fish = Array.from({ length: N }, (_, i) => ({ d: i & 1 ? 1 : -1, p: (i >> 1) / H + (i & 1) * .5 / H, z: ((i * 7) % 5 - 2) * .27, y: 1.5 + ((i * 5) % 7) / 6 * .62, n: -1 })), hide = _m.clone().makeScale(0, 0, 0);
          for (let i = 0; i < N; i++) im.setColorAt(i, _c.set(this.zone === 'night' ? '#ffffff' : i % 3 ? '#5b93ff' : '#8fc4ff'));   // 淺色路面上要夠深才看得到
          let t0 = -1, end = 1e9; g.tick = (t, dt, run) => {
            const d = run.seg === this.seg ? s - run.s : 99; if (t0 < 0 && d > 0 && d / Math.max(8, run.v) < 1.75) t0 = t; if (t0 >= 0 && end > 1e8 && d < -4) end = t;
            fish.forEach((q, i) => {
              const a = t0 < 0 ? -1 : (t - t0) / T0 - q.p, n = Math.floor(a), u = a - n; if (n < 0 || t0 + (n + q.p) * T0 > end) { im.setMatrixAt(i, hide); sh.setMatrixAt(i, hide); return; }
              const fx = q.d * (u * 2 - 1) * X, y = q.y + Math.sin(u * Math.PI) * .42;
              im.setMatrixAt(i, compose(fx, y, q.z, Math.cos(u * Math.PI) * .22, -q.d * Math.PI / 2, Math.sin(t * 26 + i * 1.7) * .22, 1.32, 'YXZ')); sh.setMatrixAt(i, compose(fx, .04, q.z, 0, 0, 0, [2, 1, .95]));
              if (n !== q.n) { q.n = n; const [A, B, Z] = this.at(-q.d * (W - .3), y, s + q.z); w.burst(A, B, Z, { n: 4, v: 2, up: 2.2, size: .2 }); }
            });
            im.instanceMatrix.needsUpdate = sh.instanceMatrix.needsUpdate = true;
          }; g.tick(0, 0, { seg: null, v: 9 }); break;
        }
        default: { const f = G.OB_VIEW && G.OB_VIEW[o.type]; if (f) f({ view: this, w, o, g, x, s, add, pick, face }); }   // 新障礙物各自登記畫法
      }
    }
    // 被撞碎
    smash(o) {
      const g = this.obs.get(o); if (!g) return; this.g.remove(g); this.obs.delete(o);
      if (o.type === 'bomb' && this.w.run && this.w.run.events.some(e => e.t === 'parry' && e.o === o)) { this.w.parryT = U.uTime.value; return; }     // 被踩回去的炸彈是飛走，不是碎掉
      const [x, , z] = this.at(g.position.x, 0, -g.position.z), n = o.k === 'X' || o.k === 'L' ? 16 : 10;
      this.w.shatter(x, .8, z, G.models.shardColors[o.type] || G.models.shardColors.bones, n, this.seg.dx * 7, this.seg.dz * 7, o.k === 'X' ? 1.5 : 1);
      this.w.burst(x, .8, z, { n: 16, v: 5, up: 5, size: .3, life: .6, spread: .8, col: '#e8d6aa' });
      if (this.w.glow.k.fever > .3) { const w = this.w, v = w.vel; for (let i = 0; i < 6; i++) { const a = Math.random() * TAU; w.spark(1, x, 1, z, Math.cos(a) * 6 + v.x, 3 + Math.random() * 5, Math.sin(a) * 6 + v.z, .5 + Math.random() * .5, .5, SPARK, 6, 1); } }     // 狂潮中撞碎的多一把金星
    }

    /* 珍珠：小的、大的各一批實例。跑到一半會變多（狂潮、過關），所以先留空位，不夠再換大的一批 */
    pearls() { this.pr = []; this.pool = [0, 1].map(big => ({ big, m: null, n: 0 })); this.addPearls(false); }
    addPearls(pop) {
      const list = this.seg.pearls, i0 = this.pr.length, need = [0, 0]; for (let i = i0; i < list.length; i++) if (!list[i].got) need[list[i].big ? 1 : 0]++;
      this.pool.forEach((q, big) => { if (need[big]) this.room(q, q.n + need[big]); });
      const t = U.uTime.value, s0 = i0 < list.length ? list[i0].s : 0;
      for (let i = i0; i < list.length; i++) {
        const p = list[i], q = this.pool[p.big ? 1 : 0], e = { p, q, k: q.n, t0: pop ? t + (p.s - s0) * .008 : 0, on: !p.got }; this.pr.push(e); if (p.got) continue; q.n++; q.m.count = q.n;
        q.m.setMatrixAt(e.k, pop ? HIDE : p.big ? compose(p.x, p.y + .1, -p.s, 0, 0, 0, 2.2) : _m.makeTranslation(p.x, p.y, -p.s)); q.m.instanceMatrix.needsUpdate = true;
      }
    }
    room(q, n) {
      const old = q.m; if (old && old.instanceMatrix.count >= n) return;
      const w = this.w, m = q.m = new T.InstancedMesh(w.geo.pearl, q.big ? w.mats.pearlBig : w.mats.pearl, n + (q.big ? 8 : 64)); m.castShadow = !w.opt.phone; m.count = q.n; m.boundingSphere = new T.Sphere(new T.Vector3(0, 2, -this.seg.len / 2), this.seg.len / 2 + 9);
      if (old) { m.instanceMatrix.array.set(old.instanceMatrix.array.subarray(0, q.n * 16)); this.g.remove(old); old.dispose(); this.live.splice(this.live.indexOf(old), 1); } this.g.add(m); this.live.push(m);
    }
    stepPearls(t, dt, run, near) {
      if (this.pr.length < this.seg.pearls.length) this.addPearls(true);
      for (const e of this.pr) {
        if (!e.on) continue; const p = e.p, big = e.q.big; let m = null;
        if (p.got) { e.on = false; m = HIDE; }
        else if (p.pull && near) { const k = clamp(p.pull / .26, 0, 1), f = k * k, sc = big ? 2.2 - f * 1.2 : 1; m = compose(p.x + (run.x - p.x) * f, p.y + (run.y + .8 - p.y) * f, -(p.s + (run.s - p.s) * f), 0, 0, 0, sc); e.t0 = 0; }
        else if (e.t0) { // 剛出現的：從地上彈起來，超過一點再縮回來
          const u = (t - e.t0) / .34; if (u < 0) continue; const k = Math.min(1, u), q = k - 1, sc = 1 + 2.7 * q * q * q + 1.7 * q * q; m = compose(p.x, p.y + Math.sin(k * Math.PI) * .75 - .4 * (1 - k), -p.s, 0, 0, 0, Math.max(0, sc) * (big ? 2.2 : 1)); if (u >= 1) e.t0 = 0;
        } else if (near && (big || p.y > 2.4) && p.s < run.s - .6) { const q = (run.s - .6 - p.s) / 2.4; m = q > 1 ? HIDE : compose(p.x, p.y, -p.s, 0, 0, 0, (big ? 2.2 : 1) * (1 - q)); if (q > 1) e.on = false;      // 漏掉的從鏡頭旁飛過時縮小，不會變成一顆大球擋住畫面
        } else if (big) { const d = p.s - run.s; if (near ? d > -4 && d < 70 : p.s < 60) { m = compose(p.x, p.y + .12 + Math.sin(t * 2.4 + p.s) * .13, -p.s, 0, 0, 0, 2.2 + Math.sin(t * 5 + p.s) * .10); if (d < 45 && Math.random() < dt * 2.5) { const [X, Y, Z] = this.at(p.x + (Math.random() - .5) * .8, p.y + (Math.random() - .3) * .8, p.s - .3); this.w.spark(1, X, Y, Z, 0, .4, 0, .6, .45, SPARK); } } }
        if (m) { e.q.m.setMatrixAt(e.k, m); e.q.m.instanceMatrix.needsUpdate = true; }
      }
    }

    /* 撿得到的東西。殼包在泡泡裡；道具、字、寶箱、砲彈各有自己的輪廓，加上光柱和地上的光圈 */
    item(it) {
      const w = this.w, g = new T.Group(), shell = !it.kind || it.kind === 'shell', v = { it, g, shell, a: 0 }; this.g.add(g); this.items.push(v);
      if (shell) {
        g.position.set(it.x, it.y + .15, -it.s); const sh = v.sh = (w.shells[it.type] || w.shells.teapot).clone(); sh.scale.setScalar(.92); g.add(sh);
        const b = new T.Mesh(w.geo.bubble, w.sea.pick), ring = v.ring = new T.Mesh(w.geo.blob, w.sea.ring); b.renderOrder = 6; ring.renderOrder = 1.1; ring.scale.set(2.5, 1, 4.6); g.add(b, ring); return;
      }
      g.position.set(it.x, 0, -it.s); v.sh = this.mesh(w.kit[it.type] || w.kit[it.kind] || w.kit.star, w.mats.fx, { to: g, cast: true }); v.beam = this.mesh(w.kitGeo.beam, w.shine.beam[it.type] || w.shine.beam[it.kind] || w.shine.beam.letter, { to: g, order: 5 });
    }
    stepItem(v, t, dt, run, near) {
      const it = v.it, w = this.w, g = v.g, sh = v.sh;
      if (it.got) { if (g.visible) { g.visible = false; if (v.shell) { const [x, y, z] = this.at(it.x, it.y, it.s); w.burst(x, y, z, { n: 26, v: 5, up: 4, size: .22, life: .7, spread: .9 }); w.ring(x, .06, z, '#7ff5e6', 3, 0, .5); } } return; }
      v.a = Math.min(1, v.a + dt * 3); const far = near ? smooth(8, 40, it.s - run.s) : 0, k = v.a * (1.08 + .5 * far), bob = Math.sin(t * 2.4 + it.s) * .13;     // 遠的畫大一點
      if (v.shell) { g.scale.setScalar(k); g.position.y = it.y + .26 + Math.max(0, k - 1.08) * 1.3 + bob; sh.rotation.y = t * 1.5; sh.rotation.z = Math.sin(t * 1.3) * .15; v.ring.position.y = (.05 - g.position.y) / k; return; }
      const type = it.type, face = type === 'slow' || type === 'ammo', a = t + it.s; g.scale.set(k, v.a, k); sh.scale.set(1, k / Math.max(.01, v.a), 1); sh.position.y = (it.y + .30 + Math.max(0, k - 1.08) * 1.1 + bob) / Math.max(.01, v.a);
      if (it.kind === 'chest') { // 每隔一會兒就跳一下、抖一抖，像裡面有東西想出來
        const c = a % 1.3, j = c < .45 ? Math.sin(c / .45 * Math.PI) : 0; sh.position.y = .78 * k + j * .55; sh.rotation.set(0, Math.sin(a * .8) * .35, Math.sin(t * 38) * .10 * j); if (near && far < .98 && Math.random() < dt * 9) { const [X, Y, Z] = this.at(it.x + (Math.random() - .5) * 1.1, 1.2, it.s - .4); w.spark(1, X, Y, Z, (Math.random() - .5), 1.8, (Math.random() - .5), .4, .55, SPARK, 0, .5); }
      } else if (face) { sh.rotation.set(type === 'ammo' ? Math.sin(a * 2) * .2 : .12, t * (type === 'ammo' ? 2.6 : 1.7), type === 'ammo' ? 0 : Math.sin(a * 1.3) * .22); if (type === 'ammo' && near && far < .98 && Math.random() < dt * 16) { const [X, Y, Z] = this.at(it.x, sh.position.y + 1.0 * k, it.s); w.spark(3, X, Y, Z, (Math.random() - .5) * 2, 1.5, (Math.random() - .5) * 2, .3, .35, SPARK, 4, .5); } }
      else sh.rotation.set(-.06, Math.sin(a * 1.9) * (it.kind === 'letter' ? .38 : .62), Math.sin(a * 1.3) * .08);                              // 有正面的東西左右擺，不整圈轉，字一直看得到
    }

    /* 地上的機關：水母彈床、加速水流 */
    pad(p) {
      const w = this.w, g = new T.Group(), v = { p, g, q: 1, qv: 0 }; g.position.set(p.x, 0, -p.s); this.g.add(g);
      if (p.type === 'spring') { v.m = this.mesh(w.kit.spring, w.mats.fx, { to: g, cast: true, recv: true }); this.mesh(w.kitGeo.springBeam, w.shine.beam.spring, { to: g, order: 5 }); } else if (p.type === 'whale') { this.mesh(w.kit.pool, w.mats.fx, { to: g, recv: true }); v.tail = this.mesh(w.kit.whaleTail, w.mats.fx, { to: g, p: [0, -.35, .15], s: .82, cast: true }); v.tail.rotation.order = 'YXZ'; this.mesh(w.kitGeo.whaleBeam, w.shine.beam.whale, { to: g, order: 5 }); } else if (p.type === 'rail') { if (w.models.railPad) { this.mesh(w.models.railPad, w.mats.matte, { to: g, cast: true, recv: true }); v.beam = this.mesh(w.kitGeo.railBeam, w.shine.beam.rail, { to: g, order: 5 }); } } else this.mesh(w.kitGeo.surge, w.shine.surge, { to: g, order: 1.15 });
      return v;
    }
    stepPad(v, t, dt) {
      if (v.p.off) { v.g.visible = false; return; }
      if (v.beam) { if (v.p.used) { v.beam.visible = false; if (!v.hit) { v.hit = true; const [x, , z] = this.at(v.p.x, 0, v.p.s); this.w.ring(x, .3, z, '#b6ff5a', 3.6, 0, .5); } } return; }
      if (v.p.used && !v.hit) { v.hit = true; if (v.m) { v.q = .3; v.qv = 7; } const [x, , z] = this.at(v.p.x, 0, v.p.s); if (!v.tail) this.w.ring(x, .1, z, v.m ? '#ff7fb8' : '#6fe8ff', v.m ? 3.6 : 3, 0, .5); }
      if (v.tail) { // 尾巴豎出水面左右招手，旁邊冒水柱
        const d = v.p.s, a = t * 3.2 + d; v.g.scale.setScalar(v.hit ? Math.max(.001, v.g.scale.x - dt * 5) : 1 + Math.sin(t * 4) * .05); v.tail.rotation.set(-1.42 + Math.sin(a * 2) * .12, Math.sin(a) * .5, Math.sin(a) * .34); v.tail.position.y = -.35 + Math.abs(Math.sin(a)) * .22;
        if (!v.hit && Math.random() < dt * 34) { const q = Math.random() * TAU, [x, , z] = this.at(v.p.x + Math.cos(q) * .85, 0, d + Math.sin(q) * .85); this.w.drop(x, .1, z, (Math.random() - .5) * 1.2, 5 + Math.random() * 2.6, (Math.random() - .5) * 1.2, .10 + Math.random() * .12, .95, this.w.foamC(), .9, 12); } return;
      }
      if (!v.m) return; const h = Math.min(dt, .03); v.qv += ((1 - v.q) * 260 - v.qv * 7) * h; v.q = clamp(v.q + v.qv * h, .25, 1.9); const y = v.q * (1 + Math.sin(t * 3.4 + v.p.s) * .07), x = 1 / Math.sqrt(Math.max(.4, y)); v.m.scale.set(x, y, x);      // 踩下去壓扁，再晃個幾下
    }

    /* 終點拱門、格子地線、兩隻招手的大螯 */
    finish(s) {
      const w = this.w, g = this.gate = new T.Group(); g.position.set(0, 0, -s); this.g.add(g); this.mesh(w.kit.goal, w.mats.fx, { to: g, cast: !w.opt.phone, recv: true });
      const hands = [-1, 1].map(sd => { const m = this.mesh(w.kit.wave, w.mats.fx, { to: g, p: [sd * 5.35, 8.0, .2], s: [sd * 1.05, 1.05, 1.05], cast: false }); this.mesh(w.kitGeo.goalBeam, w.shine.beam.goal, { to: g, p: [sd * 5.0, 0, -.6], order: 5 }); return m; });
      this.live.push({ tick: t => hands.forEach((m, i) => { m.rotation.z = (i ? -1 : 1) * (.25 + Math.sin(t * 5.2 + i * .9) * .42); m.position.y = 8.0 + Math.abs(Math.sin(t * 2.6)) * .18; }) });
    }

    update(dt, run, cam) {
      const t = U.uTime.value, seg = this.seg;
      // 半透明的水牆互相重疊時，離鏡頭遠的要先畫
      const cx = cam.position.x + this.w.base.x - seg.ox, cz = cam.position.z + this.w.base.z - seg.oz, lx = cx * seg.rx + cz * seg.rz, ls = cx * seg.dx + cz * seg.dz;
      for (const q of this.walls) q.m.renderOrder = 2 + 1 / (1 + Math.hypot(lx - q.x, ls - clamp(ls, q.a, q.b)));
      for (const l of this.live) if (l.tick) l.tick(t, dt, run);
      const near = run.seg === seg;
      for (const [o, g] of this.obs) if (g.tick && (near || o.s0 < 60)) g.tick(t, dt, run);
      this.stepPearls(t, dt, run, near);
      const fly = run.ride > 0; if (this.tops) for (const e of this.tops) { // 石拱沉下去、燈籠升上去；降落後近的那幾座等跑過去再回來
        const d = e.s - run.s, want = fly || near && e.k > .4 && d < 28 && d > -10 ? 1 : 0; if (e.k === want) continue; e.k += clamp(want - e.k, -dt * 1.6, dt * 2.4); if (Math.abs(e.k - want) < .002) e.k = want; e.m.position.y = e.y + e.d * e.k * e.k * (3 - 2 * e.k); e.m.visible = e.k < 1;
      }
      if (this.gate) { const past = near && run.s > seg.goal - 1.5 && run.s < seg.goal + 14; this.high = past && (fly || this.high); this.gate.visible = !this.high; }            // 飛過終點時別讓布條穿過鏡頭
      for (let i = this.items.length; i < seg.items.length; i++) this.item(seg.items[i]);
      for (const v of this.items) this.stepItem(v, t, dt, run, near);
      for (const v of this.pads) this.stepPad(v, t, dt); for (const v of this.rails) v.tick(t, dt, run, near);
    }
    dispose() { this.w.scene.remove(this.g); for (const g of this.own) g.dispose(); for (const m of this.live) if (m.isInstancedMesh) m.dispose(); }
  }

  const seed = n => n | 0;
  /* 小工具：累積四邊形再做成幾何 */
  function strip() {
    const p = [], u = [], idx = [];
    return {
      quad(a, b, c, d, ua, ub, uc, ud) { const k = p.length / 3; p.push(...a, ...b, ...c, ...d); u.push(...ua, ...ub, ...uc, ...ud); idx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); },
      done(soft) {
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setIndex(idx); g.computeVertexNormals();
        if (soft) { P.smooth(g); }
        return g;
      },
    };
  }

  G.World = World;
})();
