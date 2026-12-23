'use strict';
/* 主角：寄居蟹「阿寄」。骨架是一層層的群組，動作全部即時計算。 */
(() => {
  const { T, TAU, Build, sweep, stick, clamp } = G.paint;
  const sph = (r, w = 12, h = 8) => new T.SphereGeometry(r, w, h);
  const C = h => new T.Color(h), mix = (a, b, t) => new T.Color().lerpColors(a, b, clamp(t, 0, 1));
  const step = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
  const RED = C('#f5330c'), DEEP = C('#b81a06'), CREAM = C('#ffe7bd'), INK = '#1b1226', BLUE = '#1747c9';
  // 朝上的面用深一點的紅，強光下才不會洗白；肚子是奶油色
  const shade = (v, n) => mix(mix(RED, DEEP, n.y * .75), CREAM, 1 - step(-.85, -.35, n.y));

  /* 手臂姿勢：[肩 x, y, z, 腕 x, y, z]。腕 x 約 1.2 時大螯朝上 */
  const ARM = {
    rest: [0, 0, 0, 1.2, -.28, 1.2], dashR: [0, .95, -.1, .15, .2, 1.3], dashL: [0, -.9, -.2, .4, -2.1, 1.2],
    hide: [0, -1.35, -.35, .5, -2.45, .4], panic: [0, .1, .42, 1.35, -.35, 1.1], cheer: [-.1, -.35, .15, 1.35, -.28, 1.2], surf: [0, -.15, .30, 1.0, -.45, 1.35],      // surf：滑軌上張開雙手保持平衡
  };

  class Crab {
    constructor(mats, shells) {
      this.shells = shells;
      this.root = new T.Group(); this.tilt = this.group(this.root); this.body = this.group(this.tilt, 0, .5, -.36); this.mount = this.group(this.tilt, 0, .84, .24); this.spin = this.group(this.mount);
      const mk = (geo, parent, shadow = true) => { const m = new T.Mesh(geo, mats.crab); m.castShadow = shadow; parent.add(m); return m; };

      // 頭胸：腮紅與背上的小白點
      const b = new Build().add(sph(1, 22, 14), { s: [.48, .36, .5], c: shade, gloss: .35 });
      for (const s of [-1, 1]) b.add(sph(1, 14, 6), { p: [s * .315, -.045, -.365], r: [0, -s * .7, 0], s: [.09, .06, .03], c: '#ff8f86' }).add(sph(1, 8, 5), { p: [s * .2, .3, .02], s: [.05, .03, .05], c: '#ffe7bd' }).add(sph(1, 8, 5), { p: [s * .33, .22, .06], s: [.036, .03, .036], c: '#ffe7bd' });
      mk(b.done(), this.body);
      this.mouth = this.group(this.body, 0, -.045, -.468); this.mouth.rotation.x = -.3;
      mk(new Build().add(new T.SphereGeometry(1, 14, 6, 0, TAU, 0, Math.PI / 2), { r: [Math.PI, 0, 0], s: [.155, .135, .055], c: '#560a16' }).add(sph(1, 10, 6), { p: [0, -.095, -.012], s: [.085, .042, .042], c: '#ff7a78' }).done(), this.mouth, false);

      // 眼睛：長眼柄＋紅眼皮。平常從背後看到的是眼皮，轉過來才看到眼白
      const stalk = new Build().add(sweep([[0, 0, 0], [.02, .42, .01], [.06, .86, 0]], t => .078 - .024 * t, 6, 8, false), { c: v => v.y > .5 && v.y < .68 ? CREAM : mix(DEEP, RED, v.y * 1.4), gloss: .3 }).done();
      const ball = new Build().add(sph(.2, 18, 12), { c: '#ffffff', gloss: 1 }).done();
      // 黑眼珠是貼著眼球的圓帽，邊緣才會平滑；害怕時換小的
      const iris = k => new Build().add(new T.SphereGeometry(.211, 22, 4, 0, TAU, 0, .7 * k), { r: [-Math.PI / 2, 0, 0], s: [.9, 1, 1], c: INK, gloss: 1 }).add(sph(.046 * k, 10, 7), { p: [.052 * k, .066 * k, -.197], c: '#ffffff', glow: 1 }).add(sph(.022 * k, 7, 5), { p: [-.045 * k, -.055 * k, -.204], c: '#ffffff', glow: 1 }).done(), pupil = iris(1), tiny = iris(.62);
      const cross = new Build().add(new T.BoxGeometry(.29, .075, .05), { p: [0, 0, -.185], r: [0, 0, .78], c: INK }).add(new T.BoxGeometry(.29, .075, .05), { p: [0, 0, -.185], r: [0, 0, -.78], c: INK }).done();
      const lid = r => new Build().add(new T.SphereGeometry(r, 16, 7, 0, TAU, 0, Math.PI * .55), { r: [1.02, 0, 0], c: v => mix(DEEP, RED, .35 + v.y * 3.2), gloss: .35 }).done(), lidA = lid(.218), lidB = lid(.211);
      this.eyes = [-1, 1].map(s => {
        const st = this.group(this.body, s * .17, .19, -.17), flip = this.group(st); flip.scale.x = s;
        const sk = mk(stalk, flip), e = this.group(st); mk(ball, e); mk(lidA, e, false);
        const p = mk(pupil, e, false), q = mk(tiny, e, false), x = mk(cross, e, false), lb = mk(lidB, e, false); return { st, sk, e, p, q, x, lb, s };
      });

      // 觸角：往外彎、不擋眼睛，尖端掛著小黃燈
      const ant = new Build().add(sweep([[0, 0, 0], [.13, .25, -.05], [.32, .62, -.06], [.44, 1.0, 0], [.48, 1.28, .14]], t => .021 * (1 - t * .55), 12, 5), { c: v => mix(DEEP, RED, v.y) }).add(sph(.062, 9, 6), { p: [.485, 1.32, .16], c: '#ffd21f', glow: 3 }).done();
      this.ants = [-1, 1].map(s => { const g = this.group(this.body, s * .29, .18, -.22); g.scale.x = s; mk(ant, g, false); return g; });

      // 螯：右大左小，右腕綁一條鈷藍布條
      const claw = (k, ribbon) => {
        const base = (v, n) => mix(RED, DEEP, .15 + n.x * .4);
        const p = new Build().add(sph(1, 18, 12), { p: [0, 0, -.2 * k], s: [.175 * k, .215 * k, .27 * k], c: base, gloss: .4 })
          .add(sweep([[0, -.07 * k, -.3 * k], [0, -.18 * k, -.52 * k], [0, -.04 * k, -.83 * k]], t => .135 * k * (1 - t * .84), 9, 8, 'end'), { c: (v, n) => mix(base(v, n), CREAM, step(.5, .64, -v.z / k)), gloss: .4 });
        for (let i = 0; i < 3; i++) for (const s of [-1, 1]) { const y = .09 - i * .085, z = -.15 - (i & 1) * .09, n = new T.Vector3(s * Math.sqrt(1 - (y / .215) ** 2 - ((z + .2) / .27) ** 2) / .175, y / .046, (z + .2) / .073), q = new T.Vector3(n.x * .0306, y, z).multiplyScalar(k); p.add(sph(1, 9, 4), { m: stick(q, n.normalize(), k).scale(new T.Vector3(.036, .014, .036)), c: '#ffe7bd' }); }
        if (ribbon) {
          p.add(new T.TorusGeometry(.12 * k, .045 * k, 6, 14), { p: [0, 0, .03 * k], c: BLUE }).add(sph(.06, 8, 6), { p: [.15 * k, 0, .04 * k], c: '#2f66f0' });
          for (const [a, l] of [[.35, .44], [-.25, .36]]) { const g = new T.PlaneGeometry(.12, l, 1, 4); g.rotateX(Math.PI / 2); g.translate(0, 0, l / 2); p.add(g, { p: [.15 * k, 0, .04 * k], r: [0, a, 1.2], c: BLUE, two: true, sway: v => v.z * .16 }); }
        }
        return [p.done(), new Build().add(sweep([[0, 0, 0], [0, .1 * k, -.2 * k], [0, -.07 * k, -.5 * k]], t => .12 * k * (1 - t * .84), 9, 8, 'end'), { c: (v, n) => mix(base(v, n), CREAM, step(.18, .32, -v.z / k)), gloss: .4 }).done()];
      };
      const arm = new Build().add(sweep([[0, 0, 0], [.26, -.05, -.05], [.46, .08, -.1], [.5, .3, -.12]], t => .105 - .02 * t, 9, 8, 'end'), { c: v => v.x > .4 && v.y > .02 && v.y < .13 ? CREAM : mix(DEEP, RED, .3 + v.x), gloss: .35 }).done();
      this.claws = [[-1, .92], [1, 1.28]].map(([s, k]) => {
        const sh = this.group(this.body, s * .34, 0, -.16); sh.scale.x = s; mk(arm, sh);
        const hand = this.group(sh, .5, .33, -.12), [p, f] = claw(k, s > 0); mk(p, hand);
        const fg = this.group(hand, 0, .1 * k, -.33 * k); mk(f, fg); return { sh, hand, fg, s, pose: [...ARM.rest] };
      });

      // 六條步足
      const up = new Build().add(sweep([[0, 0, 0], [.28, .2, 0], [.54, .27, 0]], t => .092 - .02 * t, 5, 7, false), { c: shade, gloss: .35 }).add(sph(.082, 8, 6), { p: [.54, .27, 0], c: '#ffe7bd' }).done();
      const lo = new Build().add(sweep([[0, 0, 0], [.17, -.25, 0], [.24, -.66, 0]], t => .074 * (1 - t * .78), 7, 7, 'end'), { c: v => v.y < -.46 ? DEEP : v.y < -.24 && v.y > -.36 ? CREAM : RED, gloss: .3 }).done();
      this.legs = [];
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
        const side = this.group(this.body, s * .32, -.1, .02 + i * .2); side.scale.x = s; const hip = this.group(side); hip.rotation.order = 'YZX'; mk(up, hip);
        const knee = this.group(hip, .54, .27, 0); mk(lo, knee); this.legs.push({ hip, knee, s, i, base: (i - 1) * -.42 });
      }

      // 沒殼時露出來的小尾巴，用一顆海星遮羞
      const pk = C('#f5705c'), pl = C('#ffb59c'), tl = new Build().add(sweep([[0, 0, -.12], [0, .05, .26], [.04, .3, .52], [.08, .58, .44], [.05, .62, .18]], t => .3 * (1 - t * .76), 18, 12, 'end'), { c: v => mix(pk, pl, .5 + .5 * Math.sin(v.length() * 26)), gloss: .35 });
      G.models.star(tl, [0, 0, .5], [1.5, 0, 0], .38, '#ff1f5e'); this.tail = this.group(this.tilt, 0, .5, .02); mk(tl.done(), this.tail);

      Object.assign(this, { phase: 0, lean: 0, leanV: 0, sq: 1, sqV: 0, tuck: 0, roll: 0, look: 0, lag: 0, lagV: 0, time: 0, air: 0, pop: 0, dashK: 0, idleK: 0, bareK: 0, glance: 0, glanceT: 2, glanceGoal: 0, blink: 0, blinkT: 1.5, click: 0, tumble: 0, big: 0, bigK: 0, bigV: 0, cheer: 0, cheerK: 0, railK: 0, trickWas: 0, trickN: 0 });     // big 狂潮變大、cheer 過關跳舞：外面只設目標，這裡自己平滑
      // 帽子戴在兩顆眼球上方：再低一點從背後就會被殼擋住
      this.hats = G.models.hats ? G.models.hats(mats) : {}; this.hatG = this.group(this.body); this.hatG.scale.setScalar(1.4); for (const k in this.hats) { const h = this.hats[k]; h.visible = false; h.traverse(o => { if (o.isMesh) o.castShadow = true; }); this.hatG.add(h); }
      this.setShell('teapot');
    }
    setHat(type) { for (const k in this.hats) this.hats[k].visible = k === type; this.hatK = 1; }
    group(p, x = 0, y = 0, z = 0) { const g = new T.Group(); g.position.set(x, y, z); p.add(g); return g; }
    setShell(type) {
      if (this.shellMesh) this.spin.remove(this.shellMesh);
      this.type = type; this.shellMesh = type ? (this.shells[type] || this.shells.teapot).clone() : null;
      if (type) { this.spin.add(this.shellMesh); this.pop = 1; }
      this.tail.visible = !type || type === 'float'; this.tail.scale.setScalar(type ? .6 : 1);   // 玻璃浮球看得到裡面的尾巴
    }
    kick(v) { this.sqV += v; }

    /* st：{ v, ground, vy, rolling, dash, danger, dead, side 橫向速度, idle, rail 在滑軌上, trick 花招進度 0–1 } */
    update(dt, st) {
      this.time += dt;
      const t = this.time, rail = !!st.rail && !st.dead, tr = rail && st.trick > 0 ? clamp(st.trick, 0, 1) : 0, naked = !this.type, idle = !!st.idle, dead = !!st.dead, scared = !idle && !dead && st.danger > .5;
      this.phase += dt * (idle || dead ? 0 : (8 + st.v * .8) * (naked ? 1.25 : 1));
      const ph = this.phase;
      // 側傾、壓縮、殼的慣性都用彈簧
      this.leanV += ((-(st.side || 0) * .021 - this.lean) * 190 - this.leanV * 20) * dt; this.lean += this.leanV * dt;
      this.sqV += ((1 - this.sq) * 320 - this.sqV * 19) * dt; this.sq = clamp(this.sq + this.sqV * dt, .55, 1.5);
      this.lagV += ((this.lean * 1.5 - this.lag) * 90 - this.lagV * 8) * dt; this.lag += this.lagV * dt;
      this.air = damp(this.air, st.ground || idle || rail ? 0 : 1, 14, dt); this.railK = damp(this.railK, rail ? 1 : 0, rail ? 12 : 8, dt); this.tuck = damp(this.tuck, st.rolling && !dead ? 1 : 0, st.rolling ? 26 : 15, dt); this.pop = damp(this.pop, 0, 7, dt);
      this.dashK = damp(this.dashK, st.dash ? 1 : 0, 8, dt); this.idleK = damp(this.idleK, idle ? 1 : 0, 6, dt); this.bareK = damp(this.bareK, naked ? 1 : 0, 9, dt); this.look = damp(this.look, scared ? 1 : 0, 9, dt);
      this.bigV += ((this.big - this.bigK) * 130 - this.bigV * 13) * Math.min(dt, .03); this.bigK = clamp(this.bigK + this.bigV * Math.min(dt, .03), -.05, 1.3); this.root.scale.setScalar(1 + .45 * this.bigK);          // 變大時會先衝過頭再縮回來
      this.cheerK = damp(this.cheerK, this.cheer && !dead ? 1 : 0, 6, dt);
      const air = this.air, dash = this.dashK, look = this.look, bare = this.bareK, tk = naked ? 0 : this.tuck, flat = naked ? this.tuck : 0, rk = this.railK, run = idle || dead ? 0 : (1 - air) * (1 - rk), tl = this.tilt, sq = 1 / Math.sqrt(this.sq);

      tl.position.y = Math.abs(Math.sin(ph)) * (.07 + bare * .07) * run * (1 - tk) - flat * .2;
      tl.rotation.set(-clamp(st.vy || 0, -14, 14) * .018 * air * (1 - tk) - dash * .22 - run * .05, clamp(-(st.side || 0) * .03, -.4, .4) + Math.sin(ph) * .1 * bare * run, this.lean + Math.sin(ph) * (.045 + bare * .05) * run);
      tl.scale.set(sq, this.sq * (1 - flat * .42), sq);
      // 滑軌：側過身子壓低、左右晃著找平衡；換軌時往那邊倒
      if (rk > .01) { tl.rotation.y -= .62 * rk; tl.rotation.z += (Math.sin(t * 8.5) * .05 + Math.sin(t * 5.3) * .04) * rk; tl.rotation.x -= .06 * rk; tl.scale.y *= 1 - .07 * rk; tl.position.y += Math.abs(Math.sin(t * 23)) * .018 * rk; }
      // 花招輪流來：水平轉一圈、側翻、後空翻。翻的時候繞著身體中心，不是繞著腳
      if (tr > 0 && !(this.trickWas > 0 && tr >= this.trickWas)) this.trickN++; this.trickWas = tr; tl.position.z = 0; let spinX = 0;
      if (tr > 0) { const e = tr * tr * (3 - 2 * tr) * TAU, k = this.trickN % 3, up = Math.sin(tr * Math.PI), H = .75; tl.position.y += up * .75; spinX = up;
        if (k === 1) tl.rotation.y -= e; else if (k === 2) { tl.rotation.z -= e; tl.position.x = -Math.sin(e) * H; tl.position.y += H * (1 - Math.cos(e)); } else { tl.rotation.x += e; tl.position.z = -Math.sin(e) * H; tl.position.y += H * (1 - Math.cos(e)); } }
      const ch = Math.max(this.cheerK, 0), bt = t * 6.2, hop = Math.abs(Math.sin(bt)); if (ch > .01) { // 轉向鏡頭、左右跳、落地時壓扁一下
        const P = G.POSE || { cam: .42, body: -1.4 }, land = Math.pow(1 - hop, 3) * .16 * ch;
        tl.position.y += hop * .42 * ch; tl.position.x = Math.sin(bt) * .22 * ch; tl.rotation.y += (-P.cam - P.body + Math.sin(bt * .5) * .28) * ch; tl.rotation.z += Math.sin(bt) * .20 * ch; tl.rotation.x += -.06 * ch; tl.scale.x *= 1 + land; tl.scale.z *= 1 + land; tl.scale.y *= 1 - land * 1.3 + hop * .05 * ch;
      } else if (!(tr > 0 && this.trickN % 3 === 2)) tl.position.x = 0;

      // 縮進殼裡滾；停下時轉回正面
      if (tk > .02 && st.rolling) this.roll -= dt * Math.max(15, st.v * 1.25);
      else { const goal = Math.round(this.roll / TAU) * TAU; this.roll = damp(this.roll, goal, 16, dt); if (Math.abs(this.roll - goal) < .02) this.roll = 0; }
      this.spin.rotation.x = this.roll;
      this.mount.position.set(0, .84 - .32 * tk + Math.sin(ph * 2) * .025 * run * (1 - tk) + air * .07 * (1 - tk) + Math.sin(t * 2) * .012 * this.idleK, .24 - .24 * tk);
      this.mount.rotation.set((.2 + Math.sin(ph) * .03 * run - air * .12) * (1 - tk), 0, this.lag - this.lean + Math.sin(ph + .8) * .07 * run * (1 - tk));
      this.mount.scale.setScalar((1 + Math.sin(this.pop * 3) * .28) * (1 - tk * .16));
      this.body.scale.setScalar(1 - tk * .78); this.body.position.set(0, .5, -.36 + tk * .36); this.body.visible = tk < .9;
      this.body.rotation.set(Math.sin(ph * 2 + .6) * .03 * run + Math.sin(t * 2) * .025 * this.idleK - this.idleK * .06, 0, Math.sin(t * 1.3) * .03 * this.idleK);

      if (this.hatG) { this.hatK = damp(this.hatK || 0, 0, 5, dt); this.hatG.position.set(0, .32 + this.eyes[0].e.position.y + Math.abs(Math.sin(ph + .5)) * .03 * run + hop * .07 * ch, -.17); this.hatG.rotation.set(-air * .10, Math.sin(this.hatK * 9) * this.hatK * .8, -this.lag * .5 + Math.sin(bt) * .14 * ch); this.hatG.scale.setScalar(1.4 * (1 + Math.sin(this.hatK * 6) * this.hatK * .25)); }      // 換帽子時彈一下
      for (const l of this.legs) {
        const o = ph + l.i * 2.1 + (l.s > 0 ? Math.PI : 0), rise = Math.max(0, Math.cos(o)) * run, yaw = l.base + Math.sin(o) * .62 * run - dash * .75 + (dead ? Math.sin(t * 5 + l.i * 2) * .4 : 0);
        const lift = rise * .5 + (idle ? Math.max(0, Math.sin(t * 1.4 + l.i * 1.9 + l.s)) * .05 : 0) + air * (.42 + Math.sin(t * 24 + l.i * 2) * .1) * (1 - dash) + dash * .1 + flat * .55 + (dead ? .5 : 0) + rk * (.10 + Math.sin(t * 20 + l.i * 2.3 + l.s) * .035 + spinX * .5);
        l.hip.rotation.set(0, yaw, lift); l.knee.rotation.z = rise * -.35 - air * .5 + flat * .5;
      }

      // 螯：平常舉在兩側，噴射時一前一後，沒殼時左手往後遮，驚慌時亂揮
      this.click = Math.max(0, this.click - dt * 3.2);
      for (const c of this.claws) {
        const R = c.s > 0, sw = Math.sin(ph + (R ? 0 : Math.PI));
        for (let i = 0; i < 6; i++) { let q = ARM.rest[i] + (ARM.panic[i] - ARM.rest[i]) * look; if (!R) q += (ARM.hide[i] - q) * bare; q += (ARM[R ? 'dashR' : 'dashL'][i] - q) * dash * (1 - ch); q += (ARM.surf[i] - q) * rk; q += (ARM.cheer[i] - q) * Math.max(ch, spinX); c.pose[i] = damp(c.pose[i], q, 14, dt); }
        const p = c.pose, free = R ? 1 : 1 - bare * (1 - ch), yay = ch * Math.sin(bt + (R ? 0 : 1.2)), wave = R ? this.idleK * Math.max(0, Math.sin(t * .9)) : 0;
        c.sh.rotation.set(p[0] + sw * .2 * run, p[1] + Math.cos(ph) * .1 * run, p[2] + air * .3 * free + Math.sin(t * 1.8 + c.s) * .05 * this.idleK + look * free * Math.abs(Math.sin(t * 13 + c.s)) * .3 + wave * .15 + (R ? 0 : this.idleK * .5) + (dead ? .5 + Math.sin(t * 4 + c.s) * .3 : 0) + yay * .20 + Math.sin(t * 8.5 + (R ? 0 : Math.PI)) * .22 * rk);
        c.hand.rotation.set(p[3] + sw * .14 * run, p[4] + yay * .26 + wave * Math.sin(t * 7) * .35, p[5]);
        c.fg.rotation.x = Math.max(this.click > 0 ? Math.abs(Math.sin(this.click * 9)) : 0, look * Math.abs(Math.sin(t * 16)), ch * hop * 1.5, wave * Math.abs(Math.sin(t * 7)) * .8, .3 + .12 * Math.sin(ph + t)) * .55;
      }
      this.ants.forEach((a, i) => { a.rotation.x = Math.sin(t * 7 + i * 2) * .06 + (1 - this.idleK) * .26 + dash * .5; a.rotation.z = Math.sin(t * 5 + i * 3) * .06; });

      // 眼神：平常東張西望，浪逼近就整顆轉到後面看；待機時眼柄縮短，臉比較集中
      if ((this.glanceT -= dt) < 0) { this.glanceT = .8 + Math.random() * 2.2; this.glanceGoal = (Math.random() - .5) * 1.3; }
      if ((this.blinkT -= dt) < 0) { this.blinkT = 1.6 + Math.random() * 3; this.blink = 1; }
      this.glance = damp(this.glance, this.glanceGoal * (idle ? .5 : 1), 10, dt); this.blink = Math.max(0, this.blink - dt * 6);
      const len = (1 - this.idleK * .36) * (1 - flat * .35) + look * .06;
      for (const e of this.eyes) {
        const k = len + Math.sin(ph * 2 + e.s) * .03 * run; e.sk.scale.y = k; e.e.position.set(e.s * .06, .9 * k, 0); e.e.scale.setScalar(1 + look * .16 + this.idleK * .12);
        e.e.rotation.set(-.05 - look * .1, this.glance * (1 - look) + look * (Math.PI + e.s * .12 + Math.sin(t * 41 + e.s) * .05), 0);
        e.lb.rotation.x = -Math.sin(Math.min(1, this.blink) * Math.PI) * 1.75; e.p.visible = !dead && look < .5; e.q.visible = !dead && look >= .5; e.x.visible = dead;
        e.st.rotation.set(Math.sin(ph + e.s) * .07 * run + .06 * (1 - this.idleK) + dash * .3 + look * .08, 0, -this.lean * .9 + e.s * (-.05 - flat * .5) + Math.sin(ph * 2) * .02 * run);
      }
      this.mouth.scale.set(1 - look * .25, 1 + look * .7 + (dead ? .5 : 0), 1);
      this.tail.rotation.set(Math.sin(ph * 2) * .1 * run, Math.sin(ph) * .34 * run, 0);
      if (dead) { // 往後翻倒、手腳癱開，叉叉眼正好對著後面的鏡頭
        this.tumble += dt; const k = Math.min(1, this.tumble / .36), e = k * k * (3 - 2 * k);
        tl.rotation.set(1.15 * e, 0, Math.sin(this.tumble * 2.2) * .22 * e); tl.position.y = Math.sin(k * Math.PI) * .7 + (this.type ? .5 : .2) * e;
        for (const q of this.eyes) q.e.rotation.set(1.0 * e + Math.sin(this.tumble * 3 + q.s) * .1, q.s * -.1, 0);
      } else this.tumble = 0;
    }
  }
  G.Crab = Crab;
})();
