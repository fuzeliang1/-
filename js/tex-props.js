'use strict';
/* 道具貼圖與材質：茶壺、花瓶、汽水罐、木牌 */
(() => {
  const { T, TAU, canvas, uber } = G.paint;

  /* 茶壺釉彩：鈷藍底、白色五瓣花 */
  function teapotTexture() {
    return canvas(1024, 512, (g, W, H) => {
      const gr = g.createLinearGradient(0, 0, 0, H);
      gr.addColorStop(0, '#2257e6'); gr.addColorStop(.55, '#1240c4'); gr.addColorStop(1, '#0c2a8a');
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
      const cream = '#fff1d2';
      const band = (y, h) => { g.fillStyle = cream; g.fillRect(0, y * H, W, h * H); };
      band(.1, .035); band(.17, .014); band(.83, .03); band(.89, .014);
      g.fillStyle = cream;
      for (let i = 0; i < 32; i++) { g.beginPath(); g.arc((i + .5) * W / 32, H * .775, H * .013, 0, TAU); g.fill(); }
      const flower = (x, y, r) => {
        g.save(); g.translate(x, y); g.fillStyle = cream;
        for (let i = 0; i < 5; i++) { g.rotate(TAU / 5); g.beginPath(); g.ellipse(0, -r * .58, r * .36, r * .48, 0, 0, TAU); g.fill(); }
        g.fillStyle = '#ff4a1c'; g.beginPath(); g.arc(0, 0, r * .27, 0, TAU); g.fill(); g.restore();
      };
      for (let i = 0; i < 6; i++) {
        const x = (i + .5) * W / 6;
        flower(x, H * .47, H * .165);
        g.strokeStyle = cream; g.lineWidth = H * .014; g.lineCap = 'round';
        const x2 = i * W / 6;
        g.beginPath(); g.moveTo(x2, H * .3); g.quadraticCurveTo(x2 + H * .05, H * .47, x2, H * .66); g.stroke();
        for (const [dy, s] of [[.36, 1], [.46, -1], [.56, 1]]) { g.beginPath(); g.ellipse(x2 + s * H * .055, H * dy, H * .045, H * .018, s * -.6, 0, TAU); g.fillStyle = cream; g.fill(); }
      }
    });
  }

  /* 大花瓶：白底、鈷藍魚與浪 */
  function vaseTexture() {
    return canvas(1024, 1024, (g, W, H) => {
      const blue = '#1546b4', R = G.rng(3);
      g.fillStyle = '#f7f3e8'; g.fillRect(0, 0, W, H);
      const band = (y, h, c = blue) => { g.fillStyle = c; g.fillRect(0, y * H, W, h * H); };
      band(.02, .03); band(.065, .008); band(.17, .012); band(.93, .05); band(.9, .01); band(.72, .012);
      // 肩部垂瓣
      for (let i = 0; i < 16; i++) { const x = (i + .5) * W / 16; g.fillStyle = blue; g.beginPath(); g.moveTo(x - W / 34, H * .182); g.quadraticCurveTo(x, H * .3, x + W / 34, H * .182); g.fill(); g.fillStyle = '#f7f3e8'; g.beginPath(); g.ellipse(x, H * .2, W * .008, H * .018, 0, 0, TAU); g.fill(); }
      // 魚
      for (let i = 0; i < 3; i++) {
        g.save(); g.translate((i + .5) * W / 3, H * (.5 + (i % 2 ? .03 : -.03))); g.rotate(i % 2 ? .22 : -.22);
        const s = W * .115;
        g.fillStyle = blue; g.beginPath(); g.moveTo(s, 0); g.quadraticCurveTo(s * .2, -s * .78, -s * .72, -s * .08); g.lineTo(-s * 1.32, -s * .5); g.quadraticCurveTo(-s * 1.05, 0, -s * 1.32, s * .5); g.lineTo(-s * .72, s * .08); g.quadraticCurveTo(s * .2, s * .78, s, 0); g.fill();
        g.strokeStyle = '#f7f3e8'; g.lineWidth = s * .06;
        for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(-s * .1 - k * s * .19, 0, s * (.42 - k * .06), -.9, .9); g.stroke(); }
        g.fillStyle = '#f7f3e8'; g.beginPath(); g.arc(s * .55, -s * .12, s * .13, 0, TAU); g.fill();
        g.fillStyle = '#d9472b'; g.beginPath(); g.arc(s * .57, -s * .12, s * .065, 0, TAU); g.fill();
        g.restore();
      }
      // 底部浪紋
      g.strokeStyle = blue; g.lineWidth = 6;
      for (let j = 0; j < 4; j++) for (let i = 0; i < 17; i++) for (let k = 0; k < 3; k++) { g.beginPath(); g.arc((i + (j & 1) * .5) * W / 16, H * (.895 - j * .042), W * (.03 - k * .009), Math.PI, TAU); g.stroke(); }
      g.strokeStyle = 'rgba(90,100,110,.35)'; g.lineWidth = 2;
      for (let i = 0; i < 26; i++) { let x = R() * W, y = R() * H, a = R() * TAU; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 6; k++) { a += (R() - .5) * 1.4; x += Math.cos(a) * 22; y += Math.sin(a) * 22; g.lineTo(x, y); } g.stroke(); }
    });
  }

  /* 汽水罐標籤 */
  function canTexture() {
    return canvas(1024, 512, (g, W, H) => {
      g.fillStyle = '#ffc21a'; g.fillRect(0, 0, W, H);
      for (let k = 0; k < 2; k++) {
        const x0 = k * W / 2;
        g.fillStyle = '#0b8c94'; g.beginPath(); g.moveTo(x0, H);
        for (let i = 0; i <= 40; i++) g.lineTo(x0 + i / 40 * W / 2, H * (.7 + Math.sin(i / 40 * TAU * 2) * .07));
        g.lineTo(x0 + W / 2, H); g.fill();
        g.fillStyle = '#fff'; g.beginPath(); g.arc(x0 + W / 4, H * .43, H * .3, 0, TAU); g.fill();
        g.fillStyle = '#ee3f1d'; g.beginPath(); g.arc(x0 + W / 4, H * .43, H * .265, 0, TAU); g.fill();
        g.fillStyle = '#fff'; g.font = `900 ${H * .27}px "Game","Chiron GoRound TC","PingFang TC","Microsoft JhengHei",sans-serif`;
        g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('汽水', x0 + W / 4, H * .44);
        g.fillStyle = 'rgba(255,255,255,.9)';
        for (const [x, y, r] of [[.05, .2, .03], [.09, .34, .02], [.045, .5, .024], [.44, .18, .026], [.46, .4, .034], [.42, .56, .02]]) { g.beginPath(); g.arc(x0 + x * W, y * H, r * H, 0, TAU); g.fill(); }
      }
    });
  }

  /* 限高木板 */
  function signTexture() {
    return canvas(1024, 256, (g, W, H) => {
      g.fillStyle = '#f3e4c2'; g.fillRect(0, 0, W, H);
      g.fillStyle = '#e4512f';
      for (let i = -2; i < 14; i++) { g.beginPath(); const x = i * W / 10; g.moveTo(x, H); g.lineTo(x + W / 20, H); g.lineTo(x + W / 20 + H * .6, 0); g.lineTo(x + H * .6, 0); g.fill(); }
      g.fillStyle = '#f7ecd2'; g.fillRect(W * .31, H * .1, W * .38, H * .8);
      g.strokeStyle = '#e4512f'; g.lineWidth = 10; g.strokeRect(W * .31, H * .1, W * .38, H * .8);
      // 三個往下的箭頭：從底下鑽過去
      g.strokeStyle = '#2a3b46'; g.lineWidth = H * .13; g.lineCap = g.lineJoin = 'round';
      for (const k of [-1, 0, 1]) { const x = W / 2 + k * W * .108, a = H * .15; g.beginPath(); g.moveTo(x - a, H * .4); g.lineTo(x, H * .4 + a * 1.15); g.lineTo(x + a, H * .4); g.stroke(); }
      g.fillStyle = 'rgba(60,40,20,.16)'; for (let i = 1; i < 4; i++) g.fillRect(0, i * H / 4 - 2, W, 4);
    });
  }

  /* 轉彎指示牌：三個大箭頭 */
  function chevronTexture() {
    return canvas(256, 256, (g, S) => {
      g.fillStyle = '#e4512f'; g.fillRect(0, 0, S, S);
      g.strokeStyle = '#fff6e0'; g.lineWidth = 14; g.strokeRect(16, 16, S - 32, S - 32);
      g.fillStyle = '#fff6e0'; g.beginPath();
      g.moveTo(70, 52); g.lineTo(118, 52); g.lineTo(190, 128); g.lineTo(118, 204); g.lineTo(70, 204); g.lineTo(140, 128); g.closePath(); g.fill();
    });
  }

  /* 角色與道具用的材質 */
  const propMats = () => ({
    matte: uber(), glaze: uber({ roughness: .42 }), glazeDS: uber({ roughness: .42, side: T.DoubleSide }),
    crab: uber({ roughness: .5 }, { rim: .9, cau: .55 }),
    teapot: uber({ map: teapotTexture(), roughness: .4 }, { cau: .5 }),
    glass: uber({ transparent: true, opacity: .55, roughness: .06, envMapIntensity: 1.8, depthWrite: false }, { rim: 2.2 }),
    bronze: uber({ metalness: .72, roughness: .42 }, { rim: .9 }), metal: uber({ metalness: .7, roughness: .4 }),
    can: uber({ map: canTexture(), metalness: .15, roughness: .35 }),
    vase: uber({ map: vaseTexture(), roughness: .35 }), board: uber({ map: signTexture(), roughness: .8 }),
    chevron: uber({ vertexColors: false, map: chevronTexture(), roughness: .6, side: T.DoubleSide }),
  });

  Object.assign(G.paint, { propMats });
})();
