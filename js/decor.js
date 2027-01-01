import * as THREE from 'three';

// ============================================================================
// 3D Room Makeover & Furniture Shop ("コインでお部屋の模様替え＆家具ショップ")
// ============================================================================

export const DECOR_THEMES = [
  { id: 'cozy',            name: 'ナチュラル木目',   emoji: '🌿', cost: 0,  desc: 'あたたかい木のぬくもり' },
  { id: 'strawberry_room', name: 'いちごカフェ部屋', emoji: '🍓', cost: 35, desc: 'ピンクの壁紙＆いちごラグ' },
  { id: 'starry_room',     name: 'ほしぞらドリーム', emoji: '🌙', cost: 45, desc: '星くず壁紙＆夢色ラグ' },
  { id: 'honey_room',      name: 'はちみつ森の部屋', emoji: '🍯', cost: 40, desc: 'ぽかぽかハニー＆お花ラグ' },
];

export const BED_STYLES = [
  { id: 'classic',        name: 'ふわもちクッション',   emoji: '🥐', cost: 0,  desc: '定番ベージュ＆ミント布団' },
  { id: 'strawberry_bed', name: 'いちごショートベッド', emoji: '🍓', cost: 45, desc: 'いちごクリーム＆ピンク布団' },
  { id: 'cloud_bed',      name: 'ふわふわ雲ベッド',     emoji: '☁️', cost: 55, desc: 'もくもく雲＆星空キルト' },
];

export const FURNITURE_ITEMS = [
  { id: 'cake_showcase', name: 'ケーキショーケース', emoji: '🍰', cost: 45, desc: 'ミニケーキが並ぶガラス棚' },
  { id: 'bookshelf',     name: 'ミニ本棚＆絵本',     emoji: '📚', cost: 35, desc: 'カラフル絵本と写真たて' },
  { id: 'plush_friend',  name: 'ひよこぬいぐるみ',   emoji: '🐥', cost: 40, desc: 'なかよしの小さなひよこ' },
  { id: 'tea_table',     name: 'ミニティーセット',   emoji: '☕', cost: 50, desc: 'ぽかぽか紅茶とカップ' },
];

// ============================================================================
// Procedural CanvasTexture Helpers (always sRGB!)
// ============================================================================

function makeCanvasTexture(width, height, drawFn, opts = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) drawFn(ctx, width, height);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  if (opts.repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(opts.repeat[0], opts.repeat[1]);
  }
  return tex;
}

function drawStrawberry2D(g, x, y, r, rot = 0) {
  g.save();
  g.translate(x, y);
  g.rotate(rot);

  // Plump berry body
  g.fillStyle = '#e5425d';
  g.beginPath();
  g.moveTo(0, r * 1.12);
  g.bezierCurveTo(-r * 1.05, r * 0.45, -r * 0.98, -r * 0.72, 0, -r * 0.65);
  g.bezierCurveTo(r * 0.98, -r * 0.72, r * 1.05, r * 0.45, 0, r * 1.12);
  g.closePath();
  g.fill();

  // Soft glossy highlight
  g.fillStyle = 'rgba(255, 210, 220, 0.45)';
  g.beginPath();
  g.ellipse(-r * 0.28, -r * 0.12, r * 0.18, r * 0.34, -0.25, 0, Math.PI * 2);
  g.fill();

  // Tiny golden seeds
  g.fillStyle = '#ffe594';
  const seeds = [
    [-0.36, -0.10], [0.02, -0.16], [0.36, -0.08],
    [-0.22, 0.28], [0.22, 0.28], [0.0, 0.62],
  ];
  for (const [sx, sy] of seeds) {
    g.beginPath();
    g.ellipse(sx * r, sy * r, r * 0.08, r * 0.12, 0, 0, Math.PI * 2);
    g.fill();
  }

  // Green calyx leaves
  g.fillStyle = '#57a863';
  for (const a of [-0.65, 0, 0.65]) {
    g.save();
    g.translate(0, -r * 0.62);
    g.rotate(a);
    g.beginPath();
    g.ellipse(0, -r * 0.14, r * 0.22, r * 0.42, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  g.restore();
}

function drawStar2D(g, x, y, outerR, innerR, points, fillStyle) {
  g.save();
  g.translate(x, y);
  g.fillStyle = fillStyle;
  g.beginPath();
  const step = Math.PI / points;
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = i * step - Math.PI / 2;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) g.moveTo(px, py);
    else g.lineTo(px, py);
  }
  g.closePath();
  g.fill();
  g.restore();
}

function drawCrescent2D(g, x, y, r, rot, fillStyle) {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.fillStyle = fillStyle;
  g.beginPath();
  g.arc(0, 0, r, 0.35 * Math.PI, 1.65 * Math.PI, false);
  g.bezierCurveTo(
    -r * 0.18, -r * 0.62,
    -r * 0.18,  r * 0.62,
    Math.cos(0.35 * Math.PI) * r,
    Math.sin(0.35 * Math.PI) * r
  );
  g.closePath();
  g.fill();
  g.restore();
}

function drawDaisy2D(g, x, y, r, rot = 0) {
  g.save();
  g.translate(x, y);
  g.rotate(rot);

  // Two delicate sage leaves behind petals
  g.fillStyle = '#8db87c';
  for (const a of [-0.7, 2.3]) {
    g.save();
    g.rotate(a);
    g.beginPath();
    g.ellipse(r * 0.92, 0, r * 0.44, r * 0.22, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  // White petals
  g.fillStyle = '#fffdf7';
  const petals = 6;
  for (let i = 0; i < petals; i++) {
    const a = (i / petals) * Math.PI * 2;
    g.save();
    g.rotate(a);
    g.beginPath();
    g.ellipse(r * 0.56, 0, r * 0.42, r * 0.24, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  // Warm honey center
  g.fillStyle = '#f3b63a';
  g.beginPath();
  g.arc(0, 0, r * 0.32, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#ffe082';
  g.beginPath();
  g.arc(-r * 0.08, -r * 0.08, r * 0.12, 0, Math.PI * 2);
  g.fill();

  g.restore();
}

function drawCloud2D(g, x, y, s, fillStyle) {
  g.save();
  g.translate(x, y);
  g.fillStyle = fillStyle;
  g.beginPath();
  g.arc(-s * 0.55, s * 0.12, s * 0.44, 0, Math.PI * 2);
  g.arc(0, -s * 0.08, s * 0.56, 0, Math.PI * 2);
  g.arc(s * 0.58, s * 0.12, s * 0.42, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

// ============================================================================
// Theme Textures: Wallpapers, Beadboard Wainscoting, and Circular Rugs
// ============================================================================

function makeWainscotTexture(baseHex, grooveHex, highlightHex) {
  return makeCanvasTexture(256, 128, (g, w, h) => {
    g.fillStyle = baseHex;
    g.fillRect(0, 0, w, h);

    const panels = 4;
    const pw = w / panels;
    for (let i = 0; i < panels; i++) {
      const x = i * pw;
      g.fillStyle = grooveHex;
      g.fillRect(x, 0, 4, h);
      g.fillStyle = highlightHex;
      g.fillRect(x + 4, 0, 3, h);
      // Soft recessed panel bevel
      g.strokeStyle = 'rgba(255, 255, 255, 0.25)';
      g.lineWidth = 2;
      g.strokeRect(x + 11, 14, pw - 20, h - 28);
    }
  }, { repeat: [4, 1] });
}

function makeWallpaperTexture(themeId) {
  if (themeId === 'strawberry_room') {
    return makeCanvasTexture(512, 256, (g, w, h) => {
      const grad = g.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#ffedf2');
      grad.addColorStop(1, '#ffdfe9');
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);

      // Soft cream cafe stripes
      g.fillStyle = 'rgba(255, 252, 253, 0.52)';
      for (let x = 0; x < w; x += 32) {
        g.fillRect(x, 0, 14, h);
      }

      // Repeating cute strawberries & cream polka dots
      const cols = 8;
      const rows = 4;
      const cw = w / cols;
      const ch = h / rows;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const cx = (c + 0.5) * cw + (r % 2 === 1 ? cw * 0.5 : 0);
          const cy = (r + 0.5) * ch;
          const wrappedX = cx % w;
          if ((r + c) % 2 === 0) {
            drawStrawberry2D(g, wrappedX, cy, 10, (c % 2 === 0 ? -0.14 : 0.14));
          } else {
            g.fillStyle = '#fff9fb';
            g.beginPath();
            g.arc(wrappedX, cy, 4.5, 0, Math.PI * 2);
            g.fill();
            g.fillStyle = '#f8a5bc';
            g.beginPath();
            g.arc(wrappedX + 12, cy - 8, 2.5, 0, Math.PI * 2);
            g.fill();
          }
        }
      }
    });
  }

  if (themeId === 'starry_room') {
    return makeCanvasTexture(512, 256, (g, w, h) => {
      const grad = g.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#8d9cd8');
      grad.addColorStop(0.58, '#b5bff0');
      grad.addColorStop(1, '#d7dbf8');
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);

      // Soft dreamy clouds along lower band
      for (let x = 28; x < w; x += 108) {
        drawCloud2D(g, x, h * 0.78 + (x % 2 === 0 ? -6 : 6), 24, 'rgba(255, 253, 255, 0.45)');
      }

      // Golden stars, sparkles & crescent moons
      const motifs = [
        [44, 42, 'moon', 11], [116, 68, 'star', 8], [186, 36, 'sparkle', 9],
        [262, 56, 'moon', 10], [336, 38, 'star', 8.5], [408, 66, 'sparkle', 9.5],
        [472, 42, 'moon', 10.5], [76, 128, 'sparkle', 8], [156, 118, 'moon', 9.5],
        [232, 134, 'star', 7.5], [304, 116, 'sparkle', 8.5], [376, 132, 'moon', 9.5],
        [446, 118, 'star', 8], [34, 152, 'star', 6.5], [490, 148, 'sparkle', 7],
      ];
      for (const [mx, my, kind, sz] of motifs) {
        if (kind === 'moon') {
          drawCrescent2D(g, mx, my, sz, -0.35, '#fff0a8');
        } else if (kind === 'star') {
          drawStar2D(g, mx, my, sz, sz * 0.44, 5, '#fff3b8');
        } else {
          drawStar2D(g, mx, my, sz, sz * 0.28, 4, '#fffbe0');
        }
      }

      // Twinkling stardust dots
      g.fillStyle = 'rgba(255, 251, 224, 0.78)';
      for (let i = 0; i < 42; i++) {
        const dx = ((i * 73 + 19) % 496) + 8;
        const dy = ((i * 47 + 13) % 165) + 12;
        const dr = (i % 3 === 0) ? 2.2 : 1.3;
        g.beginPath();
        g.arc(dx, dy, dr, 0, Math.PI * 2);
        g.fill();
      }
    });
  }

  if (themeId === 'honey_room') {
    return makeCanvasTexture(512, 256, (g, w, h) => {
      const grad = g.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#fff7dc');
      grad.addColorStop(1, '#fce9b6');
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);

      // Subtle warm cream stripes
      g.fillStyle = 'rgba(255, 252, 240, 0.48)';
      for (let x = 0; x < w; x += 36) {
        g.fillRect(x, 0, 16, h);
      }

      // Subtle golden honeycomb lattice
      g.strokeStyle = 'rgba(222, 166, 56, 0.16)';
      g.lineWidth = 1.6;
      const hr = 18;
      const dx = hr * 1.5;
      const dy = hr * Math.sqrt(3);
      for (let col = -1; col < w / dx + 2; col++) {
        for (let row = -1; row < h / dy + 2; row++) {
          const hx = col * dx;
          const hy = row * dy + (col % 2 === 0 ? 0 : dy * 0.5);
          g.beginPath();
          for (let k = 0; k < 6; k++) {
            const a = (k / 6) * Math.PI * 2;
            const px = hx + Math.cos(a) * hr;
            const py = hy + Math.sin(a) * hr;
            if (k === 0) g.moveTo(px, py);
            else g.lineTo(px, py);
          }
          g.closePath();
          g.stroke();
        }
      }

      // Cheerful chamomile daisies & honey drops
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 6; c++) {
          const cx = (c + 0.5) * (w / 6) + (r % 2 === 1 ? 24 : 0);
          const cy = (r + 0.55) * (h / 3.2);
          drawDaisy2D(g, cx % w, cy, 10.5, (c + r) * 0.4);
        }
      }
    });
  }

  // Default: 'cozy' warm cream cottage wallpaper
  return makeCanvasTexture(512, 256, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#f8f1e4');
    grad.addColorStop(1, '#f3e9d6');
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);

    g.fillStyle = 'rgba(255, 253, 248, 0.42)';
    for (let x = 0; x < w; x += 32) {
      g.fillRect(x, 0, 14, h);
    }

    // Subtle warm linen weave lines
    g.strokeStyle = 'rgba(170, 142, 104, 0.06)';
    g.lineWidth = 1;
    for (let y = 4; y < h; y += 8) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(w, y);
      g.stroke();
    }
  });
}

