'use strict';
/* 一場遊戲的規則：移動、跳躍、滾動、轉彎、碰撞、撿東西。
   不碰畫面，只把發生的事丟進 events，讓畫面和聲音自己去讀。 */
(() => {
  const C = G.CFG;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const HW = .48, HL = .42;                        // 螃蟹的半寬、半長
  const H_RUN = 1.38, H_ROLL = .72;                // 站著、縮殼的高度
  const ARC = 3.4;                                 // 轉角弧線的半徑
  const DOUBLE_TAP = .26;                          // 轉彎或側撞後，這段時間內連點同一個方向只算一次

  class Run {
    constructor(o = {}) {
      this.track = new G.Track(o.seed ?? (Math.random() * 1e9 | 0), o);
      this.seg = this.track.first; this.tutorial = !!o.tutorial;
      this.s = C.START_S; this.x = 0; this.y = 0; this.vy = 0; this.lane = 1; this.fromLane = 1;
      this.ground = true; this.coyote = 0; this.jumps = 0; this.jumpBuf = 0; this.rollBuf = 0;
      this.roll = 0; this.v = 0; this.time = 0; this.dist = 0; this.score = 0; this.pearls = 0;
      this.shell = o.shell || 'teapot'; this.hp = G.SHELLS[this.shell].hp || 1;
      this.inv = 0; this.stumble = 0; this.dash = 0; this.danger = 0; this.bump = 0; this.bare = 0; this.rescueT = 0;
      this.commit = null; this.queued = 0; this.tap = { dir: 0, t: -9 }; this.laneClock = 9; this.turn = null;
      this.dead = false; this.cause = ''; this.near = 0; this.zone = this.seg.zone; this.lap = 0;
      this.hitSet = new Set();                     // 無敵時間穿過的障礙，之後不再算碰撞
      this.stage = o.stage || null; this.up = o.up || {}; this.won = false; this.wonT = 0;
      // 連擊、狂潮、道具
      this.chain = 0; this.chainT = 0; this.mult = 1; this.topMult = 1; this.gauge = 0; this.fever = 0; this.surge = 0; this.showerLeft = 0; this.flying = false;
      this.pow = { magnet: 0, double: 0, bubble: 0, slow: 0 }; this.powMax = { ...this.pow };
      this.letters = this.track.got; this.hpBoss = this.maxBoss = this.stage ? this.stage.hp : 0; this.jumpS = -99; this.rollS = -99;
      // 滑軌、小偷、墨汁。小偷用自己的一組亂數，不會動到路線
      this.rail = null; this.railN = this.railOff = this.trick = this.tricks = 0; this.rails = this.caught = this.parries = 0;
      this.thief = null; this.Q = G.rng(this.track.first.seed ^ 0x7e1f); this.thiefAtD = this.stage ? this.stage.len * (.18 + this.Q() * .12) : 420 + this.Q() * 200;
      this.ink = 0; this.inkT = 9;
      this.ride = 0; this.skyLeft = 0; this.pet = o.pet || null; this.petT = 6;
      if (this.pet === 'turtle') this.pow.bubble = this.powMax.bubble = 40;
      // 給任務和星星用的統計
      this.rides = 0;
      this.breaks = this.stomps = this.smashes = this.fevers = this.springs = this.powers = this.perfects = this.words = this.chests = 0;
      this.ghost = false; this.events = [];
      if (this.shell === 'can') this.dash = C.DASH_T;
    }

    emit(t, d) { if (!this.ghost) this.events.push({ ...d, t }); }

    // 給測試機器人用：複製一份來「想像」接下來會怎樣
    clone() {
      const c = Object.assign(Object.create(Run.prototype), this);
      c.ghost = true; c.events = [];
      c.commit = this.commit && { ...this.commit };
      c.hitSet = new Set(this.hitSet); c.pow = { ...this.pow };
      return c;
    }

    get rolling() { return this.roll > 0; }
    get height() { return this.rolling ? H_ROLL : H_RUN; }
    get baseV() { return this.track.speedAt(this.dist); }
    get mighty() { return this.fever > 0 || this.surge > 0 || this.won; }   // 一路撞碎、不怕斷路、自動轉彎
    get along() { return this.seg.d0 + this.s; }                          // 沿著路線走到第幾公尺（進度條用；dist 會因為抄內彎而短一點）
    get comboT() { return C.COMBO_T * (this.pet === 'jelly' ? 1.6 : 1); }
    get feverMax() { return G.UPGRADES.fever.at(this.up.fever || 0) * (this.shell === 'lamp' ? 1.25 : 1); }
    get rate() { return this.mult * (this.fever > 0 ? 2 : 1) * (this.pow.double > 0 ? 2 : 1); }   // 目前分數乘幾倍
    get turnZone() { return Math.max(C.TURN_MIN, this.v * C.TURN_T) + 2; }
    get safe() { return this.tutorial && this.seg.id === 0; }              // 教學段撞到只會踉蹌
    exit(dir) { return this.seg.exits.find(e => e.dir === dir); }

    /* ── 操作 ── */
    input(a) {
      if (this.dead || this.won) return;
      if (a === 'left' || a === 'right') this.steer(a === 'left' ? -1 : 1);
      else if (a === 'jump') this.jump();
      else if (a === 'roll') this.duck();
    }

    steer(dir) {
      if (this.rail) { this.railSteer(dir); return; }
      if (dir === this.tap.dir && this.time - this.tap.t < DOUBLE_TAP) return;
      if (dir === this.bumpDir && this.bump > 3 - DOUBLE_TAP) return;       // 剛彈回來，手指還沒停
      const c = this.commit, left = this.seg.len - this.s;
      if (c) {
        // 岔路在開始轉之前可以反悔；快轉彎時先按的換道，轉完再執行
        if (dir !== c.dir && this.exit(dir) && c.pivot - this.s > ARC) this.commitTurn(dir);
        else if (c.pivot - this.s < this.v * .3) this.queued = dir;
        return;
      }
      if (this.exit(dir)) {
        const edge = this.dash <= 0 && (this.lane + dir < 0 || this.lane + dir > 2);   // 已經在最邊邊還往外按＝想轉彎
        if (left < this.turnZone * (edge ? 1.5 : 1)) { this.commitTurn(dir); return; }
      }
      const to = this.lane + dir;
      if (to < 0 || to > 2) { this.emit('edge', { dir }); return; }
      this.fromLane = this.lane; this.lane = to; this.laneClock = 0;
      if (this.ink > 0 && !this.ghost) this.ink = Math.max(0, this.ink - .2);   // 左右甩一甩，墨汁掉得快
      this.emit('lane', { dir });
    }

    commitTurn(dir) {
      const pivot = this.seg.len - dir * G.laneX(this.lane);
      this.commit = { dir, pivot, s: this.s }; this.tap = { dir, t: this.time };
      this.emit('commit', { dir });
    }

    jump() {
      if (this.rail) { this.railTrick(); return; }
      if (this.dash > 0 || this.ride > 0) return;
      if (this.ground || this.coyote > 0) {
        this.ground = false; this.coyote = 0; this.roll = 0; this.jumps = 1; this.jumpBuf = 0; this.jumpS = this.s;
        this.vy = G.jumpV * (this.shell === 'float' ? 1.06 : 1);
        this.emit('jump');
      } else if (this.shell === 'teapot' && this.jumps < 2) {
        if (this.vy > C.JUMP2_V) return;                                   // 還在往上衝（剛踩彈床）：二段跳留著，不然反而會跳得更低
        this.jumps = 2; this.vy = C.JUMP2_V; this.roll = 0; this.rollBuf = 0;
        this.emit('jump2');
      } else this.jumpBuf = .17;
    }

    duck() {
      if (this.rail) { this.endRail(false); this.vy = -12; return; }          // 往下滑：自己跳下來
      if (this.dash > 0 || this.ride > 0) return;
      if (this.ground) { this.roll = C.ROLL_T; this.rollS = this.s; this.emit('roll'); }
      else { this.vy = Math.min(this.vy, -24); this.rollBuf = .4; this.jumpBuf = 0; this.emit('slam'); }
    }

    /* ── 每一小步 ── */
    update(dt) {
      if (this.dead) return;
      const n = Math.max(1, Math.ceil(dt * 120));
      for (let i = 0; i < n && !this.dead; i++) this.step(dt / n);
    }

    step(dt) {
      this.time += dt;
      const dec = k => { if (this[k] > 0) this[k] = Math.max(0, this[k] - dt); };
      dec('inv'); dec('coyote'); dec('jumpBuf'); dec('rollBuf'); dec('bump');
      this.stumble = Math.max(0, this.stumble - dt * 1.5); this.timers(dt);
      this.laneClock += dt;
      if (this.ground) dec('roll');
      this.danger = this.shell ? Math.max(0, this.danger - dt / 6) : Math.max(.62, this.danger - dt / 9);
      this.bare = this.shell ? 0 : this.bare + dt;

      // 速度
      const goal = this.baseV * (this.ride > 0 ? 1.2 : this.rail ? 1.15 : this.dash > 0 ? 1.6 : this.surge > 0 ? 1.38 : this.fever > 0 ? 1.15 : 1) * (this.pow.slow > 0 ? .72 : 1) * (this.shell ? 1 : 1.03) * (1 - .42 * this.stumble) * (this.won ? Math.max(0, 1 - this.wonT / 2.1) : 1);   // 過關後滑行到停
      this.v += (goal - this.v) * Math.min(1, dt * (this.time < 1.5 ? 2.6 : 7));
      const ds = this.v * dt;
      const ps = this.s, px = this.x;
      this.s += ds; this.dist += ds;
      this.score += ds * (this.shell ? 1 : 2) * this.rate;

      // 左右
      const tx = G.laneX(this.lane), step = C.LANE / C.LANE_T * dt;
      this.x += clamp(tx - this.x, -step, step);

      if (this.ride > 0) this.riding(dt);
      else if (this.rail) this.railing(dt);
      else if (this.dash > 0) this.dashing(dt);
      else this.vertical(dt);

      this.turning();
      if (this.dead) return;
      this.collide(ps, px);
      if (this.ghost) return;
      this.collect(dt); this.pads(ps); this.chase(dt);
      if (this.seg.goal && !this.won && this.s >= this.seg.goal) this.win('goal');

      // 光著身子時，隨時確認前方幾秒內有殼可撿
      if (!this.shell && this.bare > .5 && (this.rescueT -= dt) <= 0) {
        this.rescueT = .4;
        this.track.rescueShell(this.seg, this.s, this.v);
      }
    }

    timers(dt) {
      for (const k in this.pow) if (this.pow[k] > 0 && (this.pow[k] -= dt) <= 0) { this.pow[k] = 0; this.emit('powerend', { type: k }); }
      if (this.chainT > 0 && this.fever <= 0 && (this.chainT -= dt) <= 0 && this.mult > 1) { // 停太久：掉一級，不會整個歸零
        this.mult--; this.chain = C.COMBO[this.mult - 1]; this.chainT = this.mult > 1 ? C.COMBO_T * .6 : 0; this.emit('comboend', { mult: this.mult });
      }
      if (this.won) { this.wonT += dt; this.ink = 0; return; }
      if (this.track.has.bomb && !this.ghost) this.inking(dt);
      // 小河豚：每隔十秒撞碎同一條車道上最近的障礙
      if (this.pet === 'puffy' && !this.ghost && (this.petT -= dt) <= 0 && this.ride <= 0 && !this.rail) {
        const o = this.seg.obs.filter(o => !o.gone && this.lane >= o.a && this.lane <= o.b && o.s0 > this.s + 2 && o.s0 < this.s + this.v * 1.1).sort((a, b) => a.s0 - b.s0)[0];
        if (o) { this.petT = 10; this.smash(o, 'pet'); this.smashes++; this.reward('smash', 2, 15); this.emit('petpop', { o }); }
      }
      for (const k of ['fever', 'surge']) if (this[k] > 0) {
        this[k] -= dt; if (this[k] > 0) continue;
        // 底下是斷路，或快到轉角：多撐一下再結束
        if (this.busy()) this[k] = .05; else { this[k] = 0; this.inv = Math.max(this.inv, .9); this.emit(k + 'end'); }
      }
    }
    busy() { return this.seg.len - this.s < this.v * 1.3 || this.seg.gaps.some(g => this.s > g.s0 - this.v * .5 && this.s < g.s1 + 1); }

    // 做了值得獎勵的事：加連擊、加狂潮、加分
    reward(kind, pts, score) {
      if (this.ghost) return;
      this.score += score * this.rate; this.chain += pts; this.chainT = this.comboT;
      let m = this.mult; while (m < C.COMBO.length && this.chain >= C.COMBO[m]) m++;
      if (m > this.mult) { this.mult = m; this.topMult = Math.max(this.topMult, m); this.emit('combo', { mult: m }); }
      if (this.fever <= 0 && !this.won) {
        this.gauge = Math.min(1, this.gauge + (C.FEVER_GAIN[kind] || 0) * (this.shell === 'lamp' ? 1.6 : 1) * (this.pet === 'ray' ? 1.3 : 1));
        if (this.gauge >= 1 && this.dash <= 0 && !this.rail) this.startFever();      // 滑軌上先存著，滑完再爆發：閃光會蓋住下一截軌道
      }
    }
    startRide() {
      this.ride = C.RIDE_T; this.dash = 0; this.rides++; this.flying = false; this.roll = this.rollBuf = this.jumpBuf = this.coyote = 0; this.stumble = 0; this.danger = 0;
      this.skyLeft = this.track.sky(this.seg, this.s + 9, this.v * C.RIDE_T * 1.12); this.reward('perfect', 6, 50); this.emit('ride', { dur: this.ride });
    }
    startFever() {
      this.gauge = 0; this.fever = this.feverMax; this.fevers++; this.danger = 0; this.stumble = 0;
      this.showerLeft = this.track.shower(this.seg, this.s + 10, this.v * this.fever * 1.15); this.emit('fever', { dur: this.fever });
    }
    // 震波：把前後一段路的障礙都震碎
    quake(lo, hi, lane) {
      let n = 0;
      if (this.ghost) for (const o of this.seg.obs) { if (o.s1 > this.s + lo && o.s0 < this.s + hi && (lane == null || lane >= o.a && lane <= o.b)) this.hitSet.add(o); }
      else for (const o of this.seg.obs) if (!o.gone && o.s1 > this.s + lo && o.s0 < this.s + hi && (lane == null || lane >= o.a && lane <= o.b)) { this.smash(o, 'quake'); this.smashes++; this.reward('smash', 2, 15); n++; }
      this.emit('quake', { n, wide: lane == null });
    }
    pads(ps) {
      if (this.dash > 0 || this.ride > 0 || this.rail) return;
      for (const p of this.seg.pads) {
        if (p.used || this.y > (p.type === 'rail' ? 2.6 : .5) || this.s < p.s - .5 || ps > p.s + .9 || Math.abs(this.x - p.x) > 1.15) continue;
        p.used = 1; this.stumble = 0;
        if (p.type === 'whale') { this.startRide(); return; }
        if (p.type === 'rail') { this.startRail(p); return; }
        if (p.type === 'spring') { this.ground = false; this.flying = true; this.roll = this.rollBuf = this.jumpBuf = this.coyote = 0; this.jumps = 1; this.vy = G.jumpV * C.SPRING_K; this.springs++; this.reward('perfect', 4, 20); this.emit('spring', { p }); }
        else { this.surge = C.SURGE_T; this.reward('perfect', 4, 20); this.emit('surge', { p }); }
      }
    }
    win(why) {
      if (this.thief && this.thief.state === 'run') this.thiefEnd('gone');
      this.won = true; this.rail = null; this.fever = this.surge = this.ride = 0; this.dash = 0; this.danger = 0; this.flying = false; this.commit = null;
      // 滑行到停下來、再到回頭鏡頭的這一段清空，跳舞時才不會被道具或障礙擋住
      const clear = (g, a, b) => { for (const q of g.items) if (q.s > a && q.s < b) q.got = 1; for (const q of g.pads) if (q.s > a && q.s < b) q.used = q.off = 1; for (const o of g.obs) if (!o.gone && o.s1 > a && o.s0 < b) this.smash(o, 'quake'); }, far = this.s + this.v * 1.15 + 14;
      clear(this.seg, this.s - 4, far); for (const e of this.seg.exits) if (e.seg) clear(e.seg, -9, far - this.seg.len);
      // 慶祝時飛進來的珍珠先一次算好：成果在過關那一刻就存檔了，之後吸到的只是表演
      const n = this.seg.pearls.length; this.track.shower(this.seg, this.s + 6, 70); for (const p of this.seg.pearls.slice(n)) this.pearls += this.worth(p);
      this.emit('win', { why });
    }
    shootBoss() {
      if (this.won || !this.maxBoss) return; this.hpBoss = Math.max(0, this.hpBoss - 1); this.reward('stomp', 8, 150); this.emit('bosshit', { hp: this.hpBoss, max: this.maxBoss });
      if (!this.hpBoss) this.win('boss');
    }

    /* ── 滑軌 ── */
    startRail(p) {
      this.rail = p.rail; this.railN = this.railOff = this.trick = this.tricks = 0; this.queued = 0; this.flying = false; this.stumble = 0;
      this.lane = this.fromLane = p.lane; this.roll = this.rollBuf = this.jumpBuf = this.coyote = 0; this.ground = false; this.vy = 0;
      this.reward('perfect', 4, 30); this.emit('rail', { p, rail: p.rail });
    }
    // 這條車道現在有沒有軌道；early 是可以提早多少公尺換過去
    railPart(lane, early = 0) { return this.rail.parts.findIndex(q => q.lane === lane && this.s > q.s0 - early && this.s < q.s1); }
    railSteer(dir) {
      if (this.trick > 0) { this.queued = dir; return; }                    // 轉圈轉到一半不能換軌：花招的風險就在這裡
      const to = this.lane + dir, i = this.railPart(to, this.v * .3);
      if (i < 0) { this.emit('edge', { dir }); return; }                     // 那邊沒有軌道，按了也不會掉下去
      this.fromLane = this.lane; this.lane = to; this.laneClock = 0; this.railOff = 0;
      if (i > this.railN) { this.railN = i; this.reward('perfect', 3, 25); }
      this.emit('railhop', { lane: to, n: i, dir });
    }
    railTrick() {
      if (this.trick > 0) return;
      this.trick = C.TRICK_T; this.tricks++; this.reward('trick', 2, 10 * Math.min(8, this.tricks)); this.emit('trick', { n: this.tricks });
    }
    railing(dt) {
      this.roll = 0; this.ground = false; this.jumps = 1; this.vy = 0; this.y += (C.RAIL_Y - this.y) * Math.min(1, dt * 11);
      if (this.trick > 0 && (this.trick -= dt) <= 0) { this.trick = 0; if (this.queued) { const q = this.queued; this.queued = 0; this.railSteer(q); } }
      const last = this.rail.parts[this.rail.parts.length - 1];
      if (this.s >= last.s1 && this.lane === last.lane) { this.endRail(true); return; }
      if (this.railPart(this.lane, this.v * .35) >= 0) this.railOff = 0; else if ((this.railOff += dt) > .14) this.endRail(false);
    }
    endRail(full) {
      const n = this.tricks; this.rail = null; this.trick = this.queued = 0; this.flying = true; this.vy = full ? 5 : 1; this.inv = Math.max(this.inv, 1.1);   // 掉下來不扣殼，著地還有震波
      if (full) { this.rails++; this.reward('chest', 8, 150); }
      this.emit('railend', { full, n });
    }

    /* ── 珍珠小偷 ── */
    // 牠在哪一段路的哪裡：可能已經轉過前面的彎
    thiefAt(out = {}) {
      const q = this.thief; if (!q) return null; let g = this.seg, s = this.s + q.gap;
      if (s > g.len) { q.dir = q.dir || (this.commit ? this.commit.dir : this.autoDir()); const e = this.exit(q.dir);      // 牠先選好走哪邊，之後不會變；岔路上要追就得跟牠轉同一邊
        if (e && e.seg) { s -= g.len; g = e.seg; } }
      out.seg = g; out.s = s; out.x = q.x; out.y = q.y; return out;
    }
    chase(dt) {
      const Q = this.Q;
      if (!this.thief) {
        if (!this.track.has.thief || this.won || this.tutorial || this.dist < this.thiefAtD) return;
        const goal = this.seg.goal ? this.seg.goal - this.s : 1e9;
        if (!this.shell || this.ride > 0 || this.rail || this.dash > 0 || this.mighty || this.commit || this.seg.len - this.s < this.v * 3 || goal < this.v * 9) return;
        const lane = (this.lane + 1 + (Q() * 2 | 0)) % 3;
        this.thief = { gap: 20, lane, x: G.laneX(lane) + (lane ? 5 : -5), y: 0, vy: 0, t: C.THIEF_T, T: C.THIEF_T, state: 'run', st: 0, hop: 1.6, drop: 0 };
        this.emit('thief'); return;
      }
      const q = this.thief; q.st += dt;
      if (q.state !== 'run') { q.gap += this.v * dt * (q.state === 'gone' ? .35 : -.55); if (q.st > 1.1) this.thief = null; return; }   // 被抓到的往後退，溜走的往前跑
      const at = this.thiefAt(this._at = this._at || {}), g = at.seg, s = at.s, near = (l, a, b, k) => g.obs.some(o => !o.gone && l >= o.a && l <= o.b && o.s1 > s + a && o.s0 < s + b && (!k || k[o.k]));
      // 換道：只換到前面沒有東西擋住的車道，跟著牠跑才不會害人撞牆
      if ((q.hop -= dt) <= 0) {
        const safe = [q.lane - 1, q.lane + 1].filter(l => l >= 0 && l <= 2 && !near(l, -1, this.v * 1.1, { X: 1, L: 1 }));
        if (safe.length) { const to = safe[Q() * safe.length | 0]; this.emit('thiefhop', { dir: to - q.lane }); q.lane = to; } q.hop = 1.35 + Q() * 1.1;
      }
      q.x += clamp(G.laneX(q.lane) - q.x, -13 * dt, 13 * dt);
      // 遇到東西就跳過去
      const o = g.obs.find(o => !o.gone && q.lane >= o.a && q.lane <= o.b && o.s1 > s - .6 && o.s0 < s + this.v * .12), hole = g.gaps.some(o => q.lane >= o.a && q.lane <= o.b && o.s1 > s && o.s0 < s + this.v * .12);
      q.y += ((o ? o.k === 'R' ? 3.4 : o.y1 + .15 : hole ? 1.3 : 0) - q.y) * Math.min(1, dt * 13);
      const same = Math.abs(q.x - this.x) < 1.1; q.gap = Math.min(27, q.gap + dt * (same ? -C.THIEF_IN : C.THIEF_OUT) - Math.max(0, this.v - this.baseV) * dt * .5);
      // 一路掉珍珠，引人跟上去
      if ((q.drop += this.v * dt) > 4.6 && s > C.W + 1 && s < Math.min(g.goal || 1e9, g.len - C.W)) { q.drop = 0; if (!near(q.lane, -1, 1) && !hole && g.pearls.length < 400) g.pearls.push({ s, x: q.x, y: .72, got: 0, big: 0, fever: 1 }); }
      q.t -= dt;
      if (q.gap < 1.7 && same && this.y < 3) this.thiefEnd('caught'); else if (q.t <= 0) this.thiefEnd('gone'); else q.gap = Math.max(1.7, q.gap);
    }
    thiefEnd(state) {
      const q = this.thief; q.state = state; q.st = 0; this.thiefAtD = this.stage ? 1e9 : this.dist + 650 + this.Q() * 350;
      if (state === 'gone') { this.emit('thiefgone'); return; }
      const n = this.shell === 'ingot' ? 50 : 25; this.caught++; this.chests++; this.pearls += n; this.reward('chest', 12, 300); this.emit('caught', { pearls: n });
    }

    // 章魚王噴墨：第一次受傷之後才會，快轉彎時不噴
    inking(dt) {
      if (this.ink > 0) this.ink = Math.max(0, this.ink - dt / C.INK_T);
      if (this.hpBoss >= this.maxBoss || (this.inkT -= dt) > 0 || this.seg.len - this.s < this.v * 2.2 || this.commit || !this.shell || this.mighty) return;
      this.ink = 1; this.inkT = 9 + this.Q() * 5; this.emit('ink');
    }

    // 腳下的高度；斷路上方回傳 -Infinity
    floor() {
      for (const o of this.seg.obs) {
        if (o.k === 'L' && !o.gone && this.s + HL > o.s0 && this.s - HL < o.s1 && this.x + HW * .6 > o.x0 && this.x - HW * .6 < o.x1 && this.y >= o.y1 - .3) return o.y1;
      }
      if (this.mighty) return 0;                                           // 狂潮和水流：從斷路上面踏浪過去
      const l = clamp(Math.round(this.x / C.LANE) + 1, 0, 2);
      for (const g of this.seg.gaps) if (l >= g.a && l <= g.b && this.s > g.s0 + .15 && this.s < g.s1 - .15) return -Infinity;
      return 0;
    }

    vertical(dt) {
      const f = this.floor();
      if (this.ground) {
        if (f < this.y - .01) { this.ground = false; this.coyote = .1; this.vy = 0; this.jumps = this.jumps || 1; }
        else { this.y = f; return; }
      }
      const slow = this.shell === 'float' && this.vy < 0 ? .5 : this.shell === 'float' ? .92 : 1;
      this.vy -= G.gravity * (this.vy < -20 ? 1 : slow) * dt;
      this.y += this.vy * dt;
      if (this.vy <= 0 && this.y <= f && this.y > f - .75) {
        if (this.y < f - .32) { this.vy = 7.5; return; }                   // 只差一點：攀住邊緣爬上來
        this.y = f; this.vy = 0; this.ground = true; this.jumps = 0; this.coyote = 0;
        this.emit('land', { hard: this.flying });
        if (this.flying) { this.flying = false; this.inv = Math.max(this.inv, .25); this.quake(-2.5, this.v * .5 + 2); }
        else if (this.shell === 'drum') this.quake(0, this.v * .75, this.lane);
        if (this.rollBuf > 0) { this.rollBuf = 0; this.roll = C.ROLL_T; this.emit('roll'); }
        else if (this.jumpBuf > 0) this.jump();
      } else if (this.vy < 0 && this.y < -.8) {
        // 掉進海溝：有殼就用殼換一次噴泉，把螃蟹頂到對岸
        if (this.inv <= 0) this.hit('gap', null);
        if (this.dead) return;
        this.vy = 14.5; this.jumps = 2; this.roll = this.rollBuf = this.jumpBuf = 0; this.inv = Math.max(this.inv, .9);
        this.emit('geyser');
      }
    }

    // 騎在鯨魚背上：只管左右，轉彎自動。快到轉角或斷路先不放下來
    riding(dt) {
      this.roll = 0; this.ground = false; this.jumps = 1; this.vy = 0; this.y += (C.RIDE_Y - this.y) * Math.min(1, dt * 4.5);
      if ((this.ride -= dt) > 0) return;
      if (this.busy() || this.seg.gaps.some(g => this.s > g.s0 - this.v && this.s < g.s1 + 1)) { this.ride = .05; return; }
      this.ride = 0; this.flying = true; this.inv = Math.max(this.inv, 1); this.emit('rideend');
    }

    dashing(dt) {
      this.roll = 0; this.ground = false; this.jumps = 1;
      this.y += (1.15 - this.y) * Math.min(1, dt * 8); this.vy = 0;
      this.dash -= dt;
      if (this.dash <= 0) {
        if (this.busy()) this.dash = .05;                                  // 快到斷路或轉角就再飛一下，過了才放手
        else { this.dash = 0; this.inv = 1.1; this.emit('dashend'); }
      }
    }

    autoDir() {
      const e = this.seg.exits;
      return e.length === 1 ? e[0].dir : (this.lane === 0 ? -1 : this.lane === 2 ? 1 : e[0].dir);
    }

    turning() {
      if (!this.commit && (this.dash > 0 || this.ride > 0 || this.mighty) && this.seg.len - this.s < this.v * .4 + 3) this.commitTurn(this.autoDir());
      const c = this.commit, seg = this.seg;
      if (c && this.s >= c.pivot) { this.pivot(c.dir, c.s < c.pivot ? c.pivot : this.s); return; }
      if (!c && this.s > seg.len + C.W - 1.1) {
        // 沒轉到，撞進水牆
        const d = this.autoDir();
        this.hit('wall', null);
        if (!this.dead) this.pivot(d, this.s);
      }
    }

    pivot(dir, at) {
      const a = this.seg, b = this.exit(dir).seg;
      const ax = this.x, extra = this.s - at;
      const s2 = dir * this.x + extra, x2 = dir * (a.len - at);
      // 給畫面用：轉角前後的弧線資料
      this.turn = { a, ax, as: at, b, bx: x2, bs: s2 - extra, dir, r: clamp(at - (this.commit ? this.commit.s : at), 0, ARC) };
      this.seg = b; this.s = s2; this.x = x2;
      if (this.thief && !this.ghost) { if (this.thief.state === 'run' && this.thief.dir && this.thief.dir !== dir) { this.thief = null; this.thiefAtD = this.stage ? 1e9 : this.dist + 500; this.emit('thiefgone'); } else this.thief.dir = 0; }
      this.lane = clamp(Math.round(x2 / C.LANE) + 1, 0, 2); this.fromLane = this.lane;
      this.commit = null; this.laneClock = 9; this.hitSet.clear();
      if (!this.ghost) this.track.grow(b, b.exits.length > 1 ? 1 : 2);
      if (!this.ghost && this.fever > 0 && this.showerLeft > 0) this.showerLeft = this.track.shower(b, this.s + 8, this.showerLeft);
      if (!this.ghost && this.ride > 0 && this.skyLeft > 0) this.skyLeft = this.track.sky(b, this.s + 4, this.skyLeft);
      this.jumpS = this.rollS = -99;
      this.emit('turn', { dir, from: a, to: b });
      if (b.zone !== this.zone || b.lap !== this.lap) { this.zone = b.zone; this.lap = b.lap; this.emit('zone', { zone: b.zone, lap: b.lap }); }
      if (this.queued) { const q = this.queued; this.queued = 0; this.steer(q); }
    }

    // 會動的障礙：位置只跟「離螃蟹多遠」有關，所以任何速度下都公平
    obX(o) {
      const far = (o.s0 + o.s1) / 2 - this.s;
      if (o.type === 'slider') { const t = clamp((far / Math.max(8, this.v) - .62) / .6, 0, 1); return o.from * t * t * (3 - 2 * t) * C.LANE; }   // 離 0.6 秒前就停好
      if (o.type !== 'roller') return 0;
      return o.from * clamp(far / (this.v * .95 + 2), 0, 1) * 7;
    }

    collide(ps, px) {
      if (this.rail) return;                                                // 在軌道上，底下的東西都碰不到
      const h = this.height, s = this.s, x = this.x;
      for (const o of this.seg.obs) {
        if (o.gone || s + HL < o.s0 || s - HL > o.s1 || this.hitSet.has(o)) continue;
        const ox = this.obX(o), x0 = o.x0 + ox, x1 = o.x1 + ox;
        if (!this.ghost && !o.near && o.k === 'X' && ps + HL <= o.s0 + .3 && this.laneClock < .26) {
          const d = Math.max(x0 - (x + HW), (x - HW) - x1);
          if (d > -.05 && d < 1) { o.near = true; this.near++; this.reward('near', 6, 20); this.emit('near', { o }); }
        }
        // 壓線起跳、壓線滾過去：完美
        if (!this.ghost && !o.near && !this.mighty && this.dash <= 0 && x + HW > x0 && x - HW < x1 && (o.k === 'J' && !this.flying && this.y > o.y1 - .08 && o.s0 - this.jumpS < this.v * .23 && this.jumpS < o.s0 || o.k === 'R' && this.rolling && o.s0 - this.rollS < this.v * .2 && this.rollS < o.s0)) {
          o.near = true; this.perfects++; this.reward('perfect', 5, 25); this.emit('perfect', { o });
        }
        if (x + HW <= x0 || x - HW >= x1) continue;
        if (this.y >= o.y1 - .3 && o.k === 'L') continue;                 // 踩在船底上
        // 從上面踩下來：踩扁，再彈起來
        if (this.vy < 0 && !this.ground && this.dash <= 0 && G.OB_TYPES[o.type].stomp && this.y > (G.OB_TYPES[o.type].soft ? .1 : .3) && this.y < o.y1 + (G.OB_TYPES[o.type].soft || .12)) {
          this.smash(o, 'stomp'); this.vy = G.jumpV * .92; this.jumps = 1; this.rollBuf = 0; this.jumpS = -99;
          if (o.type === 'bomb') { if (!this.ghost) { this.parries++; this.emit('parry', { o }); this.shootBoss(); } continue; }   // 踩回去打章魚王
          if (!this.ghost) { this.stomps++; this.reward('stomp', 8, 50); this.emit('stomp', { o }); } continue;
        }
        if (this.y > o.y1 - .08 || this.y + h < o.y0) continue;
        // 已經跟障礙並排時橫著撞上去：彈回原車道，不算正面撞擊
        const beside = ps + HL > o.s0 + .5 && (px + HW <= x0 + .02 || px - HW >= x1 - .02);
        if (beside && this.dash <= 0 && this.inv <= 0 && !this.mighty) this.sideBump(o, x0, x1);
        else this.hit(o.k, o);
        if (this.dead) return;
      }
    }

    sideBump(o, x0, x1) {
      // 彈回自己這一側（連按兩下時，前一條車道可能就是障礙那條，所以不能用 fromLane）
      const left = this.x < (x0 + x1) / 2;
      this.lane = this.fromLane = clamp(left ? o.a - 1 : o.b + 1, 0, 2);
      this.x = left ? x0 - HW - .01 : x1 + HW + .01;
      if (this.bump > 0) { this.hit('bump', o); return; }                 // 短時間內連撞兩次就算數
      this.chainT = Math.min(this.chainT, .4);
      this.bump = 3; this.bumpDir = left ? 1 : -1; this.stumble = Math.max(this.stumble, .5); this.danger = Math.max(this.danger, .7);
      this.emit('bump');
    }

    smash(o, by) {
      if (!o) return;
      if (this.ghost) { this.hitSet.add(o); return; }
      o.gone = true;
      this.emit('smash', { o, by });
    }

    hit(why, o) {
      if (this.ride > 0 || this.rail) return;
      if (this.dash > 0 || this.mighty) { if (o) { this.smash(o, 'dash'); if (!this.ghost) { this.smashes++; this.reward('smash', 2, 15); } } return; }
      if (this.inv > 0) { if (o) this.hitSet.add(o); return; }
      this.smash(o, 'hit');
      if (this.safe) { this.inv = 1; this.stumble = .8; this.danger = Math.max(this.danger, .5); this.emit('bump'); return; }
      if (this.pow.bubble > 0) { this.pow.bubble = 0; this.inv = .9; this.emit('shield'); return; }
      if (this.shell && this.hp > 1) {
        this.hp--; this.inv = .35; this.score += 10;
        this.emit('clang', { hp: this.hp });
        return;
      }
      if (this.shell) {
        const was = this.shell; this.breaks++; this.chain = 0; this.mult = 1; this.chainT = 0; this.gauge *= .5; this.flying = false;
        this.shell = null; this.hp = 0; this.inv = C.INV_T; this.stumble = 1; this.danger = 1; this.roll = 0; this.rescueT = 0;
        this.emit('break', { shell: was, why });
        return;
      }
      this.dead = true; this.cause = why; this.danger = 1;
      this.emit('die', { why, o });
    }

    collect(dt) {
      const s = this.s, x = this.x, y = this.y, pull = this.shell === 'conch' || this.dash > 0 || this.mighty || this.pow.magnet > 0, far = this.pow.magnet > 0 || this.fever > 0 ? 13 : 8;
      for (const p of this.seg.pearls) {
        if (p.got || p.rail && !this.rail && !p.pull) continue;                       // 軌道上的珍珠要上去滑才撿得到
        const d = p.s - s;
        if (d > 14 || d < -1.5) continue;
        if (!p.pull && this.pet === 'seahorse' && d < 3 && d > -1 && Math.abs(p.y - this.y - .6) < 2) p.pull = .001;
        if (!p.pull && pull && d < far && d > -1) p.pull = .001;
        if (p.pull) {
          p.pull += dt;
          if (p.pull >= .26 || d < .3) this.gain(p);
        } else if (Math.abs(d) < .95 && Math.abs(p.x - x) < 1.05 && Math.abs(p.y - (y + .6)) < 1.15) this.gain(p);
      }
      for (const it of this.seg.items) {
        if (it.got || Math.abs(it.s - s) > 1.2 || this.won || Math.abs(it.x - x) > 1.25 || Math.abs(it.y - (y + .6)) > 2) continue;
        if (this.dash > 0 && it.kind === 'shell' && it.type !== 'can') continue;                  // 噴射中不換殼
        it.got = 1; this.take(it);
      }
    }

    worth(p) { return (p.big ? 10 : 1) * (this.shell === 'ingot' ? 2 : 1); }
    gain(p) { const n = this.worth(p); p.got = 1; if (this.won) { this.emit(p.big ? 'big' : 'pearl', { p, n }); return; } this.pearls += n; this.reward(p.big ? 'big' : 'pearl', p.big ? 5 : 1, p.big ? 50 : 5); this.emit(p.big ? 'big' : 'pearl', { p, n }); }

    take(it) {
      if (it.kind === 'shell') { this.wear(it.type); return; }
      if (it.kind === 'power') {
        const lv = this.up[it.type] || 0, t = G.UPGRADES[it.type].at(lv); this.pow[it.type] = this.powMax[it.type] = t;
        this.powers++; this.reward('perfect', 4, 30); this.emit('power', { type: it.type, it });
      } else if (it.kind === 'ammo') { this.emit('ammo', { it }); this.shootBoss(); }
      else if (it.kind === 'chest') { this.chests++; this.reward('chest', 6, 100); this.emit('chest', { it }); }
      else if (it.kind === 'letter') {
        const i = +it.type[1]; if (this.letters[i]) { this.pearls += 5; this.reward('pearl', 2, 25); this.emit('letter', { i, got: [...this.letters], again: true }); return; }
        this.letters[i] = 1; this.reward('chest', 6, 100); this.emit('letter', { i, got: [...this.letters], it });
        if (this.letters.every(Boolean)) { // 集滿：大獎＋直接發動狂潮
          this.words++; this.letters.fill(0); this.pearls += 50; this.score += 1000 * this.mult; this.emit('word', { pearls: 50 }); if (this.fever <= 0 && !this.won) this.startFever();
        }
      }
    }

    wear(type) {
      const had = this.shell;
      this.shell = type; this.hp = G.SHELLS[type].hp || 1;
      this.danger = Math.min(this.danger, .5);
      if (type === 'can') { this.dash = C.DASH_T; this.inv = 0; this.roll = 0; }
      this.emit('shell', { type, had });
    }

    /* 世界座標與面向。轉角前後走弧線：弧線的資料是 { a 段, 離開點, b 段, 進入點, r 半徑 } */
    pose(out = {}) {
      const { seg, s, x, commit: c } = this;
      out.x = seg.wx(x, s); out.z = seg.wz(x, s); out.yaw = seg.yaw;
      const k = c ? { a: seg, ax: x, as: c.pivot, b: this.exit(c.dir).seg, bx: c.dir * (seg.len - c.pivot), bs: c.dir * x, dir: c.dir, r: clamp(c.pivot - c.s, 0, ARC) }
        : this.turn && this.turn.b === seg ? this.turn : null;
      if (!k) return out;
      const d = c ? Math.min(s - k.as, 0) : s - k.bs, r = k.r;               // 離轉折點多遠（之前為負）
      if (d < -r || d > ARC) return out;
      out.yaw = k.a.yaw - k.dir * (d + r) / (r + ARC) * Math.PI / 2;
      if (r > .2 && d < r) {
        const t = (d + r) / (2 * r), u = 1 - t, off = c ? 0 : x - k.bx;
        const q = w => u * u * k.a[w](k.ax, k.as - r) + 2 * u * t * k.a[w](k.ax, k.as) + t * t * k.b[w](k.bx, k.bs + r);
        out.x = q('wx') + seg.rx * off; out.z = q('wz') + seg.rz * off;
      }
      return out;
    }
  }

  G.Run = Run;
})();
