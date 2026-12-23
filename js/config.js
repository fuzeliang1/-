'use strict';
globalThis.G = globalThis.G || {};

/* ───────────── 可調整的數字都集中在這個檔案 ───────────── */
G.CFG = {
  // 場地（公尺）
  LANE: 2.4,          // 車道寬
  ROAD: 4.0,          // 路面半寬
  W: 6.2,             // 路中央到水牆的距離
  WALL_H: 15,         // 水牆高度

  // 速度（公尺／秒）：從 V0 慢慢逼近 VMAX，V_DIST 越大加速越慢
  V0: 14, VMAX: 34, V_DIST: 2600,

  // 難度：每排障礙的間隔（秒）從 ROW0 慢慢縮到 ROW1，HARD_D 越小越快變難；前 EASY 公尺不加難度
  ROW0: 1.1, ROW1: 0.4, HARD_D: 420, EASY: 200,
  RESCUE: 5,          // 殼碎之後，新殼最快在幾秒外出現（最慢再加 3 秒）

  // 動作
  JUMP_H: 1.95,       // 跳躍高度
  JUMP_T: 0.68,       // 滯空時間
  JUMP2_V: 10.5,      // 茶壺二段跳的初速
  ROLL_T: 0.62,       // 縮殼滾動時間
  LANE_T: 0.15,       // 換一條車道要多久
  TURN_T: 0.85,       // 離轉角幾秒內，按左右算「轉彎」而不是「換道」
  TURN_MIN: 16,       // 上面那段至少要有幾公尺（要蓋過地上的箭頭）
  DASH_T: 4.2,        // 汽水罐噴射時間
  INV_T: 1.6,         // 殼碎之後的無敵時間

  START_S: 10,        // 起跑點
  ZONE_LEN: 600,      // 無盡模式裡，每個海域大約多長
  ENDLESS: [0, 1, 4, 2, 5, 3, 6, 7, 8, 9],   // 無盡模式的海域順序（ZONES 的編號）

  // 彈床、水流
  SPRING_K: 1.75,     // 彈床初速是普通跳的幾倍
  SURGE_T: 1.25,      // 加速水流持續幾秒

  // 騎鯨魚：在 RIDE_Y 公尺高的地方飛 RIDE_T 秒
  RIDE_T: 6, RIDE_Y: 5,

  // 滑軌：在 RAIL_Y 公尺高的軌道上滑，左右換軌，按跳耍花招（轉一圈 TRICK_T 秒）
  RAIL_Y: 3.5, TRICK_T: .42,
  // 珍珠小偷：THIEF_T 秒內追上牠。跟牠同一條車道，每秒追近 THIEF_IN 公尺；不同車道就被拉開
  THIEF_T: 12, THIEF_IN: 3.9, THIEF_OUT: 2.2,
  // 章魚王噴的墨幾秒會退掉
  INK_T: 3.2,

  // 連擊：累積到這些點數就升一級倍率（×1～×8）；幾秒沒有新動作就掉一級
  COMBO: [0, 12, 30, 55, 90, 135, 190, 260], COMBO_T: 3,
  // 狂潮：集滿就發動，持續 FEVER_T 秒，一路撞碎、珍珠自動飛來、分數兩倍
  FEVER_T: 6.5,
  FEVER_GAIN: { pearl: .011, big: .07, near: .07, perfect: .05, stomp: .1, smash: .02, chest: .1, trick: .018 },
};

/* 殼＝血量＋能力 */
G.SHELLS = {
  teapot: { name: '茶壺',   tag: '二段跳',   desc: '在空中可以再跳一次，壺嘴會噴蒸氣。', price: 0 },
  conch:  { name: '海螺',   tag: '吸珍珠',   desc: '附近的珍珠會自己飛過來。',           price: 200 },
  float:  { name: '玻璃浮球', tag: '跳得遠', desc: '跳得更高，落得更慢。',               price: 400 },
  bell:   { name: '銅鈴',   tag: '撞得開',   desc: '撞碎三次障礙物才會破。',             price: 700, hp: 3 },
  can:    { name: '汽水罐', tag: '噴射',     desc: '一背上就噴射衝刺，誰也擋不住。',     price: 1000 },
  drum:   { name: '太鼓',   tag: '落地震波', desc: '每次落地都咚一聲，震碎前方的障礙。', price: 1500 },
  lamp:   { name: '紙燈籠', tag: '狂潮加快', desc: '狂潮集得更快，狂潮時間也更長。',     price: 2200 },
  ingot:  { name: '金元寶', tag: '珍珠兩倍', desc: '撿到的每顆珍珠都算兩顆。',           price: 3500 },
};
G.DROP_SHELLS = ['teapot', 'conch', 'conch', 'float', 'float', 'bell', 'can', 'drum', 'lamp'];   // 路上會撿到的殼