function makeRugTexture(themeId) {
  if (themeId === 'strawberry_room') {
    return makeCanvasTexture(512, 512, (g, w, h) => {
      const cx = w * 0.5;
      const cy = h * 0.5;
      g.fillStyle = '#f5a5bc';
      g.fillRect(0, 0, w, h);

      const rings = [
        [248, '#f38ca8'], [232, '#fff9fa'], [216, '#ffd6e2'],
        [198, '#fff7f9'], [134, '#ffe5ed'], [122, '#fff9fb'],
      ];
      for (const [r, col] of rings) {
        g.beginPath();
        g.arc(cx, cy, r, 0, Math.PI * 2);
        g.fillStyle = col;
        g.fill();
      }

      // Delicate pink gingham check inside center circle
      g.save();
      g.beginPath();
      g.arc(cx, cy, 120, 0, Math.PI * 2);
      g.clip();
      g.fillStyle = 'rgba(248, 174, 196, 0.24)';
      for (let i = cx - 130; i <= cx + 130; i += 28) {
        g.fillRect(i, cy - 130, 14, 260);
        g.fillRect(cx - 130, i, 260, 14);
      }
      g.restore();

      // Ring of 10 cute illustrated strawberries
      const count = 10;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2;
        const sx = cx + Math.cos(a) * 166;
        const sy = cy + Math.sin(a) * 166;
        drawStrawberry2D(g, sx, sy, 15, a + Math.PI * 0.5);
      }

      // Cream lace scalloped dots around outer rim
      g.fillStyle = '#fff9fb';
      for (let i = 0; i < 36; i++) {
        const a = (i / 36) * Math.PI * 2;
        g.beginPath();
        g.arc(cx + Math.cos(a) * 239, cy + Math.sin(a) * 239, 5, 0, Math.PI * 2);
        g.fill();
      }
    });
  }

  if (themeId === 'starry_room') {
    return makeCanvasTexture(512, 512, (g, w, h) => {
      const cx = w * 0.5;
      const cy = h * 0.5;
      g.fillStyle = '#7e90d2';
      g.fillRect(0, 0, w, h);

      const rings = [
        [248, '#7c8ed1'], [232, '#f9e59c'], [224, '#95a5e3'],
        [204, '#dce1fa'], [142, '#a7b5ec'], [130, '#edf0fd'],
      ];
      for (const [r, col] of rings) {
        g.beginPath();
        g.arc(cx, cy, r, 0, Math.PI * 2);
        g.fillStyle = col;
        g.fill();
      }

      // Dashed golden constellation ring
      g.save();
      g.strokeStyle = '#f2cf66';
      g.lineWidth = 3;
      g.setLineDash([10, 8]);
      g.beginPath();
      g.arc(cx, cy, 136, 0, Math.PI * 2);
      g.stroke();
      g.restore();

      // Alternating moons and golden stars around ring
      const count = 8;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2;
        const sx = cx + Math.cos(a) * 172;
        const sy = cy + Math.sin(a) * 172;
        if (i % 2 === 0) {
          drawCrescent2D(g, sx, sy, 16, a + 0.5, '#f2c94c');
        } else {
          drawStar2D(g, sx, sy, 15, 6.5, 5, '#f4cf58');
        }
      }

      // Sparkle motif in center
      drawStar2D(g, cx, cy, 24, 9, 4, '#d2d8f8');
      drawStar2D(g, cx, cy, 14, 5.5, 4, '#f5d469');
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + 0.3;
        drawStar2D(g, cx + Math.cos(a) * 76, cy + Math.sin(a) * 76, 8, 3, 4, '#b8c3f0');
      }
    });
  }

  if (themeId === 'honey_room') {
    return makeCanvasTexture(512, 512, (g, w, h) => {
      const cx = w * 0.5;
      const cy = h * 0.5;
      g.fillStyle = '#efc058';
      g.fillRect(0, 0, w, h);

      const rings = [
        [248, '#ecb94b'], [232, '#fff9e6'], [216, '#b8cf94'],
        [198, '#fff5d4'], [134, '#f5cf72'], [122, '#fffbeb'],
      ];
      for (const [r, col] of rings) {
        g.beginPath();
        g.arc(cx, cy, r, 0, Math.PI * 2);
        g.fillStyle = col;
        g.fill();
      }

      // Wreath of 10 cheerful daisies around the rug
      const count = 10;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2;
        const fx = cx + Math.cos(a) * 166;
        const fy = cy + Math.sin(a) * 166;
        drawDaisy2D(g, fx, fy, 17, a);
      }

      // Center honey-blossom medallion
      g.strokeStyle = 'rgba(232, 174, 58, 0.36)';
      g.lineWidth = 3;
      g.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        const hx = cx + Math.cos(a) * 68;
        const hy = cy + Math.sin(a) * 68;
        if (k === 0) g.moveTo(hx, hy);
        else g.lineTo(hx, hy);
      }
      g.closePath();
      g.stroke();
      drawDaisy2D(g, cx, cy, 22, 0.25);
    });
  }

  // Default: 'cozy' woven natural sage & cream rug
  return makeCanvasTexture(512, 512, (g, w, h) => {
    const cx = w * 0.5;
    const cy = h * 0.5;
    g.fillStyle = '#f4efe2';
    g.fillRect(0, 0, w, h);

    const rings = [
      [248, '#8db493'], [228, '#f5f0e3'], [208, '#e6d8b9'],
      [184, '#f8f5ec'], [144, '#dde9dc'], [124, '#f8f5ec'],
    ];
    for (const [r, col] of rings) {
      g.beginPath();
      g.arc(cx, cy, r, 0, Math.PI * 2);
      g.fillStyle = col;
      g.fill();
    }

    // Subtle woven circular stitch texture
    g.strokeStyle = 'rgba(130, 118, 92, 0.14)';
    g.lineWidth = 2;
    g.setLineDash([8, 8]);
    for (const r of [238, 196, 134, 82]) {
      g.beginPath();
      g.arc(cx, cy, r, 0, Math.PI * 2);
      g.stroke();
    }
  });
}

// ============================================================================
// Bed Style Quilted Blanket Textures
// ============================================================================

