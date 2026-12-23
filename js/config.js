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
  ZONE_LEN: 720,      // 每個海域大約多長
};

/* 殼＝血量＋能力 */
G.SHELLS = {
  teapot: { name: '茶壺',   tag: '二段跳',   desc: '在空中可以再跳一次，壺嘴會噴蒸氣。', price: 0 },
  conch:  { name: '海螺',   tag: '吸珍珠',   desc: '附近的珍珠會自己飛過來。',           price: 200 },
  float:  { name: '玻璃浮球', tag: '跳得遠', desc: '跳得更高，落得更慢。',               price: 400 },
  bell:   { name: '銅鈴',   tag: '撞得開',   desc: '撞碎三次障礙物才會破。',             price: 700, hp: 3 },
  can:    { name: '汽水罐', tag: '噴射',     desc: '一背上就噴射衝刺，誰也擋不住。',     price: 1000 },
};

/* 四個海域：天空、光線、海水顏色，跑到下一區會慢慢變過去 */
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
];
