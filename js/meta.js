'use strict';
/* 關卡表、任務、升級、寶箱：只有資料和計算，不碰畫面。 */
(() => {
  /* ───────── 八章海底加兩章沙灘，每章五關，第五關是章魚王 ─────────
     goals：三顆星的條件，第一顆永遠是跑到終點（頭目關是打倒牠）
     mods：rush 水流急、gold 珍珠多、dark 視線差、spring 彈床多、boss 頭目 */
  const CH = [
    { zone: 0, stages: [['出門跑跑', []], ['水母彈床', ['spring']], ['撿到好東西', ['gold']], ['河豚別生氣', []], ['章魚王來了', ['boss']]] },
    { zone: 1, stages: [['市集開張', []], ['搶水流', ['rush']], ['箱子堆堆樂', []], ['月圓退潮', ['dark']], ['章魚王翻攤', ['boss']]] },
    { zone: 4, stages: [['第一口冷氣', []], ['冰上彈跳', ['spring']], ['滑步通過', ['rush']], ['碎冰寶庫', ['gold']], ['章魚王打噴嚏', ['boss']]] },
    { zone: 2, stages: [['關燈以後', ['dark']], ['跟著光走', []], ['夜市水流', ['rush']], ['星星彈床', ['spring']], ['章魚王失眠', ['boss']]] },
    { zone: 5, stages: [['小火慢燉', []], ['煙囪巷', []], ['沸騰水流', ['rush']], ['火山淘金', ['gold']], ['章魚王上火', ['boss']]] },
    { zone: 3, stages: [['骨頭散步道', []], ['肋骨隧道', ['dark']], ['借路一下', ['spring']], ['大骨水流', ['rush']], ['章魚王啃骨頭', ['boss']]] },
    { zone: 6, stages: [['龍宮大門', []], ['金庫沒鎖', ['gold']], ['石獅值班', []], ['宴會彈床', ['spring', 'gold']], ['章魚王逼宮', ['boss']]] },
    { zone: 7, stages: [['星河入口', []], ['霓虹急流', ['rush']], ['看不見的路', ['dark', 'gold']], ['飛越星河', ['spring', 'rush']], ['章魚王決戰', ['boss']]] },
    // 跑出海面，上岸了
    { zone: 8, stages: [['上岸第一步', []], ['陽傘陣', []], ['沙灘彈床', ['spring']], ['退潮撿寶', ['gold']], ['章魚王曬太陽', ['boss']]] },
    { zone: 9, stages: [['夕陽散步', []], ['碼頭衝衝衝', ['rush']], ['攤子還沒收', ['gold']], ['煙火前夕', ['spring', 'rush']], ['章魚王最後一搏', ['boss']]] },
  ];
  // 第一次出現的新東西，開場卡片上會介紹
  const NEW = { '1-2': '踩下去！', '1-3': '集滿「借殼逃生」', '1-4': '踩扁牠', '1-5': '撿砲彈打牠', '2-1': '踩上鯨魚', '2-2': '跟著水流衝', '2-3': '跳上滑軌', '3-2': '追上小偷', '3-5': '踩炸彈打牠', '9-1': '上岸了！' };
  // 第二顆星要撿幾顆珍珠：照每一關路上實際的數量抓六成左右（改了路線生成就要重算）
  const PEARLS = [30, 55, 100, 55, 60, 70, 70, 85, 65, 70, 65, 100, 65, 135, 80, 50, 60, 85, 100, 90, 65, 80, 70, 135, 100, 70, 65, 105, 45, 110, 70, 140, 155, 175, 120, 110, 75, 150, 130, 130, 145, 115, 170, 200, 140, 120, 125, 185, 130, 150];
  G.CHAPTERS = CH.map((c, i) => ({ n: i + 1, zone: c.zone, name: G.ZONES[c.zone].name }));
  const goalText = { finish: () => '跑到終點', boss: () => '打倒章魚王', pearls: n => `撿 ${n} 顆珍珠`, near: n => `驚險閃過 ${n} 次`, mult: n => `連擊達到 ×${n}`, fever: n => `發動狂潮 ${n} 次`, whole: () => '殼一次都沒破', stomp: n => `踩扁 ${n} 隻河豚`, chests: n => `找到 ${n} 個寶箱` };
  G.goalText = g => goalText[g.k](g.n);

  G.STAGES = CH.flatMap((c, i) => c.stages.map(([name, mods], j) => {
    const id = `${i + 1}-${j + 1}`, boss = mods.includes('boss'), gold = mods.includes('gold'), v0 = Math.min(27, 13.5 + i * 1.55 + j * .45) * (mods.includes('rush') ? 1.1 : 1), h = Math.min(.8, i * .1 + j * .035);
    const len = 420 + i * 75 + j * 55, third = [['near', 2 + (i >> 1)], ['mult', Math.min(7, 3 + (i >> 1))], ['fever', i < 4 ? 1 : 2], i || j > 2 ? ['stomp', 1 + (i >> 1)] : ['mult', 3], ['whole', 0]][(j + (j < 4 ? i : 0)) % (j < 4 ? 4 : 5)];
    return {
      id, idx: i * 5 + j, ch: i, n: j + 1, name, zone: c.zone, mods, boss, len: boss ? 1e9 : len, v0, v1: Math.min(33, v0 + 4 + i * .3), h0: h, h1: Math.min(1, h + .22 + i * .02), seed: 7001 + i * 131 + j * 17,
      hp: boss ? 4 + (i >> 1) + (i > 1) + (i > 5) : 0, news: NEW[id] || '', prize: 30 + i * 15 + j * 5 + (boss ? 40 : 0),
      focus: [...new Set([...mods.filter(m => m === 'spring'), ...(mods.includes('rush') ? ['surge'] : []), ...(third[0] === 'stomp' || id === '1-4' ? ['puffer'] : []), ...(id === '3-3' ? ['slider'] : []), ...(id === '2-1' ? ['whale'] : []), ...(id === '2-3' ? ['rail'] : [])])],
      // 教學順序：前幾關一次只加一樣新東西
      has: { rail: !boss && (i > 1 || i === 1 && j >= 2), thief: !boss && (i > 2 || i === 2 && j >= 1), bomb: boss && i > 1, whale: i > 0, spring: i > 0 || j >= 1, power: i > 0 || j >= 2, letter: !boss && (i > 0 || j >= 2), puffer: i > 0 || j >= 3, surge: i > 1 || i === 1 && j >= 1, chest: i > 1 || i === 1 && j >= 2, slider: i > 2 || i === 2 && j >= 2 },
      goals: [{ k: boss ? 'boss' : 'finish', n: 0 }, { k: 'pearls', n: PEARLS[i * 5 + j] }, { k: third[0], n: third[1] }],
    };
  }));
  G.stage = id => G.STAGES.find(s => s.id === id);
  // 這一局達成了哪幾顆星：[true, false, true]
  G.judge = (stage, run) => stage.goals.map(g => ({ finish: () => run.won, boss: () => run.won, pearls: () => run.pearls >= g.n, near: () => run.near >= g.n, mult: () => run.topMult >= g.n, fever: () => run.fevers >= g.n, whole: () => run.won && run.breaks === 0, stomp: () => run.stomps >= g.n, chests: () => run.chests >= g.n })[g.k]());

  /* ───────── 任務：同時三個，完成就換新的，數字慢慢變大 ─────────
     one: true 表示要在同一局裡做到 */
  const MIS = [
    { k: 'pearls', t: n => `撿 ${n} 顆珍珠`, n: [120, 250, 500, 900] }, { k: 'near', t: n => `驚險閃過 ${n} 次`, n: [8, 18, 35, 60] }, { k: 'stomps', t: n => `踩扁 ${n} 隻河豚`, n: [4, 10, 20, 40] },
    { k: 'smashes', t: n => `撞碎 ${n} 個障礙`, n: [15, 40, 80, 150] }, { k: 'fevers', t: n => `發動狂潮 ${n} 次`, n: [2, 5, 10, 18] }, { k: 'springs', t: n => `踩彈床 ${n} 次`, n: [4, 10, 20, 40] },
    { k: 'dist', t: n => `總共跑 ${n} 公尺`, n: [1500, 4000, 8000, 15000] }, { k: 'powers', t: n => `撿 ${n} 個道具`, n: [4, 10, 20, 35] }, { k: 'wins', t: n => `過 ${n} 關`, n: [2, 4, 7, 10] },
    { k: 'topMult', one: true, t: n => `一局內連擊到 ×${n}`, n: [4, 5, 6, 8] }, { k: 'perfects', t: n => `完美動作 ${n} 次`, n: [5, 15, 30, 60] }, { k: 'words', t: n => `集滿「借殼逃生」${n} 次`, n: [1, 2, 4, 6] },
    { k: 'rails', from: 7, t: n => `滑完 ${n} 條滑軌`, n: [2, 5, 10, 20] }, { k: 'caught', from: 11, t: n => `抓到 ${n} 個小偷`, n: [1, 3, 6, 12] },
  ];
  G.MISSIONS = MIS.length;
  G.mission = m => { const d = MIS[m.i], n = d.n[Math.min(m.lv, d.n.length - 1)]; return { text: d.t(n), n, have: Math.min(n, Math.floor(m.have)), prize: 40 + m.lv * 35 + m.i % 3 * 10, key: d.k, one: !!d.one }; };
  // 補滿三個任務。done 記錄每種做過幾次，做越多次目標越大
  // from：玩到第幾關才會遇到，還沒到就先不出這種任務
  G.dealMissions = (list, done, open = 99) => {
    while (list.length < 3) {
      const free = MIS.map((_, i) => i).filter(i => !list.some(m => m.i === i) && (MIS[i].from || 0) <= open), low = Math.min(...free.map(i => done[i] || 0)), pool = free.filter(i => (done[i] || 0) === low), i = pool[Math.random() * pool.length | 0];
      list.push({ i, lv: done[i] || 0, have: 0 });
    }
    return list;
  };
  // 把一局的成績算進任務，回傳 [{ text, n, was, have, prize, done }]
  G.scoreMissions = (list, tally) => list.map(m => {
    const q = G.mission(m), was = q.have, v = tally[q.key] || 0; m.have = q.one ? Math.max(m.have, v) : m.have + v;
    return { ...q, was, have: Math.min(q.n, Math.floor(m.have)), done: m.have >= q.n };
  });

  /* ───────── 升級：道具和狂潮的持續時間，各五級 ───────── */
  G.UPGRADES = { ...Object.fromEntries(Object.entries(G.POWERS).map(([k, p]) => [k, { name: p.name, desc: p.tag, unit: '秒', at: lv => p.t + p.up * lv }])), fever: { name: '狂潮', desc: '一路撞碎，分數兩倍', unit: '秒', at: lv => G.CFG.FEVER_T + .7 * lv } };
  G.UP_MAX = 5;
  G.upPrice = lv => [80, 180, 350, 600, 1000][lv];

  /* ───────── 寶箱：大多是珍珠，偶爾有大獎 ───────── */
  G.openChest = (r = Math.random) => { const q = r(); return q < .06 ? { kind: 'jackpot', pearls: 200 } : q < .3 ? { kind: 'big', pearls: 60 + (r() * 5 | 0) * 5 } : { kind: 'small', pearls: 20 + (r() * 5 | 0) * 4 }; };

  /* ───────── 每日挑戰：同一天每次都是同一條路，第一次過關有大獎 ───────── */
  G.dailyStage = day => {
    let h = 7; for (const c of day) h = Math.imul(h, 31) + c.charCodeAt(0) | 0; const R = G.rng(h), pick = a => a[R() * a.length | 0], zone = R() * G.ZONES.length | 0, mods = [...new Set([pick(['rush', 'gold', 'spring']), pick(['gold', 'dark', 'spring'])])], v0 = 18 + R() * 4;
    return { id: 'daily', daily: true, day, idx: -1, ch: 0, n: 0, name: '每日挑戰', zone, mods, boss: false, len: 1000, v0, v1: v0 + 6, h0: .3, h1: .7, seed: h >>> 1, hp: 0, news: '', prize: 150,
      focus: [pick(['spring', 'puffer', 'surge', 'slider', 'whale'])], has: { rail: 1, thief: 1, whale: 1, spring: 1, power: 1, letter: 1, puffer: 1, surge: 1, chest: 1, slider: 1 },
      goals: [{ k: 'finish', n: 0 }, { k: 'mult', n: 5 }, { k: pick(['fever', 'near', 'stomp']), n: 2 }] };
  };

  /* ───────── 成就：看累積的總數，達成一次送一次 ───────── */
  G.ACHIEVE = [
    ['first', '踏出第一步', '過第一關', 'stages', 1, 30], ['ch1', '珊瑚街通', '打贏第一次章魚王', 'bosses', 1, 60], ['half', '海底老手', '過 25 關', 'stages', 25, 200], ['shore', '終於上岸', '過 40 關，跑出海面', 'stages', 40, 400], ['all', '大浪追不到', '過完 50 關', 'stages', 50, 800],
    ['star30', '摘星星', '拿到 30 顆星', 'stars', 30, 120], ['star90', '滿天星', '拿到 90 顆星', 'stars', 90, 300], ['star150', '一顆都不放過', '拿到全部 150 顆星', 'stars', 150, 1500],
    ['pearl1', '小富翁', '總共撿 1,000 顆珍珠', 'pearls', 1000, 80], ['pearl2', '珍珠大王', '總共撿 10,000 顆珍珠', 'pearls', 10000, 400], ['dist1', '跑一場馬拉松', '總共跑 42,195 公尺', 'dist', 42195, 400], ['smash1', '拆除大隊', '總共撞碎 300 個障礙', 'smashes', 300, 150],
    ['stomp1', '河豚按摩師', '總共踩扁 50 隻河豚', 'stomps', 50, 120], ['ride1', '鯨魚乘客', '騎鯨魚 10 次', 'rides', 10, 120], ['fever1', '停不下來', '發動狂潮 50 次', 'fevers', 50, 200], ['near1', '差一點點', '驚險閃過 200 次', 'near', 200, 200],
    ['word1', '識字的螃蟹', '集滿「借殼逃生」5 次', 'words', 5, 150], ['combo8', '滿檔', '連擊達到 ×8', 'topMult', 8, 100], ['daily7', '天天報到', '完成 7 次每日挑戰', 'dailies', 7, 300], ['boss10', '章魚王的剋星', '打贏全部 10 次章魚王', 'bosses', 10, 600],
    ['rail1', '滑軌高手', '滑完 20 條滑軌', 'rails', 20, 200], ['thief1', '抓小偷', '抓到 10 個小偷', 'caught', 10, 250], ['parry1', '還給你', '把 15 顆炸彈踩回去', 'parries', 15, 250],
  ].map(([id, name, text, key, n, prize]) => ({ id, name, text, key, n, prize }));
  G.starCount = stars => Object.values(stars).reduce((a, s) => a + s.filter(Boolean).length, 0);
  G.hatOpen = (h, save) => G.HATS[h].stars ? G.starCount(save.stars) >= G.HATS[h].stars : save.hats.includes(h);

  /* 每天第一次打開：連續幾天越送越多，第七天之後維持最大獎 */
  G.dailyGift = streak => [30, 40, 50, 65, 80, 100, 150][Math.min(6, Math.max(0, streak - 1))];
})();