function makeQuiltTexture(bedId) {
  if (bedId === 'strawberry_bed') {
    return makeCanvasTexture(256, 256, (g, w, h) => {
      g.fillStyle = '#f7a5bc';
      g.fillRect(0, 0, w, h);

      // Soft cream diamond quilt stitch lines
      g.strokeStyle = 'rgba(255, 252, 250, 0.52)';
      g.lineWidth = 3;
      const step = 64;
      for (let i = -h; i < w + h; i += step) {
        g.beginPath(); g.moveTo(i, 0); g.lineTo(i + h, h); g.stroke();
        g.beginPath(); g.moveTo(i + h, 0); g.lineTo(i, h); g.stroke();
      }

      // Alternating mini strawberries & cream pearls inside diamonds
      for (let y = 32; y < h; y += 64) {
        for (let x = 32; x < w; x += 64) {
          if (((x + y) / 64) % 2 === 0) {
            drawStrawberry2D(g, x, y, 11, 0.12);
          } else {
            g.fillStyle = '#fff8fa';
            g.beginPath();
            g.arc(x, y, 5.5, 0, Math.PI * 2);
            g.fill();
          }
        }
      }
    }, { repeat: [2, 2] });
  }

  if (bedId === 'cloud_bed') {
    return makeCanvasTexture(256, 256, (g, w, h) => {
      g.fillStyle = '#7087cc';
      g.fillRect(0, 0, w, h);

      // Silver-blue diamond quilt stitching
      g.strokeStyle = 'rgba(230, 238, 255, 0.36)';
      g.lineWidth = 2.5;
      const step = 64;
      for (let i = -h; i < w + h; i += step) {
        g.beginPath(); g.moveTo(i, 0); g.lineTo(i + h, h); g.stroke();
        g.beginPath(); g.moveTo(i + h, 0); g.lineTo(i, h); g.stroke();
      }

      // Golden stars, crescent moons & tiny fluffy clouds
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 4; c++) {
          const cx = c * 64 + 32;
          const cy = r * 64 + 32;
          const idx = (r * 3 + c) % 3;
          if (idx === 0) {
            drawStar2D(g, cx, cy, 11, 4.8, 5, '#ffe98a');
          } else if (idx === 1) {
            drawCrescent2D(g, cx, cy, 10, -0.4, '#fff2b0');
          } else {
            drawCloud2D(g, cx, cy, 11, 'rgba(250, 253, 255, 0.85)');
          }
        }
      }
    }, { repeat: [2, 2] });
  }

  // Default: 'classic' pastel mint-sage quilted blanket
  return makeCanvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = '#97c7ab';
    g.fillRect(0, 0, w, h);

    g.strokeStyle = 'rgba(255, 255, 255, 0.38)';
    g.lineWidth = 3;
    const step = 48;
    for (let i = -h; i < w + h; i += step) {
      g.beginPath(); g.moveTo(i, 0); g.lineTo(i + h, h); g.stroke();
      g.beginPath(); g.moveTo(i + h, 0); g.lineTo(i, h); g.stroke();
    }
  }, { repeat: [2, 2] });
}

// ============================================================================
// Decorative Bed Extras (mounted inside roomRefs.cushion)
// ============================================================================

function buildStrawberryBedExtras() {
  const grp = new THREE.Group();
  grp.name = 'strawberry_bed_extras';

  const creamMat = new THREE.MeshStandardMaterial({ color: 0xfffaf5, roughness: 0.84 });
  const pinkCreamMat = new THREE.MeshStandardMaterial({ color: 0xffbed1, roughness: 0.84 });
  const berryMat = new THREE.MeshStandardMaterial({ color: 0xdc2842, roughness: 0.30, metalness: 0.04 });
  const seedMat = new THREE.MeshStandardMaterial({ color: 0xffe48c, roughness: 0.65 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x4c9a52, roughness: 0.68 });

  // Scalloped cream & strawberry icing beads around outer cushion rim (r = 0.056)
  const beadGeo = new THREE.SphereGeometry(0.0068, 12, 10);
  const tipGeo = new THREE.ConeGeometry(0.0038, 0.0055, 10);
  const beadCount = 16;
  for (let i = 0; i < beadCount; i++) {
    const a = (i / beadCount) * Math.PI * 2;
    const r = 0.056;
    const mat = i % 2 === 0 ? creamMat : pinkCreamMat;

    const dollop = new THREE.Mesh(beadGeo, mat);
    dollop.scale.set(1.05, 0.85, 1.05);
    dollop.position.set(Math.sin(a) * r, 0.028, Math.cos(a) * r);
    dollop.castShadow = true;
    dollop.receiveShadow = true;
    grp.add(dollop);

    const tip = new THREE.Mesh(tipGeo, mat);
    tip.position.set(Math.sin(a) * r, 0.034, Math.cos(a) * r);
    grp.add(tip);
  }

  // Cute miniature 3D strawberries perched along the back rim behind the pillow
  const berryGeo = new THREE.SphereGeometry(0.0082, 14, 12);
  const calyxGeo = new THREE.CylinderGeometry(0.0058, 0.0012, 0.0022, 5);
  const seedGeo = new THREE.SphereGeometry(0.0009, 6, 6);

  const berryPlacements = [
    { pos: [0, 0.037, -0.055], scale: 1.05, tiltX: 0.28, tiltZ: 0 },
    { pos: [-0.042, 0.035, -0.039], scale: 0.86, tiltX: 0.22, tiltZ: 0.30 },
    { pos: [0.042, 0.035, -0.039], scale: 0.86, tiltX: 0.22, tiltZ: -0.30 },
  ];

  for (const cfg of berryPlacements) {
    const bGrp = new THREE.Group();
    bGrp.position.set(cfg.pos[0], cfg.pos[1], cfg.pos[2]);
    bGrp.rotation.set(cfg.tiltX, 0, cfg.tiltZ);
    bGrp.scale.setScalar(cfg.scale);

    const body = new THREE.Mesh(berryGeo, berryMat);
    body.scale.set(0.88, 1.18, 0.88);
    body.castShadow = true;
    body.receiveShadow = true;
    bGrp.add(body);

    const calyx = new THREE.Mesh(calyxGeo, leafMat);
    calyx.position.y = 0.0092;
    calyx.castShadow = true;
    bGrp.add(calyx);

    // Subtle golden seeds around front of berry
    for (let s = 0; s < 5; s++) {
      const sa = -0.8 + s * 0.4;
      const sy = (s % 2 === 0 ? 0.0018 : -0.0024);
      const sd = new THREE.Mesh(seedGeo, seedMat);
      sd.position.set(Math.sin(sa) * 0.0072, sy, Math.cos(sa) * 0.0072);
      bGrp.add(sd);
    }

    grp.add(bGrp);
  }

  grp.visible = false;
  return grp;
}

function buildCloudBedExtras() {
  const grp = new THREE.Group();
  grp.name = 'cloud_bed_extras';

  const cloudWhite = new THREE.MeshStandardMaterial({ color: 0xfbfdff, roughness: 0.95 });
  const cloudMist = new THREE.MeshStandardMaterial({ color: 0xecf5ff, roughness: 0.95 });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf7d160, emissive: 0xd9a028, emissiveIntensity: 0.18, roughness: 0.30, metalness: 0.45,
  });

  // Billowy overlapping cloud spheres circling outer cushion rim (keeps inner hollow open!)
  const puffGeo = new THREE.SphereGeometry(1, 14, 12);
  const puffCount = 14;
  for (let i = 0; i < puffCount; i++) {
    const a = (i / puffCount) * Math.PI * 2;
    const rad = i % 2 === 0 ? 0.0172 : 0.0144;
    const dist = i % 2 === 0 ? 0.059 : 0.056;
    const y = i % 2 === 0 ? 0.022 : 0.0255;

    const puff = new THREE.Mesh(puffGeo, i % 3 === 0 ? cloudMist : cloudWhite);
    puff.scale.set(rad, rad * 0.86, rad);
    puff.position.set(Math.sin(a) * dist, y, Math.cos(a) * dist);
    puff.castShadow = true;
    puff.receiveShadow = true;
    grp.add(puff);
  }

  // Extra fluffy headboard cloud crests along the back behind the pillow
  const backCrests = [
    [-0.024, 0.032, -0.056, 0.0135],
    [0.0,    0.036, -0.058, 0.0155],
    [0.024,  0.032, -0.056, 0.0135],
  ];
  for (const [x, y, z, r] of backCrests) {
    const crest = new THREE.Mesh(puffGeo, cloudWhite);
    crest.scale.set(r, r * 0.88, r * 0.92);
    crest.position.set(x, y, z);
    crest.castShadow = true;
    crest.receiveShadow = true;
    grp.add(crest);
  }

  // Tiny twinkling golden star charm perched above back cloud crest
  const starCharm = new THREE.Mesh(new THREE.OctahedronGeometry(0.0052, 0), goldMat);
  starCharm.position.set(0.0, 0.053, -0.056);
  starCharm.castShadow = true;
  grp.add(starCharm);

  grp.userData.starCharm = starCharm;
  grp.visible = false;
  return grp;
}

// ============================================================================
// 4 Purchasable 3D Furniture Items
// ============================================================================

