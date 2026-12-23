'use strict';
/* 聲音：沒有任何音檔。樂器是用算式做成的短取樣，音效即時合成。
   配樂是為這個遊戲新寫的：D 小調、32 小節（主題、推進、過橋、變奏），
   十個場地各有自己的主奏樂器和鼓，跑得越快拍子越快。狂潮和頭目戰是蓋在編制上面的另一層，過關另有一首短曲。 */
(() => {
  const TAU = Math.PI * 2, SR = 32000, VOL = .9;
  const { sin, exp, min, max, abs, random } = Math;
  const PITCH = { C: 0, 'C#': 1, D: 2, E: 4, F: 5, G: 7, 'G#': 8, A: 9, Bb: 10, B: 11 };
  const midi = n => PITCH[n.slice(0, -1)] + (+n.slice(-1) + 1) * 12;
  const hz = m => 440 * 2 ** ((m - 69) / 12);

  /* ───────── 樂譜 ───────── */
  // 和弦：根音＋三個中音
  const CHORD = Object.fromEntries(Object.entries({
    Dm: 'D2 A3 D4 F4', Bb: 'Bb1 Bb3 D4 F4', C: 'C2 G3 C4 E4', F: 'F2 A3 C4 F4', Gm: 'G2 G3 Bb3 D4', A: 'A1 A3 C#4 E4',
  }).map(([k, v]) => [k, v.split(' ').map(midi)]));
  // 一行一小節：和弦｜音@第幾個十六分音符
  const score = text => text.trim().split(/\n\s*/).map(l => {
    const [c, m] = l.split('|'), lead = [], ev = m.split(' ').map(x => x.split('@')).map(([n, s]) => [midi(n), +s]);
    ev.forEach(([n, s], i) => { lead[s] = { n, len: (i + 1 < ev.length ? ev[i + 1][1] : 16) - s }; });
    const [root, ...tri] = CHORD[c.trim()]; return { root, tri, lead };
  });
  const SONG = score(`
    Dm|D5@0 F5@3 E5@6 D5@8 A4@11 C5@14
    Dm|D5@0 A4@6 C5@8 D5@10 F5@12
    Bb|D5@0 F5@3 G5@6 F5@8 D5@11 C5@14
    C |E5@0 G5@3 E5@6 C5@8 G4@12
    Dm|A5@0 F5@3 E5@6 D5@8 A4@11 C5@14
    F |F5@0 A5@3 G5@6 F5@8 C5@11 A4@14
    Gm|Bb4@0 D5@3 G5@6 F5@8 D5@10 Bb4@12
    A |A4@0 E5@3 C#5@6 A4@12 C#5@14

    Bb|F5@0 F5@2 G5@5 Bb5@8 F5@11 D5@14
    C |G5@0 G5@2 A5@5 C6@8 G5@11 E5@14
    Dm|A5@0 F5@4 D5@6 A4@10 D5@12 F5@14
    Dm|A5@0 G5@3 F5@6 E5@8 D5@12
    Bb|D5@0 F5@2 Bb5@5 A5@8 F5@11 D5@14
    F |C5@0 F5@2 A5@5 G5@8 F5@11 C5@14
    Gm|D5@0 G5@3 F5@6 D5@8 Bb4@10 G4@13
    A |A4@0 C#5@2 E5@4 G5@8 E5@10 C#5@12 E5@14

    Gm|D5@0 Bb4@8 D5@12
    Dm|F5@0 E5@6 D5@8 A4@12
    Bb|F5@0 D5@8 F5@12
    F |A5@0 G5@6 F5@8 C5@12
    Gm|G5@0 F5@8 D5@10
    Bb|F5@0 D5@6 Bb4@8 D5@12
    C |E5@0 G5@6 E5@10 C5@14
    A |E5@0 C#5@4 A4@8

    Dm|D5@0 F5@3 E5@6 D5@8 D5@10 C5@11 A4@12 C5@14
    Dm|D5@0 A4@3 D5@6 F5@8 G5@10 A5@12
    Bb|Bb5@0 F5@3 G5@6 F5@8 D5@11 F5@14
    C |G5@0 E5@3 C5@6 D5@8 E5@10 G5@12
    Dm|A5@0 F5@3 D5@6 F5@8 E5@11 D5@14
    F |C5@0 F5@3 A5@6 C6@8 A5@11 F5@14
    Gm|G5@0 D5@3 Bb4@6 D5@8 F5@10 G5@12 F5@14
    A |E5@0 C#5@6 A4@8`);
  // 過關曲：同一個節奏動機搬到 F 大調，八小節彈兩輪，接在過關的號角（也是 F）後面
  const WIN = score(`
    F |C5@0 F5@3 A5@6 G5@8 F5@11 A5@14
    C |G5@0 E5@3 C5@6 E5@8 G5@12
    Dm|F5@0 A5@3 D6@6 C6@8 A5@11 F5@14
    Bb|G5@0 F5@3 D5@6 F5@8 D5@12
    F |A5@0 C6@3 A5@6 F5@8 G5@10 A5@12
    Gm|Bb5@0 A5@3 G5@6 D5@8 G5@12
    C |G5@0 A5@3 Bb5@6 G5@8 E5@11 C5@14
    F |F5@0 A5@3 F5@6 C5@8`);

  /* 十個場地的編制。鼓譜一格一個十六分音符：X 重、x 輕。bass 是 [第幾格, 比根音高幾個半音]，off 是反拍伴奏落在哪幾格。
     lead 主奏、alt 第二輪跟它一問一答的樂器、harm 低聲部、comp 伴奏。vol 是量過響度後把各區拉齊的音量。
     後六區多幾樣選配：oct 主奏移幾個半音、twin 疊奏 [樂器, 高幾個半音, 音量]、strum 伴奏像烏克麗麗那樣刷、talk 兩種主奏每兩小節對話、gliss 段落開頭刮奏、gong 鑼、far 遠處的祭典小鼓、sand 沙鈴的大小 */
  const KIT = [
    { vol: 0.67, swing: .06, lead: 'mar', alt: 'lute', harm: 'lute', comp: 'lute', off: [2, 6, 10, 14], bass: [[0, 0], [3, 0], [6, 12], [10, 7], [13, 0]],     // 珊瑚街：木琴、輕快
      kick: 'X.......x..X....', clap: '....X.......X...', shake: 'x.X.x.X.x.X.x.X.', wood: '...x..X....x..X.' },
    { vol: 0.69, swing: .08, lead: 'lute', alt: 'mar', harm: 'mar', comp: 'mar', off: [4, 7, 12, 15], bass: [[0, 0], [6, 0], [8, 7], [14, 12]], roll: 1,       // 沉船市集：撥弦輪指、手鼓
      kick: 'X.....x.X.......', clap: '....X.......X..x', shake: '..X...X...X...X.', tom: '...x..x...x..xx.', ding: 'x...............' },
    { vol: 0.75, swing: 0, lead: 'bell', alt: 'reed', harm: 'mar', comp: 'mar', arp: 1, bass: [[0, 0], [10, 0], [12, 7]], pad: 1, echo: .5,                     // 夜光溝：鐘琴、半拍鼓、回音
      kick: 'X.........x.....', clap: '........X.......', shake: 'x.xXx.xXx.xXx.xX', wood: '......x.......x.' },
    { vol: 0.58, swing: 0, lead: 'reed', alt: 'bell', harm: 'mar', comp: 'mar', off: [0, 3, 6, 11], low: 1, bass: [[0, 0], [3, 0], [6, 0], [8, 0], [11, 12], [14, 7]],   // 鯨落道：骨笛、大鼓
      kick: 'X..x....X..x....', tom: '......X...X.x.X.', wood: '..x..x...x...x..', shake: '....X.......X...', rattle: '..x...x...x...xx' },
    { vol: 0.72, swing: .03, lead: 'ice', alt: 'bell', harm: 'ice', comp: 'lute', off: [3, 6, 11, 14], bass: [[0, 0], [8, 7], [11, 12]], pad: 1, echo: .32,        // 冰晶峽：玻璃鐘琴、雪橇鈴，鼓打得很空
      kick: 'X.....x...X.....', clap: '............x...', wood: '....x..x....x..x', jing: 'x.x.X.x.x.x.X.xx' },
    { vol: 0.57, swing: .05, lead: 'lute', oct: -12, twin: ['lute', 12, .4], alt: 'reed', harm: 'mar', comp: 'mar', off: [0, 6], low: 1, roll: 2, bass: [[0, 0], [3, 0], [6, 0], [8, 0], [10, 12], [11, 7], [14, 0]],   // 火山灶：低八度的輪指、手鼓咚咚搭搭
      kick: 'X.....X.X..x....', clap: '............X...', tom: '..x.X...x.x.X...', tek: 'x.xX..xxx.xX.xxx', rattle: '....x.......x.xx' },
    { vol: 0.65, swing: 0, lead: 'lute', twin: ['bell', 12, .5], alt: 'bell', harm: 'mar', comp: 'lute', off: [4, 6, 12, 14], bass: [[0, 0], [4, 7], [8, 12], [12, 7]], gliss: 1, gong: 1,          // 龍宮城：撥弦疊鐘、刮奏、大鑼、木魚
      kick: 'X...x...X...x.x.', clap: '....X.......X...', wood: '..x...x...x.x.x.', jing: 'x...x...x...x.xx', tom: '..............xx' },
    { vol: 0.6, swing: 0, lead: 'syn', twin: ['ice', 12, .4], alt: 'bell', harm: 'syn', comp: 'syn', arp: [0, 2, 4, 1, 3, 5, 2, 4, 5, 3, 1, 4, 2, 0, 2, 4], bass: [[0, 0], [6, 0], [8, 0], [14, 7]], pad: 1, echo: .55,   // 水母星河：電子撥奏、會繞圈的分解和弦、長回音
      kick: 'x...x...x...x...', clap: '....X.......X...', shake: '..x...x...x...x.', wood: '.......x......x.' },
    { vol: 0.64, swing: .1, lead: 'mar', twin: ['lute', 0, .3], alt: 'lute', harm: 'mar', comp: 'lute', strum: 1, off: [0, 4, 6, 10, 12, 14], bass: [[0, 0], [6, 7], [8, 12], [14, 7]], sand: 1.5,     // 金沙灘：刷弦、木琴，沙鈴走在最前面
      kick: 'X...x...X...x...', clap: '...x..X....x..X.', shake: 'X.xxX.xxX.xxX.xx', wood: '..x..x....x..x..' },
    { vol: 0.64, swing: .12, lead: 'lute', alt: 'reed', talk: 1, harm: 'reed', comp: 'mar', off: [3, 6, 11, 14], bass: [[0, 0], [6, 7], [11, 7], [14, 0]], pad: 1,                                  // 夕陽碼頭：撥弦和骨笛慢慢聊，遠處有人在打祭典小鼓
      kick: 'X.....x...X.....', clap: '....x.......x...', shake: 'x.xxx.xxx.xxx.xx', far: 'X..xX.x.X.xxX.X.' },
  ];
  // 狂潮：踩四拍的大鼓、反拍開鈸、八度跳的低音，主旋律上面疊一層高八度的鐘。頭目戰：低音一直往下一個根音的半音下方逼近。gain 把加層之後的響度拉回來
  const HOT = { gain: .92, kick: 'X...X...X...X...', clap: '....X.......X..x', open: '..X...X...X...X.', bass: [[0, 0], [2, 12], [4, 0], [6, 12], [8, 0], [10, 12], [12, 0], [14, 12]], twin: ['bell', 12, .55], spark: 1, drive: 1 };
  const FOE = { gain: .88, swing: 0, kick: 'X..X..X.X..X..X.', clap: '....X.......X..x', tom: '..x..x.x..x..xXX', tek: 'x.xxx.xxx.xxx.xx', bass: [[0, 0], [2, 0], [3, 0], [6, -1], [8, 0], [10, 0], [11, 0], [14]], stab: [0, 3, 6], drive: 1 };
  const LIFT = { 2: .9, 3: 1.06, 5: 1.12 };                                                       // 加層之後有幾區特別響或特別悶，量過再補
  const MIX = {}, arrange = (z, foe, hot) => foe || hot ? MIX[z * 4 + foe * 2 + hot] ??= { ...KIT[z], ...foe && FOE, ...hot && HOT, vol: KIT[z].vol * (hot ? HOT.gain : FOE.gain) * (LIFT[z] || 1) } : KIT[z];
  const CALM = { title: { vol: 1, swing: .04 }, over: { vol: 1, swing: 0, echo: .45 }, win: { vol: .7, swing: .1 } };
  const LOUD = { mar: 1, lute: 1, bell: .62, reed: .55, ice: .62, syn: .75 }, ARP = [0, 1, 2, 3, 2, 1, 2, 3];
  const FILL = [0, 0, 0, 0, 0, 0, 0, 0, .5, 0, .6, .5, .75, .6, .9, 1];

  /* ───────── 樂器取樣：fn(秒, 相位) → 振幅 ───────── */
  const noise = () => random() * 2 - 1;
  const rough = (lo, hi) => { let a = 0, b = 0; return () => { a += (noise() - a) * hi; b += (a - b) * lo; return a - b; }; };   // 簡易帶通噪音
  const INST = {
    mar: ['A3', 'E5'].map(n => [n, 1.1, (t, p, f) => sin(p) * exp(-t * (3 + f / 150)) + .30 * sin(4 * p) * exp(-t * (20 + f / 50)) + .05 * sin(9.8 * p) * exp(-t * 80)]),
    lute: ['D4', 'D5'].map(n => [n, 1.2, (t, p) => { let y = 0; for (let h = 1; h < 11; h++) y += sin(Math.PI * h * .21) / h * sin(p * h * (1 + .0003 * h * h)) * exp(-t * (2.4 + h * 1.5)); return y; }]),
    bell: ['D5', 'D6'].map(n => [n, 1.8, (t, p) => .8 * sin(p) * exp(-t * 2.8) + .22 * sin(2 * p) * exp(-t * 4) + .26 * sin(2.76 * p) * exp(-t * 7) + .1 * sin(5.4 * p) * exp(-t * 16)]),
    reed: ['D5'].map(n => { const air = rough(.05, .35); return [n, 1.9, (t, p) => { const q = p + .55 * sin(TAU * 5.1 * t) * min(1, t / .4); return (sin(q) + .24 * sin(2 * q) + .07 * sin(3 * q) + air() * (.18 + .8 * exp(-t * 28))) * min(1, t / .035) * exp(-t * .7); }]; }),
    bass: ['D2'].map(n => [n, .8, (t, p) => Math.tanh(1.5 * (sin(p) + .5 * sin(2 * p) * exp(-t * 5) + .3 * sin(3 * p) * exp(-t * 8))) * exp(-t * 3.6)]),
    pad: ['D4'].map(n => [n, 3.4, (t, p) => { let y = 0; for (let h = 1; h < 6; h++) y += (sin(p * h) + .32 * sin(p * h * 1.0036 + h) + .32 * sin(p * h * .9968 + 2 * h)) / h ** 1.9; return y * min(1, t / .7) * min(1, (3.4 - t) / 1.4); }]),
    ice: ['A5'].map(n => [n, 1.4, (t, p) => (sin(p) + .4 * sin(1.004 * p)) * exp(-t * 3.4) + .42 * sin(3.01 * p) * exp(-t * 7) + .2 * sin(6.3 * p) * exp(-t * 15)]),          // 玻璃琴：比鐘乾淨，兩個差一點點的音會閃
    syn: ['A4'].map(n => [n, 1.4, (t, p) => { const e = exp(-t * 5); return (sin(p + 1.5 * e * sin(p)) + .6 * sin(1.005 * p + 1.1 * e * sin(2.01 * p))) * exp(-t * 2.6) * min(1, t / .006); }]),   // 電子撥奏：一開始亮，馬上變圓
  };
  const DRUM = {
    kick: [.34, t => sin(TAU * (46 * t + 118 / 36 * (1 - exp(-t * 36)))) * exp(-t * 12) + .3 * noise() * exp(-t * 300)],
    tom: [.42, t => sin(TAU * (88 * t + 64 / 20 * (1 - exp(-t * 20)))) * exp(-t * 9) + .22 * noise() * exp(-t * 110)],
    clap: (() => { const n = rough(.12, .42); return [.22, t => n() * (t < .024 ? .75 * exp(-(t % .012) * 190) : exp(-(t - .024) * 30))]; })(),
    shake: (() => { const n = rough(.8, 1); return [.09, t => n() * min(1, t / .007) * exp(-t * 58)]; })(),
    wood: [.09, t => sin(TAU * 980 * t) * exp(-t * 70) + .45 * sin(TAU * 1510 * t) * exp(-t * 95)],
    ding: [1.1, t => (sin(TAU * 2637 * t) + .5 * sin(TAU * 4390 * t) * exp(-t * 3)) * exp(-t * 5)],
    rattle: (() => { const n = rough(.55, .9); let e = 0; return [.16, t => { if (random() < .006) e = 1; e *= .985; return n() * e * exp(-t * 14); }]; })(),
    crash: (() => { let a = 0; return [1.2, t => { const x = noise(); a += (x - a) * .6; return (x - a) * (exp(-t * 3.6) + .7 * exp(-t * 22)); }]; })(),
    tek: [.11, t => sin(TAU * 640 * t) * exp(-t * 55) + .5 * sin(TAU * 1170 * t) * exp(-t * 75) + .5 * noise() * exp(-t * 170)],
    jing: [.16, t => (.5 * noise() + sin(TAU * 5210 * t) + .8 * sin(TAU * 6870 * t) + .6 * sin(TAU * 8260 * t)) * min(1, t / .003) * exp(-t * 34)],
  };

  /* ───────── 開場的準備：全部在按下開跑之前做完，按下去才不會頓 ───────── */
  // 取樣趁瀏覽器空閒時一點一點算。還沒算好的音先不出聲
  const TONE = {}, BEAT = {}, IR = []; for (const k in INST) TONE[k] = INST[k].map(([n]) => ({ m: midi(n), buf: null }));
  const oven = (function* () {
    const wave = function* (dur, fn, f = 0) {
      const n = dur * SR | 0, b = new AudioBuffer({ length: n, sampleRate: SR, numberOfChannels: 1 }), d = b.getChannelData(0); let pk = 0;
      for (let i = 0; i < n; i++) { if (!(i & 511)) yield; const t = i / SR; d[i] = fn(t, TAU * f * t, f) * min(1, i / 48, (n - i) / 320); pk = max(pk, abs(d[i])); }
      for (let i = 0; i < n; i++) d[i] /= pk || 1; return b;
    };
    BEAT.white = yield* wave(3, noise); for (const k in DRUM) BEAT[k] = yield* wave(...DRUM[k]);
    for (const k in INST) for (const [i, [n, dur, fn]] of INST[k].entries()) TONE[k][i].buf = yield* wave(dur, fn, hz(midi(n)));
    for (let k = 0; k < 2; k++) { const d = new Float32Array(52800); let lp = 0; for (let i = 0; i < d.length; i++) { if (!(i & 2047)) yield; const u = i / d.length; lp += (noise() - lp) * (.75 - .55 * u); d[i] = lp * (1 - u) ** 3; } IR[k] = d; }      // 殘響：越後面越暗的噪音
  })();
  const bake = ms => { const end = performance.now() + ms; while (performance.now() < end) if (oven.next().done) return true; return false; };
  const idle = f => window.requestIdleCallback ? requestIdleCallback(f, { timeout: 100 }) : setTimeout(f, 25);
  if (window.AudioBuffer) {
    (function soon(d) { if (!bake(d && d.timeRemaining ? min(10, max(3, d.timeRemaining() - 2)) : 3)) idle(soon); })();
    // 瀏覽器第一次用到聲音時，要先叫醒系統的音訊服務，畫面會卡住 70～100 毫秒。先載入一小段無聲的檔案（不播放），讓它在背景醒來
    const a = document.createElement('audio'); a.muted = true; a.preload = 'auto'; a.src = 'data:audio/wav;base64,UklGRmQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YUAAAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICA';
  }

  class Audio {
    #mode = 'title';
    constructor() {
      this.bpm = 104; this.zone = 0; this.danger = 0; this.muted = false; this.paused = false; this.hidden = false;
      this.step = 0; this.next = 0; this.key = 0; this.combo = this.run = this.hops = 0; this.ran = -9; this.last = {}; this.stale = true; this.rope = null;
      this.fever = this.boss = this.hot = this.foe = false; this.area = 0; this.pulse = 0; this.party = 0; this.grid = []; this.crowd = {}; this.ends = [];
    }

    get mode() { return this.#mode; }
    set mode(m) {
      if (m === this.#mode && !this.anew) return; this.#mode = m; this.anew = this.grind = false; this.stale = true; this.step = this.party = 0; if (m !== 'win') this.key = 0; if (!this.ctx) return;       // 過關曲留在原調，才接得上號角
      this.next = this.ctx.currentTime + (m === 'run' ? .08 : .4); if (m === 'over') this.cut(2600, .8); if (m === 'win') this.cut(15000, .1);     // 結算時，配樂從水底慢慢浮上來
    }

    /* 第一次點擊時呼叫；之後再呼叫只會把被系統中斷的聲音叫醒 */
    start() {
      if (this.ctx) return this.sync();
      const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
      try { this.init(new A({ latencyHint: 'interactive' })); } catch { this.ctx = null; this.start = () => {}; return; }      // 這台裝置出不了聲音，不再試
      this.timer = setInterval(() => this.tick(), 40); this.hidden = document.hidden;
      document.addEventListener('visibilitychange', () => { this.hidden = document.hidden; this.sync(); });
      for (const e of ['touchend', 'pointerup', 'keydown']) addEventListener(e, () => { if (this.ctx.state !== 'running') this.sync(); }, { passive: true });     // 手機接完電話回來，碰一下就恢復
      this.sync();
    }

    gain(v, to) { const g = this.ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }

    /* 接線。測試時會塞離線的 context 進來 */
    init(c) {
      this.ctx = c; while (!BEAT.white) oven.next();                                                  // 大浪和水聲都靠這段噪音，一定要先有
      // 總輸出：靜音開關 → 去掉超低頻 → 圓滑的上限，再怎麼疊也不會爆音
      const clip = c.createWaveShaper(), curve = new Float32Array(1025); for (let i = 0; i < 1025; i++) { const x = (i / 512 - 1) * 2, a = abs(x); curve[i] = Math.sign(x) * (a < .7 ? a : .7 + .27 * Math.tanh((a - .7) / .27)); }
      clip.curve = curve; clip.connect(c.destination);
      const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 32; hp.connect(this.gain(.5, clip));
      this.out = this.gain(this.muted ? 0 : VOL, hp); this.sfx = this.gain(1, this.out);
      this.rev = c.createConvolver(); this.rev.connect(this.gain(.5, this.out));
      // 配樂的原聲和殘響各走一條，一起悶住、一起讓位給音效
      this.paths = [this.out, this.rev].map(to => { const duck = this.gain(1, to), lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 15000; lp.Q.value = .4; lp.connect(duck); return { lp: lp.frequency, duck: duck.gain, in: lp }; });
      this.echo = c.createDelay(1); this.echo.delayTime.value = .29; this.echo.connect(this.gain(.36, this.echo)); this.echo.connect(this.gain(.5, this.paths[0].in));
      // 大浪的低吼：一直在，靠近才大聲，用很慢的起伏做出浪的呼吸
      const s = c.createBufferSource(); s.buffer = BEAT.white; s.loop = true; s.playbackRate.value = .7;
      this.seaF = c.createBiquadFilter(); this.seaF.type = 'lowpass'; this.seaF.frequency.value = 240; this.seaG = this.gain(0, this.sfx);
      const swell = this.gain(.8, this.seaG), lfo = c.createOscillator(); lfo.frequency.value = .17; lfo.connect(this.gain(.2, swell.gain)); lfo.start(); s.connect(this.seaF).connect(swell); s.start();
      this.next = c.currentTime + .1; this.seaL = -1; this.sea(this.danger);
    }

    // 殘響的運算量大，開跑之後再接上
    reverb() { const c = this.ctx, b = c.createBuffer(2, IR[0].length, c.sampleRate); IR.forEach((d, k) => b.getChannelData(k).set(d)); this.rev.buffer = b; }

    /* 換場面（標題、開跑、結算）：開一組新的聲部，舊的淡出，長音才不會壓在新的和弦上 */
    stage() {
      const c = this.ctx, t = c.currentTime, old = this.mix; this.stale = false; this.kit = null; this.hot = false; this.grid.length = 0;
      if (old) { for (const { gain: g } of old) { g.cancelScheduledValues(t); g.setTargetAtTime(0, t, .07); } setTimeout(() => old.forEach(g => g.disconnect()), 900); }
      const [dry, wet, echo] = this.mix = [this.paths[0].in, this.paths[1].in, this.echo].map(to => this.gain(0, to)); this.bus = {};
      for (const [k, pan, rev] of [['lead', -.08, .3], ['harm', .26, .3], ['comp', -.3, .16], ['bass', 0, 0], ['drum', 0, .03], ['hat', .22, .04], ['pad', 0, .35], ['arp', -.2, .3], ['far', .45, .9]]) {
        const b = this.bus[k] = c.createStereoPanner ? c.createStereoPanner() : this.gain(1); if (b.pan) b.pan.value = pan; b.connect(dry); if (rev) b.connect(this.gain(rev, wet));
      }
      this.bus.lead.connect(echo); this.bus.arp.connect(echo);
    }

    get live() { const c = this.ctx; return !!c && (c.state === 'running' || !!c.startRendering); }
    // 剛點下去的那一刻 context 還在醒來，先把音效排進去，醒了就會響
    get awake() { return this.live || !!this.ctx && !this.paused && !this.hidden && performance.now() - this.woke < 600; }

    /* 靜音、暫停、切走分頁都走這裡：先淡出，再真的停下來 */
    sync() {
      const c = this.ctx; if (!c || c.state === 'closed') return; const off = this.paused || this.hidden, g = this.out.gain, t = c.currentTime; clearTimeout(this.sleep);
      g.cancelScheduledValues(t); g.setTargetAtTime(off || this.muted ? 0 : VOL, t + (off ? .05 : 0), .02);                 // 暫停慢一點點才淡出，按鍵聲才聽得到
      if (off) { this.sleep = setTimeout(() => Promise.resolve(c.suspend()).catch(() => {}), 190); return; }
      if (c.state !== 'running') this.woke = performance.now(); Promise.resolve(c.resume()).catch(() => {});                 // 一律叫醒：剛要停下的那一刻，state 還是 running
    }
    mute(m) { this.muted = !!m; if (m) this.sync(); else this.start(); }                                                     // 打開聲音也是一次點擊，還沒開始就順便開始
    pause(p) { this.paused = !!p; this.sync(); }

    sea(level) {
      this.danger = level = min(1, max(0, level || 0));
      if (!this.ctx || level === this.seaL || abs(level - this.seaL) < .02 && level % 1) return; this.seaL = level;           // 每格畫面都會呼叫，有變化才動
      const t = this.ctx.currentTime; this.seaG.gain.setTargetAtTime(.05 + level * .5, t, .25); this.seaF.frequency.setTargetAtTime(230 + level * 560, t, .25);
    }
    cut(f, k) { if (this.ctx) for (const { lp } of this.paths) lp.setTargetAtTime(f, this.ctx.currentTime, k); }
    /* 在滑軌上的摩擦聲：沙沙的繩子，加上一股一股刷過去的節奏，滑越久越亮一點。每格畫面都會設，有變才動；
       用完就整組丟掉，不在軌道上時不花運算。靜音時不做，打開聲音後的下一格自己接上 */
    get grind() { return !!this.rope; }
    set grind(on) {
      on = !!on && !!this.ctx && !this.muted; if (on === !!this.rope) return; const c = this.ctx, t = c.currentTime;
      if (!on) { const { g, src } = this.rope; this.rope = null; g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, .05); for (const s of src) s.stop(t + .4); src[0].onended = () => g.disconnect(); return; }
      const g = this.gain(0, this.sfx), comb = this.gain(.6, g), s = c.createBufferSource(), lfo = c.createOscillator(); s.buffer = BEAT.white; s.loop = true;
      for (const [f, to, q, v] of [[950, 1300, 1.4, .5], [2900, 4100, 3, .42]]) { const b = c.createBiquadFilter(); b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.setTargetAtTime(to, t, 1.2); s.connect(b).connect(this.gain(v, comb)); }
      lfo.type = 'triangle'; lfo.frequency.setValueAtTime(13, t); lfo.frequency.setTargetAtTime(18, t, 1.2); lfo.connect(this.gain(.4, comb.gain)); g.gain.setTargetAtTime(GRIND, t, .06); s.start(t, random() * 2); lfo.start(t); this.rope = { g, src: [s, lfo] };
    }
    muffle(on) { this.cut(on ? 380 : 15000, on ? .08 : .25); }
    // 重要音效出來時，配樂先讓一下
    duck(to, back = .5, hold = .12) { const t = this.ctx.currentTime; for (const { duck: g } of this.paths) { g.cancelScheduledValues(t); g.setTargetAtTime(to, t, .015); g.setTargetAtTime(1, t + hold, back / 3); } }

    /* ───────── 演奏 ───────── */
    tick() {
      if (!this.live) return; const now = this.ctx.currentTime; if (!this.rev.buffer && now > .5 && IR[1]) this.reverb();
      while (this.next < now) this.advance();                                                       // 落後的拍子直接跳過，不補彈
      this.schedule(now + .17);
    }
    schedule(until) { if (this.stale) this.stage(); while (this.next < until) { if (!this.muted) this.play(this.step, this.next); this.advance(); } }
    advance() {
      if (!(this.step & 3) || abs(this.bpm - this.pulse) < 5) this.pulse = this.bpm;                 // 速度突然跳一大段（狂潮、慢動作）就等到下一拍才換
      const sw = this.kit ? this.kit.swing : 0; this.next += 15 / this.tempo * (this.step & 1 ? 1 - sw : 1 + sw); this.step = (this.step + 1) % 2048;
    }
    get tempo() { return min(168, max(70, this.pulse || this.bpm || 118)); }
    get tune() { return 2 ** (this.key / 12); }

    // 彈一個音：挑最接近的取樣再微調音高。只用兩個節點，放完自動回收；力度每次差一點點，比較像人彈的
    note(inst, m, t, vol, bus, dur) {
      const k = m + this.key, s = TONE[inst].reduce((a, b) => b.buf && (!a || abs(b.m - k) < abs(a.m - k)) ? b : a, null); if (!s) return;
      const g = this.shot(s.buf, t, vol * (.93 + .14 * random()), 2 ** ((k - s.m) / 12), bus, dur && t + dur + .08).gain;
      if (dur) { g.setValueAtTime(g.value, t + dur); g.linearRampToValueAtTime(0, t + dur + .07); }
    }
    hit(name, t, vol, rate = 1, bus = 'drum', dur = 0) {
      if (!BEAT[name]) return; const v = vol * (.9 + .2 * random()), g = this.shot(BEAT[name], t, v, rate, bus, dur && t + dur + .05).gain;
      if (dur) { g.setValueAtTime(g.value, t + dur); g.linearRampToValueAtTime(0, t + dur + .045); }
    }
    shot(buf, t, vol, rate, bus, stop) { const s = this.ctx.createBufferSource(), g = this.gain(vol, typeof bus === 'string' ? this.bus[bus] : bus); s.buffer = buf; s.playbackRate.value = rate; s.connect(g); s.start(t); if (stop) s.stop(stop); return g; }

    play(k, t) {
      const run = this.mode === 'run', pass = k >> 9, bar = this.mode === 'over' ? 16 + (k >> 4 & 7) : k >> 4 & 31, i = k & 15, B = SONG[bar], { root, tri, lead } = B, l = lead[i], s16 = 15 / this.tempo;
      // 換海域等到半小節的開頭才換樂器。狂潮下一拍就進來，結束時等到半小節才收
      if (!this.kit || !(i & 7)) { this.area = KIT[this.zone] ? this.zone : 0; this.foe = !!this.boss; this.hot = this.hot && !!this.fever; }
      if (run && this.fever && !this.hot && !(i & 3)) { this.hot = true; this.hit('crash', t, .34, 1, 'hat'); this.hit('kick', t, .3); }
      const K = run ? arrange(this.area, this.foe, this.hot) : CALM[this.mode] || CALM.title;
      if (K !== this.kit) { this.mix.forEach((g, n) => g.gain.setTargetAtTime(n < 2 ? K.vol : K.echo || 0, t, this.kit ? .08 : .001)); this.kit = K; }
      if (this.mode === 'win') return this.cheer(k, i, t, s16);
      if (!run) return this.calm(B, bar, i, t);
      this.tri = tri; this.grid[k & 7] = t;                                                          // 狂潮的珍珠要踩在拍子上、用當下的和弦
      const { lead: who, alt, harm, comp, off, bass, arp, low, twin, drive, oct = 0, sand = 1 } = this.kit, sec = bar >> 3, bridge = sec === 2, rest = bridge && (bar & 7) < 4 && !drive;
      if (bar === 31 && !i) this.key = pass === 1 ? 3 : 0;                                           // 第三輪升小三度。提早一小節換：這小節的 A 和弦升完是 C，正好帶進 F 小調
      // 主旋律；變奏段與第二輪加一個低聲部，第二輪的主題由兩種樂器一問一答
      if (l) {
        const v = (i % 8 ? .235 : .28) * (bridge ? .92 : 1), w = (this.kit.talk || pass & 1 && !sec) && bar & 2 ? alt : who;
        this.note(w, l.n + oct, t, v * LOUD[w], 'lead', w === 'reed' ? l.len * s16 * .92 : 0);
        if (twin) this.note(twin[0], l.n + oct + twin[1], t, v * twin[2] * LOUD[twin[0]], 'lead');
        if (this.kit.roll && l.len > (this.kit.roll > 1 ? 2 : 4)) for (let q = 2; q < l.len - 1; q++) this.note(w, l.n + oct, t + q * s16, v * .32, 'lead', s16 * .8);    // 長音用輪指撐住
        if (sec === 3 || pass & 1 && sec === 1) this.note(harm, this.under(l.n, tri), t, v * .5, 'harm');
      }
      // 伴奏：過橋段和夜光溝用分解和弦（壓在旋律下面），其他用反拍
      if (bridge || arp) { if (arp || !(i & 1)) { const a = arp && arp.length ? arp[i] : ARP[arp ? i & 7 : i >> 1]; this.note(comp, tri[a % 3] + (a > 2 ? 12 : 0), t, arp ? .11 : .15, arp && arp.length ? 'arp' : 'comp', s16 * 3); } }
      else if (this.kit.strum) { if (off.includes(i)) this.strum(comp, tri, t, i % 8 === 4 ? .1 : .075, i & 2, s16 * 1.7); }
      else if (off.includes(i)) for (const n of low ? [tri[0], tri[0] + 12] : [tri[1], tri[2]]) this.note(comp, n + (!low && sec === 1 ? 12 : 0), t, low ? .15 : .135, 'comp', s16 * 1.6);
      if (!i && (this.kit.pad || bridge)) for (const n of tri) this.note('pad', n, t, .038, 'pad', s16 * 15);
      const b = bass.find(b => b[0] === i); if (b) this.note('bass', b.length > 1 ? root + b[1] : SONG[bar + 1 & 31].root - 1, t, .2, 'bass', s16 * 2.6);      // 只寫格子的音：從下一個根音的半音下方逼近
      // 鼓
      const on = (p, hi, lo, bus, rate) => { const x = this.kit[p] && this.kit[p][i]; if (x && x !== '.') this.hit(p, t, x === 'X' ? hi : lo, rate, bus); }, fill = (bar & 7) === 7 && FILL[i];
      if (!rest || !i) on('kick', .36, .24); if (!fill && !rest && !(pass === 0 && bar < 2)) on('clap', .27, .15); if (!rest) on('tom', .26, .17, 'drum', i % 4 ? 1.12 : .94);
      on('shake', .14 * sand, .085 * sand, 'hat', i & 1 ? 1.06 : 1); on('wood', .16, .1, 'hat', i % 4 === 2 ? 1.12 : .92); on('rattle', .17, .17, 'hat'); if (!(bar & 1)) on('ding', .04, .04, 'hat');
      if (fill) this.hit('tom', t, .28 * fill, 1.5 - i * .045);
      if (!(bar & 7) && !i && bar) this.hit('ding', t, .035, .9, 'hat');
      // 新編制才有的：手鼓、雪橇鈴、開鈸、遠處的祭典小鼓、刮奏、鑼
      on('tek', .15, .08, 'hat', i % 4 === 3 ? 1.1 : 1); on('jing', .075, .045, 'hat');
      if (this.kit.far && bar & 1) { const x = this.kit.far[i]; if (x !== '.') { this.hit('tom', t, x === 'X' ? .12 : .06, 1.7, 'far'); this.hit('tek', t, x === 'X' ? .05 : .03, .8, 'far'); } }
      if (this.kit.gliss && (bar & 3) === 3 && i === 12) [62, 65, 67, 69, 72, 74, 77, 79].forEach((n, q) => this.note('lute', n, t + q * s16 / 2, .06 + q * .008, 'harm', s16 * 2));
      if (this.kit.gong && !(bar & 3) && !i) { this.note('bell', root + 12, t, .2, 'pad', 2.6); this.hit('crash', t, .05, .5, 'pad'); }
      if (this.kit.stab && !(bar & 1) && this.kit.stab.includes(i)) this.note('lute', root + (i === 6 ? 19 : 12), t, .17, 'comp', s16 * 1.8);
      if (this.hot) {
        if (!this.fever) { this.hit('tom', t, .2, 1.4 - (i & 7) * .07); return; }                   // 要結束了：一串往下的鼓收尾
        if (this.kit.open[i] === 'X') this.hit('crash', t, .12, 1.7, 'hat', s16 * 1.2); if (!(bar & 3) && !i) this.hit('crash', t, .2, .95, 'hat');
        const a = [0, 1, 2, 3, 4, 5, 4, 2][i & 7]; this.note('syn', tri[a % 3] + (a > 2 ? 24 : 12), t, i & 3 ? .03 : .045, 'harm', s16 * 1.5);
      }
      if (this.danger > .5) { if (!(i & 1)) this.hit('tom', t, i % 4 ? .2 : .28, i % 4 ? .9 : .78); if (i % 4 === 3) this.hit('wood', t, .07, 1.5, 'hat'); }  // 浪逼近：緊迫的低鼓
    }
    // 一下一上刷過三根弦
    strum(inst, tri, t, vol, up, dur) { (up ? [...tri].reverse() : tri).forEach((n, q) => this.note(inst, n + 12, t + q * .013, vol, 'comp', dur)); }
    // 過關：輕快的刷弦和木琴，第二輪加鐘琴疊唱
    cheer(k, i, t, s16) {
      const bar = k >> 4 & 7, more = k >> 7 & 1, { root, tri, lead } = WIN[bar], l = lead[i];
      if (l) { this.note('mar', l.n, t, i % 8 ? .22 : .26, 'lead'); if (more) { this.note('ice', l.n + 12, t, .07, 'lead'); if (!(i & 1) || i === 3) this.note('lute', this.under(l.n, tri), t, .11, 'harm'); } }
      if ([2, 6, 8, 10, 14].includes(i)) this.strum('lute', tri, t, i === 8 ? .06 : .075, i % 4 === 2, s16 * 1.7);
      if (!i || i === 6 || i === 8 || i === 14) this.note('bass', root + (i === 6 || i === 14 ? 7 : 0), t, .18, 'bass', s16 * 2.6);
      if (!(i & 7) || i === 10) this.hit('kick', t, i === 10 ? .18 : .28); if (i % 8 === 4) this.hit('clap', t, .16); if (!(i & 1)) this.hit('shake', t, i % 4 ? .1 : .07, 1, 'hat'); if (i === 3 || i === 11) this.hit('wood', t, .1, 1.1, 'hat');
      if (bar === 7 && i > 9) this.hit('tom', t, .1 + i * .008, 1.7 - i * .04); if (!bar && !i && k) this.hit('ding', t, .035, 1, 'hat');
    }
    // 標題：和弦墊底，木琴只彈旋律的骨幹。結算：用鐘琴慢慢彈過橋段
    calm({ root, tri, lead }, bar, i, t) {
      const over = this.mode === 'over', l = lead[i];
      if (!i) { for (const n of tri) this.note('pad', n, t, over ? .045 : .052, 'pad'); this.note('bass', root + 12, t, .11, 'bass'); }
      if (l && (over || i % 8 === 0 || l.len > 2)) this.note(over ? 'bell' : 'mar', l.n, t, over ? .15 : .2, 'lead');
      if (!over && bar & 2 && i % 4 === 2) this.note('bell', tri[(i >> 2) % 3] + 24, t, .045, 'harm');
    }
    // 旋律下方最近的和弦音（至少低三個半音），當第二聲部
    under(n, tri) { let best = n - 12; for (const c of tri) for (let o = 0; o < 4; o++) { const m = c + o * 12; if (m <= n - 3 && m > best) best = m; } return best; }

    /* ───────── 音效的基本材料 ───────── */
    tone(t, f, o = {}) {
      const c = this.ctx, v = c.createOscillator(), g = c.createGain(), dur = o.dur ?? .2, at = o.at ?? .004; v.type = o.type || 'sine';
      v.frequency.setValueAtTime(f, t); if (o.to) v.frequency.exponentialRampToValueAtTime(o.to, t + (o.bend ?? dur));
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(o.vol, t + at); g.gain.setTargetAtTime(0, t + at, (dur - at) / 5); v.connect(g); this.send(g, o); v.start(t); v.stop(t + dur * 1.7);
    }
    hiss(t, o = {}) {
      const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), dur = o.dur ?? .2, at = o.at ?? .004; s.buffer = BEAT.white; s.loop = true; f.type = o.type || 'bandpass'; f.Q.value = o.q ?? .8;
      f.frequency.setValueAtTime(o.f, t); if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + dur);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(o.vol, t + at); g.gain.setTargetAtTime(0, t + at, (dur - at) / 5); s.connect(f).connect(g); this.send(g, o); s.start(t, random() * 2); s.stop(t + dur * 1.7);
    }
    send(g, o) { g.connect(this.o); if (o.rev) g.connect(this.gain(o.rev * this.o.gain.value, this.rev)); }
    ring(inst, name, t, vol, dur) { this.ends.push(t + (dur || 1)); this.note(inst, midi(name), t, vol, this.o, dur); }
    knock(name, t, vol, rate) { this.ends.push(t + .3); this.hit(name, t, vol, rate, this.o); }
    // 一串音，每個隔 step 秒；step 是 0 就是和弦
    riff(inst, names, t, step, vol, dur) { names.split(' ').forEach((n, i) => this.ring(inst, n, t + i * step, vol, dur)); }
    wet(k) { this.o.connect(this.gain(k, this.rev)); }
    // 珍珠灑下來：一串亮晶晶的音，越後面越小聲
    glitter(t, n, step, vol) { for (let i = 0; i < n; i++) this.note('ice', CLIMB[4 + (i * 5 + (random() * 2 | 0)) % 7], t + i * step, vol * (1 - i / n * .75), this.o, .3); }
    // 號角：IV、V、I 三個和弦，最後停在明亮的 F。過關、集滿字、打倒頭目共用同一句，聽到就知道是大事
    fanfare(t, vol, gap) {
      ['Bb3 F4 Bb4 D5 F5', 'C4 G4 C5 E5 G5', 'F4 C5 F5 A5 C6 F6'].forEach((c, i) => { const last = i > 1, d = last ? 0 : gap * .9; this.riff('mar', c, t + i * gap, 0, vol, d); this.riff('syn', c, t + i * gap, 0, vol * .5, d); if (last) this.riff('bell', 'F5 A5 C6 F6', t + i * gap, .012, vol * .6); });
      this.ring('bass', 'Bb1', t, vol, gap * .9); this.ring('bass', 'C2', t + gap, vol, gap * .9); this.ring('bass', 'F2', t + gap * 2, vol * 1.3);
      this.knock('tom', t, vol, 1.1); this.knock('tom', t + gap, vol, 1.25); this.knock('kick', t + gap * 2, vol * 1.6, 1); this.knock('crash', t + gap * 2, vol * .9, 1);
    }

    /* 播音效。arg 是選配：combo 的倍率、letter 和 star 的第幾個、chestopen 開到什麼、count 的進度 0～1、trick 第幾圈、railend 有沒有滑到底。不認得的名稱就安靜略過 */
    fx(name, arg) {
      const f = FX[name]; if (name === 'go') { this.anew = true; this.fever = false; this.party = 0; } if (name === 'die' || name === 'win' || name === 'bossdown') this.grind = false; if (!f || this.muted || !this.awake) return;      // 新的一局：曲子從頭開始
      const c = this.ctx, t = c.currentTime + .004, gap = t - (this.last[name] ?? -9), [vol, make, every = .035, room = 99] = f;
      if (gap < every) return;                                                                      // 同一瞬間重複的合成一個
      // 狂潮時一秒會撞碎十幾個東西：全部收小一點點，越密的再越小聲；同時在響的太多，就先省掉可以重複的那幾種
      const n = this.crowd[name] = 1 + (this.crowd[name] || 0) * exp(-gap / .3); this.ends = this.ends.filter(e => e > t); if (room < 99 && this.ends.length > 48) return;
      this.last[name] = t; this.o = this.gain(vol * min(1, Math.sqrt(room / n)) * (this.hot ? .82 : 1), this.sfx); 
      try { make(this, t, gap, arg); } catch (e) { console.warn('音效略過', name, arg, e.message); }     // 少一聲沒關係，不能讓整個遊戲停住
    }
  }

  /* ───────── 音效 ───────── */
  // 連續撿珍珠沿著這個音階往上爬
  const SCALE = ['D5', 'F5', 'G5', 'A5', 'C6', 'D6', 'F6', 'G6'].map(midi), CLIMB = [...SCALE, ...['A6', 'C7', 'D7'].map(midi)];
  const upto = (n, v) => min(n, max(0, Math.trunc(v) || 0)), GRIND = .25;      // 缺省、NaN 都當 0，再大也停在 n
  // 名稱: [音量, 做法, 最短間隔, 密到多少開始變小聲]。音量是量過響度之後校準的
  const FX = {
    pearl: [0.54, (a, t, gap) => {
      // 狂潮和過關時珍珠多到數不清：改成一拍四下、照當下和弦往上爬的琶音，跟配樂合成同一件事
      if (a.hot || t < a.party) {
        const at = min(...a.grid.filter(g => g > t - .02 && g > (a.slot || 0) + .02)); if (at === Infinity || at - t > .2) return; a.slot = at;
        a.combo = gap < .55 ? a.combo + 1 : 0; const q = min(3, a.combo >> 3) + [0, 1, 2, 3, 4, 3, 2, 1][a.combo & 7], tri = t < a.party ? CHORD.F.slice(1) : a.tri, n = tri[q % 3] + 12 + 12 * (q / 3 | 0);
        a.note('bell', n, at, .15 * 2 ** ((74 - n) / 13), a.o, .16); a.note('ice', n, at, .12 * 2 ** ((74 - n) / 13), a.o, .2); return;
      }
      a.combo = gap < .55 ? a.combo + 1 : 0; const n = SCALE[a.combo < 8 ? a.combo : [5, 6, 7, 6][a.combo % 4]], fast = gap < .12, v = .3 * 2 ** ((74 - n) / 13) * (fast ? .6 : 1), f = hz(n + a.key);
      a.note('bell', n, t, v, a.o, fast ? .1 : .22); a.tone(t, f * .5, { to: f, bend: .035, dur: .07, vol: v * .6 });
    }, .05, 4.5],
    jump: [0.87, (a, t) => { a.tone(t, 300, { to: 720, dur: .19, vol: .4 }); a.tone(t, 600, { to: 1440, dur: .17, vol: .26 }); a.hiss(t, { f: 1400, to: 3200, dur: .15, vol: .35 }); }],
    steam: [0.88, (a, t) => { a.hiss(t, { type: 'highpass', f: 2600, to: 5200, dur: .42, vol: .2 }); a.tone(t, 1180, { to: 1760, bend: .12, dur: .42, vol: .13, at: .03 }); a.tone(t, 1192, { to: 1778, bend: .12, dur: .42, vol: .09, at: .03 }); a.tone(t, 300, { to: 760, dur: .19, vol: .35 }); }],
    land: [0.70, (a, t) => { a.tone(t, 165, { to: 62, dur: .12, vol: .5 }); a.hiss(t, { f: 1500, q: .5, dur: .08, vol: .5 }); a.knock('wood', t, .4, .66); }],
    lane: [1.04, (a, t) => { a.knock('wood', t, .35, .8); a.knock('wood', t + .045, .3, .95); a.hiss(t, { f: 900, to: 1900, dur: .13, vol: .5, at: .03 }); }],
    roll: [0.88, (a, t) => { for (let i = 0; i < 6; i++) { const d = i * .085, v = 1 - i * .1; a.tone(t + d, 760 - i * 38, { dur: .08, vol: .3 * v }); a.tone(t + d, 1930 - i * 90, { dur: .045, vol: .08 * v }); } a.hiss(t, { type: 'lowpass', f: 420, dur: .6, vol: .6, at: .05 }); }],
    turn: [0.70, (a, t) => { a.hiss(t, { f: 650, to: 3000, q: .7, dur: .36, vol: .8, at: .09 }); a.knock('tom', t, .35, 1.4); a.knock('wood', t, .2, .75); }],
    near: [0.55, (a, t) => { a.ring('bell', 'A5', t, .3, .1); a.ring('bell', 'D6', t + .07, .3, .3); }],
    bump: [0.95, (a, t) => { a.tone(t, 190, { to: 70, dur: .2, vol: .65 }); a.hiss(t, { f: 900, q: .6, dur: .13, vol: .8 }); a.knock('wood', t, .7, .62); a.knock('wood', t + .05, .35, .55); }],
    // 殼碎：一聲悶響，加上越來越小的瓷片聲
    break: [1.25, (a, t) => {
      a.duck(.25, 1.1); a.tone(t, 170, { to: 44, dur: .36, vol: .7 }); a.hiss(t, { f: 2600, q: .4, dur: .18, vol: .7 });
      for (let i = 0; i < 11; i++) { const d = i * i * .0052 + random() * .02, v = 1 - i / 13; a.tone(t + d, 1300 + random() * 2600, { dur: .11 + random() * .15, vol: .15 * v, rev: i % 3 ? 0 : .35 }); if (i & 1) a.hiss(t + d, { f: 2600 + random() * 2200, q: 3, dur: .055, vol: .5 * v }); }
    }],
    smash: [1.47, (a, t) => {
      // 狂潮中一路撞碎：聲音短一點、不搶配樂，每一下多一個往上爬的木琴音
      if (a.hot || a.crowd.smash > 2.2) { a.duck(.8, .3); a.tone(t, 150, { to: 52, dur: .17, vol: .3 }); a.hiss(t, { f: 1300, to: 420, q: .5, dur: .17, vol: .36 }); a.hiss(t + .05, { f: 2400 + random() * 1200, q: 3, dur: .05, vol: .3 }); a.run = t - a.ran < .8 ? a.run + 1 : 0; a.ran = t; a.note('mar', CLIMB[a.run < 9 ? a.run : 5 + a.run % 4], t, .14, a.o, .2); return; }
      a.duck(.45, .5); a.tone(t, 145, { to: 46, dur: .26, vol: .6 }); a.hiss(t, { f: 1000, to: 260, q: .5, dur: .32, vol: .9 }); for (let i = 0; i < 4; i++) a.hiss(t + .04 + random() * .16, { f: 1200 + random() * 1800, q: 3, dur: .055, vol: .5 });
    }, .05, 2],
    // 銅鈴：泛音照真的鐘排，剛好是 D、F、A
    clang: [0.73, (a, t) => { a.duck(.5, .8); for (const [r, v, d] of [[.5, .24, 1.9], [1, .34, 1.5], [1.189, .2, 1.1], [1.498, .1, .8], [2, .17, .7], [2.67, .07, .4], [4.1, .05, .25]]) a.tone(t, 587.3 * a.tune * r, { dur: d, vol: v, rev: .25 }); a.hiss(t, { f: 2600, dur: .05, vol: .6 }); }],
    shell: [0.63, (a, t) => { ['D5', 'F5', 'A5', 'D6'].forEach((n, i) => a.ring('mar', n, t + .03 + i * .06, .4)); a.tone(t, 240, { to: 900, dur: .13, vol: .35 }); a.hiss(t, { f: 1500, to: 4200, dur: .26, vol: .22 }); }],
    dash: [1.20, (a, t) => { a.duck(.6, .8); a.hiss(t, { f: 420, to: 2900, q: .4, dur: .62, vol: .8 }); a.tone(t, 82, { to: 240, dur: .5, vol: .4, type: 'triangle', at: .02 }); a.hiss(t, { type: 'highpass', f: 4800, dur: 4.4, vol: .055, at: .5 }); }],
    geyser: [1.19, (a, t) => { a.duck(.55, .6); a.hiss(t, { f: 340, to: 1900, q: .4, dur: .58, vol: .8, at: .03 }); a.tone(t, 130, { to: 520, dur: .34, vol: .4 }); }],
    splash: [0.79, (a, t) => { a.hiss(t, { type: 'lowpass', f: 2300, to: 420, dur: .9, vol: .6, at: .03, rev: .2 }); for (let i = 0; i < 4; i++) a.tone(t + .2 + i * .09 + random() * .05, 700 + random() * 700, { to: 1500 + random() * 500, dur: .07, vol: .08 }); }],
    whale: [0.39, (a, t) => { for (const [h, v] of [[1, .8], [2, .6], [3, .3], [4, .12]]) { const f = a.tune * h; a.tone(t, 146.8 * f, { to: 293.7 * f, bend: .8, dur: 1.6, vol: .4 * v, at: .25, rev: .9 }); a.tone(t + .8, 349.2 * f, { to: 174.6 * f, bend: 1, dur: 1.6, vol: .28 * v, at: .25, rev: .9 }); } }],
    zone: [0.52, (a, t) => { a.duck(.6, .9); ['D4', 'A4', 'D5', 'F5', 'A5'].forEach((n, i) => a.ring('bell', n, t + i * .085, .28)); a.ring('pad', 'D4', t, .12, 1.4); }],
    die: [1.09, (a, t) => {
      a.duck(.2, 2.4); a.hiss(t, { type: 'lowpass', f: 1500, to: 150, q: .3, dur: 2.6, vol: 1, at: .3 }); a.tone(t, 120, { to: 34, bend: 1.2, dur: 1.5, vol: .5, at: .02 }); a.tone(t, 392, { to: 98, bend: .8, dur: .9, vol: .16, type: 'triangle' });
      for (let i = 0; i < 9; i++) a.tone(t + 1.1 + i * .14 + random() * .08, 240 + random() * 360, { to: 620 + random() * 500, dur: .1, vol: .1 });
    }],
    best: [0.78, (a, t) => { a.duck(.4, 1.2); ['D5', 'F5', 'A5', 'D6'].forEach((n, i) => a.ring('mar', n, t + i * .11, .4)); for (const n of ['A4', 'D5', 'F5']) a.ring('bell', n, t + .44, .17); a.knock('ding', t + .44, .07, 1); }],
    ui: [0.49, (a, t) => a.ring('mar', 'A5', t, .4, .12)],
    buy: [0.63, (a, t) => { ['A5', 'D6', 'F6'].forEach((n, i) => a.ring('bell', n, t + i * .075, .28)); a.knock('ding', t + .16, .05, 1); }],
    no: [0.68, (a, t) => { a.ring('lute', 'F4', t, .4, .1); a.ring('lute', 'D4', t + .1, .42, .16); }],
    go: [0.64, (a, t) => { ['D4', 'A4', 'D5'].forEach((n, i) => a.ring('mar', n, t + i * .08, .4)); a.hiss(t, { f: 500, to: 2400, dur: .42, vol: .3, at: .15 }); }],

    /* 回饋的階梯：完美、踩扁是一下清脆的；連擊每升一級就從更高的音開始；狂潮、集滿字、打倒頭目一個比一個大 */
    perfect: [0.6, (a, t) => { a.knock('tek', t, .4, 1.5); a.ring('ice', 'D6', t, .3, .16); a.ring('ice', 'A6', t + .055, .26, .3); a.hiss(t, { type: 'highpass', f: 6000, dur: .05, vol: .2 }); }],
    stomp: [0.8, (a, t) => { a.tone(t, 250, { to: 66, dur: .17, vol: .7 }); a.hiss(t + .01, { f: 700, to: 2600, q: 1.2, dur: .16, vol: .5 }); a.tone(t + .02, 820, { to: 1650, bend: .07, dur: .12, vol: .13, type: 'triangle' }); a.knock('wood', t, .5, 1.25); a.ring('bell', 'D6', t + .04, .3, .22); a.ring('mar', 'A5', t + .04, .3, .2); }],
    big: [0.6, (a, t) => {
      if (a.hot && a.tri) { const n = a.tri.map(m => m + 24); n.forEach((m, i) => a.note('ice', m, t + i * .03, .15, a.o, .4)); a.tone(t, hz(n[0] - 12 + a.key), { to: hz(n[0] + a.key), bend: .05, dur: .1, vol: .16 }); return; }
      a.riff('bell', 'D5 A5 D6', t, .035, .26, .5); a.ring('ice', 'F6', t + .105, .2, .4); a.tone(t, 293.7 * a.tune, { to: 587.3 * a.tune, bend: .05, dur: .1, vol: .22 });
    }, .06, 2],
    combo: [0.6, (a, t, gap, m) => {
      const i = upto(6, m - 2), n = [0, 2, 4].map(k => CLIMB[i + k]), v = .27 + .017 * i; n.forEach((m, k) => { a.note('mar', m, t + k * .055, v, a.o); if (k) a.note('bell', m, t + k * .055, v * .55, a.o, .5); });
      if (i > 1) a.hiss(t, { f: 1400, to: 5200, dur: .22, vol: .1 + i * .03, at: .1 }); if (i > 2) a.note('syn', n[0] - 12, t + .11, .16 + i * .02, a.o, .5); if (i > 3) a.note('ice', n[2], t + .165, .14, a.o); if (i > 4) a.knock('crash', t + .11, .16, 1.3); if (i > 5) { a.wet(.2); a.glitter(t + .2, 6, .05, .12); }
    }],
    comboend: [0.4, (a, t) => { a.ring('syn', 'C5', t, .3, .12); a.ring('syn', 'A4', t + .1, .28, .24); a.hiss(t, { f: 1800, to: 500, dur: .22, vol: .12, at: .03 }); }],
    // 狂潮：往上衝的一口氣，落在大鼓和亮鈸上
    fever: [0.64, (a, t) => {
      const T = t + .24, w = t - (a.last.word ?? -9) < .3; if (w) a.o.gain.value *= .45; else a.duck(.3, .8, .4); a.wet(.18);                          // 跟集滿字同時發生時，讓號角當主角
      a.tone(t, 146.8 * a.tune, { to: 587.3 * a.tune, bend: .24, dur: .4, vol: .22, type: 'triangle' }); a.hiss(t, { f: 500, to: 6500, q: .6, dur: .3, vol: .45, at: .22 }); a.riff('mar', 'D5 F5 A5 C6', t, .06, .3, .2);
      a.tone(T, 135, { to: 40, dur: .5, vol: .75 }); a.knock('crash', T, .5, 1); a.knock('tom', T, .4, .9); a.riff('syn', 'D4 A4 D5 F5', T, 0, .17); a.riff('bell', 'A5 D6 F6 A6', T, .035, .17); a.glitter(T + .2, 7, .055, .1);
    }],
    feverend: [0.5, (a, t) => { a.riff('syn', 'D6 A5 F5 D5', t, .085, .26, .3); a.hiss(t, { f: 4200, to: 420, q: .5, dur: .5, vol: .26, at: .03 }); a.tone(t, 293.7 * a.tune, { to: 146.8 * a.tune, bend: .35, dur: .45, vol: .16, type: 'triangle' }); }],
    surge: [0.95, (a, t) => { a.duck(.65, .5); a.hiss(t, { f: 480, to: 3800, q: .5, dur: .6, vol: .7, at: .05 }); a.tone(t, 146.8 * a.tune, { to: 587.3 * a.tune, bend: .34, dur: .45, vol: .3, type: 'triangle', at: .02 }); a.riff('mar', 'A5 D6', t + .16, .08, .26, .25); for (let i = 0; i < 4; i++) a.tone(t + .08 + i * .07, 600 + random() * 600, { to: 1500 + random() * 700, dur: .06, vol: .08 }); }],
    // 水母彈床：先壓扁，再「ㄅㄨㄞ」地彈上去
    spring: [0.8, (a, t) => { a.tone(t, 170, { to: 88, bend: .06, dur: .09, vol: .5 }); for (const [r, v] of [[1, .32], [1.035, .24], [2.01, .1]]) a.tone(t + .055, 146.8 * a.tune * r, { to: 587.3 * a.tune * r, bend: .26, dur: .4, vol: v, at: .02 }); a.riff('syn', 'D5 A5 D6', t + .07, .065, .2, .3); a.hiss(t + .05, { f: 900, to: 3400, dur: .25, vol: .22, at: .08 }); }],
    quake: [0.55, (a, t) => { a.duck(.7, .4); a.tone(t, 98, { to: 36, dur: .48, vol: .8 }); a.hiss(t, { type: 'lowpass', f: 620, to: 130, dur: .5, vol: .8 }); a.knock('tom', t, .5, .75); for (let i = 0; i < 3; i++) a.hiss(t + .05 + random() * .2, { f: 900 + random() * 1600, q: 3, dur: .05, vol: .35 }); }, .09, 2.5],
    power: [0.62, (a, t) => { a.riff('mar', 'A4 D5 F5 A5', t, .05, .36, .3); a.ring('bell', 'D6', t + .2, .3); a.ring('ice', 'A6', t + .2, .14); a.hiss(t, { f: 1200, to: 6000, dur: .3, vol: .2, at: .15 }); a.knock('ding', t + .2, .05, 1); }],
    powerend: [0.42, (a, t) => { a.ring('ice', 'A5', t, .28, .1); a.ring('ice', 'D5', t + .11, .3, .3); }],
    // 泡泡盾：「啵」一聲破掉，留下玻璃般的餘音
    shield: [0.75, (a, t) => { a.duck(.6, .5); a.wet(.2); a.tone(t, 380, { to: 1500, bend: .06, dur: .1, vol: .55 }); a.hiss(t, { f: 3000, q: 1, dur: .08, vol: .6 }); a.tone(t, 160, { to: 80, dur: .12, vol: .4 }); a.riff('ice', 'D6 A5 F6', t + .04, .05, .24, .6); for (let i = 0; i < 4; i++) a.tone(t + .1 + random() * .25, 900 + random() * 900, { to: 1700 + random() * 900, dur: .05, vol: .07 }); }],
    letter: [0.6, (a, t, gap, i) => { i = upto(3, i); const n = ['D5', 'F5', 'A5', 'C6'], up = ['A5', 'C6', 'D6', 'F6'][i], v = .38 + .027 * i; a.wet(.12); a.ring('mar', n[i], t, v); a.ring('lute', n[i], t, v * .6); a.ring('bell', up, t + .08, v * .85); a.ring('ice', up, t + .16, v * .4, .5); a.hiss(t, { f: 2200, to: 6000, dur: .2, vol: .1 + i * .03, at: .08 }); }],
    // 集滿借殼逃生：四個字的音再唸一次，接號角和珍珠雨
    word: [0.49, (a, t) => { a.duck(.22, 1.6, 1.3); a.wet(.2); a.riff('mar', 'D5 F5 A5 C6', t, .065, .36, .2); a.riff('ice', 'D6 F6 A6 C7', t, .065, .16, .2); a.fanfare(t + .28, .3, .26); a.tone(t + .8, 130, { to: 41, dur: .5, vol: .5 }); a.glitter(t + 1, 16, .07, .16); }],
    chest: [0.7, (a, t) => { a.knock('wood', t, .7, .5); a.knock('wood', t + .07, .5, .62); a.tone(t, 180, { to: 85, dur: .12, vol: .4 }); a.riff('ice', 'A5 D6 C6 F6', t + .1, .055, .24, .4); a.knock('jing', t + .1, .22, 1); a.knock('jing', t + .2, .16, 1.15); a.knock('ding', t + .27, .05, 1); }],
    // 海膽砲彈：「咚」地打出去，咻—— 飛到牠臉上大約 .45 秒
    ammo: [0.75, (a, t) => { a.tone(t, 110, { to: 430, bend: .08, dur: .15, vol: .6 }); a.knock('tom', t, .4, 1.3); a.riff('mar', 'D5 A5', t, .05, .28, .15); a.hiss(t + .03, { f: 700, to: 3400, q: 1, dur: .4, vol: .32, at: .12 }); a.tone(t + .04, 480, { to: 1250, bend: .38, dur: .38, vol: .06, at: .1 }); }],
    bosshit: [0.82, (a, t) => { a.duck(.5, .5); a.tone(t, 220, { to: 52, dur: .3, vol: .75 }); a.hiss(t, { f: 1700, to: 380, q: .5, dur: .2, vol: .7 }); a.knock('tek', t, .5, .8); for (const r of [1, 1.51]) a.tone(t + .06, 460 * r, { to: 280 * r, bend: .2, dur: .28, vol: .16 / r, type: 'triangle', at: .02 }); a.ring('bell', 'A5', t + .02, .24, .3); a.ring('bell', 'D6', t + .09, .26, .5); }],
    // 打倒頭目：一拳、暈頭轉向往下沉、噗通、號角
    bossdown: [0.51, (a, t) => {
      a.party = t + 6; a.duck(.1, 1, 2.4); a.wet(.15); a.tone(t, 200, { to: 38, dur: .5, vol: .8 }); a.hiss(t, { f: 1500, to: 260, q: .4, dur: .4, vol: .8 }); a.knock('crash', t, .35, .8);
      for (const [r, v] of [[1, .16], [1.02, .12], [2, .04]]) a.tone(t + .12, 660 * r, { to: 110 * r, bend: .75, dur: .85, vol: v, type: 'triangle', at: .04 }); [.3, .47, .62].forEach((d, i) => a.knock('tom', t + d, .3 + i * .08, 1.2 - i * .15));
      a.hiss(t + .8, { type: 'lowpass', f: 2600, to: 320, dur: .9, vol: .5, at: .04 }); a.fanfare(t + .95, .34, .25); a.tone(t + 1.45, 130, { to: 41, dur: .5, vol: .55 }); a.glitter(t + 1.7, 16, .065, .17);
    }],
    // 衝線：三個短音加一個長音，再上一層
    win: [0.49, (a, t) => { a.party = t + 6; a.duck(.12, 1, 2); a.wet(.15); for (let i = 0; i < 3; i++) { a.riff('mar', 'F4 A4 C5', t + i * .11, 0, .24, .09); a.knock('tom', t + i * .11, .3, 1.2 + i * .1); } a.fanfare(t + .36, .32, .24); a.hiss(t + .36, { f: 1600, to: 5200, q: .5, dur: .22, vol: .3 }); a.glitter(t + 1.05, 12, .07, .15); }],
    // 蓋章：木頭「咚」一聲加上鐘，三顆一顆比一顆亮
    star: [0.62, (a, t, gap, i) => {
      i = upto(2, i); a.knock('tom', t, .4, 1.4); a.knock('wood', t, .4, .8); a.hiss(t, { f: 1800, q: .6, dur: .05, vol: .35 }); a.wet(.12);
      a.riff('bell', ['F5 A5', 'A5 C6', 'C6 F6 A6'][i], t + .02, .02, .28); a.riff('mar', ['F4 C5', 'A4 F5', 'C5 A5'][i], t + .02, 0, .26); if (i > 1) { a.duck(.55, .7); a.knock('crash', t, .3, 1.1); a.tone(t, 140, { to: 50, dur: .25, vol: .4 }); a.glitter(t + .12, 9, .05, .17); }
    }],
    // 開寶箱：越敲越急、停在屬和弦上吊胃口，.5 秒後「登」地揭曉。開到大獎就灑久一點
    chestopen: [0.7, (a, t, gap, kind) => {
      const T = t + .5, rich = kind === 'jackpot' ? 2 : kind === 'big' ? 1 : 0; a.duck(.5, .8, .6); a.wet(.12); a.tone(t, 150, { to: 230, dur: .4, vol: .12, type: 'triangle', at: .1 }); a.hiss(t, { f: 700, to: 4200, dur: .5, vol: .22, at: .44 });
      ['C5', 'E5', 'G5', 'C5', 'E5', 'G5', 'Bb5'].forEach((n, i) => { const d = t + .1 * i - i * i * .005; a.ring('lute', n, d, .1 + i * .03, .1); a.knock('tek', d, .06 + i * .03, 1 + i * .06); });
      a.knock('wood', T, .5, .7); a.knock('crash', T, .25 + rich * .1, 1.15); a.riff('mar', 'F4 C5 F5 A5', T, .012, .28); a.riff('bell', 'A5 C6 F6', T, .03, .24); a.glitter(T + .1, 7 + rich * 6, .055, .16 + rich * .02); if (rich > 1) { a.tone(T, 130, { to: 44, dur: .4, vol: .5 }); a.riff('bell', 'F6 A6 C7', T + .3, .09, .16); }
    }],
    mission: [0.62, (a, t) => { a.knock('wood', t, .4, 1.1); a.riff('mar', 'C5 F5 A5', t, .07, .36, .4); a.ring('bell', 'C6', t + .21, .3); a.knock('ding', t + .21, .05, 1); }],
    // 成就：比任務隆重，像頒獎，四個音走上去停在一個大和弦
    ach: [0.6, (a, t) => { a.duck(.45, .9, .5); a.wet(.18); a.knock('tom', t, .3, 1.2); a.riff('mar', 'C5 F5 A5 C6', t, .085, .34, .3); a.riff('lute', 'C4 F4 A4 C5', t, .085, .26, .3); const T = t + .34; a.knock('kick', T, .4, 1); a.knock('crash', T, .26, 1.1); a.riff('mar', 'F4 A4 C5 F5', T, 0, .22); a.riff('bell', 'A5 C6 F6', T, .02, .22); a.glitter(T + .14, 8, .06, .14); a.knock('ding', T, .06, 1); }],
    // 騎鯨魚：牠先長長叫一聲，水聲把螃蟹頂上天，琶音一路爬到最高點
    ride: [0.74, (a, t) => {
      a.duck(.35, 1.2, .7); a.wet(.2); for (const [h, v] of [[1, .3], [2, .22], [3, .1]]) a.tone(t, 146.8 * a.tune * h, { to: 293.7 * a.tune * h, bend: .6, dur: 1.5, vol: v, at: .12, rev: .5 });
      a.tone(t, 120, { to: 42, dur: .4, vol: .6 }); a.hiss(t, { f: 360, to: 3600, q: .4, dur: .85, vol: .75, at: .3 }); a.hiss(t + .5, { type: 'lowpass', f: 2600, to: 500, dur: .9, vol: .3, at: .05 });
      a.riff('syn', 'D4 A4 D5 F5 A5 D6', t + .12, .085, .22, .5); a.riff('bell', 'D6 F6 A6', t + .63, .03, .2); a.knock('crash', t + .63, .35, .95); a.glitter(t + .8, 8, .065, .12);
    }],
    // 跳下來：咻地往下滑，著地的那一聲交給震波
    rideend: [0.72, (a, t) => { a.riff('syn', 'D6 A5 F5 D5 A4', t, .07, .24, .2); a.tone(t, 587.3 * a.tune, { to: 146.8 * a.tune, bend: .5, dur: .55, vol: .22, type: 'triangle', at: .02 }); a.hiss(t, { f: 3600, to: 600, q: .6, dur: .55, vol: .38, at: .08 }); }],
    // 上軌：金屬環扣上繩子「鏘」，跟著一路往上刷
    rail: [0.78, (a, t) => {
      a.hops = 0; a.duck(.6, .6); for (const [r, v, d] of [[1, .2, .5], [2.76, .12, .3], [5.4, .06, .16]]) a.tone(t, 587.3 * a.tune * r, { dur: d, vol: v, rev: .2 }); a.knock('tek', t, .5, .85); a.knock('wood', t, .4, .7);
      a.hiss(t + .02, { f: 700, to: 4600, q: 1.6, dur: .42, vol: .6, at: .16 }); a.tone(t + .02, 146.8 * a.tune, { to: 587.3 * a.tune, bend: .3, dur: .4, vol: .22, type: 'triangle', at: .03 }); a.riff('syn', 'D5 A5 D6', t + .1, .07, .2, .3); a.ring('ice', 'A6', t + .3, .12, .4);
    }],
    // 換軌：清脆一下，同一條軌道上每換一次就高一階
    railhop: [0.62, (a, t) => { const i = min(6, a.hops++), n = CLIMB[2 + i]; a.ends.push(t + .5); a.knock('tek', t, .5, 1.25); a.knock('wood', t + .05, .3, 1.3); a.note('mar', n, t + .01, .3, a.o, .25); a.note('ice', CLIMB[4 + i], t + .06, .24, a.o, .35); a.hiss(t, { f: 1800, to: 4400, q: 1.5, dur: .12, vol: .3, at: .03 }); }],
    // 花招：咻地轉一圈，音也繞一圈再甩上去。同一條軌道上轉越多圈越高、越亮
    trick: [0.62, (a, t, gap, n) => {
      const i = upto(6, n - 1), v = .24 + .012 * i; a.ends.push(t + .6); a.hiss(t, { f: 700, to: 3800, q: 1.3, dur: .3, vol: .42, at: .13 }); [1, 2, 1, 0, 2, 4].forEach((k, q) => { const m = CLIMB[i + k], d = t + q * .055; a.note('lute', m, d, v * (q > 4 ? 1.2 : .75), a.o, q > 4 ? .4 : .1); if (q > 3) a.note('ice', m, d, v * .6, a.o, .4); });
      if (i > 1) a.note('bell', CLIMB[i + 2], t + .275, .1 + i * .012, a.o, .5); if (i > 3) { a.wet(.15); a.glitter(t + .32, 5, .045, .1); }
    }],
    // 滑到底：一口氣刷上去，跳出來停在大和弦。中途掉下來就只有短短一聲往下滑
    railend: [0.6, (a, t, gap, full) => {
      if (!full) { a.tone(t, 587.3 * a.tune, { to: 220 * a.tune, bend: .22, dur: .26, vol: .22, type: 'triangle', at: .02 }); a.hiss(t, { f: 3000, to: 700, q: .8, dur: .26, vol: .32, at: .03 }); a.riff('syn', 'A5 D5', t, .09, .2, .16); return; }
      const T = t + .22; a.duck(.45, .8, .35); a.wet(.16); a.hiss(t, { f: 900, to: 6200, q: .7, dur: .3, vol: .42, at: .2 }); a.riff('mar', 'F5 A5 C6', t, .07, .3, .2);
      a.tone(T, 140, { to: 48, dur: .3, vol: .5 }); a.knock('crash', T, .26, 1.15); a.riff('mar', 'F4 C5 F5 A5', T, 0, .22); a.riff('bell', 'A5 C6 F6', T, .025, .22); a.ring('ice', 'A6', T + .08, .16, .6); a.glitter(T + .14, 9, .055, .14);
    }],
    // 小偷登場：踮著腳尖走的低音撥弦，停在最不安分的那個音上，再「嘿」地一溜煙
    thief: [0.6, (a, t) => {
      a.duck(.45, .7, .75); [['D4', 0], ['F4', .13], ['G#4', .26], ['A4', .39], ['G#4', .6]].forEach(([n, d], i) => { a.ring('lute', n, t + d, .42, .09); a.ring('reed', n, t + d, .13, .08); a.knock('tek', t + d, .14 + i * .02, .8); });
      a.tone(t + .72, 415.3 * a.tune, { to: 1174.7 * a.tune, bend: .16, dur: .2, vol: .2, type: 'triangle', at: .02 }); a.hiss(t + .72, { f: 900, to: 3600, q: 1, dur: .2, vol: .24, at: .06 });
    }],
    // 牠換車道：腳尖點一下就好
    thiefhop: [0.85, (a, t) => { a.tone(t, 520, { to: 880, bend: .05, dur: .07, vol: .22 }); a.knock('tek', t, .22, 1.3); }, .08, 3],
    // 抓到了：一把揪住，袋子裡的東西全灑出來
    caught: [0.56, (a, t) => {
      const T = t + .3; a.duck(.3, 1, .7); a.wet(.16); a.tone(t, 240, { to: 58, dur: .22, vol: .75 }); a.hiss(t, { f: 1500, to: 400, q: .5, dur: .16, vol: .6 }); a.knock('tek', t, .5, .8); a.knock('jing', t + .05, .3, .9); a.knock('jing', t + .14, .26, 1.1); a.riff('mar', 'C5 F5 A5 C6', t + .04, .065, .34, .2);
      a.knock('kick', T, .45, 1); a.knock('crash', T, .34, 1.05); a.riff('mar', 'F4 A4 C5 F5', T, 0, .24); a.riff('syn', 'F4 C5 F5 A5', T, 0, .12); a.riff('bell', 'A5 C6 F6', T, .025, .24); a.glitter(T + .12, 14, .055, .17); for (let i = 0; i < 4; i++) a.knock('jing', T + .1 + i * .11, .2 - i * .035, 1 + random() * .3);
    }],
    // 溜走了：嘟、嘟、嘟一聲比一聲洩氣，咻地滑下去，「噗通」
    thiefgone: [0.6, (a, t) => {
      a.riff('reed', 'C5 B4 Bb4', t, .12, .3, .08); for (const [r, v] of [[1, .24], [1.012, .14]]) a.tone(t + .36, 880 * a.tune * r, { to: 196 * a.tune * r, bend: .4, dur: .44, vol: v, type: 'triangle', at: .02 });
      a.tone(t + .8, 210, { to: 640, bend: .07, dur: .1, vol: .42 }); a.hiss(t + .8, { type: 'lowpass', f: 2000, to: 500, dur: .32, vol: .3, at: .02 }); a.tone(t + .93, 520, { to: 900, dur: .06, vol: .12 });
    }],
    // 把炸彈踩回去：比踩扁重一倍的一腳，「鏘」地彈開，一路呼嘯到牠臉上
    parry: [0.7, (a, t) => {
      a.duck(.35, .6, .2); a.tone(t, 300, { to: 44, dur: .32, vol: .85 }); a.hiss(t, { f: 1500, to: 380, q: .5, dur: .16, vol: .7 }); a.knock('tom', t, .5, .9); a.knock('wood', t, .5, 1.1); for (const [r, v, d] of [[1, .22, .6], [1.498, .14, .45], [2.67, .09, .3]]) a.tone(t + .01, 880 * a.tune * r, { dur: d, vol: v, rev: .25 });
      a.riff('bell', 'A5 D6 A6', t + .03, .045, .26, .4); a.riff('mar', 'D5 A5', t + .03, .045, .3, .2); a.hiss(t + .06, { f: 600, to: 5200, q: .9, dur: .4, vol: .5, at: .16 }); a.tone(t + .06, 293.7 * a.tune, { to: 1174.7 * a.tune, bend: .34, dur: .4, vol: .16, type: 'triangle', at: .05 });
    }],
    // 噴墨：鼓起來「噗」，再咕嚕咕嚕冒泡
    ink: [0.8, (a, t) => {
      a.duck(.6, .5); a.tone(t, 120, { to: 330, bend: .07, dur: .13, vol: .6, at: .015 }); a.hiss(t + .05, { type: 'lowpass', f: 1500, to: 240, dur: .5, vol: .75, at: .03 }); a.tone(t + .07, 190, { to: 62, dur: .34, vol: .5, type: 'triangle' });
      for (let i = 0; i < 6; i++) { const f = 420 - i * 42 + random() * 70; a.tone(t + .15 + i * .075 + random() * .02, f, { to: f * 1.9, dur: .07, vol: .3 - i * .035 }); }
    }],
    // 炸彈落地：「嗒」一聲站穩，引信嘶嘶地點著了
    fuse: [0.8, (a, t) => { a.knock('wood', t, .6, .72); a.knock('tek', t, .45, .7); a.tone(t, 210, { to: 92, dur: .1, vol: .45 }); a.tone(t, 1760, { dur: .09, vol: .07 }); a.hiss(t + .05, { type: 'highpass', f: 4200, dur: .4, vol: .07, at: .04 }); }, .06, 3],
    // 小河豚幫忙：小小一聲「啵」
    petpop: [0.85, (a, t) => { a.tone(t, 330, { to: 1050, bend: .05, dur: .085, vol: .42 }); a.hiss(t + .03, { f: 2600, q: 1.2, dur: .045, vol: .35 }); a.ring('mar', 'D6', t + .045, .22, .15); }],
    // 結算數字在跳：很輕的一下，數字越接近終點音越高
    count: [0.75, (a, t, gap, k) => a.knock('tek', t, .3, 1.7 + min(1, max(0, +k || 0)) * .7), .045, 3],
    unlock: [0.64, (a, t) => { a.duck(.6, .8); a.wet(.15); a.knock('wood', t, .5, .7); a.knock('tek', t + .08, .5, 1); a.riff('ice', 'D5 A5 D6 F6 A6', t + .14, .065, .26); a.riff('syn', 'D4 A4 F5', t + .14, 0, .16, 1); a.hiss(t + .1, { f: 1400, to: 6500, dur: .5, vol: .16, at: .3 }); a.knock('ding', t + .4, .06, 1); }],
    // 每天的禮物：小小一段音樂盒
    gift: [0.58, (a, t) => { a.wet(.12); a.hiss(t, { f: 3200, to: 5200, dur: .12, vol: .16, at: .04 }); a.riff('ice', 'C6 A5 F5 A5 C6 F6', t + .06, .095, .3); a.riff('mar', 'F4 C5 F5', t + .06, .19, .2, .3); a.riff('bell', 'A5 C6 F6', t + .63, .02, .14); a.knock('ding', t + .63, .05, 1); }],
  };
  Object.assign(Audio, { FX: Object.keys(FX), SONG, ready: () => bake(Infinity) });      // 測試用
  G.Audio = Audio;
})();