/* 路上撿到就生效的道具。t 是基本秒數，up 是每升一級多幾秒 */
G.POWERS = {
  magnet: { name: '吸珠貝',   tag: '珍珠全飛過來', t: 9,  up: 1.5, color: '#ff5f8f' },
  double: { name: '雙倍海星', tag: '分數兩倍',     t: 10, up: 1.5, color: '#ffc21a' },
  bubble: { name: '泡泡盾',   tag: '擋一次撞擊',   t: 20, up: 4,   color: '#6fe3ff' },
  slow:   { name: '慢慢沙漏', tag: '時間變慢',     t: 6,  up: 1,   color: '#b48bff' },
};
/* 夥伴：跟在旁邊的小傢伙，一次帶一隻 */
G.PETS = {
  seahorse: { name: '小海馬', tag: '順手撿',   desc: '旁邊車道的珍珠也會幫你撿。',       price: 400 },
  turtle:   { name: '小海龜', tag: '開局護盾', desc: '每一局一開始就送一個泡泡盾。',     price: 800 },
  jelly:    { name: '小水母', tag: '連擊更久', desc: '連擊比較不會斷。',                 price: 1200 },
  ray:      { name: '小魟魚', tag: '狂潮加快', desc: '狂潮多集三成。',                   price: 1800 },
  puffy:    { name: '小河豚', tag: '幫忙開路', desc: '每隔十秒，幫你撞碎眼前的障礙。',   price: 2600 },
};
/* 帽子：只是好看。stars 是總星數到了就送，price 是用珍珠買 */
G.HATS = {
  straw:  { name: '草帽',     stars: 5 },  flower: { name: '花環',   price: 300 }, party: { name: '派對帽', stars: 20 },
  chef:   { name: '廚師帽',   price: 600 }, goggle: { name: '潛水鏡', stars: 45 },  santa: { name: '聖誕帽', price: 900 },
  pirate: { name: '海盜帽',   stars: 80 },  crown:  { name: '章魚王的皇冠', stars: 120 },
};
G.WORD = ['借', '殼', '逃', '生'];   // 集滿四個字有大獎

/* 八個海域，加上岸之後的兩區（land: true，兩旁沒有水牆，是開闊的沙灘）：天空、光線、海水顏色，跑到下一區會慢慢變過去 */
G.ZONES = [
  { id: 'reef',  name: '珊瑚街',
    skyA: '#2f9fdc', skyB: '#d6f5ee', sun: '#fff0cf', sunI: 3.1, hemi: 1.0,
    fog: '#9adfd9', fogD: 0.0072, deep: '#03485f', mid: '#0b98a6', top: '#74e8d4', glow: 0.12, cau: 1.0, stars: 0 },
  { id: 'wreck', name: '沉船市集',
    skyA: '#5b86b8', skyB: '#ffcf9c', sun: '#ffb56b', sunI: 3.2, hemi: 0.85,
    fog: '#e9b594', fogD: 0.0078, deep: '#0a3444', mid: '#1f7f80', top: '#f3c79c', glow: 0.5, cau: 0.8, stars: 0 },
  { id: 'night', name: '夜光溝',
    skyA: '#0b1540', skyB: '#35589c', sun: '#a9c8ff', sunI: 1.7, hemi: 0.62,
    fog: '#1f4381', fogD: 0.0085, deep: '#031033', mid: '#0a3a78', top: '#3fb2e0', glow: 1.7, cau: 0.75, stars: 1 },
  { id: 'bone',  name: '鯨落道',
    skyA: '#8db2c6', skyB: '#f7efe2', sun: '#fff8ec', sunI: 2.7, hemi: 1.15,
    fog: '#d6e4e0', fogD: 0.0098, deep: '#1c4a5e', mid: '#4d929b', top: '#c9efe4', glow: 0.2, cau: 0.6, stars: 0 },
  { id: 'ice',   name: '冰晶峽',
    skyA: '#4fa3e0', skyB: '#eafaff', sun: '#fff6ea', sunI: 2.6, hemi: 1.05,
    fog: '#c4e8f5', fogD: 0.0080, deep: '#0c4a7a', mid: '#3aa5d0', top: '#d8fbff', glow: 0.35, cau: 0.9, stars: 0, sand: '#b4d2ff', sandK: 1.75, road: '#cfe0f2' },
  { id: 'vent',  name: '火山灶',
    skyA: '#2a1026', skyB: '#ff9a5c', sun: '#ffb488', sunI: 2.3, hemi: 0.75,
    fog: '#8a3b34', fogD: 0.0085, deep: '#1c1230', mid: '#5c2a4a', top: '#ff9a5a', glow: 1.3, cau: 0.6, stars: 0, sand: '#5c5060', road: '#a3a4b8' },
  { id: 'palace', name: '龍宮城',
    skyA: '#0f7f8e', skyB: '#ffe9a8', sun: '#ffe9b8', sunI: 2.8, hemi: 1.0,
    fog: '#8fd6bd', fogD: 0.0076, deep: '#04405a', mid: '#0a8f88', top: '#ffe79a', glow: 0.7, cau: 1.0, stars: 0, sand: '#efe0cc', road: '#dfe2d2' },
  { id: 'bloom', name: '水母星河',
    skyA: '#1a0b46', skyB: '#a04fd0', sun: '#ffc4f2', sunI: 1.8, hemi: 0.75,
    fog: '#5a2f96', fogD: 0.0085, deep: '#160a45', mid: '#5a2aa0', top: '#ff8fe0', glow: 1.35, cau: 0.8, stars: 1, sand: '#8a78e8', road: '#a9a4e6' },
  { id: 'beach', name: '金沙灘', land: true,
    skyA: '#0b6fdc', skyB: '#a4def8', sun: '#fff0c4', sunI: 3.3, hemi: 1.2,
    fog: '#b2e2f2', fogD: 0.0050, deep: '#0369a6', mid: '#0fb2c8', top: '#8ff5e0', glow: 0.12, cau: 0.0, stars: 0 },
  { id: 'dusk',  name: '夕陽碼頭', land: true,
    skyA: '#46379a', skyB: '#ff9c62', sun: '#ff9a55', sunI: 2.9, hemi: 0.85,
    fog: '#ee9276', fogD: 0.0056, deep: '#46407e', mid: '#8f6296', top: '#ffc08c', glow: 1.0, cau: 0.0, stars: 0.35 },
];