function buildCakeShowcase() {
  const grp = new THREE.Group();
  grp.name = 'furniture_cake_showcase';
  grp.position.set(-0.155, 0, -0.102);
  grp.rotation.y = 0.35;

  const woodMain = new THREE.MeshStandardMaterial({ color: 0xd4a068, roughness: 0.70 });
  const woodDark = new THREE.MeshStandardMaterial({ color: 0x9b6634, roughness: 0.75 });
  const woodLight = new THREE.MeshStandardMaterial({ color: 0xf2d9b0, roughness: 0.74 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xe3bc62, roughness: 0.32, metalness: 0.55 });
  const porcelainMat = new THREE.MeshStandardMaterial({ color: 0xfffcf7, roughness: 0.32 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xebf8ff,
    transparent: true,
    opacity: 0.24,
    roughness: 0.08,
    metalness: 0.12,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  // Front decorative bakery counter panel CanvasTexture
  const frontPanelTex = makeCanvasTexture(128, 64, (g, w, h) => {
    g.fillStyle = '#fbf0de';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#d9b589';
    g.lineWidth = 3;
    g.strokeRect(4, 4, w - 8, h - 8);
    // Vertical cafe wainscoting grooves
    g.strokeStyle = 'rgba(180, 134, 82, 0.26)';
    g.lineWidth = 1.5;
    for (let x = 16; x < w - 8; x += 14) {
      g.beginPath(); g.moveTo(x, 6); g.lineTo(x, h - 6); g.stroke();
    }
    // Cute mini strawberry emblem in the middle
    g.fillStyle = '#fff9f2';
    g.beginPath();
    g.arc(w * 0.5, h * 0.5, 16, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#f2a4b8';
    g.lineWidth = 2;
    g.stroke();
    drawStrawberry2D(g, w * 0.5, h * 0.5 + 1, 7.5, 0);
  });

  // 1. Wooden counter base (0.070w x 0.044h x 0.038d)
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.005, 0.040), woodDark);
  plinth.position.y = 0.0025;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  grp.add(plinth);

  const counterBody = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.040, 0.036), woodMain);
  counterBody.position.y = 0.025;
  counterBody.castShadow = true;
  counterBody.receiveShadow = true;
  grp.add(counterBody);

  const frontDeco = new THREE.Mesh(
    new THREE.PlaneGeometry(0.056, 0.030),
    new THREE.MeshStandardMaterial({ map: frontPanelTex, roughness: 0.78 })
  );
  frontDeco.position.set(0, 0.025, 0.0184);
  frontDeco.receiveShadow = true;
  grp.add(frontDeco);

  const counterTop = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.0045, 0.040), woodLight);
  counterTop.position.y = 0.0472;
  counterTop.castShadow = true;
  counterTop.receiveShadow = true;
  grp.add(counterTop);

  // 2. Display case frame (4 corner brass-wood posts + top rim)
  const caseH = 0.054;
  const caseY0 = 0.0495;
  const caseYC = caseY0 + caseH * 0.5;
  const postGeo = new THREE.BoxGeometry(0.0028, caseH, 0.0028);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const post = new THREE.Mesh(postGeo, brassMat);
      post.position.set(sx * 0.0325, caseYC, sz * 0.0175);
      post.castShadow = true;
      grp.add(post);
    }
  }

  const topBarFB = new THREE.BoxGeometry(0.068, 0.0032, 0.0032);
  for (const sz of [-1, 1]) {
    const bar = new THREE.Mesh(topBarFB, woodMain);
    bar.position.set(0, caseY0 + caseH, sz * 0.0175);
    bar.castShadow = true;
    grp.add(bar);
  }
  const topBarLR = new THREE.BoxGeometry(0.0032, 0.0032, 0.038);
  for (const sx of [-1, 1]) {
    const bar = new THREE.Mesh(topBarLR, woodMain);
    bar.position.set(sx * 0.0325, caseY0 + caseH, 0);
    bar.castShadow = true;
    grp.add(bar);
  }

  // Cute pink & cream striped bakery awning trim across top front
  const pinkMat = new THREE.MeshStandardMaterial({ color: 0xf59bb3, roughness: 0.72 });
  const creamMat = new THREE.MeshStandardMaterial({ color: 0xfff8f0, roughness: 0.78 });
  const scallopGeo = new THREE.CylinderGeometry(0.0052, 0.0052, 0.004, 12);
  for (let i = 0; i < 6; i++) {
    const sc = new THREE.Mesh(scallopGeo, i % 2 === 0 ? pinkMat : creamMat);
    sc.rotation.x = Math.PI / 2;
    sc.position.set(-0.026 + i * 0.0104, caseY0 + caseH + 0.0005, 0.0195);
    sc.castShadow = true;
    grp.add(sc);
  }

  // 3. Two shelves inside the glass showcase
  const lowerTray = new THREE.Mesh(new THREE.BoxGeometry(0.060, 0.0022, 0.030), porcelainMat);
  lowerTray.position.set(0, caseY0 + 0.0012, 0);
  lowerTray.receiveShadow = true;
  grp.add(lowerTray);

  const upperShelfY = caseY0 + 0.027;
  const upperShelf = new THREE.Mesh(
    new THREE.BoxGeometry(0.060, 0.0020, 0.026),
    new THREE.MeshStandardMaterial({ color: 0xf2fbff, transparent: true, opacity: 0.52, roughness: 0.14 })
  );
  upperShelf.position.set(0, upperShelfY, -0.001);
  upperShelf.receiveShadow = true;
  grp.add(upperShelf);

  // Shared pastry materials
  const spongeMat = new THREE.MeshStandardMaterial({ color: 0xf7d58b, roughness: 0.85 });
  const whipMat = new THREE.MeshStandardMaterial({ color: 0xfffcf6, roughness: 0.78 });
  const berryMat = new THREE.MeshStandardMaterial({ color: 0xd92540, roughness: 0.28 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x4b9950, roughness: 0.65 });
  const crustMat = new THREE.MeshStandardMaterial({ color: 0xd99b4e, roughness: 0.78 });
  const custardMat = new THREE.MeshStandardMaterial({ color: 0xffdf7a, roughness: 0.45 });
  const caramelMat = new THREE.MeshStandardMaterial({ color: 0x6b3214, roughness: 0.22 });
  const cocoaMat = new THREE.MeshStandardMaterial({ color: 0x6b412a, roughness: 0.82 });
  const frostingMat = new THREE.MeshStandardMaterial({ color: 0xffb3c8, roughness: 0.62 });

  // --- Bottom Shelf Goodies (y = caseY0 + 0.0023) ---
  const bY = caseY0 + 0.0023;

  // (a) Miniature Strawberry Shortcake (left)
  const scGrp = new THREE.Group();
  scGrp.position.set(-0.019, bY, 0.001);
  const scBase = new THREE.Mesh(new THREE.CylinderGeometry(0.0078, 0.0078, 0.010, 14), whipMat);
  scBase.position.y = 0.005;
  scBase.castShadow = true;
  const scJam = new THREE.Mesh(new THREE.CylinderGeometry(0.0080, 0.0080, 0.0022, 14), frostingMat);
  scJam.position.y = 0.005;
  const scBerry = new THREE.Mesh(new THREE.SphereGeometry(0.0028, 10, 8), berryMat);
  scBerry.scale.set(0.9, 1.2, 0.9);
  scBerry.position.y = 0.0124;
  const scLeaf = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0008, 0.0010, 5), leafMat);
  scLeaf.position.y = 0.0154;
  scGrp.add(scBase, scJam, scBerry, scLeaf);
  grp.add(scGrp);

  // (b) Miniature Strawberry Tart (center)
  const tartGrp = new THREE.Group();
  tartGrp.position.set(0.0, bY, 0.001);
  const tartCrust = new THREE.Mesh(new THREE.CylinderGeometry(0.0092, 0.0074, 0.0046, 16), crustMat);
  tartCrust.position.y = 0.0023;
  tartCrust.castShadow = true;
  const tartFill = new THREE.Mesh(new THREE.CylinderGeometry(0.0078, 0.0072, 0.0018, 14), custardMat);
  tartFill.position.y = 0.0048;
  tartGrp.add(tartCrust, tartFill);
  const miniBerryGeo = new THREE.SphereGeometry(0.0022, 8, 8);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const mb = new THREE.Mesh(miniBerryGeo, berryMat);
    mb.scale.set(0.9, 1.15, 0.9);
    mb.position.set(Math.cos(a) * 0.0044, 0.0072, Math.sin(a) * 0.0044);
    tartGrp.add(mb);
  }
  const centerBerry = new THREE.Mesh(miniBerryGeo, berryMat);
  centerBerry.scale.set(1.0, 1.25, 1.0);
  centerBerry.position.set(0, 0.0085, 0);
  const tartLeaf = new THREE.Mesh(new THREE.SphereGeometry(0.0018, 8, 6), leafMat);
  tartLeaf.scale.set(1.4, 0.35, 0.8);
  tartLeaf.position.set(0.0026, 0.0102, 0.001);
  tartGrp.add(centerBerry, tartLeaf);
  grp.add(tartGrp);

  // (c) Chocolate Cream Roll Cake (right)
  const rollGrp = new THREE.Group();
  rollGrp.position.set(0.019, bY + 0.0060, 0.001);
  const rollBody = new THREE.Mesh(new THREE.CylinderGeometry(0.0060, 0.0060, 0.011, 14), cocoaMat);
  rollBody.rotation.x = Math.PI / 2;
  rollBody.castShadow = true;
  const rollCream = new THREE.Mesh(new THREE.CylinderGeometry(0.0036, 0.0036, 0.0114, 12), whipMat);
  rollCream.rotation.x = Math.PI / 2;
  const rollTopCream = new THREE.Mesh(new THREE.SphereGeometry(0.0022, 8, 8), whipMat);
  rollTopCream.position.y = 0.0068;
  const rollCherry = new THREE.Mesh(new THREE.SphereGeometry(0.0016, 8, 8), berryMat);
  rollCherry.position.y = 0.0088;
  rollGrp.add(rollBody, rollCream, rollTopCream, rollCherry);
  grp.add(rollGrp);

  // --- Top Shelf Goodies (y = upperShelfY + 0.0012) ---
  const tY = upperShelfY + 0.0012;

  // (d) Swirled Pink Cupcake (left)
  const cupGrp = new THREE.Group();
  cupGrp.position.set(-0.018, tY, -0.001);
  const wrapper = new THREE.Mesh(new THREE.CylinderGeometry(0.0056, 0.0042, 0.0062, 12), spongeMat);
  wrapper.position.y = 0.0031;
  wrapper.castShadow = true;
  const swirl1 = new THREE.Mesh(new THREE.SphereGeometry(0.0056, 12, 10), frostingMat);
  swirl1.scale.set(1.0, 0.62, 1.0);
  swirl1.position.y = 0.0072;
  const swirl2 = new THREE.Mesh(new THREE.SphereGeometry(0.0036, 10, 8), frostingMat);
  swirl2.scale.set(1.0, 0.72, 1.0);
  swirl2.position.y = 0.0104;
  const cupBerry = new THREE.Mesh(new THREE.SphereGeometry(0.0016, 8, 8), berryMat);
  cupBerry.position.y = 0.0132;
  cupGrp.add(wrapper, swirl1, swirl2, cupBerry);
  grp.add(cupGrp);

  // (e) Custard Caramel Pudding (center)
  const pudGrp = new THREE.Group();
  pudGrp.position.set(0.0, tY, -0.001);
  const pudPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.0076, 0.0062, 0.0012, 14), porcelainMat);
  pudPlate.position.y = 0.0006;
  const pudBody = new THREE.Mesh(new THREE.CylinderGeometry(0.0044, 0.0062, 0.0080, 14), custardMat);
  pudBody.position.y = 0.0052;
  pudBody.castShadow = true;
  const pudCap = new THREE.Mesh(new THREE.CylinderGeometry(0.0043, 0.0048, 0.0022, 14), caramelMat);
  pudCap.position.y = 0.0094;
  const pudCherry = new THREE.Mesh(new THREE.SphereGeometry(0.0016, 8, 8), berryMat);
  pudCherry.position.y = 0.0114;
  pudGrp.add(pudPlate, pudBody, pudCap, pudCherry);
  grp.add(pudGrp);

  // (f) Pastel Macaron Stack (right)
  const macGrp = new THREE.Group();
  macGrp.position.set(0.018, tY, -0.001);
  const macColors = [0xf7a8c2, 0xffe485, 0xc9b5f2];
  for (let i = 0; i < 3; i++) {
    const mMat = new THREE.MeshStandardMaterial({ color: macColors[i], roughness: 0.65 });
    const my = 0.0024 + i * 0.0046;
    const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.0052, 0.0052, 0.0036, 12), mMat);
    shell.position.set((i % 2 === 0 ? -0.0006 : 0.0006), my, 0);
    shell.castShadow = true;
    const filling = new THREE.Mesh(new THREE.CylinderGeometry(0.0050, 0.0050, 0.0012, 12), whipMat);
    filling.position.set(shell.position.x, my, 0);
    macGrp.add(shell, filling);
  }
  grp.add(macGrp);

  // 4. Transparent glass panels (renderOrder = 2 so cakes show cleanly inside)
  const glassFront = new THREE.Mesh(new THREE.PlaneGeometry(0.064, caseH), glassMat);
  glassFront.position.set(0, caseYC, 0.0182);
  glassFront.renderOrder = 2;

  const glassBack = new THREE.Mesh(new THREE.PlaneGeometry(0.064, caseH), glassMat);
  glassBack.position.set(0, caseYC, -0.0182);
  glassBack.renderOrder = 2;

  const glassLeft = new THREE.Mesh(new THREE.PlaneGeometry(0.036, caseH), glassMat);
  glassLeft.rotation.y = Math.PI / 2;
  glassLeft.position.set(-0.0332, caseYC, 0);
  glassLeft.renderOrder = 2;

  const glassRight = new THREE.Mesh(new THREE.PlaneGeometry(0.036, caseH), glassMat);
  glassRight.rotation.y = Math.PI / 2;
  glassRight.position.set(0.0332, caseYC, 0);
  glassRight.renderOrder = 2;

  const glassTop = new THREE.Mesh(new THREE.PlaneGeometry(0.064, 0.036), glassMat);
  glassTop.rotation.x = -Math.PI / 2;
  glassTop.position.set(0, caseY0 + caseH + 0.0005, 0);
  glassTop.renderOrder = 2;

  grp.add(glassFront, glassBack, glassLeft, glassRight, glassTop);
  grp.visible = false;
  return grp;
}

