'use strict';
/* 聲音：沒有任何音檔。樂器是用算式做成的短取樣，音效即時合成。
   配樂是為這個遊戲新寫的：D 小調、32 小節（主題、推進、過橋、變奏），
   四個海域各有自己的主奏樂器和鼓，跑得越快拍子越快。 */
(() => {
  const TAU = Math.PI * 2, SR = 32000, VOL = .9;
  const { sin, exp, min, max, abs, random } = Math;
  const PITCH = { C: 0, 'C#': 1, D: 2, E: 4, F: 5, G: 7, A: 9, Bb: 10 };
  const midi = n => PITCH[n.slice(0, -1)] + (+n.slice(-1) + 1) * 12;
  const hz = m => 440 * 2 ** ((m - 69) / 12);

  /* ───────── 樂譜 ───────── */
  // 和弦：根音＋三個中音
  const CHORD = Object.fromEntries(Object.entries({
    Dm: 'D2 A3 D4 F4', Bb: 'Bb1 Bb3 D4 F4', C: 'C2 G3 C4 E4', F: 'F2 A3 C4 F4', Gm: 'G2 G3 Bb3 D4', A: 'A1 A3 C#4 E4',
  }).map(([k, v]) => [k, v.split(' ').map(midi)]));
  // 一行一小節：和弦｜音@第幾個十六分音符
  const SONG = `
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
    A |E5@0 C#5@6 A4@8`.trim().split(/\n\s*/).map(l => {
    const [c, m] = l.split('|'), lead = [], ev = m.split(' ').map(x => x.split('@')).map(([n, s]) => [midi(n), +s]);
    ev.forEach(([n, s], i) => { lead[s] = { n, len: (i + 1 < ev.length ? ev[i + 1][1] : 16) - s }; });
    const [root, ...tri] = CHORD[c.trim()]; return { root, tri, lead };
  });

  /* 四個海域的編制。鼓譜一格一個十六分音符：X 重、x 輕。bass 是 [第幾格, 比根音高幾個半音]，off 是反拍伴奏落在哪幾格。
     lead 主奏、alt 第二輪跟它一問一答的樂器、harm 低聲部、comp 伴奏。vol 是量過響度後把四區拉齊的音量 */
  const KIT = [
    { vol: 0.67, swing: .06, lead: 'mar', alt: 'lute', harm: 'lute', comp: 'lute', off: [2, 6, 10, 14], bass: [[0, 0], [3, 0], [6, 12], [10, 7], [13, 0]],     // 珊瑚街：木琴、輕快
      kick: 'X.......x..X....', clap: '....X.......X...', shake: 'x.X.x.X.x.X.x.X.', wood: '...x..X....x..X.' },
    { vol: 0.69, swing: .08, lead: 'lute', alt: 'mar', harm: 'mar', comp: 'mar', off: [4, 7, 12, 15], bass: [[0, 0], [6, 0], [8, 7], [14, 12]], roll: 1,       // 沉船市集：撥弦輪指、手鼓
      kick: 'X.....x.X.......', clap: '....X.......X..x', shake: '..X...X...X...X.', tom: '...x..x...x..xx.', ding: 'x...............' },
    { vol: 0.75, swing: 0, lead: 'bell', alt: 'reed', harm: 'mar', comp: 'mar', arp: 1, bass: [[0, 0], [10, 0], [12, 7]], pad: 1, echo: .5,                     // 夜光溝：鐘琴、半拍鼓、回音
      kick: 'X.........x.....', clap: '........X.......', shake: 'x.xXx.xXx.xXx.xX', wood: '......x.......x.' },
    { vol: 0.58, swing: 0, lead: 'reed', alt: 'bell', harm: 'mar', comp: 'mar', off: [0, 3, 6, 11], low: 1, bass: [[0, 0], [3, 0], [6, 0], [8, 0], [11, 12], [14, 7]],   // 鯨落道：骨笛、大鼓
      kick: 'X..x....X..x....', tom: '......X...X.x.X.', wood: '..x..x...x...x..', shake: '....X.......X...', rattle: '..x...x...x...xx' },
  ];
  const CALM = { title: { vol: 1, swing: .04 }, over: { vol: 1, swing: 0, echo: .45 } };
  const LOUD = { mar: 1, lute: 1, bell: .62, reed: .55 }, ARP = [0, 1, 2, 3, 2, 1, 2, 3];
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
  };
  const DRUM = {
    kick: [.34, t => sin(TAU * (46 * t + 118 / 36 * (1 - exp(-t * 36)))) * exp(-t * 12) + .3 * noise() * exp(-t * 300)],
    tom: [.42, t => sin(TAU * (88 * t + 64 / 20 * (1 - exp(-t * 20)))) * exp(-t * 9) + .22 * noise() * exp(-t * 110)],
    clap: (() => { const n = rough(.12, .42); return [.22, t => n() * (t < .024 ? .75 * exp(-(t % .012) * 190) : exp(-(t - .024) * 30))]; })(),
    shake: (() => { const n = rough(.8, 1); return [.09, t => n() * min(1, t / .007) * exp(-t * 58)]; })(),
    wood: [.09, t => sin(TAU * 980 * t) * exp(-t * 70) + .45 * sin(TAU * 1510 * t) * exp(-t * 95)],
    ding: [1.1, t => (sin(TAU * 2637 * t) + .5 * sin(TAU * 4390 * t) * exp(-t * 3)) * exp(-t * 5)],
    rattle: (() => { const n = rough(.55, .9); let e = 0; return [.16, t => { if (random() < .006) e = 1; e *= .985; return n() * e * exp(-t * 14); }]; })(),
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
      this.step = 0; this.next = 0; this.key = 0; this.combo = 0; this.last = {}; this.stale = true;
    }

    get mode() { return this.#mode; }
    set mode(m) {
      if (m === this.#mode && !this.anew) return; this.#mode = m; this.anew = false; this.stale = true; this.step = this.key = 0; if (!this.ctx) return;
      this.next = this.ctx.currentTime + (m === 'run' ? .08 : .4); if (m === 'over') this.cut(2600, .8);     // 結算時，配樂從水底慢慢浮上來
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
      const c = this.ctx, t = c.currentTime, old = this.mix; this.stale = false; this.kit = null;
      if (old) { for (const { gain: g } of old) { g.cancelScheduledValues(t); g.setTargetAtTime(0, t, .07); } setTimeout(() => old.forEach(g => g.disconnect()), 900); }
      const [dry, wet, echo] = this.mix = [this.paths[0].in, this.paths[1].in, this.echo].map(to => this.gain(0, to)); this.bus = {};
      for (const [k, pan, rev] of [['lead', -.08, .3], ['harm', .26, .3], ['comp', -.3, .16], ['bass', 0, 0], ['drum', 0, .03], ['hat', .22, .04], ['pad', 0, .35]]) {
        const b = this.bus[k] = c.createStereoPanner ? c.createStereoPanner() : this.gain(1); if (b.pan) b.pan.value = pan; b.connect(dry); if (rev) b.connect(this.gain(rev, wet));
      }
      this.bus.lead.connect(echo);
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
    muffle(on) { this.cut(on ? 380 : 15000, on ? .08 : .25); }
    // 重要音效出來時，配樂先讓一下
    duck(to, back = .5) { const t = this.ctx.currentTime; for (const { duck: g } of this.paths) { g.cancelScheduledValues(t); g.setTargetAtTime(to, t, .015); g.setTargetAtTime(1, t + .12, back / 3); } }

    /* ───────── 演奏 ───────── */
    tick() {
      if (!this.live) return; const now = this.ctx.currentTime; if (!this.rev.buffer && now > .5 && IR[1]) this.reverb();
      while (this.next < now) this.advance();                                                       // 落後的拍子直接跳過，不補彈
      this.schedule(now + .17);
    }
    schedule(until) { if (this.stale) this.stage(); while (this.next < until) { if (!this.muted) this.play(this.step, this.next); this.advance(); } }
    advance() { const sw = this.kit ? this.kit.swing : 0; this.next += 15 / this.tempo * (this.step & 1 ? 1 - sw : 1 + sw); this.step = (this.step + 1) % 2048; }
    get tempo() { return min(168, max(70, this.bpm || 118)); }
    get tune() { return 2 ** (this.key / 12); }

    // 彈一個音：挑最接近的取樣再微調音高。只用兩個節點，放完自動回收；力度每次差一點點，比較像人彈的
    note(inst, m, t, vol, bus, dur) {
      const k = m + this.key, s = TONE[inst].reduce((a, b) => b.buf && (!a || abs(b.m - k) < abs(a.m - k)) ? b : a, null); if (!s) return;
      const g = this.shot(s.buf, t, vol * (.93 + .14 * random()), 2 ** ((k - s.m) / 12), bus, dur && t + dur + .08).gain;
      if (dur) { g.setValueAtTime(g.value, t + dur); g.linearRampToValueAtTime(0, t + dur + .07); }
    }
    hit(name, t, vol, rate = 1, bus = 'drum') { if (BEAT[name]) this.shot(BEAT[name], t, vol * (.9 + .2 * random()), rate, bus); }
    shot(buf, t, vol, rate, bus, stop) { const s = this.ctx.createBufferSource(), g = this.gain(vol, typeof bus === 'string' ? this.bus[bus] : bus); s.buffer = buf; s.playbackRate.value = rate; s.connect(g); s.start(t); if (stop) s.stop(stop); return g; }

    play(k, t) {
      const run = this.mode === 'run', pass = k >> 9, bar = this.mode === 'over' ? 16 + (k >> 4 & 7) : k >> 4 & 31, i = k & 15, B = SONG[bar], { root, tri, lead } = B, l = lead[i], s16 = 15 / this.tempo;
      // 換海域等到半小節的開頭才換樂器
      const K = run ? KIT[this.zone & 3] : CALM[this.mode] || CALM.title;
      if (K !== this.kit && !(this.kit && i & 7)) { this.mix.forEach((g, n) => g.gain.setTargetAtTime(n < 2 ? K.vol : K.echo || 0, t, this.kit ? .08 : .001)); this.kit = K; }
      if (!run) return this.calm(B, bar, i, t);
      const { lead: who, alt, harm, comp, off, bass, arp, low } = this.kit, sec = bar >> 3, bridge = sec === 2, rest = bridge && (bar & 7) < 4;
      if (bar === 31 && !i) this.key = pass === 1 ? 3 : 0;                                           // 第三輪升小三度。提早一小節換：這小節的 A 和弦升完是 C，正好帶進 F 小調
      // 主旋律；變奏段與第二輪加一個低聲部，第二輪的主題由兩種樂器一問一答
      if (l) {
        const v = (i % 8 ? .235 : .28) * (bridge ? .92 : 1), w = pass & 1 && !sec && bar & 2 ? alt : who;
        this.note(w, l.n, t, v * LOUD[w], 'lead', w === 'reed' ? l.len * s16 * .92 : 0);
        if (this.kit.roll && l.len > 4) for (let q = 2; q < l.len - 1; q++) this.note(w, l.n, t + q * s16, v * .32, 'lead', s16 * .8);    // 長音用輪指撐住
        if (sec === 3 || pass & 1 && sec === 1) this.note(harm, this.under(l.n, tri), t, v * .5, 'harm');
      }
      // 伴奏：過橋段和夜光溝用分解和弦（壓在旋律下面），其他用反拍
      if (bridge || arp) { if (arp || !(i & 1)) { const a = ARP[arp ? i & 7 : i >> 1]; this.note(comp, tri[a % 3] + (a > 2 ? 12 : 0), t, arp ? .11 : .15, 'comp', s16 * 3); } }
      else if (off.includes(i)) for (const n of low ? [tri[0], tri[0] + 12] : [tri[1], tri[2]]) this.note(comp, n + (!low && sec === 1 ? 12 : 0), t, low ? .15 : .135, 'comp', s16 * 1.6);
      if (!i && (this.kit.pad || bridge)) for (const n of tri) this.note('pad', n, t, .038, 'pad', s16 * 15);
      const b = bass.find(b => b[0] === i); if (b) this.note('bass', root + b[1], t, .2, 'bass', s16 * 2.6);
      // 鼓
      const on = (p, hi, lo, bus, rate) => { const x = this.kit[p] && this.kit[p][i]; if (x && x !== '.') this.hit(p, t, x === 'X' ? hi : lo, rate, bus); }, fill = (bar & 7) === 7 && FILL[i];
      if (!rest || !i) on('kick', .36, .24); if (!fill && !rest && !(pass === 0 && bar < 2)) on('clap', .27, .15); if (!rest) on('tom', .26, .17, 'drum', i % 4 ? 1.12 : .94);
      on('shake', .14, .085, 'hat', i & 1 ? 1.06 : 1); on('wood', .16, .1, 'hat', i % 4 === 2 ? 1.12 : .92); on('rattle', .17, .17, 'hat'); if (!(bar & 1)) on('ding', .04, .04, 'hat');
      if (fill) this.hit('tom', t, .28 * fill, 1.5 - i * .045);
      if (!(bar & 7) && !i && bar) this.hit('ding', t, .035, .9, 'hat');
      if (this.danger > .5) { if (!(i & 1)) this.hit('tom', t, i % 4 ? .2 : .28, i % 4 ? .9 : .78); if (i % 4 === 3) this.hit('wood', t, .07, 1.5, 'hat'); }  // 浪逼近：緊迫的低鼓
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
    ring(inst, name, t, vol, dur) { this.note(inst, midi(name), t, vol, this.o, dur); }
    knock(name, t, vol, rate) { this.hit(name, t, vol, rate, this.o); }

    fx(name) {
      const f = FX[name]; if (name === 'go') this.anew = true; if (!f || this.muted || !this.awake) return;      // 新的一局：曲子從頭開始
      const c = this.ctx, t = c.currentTime + .004, gap = t - (this.last[name] ?? -9);
      if (gap < (name === 'pearl' ? .05 : .035)) return;                                            // 同一瞬間重複的合成一個
      this.last[name] = t; this.o = this.gain(f[0], this.sfx); f[1](this, t, gap);
    }
  }

  /* ───────── 音效 ───────── */
  // 連續撿珍珠沿著這個音階往上爬
  const SCALE = ['D5', 'F5', 'G5', 'A5', 'C6', 'D6', 'F6', 'G6'].map(midi);
  // 名稱: [音量, 做法]。音量是量過響度之後校準的
  const FX = {
    pearl: [0.54, (a, t, gap) => {
      a.combo = gap < .55 ? a.combo + 1 : 0; const n = SCALE[a.combo < 8 ? a.combo : [5, 6, 7, 6][a.combo % 4]], fast = gap < .12, v = .3 * 2 ** ((74 - n) / 13) * (fast ? .6 : 1), f = hz(n + a.key);
      a.note('bell', n, t, v, a.o, fast ? .1 : .22); a.tone(t, f * .5, { to: f, bend: .035, dur: .07, vol: v * .6 });
    }],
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
    smash: [1.47, (a, t) => { a.duck(.45, .5); a.tone(t, 145, { to: 46, dur: .26, vol: .6 }); a.hiss(t, { f: 1000, to: 260, q: .5, dur: .32, vol: .9 }); for (let i = 0; i < 4; i++) a.hiss(t + .04 + random() * .16, { f: 1200 + random() * 1800, q: 3, dur: .055, vol: .5 }); }],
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
  };
  Object.assign(Audio, { FX: Object.keys(FX), SONG, ready: () => bake(Infinity) });      // 測試用
  G.Audio = Audio;
})();
