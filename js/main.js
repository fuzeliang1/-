'use strict';
/* 主程式：流程、鏡頭、操作與存檔，把規則（Run）、畫面（World、Crab）、聲音和介面接在一起 */
(() => {
  const T = THREE, C = G.CFG, KEY = 'jieke.v1';
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t);
  const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
  const dampAngle = (a, b, k, dt) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return a + d * (1 - Math.exp(-k * dt)); };
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const DEEP = new T.Color('#0b7f8c');
  G.POSE = { cam: .42, body: -1.4 };   // 標題畫面：鏡頭偏離正前方的角度、螃蟹側身的角度
  const crabAt = g => g.crab.root.position;
  const nextFrame = () => new Promise(r => requestAnimationFrame(() => setTimeout(r)));

  /* ───────── 存檔（只在這台裝置的瀏覽器裡） ───────── */
  const save = { best: 0, bestDist: 0, pearls: 0, owned: ['teapot'], sel: 'teapot', muted: false, learned: false, runs: 0, lite: false,
    stars: {}, bestStage: {}, up: {}, letters: [0, 0, 0, 0], missions: [], misDone: {}, giftDay: '', streak: 0,
    pets: [], pet: '', hats: [], hat: '', total: {}, ach: [], dailyDone: '' };
  const merge = d => { if (d && typeof d === 'object') { for (const k in save) if (typeof d[k] === typeof save[k] && d[k] && Array.isArray(d[k]) === Array.isArray(save[k]) || typeof d[k] === 'string' && typeof save[k] === 'string' || typeof d[k] === 'boolean' && typeof save[k] === 'boolean' || d[k] === 0 && typeof save[k] === 'number') save[k] = d[k]; save.owned = [...new Set(['teapot', ...save.owned.filter(t => G.SHELLS[t])])]; if (!save.owned.includes(save.sel)) save.sel = 'teapot';
    save.pets = save.pets.filter(k => G.PETS[k]); save.hats = save.hats.filter(k => G.HATS[k]); if (!save.pets.includes(save.pet)) save.pet = ''; if (!G.HATS[save.hat] || !G.hatOpen(save.hat, save)) save.hat = '';
    if (save.letters.length !== 4 || save.letters.every(Boolean)) save.letters = [0, 0, 0, 0]; save.missions = save.missions.filter(m => m && m.i >= 0 && m.i < G.MISSIONS && m.lv >= 0).slice(0, 3); } };
  try { merge(JSON.parse(localStorage.getItem(KEY))); } catch { /* 沒有存檔或瀏覽器不給存 */ }
  const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* 存不了就算了，這局照玩 */ } };

  // 日期只看這台裝置的當地時間
  const day = (n = 0) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
  const passed = id => !!(save.stars[id] && save.stars[id][0]);
  // 看關卡和星星就算得出來的總數
  const stageSum = () => ({ stages: G.STAGES.filter(s => passed(s.id)).length, bosses: G.STAGES.filter(s => s.boss && passed(s.id)).length, stars: G.starCount(save.stars) });
  const nextStage = () => G.STAGES.find(s => !passed(s.id)) || null;
  const deal = () => { const n = nextStage(); G.dealMissions(save.missions, save.misDone, n ? n.idx : 99); };
  const PANEL = { shop: 1, map: 1, quest: 1 };        // 蓋在標題或結算上面的畫面
  const buzz = p => { if (navigator.vibrate && !calm && !save.muted) try { navigator.vibrate(p); } catch { /* 不支援就算了 */ } };

  class Game {
    constructor() {
      this.state = 'load'; this.pose = {}; this.res = 1; this.slowT = 0; this.wash = 0; this.shake = 0; this.dust = 0; this.clock = 0; this.spout = null;
      this.yaw = 0; this.crabYaw = 0; this.off = { x: 0, z: 0 }; this.camY = 0; this.orbit = 1; this.fov = 60; this.tiltZ = 0; this.fade = 1; this.lastX = 0; this.stop = 0; this.punch = 0; this.flash = 0; this.stage = null;
      this.audio = new G.Audio(); this.audio.muted = save.muted;
      const click = () => this.audio.fx('ui');
      this.ui = new G.UI({
        start: () => this.start(), again: () => this.again(), home: () => this.home(), pause: () => this.pause(), resume: () => this.resume(),
        mute: m => this.mute(m), shop: () => this.openShop(), closeShop: () => this.closeShop(), buy: t => this.buy(t), pick: t => this.pick(t), click,
        play: id => this.play(G.stage(id)), endless: () => this.play(null), next: () => this.next(), map: () => this.open('map'), quest: () => this.open('quest'), back: () => this.closeShop(), upgrade: k => this.upgrade(k), claim: () => this.claim(), daily: () => this.play(G.dailyStage(day())),
        buyPet: k => this.buyExtra('pet', k), pickPet: k => this.wearExtra('pet', k), buyHat: k => this.buyExtra('hat', k), pickHat: k => this.wearExtra('hat', k), sfx: (n, a) => this.audio.fx(n, a),
      });
    }

    /* ───────── 開場 ───────── */
    async boot() {
      const ui = this.ui, cv = document.getElementById('game');
      ui.show('load'); ui.load(.05); await nextFrame();
      // 貼圖上有字，等字型好再畫（最多等 1.5 秒）
      if (document.fonts) await Promise.race([document.fonts.load('900 40px "Game"', '汽水請低頭').catch(() => 0), new Promise(r => setTimeout(r, 1500))]);
      const coarse = matchMedia('(pointer: coarse)').matches; this.phone = coarse && Math.min(screen.width, screen.height) < 820;
      this.low = save.lite || this.phone && (navigator.deviceMemory || 8) <= 4;   // 記憶體少的手機用輕量畫面：不做後製和影子
      let r; try { r = this.r = new T.WebGLRenderer({ canvas: cv, antialias: this.low, alpha: true, powerPreference: 'high-performance' }); }
      catch { ui.fail('這個瀏覽器沒有開啟 WebGL，3D 畫面跑不起來。請換一個瀏覽器，或在設定裡開啟硬體加速。'); return; }
      r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1; r.shadowMap.enabled = !this.low; r.shadowMap.type = T.PCFSoftShadowMap; r.info.autoReset = true;
      ui.load(.2); await nextFrame();
      this.post = this.low ? null : new G.Post(r, { phone: this.phone });      // 後製的著色器也先送出去編
      const w = this.world = new G.World(r, { low: this.low, phone: this.phone }); ui.load(.6); await nextFrame();
      this.crab = new G.Crab(w.mats, w.shells); w.scene.add(this.crab.root);
      this.cam = new T.PerspectiveCamera(60, 1, .1, 320);
      ui.load(.75); await nextFrame();
      this.resize(); this.warm(); ui.load(.9); await nextFrame();
      if (G.models.icons) ui.setIcons(G.models.icons(r, w.shells, w.envs[0]));   // 要在 warm 之後，著色器才不用編譯兩次
      ui.load(.97); await nextFrame();
      w.onLeap = () => this.audio.fx('whale'); w.onBomb = () => { if (this.state === 'run') this.audio.fx('fuse'); }; w.onSplash = () => { this.audio.fx('splash'); this.jolt(.25); };
      this.listen(); this.toTitle(); ui.load(1);
      this.last = performance.now(); requestAnimationFrame(t => this.frame(t));
    }

    // 先把每種東西都畫一次，讓顯示卡編譯好著色器，跑的時候才不會頓
    warm() {
      const z = new G.Run({ seed: 3 }), s = z.seg, w = this.world; let at = 14;
      s.obs = Object.entries(G.OB_TYPES).map(([type, t]) => { at += 5; return { type, k: t.k, a: 1, b: 1, r: .3, from: 1, x0: -1, x1: 1, s0: at, s1: at + t.d, y0: t.y0, y1: t.y1 }; });
      s.gaps = [{ s0: at + 6, s1: at + 10, a: 0, b: 2, full: true }]; s.items = [...Object.keys(G.SHELLS).map(type => ['shell', type]), ...Object.keys(G.POWERS).map(type => ['power', type]), ...[0, 1, 2, 3].map(i => ['letter', 'L' + i]), ['chest', 'chest'], ['ammo', 'ammo']].map(([kind, type], i) => ({ kind, type, s: 12 + i * 2, x: 0, y: 1, got: 0 }));
      s.pads = ['spring', 'surge'].map((type, i) => ({ type, s: 14 + i * 5, x: 0, lane: 1, used: 0 })); s.goal = 60;
      const rail = { s0: 20, s1: 60, parts: [{ lane: 1, s0: 20, s1: 40 }, { lane: 2, s0: 34, s1: 60 }] }; s.rails = [rail]; s.pads.push({ type: 'rail', s: 18, x: 0, lane: 1, used: 0, rail });
      w.sync(z, true); w.warmFx(); const extra = new T.Group(); for (const g of Object.values(w.models.decor)) extra.add(new T.Mesh(g, w.mats.matte)); w.scene.add(extra);
      const all = []; w.scene.traverse(o => { if (o.frustumCulled) { o.frustumCulled = false; all.push(o); } });
      this.cam.position.set(0, 4, 0); this.cam.lookAt(0, 0, -30); this.cam.updateMatrixWorld();
      w.update(.016, z, this.cam, { x: 0, z: -20, dx: 0, dz: -1 }); this.draw();
      for (const o of all) o.frustumCulled = true; w.sky.frustumCulled = w.wash.frustumCulled = w.motes.frustumCulled = w.drops.frustumCulled = w.shardM.frustumCulled = false;
      w.scene.remove(extra); w.coolFx(); w.clear();
    }

    resize() {
      const w = this.r.domElement.clientWidth || innerWidth, h = this.r.domElement.clientHeight || innerHeight; if (!w || !h) return;
      const dpr = Math.min(window.devicePixelRatio || 1, this.phone ? 1.7 : 2) * this.res;
      this.w = w; this.h = h; this.r.setPixelRatio(dpr); this.r.setSize(w, h, false);
      const b = this.r.getDrawingBufferSize(new T.Vector2()); if (this.post) this.post.size(b.x, b.y); this.px = b.y;
      this.cam.aspect = w / h; this.tall = clamp((1.25 - w / h) / .75, 0, 1); this.cam.updateProjectionMatrix();
      if (this.state === 'pause') this.draw();
    }

    /* ───────── 流程 ───────── */
    newRun() {
      const w = this.world; w.clear(); this.fresh = false;
      const st = this.stage; this.tut = !save.learned && (!st || !st.idx);
      const r = this.run = new G.Run({ shell: save.sel, tutorial: this.tut, stage: st, seed: st ? st.seed : undefined, up: save.up, letters: save.letters, pet: save.pet });
      this.crab.setHat(save.hat || null); w.setPet(save.pet || null);
      w.setZone(r.zone, true); w.sync(r, true);
      this.yaw = this.crabYaw = r.seg.yaw; this.off.x = this.off.z = 0; this.camY = 0; this.wash = 0; this.waveAt = -7; this.deadT = 0; this.slowT = 0; this.shake = 0; this.spout = null; this.aside = 0; this.beat = this.settled = false; this.mile = 500; this.corner = 0; this.lastX = 0; this.stop = this.punch = this.flash = this.wonT = 0;
      this.crab.setShell(r.shell); this.crab.roll = 0; this.crab.big = this.crab.cheer = 0; this.audio.zone = r.zone; this.audio.fever = this.audio.boss = this.audio.grind = false; w.boss(false); this.audio.muffle(false); this.audio.sea(.12);
      if (this.post) for (const k of ['water', 'foam', 'danger', 'speed', 'gold', 'flash', 'cool', 'dim']) if (this.post.u[k]) this.post.u[k].value = 0;
    }
    // 給介面看的存檔：多算好下一關、解鎖到哪、任務文字、今天的禮物
    show() {
      const n = nextStage(); deal();
      this.ui.setSave({ ...save, total: { ...save.total, ...stageSum() }, next: n && n.id, open: n ? n.idx : G.STAGES.length - 1, missions: save.missions.map(G.mission), starCount: G.starCount(save.stars), daily: { done: save.dailyDone === day(), stage: G.dailyStage(day()) }, gift: save.giftDay === day() ? null : { day: this.streak, pearls: G.dailyGift(this.streak) } });
    }
    get streak() { return save.giftDay === day(-1) ? save.streak + 1 : 1; }
    claim() {
      if (save.giftDay === day()) return; const n = this.streak; save.streak = n; save.giftDay = day(); save.pearls += G.dailyGift(n); store(); this.audio.start(); this.audio.fx('gift'); this.show();
    }
    upgrade(k) {
      const lv = save.up[k] || 0, cost = G.upPrice(lv); if (!G.UPGRADES[k] || lv >= G.UP_MAX) return;
      if (save.pearls < cost) { this.audio.fx('no'); return; }
      save.pearls -= cost; save.up = { ...save.up, [k]: lv + 1 }; this.fresh = true; store(); this.audio.fx('unlock'); this.show();
    }
    // 夥伴和帽子：買了就帶上；傳空的進來是脫掉
    buyExtra(kind, k) {
      const list = save[kind + 's'], it = G[kind === 'pet' ? 'PETS' : 'HATS'][k]; if (!it || !it.price || list.includes(k)) return;
      if (save.pearls < it.price) { this.audio.fx('no'); return; }
      save.pearls -= it.price; list.push(k); this.audio.fx('buy'); this.wearExtra(kind, k);
    }
    wearExtra(kind, k) {
      if (k && !(kind === 'pet' ? save.pets.includes(k) : G.HATS[k] && G.hatOpen(k, save))) return;
      save[kind] = k || ''; store(); this.show();
      if (kind === 'hat') { this.crab.setHat(k || null); this.crab.kick(4); } else { this.world.setPet(k || null); this.fresh = true; }
    }
    // 直接玩某一關；null 是無盡模式
    play(stage) {
      if (!PANEL[this.state] && !['title', 'over', 'win'].includes(this.state)) return;
      if (stage && stage.idx > (nextStage() || { idx: 99 }).idx) return;
      this.audio.start(); this.audio.pause(false); this.audio.fx('go'); this.stage = stage; this.newRun(); this.orbit = 0; this.fade = 1; this.waveAt = -20; this.go();
    }
    next() { if (this.state !== 'win') return; if (this.stage.daily) this.home(); else this.play(G.STAGES[this.stage.idx + 1] || null); }
    open(name) { if (!PANEL[this.state]) this.back = this.state; this.state = name; this.audio.start(); this.show(); this.ui.show(name); }

    toTitle() { this.stage = nextStage(); this.newRun(); this.state = 'title'; this.orbit = 1; this.fade = 1; this.audio.mode = 'title'; this.audio.bpm = 104; this.show(); this.ui.show('title'); }
    home() { if (this.state === 'pause') this.settle(); this.audio.pause(false); this.audio.fx('ui'); this.toTitle(); }
    start() {
      if (this.state !== 'title') return;
      this.audio.start(); this.audio.fx('go'); this.go();
    }
    again() {
      if (!['over', 'pause', 'win'].includes(this.state)) return;
      if (this.state === 'over' && performance.now() - this.overAt < 450) return;   // 死前還在狂按空白鍵，別把結算直接按掉
      if (this.state === 'pause') this.settle();
      this.audio.start(); this.audio.pause(false); this.audio.fx('go'); this.newRun(); this.orbit = 0; this.fade = 1; this.waveAt = -20; this.go();
    }
    go() {
      this.state = 'run'; this.audio.mode = 'run'; this.ui.show('run'); this.ui.hint(null);
      if (this.stage) { this.ui.intro(this.stage); if (this.stage.boss) { this.world.boss(true); this.audio.boss = true; } } else this.zoneToast(this.run.zone, 0);
      if (this.run.dash > 0) this.audio.fx('dash');
      document.activeElement && document.activeElement.blur && document.activeElement.blur();
    }
    pause() { if (this.state !== 'run' || this.run.dead) return; this.state = 'pause'; this.crab.root.visible = true; this.draw(); this.ui.show('pause'); this.audio.pause(true); }
    resume() { if (this.state !== 'pause') return; this.state = 'run'; this.slowT = .9; this.ui.show('run'); this.audio.pause(false); }   // 慢動作回到遊戲，給一點反應時間
    mute(m) { save.muted = m; this.audio.mute(m); store(); this.show(); }
    openShop() { this.audio.start(); this.audio.fx('ui'); this.open('shop'); }
    closeShop() { if (!PANEL[this.state]) return; this.audio.fx('ui'); this.state = this.back || 'title'; if (this.state === 'title' && this.fresh) this.newRun();      // 標題後面那一局早就建好了：升級和夥伴要重建才會生效
      this.show(); this.ui.show(this.state); }
    buy(t) {
      const s = G.SHELLS[t]; if (!s || save.owned.includes(t)) return;
      if (save.pearls < s.price) { this.audio.fx('no'); this.ui.pop(`還差 ${s.price - save.pearls} 顆珍珠`, 'bad'); return; }
      save.pearls -= s.price; save.owned.push(t); this.audio.fx('buy'); this.wearPick(t);
    }
    pick(t) { if (save.owned.includes(t)) { this.audio.fx('ui'); this.wearPick(t); } }
    wearPick(t) {
      save.sel = t; store(); this.show();
      if (this.back !== 'over' && this.back !== 'win') { const r = this.run; r.shell = t; r.hp = G.SHELLS[t].hp || 1; r.dash = t === 'can' ? C.DASH_T : 0; this.crab.setShell(t); this.crab.kick(4); }
    }
    zoneToast(i, lap) { this.ui.toast(G.ZONES[i].name, lap ? `第 ${lap + 1} 圈` : ''); }

    die(why) {
      const r = this.run; this.deadT = 0; this.state = 'dying'; this.ui.hint(null); this.ui.intro(null); this.audio.fever = this.audio.boss = false; buzz(120); this.audio.fx('die'); this.audio.muffle(true); this.audio.sea(1); this.jolt(1);
      this.waveAt = null; this.deadV = why === 'wall' ? -5.5 : r.v * .55;   // 撞牆會被彈回來，不然會卡在箭頭牌後面
      this.deadS = 0; this.deadY = r.y;
      this.settle();
    }
    // 把這一局的成果存起來，只算一次；中途離開也算，撿到的珍珠不會不見
    settle() {
      if (this.settled) return; this.settled = true;
      const r = this.run, st = this.stage, score = Math.floor(r.score), dist = Math.floor(r.dist), was = st ? save.bestStage[st.id] || 0 : save.best, isBest = score > was && (st ? was > 0 && r.won : save.runs > 0);
      // 星星、過關獎金：第一次過關拿全額，重玩三成，每顆新星再加 15
      const today = st && st.daily, first = today && save.dailyDone !== st.day && save.dailyDone !== day(), old = st && !today && save.stars[st.id] || [false, false, false], stars = st ? G.judge(st, r).map(b => r.won && b) : null; let prize = 0;
      if (r.won && today) { prize = first ? st.prize : 30; if (save.dailyDone !== day()) save.dailyDone = st.day; }      // 記的是這條路的日期：跨過午夜才跑完，不會用掉新一天的份
      else if (r.won) { prize = (old[0] ? Math.round(st.prize * .3) : st.prize) + stars.filter((b, i) => b && !old[i]).length * 15; save.stars = { ...save.stars, [st.id]: old.map((b, i) => b || stars[i]) }; save.bestStage = { ...save.bestStage, [st.id]: Math.max(was, score) }; }
      // 寶箱：關卡要過關才帶得回來，無盡模式全部帶回
      const chests = r.won || !st ? Array.from({ length: Math.min(12, r.chests) }, () => G.openChest()) : [];
      // 任務：完成的換成新的
      deal();
      const missions = G.scoreMissions(save.missions, { pearls: r.pearls, near: r.near, stomps: r.stomps, smashes: r.smashes, fevers: r.fevers, springs: r.springs, dist: r.dist, powers: r.powers, wins: r.won ? 1 : 0, topMult: r.topMult, perfects: r.perfects, words: r.words, rails: r.rails, caught: r.caught });
      save.missions = save.missions.filter((m, i) => { if (missions[i].done) save.misDone = { ...save.misDone, [m.i]: m.lv + 1 }; return !missions[i].done; }); deal();
      // 累積總數與成就
      const sum = save.total = { ...save.total }, add = (k, v) => { sum[k] = (sum[k] || 0) + v; };
      for (const k of ['pearls', 'smashes', 'stomps', 'rides', 'fevers', 'near', 'words', 'rails', 'caught', 'parries']) add(k, r[k]); add('dist', dist); if (first && r.won) add('dailies', 1); sum.topMult = Math.max(sum.topMult || 0, r.topMult);
      Object.assign(sum, stageSum());
      const ach = G.ACHIEVE.filter(a => !save.ach.includes(a.id) && (sum[a.key] || 0) >= a.n); save.ach = [...save.ach, ...ach.map(a => a.id)]; save.pearls += ach.reduce((n, a) => n + a.prize, 0);
      save.pearls += r.pearls + prize + chests.reduce((a, c) => a + c.pearls, 0) + missions.reduce((a, m) => a + (m.done ? m.prize : 0), 0);
      save.runs++; save.letters = [...r.letters]; if (!st) { save.best = Math.max(save.best, score); save.bestDist = Math.max(save.bestDist, dist); } store();
      this.result = { stage: st, score, dist, pearls: r.pearls, near: r.near, topMult: r.topMult, fevers: r.fevers, best: Math.max(was, score), isBest, cause: r.cause, total: save.pearls, prize, stars, old, missions, ach, chests, next: st && !today && G.STAGES[st.idx + 1] || null,
        togo: st && !r.won ? st.boss ? r.hpBoss : Math.max(1, Math.ceil(st.len - r.along)) : 0, len: st ? st.boss ? r.maxBoss : st.len : 0, newShell: null };
    }
    // 衝線或打倒頭目：慶祝幾秒，再翻出成績單
    victory(why) {
      this.state = 'won'; this.wonT = 0; this.waveAt = null; this.ui.hint(null); this.ui.intro(null); this.audio.fever = false; this.audio.sea(0); this.settle();
      if (why !== 'boss') this.ui.bang('過關！', '', 'goal'); this.ui.flash('#fff6d0'); this.flash = 1; this.punch = 1; buzz([30, 40, 60]);
      if (why === 'boss') { this.world.bossDown(); this.audio.fx('bossdown'); this.slowT = .7; this.jolt(1); } else this.audio.fx('win');
      this.cheers = 0;
    }
    finishWin() { this.state = 'win'; this.audio.boss = false; this.audio.mode = 'win'; this.audio.bpm = 112; this.show(); this.ui.win(this.result); this.overAt = performance.now(); }
    finish() { this.state = 'over'; this.audio.mode = 'over'; this.audio.bpm = 80; this.audio.sea(.25); this.show(); this.ui.over(this.result); this.ui.show('over'); this.overAt = performance.now(); if (this.result.isBest) this.audio.fx('best'); }

    get pace() { return clamp((this.run.v - C.V0) / (C.VMAX - C.V0), 0, 1.3); }
    jolt(v) { if (!calm) this.shake = Math.max(this.shake, v); }

    /* ───────── 規則丟出來的事件 → 畫面與聲音 ───────── */
    react(e) {
      const { audio: a, world: w, crab, ui, run: r } = this, [x, y, z] = [this.crab.root.position.x, Math.max(0, r.y), this.crab.root.position.z], fx = -Math.sin(this.crabYaw), fz = -Math.cos(this.crabYaw), sand = '#eadbb4';
      switch (e.t) {
        case 'lane': a.fx('lane'); break;
        case 'commit': a.fx('lane'); if (r.seg.len - r.s > r.v * .55) ui.pop(e.dir < 0 ? '準備左轉' : '準備右轉', 'info'); break;
        case 'jump': a.fx('jump'); crab.kick(3.4); w.burst(x, .1, z, { n: 9, v: 2.6, up: 1.8, size: .17, life: .4, col: sand, vx: fx * r.v * .5, vz: fz * r.v * .5 }); break;
        case 'jump2': a.fx('steam'); crab.kick(4); w.burst(x, y + .9, z, { n: 22, v: 2.6, up: 1.2, size: .42, life: .55, grav: -3, a: .7, col: '#ffffff', vx: fx * r.v * .6, vz: fz * r.v * .6 }); break;
        case 'roll': a.fx('roll'); break;
        case 'slam': a.fx('lane'); break;
        case 'land': a.fx('land'); crab.kick(e.hard ? -8 : -5); w.burst(x, .1, z, { n: 10, v: 3, up: 1.5, size: .17, life: .4, col: sand, vx: fx * r.v * .55, vz: fz * r.v * .55 }); break;
        case 'geyser': a.fx('geyser'); crab.kick(5); this.jolt(.35); this.spout = { t: .28, x, z, vx: fx * r.v * .62, vz: fz * r.v * .62 }; break;
        case 'turn': {
          a.fx('turn'); w.turned(e.from); this.corner++; w.burst(x, .1, z, { n: 14, v: 3.4, up: 2, size: .2, life: .5, col: sand, vx: e.from.dx * 5, vz: e.from.dz * 5 });
          if (this.tut && !save.learned) { save.learned = true; store(); }
          if (Math.abs(r.seg.ox - w.base.x) > 600 || Math.abs(r.seg.oz - w.base.z) > 600) w.rebase(r.seg.ox, r.seg.oz);
          break;
        }
        case 'zone': if (this.stage) break; w.setZone(e.zone); a.zone = e.zone; a.fx('zone'); this.zoneToast(e.zone, e.lap); break;
        case 'near': a.fx('near'); this.gain('好險', 20, 'good'); break;
        case 'perfect': a.fx('perfect'); this.gain('完美', 25, 'good'); w.ring(x, .08, z, '#ffd257', 1.8); break;
        case 'combo': a.fx('combo', e.mult); if (e.mult >= 4) { ui.bang(`×${e.mult}`, '', 'combo'); this.punch = Math.max(this.punch, .4); } break;
        case 'comboend': a.fx('comboend'); break;
        case 'stomp': this.stop = .07; a.fx('stomp'); crab.kick(6); this.jolt(.3); this.gain('踩扁', 50, 'good'); w.ring(x, Math.max(.1, y), z, '#ffe28a', 2.6); buzz(18); break;
        case 'spring': a.fx('spring'); crab.kick(7); this.punch = .7; w.ring(x, .1, z, '#ff8fc4', 3); w.burst(x, .2, z, { n: 20, v: 4, up: 6, size: .22, life: .6, col: '#ffc4e2', vx: fx * r.v * .5, vz: fz * r.v * .5 }); buzz(15); break;
        case 'surge': a.fx('surge'); this.punch = .8; crab.kick(4); w.burst(x, .4, z, { n: 26, v: 4, up: 3, size: .3, life: .6, vx: fx * r.v * .8, vz: fz * r.v * .8 }); break;
        case 'ride': a.fx('ride'); this.punch = 1; this.flash = .6; this.jolt(.5); crab.kick(6); ui.bang('騎鯨魚！', '', 'word'); w.burst(x, .3, z, { n: 40, v: 6, up: 8, size: .3, life: .9, vx: fx * r.v * .6, vz: fz * r.v * .6 }); buzz([20, 30, 40]); break;
        case 'rideend': a.fx('rideend'); break;
        case 'rail': a.fx('rail'); this.punch = .8; crab.kick(6); this.jolt(.25); buzz(20); break;
        case 'railhop': a.fx('railhop', e.n); crab.kick(4); this.gain('', 25, 'good'); buzz(10); break;
        case 'trick': a.fx('trick', e.n); this.gain('', 10 * Math.min(8, e.n), 'good'); if (e.n % 4 === 0) this.punch = Math.max(this.punch, .4); break;
        case 'railend': a.fx('railend', e.full); if (e.full) { this.punch = .9; crab.kick(7); this.gain('漂亮', 150, 'good'); w.fountain(x, y, z); buzz([15, 25, 30]); } break;
        case 'thief': a.fx('thief'); break;
        case 'thiefhop': a.fx('thiefhop'); break;
        case 'caught': a.fx('caught'); this.stop = .08; this.punch = 1; this.jolt(.45); crab.kick(7); ui.bang('抓到了！', `+${e.pearls}`, 'word'); ui.purse(e.pearls); w.fountain(x, .2, z); buzz([20, 30, 50]); break;
        case 'thiefgone': a.fx('thiefgone'); break;
        case 'parry': a.fx('parry'); this.stop = .09; crab.kick(7); this.jolt(.45); this.punch = .7; w.ring(x, Math.max(.1, y), z, '#ff8a3c', 4); w.shoot(x, y + .6, z, () => this.bossHurt()); buzz([25, 20, 40]); break;
        case 'ink': a.fx('ink'); if (w.bossInk) w.bossInk(); this.jolt(.2); break;
        case 'petpop': a.fx('petpop'); w.petPop(e.o); this.gain('', 15, 'smash'); break;
        case 'quake': if (e.wide || e.n) { a.fx('quake'); this.jolt(e.wide ? .5 : .3); w.ring(x, .08, z, '#fff3c4', e.wide ? 9 : 5); if (e.n) this.gain('', 15 * e.n, 'good'); } break;
        case 'fever': a.fx('fever'); a.fever = true; this.slowT = .4; this.punch = 1; this.flash = 1; this.jolt(.6); crab.kick(8); ui.bang('狂潮！', '', 'fever'); ui.flash('#ffd257'); w.ring(x, .1, z, '#ffd257', 10); buzz([20, 30, 50]); break;
        case 'feverend': a.fx('feverend'); a.fever = false; break;
        case 'power': { const p = G.POWERS[e.type]; a.fx('power'); crab.kick(4); w.pickup('power', e.type, x, y + .9, z, p.color); break; }
        case 'powerend': a.fx('powerend'); break;
        case 'shield': a.fx('shield'); this.stop = .06; this.jolt(.5); w.pickup('power', 'bubble', x, y + .9, z, G.POWERS.bubble.color); buzz(30); break;
        case 'big': a.fx('big'); ui.purse(e.n); this.gain('', 50, 'pearl'); w.pickup('pearl', 'big', x, y + .9, z, '#ffd98a'); break;
        case 'letter': if (e.again) { a.fx('big'); break; } a.fx('letter', e.got.filter(Boolean).length - 1); w.pickup('letter', 'L' + e.i, x, y + .9, z, '#ffd257'); break;
        case 'word': a.fx('word'); ui.bang(G.WORD.join('') + '！', `+${e.pearls}`, 'word'); ui.purse(e.pearls); w.fountain(x, .2, z); this.punch = 1; this.jolt(.5); break;
        case 'chest': a.fx('chest'); w.pickup('chest', 'chest', x, y + .9, z, '#ffc21a'); break;
        case 'ammo': a.fx('ammo'); crab.kick(3); w.shoot(x, y + 1.4, z, () => this.bossHurt()); break;
        case 'win': this.victory(e.why); break;
        case 'bump': a.fx('bump'); this.jolt(.45); crab.kick(-3); ui.pop(r.safe ? '撞到了，練習時不扣殼' : '小心，再撞殼就破了', 'bad'); break;
        case 'smash': for (const v of w.views.values()) if (v.obs.has(e.o)) v.smash(e.o); if (e.by === 'dash') { a.fx('smash'); this.jolt(.3); if (r.dash <= 0) this.gain('', 15, 'smash'); } break;
        case 'clang': a.fx('clang'); this.jolt(.4); crab.kick(3); break;
        case 'break': a.fx('break'); buzz(70); this.stop = .06; this.slowT = .5; this.jolt(1); w.shatter(x, y + .9, z, G.models.shardColors[e.shell], 26, fx * r.v * .7, fz * r.v * .7, 1.1); crab.setShell(null); crab.kick(5); ui.pop('殼破了！快找新的', 'bad'); break;
        case 'shell': a.fx('shell'); crab.setShell(e.type); crab.kick(4); if (e.type === 'can') { a.fx('dash'); this.jolt(.4); } break;
        case 'pearl': a.fx('pearl'); ui.purse(e.n); if (!this.low) { const [px, py, pz] = [x + (Math.random() - .5) * .5, y + 1, z]; w.burst(px, py, pz, { n: 3, v: 1.6, up: 2.2, size: .1, life: .35, col: '#ffe2a0', vx: fx * r.v, vz: fz * r.v }); } break;
        case 'die': this.die(e.why); break;
      }
    }

    gain(text, pts, kind) { this.ui.gain(`${text}${text ? ' ' : ''}+${(pts * this.run.rate).toLocaleString()}`, kind); }
    // 砲彈飛到了：血量用事件發生時的，畫面才跟得上
    bossHurt() {
      const r = this.run, k = r.hpBoss / (r.maxBoss || 1); if (!this.stage || !this.stage.boss) return;
      this.audio.fx('bosshit'); this.jolt(.5); this.stop = Math.max(this.stop, .05); this.punch = Math.max(this.punch, .5); this.world.bossHit(k); buzz(25);
    }

    /* ───────── 每一格 ───────── */
    frame(now) {
      requestAnimationFrame(t => this.frame(t));
      const raw = (now - this.last) / 1000; this.last = now; if (raw <= 0) return;
      if (this.state === 'pause') return;
      this.adapt(raw); this.tick(Math.min(.05, raw)); this.draw();
    }

    tick(real) {
      const { run: r, world: w, audio: a, ui } = this, st = this.state;
      // 慢動作：殼碎、死亡、教學轉角
      if (this.stop > 0) this.stop -= real;                  // 命中時停格一瞬間，打擊感比較重
      this.punch = Math.max(0, this.punch - real * 2.2); this.flash = Math.max(0, this.flash - real * 3);
      let ts = 1; if (this.slowT > 0) { this.slowT -= real; ts = lerp(1, .28, clamp(this.slowT / .4, 0, 1)); }
      if (st === 'dying' && this.deadT < .35) ts = .35;
      if (this.stop > 0 && !calm) ts *= .06;
      const left = r.seg.len - r.s, zone = st === 'run' && !r.commit && left < r.turnZone && r.dash <= 0 && !r.mighty;
      if (this.tut && zone && this.corner === 0) ts = Math.min(ts, .55);
      const dt = real * ts;

      if (st === 'run') {
        this.orbit = Math.max(0, this.orbit - real / 1.25);
        this.advance(dt);
        // 教學提示
        let key = null, dirs; if (this.tut) for (const h of r.seg.hints) if (r.s > h.s && r.s < h.s + r.v * 2.05) key = h.key;
        if (zone && (this.tut || save.runs < 2) && this.corner < 3) { key = 'turn'; dirs = r.seg.exits.map(e => e.dir); }
        if (this.state === 'run') ui.hint(key, dirs);
        if (!this.stage && r.dist > this.mile) { ui.pop(`${this.mile.toLocaleString()} 公尺`, 'info'); this.mile += 500; }
        const best = this.stage ? save.bestStage[this.stage.id] || 0 : save.runs > 0 ? save.best : 0; if (!this.beat && best && this.state === 'run' && r.score > best) { this.beat = true; ui.pop('破紀錄了！', 'good'); a.fx('best'); }
        a.bpm = 118 + this.pace * 34 + (r.fever > 0 ? 10 : 0) - (r.pow.slow > 0 ? 14 : 0); a.sea(clamp(.08 + r.danger * .8, 0, 1)); a.grind = !!r.rail && r.y > C.RAIL_Y - .8;
        ui.hud({ score: Math.floor(r.score), dist: Math.floor(r.dist), pearls: r.pearls, shell: r.shell, hp: r.hp, dash: r.dash / C.DASH_T, danger: r.danger, ink: this.state === 'run' ? r.ink : 0, rail: !!r.rail, thief: this.state === 'run' && r.thief && r.thief.state === 'run' ? { k: clamp(1 - (r.thief.gap - 1.7) / 24, 0, 1), t: r.thief.t / r.thief.T } : null, mult: r.mult, chain: r.fever > 0 ? 1 : clamp(r.chainT / C.COMBO_T, 0, 1), gauge: r.gauge, ride: r.ride > 0 ? clamp(r.ride / C.RIDE_T, .001, 1) : 0, fever: r.fever > 0 ? clamp(r.fever / r.feverMax, .001, 1) : 0, rate: r.rate, chests: r.chests,
          pows: Object.keys(r.pow).filter(k => r.pow[k] > 0).map(k => ({ type: k, k: r.pow[k] / r.powMax[k] })), letters: this.stage && !this.stage.has.letter ? null : r.letters, goal: this.stage && !this.stage.boss ? { have: r.along, len: this.stage.len } : null, boss: r.maxBoss ? { hp: r.hpBoss, max: r.maxBoss } : null });
      } else if (st === 'won') { // 衝線後：自己滑行到停下來，鏡頭繞到正面看牠跳舞
        this.wonT += real; this.advance(dt); if (this.wonT > .9) this.orbit = Math.min(1, this.orbit + real / 1.1);
        if (this.cheers < 3 && this.wonT > .15 + this.cheers * .6) { this.cheers++; const c = crabAt(this); w.fountain(c.x + (Math.random() - .5) * 5, .2, c.z + (Math.random() - .5) * 5); }
        if (this.wonT > 2.3) this.finishWin();
      } else if (st === 'dying') { this.deadT += dt; if (this.deadT > 2.1) this.finish(); }

      this.place(dt, real); w.update(dt, r, this.cam, { x: this.pose.x - w.base.x, z: this.pose.z - w.base.z, dx: -Math.sin(this.crabYaw), dz: -Math.cos(this.crabYaw) });
      this.mood(dt, real);
    }

    advance(dt) { const { run: r, world: w } = this; r.update(dt); for (const e of r.events) this.react(e); r.events.length = 0; if (r.s > 16 || !w.views.has(r.seg)) w.sync(r); }

    /* 主角、大浪、碎浪、鏡頭的位置 */
    place(dt, real) {
      const { run: r, world: w, crab, pose: p } = this, st = this.state, B = w.base;
      r.pose(p); this.crabYaw = dampAngle(this.crabYaw, p.yaw, 20, dt);
      let y = r.y, dx = -Math.sin(this.crabYaw), dz = -Math.cos(this.crabYaw);
      const drown = st === 'dying' || (st === 'over' || PANEL[st]) && r.dead;
      if (drown) { // 往前滑、被浪捲起來、慢慢浮上去
        if (st !== 'dying') this.deadT += dt;
        this.deadV *= Math.exp(-dt * 2.6); this.deadS += this.deadV * dt; p.x += dx * this.deadS; p.z += dz * this.deadS;
        const up = ease(clamp((this.deadT - .9) / 2.4, 0, 1)) * 2.3; if (r.cause === 'gap' && this.deadT < .8) this.deadY -= dt * 9; else this.deadY = damp(this.deadY, 0, 3, dt);
        y = this.deadY + up + Math.sin(this.deadT * 1.6) * .18 * up;
      }
      crab.root.position.set(p.x - B.x, y, p.z - B.z); crab.root.rotation.y = this.crabYaw + ease(this.orbit) * G.POSE.body;
      const side = dt > 0 && r.laneClock < .5 ? clamp((r.x - this.lastX) / dt, -17, 17) : 0; this.lastX = r.x;
      // 殼碎後的無敵時間會閃爍；剛碎的那一下先不閃，讓人看清楚牠光著身子
      this.clock += real; crab.root.visible = !(r.inv > 0 && r.inv < C.INV_T - .4 && !r.shell && !r.dead && this.clock * 9 % 1 < .3);
      crab.update(dt, { v: r.v, ground: r.ground, vy: r.vy, rolling: r.rolling, dash: (r.dash > 0 || r.surge > 0) && st === 'run', danger: r.danger, dead: r.dead, rail: !!r.rail, trick: r.trick > 0 ? 1 - r.trick / C.TRICK_T : 0, side, idle: st === 'title' || st === 'win' || PANEL[st] && !r.dead });
      crab.big = r.fever > 0 && st === 'run' ? 1 : 0; crab.cheer = r.won && this.wonT > .7 ? 1 : 0;
      const live = st === 'run', part = k => live && r.pow[k] > 0 ? clamp(r.pow[k] / 1.2, 0, 1) : 0, A = this.auraS = this.auraS || {};      // 快結束時淡出，提醒玩家
      Object.assign(A, { x: p.x - B.x, y, z: p.z - B.z, yaw: this.crabYaw, fever: live && r.fever > 0 ? clamp(r.fever / .8, 0, 1) : 0, magnet: part('magnet'), bubble: part('bubble'), double: part('double'), slow: part('slow'), surge: live && r.surge > 0 ? 1 : 0, ride: live ? r.ride : 0, mult: r.mult }); w.aura(A);
      if (st === 'title' && Math.random() < dt * .35) crab.click = 1;

      // 腳邊的沙、噴射的泡沫、浪頭的飛沫
      if (st === 'run') {
        const X = p.x - B.x, Z = p.z - B.z, back = (d, sx = 0) => [X - dx * d - dz * sx, Z - dz * d + dx * sx];
        if (r.ground && (this.dust += dt * r.v) > 1.5) { this.dust = 0; const [qx, qz] = back(.4, (Math.random() - .5) * 1.4); w.burst(qx, .06, qz, { n: r.rolling ? 4 : 2, v: .9, up: 1.5, size: .12, life: .35, col: '#efe2bd', vx: dx * r.v * .45, vz: dz * r.v * .45 }); }
        if (r.dash > 0) { const [qx, qz] = back(.7); w.burst(qx, y + .85, qz, { n: 5, v: 2.4, up: .6, size: .3, life: .5, grav: 5, col: Math.random() < .3 ? '#ffe28a' : '#ffffff', vx: dx * r.v * .25, vz: dz * r.v * .25 }); }
        if (this.wash > .35 && Math.random() < dt * 70 * this.wash) { const [qx, qz] = back(2 + Math.random() * 2.5, (Math.random() - .5) * 9); w.burst(qx, .5, qz, { n: 2, v: 1.6, up: 4.5, size: .22, life: .7, vx: dx * r.v * .95, vz: dz * r.v * .95 }); }
      }

      // 海溝噴泉：一道把螃蟹頂上來的水柱
      if (this.spout && dt > 0) {
        const q = this.spout; q.t -= dt; q.x += q.vx * dt; q.z += q.vz * dt;
        w.burst(q.x, -1.2, q.z, { n: 9, v: .9, up: 19, size: .34, life: .62, spread: .55, a: .85, grav: 20, vx: q.vx, vz: q.vz }); w.burst(q.x, .3, q.z, { n: 5, v: 4.2, up: 6, size: .17, life: .6, spread: .5, vx: q.vx * .8, vz: q.vz * .8 });
        if (q.t <= 0) this.spout = null;
      }

      // 碎浪：越危險越貼近腳跟
      this.wash = damp(this.wash, drown ? 1 : st === 'run' ? clamp((r.danger - .1) / .48, 0, 1) : 0, r.danger > this.wash ? 5 : 1.6, dt);
      const surge = Math.sin(r.time * 2.1) * .55 + Math.sin(r.time * 3.7) * .25, gap = lerp(11, 1.9, ease(this.wash)) + surge * this.wash; w.wash.visible = this.wash > .02 && !(drown && (this.deadT > .7 || r.cause === 'gap'));   // 掉進海溝時不畫，不然碎浪會浮在洞口上
      w.wash.position.set(p.x - B.x - dx * gap, .02, p.z - B.z - dz * gap); w.wash.rotation.y = this.crabYaw;

      // 大浪：標題時立在後面，起跑後追上來，死亡時捲過去
      if (drown) {
        const d = 21 - this.deadT * 36; w.wave.visible = d > -45; w.waveShade.visible = d > 0; w.wave.position.set(p.x - B.x - dx * d, 0, p.z - B.z - dz * d); w.wave.rotation.y = this.crabYaw;
      } else if (this.waveAt != null) {
        const s = r.track.first; if (st === 'run') this.waveAt += dt * 9; w.wave.visible = r.seg === s && r.s < 45; w.waveShade.visible = true; w.wave.position.set(s.wx(0, this.waveAt) - B.x, 0, s.wz(0, this.waveAt) - B.z); w.wave.rotation.y = s.yaw;
      }
      this.camera(dt, real, y);
    }

    camera(dt, real, y) {
      const { run: r, cam, pose: p, tall: k, world: w } = this, st = this.state, B = w.base, sg = r.seg, e = ease(this.orbit);
      this.yaw = dampAngle(this.yaw, p.yaw, 9.5, dt);
      const keep = r.dead ? 0 : .36; this.off.x = damp(this.off.x, sg.rx * r.x * keep, 7, dt); this.off.z = damp(this.off.z, sg.rz * r.x * keep, 7, dt);
      this.camY = damp(this.camY, Math.max(0, y) * .34, 8, dt); this.lift = damp(this.lift || 0, (r.ride > 0 || r.rail) && st === 'run' ? (r.rail ? .7 : 1) * (1 - k * .55) : 0, 3, dt); const up = this.lift;   // up：騎鯨魚時退後抬高，螃蟹才不會貼著畫面上緣
      const fast = st === 'run' ? this.pace : 0, dash = r.dash > 0 && st === 'run' ? 1 : 0;
      const dist = lerp(lerp(6.6, 8.4, k) + fast * .5, lerp(6.4, 7.6, k), e) + up * 1.5 + (r.won ? 1.2 * k * e : 0), high = lerp(lerp(4.2, 5.2, k) + fast * .9, lerp(.95, 1.1, k), e) + this.camY + up * 1.1;   // 越快抬得越高，看得越遠
      const goal = lerp(lerp(62, 74, k) + (calm ? 0 : fast * 8 + dash * 9), lerp(60, 70, k), e); this.fov = damp(this.fov, goal, e > .01 ? 20 : 5, real);
      const ang = this.yaw + e * (Math.PI - G.POSE.cam), cx = -Math.sin(ang), cz = -Math.cos(ang), ax = p.x - this.off.x, az = p.z - this.off.z;
      let x = ax - cx * dist, z = az - cz * dist; [x, z] = this.confine(x, z);
      const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw), ah = lerp(7, 0, e);
      cam.position.set(x - B.x, high, z - B.z);
      if (this.shake > .002) { const q = this.shake * this.shake * .34, t = performance.now() / 1000; cam.position.x += Math.sin(t * 61) * q; cam.position.y += Math.sin(t * 73 + 1) * q; cam.position.z += Math.cos(t * 67) * q; this.shake *= Math.exp(-real * 5); }
      cam.lookAt(ax + fx * ah - B.x, lerp(1.2 + this.camY * .6 + up * 2.3, lerp(3.3, 3.5, k), e), az + fz * ah - B.z);
      const turn = clamp(((p.yaw - this.yaw) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI, -1, 1); this.tiltZ = damp(this.tiltZ, calm ? 0 : turn * .09, 7, real); cam.rotateZ(this.tiltZ);
      cam.fov = this.fov + (calm ? 0 : this.punch * this.punch * 11);      // 大事件時鏡頭往外一撐
      // 標題與結算：把螃蟹挪到面板沒蓋住的那一側（橫式往右、直式往上）
      this.aside = damp(this.aside, st === 'over' || st === 'win' || PANEL[st] && (r.dead || r.won) ? 1 : 0, 3.5, real); const o = this.aside;
      if (e > .001 || o > .001) cam.setViewOffset(this.w, this.h, -this.w * .19 * (1 - k) * Math.max(e, o), this.h * k * Math.max(.175 * e, (r.won ? .34 : .21) * o), this.w, this.h); else if (cam.view) cam.clearViewOffset();
      cam.updateProjectionMatrix(); cam.updateMatrixWorld();
      w.sea.motes.uniforms.uPx.value = this.px / (2 * Math.tan(this.fov * Math.PI / 360));
    }
    // 轉彎時別讓鏡頭穿進水牆
    confine(x, z) {
      const lim = C.W - .8, a = this.run.seg, b = this.world.prev, loc = s => [(x - s.ox) * s.rx + (z - s.oz) * s.rz, (x - s.ox) * s.dx + (z - s.oz) * s.dz], opt = [];
      for (const [s, lo, hi] of [[a, a.id === 0 ? -99 : -lim, a.len + lim], b ? [b, -99, b.len + lim] : null].filter(Boolean)) { const [lx, ls] = loc(s), qx = clamp(lx, -lim, lim), qs = clamp(ls, lo, hi); opt.push([Math.hypot(lx - qx, ls - qs), s.wx(qx, qs), s.wz(qx, qs)]); }
      opt.sort((m, n) => m[0] - n[0]); return [opt[0][1], opt[0][2]];
    }

    /* 後製的情緒：危險、速度、淹沒 */
    mood(dt, real) {
      this.fade = Math.max(0, this.fade - real * 2.6);
      const r = this.run, t = this.deadT, drown = r.dead;
      if (!this.post) {
        const f = this.world.scene.fog, k = drown ? clamp((t - .35) / .4, 0, 1) : 0; this.r.domElement.style.opacity = 1 - ease(this.fade);
        if (k) { f.color.lerp(DEEP, k * .85); f.density = lerp(f.density, .055, k); G.U.uFogC.value.copy(f.color); G.U.uFogD.value = f.density; }
        return;
      }
      const u = this.post.u;
      u.bloom.value = .34 + this.world.cur.glow * .08; u.dark.value = ease(this.fade);
      u.danger.value = drown ? 0 : damp(u.danger.value, this.state === 'run' ? clamp((r.danger - .35) / .65, 0, 1) : 0, 5, dt);
      u.speed.value = calm || this.state !== 'run' ? damp(u.speed.value, 0, 6, real) : damp(u.speed.value, clamp((this.pace - .3) / .7, 0, 1) * .45 + (r.dash > 0 ? 1 : r.surge > 0 ? .9 : r.fever > 0 ? .45 : 0), 5, dt);
      const go = this.state === 'run', set = (k, v, q = 6) => { if (u[k]) u[k].value = damp(u[k].value, v, q, real); };
      set('gold', go && r.fever > 0 ? 1 : 0); set('cool', go && r.pow.slow > 0 ? 1 : 0); set('dim', this.stage && this.stage.mods.includes('dark') && (go || this.state === 'pause') ? 1 : 0, 2); if (u.flash) u.flash.value = calm ? 0 : this.flash * this.flash * .7;
      u.foam.value = drown ? clamp((t - .3) / .22, 0, 1) * (1 - clamp((t - .72) / .55, 0, 1)) : 0;
      u.water.value = drown ? clamp((t - .6) / .2, 0, 1) * lerp(1, .62, ease(clamp((t - 1.5) / 1.2, 0, 1))) : 0;   // 結算時水色淡一點，看得到螃蟹
      if (drown && t > .7 && Math.random() < real * 26) { const c = this.crab.root.position, a = Math.random() * 6.28, d = 1 + Math.random() * 4; this.world.burst(c.x + Math.cos(a) * d, Math.random() * 2, c.z + Math.sin(a) * d, { n: 1, v: .3, up: 1.4, size: .13, life: 2.2, grav: -2.2, a: .6, col: '#d6fff6' }); }
    }

    draw() { if (this.post) this.post.render(this.world.scene, this.cam); else this.r.render(this.world.scene, this.cam); }

    /* 跑不動就降解析度；降了沒用（例如省電模式鎖 30 格）就還原 */
    adapt(raw) {
      if (this.state !== 'run' || raw > .2 || this.fixed) return;
      const A = this.ad = this.ad || { sum: 0, n: 0, before: 0 }; A.sum += raw; A.n++; if (A.sum < 1.6) return;
      const ms = A.sum / A.n * 1000; A.sum = A.n = 0;
      if (A.before && ms > A.before * .93) { this.res = A.res; this.fixed = true; this.resize(); return; }
      if (ms > 21 && this.res > .55) { A.before = ms; A.res = this.res; this.res *= .8; this.resize(); } else { A.before = 0; if (ms > 28 && this.res <= .55 && !save.lite) { save.lite = true; store(); } }   // 降到底還是慢：下次開啟改用輕量畫面
    }

    /* ───────── 操作：鍵盤與滑動 ───────── */
    listen() {
      const KEYS = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'jump', KeyW: 'jump', Space: 'jump', ArrowDown: 'roll', KeyS: 'roll' };
      const act = a => { if (this.state === 'run' && this.orbit < .6) this.run.input(a); };
      addEventListener('keydown', e => {
        if (e.metaKey || e.ctrlKey || e.altKey) return;
        const el = document.activeElement; if (el && el !== document.body && (/^CLAUDE-/.test(el.tagName) || !app.contains(el))) return;   // 正在分享視窗裡打字，不搶按鍵
        const k = e.code, st = this.state, onBtn = document.activeElement && document.activeElement.tagName === 'BUTTON', ok = k === 'Enter' || k === 'Space';
        if (k === 'KeyM' && !e.repeat) return this.mute(!save.muted);
        if (st === 'run') { if (KEYS[k]) { e.preventDefault(); if (!e.repeat) act(KEYS[k]); } else if ((k === 'KeyP' || k === 'Escape') && !e.repeat) this.pause(); return; }
        if (e.repeat) return;
        if (st === 'pause' && (k === 'KeyP' || k === 'Escape' || ok && !onBtn)) { e.preventDefault(); this.resume(); }
        else if (st === 'title' && (ok && !onBtn || k === 'ArrowUp')) { e.preventDefault(); this.start(); }
        else if (st === 'over' && ok && !onBtn) { e.preventDefault(); this.again(); }
        else if (PANEL[st] && k === 'Escape') this.closeShop();
      });
      // 滑動：手指一超過門檻就反應，不等放開；同一次觸碰只有換方向才算新動作
      const app = document.getElementById('app'), hands = new Map();      // 每根手指各記各的，兩手輪流滑也行
      app.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; hands.set(e.pointerId, { x: e.clientX, y: e.clientY, last: null }); });
      app.addEventListener('pointermove', e => {
        const p = hands.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y, th = clamp(Math.min(this.w, this.h) * .055, 18, 34);
        if (Math.hypot(dx, dy) < th) return;
        const a = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'jump' : 'roll'; p.x = e.clientX; p.y = e.clientY;
        if (a !== p.last) { p.last = a; act(a); }
      });
      const end = e => hands.delete(e.pointerId); app.addEventListener('pointerup', end); app.addEventListener('pointercancel', end);
      app.addEventListener('contextmenu', e => e.preventDefault());
      addEventListener('resize', () => this.resize()); new ResizeObserver(() => this.resize()).observe(this.r.domElement);
      document.addEventListener('visibilitychange', () => { if (document.hidden) { this.pause(); this.audio.pause(true); } else if (this.state !== 'pause') this.audio.pause(false); }); addEventListener('blur', () => this.pause());
      const leave = () => { if (this.state === 'run' || this.state === 'pause') this.settle(); };      // 頁面要關了：這局撿到的先存起來
      this.r.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); this.pause(); }); this.r.domElement.addEventListener('webglcontextrestored', () => { leave(); location.reload(); });
      addEventListener('pagehide', e => { if (!e.persisted) leave(); });
    }
  }

  const game = G.game = new Game();
  // 頁面更新重載時把進度帶過去（一般瀏覽器沒有這個功能，會直接略過）
  const hot = window.claude && window.claude.hot;
  if (hot && hot.snapshot) { hot.snapshot(() => ({ save })); if (hot.ready) hot.ready(d => { if (d && d.save) { merge(d.save); store(); game.show(); } }); }
  game.boot();
})();