function buildBookshelf() {
  const grp = new THREE.Group();
  grp.name = 'furniture_bookshelf';
  grp.position.set(0.042, 0, -0.122);
  grp.rotation.y = 0;

  const woodMain = new THREE.MeshStandardMaterial({ color: 0xc99256, roughness: 0.72 });
  const woodBack = new THREE.MeshStandardMaterial({ color: 0xe8c998, roughness: 0.80 });
  const woodDark = new THREE.MeshStandardMaterial({ color: 0x9b6530, roughness: 0.76 });
  const pageMat = new THREE.MeshStandardMaterial({ color: 0xfbf6ea, roughness: 0.90 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xe6bc52, roughness: 0.28, metalness: 0.62 });

  // Bookcase carcass (0.070w x 0.081h x 0.022d — sits cleanly under wall trim & window sill!)
  const backPanel = new THREE.Mesh(new THREE.BoxGeometry(0.066, 0.076, 0.003), woodBack);
  backPanel.position.set(0, 0.040, -0.0095);
  backPanel.receiveShadow = true;
  grp.add(backPanel);

  const sideGeo = new THREE.BoxGeometry(0.0046, 0.078, 0.022);
  for (const sx of [-1, 1]) {
    const side = new THREE.Mesh(sideGeo, woodMain);
    side.position.set(sx * 0.0327, 0.039, 0);
    side.castShadow = true;
    side.receiveShadow = true;
    grp.add(side);
  }

  const shelfGeo = new THREE.BoxGeometry(0.064, 0.0040, 0.021);
  const bottomShelf = new THREE.Mesh(shelfGeo, woodMain);
  bottomShelf.position.set(0, 0.007, 0);
  bottomShelf.castShadow = true;
  bottomShelf.receiveShadow = true;

  const midShelf = new THREE.Mesh(shelfGeo, woodMain);
  midShelf.position.set(0, 0.0425, 0);
  midShelf.castShadow = true;
  midShelf.receiveShadow = true;

  const topBoard = new THREE.Mesh(new THREE.BoxGeometry(0.074, 0.0046, 0.024), woodMain);
  topBoard.position.set(0, 0.0785, 0.0005);
  topBoard.castShadow = true;
  topBoard.receiveShadow = true;

  const kickPlate = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.005, 0.018), woodDark);
  kickPlate.position.set(0, 0.0025, 0);
  kickPlate.castShadow = true;

  grp.add(bottomShelf, midShelf, topBoard, kickPlate);

  // Helper to create a crisp miniature storybook with visible cream page edge
  function addBook(x, shelfTopY, w, h, d, colorHex, tiltZ = 0) {
    const bGrp = new THREE.Group();
    const coverMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.72 });
    const cover = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), coverMat);
    cover.castShadow = true;
    cover.receiveShadow = true;
    const pages = new THREE.Mesh(new THREE.BoxGeometry(w * 0.76, h * 0.90, d * 0.92), pageMat);
    pages.position.set(0, 0.0004, 0.0006);
    bGrp.add(cover, pages);
    bGrp.position.set(x, shelfTopY + h * 0.5, 0.001);
    bGrp.rotation.z = tiltZ;
    grp.add(bGrp);
  }

  // Lower shelf books (y base = 0.009)
  const lowY = 0.009;
  addBook(-0.025, lowY, 0.0056, 0.026, 0.015, 0xdf6474, 0);
  addBook(-0.019, lowY, 0.0052, 0.023, 0.014, 0xf2c852, 0);
  addBook(-0.013, lowY, 0.0060, 0.028, 0.015, 0x72addb, 0);
  addBook(-0.006, lowY, 0.0054, 0.024, 0.014, 0x7db98f, 0);
  addBook( 0.003, lowY, 0.0056, 0.025, 0.015, 0xb092dc, -0.22);
  addBook( 0.018, lowY, 0.0058, 0.027, 0.015, 0xee8f6d, 0.14);
  addBook( 0.025, lowY, 0.0054, 0.022, 0.014, 0xf4a5ba, 0);

  // Upper shelf books (y base = 0.0445) — standing + charming horizontal stack
  const hiY = 0.0445;
  addBook(-0.025, hiY, 0.0058, 0.025, 0.015, 0x6ba6d6, 0);
  addBook(-0.019, hiY, 0.0054, 0.028, 0.015, 0xe87b88, 0);
  addBook(-0.012, hiY, 0.0056, 0.023, 0.014, 0x8cc28e, -0.18);
  addBook(-0.004, hiY, 0.0052, 0.026, 0.015, 0xf4cd64, -0.26);

  // Horizontal mini storybook stack on upper-right
  const stack1 = new THREE.Mesh(
    new THREE.BoxGeometry(0.021, 0.0052, 0.015),
    new THREE.MeshStandardMaterial({ color: 0x9b89d4, roughness: 0.72 })
  );
  stack1.position.set(0.017, hiY + 0.0026, 0.001);
  stack1.castShadow = true;
  stack1.receiveShadow = true;

  const stack2 = new THREE.Mesh(
    new THREE.BoxGeometry(0.018, 0.0048, 0.014),
    new THREE.MeshStandardMaterial({ color: 0xf49eb4, roughness: 0.72 })
  );
  stack2.position.set(0.016, hiY + 0.0076, 0.001);
  stack2.rotation.y = 0.14;
  stack2.castShadow = true;
  stack2.receiveShadow = true;
  grp.add(stack1, stack2);

  // Top decor: Tiny Gold Picture Frame with charming pastel illustration!
  const photoTex = makeCanvasTexture(128, 128, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#c8e9ff');
    grad.addColorStop(0.65, '#f6f2d8');
    grad.addColorStop(1, '#a9d69c');
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);

    // Meadow hill
    g.fillStyle = '#97ca89';
    g.beginPath();
    g.ellipse(w * 0.5, h * 0.98, w * 0.72, h * 0.32, 0, 0, Math.PI * 2);
    g.fill();

    // Cute miniature sheep-hamster silhouette portrait
    g.fillStyle = '#fff9ee';
    g.beginPath();
    g.arc(w * 0.5, h * 0.56, 26, 0, Math.PI * 2);
    g.fill();
    // Fluffy sheep ear puffs
    g.beginPath();
    g.arc(w * 0.30, h * 0.45, 11, 0, Math.PI * 2);
    g.arc(w * 0.70, h * 0.45, 11, 0, Math.PI * 2);
    g.fill();
    // Warm hamster face
    g.fillStyle = '#f5cfa0';
    g.beginPath();
    g.arc(w * 0.5, h * 0.59, 17, 0, Math.PI * 2);
    g.fill();
    // Eyes & blush
    g.fillStyle = '#2c1e16';
    g.beginPath();
    g.arc(w * 0.43, h * 0.57, 2.8, 0, Math.PI * 2);
    g.arc(w * 0.57, h * 0.57, 2.8, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#ff9cb0';
    g.beginPath();
    g.arc(w * 0.38, h * 0.62, 3.6, 0, Math.PI * 2);
    g.arc(w * 0.62, h * 0.62, 3.6, 0, Math.PI * 2);
    g.fill();
    // Little floating golden star
    drawStar2D(g, w * 0.5, h * 0.22, 9, 4, 5, '#f7c948');
  });

  const frameGrp = new THREE.Group();
  frameGrp.position.set(0.011, 0.0808, 0.002);
  frameGrp.rotation.x = -0.14;
  frameGrp.rotation.y = -0.10;

  const fw = 0.022;
  const fh = 0.025;
  const barT = 0.0026;
  const frameBack = new THREE.Mesh(new THREE.BoxGeometry(fw, fh, 0.0022), woodDark);
  frameBack.position.y = fh * 0.5;
  frameBack.castShadow = true;
  frameGrp.add(frameBack);

  const photoPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(fw - 0.0046, fh - 0.0046),
    new THREE.MeshStandardMaterial({ map: photoTex, roughness: 0.42 })
  );
  photoPlane.position.set(0, fh * 0.5, 0.0013);
  frameGrp.add(photoPlane);

  const fTop = new THREE.Mesh(new THREE.BoxGeometry(fw + 0.001, barT, 0.0034), goldMat);
  fTop.position.set(0, fh - barT * 0.5, 0.0008);
  const fBot = new THREE.Mesh(new THREE.BoxGeometry(fw + 0.001, barT, 0.0034), goldMat);
  fBot.position.set(0, barT * 0.5, 0.0008);
  const fL = new THREE.Mesh(new THREE.BoxGeometry(barT, fh, 0.0034), goldMat);
  fL.position.set(-fw * 0.5 + barT * 0.5, fh * 0.5, 0.0008);
  const fR = new THREE.Mesh(new THREE.BoxGeometry(barT, fh, 0.0034), goldMat);
  fR.position.set(fw * 0.5 - barT * 0.5, fh * 0.5, 0.0008);
  const easel = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.016, 0.0018), woodDark);
  easel.position.set(0, 0.008, -0.0042);
  easel.rotation.x = 0.34;
  frameGrp.add(fTop, fBot, fL, fR, easel);
  grp.add(frameGrp);

  // Cute decorative mini star keepsake on top-left of bookshelf
  const starHolder = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0064, 0.0035, 12), woodDark);
  starHolder.position.set(-0.019, 0.0825, 0.001);
  starHolder.castShadow = true;
  const starTopper = new THREE.Mesh(new THREE.OctahedronGeometry(0.0056, 0), goldMat);
  starTopper.position.set(-0.019, 0.0894, 0.001);
  starTopper.castShadow = true;
  grp.add(starHolder, starTopper);

  grp.visible = false;
  return grp;
}

