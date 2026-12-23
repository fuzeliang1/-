'use strict';
/* 地面貼圖：瓷磚路、沙岸、轉角的瓷盤廣場 */
(() => {
  const { TAU, canvas } = G.paint;

  /* ───────── 路面：褪色的青花瓷磚。一張圖涵蓋 8 × 7.2 公尺 ───────── */
  function roadTextures(S) {
    const R = G.rng(5), px = S / 8, py = S / 7.2, t = .8;          // 每塊磚 0.8 公尺
    const ink = a => `rgba(34,96,158,${Math.min(1, a * 1.45)})`;
    const shade = [];
    for (let i = 0; i < 90; i++) shade.push(R());
    const color = canvas(S, S, g => {
      g.fillStyle = '#e9dcc0'; g.fillRect(0, 0, S, S);
      for (let r = 0; r < 9; r++) for (let c = -1; c < 10; c++) {
        const x = (c * t + .4) * px, y = r * t * py, w = t * px, h = t * py, q = shade[(r * 11 + c + 1) % 90];
        g.fillStyle = `hsl(${38 + q * 12},${44 + q * 20}%,${82 + q * 10}%)`;
        g.fillRect(x + 1.5, y + 1.5, w - 3, h - 3);
      }
      g.lineCap = 'round';
      // 每條車道三塊磚一組圖案
      for (let lane = 0; lane < 3; lane++) for (let b = 0; b < 3; b++) {
        const cx = (.4 + lane * 2.4 + 1.2) * px, cy = (b * 2.4 + 1.2) * py, rr = px;
        const kind = (lane + b * 2) % 3;
        g.save(); g.translate(cx, cy); g.scale(1, py / px);
        if (kind === 0) {                                            // 漩渦浪
          g.strokeStyle = ink(.42); g.lineWidth = px * .045;
          for (let k = 0; k < 5; k++) {
            g.save(); g.rotate(k / 5 * TAU);
            g.beginPath();
            for (let i = 0; i <= 26; i++) { const a = i / 26 * 4.4, q = rr * (.2 + .16 * a * .35), ox = rr * .56; g.lineTo(ox + Math.cos(a) * (rr * .3 - q * .28), Math.sin(a) * (rr * .3 - q * .28)); }
            g.stroke(); g.restore();
          }
          g.lineWidth = px * .03;
          for (const q of [.95, 1.03]) { g.beginPath(); g.arc(0, 0, rr * q, 0, TAU); g.stroke(); }
          g.fillStyle = ink(.4); g.beginPath(); g.arc(0, 0, rr * .13, 0, TAU); g.fill();
        } else if (kind === 1) {                                     // 角落小點
          g.fillStyle = ink(.3);
          for (let i = -1; i <= 2; i++) for (let j = -1; j <= 2; j++) { g.beginPath(); g.arc((i - .5) * .8 * px, (j - .5) * .8 * px, px * .06, 0, TAU); g.fill(); }
        } else {                                                     // 小魚
          for (const [fx, fy, dir] of [[-.4, -.55, 1], [.4, .1, -1], [-.35, .72, 1]]) {
            g.save(); g.translate(fx * px, fy * px); g.scale(dir, 1);
            g.strokeStyle = ink(.42); g.fillStyle = ink(.16); g.lineWidth = px * .035;
            g.beginPath(); g.moveTo(-.34 * px, 0); g.quadraticCurveTo(0, -.24 * px, .3 * px, 0); g.quadraticCurveTo(0, .24 * px, -.34 * px, 0); g.fill(); g.stroke();
            g.beginPath(); g.moveTo(-.3 * px, 0); g.lineTo(-.5 * px, -.15 * px); g.lineTo(-.5 * px, .15 * px); g.closePath(); g.fill(); g.stroke();
            g.fillStyle = ink(.6); g.beginPath(); g.arc(.15 * px, -.03 * px, px * .028, 0, TAU); g.fill();
            g.restore();
          }
        }
        g.restore();
      }
      // 車道分隔帶與路緣
      for (const x of [.4, 2.8, 5.2, 7.6]) {
        g.fillStyle = ink(.5); g.fillRect((x - .055) * px, 0, .11 * px, S);
        g.fillStyle = '#f0e5cc';
        for (let y = 0; y < 36; y++) { g.beginPath(); g.arc(x * px, (y + .5) * S / 36, px * .026, 0, TAU); g.fill(); }
      }
      for (const [a, b] of [[0, .33], [7.67, 8]]) { g.fillStyle = ink(.62); g.fillRect(a * px, 0, (b - a) * px, S); }
      // 磨損與沙漬
      for (let i = 0; i < 46; i++) {
        const x = R() * S, y = R() * S, r = (.2 + R() * .8) * px;
        const gr = g.createRadialGradient(x, y, 0, x, y, r);
        gr.addColorStop(0, `rgba(${R() < .6 ? '226,205,160' : '120,140,130'},${.1 + R() * .2})`); gr.addColorStop(1, 'rgba(220,200,160,0)');
        g.fillStyle = gr;
        for (const ox of [0, -S, S]) for (const oy of [0, -S, S]) { g.save(); g.translate(ox, oy); g.fillRect(x - r, y - r, r * 2, r * 2); g.restore(); }
      }
      // 裂縫
      g.strokeStyle = 'rgba(70,72,66,.45)'; g.lineWidth = Math.max(1, S / 700);
      for (let i = 0; i < 16; i++) { let x = R() * S, y = R() * S, a = R() * TAU; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 7; k++) { a += (R() - .5) * 1.3; x += Math.cos(a) * px * .16; y += Math.sin(a) * py * .16; g.lineTo(x, y); } g.stroke(); }
      // 磚縫
      g.fillStyle = 'rgba(96,104,96,.55)';
      for (let i = 0; i <= 9; i++) { g.fillRect((.4 + i * t) * px - 1, 0, 2, S); g.fillRect(0, i * t * py - 1, S, 2); }
    });
    // 粗糙度：磚面亮、磚縫粗
    const rough = canvas(S / 2, S / 2, (g, w) => {
      g.fillStyle = 'rgb(0,96,0)'; g.fillRect(0, 0, w, w);
      for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(0,${R() < .5 ? 190 : 50},0,.16)`; const r = R() * w * .08; g.beginPath(); g.arc(R() * w, R() * w, r, 0, TAU); g.fill(); }
      g.fillStyle = 'rgb(0,225,0)';
      for (let i = 0; i <= 9; i++) { g.fillRect((.4 + i * t) * px / 2 - 1.5, 0, 3, w); g.fillRect(0, i * t * py / 2 - 1.5, w, 3); }
    }, { data: true });
    return { color, rough };
  }

  function sandTexture() {
    return canvas(512, 512, (g, S) => {
      const R = G.rng(9);
      g.fillStyle = '#e2cb9a'; g.fillRect(0, 0, S, S);
      g.lineWidth = 7;
      for (let i = 0; i < 26; i++) {                        // 沙紋
        const y0 = i / 26 * S;
        for (const [c, o] of [['rgba(255,240,200,.5)', 0], ['rgba(168,134,84,.32)', 8]]) {
          g.strokeStyle = c; g.beginPath();
          for (let x = 0; x <= S; x += 16) g.lineTo(x, y0 + o + Math.sin(x / S * TAU * 2 + i * .9) * 7 + Math.sin(x / S * TAU * 5 + i * 2.1) * 3);
          g.stroke();
        }
      }
      for (let i = 0; i < 1500; i++) { g.fillStyle = R() < .5 ? 'rgba(255,250,230,.5)' : 'rgba(130,98,58,.35)'; g.fillRect(R() * S, R() * S, 1 + R() * 2, 1 + R() * 2); }
    });
  }

  /* 轉角廣場：一大塊圓形海浪紋瓷盤 */
  function plazaTexture(S = 1024) {
    return canvas(S, S, g => {
      const c = S / 2, R = G.rng(21);
      g.fillStyle = '#ddc695'; g.fillRect(0, 0, S, S);
      for (let i = 0; i < 1400; i++) { g.fillStyle = R() < .5 ? 'rgba(255,248,224,.5)' : 'rgba(130,98,58,.3)'; g.fillRect(R() * S, R() * S, 3, 3); }
      const ring = (r, col) => { g.fillStyle = col; g.beginPath(); g.arc(c, c, r * c, 0, TAU); g.fill(); };
      ring(.97, '#2b6a8c'); ring(.93, '#f1e6cd'); ring(.8, '#2b6a8c'); ring(.77, '#efe2c4');
      g.fillStyle = '#2b6a8c';
      for (let i = 0; i < 48; i++) { const a = i / 48 * TAU; g.beginPath(); g.arc(c + Math.cos(a) * c * .865, c + Math.sin(a) * c * .865, c * .026, 0, TAU); g.fill(); }
      g.save(); g.beginPath(); g.arc(c, c, c * .77, 0, TAU); g.clip();
      g.strokeStyle = 'rgba(43,106,140,.75)'; g.lineWidth = S * .007;
      const w = S * .115;
      for (let j = 14; j >= -2; j--) for (let i = -1; i < 10; i++) {
        const x = (i + (j & 1) * .5) * w * 1.05, y = S - j * w * .42 - S * .06;
        for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(x, y, w * (.5 - k * .13), Math.PI, TAU); if (!k) { g.fillStyle = '#efe2c4'; g.fill(); } g.stroke(); }
      }
      g.restore();
      ring(.3, '#2b6a8c'); ring(.27, '#efe2c4');
      g.save(); g.translate(c, c); g.fillStyle = '#d9583b';
      for (let i = 0; i < 8; i++) { g.rotate(TAU / 8); g.beginPath(); g.ellipse(0, -c * .14, c * .035, c * .085, 0, 0, TAU); g.fill(); }
      g.restore(); ring(.045, '#d9583b');
      g.strokeStyle = 'rgba(80,80,70,.4)'; g.lineWidth = 2;
      for (let i = 0; i < 22; i++) { let x = R() * S, y = R() * S, a = R() * TAU; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 8; k++) { a += (R() - .5); x += Math.cos(a) * 26; y += Math.sin(a) * 26; g.lineTo(x, y); } g.stroke(); }
    });
  }

  Object.assign(G.paint, { roadTextures, sandTexture, plazaTexture });
})();
