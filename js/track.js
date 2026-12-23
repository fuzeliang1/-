'use strict';
/* 路線生成：只有資料，不碰畫面。
   一段直路（Seg）接一個轉角，再接下一段；每段上面排好障礙、珍珠和殼。 */
(() => {
  const C = G.CFG;
  const DIR = [[0, -1], [1, 0], [0, 1], [-1, 0]];   // 面向 0:-Z 1:+X 2:+Z 3:-X

  // 小型亂數產生器：同一個種子永遠排出同一條路
  G.rng = seed => () => {
    seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };

  G.speedAt = d => C.V0 + (C.VMAX - C.V0) * (1 - Math.exp(-d / C.V_DIST));
  G.laneX = i => (i - 1) * C.LANE;
  G.gravity = 8 * C.JUMP_H / (C.JUMP_T * C.JUMP_T);
  G.jumpV = G.gravity * C.JUMP_T / 2;
  const FLY = C.JUMP_T * C.SPRING_K;                // 彈床滯空幾秒
  const hardAt = d => 1 - Math.exp(-Math.max(0, d - C.EASY) / C.HARD_D);

  class Seg {
    constructor(o) {
      Object.assign(this, o);
      [this.dx, this.dz] = DIR[this.h];
      [this.rx, this.rz] = DIR[(this.h + 1) & 3];
      this.yaw = -this.h * Math.PI / 2;
      this.obs = []; this.gaps = []; this.pearls = []; this.items = []; this.pads = []; this.rails = []; this.slots = []; this.hints = [];
      this.exits = [];
    }
    // 路面座標（x 橫向、s 前進）→ 世界座標
    wx(x, s) { return this.ox + this.dx * s + this.rx * x; }
    wz(x, s) { return this.oz + this.dz * s + this.rz * x; }
  }

  /* 障礙的碰撞盒：kind 決定怎麼躲
     J 跳過去　R 滾過去　X 換道　L 很長的障礙（換道，但可以踩在上面跑） */
  const TYPES = {
    coral:  { k: 'J', d: 1.1, y0: 0,    y1: .92 },
    urchin: { k: 'J', d: 1.1, y0: 0,    y1: .9 },
    crate:  { k: 'J', d: 1.1, y0: 0,    y1: .92 },
    column: { k: 'J', d: .95, y0: 0,    y1: .92 },
    jetlow: { k: 'J', d: .9,  y0: .1,   y1: .9 },
    roller: { k: 'J', d: 1.1, y0: 0,    y1: .95 },
    jelly:  { k: 'R', d: 1.2, y0: 1.12, y1: 2.9 },
    beam:   { k: 'R', d: 1.0, y0: 1.12, y1: 3.2 },
    ribs:   { k: 'R', d: 1.0, y0: 1.12, y1: 3.2 },
    jethigh:{ k: 'R', d: .9,  y0: 1.12, y1: 2.3 },
    flyfish:{ k: 'R', d: 1.4, y0: 1.12, y1: 2.7 },
    vase:   { k: 'X', d: 1.6, y0: 0,    y1: 3.1 },
    anchor: { k: 'X', d: 1.1, y0: 0,    y1: 3.4 },
    rock:   { k: 'X', d: 1.9, y0: 0,    y1: 2.8 },
    skull:  { k: 'X', d: 1.9, y0: 0,    y1: 2.5 },
    hull:   { k: 'L', d: 9,   y0: 0,    y1: 1.75 },
    // 新海域
    iceblock: { k: 'J', d: 1.1, y0: 0,   y1: .92 }, icebar: { k: 'R', d: 1.0, y0: 1.12, y1: 3.2 }, icicle:  { k: 'X', d: 1.6, y0: 0, y1: 3.0 },
    lavarock: { k: 'J', d: 1.1, y0: 0,   y1: .92 }, lavabar: { k: 'R', d: 1.0, y0: 1.12, y1: 3.2 }, chimney: { k: 'X', d: 1.7, y0: 0, y1: 3.2 },
    goldpot:  { k: 'J', d: 1.1, y0: 0,   y1: .92 }, archway: { k: 'R', d: 1.0, y0: 1.12, y1: 3.4 }, lion:   { k: 'X', d: 1.8, y0: 0, y1: 2.8 },
    mushroom: { k: 'J', d: 1.1, y0: 0,   y1: .92 }, vine:   { k: 'R', d: 1.0, y0: 1.12, y1: 3.2 }, crystal: { k: 'X', d: 1.7, y0: 0, y1: 3.0 },
    // 上岸之後
    sandcastle: { k: 'J', d: 1.1, y0: 0, y1: .92 }, netbar:  { k: 'R', d: 1.0, y0: 1.12, y1: 3.2 }, parasol: { k: 'X', d: 1.6, y0: 0, y1: 3.0 },
    cooler:     { k: 'J', d: 1.1, y0: 0, y1: .92 }, bunting: { k: 'R', d: 1.0, y0: 1.12, y1: 3.4 }, icecart: { k: 'X', d: 1.8, y0: 0, y1: 2.8 },
    // 特別的：河豚可以踩（stomp）；滑冰塊會從隔壁車道滑過來；觸手是章魚王拍下來的
    puffer:   { k: 'J', d: 1.1, y0: 0,   y1: 1.0, stomp: true },
    slider:   { k: 'X', d: 1.5, y0: 0,   y1: 2.4 },
    tentacle: { k: 'X', d: 1.6, y0: 0,   y1: 3.2 },
    tentlow:  { k: 'J', d: 1.0, y0: 0,   y1: .9 },
    bomb:     { k: 'J', d: 1.1, y0: 0,   y1: 1.0, stomp: true, soft: .6 },      // 章魚王丟來的炸彈：踩下去會彈回去打牠。soft：高一點擦過去也算踩到
  };
  G.OB_TYPES = TYPES;

  // 每個海域常見的障礙
  const LOOK = {
    reef:  { J: ['coral', 'coral', 'urchin'], JJ: ['column'], R: ['jelly'], RR: ['beam', 'beam', 'jethigh'], X: ['vase', 'rock', 'rock'] },
    wreck: { J: ['crate', 'crate', 'urchin'], JJ: ['column', 'jetlow'], R: ['jelly'], RR: ['beam', 'beam', 'flyfish'], X: ['anchor', 'vase', 'anchor'] },
    night: { J: ['urchin', 'coral', 'urchin'], JJ: ['jetlow', 'column'], R: ['jelly'], RR: ['jethigh', 'flyfish', 'beam'], X: ['rock', 'anchor', 'vase'] },
    bone:  { J: ['urchin', 'coral', 'crate'], JJ: ['column', 'jetlow'], R: ['jelly'], RR: ['ribs', 'ribs', 'flyfish'], X: ['skull', 'rock', 'skull'] },
    ice:   { J: ['iceblock', 'iceblock', 'urchin'], JJ: ['column', 'jetlow'], R: ['jelly'], RR: ['icebar', 'icebar', 'flyfish'], X: ['icicle', 'icicle', 'rock'] },
    vent:  { J: ['lavarock', 'lavarock', 'urchin'], JJ: ['jetlow', 'column'], R: ['jelly'], RR: ['lavabar', 'lavabar', 'jethigh'], X: ['chimney', 'chimney', 'rock'] },
    palace:{ J: ['goldpot', 'goldpot', 'coral'], JJ: ['column', 'column', 'jetlow'], R: ['jelly'], RR: ['archway', 'archway', 'flyfish'], X: ['lion', 'lion', 'vase'] },
    bloom: { J: ['mushroom', 'mushroom', 'urchin'], JJ: ['jetlow', 'column'], R: ['jelly'], RR: ['vine', 'vine', 'jethigh'], X: ['crystal', 'crystal', 'rock'] },
    beach: { J: ['sandcastle', 'sandcastle', 'crate'], JJ: ['column', 'jetlow'], R: ['netbar'], RR: ['netbar', 'netbar', 'flyfish'], X: ['parasol', 'parasol', 'rock'] },
    dusk:  { J: ['cooler', 'cooler', 'crate'], JJ: ['column', 'jetlow'], R: ['bunting'], RR: ['bunting', 'bunting', 'flyfish'], X: ['icecart', 'icecart', 'anchor'] },
  };

  /* 障礙排法。每格是一條車道：
     . 空　J 跳　R 滾　X 擋住　G 斷路　L 長障礙
     P 河豚（跳過或踩扁）　M 滑過來的冰塊（等於 X）　T、t 觸手（等於 X、J）　b 炸彈（等於 J，可踩）　S 彈床　B 加速水流
     「|」隔開前後排；前面的數字是這排要多留幾倍時間。d 是出現的最低難度，w 是常見程度。 */
  const PATTERNS = [
    // 暖身：一次一個動作
    { d: 0,   w: 3, r: '.X.' }, { d: 0, w: 2, r: 'X..' }, { d: 0, w: 4, r: 'XX.' }, { d: 0, w: 2, r: 'X.X' },
    { d: 0,   w: 4, r: 'JJJ' }, { d: 0, w: 4, r: 'RRR' }, { d: 0, w: 2, r: '.J.' }, { d: 0, w: 2, r: 'RR.' },
    { d: .06, w: 4, r: 'GGG' }, { d: .1, w: 2, r: 'X..|..X' },
    // 兩個動作接在一起
    { d: .15, w: 4, r: 'JJJ|RRR' }, { d: .15, w: 4, r: 'RRR|JJJ' }, { d: .15, w: 3, r: 'X.X|RRR' }, { d: .15, w: 2, r: '.L.|J.R' },
    { d: .18, w: 2, r: 'L..|.R.' }, { d: .18, w: 4, r: 'XRX' }, { d: .18, w: 3, r: 'XJX' }, { d: .18, w: 2, r: 'GG.' }, { d: .18, w: 2, r: 'G.G' },
    { d: .2,  w: 3, r: 'RXR' }, { d: .2, w: 3, r: 'XX.|1.3 .XX' }, { d: .25, w: 3, r: 'GGG|1.2 RRR' }, { d: .25, w: 3, r: 'GGG|1.25 JJJ' },
    { d: .25, w: 3, r: 'RRR|GGG' }, { d: .25, w: 2, r: 'JXX|1.3 XXR' }, { d: .3, w: 3, r: 'L.L|.R.' }, { d: .3, w: 2, r: 'RXR|JJJ' },
    // 連續三步，或一定要換對車道再做動作
    { d: .35, w: 4, r: 'RRR|JJJ|RRR' }, { d: .35, w: 2, r: '.X.|X.X|.X.' }, { d: .35, w: 3, r: 'GG.|1.35 .GG' }, { d: .4, w: 3, r: 'XX.|XR.|.XX' },
    { d: .4,  w: 3, r: 'X.X|XRX|X.X' }, { d: .4, w: 2, r: '.L.|R.J|J.R' }, { d: .4, w: 2, r: 'JJJ|JJJ' }, { d: .45, w: 3, r: 'RRR|RRR' },
    { d: .5,  w: 3, r: 'XRX|XJX' }, { d: .5, w: 3, r: 'JXR|RXJ' }, { d: .5, w: 2, r: 'GGG|1.25 GGG' }, { d: .55, w: 3, r: 'XX.|1.25 .XX|1.25 XX.' },
    { d: .6,  w: 3, r: 'L.L|.R.|.J.' }, { d: .6, w: 3, r: 'RRR|XJX|RRR' }, { d: .65, w: 2, r: 'GXG|JJJ|XRX' }, { d: .65, w: 3, r: 'JJJ|RRR|GGG|RRR' },
    // 新玩法。f 是要開放哪個功能才會出現；彈床後面兩排是從頭上飛過去的
    { d: 0, w: 6, f: 'spring', r: '.S.|R.R|X.X' }, { d: .1, w: 4, f: 'spring', r: 'XSX|.J.|X.X' }, { d: .2, w: 4, f: 'spring', r: 'S.X|RRJ|X.X' }, { d: .35, w: 3, f: 'spring', r: 'S.S|RXR|JJJ' },
    { d: 0, w: 5, f: 'puffer', r: '.P.' }, { d: 0, w: 5, f: 'puffer', r: 'XP.' }, { d: .12, w: 5, f: 'puffer', r: 'PXP' }, { d: .2, w: 4, f: 'puffer', r: 'XPX|1.1 RRR' }, { d: .35, w: 3, f: 'puffer', r: 'PPP|1.1 XPX' },
    { d: .1, w: 6, f: 'surge', r: '.B.|JXJ|XXX' }, { d: .25, w: 4, f: 'surge', r: 'X.B|XXX|JXJ' },
    { d: .25, w: 5, f: 'slider', r: '.M.' }, { d: .3, w: 4, f: 'slider', r: 'XM.' }, { d: .4, w: 3, f: 'slider', r: 'M.X|1.2 X.M' },
    // 章魚王的招式
    { d: 0, w: 5, f: 'boss', r: 'T.T' }, { d: 0, w: 5, f: 'boss', r: 'TT.' }, { d: 0, w: 5, f: 'boss', r: 'ttt' }, { d: .2, w: 5, f: 'boss', r: '.TT|1.3 TT.' }, { d: .3, w: 5, f: 'boss', r: 'T.T|ttt' }, { d: .4, w: 4, f: 'boss', r: 'ttt|ttt' }, { d: .5, w: 4, f: 'boss', r: 'T.T|.T.|T.T' },
    { d: 0, w: 5, f: 'bomb', r: '.b.' }, { d: 0, w: 5, f: 'bomb', r: 'TbT' }, { d: .2, w: 4, f: 'bomb', r: 'b.b' }, { d: .25, w: 4, f: 'bomb', r: 'bTb|1.2 ttt' }, { d: .4, w: 3, f: 'bomb', r: 'Tbb|1.3 bbT' },
  ].map(p => ({ ...p, rows: p.r.split('|').map(t => {
    const m = t.match(/^(?:([\d.]+) )?([.JRXGLPMTtbSB]{3})$/);
    return { k: +(m[1] || 1), c: m[2] };
  }) }));
  const BLOCK = { X: 1, L: 1, M: 1, T: 1 }, act = ch => ch === 'P' || ch === 't' || ch === 'b' ? 'J' : ch === 'S' || ch === 'B' ? '.' : ch;   // 換算成基本動作

  // 前後兩個動作之間至少要留幾秒，才來得及做
  const need = (a, b) => {
    a = act(a); b = act(b);
    if ((a === 'J' || a === 'G') && (b === 'J' || b === 'G')) return .9;
    if (a === 'J' || a === 'G') return .74;
    if (a === 'R' && b !== '.') return .7;
    return .62;
  };

  class Track {
    constructor(seed, o = {}) {
      this.R = G.rng(seed); this.S = G.rng(seed ^ 0x51e11);                  // S：殼破之後補殼用的，跟排路分開，破不破殼後面的路都一樣
      this.count = 0;
      this.tutorial = !!o.tutorial;
      this.lastPat = null; this.stage = o.stage || null; this.got = [0, 0, 0, 0]; this.li = 0; this.dry = {}; this.noGap = -1;
      // 哪些玩法會出現：關卡自己有一張表；無盡模式全開；教學段什麼都不加
      this.has = this.stage ? { ...this.stage.has, boss: this.stage.boss } : { rail: 1, thief: 1, spring: 1, whale: 1, power: 1, letter: 1, puffer: 1, surge: 1, chest: 1, slider: 1 };
      this.mods = this.stage ? this.stage.mods : []; this.focus = this.stage ? this.stage.focus : [];   // focus：這一關的主角，要多出現
      if (o.letters) this.got = [...o.letters];                             // 上一局收集到一半的字接著集
      this.first = this.make({ h: 0, ox: 0, oz: 0, d0: 0, inDir: 0, turns: [],
        shellAt: o.tutorial ? 330 : 240,         // 下一個殼大約出現在幾公尺
        lastShell: o.shell || 'teapot' });
      this.grow(this.first, 2);
    }

    // 跑到 d 公尺時的速度與難度
    speedAt(d) { const s = this.stage; return s ? s.v0 + (s.v1 - s.v0) * Math.min(1, d / (s.boss ? 900 : s.len)) : G.speedAt(d); }
    hardAt(d) { const s = this.stage; return s ? s.h0 + (s.h1 - s.h0) * Math.min(1, d / (s.boss ? 900 : s.len)) : hardAt(d); }

    pick(a) { return a[Math.min(a.length - 1, this.R() * a.length | 0)]; }

    // 確保 seg 後面至少還有 depth 段路
    grow(seg, depth) {
      if (depth <= 0) return;
      for (const e of seg.exits) {
        if (!e.seg) {
          e.seg = this.make({
            h: (seg.h + e.dir) & 3, d0: seg.d0 + seg.len, inDir: e.dir, fork: seg.exits.length > 1,
            rich: e.rich, gift: e.gift,
            ox: seg.ox + seg.dx * seg.len, oz: seg.oz + seg.dz * seg.len,
            turns: [...seg.turns, e.dir].slice(-3), shellAt: seg.shellAt, lastShell: seg.lastShell,
          });
        }
        this.grow(e.seg, depth - 1);
      }
    }

    make(o) {
      const R = this.R, i = this.count++;
      const v = this.speedAt(o.d0), hard = this.hardAt(o.d0), st = this.stage;
      const zi = Math.floor((o.d0 + 40) / C.ZONE_LEN);
      const seg = new Seg({ ...o, id: i, v, hard, zone: st ? st.zone : C.ENDLESS[zi % C.ENDLESS.length], lap: st ? 0 : Math.floor(zi / C.ENDLESS.length), seed: R() * 1e9 | 0 });
      seg.len = Math.round(i === 0 ? (this.tutorial ? 206 : 118) : v * (6.6 + R() * 3.4 + hard));
      // 終點落在這一段：把路拉長一點，衝線之後還有地方慶祝
      if (st && !st.boss && st.len < seg.d0 + seg.len) { seg.goal = Math.max(st.len - seg.d0, C.W + 30); seg.len = Math.max(seg.len, Math.round(seg.goal + 95)); }

      // 決定轉彎方向：不連續三次同方向；偶爾是可以自己選的岔路
      const t = o.turns, same = t.length >= 2 && t[t.length - 1] === t[t.length - 2] ? t[t.length - 1] : 0;
      if (i >= 3 && !same && !o.fork && !seg.goal && R() < .24) {
        const a = R() < .5 ? -1 : 1;
        seg.exits = [{ dir: a, rich: true }, { dir: -a, gift: true }];   // 一邊珍珠多，一邊有殼
      } else {
        const dir = same ? -same : (R() < .5 ? -1 : 1);
        seg.exits = [{ dir }];
      }

      this.fill(seg);
      return seg;
    }

    /* 從頭到尾排障礙。lane 是一條「一定過得去」的示範路線，珍珠也沿著它擺。 */
    fill(seg) {
      const R = this.R, { v, hard } = seg;
      const base = C.ROW0 + (C.ROW1 - C.ROW0) * hard;                    // 每排間隔（秒）
      const end = Math.min(seg.goal ? seg.goal - v * 1.1 : 1e9, seg.len - C.W - v * (C.TURN_T + .2));   // 轉角和終點前留空
      let s = seg.id === 0 ? C.START_S + 24 : C.W + v * .95;
      let lane = 1, prev = '.', hullEnd = -1;
      const rows = [{ s: s - v * .5, lane, c: '.', f: s - v * .5, e: s - v * .5 }];   // f、e：這排障礙的頭尾
      const put = (row, dt) => {
        let c = row.c;
        // 示範路線在這排要走哪一格：優先選不用做動作、又離得近的
        let best = -1, cost = 99;
        const reach = dt >= .85 ? 2 : 1;
        for (let l = 0; l < 3; l++) {
          const ch = c[l], step = Math.abs(l - lane);
          if (BLOCK[ch] || step > reach) continue;
          const k = step * .8 + (ch === 'S' || ch === 'B' ? -2.2 : ch === '.' ? 0 : .7) + R() * 1.1;
          if (k < cost) { cost = k; best = l; }
        }
        if (best < 0) { c = c.slice(0, lane) + '.' + c.slice(lane + 1); best = lane; }  // 真的過不去就挖一個洞
        lane = best;
        if (s < this.noGap && c.includes('G')) c = c.replace(/G/g, 'J');                 // 彈床落地的地方不能有洞
        const no = seg.obs.length, ng = seg.gaps.length;
        this.place(seg, c, s);
        const made = [...seg.obs.slice(no), ...seg.gaps.slice(ng)];
        rows.push({ s, lane, c: c[lane], f: Math.min(s, ...made.map(o => o.s0)), e: Math.max(s, ...made.map(o => o.s1)) });
        prev = c[lane];
        if (c.includes('L')) hullEnd = s + TYPES.hull.d;
      };
      this.noGap = -1;

      if (seg.id === 0 && this.tutorial) {
        s = C.START_S + 42;
        for (const [c, key] of [['.X.', 'lane'], ['JJJ', 'jump'], ['RRR', 'roll']]) {
          seg.hints.push({ s: s - v * 2.75, key });
          put({ c }, 2);
          s += v * 3.3;
        }
      } else {
        while (true) {
          const p = this.pattern(hard, seg.id === 0 && !this.has.boss);
          const flip = R() < .5;
          let ok = true;
          for (const r of p.rows) {
            const c = flip ? [...r.c].reverse().join('') : r.c;
            const worst = [...c].reduce((m, ch) => BLOCK[ch] ? m : Math.max(m, need(prev, ch)), .6);
            const dt = Math.max(worst, base * r.k * (.92 + R() * .2));
            const ns = Math.max(s + dt * v, hullEnd > s && !c.includes('L') ? s + dt * v : hullEnd + v * .3);
            const tail = c.includes('L') ? TYPES.hull.d + 4 : 4;
            if (ns + tail > end) { ok = false; break; }
            s = ns;
            put({ c }, dt);
            if (c.includes('S')) this.noGap = s + v * FLY * 1.7;
          }
          if (!ok) break;
          // 彈床飛完要有一塊空地可以落地；水流衝完也留一口氣
          if (p.f === 'spring') s = Math.max(s, rows[rows.length - p.rows.length].s + v * (FLY + .1)); if (p.f === 'surge') s += v * .55;
          if (R() < .28 - .16 * hard) s += v * (.5 + R() * .7);                       // 偶爾喘口氣
        }
      }
      rows.push({ s: end, lane, c: '.', f: end, e: end });
      this.treasure(seg, rows, v);
    }

    pattern(hard, plain) {
      let list = PATTERNS.filter(p => p.d <= hard && p !== this.lastPat && (!p.f || !plain && this.has[p.f]));
      // 難度上來之後，太簡單的排法變少；新玩法不受影響，而且太久沒出現就提高機會
      for (const f of ['spring', 'puffer', 'surge', 'slider']) this.dry[f] = this.lastPat && this.lastPat.f === f ? 0 : (this.dry[f] || 0) + 1;
      const due = !plain && this.focus.filter(f => this.dry[f] > 4 && list.some(p => p.f === f)).sort((a, b) => this.dry[b] - this.dry[a])[0]; if (due) list = list.filter(p => p.f === due);   // 這一關的主角太久沒出現，就輪到它
      const wt = p => p.f === 'boss' || p.f === 'bomb' ? p.w * 2.2 : p.f ? p.w * Math.min(2.2, .25 + this.dry[p.f] * .13) * (this.focus.includes(p.f) ? 5 : 1) : p.w * (p.d < hard - .35 ? .35 : 1);
      let r = this.R() * list.reduce((a, p) => a + wt(p), 0);
      for (const p of list) if ((r -= wt(p)) <= 0) return this.lastPat = p;
      return this.lastPat = list[list.length - 1];
    }

    // 把一排代號變成真正的障礙；相鄰同類的合併成一個寬的
    place(seg, c, s) {
      const look = LOOK[G.ZONES[seg.zone].id], R = this.R;
      const add = (type, a, b, extra) => {
        const t = TYPES[type], m = t.k === 'X' || t.k === 'L' ? .98 : 1.02;
        seg.obs.push({ type, k: t.k, a, b, s0: s - t.d / 2, s1: s + t.d / 2, y0: t.y0, y1: t.y1,
          x0: G.laneX(a) - m, x1: G.laneX(b) + m, r: R(), ...extra });
      };
      for (let l = 0; l < 3; l++) {
        const ch = c[l];
        let e = l;
        while (e < 2 && c[e + 1] === ch) e++;
        if (ch === 'G') {
          const len = Math.max(3.6, seg.v * .27);
          seg.gaps.push({ s0: s - len / 2, s1: s + len / 2, a: l, b: e, full: l === 0 && e === 2 });
          l = e;
        } else if (ch === 'S' || ch === 'B') {
          seg.pads.push({ type: ch === 'S' ? 'spring' : 'surge', s, x: G.laneX(l), lane: l, used: 0 });
        } else if (ch === 'P') add('puffer', l, l);
        else if (ch === 'b') add('bomb', l, l);
        else if (ch === 'T') add('tentacle', l, l, { from: l === 0 ? -1 : l === 2 ? 1 : R() < .5 ? -1 : 1 });
        else if (ch === 't') { add('tentlow', l, e, { from: R() < .5 ? -1 : 1 }); l = e; }
        else if (ch === 'M') add('slider', l, l, { from: l === 0 ? 1 : l === 2 ? -1 : R() < .5 ? -1 : 1 });
        else if (ch === 'J' && e > l) {
          // 會噴的水柱要橫跨整條路才合理
          let ty = this.pick(look.JJ);
          if (ty === 'jetlow' && e - l < 2) ty = 'column';
          add(ty, l, e); l = e;
        } else if (ch === 'J') {
          const roll = seg.hard > .3 && c === '.J.' && R() < .6;
          add(roll ? 'roller' : this.pick(look.J), l, l, roll ? { from: R() < .5 ? -1 : 1 } : null);
        } else if (ch === 'R' && e - l === 2) { add(this.pick(look.RR), 0, 2); l = e; }
        else if (ch === 'R') add(this.pick(look.R), l, l);
        else if (ch === 'X') add(this.pick(look.X), l, l);
        else if (ch === 'L') {
          const d = TYPES.hull.d;
          add('hull', l, l, { s0: s - 1, s1: s - 1 + d });
        }
      }
    }

    // 沿著示範路線放珍珠與殼
    treasure(seg, rows, v) {
      const R = this.R, P = seg.pearls, gap = 1.75 * Math.sqrt(v / 13);
      const g = G.gravity, T = C.JUMP_T;
      const add = (s, x, y) => P.push({ s, x, y, got: 0 });
      const gold = this.mods.includes('gold'), rich = seg.rich || gold ? 1 : seg.id === 0 ? .6 : .58;

      for (let i = 0; i < rows.length - 1; i++) {
        const a = rows[i], b = rows[i + 1];
        const xa = G.laneX(a.lane), xb = G.laneX(b.lane);
        // 放殼的位置：前一排過完、來得及換道之後，到下一排之前的正中間
        const lo = a.e + 1.4 + v * .2 * Math.abs(a.lane - b.lane), hi = b.f - 1.8;
        if (hi > lo) seg.slots.push({ s: Math.max(lo, Math.min(hi, (a.e + b.f) / 2)), lane: b.lane });

        const arc = (b.c === 'J' || b.c === 'G' || b.c === 'P') && R() < .75;
        const from = Math.max(a.e + 1.5, a.c === '.' ? 0 : a.s + v * .36), to = arc ? b.s - v * T / 2 : b.f - 1.2;
        if (R() < rich && to - from > gap * 2) {
          const n = Math.min(seg.rich || gold ? 12 : 8, Math.floor((to - from) / gap));
          const s0 = to - n * gap, bend = Math.min((to - from) / 2, Math.max(v * .16, 1.5)), m = (from + to) / 2;
          for (let j = 0; j <= n; j++) {
            const s = s0 + j * gap;
            let t = Math.min(1, Math.max(0, (s - m + bend) / (2 * bend)));
            t = t * t * (3 - 2 * t);
            add(s, xa + (xb - xa) * t, .72);
          }
          if (arc) {
            const cnt = Math.max(5, Math.round(v * T / gap));
            for (let j = 1; j < cnt; j++) {
              const t = j / cnt * T;
              add(b.s - v * T / 2 + v * t, xb, .72 + G.jumpV * t - g * t * t / 2);
            }
          }
        }
      }

      // 彈床：整條飛行路線都是珍珠，最高點有一顆大的
      for (const p of seg.pads) if (p.type === 'spring') {
        const n = Math.max(10, Math.round(v * FLY / 1.7)), v0 = G.jumpV * C.SPRING_K;
        for (let j = 2; j < n - 1; j++) { const t = j / n * FLY; add(p.s + v * t, p.x, .72 + v0 * t - g * t * t / 2); }
        const top = P[P.length - (n >> 1)]; if (top) top.big = 1;
      }
      // 其他地方偶爾也有大珍珠
      if (P.length > 14 && R() < (gold ? .9 : .4)) { const q = P[P.length * (.3 + R() * .6) | 0]; if (q.y < 1) q.big = 1; }

      // 殼：依距離排，越後面越稀少；岔路的「殼路」一定有一個
      const plan = !(seg.id === 0 && this.tutorial) && seg.shellAt < seg.d0 + seg.len;
      if (seg.gift || plan) {
        const slot = seg.gift ? seg.slots[Math.min(1, seg.slots.length - 1)] : seg.slots.find(q => q.s >= Math.max(40, seg.shellAt - seg.d0));
        if (slot) {
          this.putShell(seg, slot);
          seg.shellAt = Math.max(seg.shellAt, seg.d0 + slot.s) + 320 + seg.hard * 260 + R() * 220;
        }
      }
      if (seg.id === 0 && this.tutorial) return;
      // 道具、集字、寶箱、砲彈：各挑一個還空著的位置
      const spot = () => { const q = seg.slots.filter(q => !q.used && q.s > (seg.id ? 4 : 40)); return q.length > 1 ? q[R() * q.length | 0] : null; };
      const give = (kind, type) => { const q = spot(); if (q) this.putItem(seg, q, kind, type); return !!q; }, has = this.has;
      if (has.boss) for (let n = 0; n < 2; n++) give('ammo', 'ammo');
      if (has.power && R() < (this.dry.power = (this.dry.power || 0) + .3)) { if (give('power', this.pick(Object.keys(G.POWERS)))) this.dry.power = 0; }
      if (has.letter) for (let n = R() < (this.stage ? .8 : .6) ? 1 : 0; n > 0; n--) { let k = 0; while (this.got[this.li % 4] && k++ < 4) this.li++; if (k < 4 && give('letter', 'L' + this.li % 4)) this.li++; }
      // 鯨魚：用另一組亂數決定，才不會動到整條路線的排法
      const Q = G.rng(seg.seed ^ 0x5a5a), free = seg.slots.filter(q => !q.used && q.s > 12 && q.s < seg.len * .7);
      if (has.whale && !has.boss && seg.id > 1 && !seg.goal && free.length > 1 && seg.id - (this.whaleAt ?? -1) > 2 && (this.focus.includes('whale') || Q() < .45)) {
        const q = free[Q() * free.length | 0]; q.used = true; this.whaleAt = seg.id; seg.pads.push({ type: 'whale', s: q.s, x: G.laneX(q.lane), lane: q.lane, used: 0 });
      }
      if (has.chest && R() < (this.dry.chest = (this.dry.chest || 0) + .2)) { if (give('chest', 'chest')) this.dry.chest = 0; }
      if (has.rail && !has.boss && seg.id > 0 && !seg.goal && !seg.pads.some(p => p.type === 'whale') && seg.id - (this.railAt ?? -2) > 1 && (this.focus.includes('rail') || Q() < .75)) this.layRail(seg, v, Q);
    }

    /* 滑軌：從一個空位起跳，兩到四截軌道左右交錯，重疊的地方約半秒，讓人換過去。
       跟鯨魚一樣用另一組亂數，放在最後，原本的路線一點都不會變 */
    layRail(seg, v, Q) {
      const u = v * 1.15, end = seg.len - C.W - v * 1.5, lap = u * .55, one = u * 1.25;      // u：滑行的速度
      const free = seg.slots.filter(q => !q.used && q.s > 12 && q.s + 2 + u * 1.1 + one - lap < end); if (!free.length) return;
      const q = free[Q() * Math.min(3, free.length) | 0], parts = [{ lane: q.lane, s0: q.s + 1.5, s1: q.s + 2 + u * 1.1 }];
      while (parts.length < 4) {
        const a = parts[parts.length - 1], s0 = a.s1 - lap, s1 = s0 + one; if (s1 > end) break;
        parts.push({ lane: a.lane === 1 ? Q() < .5 ? 0 : 2 : 1, s0, s1 });
      }
      // 滑完掉下來的地方（約 .3～.9 秒後）不要剛好是斷路：往回縮一點
      const last = parts[parts.length - 1], hole = () => seg.gaps.some(g => g.s1 > last.s1 + v * .3 && g.s0 < last.s1 + v * .9); for (let k = 0; k < 8 && hole(); k++) last.s1 -= v * .06;
      const rail = { s0: parts[0].s0, s1: last.s1, parts }; q.used = true; this.railAt = seg.id; seg.rails.push(rail);
      seg.pads.push({ type: 'rail', s: q.s, x: G.laneX(q.lane), lane: q.lane, used: 0, rail });
      const add = (s, l, big) => seg.pearls.push({ s, x: G.laneX(l), y: C.RAIL_Y + .7, got: 0, rail: 1, big });
      parts.forEach((p, i) => { const a = i ? parts[i - 1].s1 + 1.2 : p.s0 + u * .35, b = (i < parts.length - 1 ? parts[i + 1].s0 : p.s1) - .5; if (i) add(a, p.lane, 1); for (let s = a + (i ? 2 : 0); s < b; s += 1.9) add(s, p.lane, 0); });   // 換過去的獎賞：一顆大珍珠
    }

    putItem(seg, slot, kind, type) {
      slot.used = true; const it = { kind, type, s: slot.s, x: G.laneX(slot.lane), y: 1.0, got: 0 };
      seg.items.push(it); for (const p of seg.pearls) if (Math.abs(p.s - it.s) < 1.7 && Math.abs(p.x - it.x) < 1.2) p.got = 1;
      return it;
    }

    // 騎鯨魚時的空中珍珠：直線、斜線、蛇形輪流，中間夾大珍珠
    sky(seg, s, m) {
      const a = Math.max(-C.W, s), b = Math.min((seg.goal || 1e9) - 2, seg.len, s + m); let i = 0;
      for (let q = a; q < b; q += 1.7, i++) { const w = seg.d0 + q, k = Math.floor(w / 34) % 3, x = k === 0 ? Math.sin(w * .16) * C.LANE : k === 1 ? C.LANE * (Math.floor(w / 11) % 3 - 1) : Math.cos(w * .09) * C.LANE; seg.pearls.push({ s: q, x, y: C.RIDE_Y + .7, got: 0, big: i % 11 === 10 ? 1 : 0, fever: 1 }); }
      return Math.max(0, m - (seg.len - s));
    }

    // 狂潮：從 s 開始往前 m 公尺，鋪一條左右擺動的珍珠大道
    shower(seg, s, m) {
      const a = Math.max(C.W + 1, s), b = Math.min((seg.goal || 1e9) - 2, seg.len - C.W, s + m); let i = 0;
      for (let q = a; q < b; q += 1.45, i++) { const x = Math.sin((seg.d0 + q) * .11) * C.LANE; seg.pearls.push({ s: q, x, y: .72, got: 0, big: i % 14 === 13 ? 1 : 0, fever: 1 }); }
      return Math.max(0, m - (seg.len - s));
    }

    putShell(seg, slot, R = this.R) {
      const list = G.DROP_SHELLS.filter(t => t !== seg.lastShell), type = list[Math.min(list.length - 1, R() * list.length | 0)];
      seg.lastShell = type;
      return this.putItem(seg, slot, 'shell', type);
    }

    /* 沒殼的時候定時呼叫：確保前方不遠處有殼，沒有就補在最近的空位；
       如果中間隔著岔路，兩邊都補。 */
    rescueShell(seg, s, v) {
      const go = (g, off) => {                                               // off：這段起點離螃蟹多遠
        if (g.items.some(i => i.kind === 'shell' && !i.got && off + i.s > 1 && off + i.s < v * (C.RESCUE + 3))) return;
        const slot = g.slots.find(q => !q.used && off + q.s > v * C.RESCUE);
        if (slot) this.putShell(g, slot, this.S);
        else for (const e of g.exits) if (e.seg) go(e.seg, off + g.len);
      };
      go(seg, -s);
    }
  }

  G.Track = Track;
})();