function buildPlushFriend() {
  const grp = new THREE.Group();
  grp.name = 'furniture_plush_friend';
  grp.position.set(0.068, 0, 0.064);
  grp.rotation.y = -0.65;

  // Inner animated rig resting nicely on the rug surface (y = 0.003)
  const chickRig = new THREE.Group();
  chickRig.position.y = 0.003;
  grp.add(chickRig);

  const yellowBody = new THREE.MeshStandardMaterial({ color: 0xffe264, roughness: 0.90 });
  const yellowHead = new THREE.MeshStandardMaterial({ color: 0xffe976, roughness: 0.88 });
  const creamBelly = new THREE.MeshStandardMaterial({ color: 0xfff6c8, roughness: 0.92 });
  const orangeMat = new THREE.MeshStandardMaterial({ color: 0xff9434, roughness: 0.56 });
  const beakLowerMat = new THREE.MeshStandardMaterial({ color: 0xee7b22, roughness: 0.60 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x1a1310, roughness: 0.10, metalness: 0.08 });
  const catchlightMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const blushMat = new THREE.MeshStandardMaterial({ color: 0xff96aa, roughness: 0.92 });
  const ribbonMat = new THREE.MeshStandardMaterial({ color: 0xff7b94, roughness: 0.72 });

  // Chubby round plush body
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.016, 18, 14), yellowBody);
  body.scale.set(1.04, 0.94, 0.98);
  body.position.y = 0.014;
  body.castShadow = true;
  body.receiveShadow = true;
  chickRig.add(body);

  // Soft cream tummy patch
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.0108, 14, 10), creamBelly);
  belly.scale.set(0.95, 0.90, 0.44);
  belly.position.set(0, 0.013, 0.0124);
  chickRig.add(belly);

  // Tiny fluffy tail tuft
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.0046, 0.0085, 10), yellowBody);
  tail.position.set(0, 0.0145, -0.0155);
  tail.rotation.x = -1.15;
  tail.castShadow = true;
  chickRig.add(tail);

  // Two tiny orange sitting feet
  const footGeo = new THREE.SphereGeometry(0.0044, 12, 10);
  for (const sgn of [-1, 1]) {
    const foot = new THREE.Mesh(footGeo, orangeMat);
    foot.scale.set(0.84, 0.46, 1.32);
    foot.position.set(sgn * 0.0074, 0.0024, 0.0095);
    foot.rotation.y = sgn * 0.28;
    foot.castShadow = true;
    chickRig.add(foot);
  }

  // Tiny flapping side wings
  const wingGeo = new THREE.SphereGeometry(0.0072, 12, 10);
  const leftWingPivot = new THREE.Group();
  leftWingPivot.position.set(-0.0152, 0.0165, 0.001);
  const leftWing = new THREE.Mesh(wingGeo, yellowBody);
  leftWing.scale.set(0.46, 0.85, 1.05);
  leftWing.position.set(-0.0022, -0.0025, 0);
  leftWing.castShadow = true;
  leftWingPivot.add(leftWing);
  leftWingPivot.rotation.z = 0.34;

  const rightWingPivot = new THREE.Group();
  rightWingPivot.position.set(0.0152, 0.0165, 0.001);
  const rightWing = new THREE.Mesh(wingGeo, yellowBody);
  rightWing.scale.set(0.46, 0.85, 1.05);
  rightWing.position.set(0.0022, -0.0025, 0);
  rightWing.castShadow = true;
  rightWingPivot.add(rightWing);
  rightWingPivot.rotation.z = -0.34;
  chickRig.add(leftWingPivot, rightWingPivot);

  // Cute pastel neck bow
  const bowKnot = new THREE.Mesh(new THREE.SphereGeometry(0.0022, 8, 8), ribbonMat);
  bowKnot.position.set(0, 0.0242, 0.0120);
  chickRig.add(bowKnot);
  const bowLoopGeo = new THREE.SphereGeometry(0.0032, 8, 8);
  for (const sgn of [-1, 1]) {
    const loop = new THREE.Mesh(bowLoopGeo, ribbonMat);
    loop.scale.set(1.2, 0.72, 0.45);
    loop.position.set(sgn * 0.0036, 0.0242, 0.0118);
    loop.rotation.z = -sgn * 0.25;
    chickRig.add(loop);
  }

  // Head pivot for gentle nodding & tilting
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.025, 0.001);
  chickRig.add(headPivot);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.0142, 18, 14), yellowHead);
  head.scale.set(1.04, 0.96, 1.0);
  head.position.y = 0.0085;
  head.castShadow = true;
  head.receiveShadow = true;
  headPivot.add(head);

  // Two cute fluffy feather tufts on crown
  const tuftGeo = new THREE.ConeGeometry(0.0024, 0.0068, 8);
  const tuft1 = new THREE.Mesh(tuftGeo, yellowHead);
  tuft1.position.set(-0.0016, 0.0235, 0.0005);
  tuft1.rotation.z = 0.26;
  const tuft2 = new THREE.Mesh(tuftGeo, yellowHead);
  tuft2.position.set(0.0020, 0.0228, -0.0005);
  tuft2.rotation.z = -0.34;
  headPivot.add(tuft1, tuft2);

  // Cute orange beak (upper & lower)
  const upperBeak = new THREE.Mesh(new THREE.ConeGeometry(0.0038, 0.0068, 12), orangeMat);
  upperBeak.rotation.x = Math.PI / 2 - 0.10;
  upperBeak.position.set(0, 0.0074, 0.0148);
  upperBeak.castShadow = true;
  const lowerBeak = new THREE.Mesh(new THREE.ConeGeometry(0.0028, 0.0046, 10), beakLowerMat);
  lowerBeak.rotation.x = Math.PI / 2 + 0.16;
  lowerBeak.position.set(0, 0.0054, 0.0138);
  headPivot.add(upperBeak, lowerBeak);

  // Glossy black eyes + specular catchlight dots + rosy blush cheeks
  const eyeGeo = new THREE.SphereGeometry(0.0025, 12, 10);
  const dotGeo = new THREE.SphereGeometry(0.0008, 8, 8);
  const blushGeo = new THREE.SphereGeometry(0.0029, 10, 8);
  for (const sgn of [-1, 1]) {
    const eye = new THREE.Mesh(eyeGeo, eyeMat);
    eye.position.set(sgn * 0.0066, 0.0102, 0.0124);
    const dot = new THREE.Mesh(dotGeo, catchlightMat);
    dot.position.set(sgn * 0.0060, 0.0112, 0.0145);
    const blush = new THREE.Mesh(blushGeo, blushMat);
    blush.scale.set(1.15, 0.65, 0.35);
    blush.position.set(sgn * 0.0094, 0.0062, 0.0110);
    headPivot.add(eye, dot, blush);
  }

  grp.userData.chickRig = chickRig;
  grp.userData.headPivot = headPivot;
  grp.userData.leftWingPivot = leftWingPivot;
  grp.userData.rightWingPivot = rightWingPivot;
  grp.visible = false;
  return grp;
}

