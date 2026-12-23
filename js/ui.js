'use strict';
/* 介面：所有 DOM 都在這裡處理，main.js 只呼叫方法、接回呼。 */
(() => {
  const $ = id => document.getElementById(id);
  const num = n => Math.max(0, Math.floor(n || 0)).toLocaleString('en-US');
  const brief = n => n >= 1000 ? Math.floor(n / 100) / 10 + 'k' : num(n);   // 格子小的地方用
  const svg = (w, h, s) => `<svg viewBox="0 0 ${w} ${h}" aria-hidden="true">${s}</svg>`;
  const line = d => svg(24, 24, `<path d="${d}" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`);

  const ICON = {
    left: line('M20 12H5M11 5l-7 7 7 7'), right: line('M4 12h15M13 5l7 7-7 7'), up: line('M12 20V5M5 11l7-7 7 7'), down: line('M12 4v15M5 13l7 7 7-7'),
    pause: svg(24, 24, '<rect x="5" y="4" width="5" height="16" rx="1.8" fill="currentColor"/><rect x="14" y="4" width="5" height="16" rx="1.8" fill="currentColor"/>'),
    close: line('M6 6l12 12M18 6 6 18'), home: line('M4 11.5 12 4l8 7.5M6.5 10v9.5h11V10'), share: line('M12 15V3.5M7 8l5-5 5 5M4.5 13v7h15v-7'),
    redo: line('M19.5 12a7.5 7.5 0 1 1-2.4-5.5M19.5 3v5h-5'), tick: line('m4.5 12.5 5 5 10-11'),
    sound: svg(24, 24, '<path d="M3 9.5h4l5-4.5v14l-5-4.5H3z" fill="currentColor"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18.3 6.3a8 8 0 0 1 0 11.4" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>'),
    muted: svg(24, 24, '<path d="M3 9.5h4l5-4.5v14l-5-4.5H3z" fill="currentColor"/><path d="m16 9.5 5 5M21 9.5l-5 5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>'),
    pearl: svg(24, 24, '<circle cx="12" cy="12" r="10" fill="#ffc65a"/><path d="M3.2 16.5a10 10 0 0 0 17.6 0c-5 3-12.6 3-17.6 0z" fill="#e88a2c"/><circle cx="8.8" cy="8.3" r="3" fill="#fff6dc"/>'),
    wave: svg(32, 25, '<path d="M1 24C1 10 9 2 19 2c7 0 12 4 12 9.5 0 4.5-5 6.5-8 4-2.2-1.9-1-5 1.6-4.8C21.5 6.5 14 9 14 15.5c0 4 2.5 7 7 8.5z" fill="#5fe0cf" stroke="#0a3f4c" stroke-width="2"/><path d="M4 17C6 9 12 4.5 19 4.5c4 0 7 1.5 8.5 4" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/>'),
    crab: svg(32, 25, '<path d="m8 16-6 1-1 6M24 16l6 1 1 6M9 19l-4 4M23 19l4 4M11 14 9 5M21 14l2-9" fill="none" stroke="#ff5b2e" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><ellipse cx="16" cy="16.5" rx="9" ry="6.5" fill="#ff5b2e"/><circle cx="9" cy="4.5" r="3.6" fill="#fff"/><circle cx="23" cy="4.5" r="3.6" fill="#fff"/><circle cx="9.5" cy="4.8" r="1.9" fill="#1a1420"/><circle cx="22.5" cy="4.8" r="1.9" fill="#1a1420"/>'),
    flag: svg(28, 30, '<path d="M6 3v25" stroke="#0a3f4c" stroke-width="6" stroke-linecap="round"/><path d="M6 3h19l-4 6.5 4 6.5H6z" fill="#fff" stroke="#0a3f4c" stroke-width="2.4" stroke-linejoin="round"/><path d="M7 4h5v4H7zm5 4h5v4h-5zm5-4h5l-2 4h-3zm-10 8h5v3H7zm10 0h5l1.5 3H17z" fill="#ec471b"/><path d="M6 3v25" stroke="#f1e6cd" stroke-width="3" stroke-linecap="round"/>'),
    star: svg(24, 24, '<path d="m12 2.6 2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.5l-5.9 3.1 1.2-6.5L2.5 9.5l6.6-.9z" fill="#ffd257" stroke="#a65f0c" stroke-width="2" stroke-linejoin="round"/><path d="M8.3 10.3 12 4.8" stroke="#fff6dc" stroke-width="2" stroke-linecap="round"/>'),
    hole: svg(24, 24, '<path d="m12 2.6 2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.5l-5.9 3.1 1.2-6.5L2.5 9.5l6.6-.9z" fill="#06303b" stroke="#7fb5bb" stroke-width="2" stroke-linejoin="round"/>'),
    rays: svg(100, 100, '<path fill="currentColor" d="m50 0 5 30L72 6 63 34 90 20 69 41l31 4-30 6 27 15-31-6 14 28-20-23-2 35-10-33-14 30 5-32-26 21 17-27L0 62l28-10L1 38l30 3L14 14l24 18-4-29 12 28z"/>'),
    map: svg(32, 32, '<path d="M4 8.5 12 5l8 3.5L28 5v18.5L20 27l-8-3.5L4 27z" fill="#f1e6cd" stroke="#0a3f4c" stroke-width="2" stroke-linejoin="round"/><path d="M12 5v18.5M20 8.5V27" stroke="#c9b27c" stroke-width="1.8"/><path d="M7.5 21c3-6 6-1 9-5s1-6 5-6" fill="none" stroke="#ec471b" stroke-width="2.8" stroke-linecap="round" stroke-dasharray=".1 4.5"/><path d="m22.5 8.5 3 3m0-3-3 3" stroke="#143a96" stroke-width="2.6" stroke-linecap="round"/>'),
    loop: svg(32, 32, '<path d="M16 16c-3-4.5-5.5-6.5-8.5-6.5a6.5 6.5 0 0 0 0 13c3 0 5.5-2 8.5-6.5s5.5-6.5 8.5-6.5a6.5 6.5 0 0 1 0 13c-3 0-5.5-2-8.5-6.5z" fill="none" stroke="#5fe0cf" stroke-width="5" stroke-linejoin="round"/><path d="M4.5 13.5c.8-1 1.9-1.5 3-1.5M21.5 13c1-.7 2-1 3-1" stroke="#f3fffb" stroke-width="2" stroke-linecap="round"/>'),
    quest: svg(32, 32, '<rect x="5" y="5" width="22" height="24" rx="4" fill="#f3fffb"/><rect x="10.5" y="2.5" width="11" height="6" rx="3" fill="#ec471b"/><path d="m9 14.5 1.8 1.8 3-3.5M9 22.5l1.8 1.8 3-3.5" fill="none" stroke="#12707c" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M17.5 15H23M17.5 23H23" stroke="#8fbcc4" stroke-width="2.6" stroke-linecap="round"/>'),
    lock: svg(24, 24, '<path d="M7.5 11V8a4.5 4.5 0 0 1 9 0v3" fill="none" stroke="currentColor" stroke-width="2.8"/><rect x="4.5" y="10.5" width="15" height="11" rx="3" fill="currentColor"/>'),
    gift: svg(40, 40, '<path d="M20 12c-3-9-13-8-11-2 1 3 7 3 11 2zm0 0c3-9 13-8 11-2-1 3-7 3-11 2z" fill="none" stroke="#a92b0a" stroke-width="3.4" stroke-linejoin="round"/><rect x="6" y="18" width="28" height="18" rx="3" fill="#ec471b"/><rect x="4" y="11.5" width="32" height="8" rx="2.5" fill="#ff6a3c"/><path d="M20 11.5V36" stroke="#fff6dc" stroke-width="5.5"/>'),
    chest: svg(64, 56, '<path d="M8 26C8 13 16 6 32 6s24 7 24 20z" fill="#b8692c"/><path d="M8 26h48v22a4 4 0 0 1-4 4H12a4 4 0 0 1-4-4z" fill="#8f4a1c"/><path d="M8 26C8 13 16 6 32 6s24 7 24 20" fill="none" stroke="#5a2a10" stroke-width="3"/><path d="M8 26v22a4 4 0 0 0 4 4h40a4 4 0 0 0 4-4V26" fill="none" stroke="#5a2a10" stroke-width="3"/><path d="M18 8.5V52M46 8.5V52M7 27h50" stroke="#ffc23a" stroke-width="5"/><path d="M24 25c0-6 16-6 16 0 0 7-4 13-8 13s-8-6-8-13z" fill="#fff1dc" stroke="#5a2a10" stroke-width="2.5"/><path d="M28.5 25.5 31 34M35.5 25.5 33 34" stroke="#ff8f7a" stroke-width="2" stroke-linecap="round"/>'),
    chestopen: svg(64, 56, '<path d="M9 17C10 6 18 2 32 2s22 4 23 15l-4 9H13z" fill="#7a3c16" stroke="#5a2a10" stroke-width="3"/><path d="M16 26 20 4M48 26 44 4" stroke="#ffc23a" stroke-width="5"/><g fill="#ffc65a" stroke="#c97a1c" stroke-width="1.6"><circle cx="18" cy="24" r="7"/><circle cx="46" cy="24" r="7"/><circle cx="27" cy="18" r="8"/><circle cx="38" cy="19" r="8"/><circle cx="32" cy="25" r="7"/></g><g fill="#fff6dc"><circle cx="24.5" cy="15.5" r="2.2"/><circle cx="35.5" cy="16.5" r="2.2"/><circle cx="16" cy="22" r="1.8"/><circle cx="44" cy="22" r="1.8"/></g><path d="M8 29h48v19a4 4 0 0 1-4 4H12a4 4 0 0 1-4-4z" fill="#8f4a1c" stroke="#5a2a10" stroke-width="3"/><path d="M18 29v23M46 29v23M7 30h50" stroke="#ffc23a" stroke-width="5"/>'),
  };
  // 章魚王：地圖上的頭目關、血條、開場卡都用牠；打倒過的頭目眼睛打叉
  const OCTO = beat => svg(64, 60, `<path d="M16 38c-2 9-12 9-13 1M24 42c0 11-10 15-15 10M40 42c0 11 10 15 15 10M48 38c2 9 12 9 13 1M32 42v13" fill="none" stroke="#7a35c4" stroke-width="7.5" stroke-linecap="round"/><path d="M11 32c0-15 8-22 21-22s21 7 21 22c0 9-6 14-21 14S11 41 11 32z" fill="#9b52e6"/><path d="M16 27c1-7 5-11 11-13" fill="none" stroke="#c793ff" stroke-width="4" stroke-linecap="round"/><path d="m20 13-2-11 7 4 7-6 7 6 7-4-2 11z" fill="#ffc23a" stroke="#a65f0c" stroke-width="1.8" stroke-linejoin="round"/>${beat
    ? '<path d="m20 26 7 7m0-7-7 7M37 26l7 7m0-7-7 7" stroke="#2a0f4d" stroke-width="3.6" stroke-linecap="round"/><path d="M28 41c2-3 6-3 8 0" fill="none" stroke="#2a0f4d" stroke-width="2.8" stroke-linecap="round"/>'
    : '<circle cx="23" cy="29" r="6.5" fill="#fff"/><circle cx="41" cy="29" r="6.5" fill="#fff"/><circle cx="24.5" cy="30.5" r="3.2" fill="#1a1420"/><circle cx="39.5" cy="30.5" r="3.2" fill="#1a1420"/><path d="m15 21 12 5M49 21l-12 5" stroke="#5a2aa0" stroke-width="4" stroke-linecap="round"/><path d="M27 40c3 3 7 3 10 0" fill="none" stroke="#2a0f4d" stroke-width="2.8" stroke-linecap="round"/>'}<circle cx="16" cy="37" r="2.8" fill="#ff8fd0"/><circle cx="48" cy="37" r="2.8" fill="#ff8fd0"/>`);

  /* 道具和狂潮的圖示 */
  const POW = {
    magnet: svg(32, 32, '<path d="M16 28C7 25 2 18 3 11c3-1.5 5-.5 6 1 0-4 2-7 7-8 5 1 7 4 7 8 1-1.5 3-2.5 6-1 1 7-4 14-13 17z" fill="#ff5f8f"/><path d="M16 26V8M12.5 25 9 13M19.5 25 23 13" stroke="#ffc2d6" stroke-width="2" stroke-linecap="round"/><circle cx="16" cy="25" r="4.5" fill="#fff6dc"/><circle cx="14.7" cy="23.6" r="1.5" fill="#fff"/>'),
    double: svg(32, 32, '<path d="M16 6v5M7 13l4.5 2.5M25 13l-4.5 2.5M10.5 25.5l3-4.5M21.5 25.5l-3-4.5" stroke="#ffc21a" stroke-width="8" stroke-linecap="round"/><circle cx="16" cy="17" r="7" fill="#ffc21a"/><path d="M16 5v3M6.5 12.7l2.5 1.3M25.5 12.7 23 14" stroke="#fff0b0" stroke-width="2.2" stroke-linecap="round"/><circle cx="13.3" cy="16.5" r="1.4" fill="#7a4300"/><circle cx="18.7" cy="16.5" r="1.4" fill="#7a4300"/><path d="M13.8 19.5c1.3 1.3 3.1 1.3 4.4 0" fill="none" stroke="#7a4300" stroke-width="1.7" stroke-linecap="round"/>'),
    bubble: svg(32, 32, '<circle cx="16" cy="16" r="12.5" fill="#6fe3ff66" stroke="#b9f4ff" stroke-width="2.6"/><path d="M8.5 15c.5-4 3-6.5 6.5-7" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/><path d="M23.5 18.5c-.6 2.5-2 4-4 5" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>'),
    slow: svg(32, 32, '<path d="M8.5 5.5c0 7 5 7.5 5 10.5s-5 3.5-5 10.5h15c0-7-5-7.5-5-10.5s5-3.5 5-10.5z" fill="#e8dcff"/><path d="M11 9.5h10c-1 3-4 3.5-5 5.5-1-2-4-2.5-5-5.5zM10.5 25.5c.5-3 3.5-4 5.5-4s5 1 5.5 4z" fill="#9a63ff"/><path d="M6.5 5h19M6.5 27h19" stroke="#ffc23a" stroke-width="4" stroke-linecap="round"/>'),
    fever: svg(32, 32, '<path d="M17 2c1 6 9 8.5 9 17a10 10 0 0 1-20 0c0-4 2-6 3.5-8 .5 2 1.5 3 3 3.5C12 9 13.5 5 17 2z" fill="#ff6a2c"/><path d="M16.5 14c.5 3 4.5 4.5 4.5 9a5 5 0 0 1-10 .5c0-2.5 1.5-3.5 2-5 .8 1 1.2 1.2 2 1.5 0-2 .3-4 1.5-6z" fill="#ffd257"/>'),
  };

  POW.ride = svg(32, 32, '<path d="M3 16c0-6 6-9 13-9 6 0 9 3 10 7 1.5-.5 2.5-2 3-4 1 3 .5 5.5-1 7 0 5-5 8-12 8S3 22 3 16z" fill="#4f8fe0"/><path d="M4 19c4 3 14 4 22 1-1 4-6 5.5-11 5.5S5 23.5 4 19z" fill="#eaf6ff"/><circle cx="9" cy="15.5" r="1.8" fill="#0b1540"/><path d="M14 5c0-2-1.5-3-3-3m3 3c0-2 1.5-3 3-3" fill="none" stroke="#b9f4ff" stroke-width="2" stroke-linecap="round"/>');

  /* 夥伴與帽子 */
  const PET = {
    seahorse: '<path d="M30 20c-9 3-12 12-7 20 5 7 10 8 9 14-1 5-8 5-9 0" fill="none" stroke="#ffab3d" stroke-width="11" stroke-linecap="round"/><path d="M41 30c7 1 9 6 7 11-4-1-8-3-10-6z" fill="#ff7d5c"/><circle cx="33" cy="18" r="11" fill="#ffc24f"/><path d="M41 20l12 3" stroke="#ffc24f" stroke-width="7" stroke-linecap="round"/><path d="m25 11-3-7 7 3 4-6 4 6 6-2-2 7z" fill="#ff7d5c"/><circle cx="36" cy="17" r="4.5" fill="#fff"/><circle cx="37.5" cy="17.5" r="2.4" fill="#1a1420"/><path d="M20 35l7-3M22 42l7-4" stroke="#ffe0a0" stroke-width="3" stroke-linecap="round"/>',
    turtle: '<path d="M14 40 6 50M46 42l6 9M20 26l-9-6" stroke="#8fd06a" stroke-width="9" stroke-linecap="round"/><circle cx="53" cy="31" r="9" fill="#8fd06a"/><path d="M8 40c0-15 9-24 21-24s20 9 20 24z" fill="#2f9a6a"/><path d="M6 41h45" stroke="#ffe39a" stroke-width="6" stroke-linecap="round"/><path d="m29 20 8 6-3 9H24l-3-9z" fill="#7fd6a0"/><path d="M29 20v-4M37 26l7-2M34 35l3 5M24 35l-3 5M21 26l-7-2" stroke="#7fd6a0" stroke-width="2.5"/><circle cx="55" cy="29" r="2.6" fill="#1a1420"/><path d="M53 35c2 1 4 1 5-1" fill="none" stroke="#2b6a3a" stroke-width="2" stroke-linecap="round"/>',
    jelly: '<path d="M19 38c-5 7 4 10-1 18M28 40c-3 8 3 10 0 19M37 40c3 8-3 10 0 19M46 38c5 7-4 10 1 18" fill="none" stroke="#ff9ad0" stroke-width="4.5" stroke-linecap="round"/><path d="M9 36C9 18 19 8 32 8s23 10 23 28c-4 5-8 0-11 2-4 4-8 1-12 1s-8 3-12-1c-3-2-7 3-11-2z" fill="#ff7fc0"/><path d="M17 26c2-7 6-10 11-12" fill="none" stroke="#ffd3ea" stroke-width="5" stroke-linecap="round"/><circle cx="26" cy="29" r="3" fill="#1a1420"/><circle cx="39" cy="29" r="3" fill="#1a1420"/><path d="M29 33c2 2 5 2 7 0" fill="none" stroke="#1a1420" stroke-width="2.4" stroke-linecap="round"/>',
    ray: '<path d="M32 44c2 6-3 9 1 16" fill="none" stroke="#3f77c8" stroke-width="4" stroke-linecap="round"/><path d="M32 9c8 0 11 6 16 11 4 4 9 5 13 5-5 9-16 20-29 21C19 45 8 34 3 25c4 0 9-1 13-5 5-5 8-11 16-11z" fill="#5a9cf0"/><path d="M32 46c-7-1-11-7-11-15 0-7 4-12 11-12s11 5 11 12c0 8-4 14-11 15z" fill="#8fc0ff"/><circle cx="26" cy="21" r="4" fill="#fff"/><circle cx="38" cy="21" r="4" fill="#fff"/><circle cx="26" cy="20.5" r="2.2" fill="#1a1420"/><circle cx="38" cy="20.5" r="2.2" fill="#1a1420"/><path d="M28 30c2 2 6 2 8 0" fill="none" stroke="#2a4f8c" stroke-width="2.5" stroke-linecap="round"/><g fill="#d8ebff"><circle cx="13" cy="27" r="2"/><circle cx="51" cy="27" r="2"/></g>',
    puffy: '<path d="m12 16 7 7M32 6v9M52 16l-7 7M4 35h9M60 35h-9M12 55l7-7M52 55l-7-7" stroke="#e08a1c" stroke-width="5" stroke-linecap="round"/><path d="m8 30-6-6v18l6-6z" fill="#ff9a3c"/><circle cx="32" cy="35" r="21" fill="#ffd257"/><path d="M12.500 42c7 7 32 7 39 0-3 9-11 14-19.5 14S15.500 51 12.5 42z" fill="#fff6dc"/><circle cx="24" cy="31" r="5.5" fill="#fff"/><circle cx="41" cy="31" r="5.5" fill="#fff"/><circle cx="25" cy="32" r="2.8" fill="#1a1420"/><circle cx="40" cy="32" r="2.8" fill="#1a1420"/><circle cx="32.5" cy="41" r="3.2" fill="#c2541c"/><circle cx="17" cy="38" r="3" fill="#ff9d80"/><circle cx="48" cy="38" r="3" fill="#ff9d80"/>',
  };
  const HAT = {
    straw: '<ellipse cx="32" cy="44" rx="29" ry="10" fill="#e8bc62"/><path d="M16 42c0-16 5-25 16-25s16 9 16 25c-8 5-24 5-32 0z" fill="#f6d488"/><path d="M15.500 37c9 5 24 5 33 0l.5 6c-9 5-25 5-34 0z" fill="#ec471b"/><path d="M22 24c6 3 14 3 20 0M7 46c12 7 38 7 50 0" fill="none" stroke="#c9963c" stroke-width="2.4" stroke-linecap="round"/>',
    flower: '<path d="M8 36c4 16 44 16 48 0" fill="none" stroke="#3f9a5a" stroke-width="7" stroke-linecap="round"/><g stroke-width="9" stroke-linecap="round" stroke-dasharray=".1 11.8"><circle cx="13" cy="35" r="7.5" fill="none" stroke="#ff8fc4"/><circle cx="51" cy="35" r="7.5" fill="none" stroke="#fff6dc"/><circle cx="32" cy="43" r="8.5" fill="none" stroke="#ff7d5c" stroke-dasharray=".1 13.3" stroke-width="11"/></g><g fill="#ffd257"><circle cx="13" cy="35" r="4.5"/><circle cx="51" cy="35" r="4.5"/><circle cx="32" cy="43" r="5.5"/></g>',
    party: '<path d="M32 9 50 54H14z" fill="#5fb4ff"/><path d="m27 22 13 7M22 34l23 10M17 47l17 7" stroke="#ffd257" stroke-width="5"/><path d="M13 54h38" stroke="#fff6dc" stroke-width="6" stroke-linecap="round"/><circle cx="32" cy="9" r="6.5" fill="#ff5f8f"/>',
    chef: '<path d="M18 36C4 34 6 16 20 18c2-12 22-12 24 0 14-2 16 16 2 18v10H18z" fill="#fff"/><path d="M26 38v-9M38 38v-9M32 38V27" stroke="#c9dfe2" stroke-width="2.6" stroke-linecap="round"/><path d="M17 45c9 4 21 4 30 0v9c-9 4-21 4-30 0z" fill="#dcecee"/>',
    goggle: '<path d="M3 34h58" stroke="#ec471b" stroke-width="8" stroke-linecap="round"/><path d="M10 20h44c4 0 5 3 5 7v10c0 7-5 11-11 11-7 0-8-8-16-8s-9 8-16 8C10 48 5 44 5 37V27c0-4 1-7 5-7z" fill="#ffd257"/><path d="M14 26h14v8c0 5-3 8-8 8s-8-3-8-7v-6c0-2 0-3 2-3zm36 0H36v8c0 5 3 8 8 8s8-3 8-7v-6c0-2 0-3-2-3z" fill="#7fe0f0"/><path d="M16 34l6-6M40 34l6-6" stroke="#fff" stroke-width="3" stroke-linecap="round"/>',
    santa: '<path d="M12 46C14 26 24 12 40 14c10 1 14 12 13 22-4-6-7-8-10-8 3 6 5 12 6 18z" fill="#dc3524"/><path d="M42 28c2 5 4 11 5 17" stroke="#a51f14" stroke-width="2.6" fill="none"/><path d="M12 49h39" stroke="#fff" stroke-width="12" stroke-linecap="round"/><circle cx="53" cy="37" r="7" fill="#fff"/>',
    pirate: '<path d="M4 44C8 40 10 34 12 28c6-14 34-14 40 0 2 6 4 12 8 16-10 8-46 8-56 0z" fill="#2a2433"/><path d="M4 44c10 8 46 8 56 0" fill="none" stroke="#ffc23a" stroke-width="4" stroke-linecap="round"/><path d="m23 41 18-7M23 34l18 7" stroke="#fff" stroke-width="3.6" stroke-linecap="round"/><path d="M24 28c0-10 16-10 16 0 0 3-2 4-3 5v3H27v-3c-1-1-3-2-3-5z" fill="#fff"/><circle cx="29" cy="28" r="2.2" fill="#2a2433"/><circle cx="35" cy="28" r="2.2" fill="#2a2433"/>',
    crown: '<path d="m9 48-4-28 14 10L32 11l13 19 14-10-4 28z" fill="#ffc23a" stroke="#a65f0c" stroke-width="3" stroke-linejoin="round"/><path d="M10 47h44" stroke="#ffe79a" stroke-width="6"/><circle cx="32" cy="36" r="5" fill="#9b52e6"/><circle cx="19" cy="39" r="3.5" fill="#ff5f8f"/><circle cx="45" cy="39" r="3.5" fill="#5fe0cf"/><circle cx="5" cy="19" r="3.5" fill="#fff6dc"/><circle cx="32" cy="10" r="3.5" fill="#fff6dc"/><circle cx="59" cy="19" r="3.5" fill="#fff6dc"/>',
  };

  /* 「圖示＋數字」：目標、任務、成就、結算都用同一套圖，看過一次就認得 */
  const PLUS = '<path d="M25 19v10M20 24h10" stroke="#06303b" stroke-width="7" stroke-linecap="round"/><path d="M25 19v10M20 24h10" stroke="#8ff5e4" stroke-width="3.6" stroke-linecap="round"/>', inner = s => s.replace(/^<svg[^>]*>|<\/svg>$/g, '');
  const SHELL = '<path d="M5 22C3 11 10 3 18 4c7 1 11 7 9 13-2 5-9 7-13 3-3-3-2-8 2-9 3-1 6 2 5 5" fill="#ffb98a" stroke="#a2431c" stroke-width="2.6" stroke-linecap="round"/><path d="M4 21c3 6 14 8 22 3" fill="none" stroke="#a2431c" stroke-width="3" stroke-linecap="round"/>';
  const KI = {
    pearls: ICON.pearl, finish: ICON.flag, bosses: OCTO(), chests: ICON.chest, stars: ICON.star, fevers: POW.fever, rides: POW.ride,
    near: svg(32, 32, '<path d="M16 9c5 0 7 4 7 9v10H9V18c0-5 2-9 7-9z" fill="#ff7d5c" stroke="#8c2a12" stroke-width="2.2"/><path d="M12 17h8M12 22h8" stroke="#8c2a12" stroke-width="2.4" stroke-linecap="round"/><path d="M3 29C1 14 6 3 17 3c6 0 10 3 12 8" fill="none" stroke="#8ff5e4" stroke-width="3.6" stroke-linecap="round"/><path d="m30.5 5-1.2 7.5-7-2.5" fill="none" stroke="#8ff5e4" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>'),
    mult: svg(32, 32, '<circle cx="16" cy="16" r="12.5" fill="#06303b" stroke="#2b6a72" stroke-width="4"/><path d="M16 3.5A12.5 12.5 0 1 1 3.5 16" fill="none" stroke="#ffb93a" stroke-width="4.5" stroke-linecap="round"/><path d="m11.5 11.5 9 9m0-9-9 9" stroke="#ffd257" stroke-width="4" stroke-linecap="round"/>'),
    whole: svg(32, 32, SHELL + '<circle cx="24" cy="23" r="7.5" fill="#2fb878" stroke="#06303b" stroke-width="2"/><path d="m20.5 23 2.5 2.5 4.5-5" fill="none" stroke="#fff" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>'),
    stomps: svg(32, 32, `<path d="M16 1.5v9m-4.5-4L16 11l4.5-4.5" fill="none" stroke="#8ff5e4" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/><g transform="matrix(.5 0 0 .3 0 12.5)">${PET.puffy}</g>`),
    smashes: svg(32, 32, '<path d="m16 1 3.5 7L27 5l-2.5 7.5L31 16l-6.5 3.5L27 27l-7.5-3L16 31l-3.5-7L5 27l2.5-7.5L1 16l6.5-3.5L5 5l7.5 3z" fill="#ffd257"/><path d="m10 12 5-2 1.5 4-2.5 2.5-5-.5zm8-2 5 2-.5 4-4.5-1zm-6 9 4-1.5 1 4.5-4 1.5zm7-1.5 4 1-1.5 4-3.5-1z" fill="#a2431c"/>'),
    springs: svg(32, 32, '<path d="M16 15V3M11 7.5 16 2.5l5 5" fill="none" stroke="#8ff5e4" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M10 27v3M16 27v4M22 27v3" stroke="#ffc4e2" stroke-width="3" stroke-linecap="round"/><path d="M3 26c0-6 5-9 13-9s13 3 13 9c-3 2.5-6 0-8.5 1-3 1-6 1-9 0C9 26 6 28.5 3 26z" fill="#ff7fc0"/><path d="M8 23c1.5-2 4-3 7-3" fill="none" stroke="#ffe0f0" stroke-width="2.4" stroke-linecap="round"/>'),
    dist: svg(32, 32, '<path d="M12 4h8l9 25H3z" fill="#f1e6cd" stroke="#2b6a8c" stroke-width="2.4" stroke-linejoin="round"/><path d="M16 7v3M16 14v4M16 22v5" stroke="#2b6a8c" stroke-width="3" stroke-linecap="round"/>'),
    powers: svg(32, 32, '<circle cx="16" cy="16" r="13" fill="#6fe3ff40" stroke="#b9f4ff" stroke-width="2.6"/><path d="M17.5 7 10 17.5h5L13.5 25 22 14h-5.5z" fill="#ffd257" stroke="#a65f0c" stroke-width="1.6" stroke-linejoin="round"/>'),
    perfects: svg(32, 32, '<path d="M14 5c1.5 7 4 9.5 11 11-7 1.5-9.5 4-11 11-1.5-7-4-9.5-11-11 7-1.5 9.5-4 11-11z" fill="#ffd257"/><path d="M25.5 2c.7 3.3 1.7 4.3 5 5-3.3.7-4.3 1.7-5 5-.7-3.3-1.7-4.3-5-5 3.3-.7 4.3-1.7 5-5zM25 22c.6 2.6 1.4 3.4 4 4-2.6.6-3.4 1.4-4 4-.6-2.6-1.4-3.4-4-4 2.6-.6 3.4-1.4 4-4z" fill="#fff6dc"/>'),
    words: svg(32, 32, '<rect x="3" y="3" width="26" height="26" rx="7" fill="#ffd257" stroke="#fff6dc" stroke-width="2.4"/><text x="16" y="23" text-anchor="middle" font-size="19" font-weight="900" fill="#05343f">借</text>'),
    dailies: svg(32, 32, '<rect x="3" y="6" width="26" height="23" rx="5" fill="#f3fffb"/><path d="M3 13v-2a5 5 0 0 1 5-5h16a5 5 0 0 1 5 5v2z" fill="#ec471b"/><path d="M10 3v6M22 3v6" stroke="#0a3f4c" stroke-width="3" stroke-linecap="round"/><path d="m16 14.5 1.9 3.8 4.2.6-3 3 .7 4.1-3.8-2-3.8 2 .7-4.1-3-3 4.2-.6z" fill="#ffb93a"/>'),
    best: svg(32, 32, '<path d="M9 6H4c0 6 2 9 6 10M23 6h5c0 6-2 9-6 10" fill="none" stroke="#e8a02c" stroke-width="3" stroke-linecap="round"/><path d="M8 3h16v9c0 6-3 9-8 9s-8-3-8-9z" fill="#ffd257"/><path d="M14.5 20h3v5h-3z" fill="#e8a02c"/><path d="M9 25h14v4H9z" fill="#ffd257"/><path d="M12 6v6c0 2 .5 3.5 1.5 4.5" fill="none" stroke="#fff6dc" stroke-width="2.6" stroke-linecap="round"/>'),
    dark: svg(32, 32, '<path d="M21 4a12.5 12.5 0 1 0 7 17C18 23 13 13 21 4z" fill="#c9d6ff"/><circle cx="25" cy="8" r="2" fill="#fff6dc"/>'),
    rush: svg(32, 32, '<path d="m5 6 9 10-9 10M16 6l9 10-9 10" fill="none" stroke="#5fe0ff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>'),
    rails: svg(32, 32, '<path d="M2 25.500h15M15 12.500h15" stroke="#12733c" stroke-width="8" stroke-linecap="round"/><path d="M2 24.500h15M15 11.500h15" stroke="#a6e84a" stroke-width="4" stroke-linecap="round"/><path d="M6.500 21v9M13 21v9M19.500 8v9M26 8v9" stroke="#fff3dc" stroke-width="2.4" stroke-linecap="round"/><path d="M5 16C5 9 7 5.500 12 5m-3.500-3.500L12.500 5 9 9" fill="none" stroke="#8ff5e4" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'),
    caught: svg(32, 32, '<path d="M14 24c0 4-4 5-6 3M19 25c0 4 2 5 4 4M24 23c1 4 4 4 6 2" fill="none" stroke="#7a5cf0" stroke-width="3.8" stroke-linecap="round"/><circle cx="8.500" cy="14.500" r="7.500" fill="#14964a"/><circle cx="6.500" cy="6.500" r="2.800" fill="#ffc65a"/><circle cx="11" cy="6" r="2.800" fill="#ffd98a"/><path d="M8 17.500c-3 .5-4.500-3-2-4.500 2-1 3.800 1.500 2 2.600" fill="none" stroke="#f4fff2" stroke-width="1.700" stroke-linecap="round"/><circle cx="21" cy="16" r="9.500" fill="#8f74ff"/><path d="M11.700 13.500C12 7 16 3.500 21 3.500s9 3.500 9.300 10c-5-2.200-13.600-2.200-18.600 0z" fill="#fffaf0"/><g fill="#2456d8"><circle cx="17" cy="8.500" r="1.400"/><circle cx="22" cy="6.500" r="1.400"/><circle cx="26" cy="9.700" r="1.400"/></g><path d="M11.700 14.500c5-2.400 13.600-2.400 18.600 0 .3 2.200 0 3.700-.6 5.300-4.500 1.500-13 1.500-17.400 0-.6-1.600-.9-3.100-.6-5.300z" fill="#17121f"/><path d="m14.500 15.300 5 1.600c-.4 2.600-4.700 2.500-5-1.600zm13 0-5 1.600c.4 2.600 4.700 2.500 5-1.600z" fill="#fff"/><path d="M18.500 22.300c1.700 1.200 3.700.8 5-.6" fill="none" stroke="#3a1f86" stroke-width="1.700" stroke-linecap="round"/>'),
    parries: svg(32, 32, '<path d="M24.500 14c1-3.500 3-4 4.500-3" fill="none" stroke="#ffe0a0" stroke-width="2.200" stroke-linecap="round"/><path d="m29 5 1 3 2 .5-2 1.800.3 2.700-2.300-1.500-2 1 .5-2.500-1.500-2h2.500z" fill="#ff8a1c"/><ellipse cx="15" cy="21" rx="12.500" ry="10" fill="#4a52c8"/><path d="M2.700 22.500c4 4 20.600 4 24.600 0" fill="none" stroke="#ff7a1c" stroke-width="3"/><circle cx="10.500" cy="19.500" r="3" fill="#fff"/><circle cx="19.500" cy="19.500" r="3" fill="#fff"/><circle cx="11" cy="19.800" r="1.600" fill="#12092a"/><circle cx="19" cy="19.800" r="1.600" fill="#12092a"/><ellipse cx="15" cy="11.500" rx="9" ry="4" fill="#fffaf0"/><ellipse cx="15" cy="10" rx="7.800" ry="3.600" fill="#ff4f86"/><path d="m15 .8 1.700 3.500 3.900.5-2.800 2.700.7 3.800-3.500-1.800-3.500 1.800.7-3.800-2.800-2.700 3.900-.5z" fill="#ffd257" stroke="#a65f0c" stroke-width="1"/>'),
    play: svg(24, 24, '<path d="M7 4.5v15L20 12z" fill="currentColor" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/>'),
  };
  Object.assign(KI, { boss: KI.bosses, fever: KI.fevers, stomp: KI.stomps, topMult: KI.mult, wins: KI.finish, stages: KI.finish, gold: KI.pearls, spring: KI.springs });
  // 殼和夥伴的能力，貼在圖的角落
  const ABLE = {
    teapot: '<path d="m8 15 8-8 8 8M8 26l8-8 8 8" fill="none" stroke="#8ff5e4" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>',
    conch: '<path d="M6 5v10a10 10 0 0 0 20 0V5h-7v10a3 3 0 0 1-6 0V5z" fill="#ec471b"/><path d="M6 5h7v5H6zM19 5h7v5h-7z" fill="#fff6dc"/>',
    float: '<path d="M4 26C6 10 20 5 27 20" fill="none" stroke="#8ff5e4" stroke-width="4.4" stroke-linecap="round"/><path d="m20 18.5 7.5 3 2-8" fill="none" stroke="#8ff5e4" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>',
    bell: '<path d="M16 2.5 27 6v9c0 7-4.5 11.5-11 14.5C9.5 26.5 5 22 5 15V6z" fill="#5fb4ff"/><path d="M10 11h12M10 16h12M11.5 21h9" stroke="#fff" stroke-width="3" stroke-linecap="round"/>',
    can: '<path d="M30 16c-5-7-11-8-16-7v14c5 1 11 0 16-7z" fill="#5fe0cf"/><path d="M14 10C8 10 6 13 1 16c5 3 7 6 13 6-2-4-2-8 0-12z" fill="#ff8a3c"/><path d="M13 13c-3 0-4 1.5-7 3 3 1.5 4 3 7 3z" fill="#ffd257"/>',
    drum: '<path d="M16 3v9m-4-4 4 4.5L20 8" fill="none" stroke="#fff6dc" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/><ellipse cx="16" cy="21" rx="6" ry="2.8" fill="#ffd257"/><ellipse cx="16" cy="21" rx="13.5" ry="7.5" fill="none" stroke="#ffd257" stroke-width="3.2"/>',
    lamp: inner(POW.fever) + PLUS, ray: inner(POW.fever) + PLUS,
    ingot: '<g transform="translate(-1 1) scale(.86)">' + inner(ICON.pearl) + '</g><g transform="translate(11 10) scale(.86)">' + inner(ICON.pearl) + '</g>',
    seahorse: '<g transform="translate(8 8) scale(.67)">' + inner(ICON.pearl) + '</g><path d="m7 10-5 6 5 6M25 10l5 6-5 6" fill="none" stroke="#8ff5e4" stroke-width="3.8" stroke-linecap="round" stroke-linejoin="round"/>',
    turtle: inner(POW.bubble), jelly: inner(KI.mult) + PLUS, puffy: inner(KI.smashes),
  };

  /* 地圖上每個海域的招牌小圖 */
  const MOTIF = {
    reef: '<path d="M20 54V30m0 14-9-8v-9m9 12 9-7v-8M20 32l-5-9m5 9 6-10" stroke="#ff6b4a" stroke-width="6"/><path d="M50 54V36M59 54V42" stroke="#ffc23a" stroke-width="9"/><path fill="#fff6dc" stroke="none" d="M42 17c5-6 14-6 19 0-5 6-14 6-19 0zm0 0-7-6v12z"/><circle cx="56" cy="15.5" r="1.8" fill="#1a1420" stroke="none"/>',
    wreck: '<path d="M8 36h56l-9 16H20z" fill="#8a4a22" stroke="#5a2a10" stroke-width="3"/><path d="M12 42h47" stroke="#d08a48" stroke-width="3"/><path d="M32 36 38 5" stroke="#5a2a10" stroke-width="4.5"/><path d="M40 9c8 4 13 11 14 20l-18 1z" fill="#fff1dc" stroke="none"/><path d="M31 10v7" stroke="#5a2a10" stroke-width="2"/><circle cx="31" cy="20" r="4.5" fill="#ffd257" stroke="none"/>',
    ice: '<path d="m6 54 9-26 10 8L36 8l12 22 8-6 10 30z" fill="#e6fbff" stroke="#fff" stroke-width="3"/><path d="m36 8 4 20-6 8 8 18H22l5-18z" fill="#a5dcf5" stroke="none"/>',
    night: '<path d="M12 33c4-14 32-16 40-1 4-5 8-6 12-6-2 5-2 11 0 16-4 0-8-2-12-6-8 14-36 12-40-3z" fill="#2c4fa8" stroke="#6f9cff" stroke-width="2.5"/><path d="M26 22C24 10 14 6 8 12" stroke="#6f9cff" stroke-width="2.5"/><circle cx="8" cy="14" r="8" fill="#8ff5e455" stroke="none"/><circle cx="8" cy="14" r="4.5" fill="#d8fff4" stroke="none"/><circle cx="23" cy="29" r="4.5" fill="#fff" stroke="none"/><circle cx="22" cy="29.5" r="2.2" fill="#0b1540" stroke="none"/><path d="m14 38 4-3 3 4 4-3 3 3" stroke="#fff" stroke-width="2"/>',
    vent: '<path d="m14 54 8-28h20l10 28z" fill="#3a1c33" stroke="#1c1020" stroke-width="3"/><path d="M23 27h19l3 9c-4 4-6-1-9 2s-4 8-7 4-3-5-9-4z" fill="#ff7a2c" stroke="none"/><path d="M26 25h13" stroke="#ffd257" stroke-width="5"/><g fill="#fff6dcb3" stroke="none"><circle cx="35" cy="15" r="6"/><circle cx="45" cy="10" r="7.5"/><circle cx="56" cy="6" r="5"/></g>',
    bone: '<path d="M6 50C18 44 50 44 66 50" stroke="#a5834f" stroke-width="7"/><path d="M6 50C18 44 50 44 66 50" stroke="#fff6e2" stroke-width="4"/><path d="M16 45C10 30 14 17 24 11M30 43c-5-14-2-27 7-33M44 43c-3-13 0-23 8-29M56 45c-1-9 1-16 7-20" stroke="#a5834f" stroke-width="8"/><path d="M16 45C10 30 14 17 24 11M30 43c-5-14-2-27 7-33M44 43c-3-13 0-23 8-29M56 45c-1-9 1-16 7-20" stroke="#fff6e2" stroke-width="5"/>',
    palace: '<path d="M18 34h36v20H18z" fill="#c8321e" stroke="none"/><path d="M29 54V42h14v12z" fill="#5a1408" stroke="none"/><path d="M4 34c8 0 12-4 16-10h32c4 6 8 10 16 10z" fill="#ffc23a" stroke="#a65f0c" stroke-width="2.5"/><path d="M27 24v-6h18v6" fill="#c8321e" stroke="none"/><path d="M14 18c7 0 10-4 13-9h18c3 5 6 9 13 9z" fill="#ffc23a" stroke="#a65f0c" stroke-width="2.5"/><circle cx="36" cy="5" r="3.5" fill="#ffe79a" stroke="none"/>',
    bloom: '<path d="M22 30c-4 8 4 10 0 20M32 32c-3 8 3 10 0 21M42 32c3 8-3 10 0 21M51 30c4 8-4 10 0 19" stroke="#ff8fe0" stroke-width="3.5"/><path d="M12 31C12 14 22 5 36 5s24 9 24 26c-5 5-9-1-12 2-4 4-8 0-12 1-4-1-8 3-12-1-3-3-7 3-12-2z" fill="#c45cf0" stroke="#ffc4f2" stroke-width="2.5"/><path d="M20 22c2-6 6-9 11-11" stroke="#ffe6fb" stroke-width="4"/>',
    beach: '<path d="M37 54 42 16" stroke="#fff6dc" stroke-width="4.5"/><path d="M8 29C10 12 26 3 44 6s29 17 26 33c-20-4-42-4-62-10z" fill="#ec471b" stroke="none"/><path d="M27 33.5C27 20 33 10 44 6c9 6 13 17 10 31-9-1-18-2-27-3.5z" fill="#fff6dc" stroke="none"/><path d="M10 54c6-5 12-5 18 0z" fill="#ff9a86" stroke="none"/>',
    dusk: '<path d="M38 54C33 38 34 28 39 18" stroke="#6b3a2a" stroke-width="6"/><path d="M39 18C30 6 18 8 10 16c10-3 19-3 29 2zm0 0C30 14 18 20 16 32c8-8 14-12 23-14zm0 0c4-13 17-15 27-8-11-1-19 1-27 8zm0 0c10-4 22 3 23 16-7-9-14-14-23-16z" fill="#2f6b52" stroke="#1d4a3c" stroke-width="1.5"/>',
  };

  /* 3D 縮圖還沒畫好之前的替代圖 */
  const ART = {
    teapot: svg(64, 64, '<path d="M50 27c13-4 14 16 1 17" fill="none" stroke="#fff1dc" stroke-width="5"/><path d="M14 37c-7-1-5-10-10-14" fill="none" stroke="#2353d6" stroke-width="7" stroke-linecap="round"/><ellipse cx="32" cy="39" rx="21" ry="18" fill="#2353d6"/><path d="M20 22h24l-5-7H25z" fill="#2353d6"/><path d="M19 23h26" stroke="#fff1dc" stroke-width="3" stroke-linecap="round"/><circle cx="32" cy="12" r="4.5" fill="#ff6a3c"/><g fill="#fff1dc"><circle cx="32" cy="32.5" r="4"/><circle cx="38" cy="37" r="4"/><circle cx="35.7" cy="44" r="4"/><circle cx="28.3" cy="44" r="4"/><circle cx="26" cy="37" r="4"/></g><circle cx="32" cy="39" r="3.2" fill="#ff6a3c"/>'),
    conch: svg(64, 64, '<path d="M8 34C8 18 22 8 36 12c14 3 22 14 20 26-2 14-16 20-28 16C16 51 8 46 8 34z" fill="#ffd9c2"/><path d="M54 22c4-6 6-10 7-16-6 2-11 4-16 9z" fill="#ff9a86"/><path d="M42 50C28 50 20 42 21 33c1-8 9-13 17-11 6 2 9 8 7 13-2 4-7 6-10 3" fill="none" stroke="#e4604f" stroke-width="4.5" stroke-linecap="round"/><path d="M12 42c6 9 16 14 27 12" fill="none" stroke="#ff9a86" stroke-width="4" stroke-linecap="round"/>'),
    float: svg(64, 64, '<circle cx="32" cy="35" r="24" fill="#6fd8bf"/><circle cx="23" cy="25" r="6" fill="#e9fffa"/><g fill="none" stroke="#e0b878" stroke-width="3.4"><circle cx="32" cy="35" r="24"/><ellipse cx="32" cy="35" rx="11" ry="24"/><path d="M9 28c14 7 32 7 46 0M9 43c14 7 32 7 46 0"/></g><circle cx="32" cy="8" r="4.5" fill="none" stroke="#e0b878" stroke-width="3.4"/>'),
    bell: svg(64, 64, '<circle cx="32" cy="9" r="5" fill="none" stroke="#c08a3a" stroke-width="4"/><path d="M32 13c12 0 15 9 15 20 0 7 3 12 9 17H8c6-5 9-10 9-17 0-11 3-20 15-20z" fill="#d99f3e"/><path d="M18 33h28M12 46h40" stroke="#ffe39a" stroke-width="3.4" stroke-linecap="round"/><circle cx="32" cy="55" r="5" fill="#8c5a24"/><path d="M24 20c-2 4-2.5 8-2.5 12" stroke="#ffeebc" stroke-width="3" stroke-linecap="round" fill="none"/>'),
    can: svg(64, 64, '<g transform="rotate(14 32 32)"><rect x="15" y="8" width="34" height="48" rx="6" fill="#dfe6ea"/><path d="M14 14h36v36H14z" fill="#ffcf33"/><path d="M14 42c6-5 12 5 18 0s12 5 18 0v8H14z" fill="#0f8f96"/><circle cx="32" cy="28" r="10" fill="#f0502e"/><circle cx="29" cy="30" r="2.6" fill="#fff"/><circle cx="35" cy="26" r="3.4" fill="#fff"/></g>'),
    drum: svg(64, 64, '<path d="M9 50 4 60M55 50l5 10" stroke="#8a4a22" stroke-width="5" stroke-linecap="round"/><circle cx="32" cy="32" r="26" fill="#d8392b"/><circle cx="32" cy="32" r="26" fill="none" stroke="#8f1d14" stroke-width="3"/><circle cx="32" cy="32" r="19" fill="#fff1dc"/><circle cx="32" cy="32" r="22.5" fill="none" stroke="#2a1a1a" stroke-width="3.4" stroke-linecap="round" stroke-dasharray=".1 9.3"/><g fill="#d8392b"><path d="M31 30c-6-1-9-8-3-12 5-3 12 0 13 6-3-3-6-3-7-1 1 4-1 6-3 7z"/><path d="M31 30c-6-1-9-8-3-12 5-3 12 0 13 6-3-3-6-3-7-1 1 4-1 6-3 7z" transform="rotate(120 32 32)"/><path d="M31 30c-6-1-9-8-3-12 5-3 12 0 13 6-3-3-6-3-7-1 1 4-1 6-3 7z" transform="rotate(240 32 32)"/></g>'),
    lamp: svg(64, 64, '<path d="M32 3v7" stroke="#2a1a1a" stroke-width="3.4" stroke-linecap="round"/><path d="M32 53v5" stroke="#c98a1c" stroke-width="3"/><path d="M29 57h6l1 6h-8z" fill="#ffc23a"/><ellipse cx="32" cy="32" rx="24" ry="20" fill="#ff6a3c"/><ellipse cx="32" cy="32" rx="13" ry="20" fill="#ffb25a"/><ellipse cx="32" cy="32" rx="6" ry="19" fill="#ffe39a"/><path d="M10 25c14 4 30 4 44 0M8 33c15 4 33 4 48 0M12 41c12 4 28 4 40 0" fill="none" stroke="#c23a18" stroke-width="2.4"/><rect x="21" y="9" width="22" height="6" rx="2.5" fill="#2a1a1a"/><rect x="21" y="49" width="22" height="6" rx="2.5" fill="#2a1a1a"/>'),
    ingot: svg(64, 64, '<ellipse cx="32" cy="27" rx="15" ry="14" fill="#ffd95e"/><path d="M4 21c1 22 11 34 28 34s27-12 28-34c-7 1-12 5-14 11-9 6-19 6-28 0-2-6-7-10-14-11z" fill="#f5b32a"/><path d="M4 21c1 22 11 34 28 34s27-12 28-34" fill="none" stroke="#b8761a" stroke-width="3" stroke-linejoin="round"/><path d="M18 32c9 6 19 6 28 0" fill="none" stroke="#b8761a" stroke-width="2.6"/><path d="M25 21c2-3 5-4 8-4" fill="none" stroke="#fff6cf" stroke-width="3.4" stroke-linecap="round"/><path d="M12 33c3 9 9 14 17 15" fill="none" stroke="#ffe79a" stroke-width="3.4" stroke-linecap="round"/>'),
    bare: svg(64, 64, '<path d="M20 48C8 44 8 26 20 18c12-7 28-2 32 10 3 10-4 20-14 20-8 0-13-7-10-13 2-4 8-5 10-1" fill="none" stroke="#ffd9c8" stroke-width="10" stroke-linecap="round"/><path d="m20 34 3.5 7.5 8 1-6 5.5 1.7 8-7.2-4-7.2 4 1.7-8-6-5.5 8-1z" fill="#ffd257" stroke="#fff6dc" stroke-width="2" stroke-linejoin="round"/>'),
  };

  const CAUSE = {
    J: '腳沒抬高，絆了一大跤', R: '忘了縮頭，撞個正著', X: '一頭撞上去，眼冒金星', L: '跟船底硬碰硬，船底贏了',
    gap: '一腳踩空，掉進海溝', wall: '忘了轉彎，一路衝回海裡', bump: '左搖右晃，被大浪追上',
  };

  /* 墨漬：噴在鏡頭上的一灘。a 越大越早退掉，擋在路中間的最先退，貼著邊的留到最後 */
  const BLOT = [[50, 2, 46, .3], [4, 14, 60, .02], [97, 20, 62, .08], [1, 66, 40, .2], [100, 74, 42, .26], [29, 21, 25, .45], [72, 27, 23, .55], [47, 28, 13, .68]];   // 橫 %、直 %、大小、a
  const blot = seed => {
    const R = G.rng(seed), n = 13, P = Array.from({ length: n }, (_, i) => { const a = i / n * 6.283 + R() * .3, r = i % 2 ? 26 + R() * 7 : 34 + R() * 12; return [50 + Math.cos(a) * r, 50 + Math.sin(a) * r]; }), m = (a, b) => `${(a[0] + b[0]) / 2} ${(a[1] + b[1]) / 2}`;
    let d = `M${m(P[n - 1], P[0])}`, o = ''; P.forEach((p, i) => { d += `Q${p[0]} ${p[1]} ${m(p, P[(i + 1) % n])}`; });
    for (let i = 0; i < 6; i++) { const a = R() * 6.283, r = 42 + R() * 9; o += `<circle cx="${50 + Math.cos(a) * r}" cy="${50 + Math.sin(a) * r}" r="${1.2 + R() * 3.4}"/>`; }
    for (let i = 0; i < 3; i++) { const x = 32 + R() * 36, y = 72 + R() * 20; o += `<path d="M${x} 50V${y}" stroke="#1b0b36" stroke-width="${2.4 + R() * 2}" stroke-linecap="round"/><circle cx="${x}" cy="${y}" r="${2.6 + R() * 1.3}"/>`; }   // 往下流的
    return svg(100, 100, `<g fill="#1b0b36">${o}<path d="${d}" stroke="#5f3aa8" stroke-width="1.3"/><path d="${d}" transform="translate(7 6.500) scale(.86)" fill="#2a1450"/></g><path d="M34 40c1-7 6-12 13-13" fill="none" stroke="#b79af0" stroke-width="3" stroke-linecap="round" opacity=".7"/><circle cx="54" cy="27.500" r="1.700" fill="#b79af0" opacity=".7"/>`);
  };

  const HEAT = ['#bff5ea', '#bff5ea', '#8ff5e4', '#a8f08a', '#ffe06a', '#ffb93a', '#ff9147', '#ff7469', '#ff7fc0'];   // 連擊倍率越高顏色越熱
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const pic = (s, cls) => { const t = document.createElement('template'); t.innerHTML = s; if (cls) t.content.firstChild.setAttribute('class', cls); return t.content.firstChild; };
  const again = (el, cls) => { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };   // 同一個動畫重播一次
  const motif = z => svg(72, 56, `<g fill="none" stroke-linecap="round" stroke-linejoin="round">${MOTIF[z.id] || MOTIF.reef}</g>`);
  const tell = (el, text) => { el.setAttribute('role', 'img'); el.setAttribute('aria-label', text); el.removeAttribute('aria-hidden'); return el; };   // 畫面上只有圖，讀螢幕的人聽得到完整的話
  // 一個目標：圖示＋數字，達成的變金色
  const goal = (g, got) => { const li = mk('li', got ? 'got' : ''), t = mk('span'); t.append(pic(KI[g.k] || KI.finish)); if (g.n) t.append(mk('b', '', (g.k === 'mult' ? '×' : '') + g.n)); li.append(tell(t, G.goalText(g) + (got ? '，已達成' : ''))); return li; };
  const coin = n => { const p = mk('span', 'pearl'); p.append(pic(ICON.pearl), n); return p; };
  const name2 = s => s.daily ? [pic(KI.dailies), mk('span', '', G.ZONES[s.zone].name)] : [mk('b', '', s.id), mk('span', '', s.name)];   // 關卡的稱呼
  const trio = a => [0, 1, 2].map(i => a && a[i] ? ICON.star : ICON.hole).join('');

  // 手勢示意：手指往某個方向滑
  const swipe = dir => {
    const a = { left: 180, right: 0, up: -90, down: 90 }[dir];
    return `<span class="swipe">${svg(52, 46, `<g transform="rotate(${a} 26 23)"><path d="M6 23h34M31 12l12 11-12 11" fill="none" stroke="#ec471b" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></g><circle cx="${{ left: 40, right: 12, up: 26, down: 26 }[dir]}" cy="${{ left: 23, right: 23, up: 36, down: 10 }[dir]}" r="9" fill="#05343f"/>`)}</span>`;
  };

  /* 結算的演出：一步一步排好時間，skip() 把剩下的立刻做到最後的樣子。
     每一步是 [等幾毫秒, 做什麼(快轉嗎)] */
  class Show {
    play(steps) { this.stop(); this.q = steps; this.next(); }
    next() { clearTimeout(this.t); if (this.q && this.q.length) this.t = setTimeout(() => { const s = this.q.shift(); s[1](false); this.next(); }, this.q[0][0]); }
    stop() { clearTimeout(this.t); cancelAnimationFrame(this.raf); this.q = this.end = null; }
    skip() { clearTimeout(this.t); cancelAnimationFrame(this.raf); const e = this.end, q = this.q || []; this.end = null; this.q = []; if (e) e(); for (const s of q) s[1](true); }
    // 數字從 0 跳到 n
    count(n, ms, draw, tick) {
      if (calm.matches || !n) return draw(n);
      const t0 = performance.now(); let last = 0; this.end = () => draw(n);
      const f = now => {
        const k = Math.min(1, Math.max(0, now - t0) / ms); draw(Math.round(n * (1 - (1 - k) ** 3)));
        if (k >= 1) { this.end = null; return; } if (now - last > 55) { last = now; tick(k); } this.raf = requestAnimationFrame(f);
      };
      this.raf = requestAnimationFrame(f);
    }
  }

  G.UI = class {
    constructor(on = {}) {
      this.on = on; this.name = 'load'; this.icons = {}; this.last = {}; this.p = 0; this.at = null; this.act = new Show();
      this.save = { pearls: 0, owned: ['teapot'], sel: 'teapot', muted: false, stars: {}, bestStage: {}, missions: [], up: {}, gift: null, next: G.STAGES[0].id, open: 0 };
      this.app = $('app');
      const call = this.call = (k, ...a) => { if (this.on[k]) this.on[k](...a); };
      // 只有按鈕所在的畫面正開著才算數，避免跟鍵盤操作重複觸發
      // 結算剛跳出來的那一瞬間不收點擊，免得還在拚命滑就按到
      const bind = (id, scr, fn) => $(id).addEventListener('click', () => { if (this.name !== scr || performance.now() < this.armed) return; call('click'); fn(); });
      bind('b-start', 'title', () => call('start')); bind('b-shop', 'title', () => call('shop')); bind('b-map', 'title', () => call('map')); bind('b-quest', 'title', () => call('quest')); bind('b-endless', 'title', () => call('endless'));
      bind('b-gift', 'title', () => this.claim());
      bind('b-pause', 'run', () => call('pause'));
      bind('b-resume', 'pause', () => call('resume')); bind('b-redo', 'pause', () => call('again')); bind('b-home1', 'pause', () => call('home'));
      bind('b-again', 'over', () => call('again')); bind('b-shop2', 'over', () => call('shop')); bind('b-home2', 'over', () => call(this.overAt ? 'map' : 'home'));
      bind('b-next', 'win', () => call('next')); bind('b-again2', 'win', () => call('again')); bind('b-map2', 'win', () => call('map'));
      for (const n of ['win', 'over']) bind(n[0] + '-wish', n, () => { const w = this.want; call('shop'); if (w) this.showIn(w); });
      bind('b-close', 'shop', () => call('closeShop')); bind('b-back1', 'map', () => call('back')); bind('b-back2', 'quest', () => call('back')); bind('b-play', 'map', () => this.go()); bind('b-daily', 'map', () => call('daily'));
      this.mutes = [...document.querySelectorAll('.mute')];
      for (const b of this.mutes) b.addEventListener('click', () => { this.setMuted(!this.save.muted); call('mute', this.save.muted); call('click'); });

      for (const k of document.querySelectorAll('[data-i]')) if (k.tagName === 'KBD') k.innerHTML = ICON[k.dataset.i]; else k.replaceWith(pic(ICON[k.dataset.i]));
      for (const p of document.querySelectorAll('.pi')) p.replaceWith(pic(ICON.pearl));
      for (const p of document.querySelectorAll('.si')) p.replaceWith(pic(ICON.star));
      for (const [id, i] of Object.entries({ 'b-pause': 'pause', 'b-close': 'close', 'b-back1': 'left', 'b-back2': 'close', 'b-share': 'share', 'b-again': 'redo', 'b-again2': 'redo', 'b-map2': 'map', 'b-redo': 'redo', 'b-home1': 'home' })) $(id).innerHTML = ICON[i]; $('b-resume').innerHTML = KI.play;
      for (const id of ['w-badge', 'badge', 'rec-run']) $(id).prepend(pic(KI.best)); $('gauge').prepend(pic(POW.fever));
      $('chase').append(pic(ICON.wave, 'wave'), pic(ICON.crab, 'crab')); $('trip').append(pic(ICON.flag, 'flag'), pic(ICON.wave, 'wave'), pic(ICON.crab, 'crab')); $('hpbar').prepend(pic(OCTO())); $('hunt').append(pic(ICON.crab, 'crab'), pic(KI.caught, 'thief'));
      BLOT.forEach(([x, y, z, a], i) => { const e = mk('span'); e.style.cssText = `left:${x}%;top:${y}%;--z:${z};--a:${a}`; e.innerHTML = blot(i * 37 + 5); $('ink').append(e); });
      document.querySelector('#o-togo .way').append(pic(ICON.flag, 'flag'), pic(ICON.crab));
      $('letters').append(...G.WORD.map(c => mk('i', '', c)));
      this.screens = ['title', 'map', 'run', 'pause', 'win', 'over', 'shop', 'quest'].map(n => [n, $('s-' + n)]);
      for (const t of document.querySelectorAll('[role=tab]')) t.setAttribute('aria-controls', t.dataset.tab), t.addEventListener('click', () => { call('click'); this.tab(t); });
      this.buildShop(); this.buildMap(); this.buildQuest(); this.buildTips();
      // 結算畫面點空白處：快轉到底
      for (const n of ['win', 'over']) $('s-' + n).addEventListener('click', e => { if (this.name === n && performance.now() > this.armed && !e.target.closest('button')) this.act.skip(); });

      // 說明文字跟著玩家實際用的裝置走
      addEventListener('pointerdown', e => { this.keys = false; this.app.dataset.input = e.pointerType === 'mouse' ? 'key' : 'touch'; }, true);
      addEventListener('keydown', e => { this.keys = true; this.app.dataset.input = 'key'; this.key(e); }, true);
      this.setMuted(false); this.setSave(this.save); this.show('load');
    }

    show(name) {
      const was = this.name; this.name = name; this.app.dataset.screen = name;
      if (was !== name) this.armed = was === 'run' ? performance.now() + ({ over: 500, win: 250 }[name] || 0) : 0;
      for (const [n, el] of this.screens) el.inert = n !== (name === 'load' ? 'title' : name);
      if (name === 'run') {
        if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
        this.act.stop(); if (was !== 'pause') { this.last = {}; this.hint(null); this.intro(null); this.wipe(); } return;
      }
      if (was === name) return;
      if (name === 'map') this.openMap(was);
      // 從別的畫面回來時焦點回到原本的按鈕；結算晚半秒才給焦點，死前連按的空白鍵不會直接重來
      const f = name === 'title' && { shop: 'b-shop', map: 'b-map', quest: 'b-quest' }[was] || name === 'over' && { shop: 'b-shop2', map: 'b-home2' }[was] || name === 'win' && was === 'shop' && !$('w-wish').hidden && 'w-wish'
        || { title: 'b-start', pause: 'b-resume', win: 'b-next', over: 'b-again', shop: 'b-close', quest: 'b-back2' }[name];
      clearTimeout(this.focusT);
      if (f) this.focusT = setTimeout(() => { if (this.name === name) $(f).focus({ preventScroll: true, focusVisible: !!this.keys }); }, was === 'run' ? { over: 500, win: 250 }[name] || 0 : 0);
    }

    /* 地圖、任務、過關畫面的按鍵（其他畫面在 main.js）。處理掉的就不再往下傳 */
    key(e) {
      const el = document.activeElement; if (e.metaKey || e.ctrlKey || e.altKey || el && el !== document.body && !this.app.contains(el)) return;
      if (el && el.getAttribute('role') === 'tab' && /^Arrow(Left|Right)$/.test(e.code)) { const t = e.code === 'ArrowLeft' ? el.previousElementSibling : el.nextElementSibling; e.preventDefault(); e.stopPropagation(); if (t) { this.tab(t); t.focus(); } return; }
      if (!['map', 'quest', 'win'].includes(this.name)) return;
      const k = e.code, ok = k === 'Enter' || k === 'Space', btn = el && el.tagName === 'BUTTON' && !el.classList.contains('node'); let act;
      if (k === 'Escape') act = () => { this.call('click'); this.call(this.name === 'win' ? 'map' : 'back'); };
      else if (this.name === 'win') { if (ok && !btn) act = () => { if (performance.now() > this.armed) { this.call('click'); this.call('next'); } }; }
      else if (this.name === 'map') {
        const s = G.STAGES[this.sel], rev = s.ch % 2 ? -1 : 1, d = { ArrowLeft: -rev, KeyA: -rev, ArrowRight: rev, KeyD: rev }[k], v = { ArrowUp: 1, KeyW: 1, ArrowDown: -1, KeyS: -1 }[k];
        if (d) act = () => { const t = G.STAGES[s.idx + d]; if (t && t.ch === s.ch) this.pick(t.idx, true); };
        else if (v) act = () => { const t = G.STAGES.find(q => q.ch === s.ch + v && q.n === 6 - s.n) || G.STAGES[s.idx]; this.pick(t.idx, true); };   // 路是來回彎的，正上方是下一章的 6 − n
        else if (ok && !btn) act = () => this.go();
      }
      if (!act) return; e.preventDefault(); e.stopPropagation(); if (!e.repeat || k.startsWith('Arrow')) act();
    }

    // 前三分之一是下載程式，之後是主程式在畫貼圖、蓋場景
    load(p) { this.p = Math.max(this.p, Math.min(1, p)); this.app.style.setProperty('--p', .34 + this.p * .66); }
    fail(msg) { this.show('load'); $('loading').className = 'bad'; $('loadmsg').textContent = msg; }

    /* 殼的圖：有 3D 縮圖就用，沒有就用替代圖 */
    art(type) {
      if (this.icons[type]) { const i = new Image(); i.src = this.icons[type]; i.alt = ''; i.draggable = false; return i; }
      return pic(ART[type] || ART.teapot);
    }
    setIcons(map) { this.icons = { ...this.icons, ...map }; for (const t in G.SHELLS) this.cards[t].art.replaceChildren(this.art(t)); for (const id of ['sel-art', 'sel-art2']) $(id).replaceChildren(this.art(this.save.sel)); this.last.shell = undefined; }

    /* ───────── 殼鋪 ───────── */
    buildShop() {
      this.cards = {};
      for (const [type, s] of Object.entries(G.SHELLS)) {
        const li = mk('li'), art = mk('span', 'art'), btn = mk('button', 'btn'); btn.id = 'shell-' + type;
        art.append(this.art(type)); li.append(art, pic(svg(32, 32, ABLE[type] || ''), 'able'), mk('h3', '', s.name), btn); $('shells').append(li);
        btn.addEventListener('click', () => {
          if (this.name !== 'shop') return;
          const own = this.save.owned.includes(type);
          if (own && this.save.sel === type) return;
          if (!own && this.save.pearls < s.price) { again(btn, 'shake'); return; }
          this.call('click'); this.call(own ? 'pick' : 'buy', type);
        });
        this.cards[type] = { li, art, btn };
      }
      this.extra = { pet: this.buildExtra('pet', G.PETS, PET), hat: this.buildExtra('hat', G.HATS, HAT) };
    }
    // 分頁：data-tab 是要打開的那一塊
    tab(t) {
      for (const b of t.parentNode.children) { const on = b === t; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; const box = $(b.dataset.tab); box.hidden = !on; if (on) box.scrollTop = 0; }
    }
    // 夥伴一次帶一隻、帽子一次戴一頂；再按一次就收起來
    buildExtra(kind, src, art) {
      const out = {};
      for (const [k, s] of Object.entries(src)) {
        const li = mk('li'), art_ = mk('span', 'art'), btn = mk('button', 'btn'); btn.id = `${kind}-${k}`; art_.innerHTML = svg(64, 64, art[k] || '');
        li.append(art_); if (ABLE[k]) li.append(pic(svg(32, 32, ABLE[k]), 'able')); li.append(mk('h3', '', s.name), btn); $(kind + 's').append(li);
        btn.addEventListener('click', () => {
          if (this.name !== 'shop') return; const v = this.save, up = kind === 'pet' ? 'Pet' : 'Hat';
          if (this.owns(kind, k)) { this.call('click'); this.call('pick' + up, v[kind] === k ? null : k); } else if (s.stars || v.pearls < s.price) again(btn, 'shake'); else { this.call('click'); this.call('buy' + up, k); }
        });
        out[k] = { li, btn, s };
      }
      return out;
    }
    owns(kind, k) { return kind === 'hat' && G.HATS[k].stars ? this.save.starCount >= G.HATS[k].stars : (this.save[kind + 's'] || []).includes(k); }
    drawExtra() {
      const v = this.save;
      for (const kind of ['pet', 'hat']) for (const [k, { li, btn, s }] of Object.entries(this.extra[kind])) {
        const own = this.owns(kind, k), sel = v[kind] === k, no = !own && (s.stars ? true : v.pearls < s.price); li.className = sel ? 'sel' : no ? 'lock' : '';
        if (own) this.wear(btn, sel); else if (s.stars) { btn.className = 'btn poor'; btn.innerHTML = ICON.star; btn.append(s.stars); } else this.price(btn, s.price);
        btn.setAttribute('aria-disabled', no); btn.setAttribute('aria-label', `${s.name}，${s.desc || ''}${own ? sel ? '正帶著，再按一次收起來' : '換上' : s.stars ? `要 ${s.stars} 顆星` : `要 ${s.price} 顆珍珠`}`);
      }
    }
    // 價錢按鈕：買得起是橘色，買不起是暗的。擁有的像單選鈕：空圈可以換，打勾是正在用
    price(btn, cost) { btn.className = 'btn' + (cost > this.save.pearls ? ' poor' : ' go'); btn.innerHTML = ICON.pearl; btn.append(num(cost)); }
    wear(btn, on) { btn.className = 'btn wear' + (on ? ' on' : ''); btn.innerHTML = on ? ICON.tick : '<i></i>'; }

    /* 下一個快到手的東西：這一局剛好構到的優先，不然挑進度最滿的。gain 是這一局賺到的珍珠和星星 */
    wish(pearls = 0, stars = 0) {
      const v = this.save, L = [];
      for (const [tab, src, own] of [['shells', G.SHELLS, v.owned], ['pets', G.PETS, v.pets], ['hats', G.HATS, v.hats]]) for (const [k, s] of Object.entries(src)) if (s.stars ? s.stars > v.starCount - stars : !own.includes(k)) { const have = s.stars ? v.starCount : v.pearls, n = s.stars || s.price; L.push({ tab, k, s, n, star: !!s.stars, can: have >= n, was: Math.max(0, have - (s.stars ? stars : pearls)) / n, now: Math.min(1, have / n), left: n - have }); }
      return L.filter(w => w.can && w.was < 1).sort((a, b) => b.star - a.star || b.n - a.n)[0] || L.filter(w => !w.can).sort((a, b) => b.now - a.now)[0] || null;
    }
    face(w) { return w.tab === 'shells' ? this.art(w.k) : pic(svg(64, 64, (w.tab === 'pets' ? PET : HAT)[w.k])); }
    // 結算面板旁的小牌子：圈圈補滿了就是你的，按下去直接到殼鋪那一格
    drawWish(id, w, still) {
      const e = $(id); this.want = w; e.hidden = !w; if (!w) return; const ring = mk('span', 'ring'), art = mk('span', 'art'); art.append(this.face(w)); ring.append(art); e.className = 'wish' + (still ? ' in' : ''); e.style.setProperty('--wish', still ? w.now : w.was);
      e.replaceChildren(ring, w.can && w.star ? pic(ICON.tick) : w.star ? mk('b') : coin(num(w.can ? w.n : w.left))); if (w.star && !w.can) e.lastChild.append(pic(ICON.star), w.left); if (still && w.can) e.classList.add('can');
      e.setAttribute('aria-label', w.can ? w.star ? `拿到${w.s.name}了` : `買得起${w.s.name}了，${w.n} 顆珍珠` : `再 ${w.left} 顆${w.star ? '星' : '珍珠'}就有${w.s.name}`);
    }
    // 演出的一步：牌子彈出來，圈圈從開局前的進度長到現在
    wishStep(id, r) {
      const sum = (a, k) => (a || []).reduce((n, q) => n + (k === 'm' && !q.done ? 0 : q.pearls || q.prize || 0), 0), st = r.stage;
      this.drawWish(id, this.wish((r.pearls || 0) + (r.prize || 0) + sum(r.chests) + sum(r.missions, 'm') + sum(r.ach), st && !st.daily ? (r.stars || []).filter((b, i) => b && !(r.old || [])[i]).length : 0));
      return [160, () => { const e = $(id), w = this.want; if (!w) return; e.classList.add('in'); requestAnimationFrame(() => e.style.setProperty('--wish', w.now)); if (w.can) { clearTimeout(this.wishT); this.wishT = setTimeout(() => { e.classList.add('can'); if (this.name === 'win' || this.name === 'over') this.sfx('unlock'); }, calm.matches ? 0 : 750); } }];
    }
    // 打開殼鋪的那一頁，把那張卡捲出來晃一下
    showIn(w) {
      if (this.name !== 'shop') return; this.tab(document.querySelector(`[data-tab=${w.tab}]`)); const c = w.tab === 'shells' ? this.cards[w.k] : this.extra[w.tab.slice(0, -1)][w.k];
      c.li.scrollIntoView({ block: 'nearest' }); again(c.li, 'look'); clearTimeout(this.focusT); c.btn.focus({ preventScroll: true, focusVisible: !!this.keys });
    }

    /* ───────── 任務與升級 ───────── */
    // 標題畫面：每種道具做什麼。一排是撿的，一排是踩的，一排是有獎的；狂潮自己一行
    buildTips() {
      for (const [icon, text] of [[POW.magnet, '珍珠飛過來'], [POW.double, '分數兩倍'], [POW.bubble, '擋一次撞擊'], [POW.slow, '時間變慢'], [KI.springs, '彈上高空'], [KI.rush, '加速撞碎'], [POW.ride, '騎上去飛'], [KI.rails, '左右換軌'],
        [KI.words, '集字送大獎'], [ICON.chest, '過關開珍珠'], [KI.caught, '追上搶回來'], [KI.parries, '踩下去打王'], [POW.fever, '集滿一路撞碎']]) { const li = mk('li', '', text); li.prepend(pic(icon)); $('tips').append(li); }
    }
    buildQuest() {
      this.ups = {};
      for (const [key, u] of Object.entries(G.UPGRADES)) {
        const li = mk('li'), p = mk('span', 'pic'), lv = mk('div', 'lv'), btn = mk('button', 'btn'); btn.id = 'up-' + key;
        li.style.setProperty('--c', G.POWERS[key] ? G.POWERS[key].color : '#ff8a3c'); p.innerHTML = POW[key] || POW.fever; for (let i = 0; i < G.UP_MAX; i++) lv.append(mk('i'));
        li.append(p, lv, btn); $('q-ups').append(li);
        btn.addEventListener('click', () => {
          if (this.name !== 'quest') return; const n = this.save.up[key] || 0; if (n >= G.UP_MAX) return;
          if (this.save.pearls < G.upPrice(n)) again(btn, 'shake'); this.call('upgrade', key);
        });
        this.ups[key] = { lv, btn, n: undefined };
      }
    }
    drawQuest() {
      const v = this.save;
      $('q-mis').replaceChildren(...v.missions.map(m => {
        return this.quota(KI[m.key], '', m.have, m.n, m.prize, m.text);
      }));
      for (const [key, c] of Object.entries(this.ups)) {
        const n = Math.min(G.UP_MAX, v.up[key] || 0), u = G.UPGRADES[key], full = n >= G.UP_MAX, up = c.n !== undefined && n > c.n;
        [...c.lv.children].forEach((e, i) => { e.className = i < n ? up && i === n - 1 ? 'on new' : 'on' : ''; });
        c.n = n; if (full) { c.btn.className = 'btn on'; c.btn.innerHTML = ICON.tick; } else this.price(c.btn, G.upPrice(n));
        c.btn.setAttribute('aria-disabled', full || v.pearls < G.upPrice(n));
        c.btn.setAttribute('aria-label', full ? `${u.name}已經升滿` : `${u.name}升到第 ${n + 1} 級，要 ${G.upPrice(n)} 顆珍珠`);
      }
    }

    // 一列進度：圖示、名字（可省略）、進度條、做到多少、獎金
    quota(icon, name, have, n, prize, say, got) {
      const li = mk('li', got ? 'got' : ''), f = n >= 1e4 ? brief : num, p = mk('span', 'pic'), body = mk('div'), row = mk('div', 'way'), rail = mk('div', 'rail'); p.innerHTML = icon || ICON.star; if (got) p.append(pic(ICON.tick, 'ok'));
      if (name) body.append(mk('strong', '', name)); rail.append(mk('i')); rail.style.setProperty('--g', Math.min(1, have / n)); if (!got) { row.append(rail, mk('b', '', `${f(have)}／${f(n)}`)); body.append(row); }
      li.append(tell(p, say + (got ? '，已達成' : '')), body); if (!got) li.append(coin(num(prize))); return li;
    }
    // 成就：快完成的排前面，拿到的沉到最下面
    drawAch() {
      const v = this.save, L = G.ACHIEVE.map(a => ({ ...a, got: v.ach.includes(a.id), have: Math.min(a.n, Math.floor(v.total[a.key] || 0)) })).sort((a, b) => a.got - b.got || b.have / b.n - a.have / a.n);
      $('q-ach').replaceChildren(...L.map(a => this.quota(KI[a.key], a.name, a.have, a.n, a.prize, a.text, a.got)));
    }

    /* ───────── 關卡地圖：第一章在最底下，一路往上爬出海面 ───────── */
    buildMap() {
      this.nodes = []; this.chaps = [];
      const X = [11, 31, 50, 69, 89], Y = [67, 53, 67, 53, 62];
      G.CHAPTERS.forEach((c, i) => {
        const z = G.ZONES[c.zone], li = mk('li', 'chap'), box = mk('div', 'in'), h = mk('h3'), rev = i % 2, xs = rev ? [...X].reverse() : X, first = i === 0, last = i === G.CHAPTERS.length - 1;
        const shore = z.land && !(i && G.ZONES[G.CHAPTERS[i - 1].zone].land); li.classList.toggle('rev', !!rev); li.classList.toggle('land', !!z.land); li.classList.toggle('shore', !!shore); li.classList.toggle('last', !!z.land && last);
        for (const [k, v] of [['--a', z.top], ['--m', z.mid], ['--z', z.deep]]) li.style.setProperty(k, v);
        const cnt = mk('span', 'starn'); h.append(mk('small', '', c.n), c.name, cnt);
        box.append(pic(motif(z), 'motif'), h);
        // 路：從下面接上來，左右來回，再往上接到下一章。一小段一小段分開，沒走到的部分是暗的
        const seg = []; if (!first) seg.push(`M${xs[0]} ${shore ? 138 : 100}V${Y[0]}`);
        for (let j = 0; j < 4; j++) { const m = (xs[j] + xs[j + 1]) / 2; seg.push(`M${xs[j]} ${Y[j]}C${m} ${Y[j]} ${m} ${Y[j + 1]} ${xs[j + 1]} ${Y[j + 1]}`); }
        if (!last) seg.push(`M${xs[4]} ${Y[4]}V0`);
        const road = pic(`<svg class="road" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${['e', 'f', 'd'].map(k => seg.map(d => `<path class="${k}" d="${d}"/>`).join('')).join('')}</svg>`); box.append(road);
        G.STAGES.filter(s => s.ch === i).forEach((s, j) => {
          const b = mk('button', 'node'); b.style.setProperty('--x', xs[j] + '%'); b.style.setProperty('--y', Y[j] + '%'); b.tabIndex = -1; b.id = 'n-' + s.id;
          const disc = mk('span', 'disc'), tri = mk('span', 'trio'); b.append(disc, tri); box.append(b);
          b.addEventListener('click', () => { if (this.name !== 'map') return; if (this.sel === s.idx) this.go(); else { this.call('click'); this.pick(s.idx); } });
          this.nodes.push({ b, disc, tri, s });
        });
        li.append(box); $('chaps').append(li); this.chaps.push({ li, cnt, road, first });
      });
      this.hop = mk('span', 'hop'); this.hop.innerHTML = ICON.crab;
    }
    drawMap() {
      const v = this.save; let sum = 0; const per = this.chaps.map(() => 0);
      for (const { b, disc, tri, s } of this.nodes) {
        const got = v.stars[s.id] || [], n = got.filter(Boolean).length, shut = s.idx > v.open, now = v.next === s.id; sum += n; per[s.ch] += n;
        const state = shut ? 'shut' : now ? 'now' : n === 3 ? 'full' : 'done', key = state + n + got.map(Number); if (b.dataset.k === key) continue; b.dataset.k = key;
        b.className = `node ${state}${s.boss ? ' boss' : ''}${s.idx === this.sel ? ' sel' : ''}`;
        disc.innerHTML = s.boss ? OCTO(!shut && got[0]) : shut ? ICON.lock : s.n; tri.innerHTML = shut ? '' : trio(got);
        b.setAttribute('aria-label', `${s.id} ${s.name}，${shut ? '還沒解鎖' : now ? '下一關' : `拿到 ${n} 顆星`}`);
      }
      this.chaps.forEach((c, i) => {
        const all = G.STAGES.filter(s => s.ch === i), dim = all[0].idx > v.open; c.li.classList.toggle('dim', dim); c.cnt.innerHTML = dim ? '' : ICON.star; if (!dim) c.cnt.append(`${per[i]}／${all.length * 3}`);
        const n = c.road.children.length / 3, off = c.first ? 1 : 0;   // 第一章少了從下面接上來的那段
        [...c.road.children].forEach((p, k) => p.classList.toggle('off', all[0].idx + k % n + off > v.open));
      });
      $('m-stars').textContent = $('rec-stars').textContent = sum; this.starSum = sum;
      if (this.sel != null) this.pick(this.sel, false, true);
    }
    // 選一關：螃蟹跳過去，說明換成那一關；再點一次就開跑
    pick(i, focus, quiet) {
      const s = G.STAGES[i], v = this.save, N = this.nodes, was = N[this.sel], me = N[i]; if (!s) return; const got = v.stars[s.id] || [], shut = i > v.open;
      if (was) { was.b.classList.remove('sel'); was.b.tabIndex = -1; } this.sel = i; me.b.classList.add('sel'); me.b.tabIndex = 0;
      if (!quiet || !this.hop.parentNode) me.b.append(this.hop);
      if (focus) me.b.focus({ preventScroll: true }); if (!quiet) this.reveal(me.b);
      $('m-id').textContent = s.id; $('m-name').textContent = s.name; $('m-tag').replaceChildren(...s.mods.filter(m => m !== 'boss' && KI[m]).map(m => pic(KI[m])));
      $('m-goals').replaceChildren(...s.goals.map((g, j) => goal(g, got[j])));
      const z = G.ZONES[s.zone], art = $('m-pic'); if (art.dataset.k !== i + '' + got[0]) { art.dataset.k = i + '' + got[0]; art.style.background = z.land ? `linear-gradient(${z.skyA},${z.skyB} 56%,#f1cd8c 57%,#e5b56d)` : `linear-gradient(${z.top},${z.mid} 45%,${z.deep})`; art.innerHTML = s.boss ? OCTO(!shut && got[0]) : motif(z); }
      const best = v.bestStage[s.id], at = $('m-best'); if (best) { at.innerHTML = KI.best; at.append(num(best)); } else at.replaceChildren(coin('+' + s.prize)); tell(at, best ? `最高分 ${num(best)}` : `過關送 ${s.prize} 顆珍珠`);
      $('m-news').textContent = s.news; $('m-news').hidden = !!got[0] || !s.news;
      const b = $('b-play'); b.disabled = shut; b.innerHTML = shut ? ICON.lock : KI.play; if (shut) b.append(G.STAGES[v.open].id); b.setAttribute('aria-label', shut ? `先過 ${G.STAGES[v.open].id}` : `開跑 ${s.id} ${s.name}`);
    }
    // 整章捲到看得見的地方；mid 是直接捲到正中間（有 zoom 時 offsetTop 不可靠，用實際位置算）
    reveal(el, mid) {
      const L = $('m-list'), a = L.getBoundingClientRect(), b = el.closest('.chap').getBoundingClientRect(); let d = 0;
      if (mid) d = b.top + b.height / 2 - a.top - a.height / 2; else if (b.top < a.top) d = b.top - a.top; else if (b.bottom + 12 > a.bottom) d = b.bottom + 12 - a.bottom;
      if (d) L.scrollBy({ top: d, behavior: mid || calm.matches ? 'instant' : 'smooth' });
    }
    openMap(was) {
      const v = this.save, next = G.STAGES.findIndex(s => s.id === v.next), left = G.STAGES.findIndex(s => (v.stars[s.id] || []).filter(Boolean).length < 3);
      // 從結算過來就停在剛剛那一關附近；全破了就停在還缺星星的關卡
      const i = was !== 'title' && this.at != null && this.at <= v.open ? this.at : next >= 0 ? next : left >= 0 ? left : G.STAGES.length - 1;
      this.pick(i, false, true); this.nodes[i].b.append(this.hop); this.reveal(this.nodes[i].b, true);
      if (!calm.matches) { const L = $('m-list'), y = L.scrollTop; L.scrollTop = y + 90; L.scrollTo({ top: y, behavior: 'smooth' }); }
      setTimeout(() => { if (this.name === 'map') this.nodes[this.sel].b.focus({ preventScroll: true, focusVisible: !!this.keys }); });
    }
    go() { if (this.sel > this.save.open) { this.call('click'); again($('b-play'), 'shake'); return; } this.call('play', G.STAGES[this.sel].id); }

    /* ───────── 存檔有變：更新標題、殼鋪、任務、地圖 ───────── */
    setSave(s) {
      const v = this.save = { ...this.save, ...s }; for (const [k, d] of [['stars', {}], ['bestStage', {}], ['up', {}], ['missions', []], ['pets', []], ['hats', []], ['total', {}], ['ach', []], ['owned', ['teapot']]]) if (!v[k]) v[k] = d;
      if (v.next === undefined) v.next = G.STAGES[0].id; if (!(v.open >= 0)) v.open = 0;
      const set = (id, t) => { $(id).textContent = t; }, up = G.stage(v.next);
      for (const id of ['rec-pearls', 's-pearls', 'q-pearls']) set(id, num(v.pearls)); set('rec-score', num(v.best)); $('rec-run').hidden = !v.best; $('b-endless').setAttribute('aria-label', v.best ? `無盡模式，最高 ${num(v.best)} 分` : '無盡模式');
      v.starCount = G.starCount(v.stars); this.drawMap(); this.drawQuest(); this.drawAch(); this.drawExtra();
      // 每日挑戰放在地圖上；過了第一關才出現
      const d = v.daily, day = d && d.stage; $('b-daily').hidden = !day || v.open < 1; if (day) { const b = $('b-daily'), z = G.ZONES[day.zone]; b.classList.toggle('done', !!d.done); b.innerHTML = KI.dailies; b.append(mk('span', '', z.name), d.done ? pic(ICON.tick) : coin('+' + day.prize)); b.setAttribute('aria-label', `每日挑戰，${z.name}，${d.done ? '今天過關了' : `過關送 ${day.prize} 顆珍珠`}`); }
      $('b-map').classList.toggle('dot', !!day && !d.done && v.open >= 1);
      const hat = Object.entries(G.HATS).filter(([, h]) => h.stars > v.starCount).sort((a, b) => a[1].stars - b[1].stars)[0], lane = $('rec-hat'); lane.hidden = !hat;
      if (hat) { const [k, h] = hat, from = Math.max(0, ...Object.values(G.HATS).map(q => q.stars <= v.starCount ? q.stars : 0)); lane.style.setProperty('--g', (v.starCount - from) / (h.stars - from)); if (lane.dataset.k !== k) { lane.dataset.k = k; lane.lastChild.remove(); lane.append(pic(svg(64, 64, HAT[k]))); } tell(lane, `再 ${h.stars - v.starCount} 顆星送${h.name}`); }
      for (const n of ['win', 'over']) if (this.want && $(n[0] + '-wish').classList.contains('in')) this.drawWish(n[0] + '-wish', this.wish(), true);
      const seen = v.runs > 0 || this.starSum > 0; $('record').hidden = !seen; for (const k of document.querySelectorAll('#menu .keys')) k.hidden = seen;   // 操作說明只給第一次玩的人看
      if (up) $('next-at').textContent = up.id; else $('next-at').innerHTML = ICON.loop; $('b-start').setAttribute('aria-label', up ? `開跑 ${up.id} ${up.name}` : '開跑，無盡模式');
      const g = v.gift; $('b-gift').hidden = !g; if (g) { $('b-gift').innerHTML = ICON.gift; $('b-gift').append(`+${num(g.pearls)}`); $('b-gift').setAttribute('aria-label', `領今天的禮物，${g.pearls} 顆珍珠，連續第 ${g.day} 天`); }
      for (const id of ['sel-art', 'sel-art2']) $(id).replaceChildren(this.art(v.sel)); this.setMuted(!!v.muted);
      for (const [type, c] of Object.entries(this.cards)) {
        const own = v.owned.includes(type), sel = v.sel === type, info = G.SHELLS[type], short = info.price - v.pearls;
        c.li.className = sel ? 'sel' : !own && short > 0 ? 'lock' : '';
        if (own) this.wear(c.btn, sel); else this.price(c.btn, info.price);
        c.btn.setAttribute('aria-disabled', sel || (!own && short > 0));
        c.btn.setAttribute('aria-label', `${info.name}，${info.desc}${sel ? '正背著' : own ? '換上' : `要 ${info.price} 顆珍珠`}`);
      }
      // 小黃點：有買得起的東西
      $('b-shop').classList.toggle('dot', [[G.SHELLS, v.owned], [G.PETS, v.pets], [G.HATS, v.hats]].some(([src, own]) => Object.entries(src).some(([t, i]) => i.price && !own.includes(t) && i.price <= v.pearls)));
      $('b-quest').classList.toggle('dot', Object.keys(G.UPGRADES).some(k => (v.up[k] || 0) < G.UP_MAX && G.upPrice(v.up[k] || 0) <= v.pearls));
    }
    setMuted(m) { this.save.muted = m; for (const b of this.mutes) { b.innerHTML = m ? ICON.muted : ICON.sound; b.setAttribute('aria-label', m ? '開啟聲音' : '關閉聲音'); } }
    // 每日禮物：領完就收起來，角落的珍珠彈一下
    claim() { const g = this.save.gift; if (!g) return; this.call('claim'); again($('purse0'), 'pop'); $('purse0').addEventListener('animationend', () => $('purse0').classList.remove('pop'), { once: true }); if ($('b-gift').hidden) $('b-start').focus({ preventScroll: true, focusVisible: !!this.keys }); }

    /* ───────── 遊戲中：每格都會呼叫，只有變了才動 DOM ───────── */
    hud(h) {
      const L = this.last, set = (k, v, fn) => { if (L[k] !== v) { const old = L[k]; L[k] = v; fn(v, old); } };
      const goal = h.goal, boss = h.boss;
      set('mode', goal ? 'stage' : boss ? 'boss' : 'endless', v => { $('s-run').dataset.mode = v; $('dist').hidden = v !== 'endless'; $('trip').hidden = v !== 'stage'; $('hpbar').hidden = v !== 'boss'; });
      set('score', Math.floor(h.score), v => { $('score').textContent = num(v); });
      if (!goal && !boss) set('dist', Math.floor(h.dist), v => { $('dist').textContent = num(v) + ' m'; });   // 關卡看進度條、頭目看血條就好
      set('pearls', h.pearls, v => { $('pearls').textContent = num(v); });
      set('danger', Math.round((h.danger || 0) * 40) / 40, v => { for (const id of ['chase', 'trip']) { $(id).style.setProperty('--d', v); $(id).classList.toggle('hot', v > .5); } });
      if (goal) set('g', Math.round(Math.min(1, Math.max(0, goal.have / goal.len)) * 250) / 250, v => { $('trip').style.setProperty('--g', v); $('trip').classList.toggle('close', v > .85); });
      if (boss) set('hpB', boss.hp + '/' + boss.max, (v, old) => {
        const c = $('hpbar').lastChild; while (c.children.length < boss.max) c.append(mk('i')); while (c.children.length > boss.max) c.lastChild.remove();
        [...c.children].forEach((e, i) => { const on = i < boss.hp; e.className = on ? 'on' : old && i === boss.hp ? 'lost' : ''; }); if (old && boss.hp < parseInt(old)) again($('hpbar'), 'hit');
      });
      // 連擊、狂潮
      const m = h.mult || 1, more = Math.round((h.rate || m) / m), fever = h.fever || 0;
      set('mult', m, (v, old) => {
        const c = $('combo'); c.classList.toggle('off', v < 2); if (v < 2) return; c.style.setProperty('--c', HEAT[Math.min(8, v)]); c.firstChild.textContent = '×' + v;
        if (old !== undefined && v > old && !calm.matches) c.firstChild.animate([{ transform: 'scale(2) rotate(-12deg)' }, { transform: 'scale(.88)', offset: .55 }, { transform: 'none' }], { duration: 340, easing: 'ease-out' });
      });
      set('more', more > 1 ? more : 0, v => { const e = $('combo').lastChild; e.hidden = !v; e.textContent = '×' + v; });
      if (m > 1) set('chain', Math.round((h.chain || 0) * 40) / 40, v => { $('combo').style.setProperty('--k', v); $('combo').classList.toggle('last', v < .3); });
      set('fevered', fever > 0, v => { $('gauge').classList.toggle('on', v); });
      const g = fever > 0 ? fever : h.gauge || 0; set('gauge', Math.round(g * 60) / 60, v => { $('gauge').style.setProperty('--k', v); });
      set('nearly', fever <= 0 && g >= .8, v => { $('gauge').classList.toggle('near', v); });
      // 墨漬：章魚王一噴就整片糊上來，左右甩會抖掉一些
      set('ink', Math.round((h.ink || 0) * 40) / 40, (v, old) => {
        const e = $('ink'); e.hidden = !v; e.style.setProperty('--ink', v); if (!v || calm.matches) return;
        if (v > (old || 0) + .3) [...e.children].forEach(b => { b.style.setProperty('--r', (Math.random() * 60 - 30) + 'deg'); b.firstChild.animate([{ transform: 'scale(.1)', opacity: 0 }, { transform: 'scale(1.16)', opacity: 1, offset: .55 }, { transform: 'none' }], { duration: 260 + Math.random() * 160, delay: Math.random() * 140, fill: 'backwards', easing: 'ease-out' }); });
        else if (old - v > .1) { this.flick = -(this.flick || 1); e.animate([{ transform: 'none' }, { transform: `translateX(${this.flick * 26}px) skewX(${this.flick * -4}deg)`, offset: .35 }, { transform: 'none' }], { duration: 240, easing: 'ease-out' }); }
      });
      // 追小偷：螃蟹往牠靠近，底下的線是剩下的時間
      const T = h.thief; set('hunt', !!T, v => {
        const e = $('hunt'); clearTimeout(this.huntT); if (v) { e.className = ''; e.hidden = false; return; } if (e.hidden) return; e.className = L.huntK > .85 && L.huntT > 0 ? 'got' : 'gone'; this.huntT = setTimeout(() => { e.hidden = true; }, 620); L.huntK = L.huntT = undefined;
      });
      if (T) { set('huntK', Math.round(T.k * 60) / 60, v => { $('hunt').style.setProperty('--k', v); $('hunt').classList.toggle('near', v > .72); }); set('huntT', Math.round(T.t * 100) / 100, v => { $('hunt').style.setProperty('--left', v); $('hunt').classList.toggle('late', v < .3); }); }
      // 衝線或倒下之後不會再有新的一格，墨漬和追逐條要自己收掉（暫停時留著）
      clearTimeout(this.idleT); if (h.ink || T) { this.idleT = setTimeout(() => { if (this.name === 'pause') return; $('ink').style.setProperty('--ink', 0); $('hunt').hidden = true; L.ink = L.hunt = undefined; }, 250); }
      // 道具剩餘時間
      const P = h.ride > 0 ? [{ type: 'ride', k: h.ride }, ...h.pows || []] : h.pows || [], box = $('pows'); set('pows', P.map(p => p.type).join(), () => {
        const old = L.powEl || {}, now = L.powEl = {};
        for (const p of P) { let e = old[p.type]; if (!e) { e = mk('span', 'pow'); e.style.setProperty('--c', G.POWERS[p.type] ? G.POWERS[p.type].color : '#8fd0ff'); const i = mk('i'); i.innerHTML = POW[p.type] || ''; e.append(i); } now[p.type] = e; }
        box.replaceChildren(...Object.values(now));
      });
      for (const p of P) set('pow-' + p.type, Math.round(p.k * 50) / 50, v => { const e = L.powEl[p.type]; if (!e) return; e.style.setProperty('--k', v); e.classList.toggle('low', v < .25); });
      // 集字、寶箱
      const W = h.letters; set('word', W ? W.map(Number).join('') : '', (v, old) => { $('letters').hidden = !v; [...$('letters').children].forEach((e, i) => { const on = v[i] === '1'; e.className = on ? old && old[i] === '0' ? 'on new' : 'on' : ''; }); });
      set('chests', h.chests || 0, (v, old) => { const e = $('chests'); e.hidden = !v; if (!v) return; e.innerHTML = ICON.chest; e.append('×' + v); if (old !== undefined) again(e, 'pop'); });
      set('shell', h.shell || 'bare', v => {
        const chip = $('chip'), s = G.SHELLS[v]; chip.className = s ? '' : 'bare'; $('chip-art').replaceChildren(s ? this.art(v) : pic(ICON.crab)); $('chip-x').hidden = !!s; tell(chip, s ? `${s.name}，${s.tag}` : '沒有殼，分數兩倍');   // 光溜溜時分數兩倍
        $('pips').style.display = v === 'bell' ? '' : 'none'; $('fuel').style.display = 'none'; L.hp = L.fuel = undefined;
        if (s) again(chip, 'pop');
      });
      if (h.shell === 'bell') set('hp', h.hp, v => { [...$('pips').children].forEach((e, i) => e.classList.toggle('on', i < v)); });
      if (h.shell === 'can') set('fuel', Math.round((h.dash || 0) * 60) / 60, v => {
        const f = $('fuel'); f.style.display = v > 0 ? '' : 'none'; f.firstChild.style.transform = `scaleX(${v})`;
      });
    }

    toast(title, sub) {
      const t = $('toast'); t.children[0].textContent = title; t.children[1].textContent = sub || '';
      t.classList.add('on'); clearTimeout(this.toastT); this.toastT = setTimeout(() => t.classList.remove('on'), 2200);
    }
    pop(text, kind = 'info') {
      const box = $('pops'), s = document.createElement('span'), hold = .35 + .1 * text.length; s.className = kind; s.textContent = text; s.style.setProperty('--hold', hold + 's');
      while (box.children.length > (['toast', 'bang', 'intro'].some(i => $(i).classList.contains('on')) ? 0 : 2)) box.firstChild.remove();
      for (const [i, e] of [...box.children].reverse().entries()) e.style.bottom = (i + 1) * 1.15 + 'em';
      box.append(s); setTimeout(() => s.remove(), hold * 1000 + 350);
    }
    // 分數飛字：左右輪流從螃蟹身邊往上飄，最多六個
    gain(text, kind = '') {
      const box = $('gains'), s = mk('span', kind, text), n = this.gainN = (this.gainN || 0) + 1, side = n % 2 ? 1 : -1; s.style.setProperty('--x', `calc(${side} * (4.5em + ${n * 7 % 5 * .22}em))`); s.style.top = -(n * 3 % 4) * .55 + 'em';
      while (box.children.length > 5) box.firstChild.remove(); box.append(s); setTimeout(() => s.remove(), 850);
    }
    // 畫面上方的大字慶祝：一個字一個字砸下來
    bang(text, sub = '', kind = 'goal') {
      if (kind === 'combo' && /^on (?!combo)/.test($('bang').className) || kind === 'combo' && $('intro').className) return;   // 連擊不搶大事的位置
      const el = $('bang'), b = mk('b'), pops = $('pops'); let n = 0; this.intro(null); while (pops.children.length > 1) pops.firstChild.remove();
      [...text].forEach((c, i) => { const s = mk('i', '', c); s.style.setProperty('--i', i); b.append(s); n += c.charCodeAt(0) < 256 ? .62 : 1; });
      el.className = 'on ' + kind; b.style.setProperty('--n', Math.max(2, n)); el.style.setProperty('--c', kind === 'combo' ? HEAT[Math.min(8, parseInt(text.slice(1)) || 5)] : '');
      el.replaceChildren(pic(ICON.rays), b); if (sub) el.append(mk('span', '', sub));
      clearTimeout(this.bangT); this.bangT = setTimeout(() => { el.classList.add('bye'); this.bangT = setTimeout(() => { el.className = ''; el.replaceChildren(); }, 260); }, kind === 'combo' ? 620 : 1350);
    }
    flash(color = '#fff') {
      const f = $('flash'); f.style.background = color; if (calm.matches || !f.animate) return; if (this.flashA) this.flashA.cancel(); this.flashA = f.animate([{ opacity: .42 }, { opacity: 0 }], { duration: 380, easing: 'ease-out' });
    }
    // 珍珠進袋：數字彈一下，一次很多顆時旁邊冒出加了多少
    purse(n = 1) {
      const p = $('purse').firstChild, now = performance.now();
      if (n >= 5) { const o = p.querySelector('em'), sum = n + (o ? o.n : 0); if (o) o.remove(); const e = mk('em', 'out', '+' + sum); e.n = sum; p.append(e); setTimeout(() => e.remove(), 800); }   // 接連進帳就加在一起
      if (calm.matches || !p.animate || n < 5 && now - (this.purseAt || 0) < 70) return; this.purseAt = now; if (this.purseA) this.purseA.cancel();
      this.purseA = p.animate([{ transform: `scale(${n >= 5 ? 1.4 : 1.16})` }, { transform: 'none' }], { duration: n >= 5 ? 320 : 150, easing: 'ease-out' });
    }
    // 開場卡：第幾關、三個目標、新玩法
    intro(s) {
      const el = $('intro'); clearTimeout(this.introT); if (!s) { el.className = ''; return; }
      const hd = mk('div', 'hd'), ul = mk('ul', 'goals'), got = this.save.stars[s.id] || []; if (s.boss) hd.append(pic(OCTO())); hd.append(...name2(s));
      ul.append(...s.goals.map((g, i) => goal(g, got[i]))); el.replaceChildren(hd, ul); if (s.news && !got[0]) el.append(mk('p', '', s.news));
      $('s-run').style.setProperty('--ib', el.offsetTop + el.offsetHeight + 'px'); while ($('pops').children.length > 1) $('pops').firstChild.remove();   // 提示字排到卡片下面
      el.className = 'on'; this.introT = setTimeout(() => { el.className = ''; }, 2400);
    }
    wipe() { for (const id of ['pops', 'gains', 'bang', 'w-paper']) $(id).replaceChildren(); $('toast').className = $('bang').className = ''; $('ink').hidden = $('hunt').hidden = true; clearTimeout(this.bangT); }

    hint(key, dirs = []) {
      const el = $('hint'), id = key + dirs; if (this.hintId === id) return; this.hintId = id;
      if (!key) { el.classList.remove('on'); return; }
      const turn = dirs.length > 1 ? ['left', 'right'] : [dirs[0] < 0 ? 'left' : 'right'], [keys, word] = { lane: [['left', 'right'], '換道'], jump: [['up'], '跳'], roll: [['down'], '滾'], turn: [turn, '轉彎'] }[key];
      el.innerHTML = `<span class="keyset k">${keys.map(k => `<kbd>${ICON[k]}</kbd>`).join('')}</span><span class="keyset t">${keys.map(swipe).join('')}</span>${word}`;
      el.classList.add('on');
    }

    /* ───────── 結算 ───────── */
    sfx(n, a) { this.call('sfx', n, a); }
    // 寶箱和任務（過關、失敗、無盡共用），回傳接在後面演的步驟
    bonus(id, r, onPearls) {
      const box = $(id), chs = box.firstElementChild, mis = box.lastElementChild, C = r.chests || [], M = r.missions || []; box.hidden = !C.length && !M.length; box.classList.toggle('b', !C.length); chs.className = 'chs' + (C.length > 5 ? ' many' : '');
      const show = b => { if (b.shown) return; b.shown = true; clearTimeout(b.t); const c = C[b.i]; b.className = `open ${c.kind || ''}`; b.innerHTML = ICON.chestopen; b.append(mk('b', '', '+' + c.pearls)); b.setAttribute('aria-label', `打開了，${c.pearls} 顆珍珠`); onPearls(c.pearls); };
      const open = (b, fast) => { if (fast) return show(b); if (b.shown || b.t) return; b.className = 'opening'; this.sfx('chestopen', C[b.i].kind); b.t = setTimeout(() => show(b), 500); };   // 音效在半秒後揭曉，動畫對齊它
      const btns = C.map((c, i) => { const b = mk('button'); b.i = i; b.innerHTML = ICON.chest; b.style.animationDelay = i * .12 + 's'; b.setAttribute('aria-label', '打開寶箱'); b.addEventListener('click', () => { if (b.t || b.shown) return; open(b); if (btns.every(q => q.t || q.shown)) hurry(); }); return b; });
      chs.replaceChildren(...btns);
      const bars = M.map(m => { const li = mk('li'), was = Math.min(1, m.was / m.n); li.style.setProperty('--a', was); li.style.setProperty('--p', was); li.append(mk('i'), mk('i'), tell(pic(KI[m.key] || ICON.star), m.text), mk('b', '', `${brief(m.was)}／${brief(m.n)}`)); return li; }); mis.replaceChildren(...bars);
      const S = this.act, hurry = () => { if (S.q && S.q.length) { S.q = S.q.filter(s => !s.chest); if (S.q[0]) S.q[0][0] = 1150; S.next(); } }, steps = [];
      C.forEach((c, i) => { const s = [i ? C.length > 4 ? 180 : 420 : 2000, fast => open(btns[i], fast)]; s.chest = true; steps.push(s); });   // 兩秒沒點就自己開
      if (C.length && M.length) steps.push([1250, () => box.classList.add('b')]);
      M.forEach((m, i) => steps.push([i ? 130 : 220, fast => {
        const li = bars[i], b = li.lastChild; li.style.setProperty('--p', Math.min(1, m.have / m.n)); b.textContent = `${brief(m.have)}／${brief(m.n)}`;
        if (m.done) { const fin = () => { if (li.classList.contains('done')) return; li.classList.add('done'); b.replaceChildren(coin('+' + m.prize)); onPearls(m.prize); }; if (fast) fin(); else setTimeout(() => { fin(); if (this.name !== 'run') this.sfx('mission'); }, 480); }
      }]));
      return steps;
    }

    // 達成的成就：卡片從旁邊滑進來，最多放三張
    ach(id, r, onPearls) {
      const A = r.ach || [], box = $(id); box.replaceChildren();
      return A.slice(0, 3).map((a, i) => [i ? 260 : 200, fast => {
        const e = mk('div', 'ach'); e.append(tell(pic(KI[a.key] || ICON.star), '成就達成'), mk('strong', '', a.name), coin('+' + num(a.prize))); box.append(e); if (!fast) this.sfx('ach'); onPearls(i === 2 ? A.slice(2).reduce((n, q) => n + q.prize, 0) : a.prize);
      }]);
    }

    win(r) {
      const s = r.stage || G.STAGES[0], got = r.stars || [], old = r.old || [], n = [0, 1, 2].filter(i => got[i]).length, last = !s.daily && s.idx === G.STAGES.length - 1, next = r.next, S = this.act, panel = $('s-win').lastElementChild; S.stop(); this.wipe();
      this.at = s.daily ? null : next && next.idx <= this.save.open ? next.idx : s.idx; panel.classList.remove('ready'); $('s-win').classList.toggle('gold', n === 3 || last);
      $('w-title').textContent = last ? '全部通關！' : s.id === '8-5' ? '跑出海面了！' : s.boss ? '章魚王倒下了！' : n === 3 ? '三星過關！' : '過關！';
      const at = $('w-stage'); at.className = ''; at.replaceChildren(name2(s)[0]);
      const li = s.goals.map((g, i) => { const e = mk('li', old[i] && !got[i] ? 'had' : ''), st = mk('span', 'st'); st.append(pic(ICON.rays, 'rays'), pic(ICON.hole), pic(ICON.star, 'hit')); e.append(st, ...goal(g).childNodes); return e; }); $('w-stars').replaceChildren(...li);
      $('w-score').textContent = '0'; $('w-badge').hidden = true; this.record('w-best', r);
      const add = this.tally('w-stats', r), more = this.bonus('w-bonus', r, add);
      const b = $('b-next'); b.innerHTML = next ? '' : s.daily ? ICON.home : ICON.loop; if (next) b.append(next.id, pic(ICON.right)); b.setAttribute('aria-label', next ? `下一關 ${next.id}` : s.daily ? '回標題' : '無盡模式');
      const steps = []; let k = 0;
      got.forEach((g, i) => { if (!g) return; const j = k++; steps.push([j ? 270 : 330, fast => { li[i].classList.add('on'); if (!fast) this.sfx('star', j); }]); });
      steps.push([240, fast => { const draw = v => { $('w-score').textContent = num(v); }; if (fast) draw(r.score); else S.count(r.score, 620, draw, k => this.sfx('count', k)); }]);
      steps.push([680, () => { if (r.isBest) { $('w-badge').hidden = false; $('w-badge').className = 'badge in'; } if (r.prize) add(r.prize); }]);
      // 第一次打倒頭目：預告下一個地方；最後一關報總星數
      const fresh = s.boss && got[0] && !old[0];
      if (fresh || last) steps.push([120, fast => { at.className = 'new'; at.innerHTML = last ? ICON.star : next ? motif(G.ZONES[next.zone]) : ''; at.append(last ? this.starSum : next ? G.ZONES[next.zone].name : ''); if (!fast) this.sfx('unlock'); }]);
      steps.push(...this.ach('w-ach', r, add), this.wishStep('w-wish', r), ...more, [120, () => panel.classList.add('ready')]);
      if (last || s.id === '8-5' && fresh) { this.paper(last ? 90 : 45); if (last) steps.splice(1, 0, [0, () => this.paper(60)]); } else if (n === 3) this.paper(22);
      this.show('win'); S.play(steps);
    }
    record(id, r) { const e = $(id); e.replaceChildren(); if (!r.isBest && r.best > r.score) { e.innerHTML = KI.best; e.append(num(r.best)); tell(e, `最高分 ${num(r.best)}`); } }
    // 三格數字。這一局賺到的珍珠都加進同一個數字：路上撿的、獎金、寶箱、任務、成就
    tally(id, r, far) {
      const cell = (k, text, say) => { const e = mk('div'), b = mk('b', '', text); e.append(tell(pic(KI[k]), say), b); return [e, b]; };
      let bag = r.pearls || 0; const [pe, pb] = cell('pearls', '+' + num(bag), '這局賺到的珍珠'); $(id).replaceChildren(...far ? [cell('dist', num(r.dist) + ' m', '距離')[0]] : [], pe, cell('mult', '×' + (r.topMult || 1), '最高連擊')[0], cell('near', num(r.near), '驚險閃過')[0]);
      return n => { bag += n; pb.textContent = '+' + num(bag); if (!calm.matches) pb.animate([{ transform: 'scale(1.4)', color: '#ffd257' }, { transform: 'none' }], { duration: 300 }); };
    }
    // 彩紙
    paper(n) {
      if (calm.matches) return; const f = document.createDocumentFragment(), col = ['#ffd257', '#ff6a3c', '#5fe0cf', '#ff8fd0', '#f3fffb', '#6fa8ff'];
      for (let i = 0; i < n; i++) { const e = mk('i'), q = Math.random; e.style.cssText = `--x:${q() * 100}%;--c:${col[i % 6]};--t:${2 + q() * 2}s;--d:${q() * n * .02}s;--dx:${(q() - .5) * 180}px;--r:${q() * 720 - 360}deg`; e.addEventListener('animationend', () => e.remove()); f.append(e); }
      $('w-paper').append(f);
    }

    over(r) {
      const s = r.stage, S = this.act, panel = $('s-over').firstElementChild; S.stop(); this.wipe(); this.overAt = !!s; if (s) this.at = s.daily ? null : s.idx; panel.classList.remove('ready');
      $('o-title').textContent = CAUSE[r.cause] || '被大浪捲走了';
      // 關卡失敗：先讓人看到差多少
      const tg = $('o-togo'), way = tg.children[0], cells = tg.children[1], left = Math.max(0, Math.ceil(r.togo || 0)), len = r.len || 1, k = Math.min(1, Math.max(0, 1 - left / len)); tg.hidden = !s;
      if (s) { way.hidden = !!s.boss; cells.hidden = !s.boss; way.style.setProperty('--g', 0); tell(tg, s.boss ? `章魚王還剩 ${left} 格血` : `離終點 ${left} 公尺`); cells.replaceChildren(pic(OCTO()), ...Array.from({ length: s.boss ? len : 0 }, (_, i) => mk('i', i < left ? 'on' : ''))); }
      $('o-score').textContent = '0'; $('badge').hidden = true; this.record('o-best', r);
      const add = this.tally('o-stats', r, !s), more = this.bonus('o-bonus', r, add);
      $('b-home2').innerHTML = s ? ICON.map : ICON.home; $('b-home2').setAttribute('aria-label', s ? '關卡地圖' : '回標題');
      const steps = [[60, () => way.style.setProperty('--g', k)], [220, fast => { const draw = v => { $('o-score').textContent = num(v); }; if (fast) draw(r.score); else S.count(r.score, 520, draw, k => this.sfx('count', k)); }],
        [560, () => { if (r.isBest) { $('badge').hidden = false; $('badge').className = 'badge in'; } }], ...this.ach('o-ach', r, add), this.wishStep('o-wish', r), ...more, [100, () => panel.classList.add('ready')]];
      this.show('over'); S.play(steps);
    }
  };
})();