function buildTeaTable() {
  const grp = new THREE.Group();
  grp.name = 'furniture_tea_table';
  grp.position.set(-0.072, 0, 0.068);
  grp.rotation.y = 0.3;

  const woodTopMat = new THREE.MeshStandardMaterial({ color: 0xd49c62, roughness: 0.60 });
  const woodLegMat = new THREE.MeshStandardMaterial({ color: 0xb97f45, roughness: 0.72 });
  const teapotMat = new THREE.MeshStandardMaterial({ color: 0xf7bfd0, roughness: 0.24, metalness: 0.04 });
  const cupMintMat = new THREE.MeshStandardMaterial({ color: 0xc2e8d6, roughness: 0.24 });
  const cupCreamMat = new THREE.MeshStandardMaterial({ color: 0xfff0c2, roughness: 0.24 });
  const porcelainMat = new THREE.MeshStandardMaterial({ color: 0xfffcf7, roughness: 0.26 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xe8c05a, roughness: 0.28, metalness: 0.60 });
  const teaLiquidMat = new THREE.MeshStandardMaterial({ color: 0xb85a20, roughness: 0.14 });
  const cookieMat = new THREE.MeshStandardMaterial({ color: 0xe2a856, roughness: 0.80 });

  // 1. Mini round wooden low table (legs rest on rug at y = 0.003)
  const tableTopY = 0.0285;
  const tabletop = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.030, 0.0044, 24), woodTopMat);
  tabletop.position.y = tableTopY - 0.0022;
  tabletop.castShadow = true;
  tabletop.receiveShadow = true;
  grp.add(tabletop);

  const rimMold = new THREE.Mesh(new THREE.TorusGeometry(0.0304, 0.0017, 10, 24), woodLegMat);
  rimMold.rotation.x = Math.PI / 2;
  rimMold.position.y = tableTopY - 0.0022;
  grp.add(rimMold);

  const apron = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.0036, 18), woodLegMat);
  apron.position.y = tableTopY - 0.006;
  grp.add(apron);

  const legGeo = new THREE.CylinderGeometry(0.0026, 0.0019, 0.0225, 10);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
    const leg = new THREE.Mesh(legGeo, woodLegMat);
    leg.position.set(Math.cos(a) * 0.019, 0.0142, Math.sin(a) * 0.019);
    leg.rotation.z = -Math.cos(a) * 0.10;
    leg.rotation.x = Math.sin(a) * 0.10;
    leg.castShadow = true;
    grp.add(leg);
  }

  // 2. Delicate white crocheted lace doily on tabletop
  const doilyTex = makeCanvasTexture(256, 256, (g, w, h) => {
    const cx = w * 0.5;
    const cy = h * 0.5;
    g.clearRect(0, 0, w, h);

    // Scalloped lace petals
    g.fillStyle = 'rgba(255, 253, 250, 0.94)';
    const scallops = 16;
    for (let i = 0; i < scallops; i++) {
      const a = (i / scallops) * Math.PI * 2;
      g.beginPath();
      g.arc(cx + Math.cos(a) * 102, cy + Math.sin(a) * 102, 20, 0, Math.PI * 2);
      g.fill();
    }
    g.beginPath();
    g.arc(cx, cy, 102, 0, Math.PI * 2);
    g.fill();

    // Punch delicate crochet eyelet cutouts
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < scallops; i++) {
      const a = (i / scallops) * Math.PI * 2;
      g.beginPath();
      g.arc(cx + Math.cos(a) * 102, cy + Math.sin(a) * 102, 7.5, 0, Math.PI * 2);
      g.fill();
      g.beginPath();
      g.arc(cx + Math.cos(a + Math.PI / scallops) * 76, cy + Math.sin(a + Math.PI / scallops) * 76, 5.5, 0, Math.PI * 2);
      g.fill();
    }
    g.globalCompositeOperation = 'source-over';

    // Fine stitched rings
    g.strokeStyle = 'rgba(225, 215, 204, 0.55)';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(cx, cy, 56, 0, Math.PI * 2);
    g.stroke();
  });

  const doily = new THREE.Mesh(
    new THREE.CircleGeometry(0.0245, 24),
    new THREE.MeshStandardMaterial({
      map: doilyTex,
      transparent: true,
      alphaTest: 0.08,
      roughness: 0.92,
    })
  );
  doily.rotation.x = -Math.PI / 2;
  doily.position.y = tableTopY + 0.0005;
  doily.receiveShadow = true;
  grp.add(doily);

  // 3. Pastel Ceramic Teapot with spout, handle & gold-knob lid
  const potGrp = new THREE.Group();
  potGrp.position.set(-0.007, tableTopY + 0.0006, -0.004);
  potGrp.rotation.y = 0.42;

  const potFoot = new THREE.Mesh(new THREE.CylinderGeometry(0.0052, 0.0058, 0.0020, 14), teapotMat);
  potFoot.position.y = 0.0010;
  const potBelly = new THREE.Mesh(new THREE.SphereGeometry(0.0092, 16, 12), teapotMat);
  potBelly.scale.set(1.04, 0.88, 1.04);
  potBelly.position.y = 0.0086;
  potBelly.castShadow = true;
  potBelly.receiveShadow = true;

  const potRim = new THREE.Mesh(new THREE.TorusGeometry(0.0052, 0.0007, 8, 16), goldMat);
  potRim.rotation.x = Math.PI / 2;
  potRim.position.y = 0.0156;

  const potLid = new THREE.Mesh(new THREE.SphereGeometry(0.0054, 14, 10), teapotMat);
  potLid.scale.set(1.0, 0.50, 1.0);
  potLid.position.y = 0.0162;
  potLid.castShadow = true;

  const lidKnob = new THREE.Mesh(new THREE.SphereGeometry(0.0017, 10, 8), goldMat);
  lidKnob.position.y = 0.0196;

  // Curved spout (+X side)
  const spoutBase = new THREE.Mesh(new THREE.CylinderGeometry(0.0015, 0.0028, 0.0105, 10), teapotMat);
  spoutBase.position.set(0.0102, 0.0102, 0);
  spoutBase.rotation.z = -0.82;
  spoutBase.castShadow = true;
  const spoutTip = new THREE.Mesh(new THREE.CylinderGeometry(0.0012, 0.0016, 0.0038, 10), teapotMat);
  spoutTip.position.set(0.0144, 0.0146, 0);
  spoutTip.rotation.z = -0.35;

  // Curved handle (-X side)
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.0056, 0.0012, 8, 14, Math.PI * 1.15), teapotMat);
  handle.position.set(-0.0088, 0.0092, 0);
  handle.rotation.z = Math.PI * 0.42;
  handle.castShadow = true;

  potGrp.add(potFoot, potBelly, potRim, potLid, lidKnob, spoutBase, spoutTip, handle);
  grp.add(potGrp);

  // 4. Two Tiny Teacups on Saucers with warm amber tea
  function buildTeacup(x, z, rotY, cupMat) {
    const cGrp = new THREE.Group();
    cGrp.position.set(x, tableTopY + 0.0006, z);
    cGrp.rotation.y = rotY;

    const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.0072, 0.0048, 0.0013, 16), porcelainMat);
    saucer.position.y = 0.00065;
    saucer.castShadow = true;
    saucer.receiveShadow = true;

    const cupBody = new THREE.Mesh(new THREE.CylinderGeometry(0.0046, 0.0031, 0.0058, 14), cupMat);
    cupBody.position.y = 0.0041;
    cupBody.castShadow = true;
    cupBody.receiveShadow = true;

    const cupRim = new THREE.Mesh(new THREE.TorusGeometry(0.0045, 0.00038, 8, 14), goldMat);
    cupRim.rotation.x = Math.PI / 2;
    cupRim.position.y = 0.0070;

    const teaDisc = new THREE.Mesh(new THREE.CircleGeometry(0.0039, 12), teaLiquidMat);
    teaDisc.rotation.x = -Math.PI / 2;
    teaDisc.position.y = 0.0063;

    const cupHandle = new THREE.Mesh(new THREE.TorusGeometry(0.0022, 0.0006, 8, 12, Math.PI * 1.15), cupMat);
    cupHandle.position.set(0.0044, 0.0043, 0);
    cupHandle.rotation.z = -Math.PI * 0.58;

    cGrp.add(saucer, cupBody, cupRim, teaDisc, cupHandle);
    grp.add(cGrp);
  }

  buildTeacup(0.013, 0.004, -0.5, cupMintMat);
  buildTeacup(-0.002, 0.014, 0.9, cupCreamMat);

  // Tiny side plate with 2 golden butter biscuits
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.0072, 0.0056, 0.0012, 14), porcelainMat);
  plate.position.set(0.011, tableTopY + 0.0012, -0.012);
  plate.receiveShadow = true;
  grp.add(plate);
  const cookieGeo = new THREE.CylinderGeometry(0.0026, 0.0026, 0.0012, 10);
  const c1 = new THREE.Mesh(cookieGeo, cookieMat);
  c1.position.set(0.0095, tableTopY + 0.0024, -0.0125);
  c1.castShadow = true;
  const c2 = new THREE.Mesh(cookieGeo, cookieMat);
  c2.position.set(0.0128, tableTopY + 0.0030, -0.0112);
  c2.rotation.z = -0.25;
  c2.castShadow = true;
  grp.add(c1, c2);

  // 5. Ultra-subtle rising warm tea steam wisps
  const steamGeo = new THREE.SphereGeometry(0.0022, 8, 8);
  const steamWisps = [];
  const steamOrigins = [
    [0.013, tableTopY + 0.009, 0.004, 0.0],
    [-0.002, tableTopY + 0.009, 0.014, 2.1],
    [-0.007, tableTopY + 0.021, -0.004, 4.2],
  ];
  for (const [ox, oy, oz, phase] of steamOrigins) {
    const sMat = new THREE.MeshBasicMaterial({
      color: 0xfffcf5,
      transparent: true,
      opacity: 0.25,
      depthWrite: false,
    });
    const puff = new THREE.Mesh(steamGeo, sMat);
    puff.position.set(ox, oy, oz);
    grp.add(puff);
    steamWisps.push({ mesh: puff, mat: sMat, ox, oy, oz, phase });
  }

  grp.userData.steamWisps = steamWisps;
  grp.visible = false;
  return grp;
}

// ============================================================================
// Material Safe-Update Helpers
// ============================================================================

function applyMapToMesh(mesh, tex, colorHex = 0xffffff) {
  if (!mesh || !mesh.material) return;
  const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  for (const m of mats) {
    if (!m) continue;
    m.map = tex;
    if (m.color && typeof m.color.setHex === 'function') {
      m.color.setHex(colorHex);
    }
    m.needsUpdate = true;
  }
}

function applyColorToMesh(mesh, colorHex) {
  if (!mesh || !mesh.material) return;
  const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  for (const m of mats) {
    if (!m) continue;
    if (m.color && typeof m.color.setHex === 'function') {
      m.color.setHex(colorHex);
    }
    m.needsUpdate = true;
  }
}

// ============================================================================
// Main Factory: createDecorSystem(roomGroup, roomRefs)
// ============================================================================

export function createDecorSystem(roomGroup, roomRefs) {
  const refs = roomRefs || {};

  // Pre-build & cache procedural textures for all themes and bed styles
  const themeAssets = {
    cozy: {
      wall: makeWallpaperTexture('cozy'),
      wainscot: makeWainscotTexture('#d9e3d5', '#b8c8b3', '#e8efe5'),
      rug: makeRugTexture('cozy'),
    },
    strawberry_room: {
      wall: makeWallpaperTexture('strawberry_room'),
      wainscot: makeWainscotTexture('#f4c4d1', '#da9db0', '#fde0e8'),
      rug: makeRugTexture('strawberry_room'),
    },
    starry_room: {
      wall: makeWallpaperTexture('starry_room'),
      wainscot: makeWainscotTexture('#d5d3f0', '#b2aed8', '#ebeaf9'),
      rug: makeRugTexture('starry_room'),
    },
    honey_room: {
      wall: makeWallpaperTexture('honey_room'),
      wainscot: makeWainscotTexture('#e7c17e', '#c69850', '#f5dca8'),
      rug: makeRugTexture('honey_room'),
    },
  };

  const bedAssets = {
    classic: {
      base: 0xf4d299,
      rim: 0xf9e7c6,
      pillow: 0xfff9ee,
      cuff: 0xfdf9f0,
      quiltTex: makeQuiltTexture('classic'),
    },
    strawberry_bed: {
      base: 0xffe6b6,
      rim: 0xfff8f5,
      pillow: 0xffd6e4,
      cuff: 0xfff8f4,
      quiltTex: makeQuiltTexture('strawberry_bed'),
    },
    cloud_bed: {
      base: 0xd8ecff,
      rim: 0xf8fcff,
      pillow: 0xfff5d4,
      cuff: 0xf5f9ff,
      quiltTex: makeQuiltTexture('cloud_bed'),
    },
  };

  // Attach decorative bed extras inside roomRefs.cushion (initially hidden)
  const strawberryBedExtras = buildStrawberryBedExtras();
  const cloudBedExtras = buildCloudBedExtras();
  if (refs.cushion && typeof refs.cushion.add === 'function') {
    refs.cushion.add(strawberryBedExtras, cloudBedExtras);
  }

  // Build all 4 furniture items inside a container added to roomGroup (initially hidden)
  const furnitureContainer = new THREE.Group();
  furnitureContainer.name = 'room_decor_furniture';

  const furnitureMap = {
    cake_showcase: buildCakeShowcase(),
    bookshelf: buildBookshelf(),
    plush_friend: buildPlushFriend(),
    tea_table: buildTeaTable(),
  };

  for (const itemGroup of Object.values(furnitureMap)) {
    furnitureContainer.add(itemGroup);
  }
  if (roomGroup && typeof roomGroup.add === 'function') {
    roomGroup.add(furnitureContainer);
  }

  function applyTheme(themeId) {
    const assets = themeAssets[themeId] || themeAssets.cozy;
    applyMapToMesh(refs.wallMesh, assets.wall, 0xffffff);
    applyMapToMesh(refs.wainscotMesh, assets.wainscot, 0xffffff);
    applyMapToMesh(refs.rugMesh, assets.rug, 0xffffff);
  }

  function applyBedStyle(bedId) {
    const key = bedAssets[bedId] ? bedId : 'classic';
    const style = bedAssets[key];
    applyColorToMesh(refs.cushBaseMesh, style.base);
    applyColorToMesh(refs.cushRimMesh, style.rim);
    applyColorToMesh(refs.pillowMesh, style.pillow);
    applyMapToMesh(refs.quiltBodyMesh, style.quiltTex, 0xffffff);
    applyColorToMesh(refs.quiltCuffMesh, style.cuff);

    strawberryBedExtras.visible = key === 'strawberry_bed';
    cloudBedExtras.visible = key === 'cloud_bed';
  }

  function applyFurniture(placedIds) {
    const active = placedIds instanceof Set
      ? placedIds
      : new Set(Array.isArray(placedIds) ? placedIds : []);
    for (const [id, itemGroup] of Object.entries(furnitureMap)) {
      itemGroup.visible = active.has(id);
    }
  }

  function update(t, dt) {
    const time = Number.isFinite(t) ? t : 0;
    void dt;

    // 1. Subtle lively bob, head nod, and wing wiggle on the plush chick friend
    const chick = furnitureMap.plush_friend;
    if (chick && chick.visible) {
      const { chickRig, headPivot, leftWingPivot, rightWingPivot } = chick.userData;
      const breath = Math.sin(time * 2.35);
      if (chickRig) {
        chickRig.position.y = 0.003 + 0.00055 * (breath * 0.5 + 0.5);
        chickRig.scale.set(1 - 0.014 * breath, 1 + 0.022 * breath, 1 - 0.014 * breath);
      }
      if (headPivot) {
        const nodWave = Math.sin(time * 1.85);
        headPivot.rotation.x = 0.065 * nodWave + 0.04 * Math.max(0, Math.sin(time * 0.65));
        headPivot.rotation.z = 0.085 * Math.sin(time * 1.12);
        headPivot.rotation.y = 0.06 * Math.sin(time * 0.78);
      }
      const flap = 0.065 * Math.sin(time * 3.7);
      if (leftWingPivot) leftWingPivot.rotation.z = 0.34 + flap;
      if (rightWingPivot) rightWingPivot.rotation.z = -0.34 - flap;
    }

    // 2. Gentle warm rising steam wisps above the mini tea set
    const tea = furnitureMap.tea_table;
    if (tea && tea.visible && tea.userData.steamWisps) {
      for (const w of tea.userData.steamWisps) {
        const cycle = ((time * 0.42 + w.phase) % 1 + 1) % 1;
        w.mesh.position.x = w.ox + Math.sin(time * 1.6 + w.phase) * 0.0014;
        w.mesh.position.y = w.oy + cycle * 0.013;
        w.mesh.position.z = w.oz + Math.cos(time * 1.3 + w.phase) * 0.0010;
        const s = 0.65 + cycle * 0.85;
        w.mesh.scale.setScalar(s);
        w.mat.opacity = Math.sin(cycle * Math.PI) * 0.30;
      }
    }

    // 3. Gentle floating twinkle on the cloud bed's golden star charm
    if (cloudBedExtras.visible && cloudBedExtras.userData.starCharm) {
      const star = cloudBedExtras.userData.starCharm;
      star.position.y = 0.053 + 0.0022 * Math.sin(time * 2.1);
      star.rotation.y = time * 0.9;
    }
  }

  return {
    applyTheme,
    applyBedStyle,
    applyFurniture,
    update,
  };
}
