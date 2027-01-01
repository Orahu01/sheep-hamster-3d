import * as THREE from 'three';

// ============================================================================
// Exported Studio Presets: Poses, Frames, & Captions
// ============================================================================

export const PHOTO_POSES = [
  { id: 'smile',   emoji: '😊', name: 'にっこり', label: '😊 にっこり', say: '😊 はい、チーズ！にっこりだよ〜' },
  { id: 'banzai',  emoji: '🙌', name: 'バンザイ', label: '🙌 バンザイ', say: '🙌 わーい！バンザーイ！' },
  { id: 'hamster', emoji: '🍰', name: 'ハム食い', label: '🍰 ハム食い', say: '🍰 もぐもぐ…ほっぺパンパン！' },
  { id: 'sleepy',  emoji: '😴', name: 'おやすみ', label: '😴 おやすみ', say: '😴 おふとんでパシャリ…すやすや…' },
  { id: 'wheel',   emoji: '🎡', name: 'まわし車', label: '🎡 まわし車', say: '🎡 まわし車でキメ顔ダッシュ！' },
  { id: 'shy',     emoji: '🙈', name: 'てれくさ', label: '🙈 てれくさ', say: '🙈 えへへ…ちょっとてれるなぁ' },
];

export const PHOTO_FRAMES = [
  { id: 'cheki',    emoji: '📷', name: 'チェキ風', label: '📷 チェキ風' },
  { id: 'pastel',   emoji: '🎀', name: 'パステル', label: '🎀 パステル' },
  { id: 'magazine', emoji: '✨', name: '表紙ふう', label: '✨ 表紙ふう' },
  { id: 'clean',    emoji: '🖼️', name: 'シンプル', label: '🖼️ シンプル' },
];

export const PHOTO_CAPTIONS = [
  'きょうのいちまい 🐹',
  'もぐもぐタイム 🍰',
  'おきにいりコーデ ✨',
  'おさんぽびより 🌼',
  'すやすやお昼寝 💤',
];

// ============================================================================
// Constants & Scoped Styles
// ============================================================================

const PHOTO_W = 780;
const PHOTO_H = 1040;
const FONT_ROUND = '"Hiragino Maru Gothic ProN", "Hiragino Sans", "Rounded Mplus 1c", "Noto Sans JP", -apple-system, BlinkMacSystemFont, sans-serif';
const FONT_EDITORIAL = '"Georgia", "Times New Roman", "Hiragino Mincho ProN", serif';
const DEFAULT_WHEEL_POS = new THREE.Vector3(-0.105, 0, -0.036);
const DEFAULT_BED_POS = new THREE.Vector3(0.102, 0, -0.018);

const PHOTO_STUDIO_CSS = `
/* 3D Cheki Photo Studio Overlay (z-index: 40) */
.ps-overlay {
  position: fixed;
  inset: 0;
  z-index: 40;
  pointer-events: none;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  opacity: 0;
  visibility: hidden;
  transition: opacity 220ms ease, visibility 220ms ease;
}
.ps-overlay.open {
  opacity: 1;
  visibility: visible;
}

/* Subtle camera viewfinder corner marks (never intercept touch/drag!) */
.ps-viewfinder {
  position: fixed;
  inset: calc(max(12px, env(safe-area-inset-top)) + 114px) max(18px, env(safe-area-inset-right)) calc(max(14px, env(safe-area-inset-bottom)) + 152px) max(18px, env(safe-area-inset-left));
  pointer-events: none;
  max-width: 520px;
  margin: 0 auto;
}
.ps-corner {
  position: absolute;
  width: 22px;
  height: 22px;
  border-color: rgba(255, 255, 255, 0.72);
  border-style: solid;
  border-width: 0;
  filter: drop-shadow(0 1px 3px rgba(0, 0, 0, 0.28));
}
.ps-corner.tl { top: 0; left: 0; border-top-width: 2.5px; border-left-width: 2.5px; border-top-left-radius: 6px; }
.ps-corner.tr { top: 0; right: 0; border-top-width: 2.5px; border-right-width: 2.5px; border-top-right-radius: 6px; }
.ps-corner.bl { bottom: 0; left: 0; border-bottom-width: 2.5px; border-left-width: 2.5px; border-bottom-left-radius: 6px; }
.ps-corner.br { bottom: 0; right: 0; border-bottom-width: 2.5px; border-right-width: 2.5px; border-bottom-right-radius: 6px; }
@media (max-height: 500px) {
  .ps-viewfinder { display: none; }
}

/* Top Pose & Frame Control Strip */
.ps-top {
  pointer-events: none;
  padding: max(10px, env(safe-area-inset-top)) max(10px, env(safe-area-inset-right)) 6px max(10px, env(safe-area-inset-left));
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 7px;
}
.ps-strip-wrap {
  pointer-events: auto;
  width: min(520px, 100%);
  background: var(--surface, rgba(255, 252, 246, 0.86));
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  border: 1px solid var(--border, rgba(74, 56, 40, 0.14));
  box-shadow: var(--shadow, 0 8px 26px rgba(45, 32, 18, 0.15));
  border-radius: 18px;
  padding: 6px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.ps-scroll-row {
  display: flex;
  align-items: center;
  gap: 6px;
  overflow-x: auto;
  overscroll-behavior-x: contain;
  touch-action: pan-x;
  scrollbar-width: none;
  -ms-overflow-style: none;
  padding: 1px 2px;
}
.ps-scroll-row::-webkit-scrollbar {
  display: none;
}
.ps-pill {
  flex: 0 0 auto;
  min-height: 44px;
  padding: 0 13px;
  border-radius: 999px;
  border: 1px solid var(--border, rgba(74, 56, 40, 0.14));
  background: rgba(255, 255, 255, 0.42);
  color: var(--fg, #2c241d);
  font: inherit;
  font-size: 12.5px;
  font-weight: 700;
  white-space: nowrap;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  touch-action: manipulation;
  transition: transform 110ms ease, background-color 150ms ease, color 150ms ease, border-color 150ms ease;
}
body.night-ui .ps-pill {
  background: rgba(255, 255, 255, 0.08);
}
.ps-pill:active {
  transform: scale(0.95);
}
.ps-pill.active {
  background: var(--accent, #2f7048);
  color: var(--accent-fg, #ffffff);
  border-color: transparent;
  box-shadow: 0 3px 10px rgba(47, 112, 72, 0.28);
}
.ps-pill.ps-frame-pill.active {
  background: linear-gradient(135deg, #e25d76, #ec8357);
  color: #ffffff;
  box-shadow: 0 3px 10px rgba(226, 93, 118, 0.30);
}

/* Bottom Shutter Dock */
.ps-bottom {
  pointer-events: none;
  padding: 6px max(12px, env(safe-area-inset-right)) max(14px, env(safe-area-inset-bottom)) max(12px, env(safe-area-inset-left));
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
}
.ps-caption-pill {
  pointer-events: auto;
  min-height: 44px;
  max-width: min(360px, calc(100vw - 28px));
  padding: 0 16px;
  border-radius: 999px;
  border: 1px solid var(--border, rgba(74, 56, 40, 0.14));
  background: var(--surface, rgba(255, 252, 246, 0.88));
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  box-shadow: var(--shadow, 0 8px 24px rgba(45, 32, 18, 0.15));
  color: var(--fg, #2c241d);
  font: inherit;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  touch-action: manipulation;
  transition: transform 110ms ease;
}
.ps-caption-pill:active {
  transform: scale(0.96);
}
.ps-caption-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ps-caption-cycle {
  font-size: 12px;
  opacity: 0.7;
  flex-shrink: 0;
}

.ps-dock-bar {
  pointer-events: auto;
  width: min(440px, 100%);
  padding: 8px 14px;
  border-radius: 26px;
  background: var(--surface, rgba(255, 252, 246, 0.86));
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  border: 1px solid var(--border, rgba(74, 56, 40, 0.14));
  box-shadow: var(--shadow, 0 10px 28px rgba(45, 32, 18, 0.18));
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  gap: 10px;
}

.ps-back-btn {
  justify-self: start;
  min-height: 44px;
  min-width: 84px;
  padding: 0 14px;
  border-radius: 999px;
  border: 1px solid var(--border, rgba(74, 56, 40, 0.14));
  background: rgba(255, 255, 255, 0.55);
  color: var(--fg, #2c241d);
  font: inherit;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  touch-action: manipulation;
  transition: transform 110ms ease;
}
body.night-ui .ps-back-btn {
  background: rgba(255, 255, 255, 0.10);
}
.ps-back-btn:active {
  transform: scale(0.94);
}

.ps-shutter-btn {
  width: 78px;
  height: 78px;
  border-radius: 50%;
  border: 4px solid #e7be5d;
  background: radial-gradient(circle at 32% 28%, #ffffff 0%, #fffbf0 68%, #f8e8be 100%);
  color: #3a2b1c;
  box-shadow:
    0 0 0 3px rgba(255, 255, 255, 0.85),
    0 8px 22px rgba(176, 128, 32, 0.34),
    inset 0 2px 5px rgba(255, 255, 255, 0.95);
  font: inherit;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1px;
  padding: 0;
  touch-action: manipulation;
  transition: transform 110ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 140ms ease;
}
.ps-shutter-btn:active {
  transform: scale(0.91);
  box-shadow:
    0 0 0 3px rgba(255, 255, 255, 0.75),
    0 4px 12px rgba(176, 128, 32, 0.30);
}
.ps-shutter-ico {
  font-size: 24px;
  line-height: 1;
}
.ps-shutter-lbl {
  font-size: 10px;
  font-weight: 800;
  letter-spacing: -0.02em;
  line-height: 1.1;
}

.ps-orbit-hint {
  justify-self: end;
  font-size: 10.5px;
  font-weight: 700;
  color: var(--muted, #76685b);
  text-align: right;
  line-height: 1.3;
  padding-right: 4px;
}

/* Camera Shutter Flash (z-index: 60) */
.ps-flash {
  position: fixed;
  inset: 0;
  z-index: 60;
  background: #ffffff;
  opacity: 0;
  pointer-events: none;
}
.ps-flash.firing {
  animation: psFlashAnim 420ms cubic-bezier(0.16, 1, 0.3, 1) forwards;
}
@keyframes psFlashAnim {
  0%   { opacity: 0; }
  12%  { opacity: 0.96; }
  34%  { opacity: 0.90; }
  100% { opacity: 0; }
}

/* Photo Preview Modal Dialog (z-index: 50) */
.ps-preview-modal {
  z-index: 50;
  margin: auto;
  padding: 0;
  border: none;
  background: transparent;
  color: var(--fg, #2c241d);
  max-width: min(420px, calc(100vw - 24px));
  max-height: calc(100dvh - max(20px, env(safe-area-inset-top)) - max(20px, env(safe-area-inset-bottom)));
  width: 100%;
  overflow: visible;
}
.ps-preview-modal:modal {
  overscroll-behavior: contain;
}
.ps-preview-modal::backdrop {
  background: rgba(20, 16, 14, 0.70);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  overflow: hidden;
  overscroll-behavior: contain;
}
.ps-preview-modal[open] {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  animation: psModalIn 240ms cubic-bezier(0.22, 1, 0.36, 1);
}
@keyframes psModalIn {
  from { opacity: 0; transform: translateY(14px) scale(0.95); }
  to   { opacity: 1; transform: translateY(0) scale(1); }
}

.ps-preview-card {
  position: relative;
  width: 100%;
  max-height: calc(100dvh - max(24px, env(safe-area-inset-top)) - max(24px, env(safe-area-inset-bottom)));
  overflow-y: auto;
  overscroll-behavior: contain;
  background: var(--surface-solid, #fffdf9);
  border: 1px solid var(--border, rgba(74, 56, 40, 0.14));
  border-radius: 24px;
  padding: 14px 14px calc(14px + env(safe-area-inset-bottom, 0px) * 0.25);
  box-shadow: 0 22px 60px rgba(0, 0, 0, 0.38);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}
.ps-preview-title {
  margin: 0;
  font-size: 14px;
  font-weight: 800;
  color: var(--fg, #2c241d);
  display: flex;
  align-items: center;
  gap: 6px;
}
.ps-preview-img-wrap {
  width: 100%;
  display: flex;
  justify-content: center;
  align-items: center;
}
.ps-preview-img {
  display: block;
  max-width: 100%;
  max-height: min(58dvh, 480px);
  width: auto;
  height: auto;
  aspect-ratio: 3 / 4;
  object-fit: contain;
  border-radius: 14px;
  box-shadow: 0 10px 28px rgba(32, 22, 14, 0.22);
  background: #f5efe4;
}

.ps-preview-actions {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.ps-btn-save {
  width: 100%;
  min-height: 48px;
  border: none;
  border-radius: 15px;
  background: linear-gradient(135deg, #2f7048, #429461);
  color: #ffffff;
  font: inherit;
  font-size: 15px;
  font-weight: 800;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  box-shadow: 0 6px 18px rgba(47, 112, 72, 0.30);
  touch-action: manipulation;
  transition: transform 110ms ease, filter 120ms ease;
}
.ps-btn-save:active {
  transform: scale(0.97);
}
.ps-preview-subrow {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  width: 100%;
}
.ps-btn-sec {
  min-height: 44px;
  border-radius: 13px;
  border: 1px solid var(--border, rgba(74, 56, 40, 0.16));
  background: transparent;
  color: var(--fg, #2c241d);
  font: inherit;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  touch-action: manipulation;
  transition: transform 110ms ease, background-color 140ms ease;
}
.ps-btn-sec:active {
  transform: scale(0.96);
}
.ps-btn-retake {
  background: var(--accent-soft, #e3f2e8);
  border-color: transparent;
}

/* Friendly Save Toast inside Preview Modal */
.ps-toast {
  position: absolute;
  top: 52px;
  left: 50%;
  transform: translateX(-50%) translateY(-8px);
  padding: 9px 18px;
  border-radius: 999px;
  background: rgba(34, 28, 24, 0.92);
  color: #ffffff;
  font-size: 13.5px;
  font-weight: 800;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.30);
  white-space: nowrap;
  pointer-events: none;
  opacity: 0;
  transition: opacity 200ms ease, transform 200ms ease;
}
.ps-toast.show {
  opacity: 1;
  transform: translateX(-50%) translateY(0);
}
`;

// ============================================================================
// Canvas 2D Helpers & High-Res 780x1040 Frame Compositors
// ============================================================================

function formatDateDot(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}.${m}.${d}`;
}

function formatFilenameStamp(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  const ss = String(date.getSeconds()).padStart(2, '0');
  return `sheep-hamster-cheki-${y}${m}${d}-${hh}${mm}${ss}.png`;
}

function roundedRectPath(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

/**
 * Smart center-crop aspect-fill into destination rectangle (never stretches or distorts).
 */
function drawCoverImage(ctx, srcCanvas, dx, dy, dw, dh) {
  const srcW = srcCanvas.width || srcCanvas.clientWidth || 1;
  const srcH = srcCanvas.height || srcCanvas.clientHeight || 1;
  const srcAspect = srcW / srcH;
  const dstAspect = dw / dh;

  let sx = 0;
  let sy = 0;
  let sw = srcW;
  let sh = srcH;

  if (srcAspect > dstAspect) {
    sw = srcH * dstAspect;
    sx = (srcW - sw) * 0.5;
  } else {
    sh = srcW / dstAspect;
    sy = (srcH - sh) * 0.5;
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(srcCanvas, sx, sy, sw, sh, dx, dy, dw, dh);
}

function drawHeart(ctx, cx, cy, size, fillStyle, rotation = 0) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rotation);
  ctx.scale(size, size);
  ctx.beginPath();
  ctx.moveTo(0, 0.36);
  ctx.bezierCurveTo(-0.55, -0.05, -0.62, -0.58, -0.26, -0.62);
  ctx.bezierCurveTo(-0.06, -0.64, 0, -0.44, 0, -0.34);
  ctx.bezierCurveTo(0, -0.44, 0.06, -0.64, 0.26, -0.62);
  ctx.bezierCurveTo(0.62, -0.58, 0.55, -0.05, 0, 0.36);
  ctx.closePath();
  ctx.fillStyle = fillStyle;
  ctx.fill();
  ctx.restore();
}

function drawSparkle(ctx, cx, cy, size, fillStyle, rotation = 0) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rotation);
  ctx.beginPath();
  const inner = size * 0.26;
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4;
    const r = i % 2 === 0 ? size : inner;
    const px = Math.cos(angle) * r;
    const py = Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = fillStyle;
  ctx.fill();
  ctx.restore();
}

function drawStar(ctx, cx, cy, outerR, innerR, points, fillStyle, rotation = -Math.PI / 2) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rotation);
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const angle = (i * Math.PI) / points;
    const r = i % 2 === 0 ? outerR : innerR;
    const px = Math.cos(angle) * r;
    const py = Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = fillStyle;
  ctx.fill();
  ctx.restore();
}

function renderChekiFrame(ctx, srcCanvas, { caption, dateStr, level }) {
  // Glossy warm pearl Polaroid paper base
  const bg = ctx.createLinearGradient(0, 0, PHOTO_W, PHOTO_H);
  bg.addColorStop(0, '#fffefb');
  bg.addColorStop(0.55, '#fdfaf3');
  bg.addColorStop(1, '#f5efe3');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, PHOTO_W, PHOTO_H);

  // Subtle card edge frame
  ctx.strokeStyle = 'rgba(130, 108, 84, 0.16)';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, PHOTO_W - 4, PHOTO_H - 4);

  // Photo window
  const px = 46;
  const py = 50;
  const pw = PHOTO_W - 92; // 688
  const ph = 758;

  ctx.save();
  roundedRectPath(ctx, px, py, pw, ph, 10);
  ctx.clip();
  drawCoverImage(ctx, srcCanvas, px, py, pw, ph);

  // Subtle top/left inner shadow so the photo sits cleanly recessed inside the Cheki border
  const topInset = ctx.createLinearGradient(0, py, 0, py + 24);
  topInset.addColorStop(0, 'rgba(34, 24, 16, 0.22)');
  topInset.addColorStop(1, 'rgba(34, 24, 16, 0)');
  ctx.fillStyle = topInset;
  ctx.fillRect(px, py, pw, 24);

  const leftInset = ctx.createLinearGradient(px, 0, px + 18, 0);
  leftInset.addColorStop(0, 'rgba(34, 24, 16, 0.14)');
  leftInset.addColorStop(1, 'rgba(34, 24, 16, 0)');
  ctx.fillStyle = leftInset;
  ctx.fillRect(px, py, 18, ph);

  // Gentle glossy sheen diagonally across the instant photo
  const gloss = ctx.createLinearGradient(px, py, px + pw * 0.75, py + ph * 0.65);
  gloss.addColorStop(0, 'rgba(255, 255, 255, 0.14)');
  gloss.addColorStop(0.42, 'rgba(255, 255, 255, 0.02)');
  gloss.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = gloss;
  ctx.fillRect(px, py, pw, ph);
  ctx.restore();

  // Crisp mat lip around photo window
  ctx.save();
  roundedRectPath(ctx, px, py, pw, ph, 10);
  ctx.strokeStyle = 'rgba(72, 54, 38, 0.16)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.restore();

  // Warm handwritten-style highlighter swoosh behind caption
  ctx.save();
  roundedRectPath(ctx, 130, 892, PHOTO_W - 260, 22, 11);
  ctx.fillStyle = 'rgba(247, 212, 138, 0.34)';
  ctx.fill();
  ctx.restore();

  // Handwritten-feel caption
  ctx.save();
  ctx.fillStyle = '#3b2d22';
  ctx.font = `700 36px ${FONT_ROUND}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(caption, PHOTO_W * 0.5, 892, PHOTO_W - 120);
  ctx.restore();

  // Subtle decorative divider line
  ctx.save();
  ctx.strokeStyle = 'rgba(138, 120, 100, 0.18)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(64, 938);
  ctx.lineTo(PHOTO_W - 64, 938);
  ctx.stroke();
  ctx.restore();

  // Date stamp on bottom-left
  ctx.save();
  ctx.fillStyle = '#8b7a6a';
  ctx.font = `700 22px "SF Mono", "Menlo", "Consolas", ${FONT_ROUND}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(dateStr, 60, 980);
  ctx.fillStyle = '#b4a595';
  ctx.font = `700 13px ${FONT_ROUND}`;
  ctx.fillText('SHEEP HAMSTER MEMORIES', 60, 1008);
  ctx.restore();

  // Cute tilted Lv.X heart stamp badge on bottom-right
  ctx.save();
  ctx.translate(PHOTO_W - 134, 982);
  ctx.rotate(-0.07);
  roundedRectPath(ctx, -78, -26, 156, 52, 26);
  ctx.fillStyle = 'rgba(226, 93, 118, 0.12)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(226, 93, 118, 0.68)';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([6, 4]);
  ctx.stroke();
  ctx.setLineDash([]);
  drawHeart(ctx, -40, 3, 21, '#e25d76', -0.08);
  ctx.fillStyle = '#c8425e';
  ctx.font = `800 24px ${FONT_ROUND}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`Lv.${level}`, -14, 1);
  ctx.restore();
}

function renderPastelFrame(ctx, srcCanvas, { caption, dateStr, level }) {
  // Soft warm blush-cream gradient background
  const bg = ctx.createLinearGradient(0, 0, PHOTO_W, PHOTO_H);
  bg.addColorStop(0, '#fff2f5');
  bg.addColorStop(0.48, '#fff9ef');
  bg.addColorStop(1, '#fceff4');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, PHOTO_W, PHOTO_H);

  // Decorative pastel border dots around perimeter
  const dotColors = ['#f6a9bf', '#f8d37b', '#a8d9bc', '#b7d2f8', '#dcbcf5'];
  let idx = 0;
  for (let x = 32; x <= PHOTO_W - 32; x += 42) {
    ctx.fillStyle = dotColors[idx++ % dotColors.length];
    ctx.beginPath(); ctx.arc(x, 22, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = dotColors[idx++ % dotColors.length];
    ctx.beginPath(); ctx.arc(x, PHOTO_H - 22, 6, 0, Math.PI * 2); ctx.fill();
  }
  for (let y = 62; y <= PHOTO_H - 62; y += 42) {
    ctx.fillStyle = dotColors[idx++ % dotColors.length];
    ctx.beginPath(); ctx.arc(22, y, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = dotColors[idx++ % dotColors.length];
    ctx.beginPath(); ctx.arc(PHOTO_W - 22, y, 6, 0, Math.PI * 2); ctx.fill();
  }

  // Soft pastel outer inner-card hairline
  ctx.save();
  roundedRectPath(ctx, 38, 42, PHOTO_W - 76, PHOTO_H - 84, 34);
  ctx.strokeStyle = 'rgba(235, 148, 174, 0.45)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();

  // Photo window with cozy white mat & rose shadow
  const px = 62;
  const py = 84;
  const pw = PHOTO_W - 124; // 656
  const ph = 720;

  ctx.save();
  ctx.shadowColor = 'rgba(214, 120, 146, 0.24)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 10;
  roundedRectPath(ctx, px - 10, py - 10, pw + 20, ph + 20, 32);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.restore();

  ctx.save();
  roundedRectPath(ctx, px, py, pw, ph, 24);
  ctx.clip();
  drawCoverImage(ctx, srcCanvas, px, py, pw, ph);
  ctx.restore();

  // Soft pastel frame lip
  ctx.save();
  roundedRectPath(ctx, px, py, pw, ph, 24);
  ctx.strokeStyle = 'rgba(242, 165, 188, 0.50)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();

  // Top centered pastel ribbon tag
  ctx.save();
  roundedRectPath(ctx, PHOTO_W * 0.5 - 150, 48, 300, 44, 22);
  ctx.fillStyle = '#fffdf9';
  ctx.fill();
  ctx.strokeStyle = '#f3a4bc';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  drawHeart(ctx, PHOTO_W * 0.5 - 118, 72, 13, '#ec7796');
  drawHeart(ctx, PHOTO_W * 0.5 + 118, 72, 13, '#ec7796');
  ctx.fillStyle = '#c85877';
  ctx.font = `800 19px ${FONT_ROUND}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('ひつじハムスター', PHOTO_W * 0.5, 70);
  ctx.restore();

  // Decorative corner hearts, stars, and sparkles
  drawHeart(ctx, 74, 96, 30, '#f38ca8', -0.24);
  drawSparkle(ctx, 114, 74, 15, '#f6c758', 0.2);
  drawStar(ctx, 64, 138, 12, 5.5, 5, '#9ed6b5', 0.2);

  drawStar(ctx, PHOTO_W - 76, 98, 22, 10, 5, '#f7cb5c', -0.2);
  drawHeart(ctx, PHOTO_W - 114, 78, 18, '#f59bb6', 0.22);
  drawSparkle(ctx, PHOTO_W - 64, 140, 14, '#c7aef2');

  drawStar(ctx, 78, py + ph - 12, 19, 8.5, 5, '#a2d7b8', 0.15);
  drawHeart(ctx, 114, py + ph + 8, 18, '#f38ca8', -0.18);

  drawHeart(ctx, PHOTO_W - 78, py + ph - 10, 26, '#f38ca8', 0.20);
  drawSparkle(ctx, PHOTO_W - 116, py + ph + 10, 16, '#f7cb5c');

  // Soft cream caption pill box
  ctx.save();
  roundedRectPath(ctx, 84, 842, PHOTO_W - 168, 78, 39);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(242, 165, 188, 0.60)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.fillStyle = '#5a3a46';
  ctx.font = `700 34px ${FONT_ROUND}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(caption, PHOTO_W * 0.5, 881, PHOTO_W - 220);
  ctx.restore();

  // Bottom date & Lv badge
  ctx.save();
  ctx.fillStyle = '#a47987';
  ctx.font = `700 21px ${FONT_ROUND}`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText(dateStr, PHOTO_W * 0.5 - 16, 958);

  roundedRectPath(ctx, PHOTO_W * 0.5 + 12, 939, 118, 38, 19);
  ctx.fillStyle = '#f58ca8';
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 19px ${FONT_ROUND}`;
  ctx.textAlign = 'center';
  ctx.fillText(`★ Lv.${level}`, PHOTO_W * 0.5 + 71, 958);
  ctx.restore();
}

function renderMagazineFrame(ctx, srcCanvas, { caption, dateStr, level }) {
  // Full-bleed glossy cover photo
  drawCoverImage(ctx, srcCanvas, 0, 0, PHOTO_W, PHOTO_H);

  // Subtle top editorial scrim for ultra-crisp masthead legibility
  const topScrim = ctx.createLinearGradient(0, 0, 0, 230);
  topScrim.addColorStop(0, 'rgba(24, 18, 15, 0.58)');
  topScrim.addColorStop(0.6, 'rgba(24, 18, 15, 0.24)');
  topScrim.addColorStop(1, 'rgba(24, 18, 15, 0)');
  ctx.fillStyle = topScrim;
  ctx.fillRect(0, 0, PHOTO_W, 230);

  // Subtle bottom scrim for caption banner contrast
  const botScrim = ctx.createLinearGradient(0, PHOTO_H - 220, 0, PHOTO_H);
  botScrim.addColorStop(0, 'rgba(24, 18, 15, 0)');
  botScrim.addColorStop(1, 'rgba(24, 18, 15, 0.55)');
  ctx.fillStyle = botScrim;
  ctx.fillRect(0, PHOTO_H - 220, PHOTO_W, 220);

  // Thin crisp white magazine cover border
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.lineWidth = 3;
  ctx.strokeRect(16, 16, PHOTO_W - 32, PHOTO_H - 32);
  ctx.restore();

  // Editorial Masthead Title: "SHEEP HAMSTER LIFE"
  ctx.save();
  ctx.shadowColor = 'rgba(20, 14, 10, 0.45)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 3;
  ctx.fillStyle = '#fffdf8';
  ctx.font = `900 50px ${FONT_EDITORIAL}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText('SHEEP HAMSTER LIFE', PHOTO_W * 0.5, 34, PHOTO_W - 72);
  ctx.restore();

  // Gold editorial hairline under masthead
  ctx.save();
  ctx.fillStyle = '#f3cf76';
  ctx.fillRect(42, 98, PHOTO_W - 84, 3);
  ctx.restore();

  // Issue date pill (top-left)
  ctx.save();
  roundedRectPath(ctx, 42, 114, 214, 38, 19);
  ctx.fillStyle = 'rgba(255, 252, 246, 0.90)';
  ctx.fill();
  ctx.fillStyle = '#362a20';
  ctx.font = `800 17px ${FONT_ROUND}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${dateStr} ISSUE`, 42 + 107, 133);
  ctx.restore();

  // "SPECIAL ISSUE ★ Lv.X" badge (top-right)
  ctx.save();
  const badgeW = 248;
  const badgeX = PHOTO_W - 42 - badgeW;
  roundedRectPath(ctx, badgeX, 114, badgeW, 38, 19);
  const badgeGrad = ctx.createLinearGradient(badgeX, 114, badgeX + badgeW, 152);
  badgeGrad.addColorStop(0, '#e25d76');
  badgeGrad.addColorStop(1, '#eb8a52');
  ctx.fillStyle = badgeGrad;
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 17px ${FONT_ROUND}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`SPECIAL ISSUE ★ Lv.${level}`, badgeX + badgeW * 0.5, 133, badgeW - 18);
  ctx.restore();

  // Cute decorative side editorial teaser badge (subtle, left edge)
  ctx.save();
  roundedRectPath(ctx, 42, 170, 154, 32, 8);
  ctx.fillStyle = 'rgba(255, 224, 138, 0.92)';
  ctx.fill();
  ctx.fillStyle = '#4a3212';
  ctx.font = `800 15px ${FONT_ROUND}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('♥ ふわふわ特大号', 42 + 77, 186);
  ctx.restore();

  // Bottom editorial caption banner
  ctx.save();
  const bx = 38;
  const by = PHOTO_H - 156;
  const bw = PHOTO_W - 76;
  const bh = 114;
  ctx.shadowColor = 'rgba(0, 0, 0, 0.25)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  roundedRectPath(ctx, bx, by, bw, bh, 18);
  ctx.fillStyle = 'rgba(255, 252, 246, 0.93)';
  ctx.fill();
  ctx.restore();

  // Accent bar on left of bottom banner
  ctx.save();
  roundedRectPath(ctx, bx + 16, by + 18, 8, bh - 36, 4);
  ctx.fillStyle = '#e25d76';
  ctx.fill();

  ctx.fillStyle = '#a06e50';
  ctx.font = `800 14px ${FONT_ROUND}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText("TODAY'S COVER STORY", bx + 38, by + 18);

  ctx.fillStyle = '#2c241d';
  ctx.font = `800 34px ${FONT_ROUND}`;
  ctx.textBaseline = 'middle';
  ctx.fillText(caption, bx + 38, by + 72, bw - 144);

  // Cute mini magazine barcode motif on bottom-right of banner
  const codeX = bx + bw - 82;
  const codeY = by + 28;
  ctx.fillStyle = 'rgba(44, 36, 29, 0.72)';
  const bars = [3, 1.5, 4, 2, 1.5, 3.5, 2, 4.5, 1.5, 3, 2, 3.5];
  let cx = codeX;
  for (let i = 0; i < bars.length; i++) {
    ctx.fillRect(cx, codeY, bars[i], 46);
    cx += bars[i] + (i % 2 === 0 ? 2.5 : 2);
  }
  ctx.font = `700 10px "SF Mono", monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText(`NO.${String(level).padStart(3, '0')}`, codeX + 30, codeY + 50);
  ctx.restore();
}

function renderCleanFrame(ctx, srcCanvas, { caption, dateStr, level }) {
  // Full-bleed crisp photo
  drawCoverImage(ctx, srcCanvas, 0, 0, PHOTO_W, PHOTO_H);

  // Subtle refined inner hairline
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.lineWidth = 2;
  roundedRectPath(ctx, 14, 14, PHOTO_W - 28, PHOTO_H - 28, 16);
  ctx.stroke();
  ctx.restore();

  // Subtle neat rounded date + caption corner pill (bottom-left)
  ctx.save();
  ctx.font = `700 24px ${FONT_ROUND}`;
  const capW = ctx.measureText(caption).width;
  const metaText = `${dateStr}  •  Lv.${level}`;
  ctx.font = `700 16px ${FONT_ROUND}`;
  const metaW = ctx.measureText(metaText).width;

  const pillW = Math.min(PHOTO_W - 56, Math.max(capW, metaW) + 48);
  const pillH = 78;
  const pillX = 28;
  const pillY = PHOTO_H - 28 - pillH;

  roundedRectPath(ctx, pillX, pillY, pillW, pillH, 20);
  ctx.fillStyle = 'rgba(28, 22, 18, 0.56)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.30)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = `700 24px ${FONT_ROUND}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(caption, pillX + 24, pillY + 28, pillW - 48);

  ctx.fillStyle = 'rgba(255, 246, 234, 0.88)';
  ctx.font = `700 16px ${FONT_ROUND}`;
  ctx.fillText(metaText, pillX + 24, pillY + 56, pillW - 48);
  ctx.restore();
}

function composePhotoCanvas(srcCanvas, { frameId, caption, level, date = new Date() }) {
  const out = document.createElement('canvas');
  out.width = PHOTO_W;
  out.height = PHOTO_H;
  const ctx = out.getContext('2d');
  const meta = {
    caption: caption || PHOTO_CAPTIONS[0],
    dateStr: formatDateDot(date),
    level: Math.max(1, Number(level) || 1),
  };

  if (frameId === 'pastel') {
    renderPastelFrame(ctx, srcCanvas, meta);
  } else if (frameId === 'magazine') {
    renderMagazineFrame(ctx, srcCanvas, meta);
  } else if (frameId === 'clean') {
    renderCleanFrame(ctx, srcCanvas, meta);
  } else {
    renderChekiFrame(ctx, srcCanvas, meta);
  }
  return out;
}

function canvasToPngBlob(canvas) {
  return new Promise((resolve, reject) => {
    if (typeof canvas.toBlob === 'function') {
      canvas.toBlob((blob) => {
        if (blob) {
          resolve(blob);
          return;
        }
        try {
          resolve(dataUrlToBlob(canvas.toDataURL('image/png')));
        } catch (err) {
          reject(err);
        }
      }, 'image/png');
    } else {
      try {
        resolve(dataUrlToBlob(canvas.toDataURL('image/png')));
      } catch (err) {
        reject(err);
      }
    }
  });
}

function dataUrlToBlob(dataUrl) {
  const [header, b64] = dataUrl.split(',');
  const mimeMatch = header.match(/:(.*?);/);
  const mime = mimeMatch ? mimeMatch[1] : 'image/png';
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

// ============================================================================
// 3D Photo Pose Overrides (all 6 PHOTO_POSES)
// ============================================================================

function computePoseOverrides(poseId, t, rig, floorY, roomRefs) {
  const base = (rig && rig.basePos) ? rig.basePos : { x: 0, y: 0.003, z: 0 };
  const fy = typeof floorY === 'number' ? floorY : 0;

  const out = {
    showPlate: false,
    showHeld: false,
    showFork: false,
    showPlateFork: false,
    showForkBite: false,
    showBlanket: false,
    wheelSpin: 0,
    bodyX: base.x,
    bodyY: base.y,
    bodyZ: base.z,
    bodyRotX: 0,
    bodyRotY: 0,
    bodyRotZ: 0,
    bodyScaleX: 1.0,
    bodyScaleY: 1.0,
    bodyScaleZ: 1.0,
    headPitch: 0,
    headRoll: 0,
    headYaw: 0,
    headRoundCompY: 1.0,
    armRX: 0,
    armRY: 0,
    armRZ: 0,
    armLX: 0,
    armLY: 0,
    armLZ: 0,
    footRX: 0,
    footLX: 0,
    mouthOpen: 0.28,
    targetPuff: 0.0,
    squint: 0.0,
    hug: 0.0,
    noseTwitch: 0.0,
    heldScale: 1.0,
    heldJigY: 0.0,
    heldTilt: 0.0,
  };

  if (poseId === 'banzai') {
    const hop = Math.abs(Math.sin(t * 4.4));
    const wave = Math.sin(t * 6.5);
    out.bodyY = base.y + 0.0055 * hop;
    out.bodyScaleX = 1.02 - 0.03 * hop;
    out.bodyScaleY = 0.98 + 0.05 * hop;
    out.bodyRotX = -0.05;
    out.bodyRotY = 0.08 * Math.sin(t * 2.2);
    out.bodyRotZ = 0.05 * Math.sin(t * 4.4);
    out.headPitch = -0.13;
    out.headRoll = 0.09 * Math.sin(t * 2.8);
    out.headYaw = 0.05 * Math.sin(t * 2.2);
    // Both arms raised joyfully upward & outward in a clear V-shape angled slightly forward
    out.armRX = 0.34;
    out.armRY = 0;
    out.armRZ = -2.28 - 0.12 * wave;
    out.armLX = 0.34;
    out.armLY = 0;
    out.armLZ = 2.28 + 0.12 * wave;
    out.footRX = 0.14 * hop;
    out.footLX = -0.14 * hop;
    out.mouthOpen = 0.78 + 0.10 * hop;
    out.targetPuff = 0.15;
    out.squint = 0.65;
    return out;
  }

  if (poseId === 'hamster') {
    const fast = Math.sin(t * 36) * 0.5 + 0.5;
    const alt = Math.sin(t * 24);
    out.showPlate = true;
    out.showHeld = true;
    out.showFork = false;
    out.showPlateFork = true;
    out.hug = 1.0;
    out.bodyScaleX = 0.84 + 0.018 * fast;
    out.bodyScaleY = 0.76 - 0.018 * fast;
    out.bodyScaleZ = 0.88;
    out.headRoundCompY = 1.09;
    out.bodyRotX = 0.18 + 0.025 * fast;
    out.bodyZ = base.z + 0.006;
    out.headPitch = 0.08 + 0.04 * fast;
    out.headRoll = 0.08 * Math.sin(t * 3.5);
    out.armRX = -0.22 + 0.06 * alt;
    out.armRY = 0.82 + 0.04 * Math.cos(t * 18);
    out.armRZ = -0.34;
    out.armLX = -0.28 - 0.06 * alt;
    out.armLY = -0.86 - 0.04 * Math.cos(t * 18);
    out.armLZ = 0.36;
    out.mouthOpen = 0.14 + 0.42 * fast;
    out.targetPuff = 0.92;
    out.squint = 0.38;
    out.noseTwitch = Math.sin(t * 42);
    out.heldScale = 0.72;
    out.heldJigY = -0.0014 + 0.0012 * fast;
    out.heldTilt = 0.12 * alt;
    return out;
  }

  if (poseId === 'sleepy') {
    const breath = Math.sin(t * 1.65) * 0.5 + 0.5;
    const bGrp = roomRefs && roomRefs.cushion;
    const bPos = (bGrp && bGrp.position) ? bGrp.position : DEFAULT_BED_POS;
    const bRot = (bGrp && bGrp.rotation && typeof bGrp.rotation.y === 'number') ? bGrp.rotation.y : -0.35;
    const zL = 0.041;
    const yL = 0.036 + 0.0012 * breath;

    out.showFork = false;
    out.showBlanket = true;
    out.bodyScaleX = 0.82;
    out.bodyScaleY = 0.82;
    out.bodyScaleZ = 0.82;
    out.bodyX = bPos.x + zL * Math.sin(bRot);
    out.bodyY = fy + yL;
    out.bodyZ = bPos.z + zL * Math.cos(bRot);
    out.bodyRotY = bRot;
    out.bodyRotX = -Math.PI * 0.45;
    out.bodyRotZ = 0.04;
    out.headPitch = 0.14 + 0.03 * breath;
    out.headRoll = 0.08;
    out.armRX = 0.12;
    out.armRY = 0.10;
    out.armRZ = -0.18;
    out.armLX = 0.12;
    out.armLY = -0.10;
    out.armLZ = 0.18;
    out.mouthOpen = 0.08 + 0.12 * breath;
    out.targetPuff = 0.08;
    out.squint = 1.0;
    return out;
  }

  if (poseId === 'wheel') {
    const wGrp = roomRefs && roomRefs.wheelGrp;
    const wPos = (wGrp && wGrp.position) ? wGrp.position : DEFAULT_WHEEL_POS;
    const wRot = (wGrp && wGrp.rotation && typeof wGrp.rotation.y === 'number') ? wGrp.rotation.y : 0.42;
    const sprintRate = 22.0;
    const stride = Math.sin(t * sprintRate);
    const bounce = Math.abs(Math.cos(t * sprintRate));
    const xL = 0.008;
    const yL = 0.016 + 0.005 * bounce;
    const zL = 0.004;

    out.showFork = false;
    out.wheelSpin = 14.0;
    out.bodyScaleX = 0.78;
    out.bodyScaleY = 0.78;
    out.bodyScaleZ = 0.80;
    out.bodyX = wPos.x + xL * Math.cos(wRot) + zL * Math.sin(wRot);
    out.bodyY = fy + yL;
    out.bodyZ = wPos.z - xL * Math.sin(wRot) + zL * Math.cos(wRot);
    out.bodyRotY = wRot + Math.PI * 0.48;
    out.bodyRotX = 0.26;
    out.bodyRotZ = 0.06 * stride;
    out.armRX = -0.65 + 0.72 * stride;
    out.armRZ = -0.18;
    out.armLX = -0.65 - 0.72 * stride;
    out.armLZ = 0.18;
    out.footRX = 0.76 * stride;
    out.footLX = -0.76 * stride;
    out.headPitch = -0.14 + 0.05 * bounce;
    out.headRoll = 0.07 * stride;
    out.headYaw = -0.26; // Subtle photogenic glance toward camera
    out.mouthOpen = 0.46 + 0.20 * bounce;
    out.targetPuff = 0.12;
    out.squint = 0.24;
    return out;
  }

  if (poseId === 'shy') {
    const sway = Math.sin(t * 2.6);
    const wiggle = Math.sin(t * 4.2);
    out.showFork = false;
    out.hug = 0.92;
    out.bodyY = base.y + 0.0012 * Math.abs(sway);
    out.bodyScaleX = 0.99;
    out.bodyScaleY = 0.95;
    out.bodyScaleZ = 0.99;
    out.headRoundCompY = 1.03;
    out.bodyRotX = 0.06;
    out.bodyRotY = 0.16 + 0.06 * sway;
    out.bodyRotZ = 0.05 * sway;
    out.headPitch = 0.11;
    out.headRoll = 0.18 + 0.04 * sway;
    out.headYaw = -0.14;
    // Little paws raised inward & forward to cup blushing cheeks
    out.armRX = -2.05 + 0.06 * wiggle;
    out.armRY = 0.10;
    out.armRZ = 0.48 + 0.04 * wiggle;
    out.armLX = -2.05 - 0.06 * wiggle;
    out.armLY = -0.10;
    out.armLZ = -0.48 - 0.04 * wiggle;
    out.mouthOpen = 0.16;
    out.targetPuff = 0.36;
    out.squint = 0.62;
    return out;
  }

  // Default: 'smile' (😊 にっこり)
  const bob = Math.abs(Math.sin(t * 3.0));
  out.showFork = true;
  out.bodyY = base.y + 0.0020 * bob;
  out.bodyRotY = 0.06 * Math.sin(t * 1.4);
  out.headPitch = -0.05;
  out.headRoll = 0.09 * Math.sin(t * 1.8);
  out.headYaw = 0.06 * Math.sin(t * 1.1);
  out.armRX = -0.20;
  out.armRY = 0.08;
  out.armRZ = -0.14;
  out.armLX = -0.88;
  out.armLY = 0;
  out.armLZ = 0.80 + 0.18 * Math.sin(t * 4.8);
  out.mouthOpen = 0.48 + 0.06 * bob;
  out.targetPuff = 0.12;
  out.squint = 0.44;
  return out;
}

// ============================================================================
// Photo Studio Controller Factory
// ============================================================================

export function createPhotoStudio(deps = {}) {
  let openState = false;
  let currentPose = PHOTO_POSES[0].id;
  let currentFrame = PHOTO_FRAMES[0].id;
  let captionIdx = 0;
  let diaryLoggedThisSession = false;
  let isCapturing = false;
  let lastBlob = null;
  let lastBlobUrl = null;
  let lastFilename = 'sheep-hamster-cheki.png';
  let previewOpenTimer = null;
  let toastTimer = null;

  // 1. Inject scoped styles once
  if (!document.getElementById('photo-studio-styles')) {
    const styleEl = document.createElement('style');
    styleEl.id = 'photo-studio-styles';
    styleEl.textContent = PHOTO_STUDIO_CSS;
    document.head.appendChild(styleEl);
  }

  // 2. Build overlay DOM & append to document.body
  const overlayEl = document.createElement('div');
  overlayEl.id = 'ps-overlay';
  overlayEl.className = 'ps-overlay';
  overlayEl.setAttribute('aria-hidden', 'true');
  overlayEl.innerHTML = `
    <div class="ps-viewfinder" aria-hidden="true">
      <span class="ps-corner tl"></span>
      <span class="ps-corner tr"></span>
      <span class="ps-corner bl"></span>
      <span class="ps-corner br"></span>
    </div>

    <div class="ps-top">
      <div class="ps-strip-wrap">
        <div class="ps-scroll-row" id="ps-pose-row" role="group" aria-label="ポーズ選択">
          ${PHOTO_POSES.map((p, i) => `
            <button type="button" class="ps-pill ps-pose-pill${i === 0 ? ' active' : ''}" data-pose="${p.id}" aria-pressed="${i === 0 ? 'true' : 'false'}">${p.label}</button>
          `).join('')}
        </div>
        <div class="ps-scroll-row" id="ps-frame-row" role="group" aria-label="フレーム選択">
          ${PHOTO_FRAMES.map((f, i) => `
            <button type="button" class="ps-pill ps-frame-pill${i === 0 ? ' active' : ''}" data-frame="${f.id}" aria-pressed="${i === 0 ? 'true' : 'false'}">${f.label}</button>
          `).join('')}
        </div>
      </div>
    </div>

    <div class="ps-bottom">
      <button type="button" class="ps-caption-pill" id="ps-caption-btn" aria-label="ひとことコメントを切り替え">
        <span class="ps-caption-text" id="ps-caption-text">${PHOTO_CAPTIONS[0]}</span>
        <span class="ps-caption-cycle" aria-hidden="true">↻</span>
      </button>

      <div class="ps-dock-bar">
        <button type="button" class="ps-back-btn" id="ps-back-btn">✕ もどる</button>
        <button type="button" class="ps-shutter-btn" id="ps-shutter-btn" aria-label="写真を撮影する">
          <span class="ps-shutter-ico" aria-hidden="true">📸</span>
          <span class="ps-shutter-lbl">パシャッ！</span>
        </button>
        <div class="ps-orbit-hint" aria-hidden="true">ドラッグ回転<br>ピンチ拡大</div>
      </div>
    </div>
  `;

  // Shutter flash layer (z-index: 60)
  const flashEl = document.createElement('div');
  flashEl.id = 'ps-flash';
  flashEl.className = 'ps-flash';
  flashEl.setAttribute('aria-hidden', 'true');

  // Native accessible Preview Modal <dialog> (z-index: 50)
  const previewDialog = document.createElement('dialog');
  previewDialog.id = 'ps-preview-modal';
  previewDialog.className = 'ps-preview-modal';
  previewDialog.setAttribute('closedby', 'any');
  previewDialog.setAttribute('aria-labelledby', 'ps-preview-title');
  previewDialog.innerHTML = `
    <div class="ps-preview-card">
      <h1 class="ps-preview-title" id="ps-preview-title">📷 記念チェキができたよ！</h1>
      <div class="ps-preview-img-wrap">
        <img class="ps-preview-img" id="ps-preview-img" alt="撮影したひつじハムスターの記念チェキ" />
      </div>
      <div class="ps-preview-actions">
        <button type="button" class="ps-btn-save" id="ps-save-btn" autofocus>💾 スマホに保存</button>
        <div class="ps-preview-subrow">
          <button type="button" class="ps-btn-sec ps-btn-retake" id="ps-retake-btn">🔄 もう1枚とる</button>
          <button type="button" class="ps-btn-sec" id="ps-done-btn">✕ おわる</button>
        </div>
      </div>
      <div class="ps-toast" id="ps-toast" role="status" aria-live="polite"></div>
    </div>
  `;

  document.body.append(overlayEl, previewDialog, flashEl);

  // Element refs
  const poseRow = overlayEl.querySelector('#ps-pose-row');
  const frameRow = overlayEl.querySelector('#ps-frame-row');
  const captionBtn = overlayEl.querySelector('#ps-caption-btn');
  const captionTextEl = overlayEl.querySelector('#ps-caption-text');
  const backBtn = overlayEl.querySelector('#ps-back-btn');
  const shutterBtn = overlayEl.querySelector('#ps-shutter-btn');
  const previewImg = previewDialog.querySelector('#ps-preview-img');
  const saveBtn = previewDialog.querySelector('#ps-save-btn');
  const retakeBtn = previewDialog.querySelector('#ps-retake-btn');
  const doneBtn = previewDialog.querySelector('#ps-done-btn');
  const toastEl = previewDialog.querySelector('#ps-toast');

  // Light-dismiss fallback for browsers without native <dialog closedby="any"> (e.g., Safari)
  if (typeof HTMLDialogElement !== 'undefined' && !('closedBy' in HTMLDialogElement.prototype)) {
    const isOutside = (e) => {
      const card = previewDialog.querySelector('.ps-preview-card');
      if (!card) return false;
      const r = card.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    let pressedOutside = false;
    previewDialog.addEventListener('pointerdown', (e) => { pressedOutside = isOutside(e); });
    previewDialog.addEventListener('pointerup', (e) => {
      if (pressedOutside && isOutside(e) && previewDialog.open) {
        closePreviewModal();
      }
      pressedOutside = false;
    });
  }

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.remove('show');
    }, 2000);
  }

  function revokeLastBlobUrl() {
    if (lastBlobUrl) {
      URL.revokeObjectURL(lastBlobUrl);
      lastBlobUrl = null;
    }
  }

  function syncPoseButtons() {
    poseRow.querySelectorAll('.ps-pose-pill').forEach((btn) => {
      const active = btn.dataset.pose === currentPose;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  }

  function syncFrameButtons() {
    frameRow.querySelectorAll('.ps-frame-pill').forEach((btn) => {
      const active = btn.dataset.frame === currentFrame;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  }

  function openPreviewModal() {
    if (previewDialog.open) return;
    if (typeof previewDialog.showModal === 'function') {
      previewDialog.showModal();
    } else {
      previewDialog.setAttribute('open', '');
    }
  }

  function closePreviewModal() {
    clearTimeout(previewOpenTimer);
    previewOpenTimer = null;
    if (previewDialog.open) {
      if (typeof previewDialog.close === 'function') previewDialog.close();
      else previewDialog.removeAttribute('open');
    }
  }

  flashEl.addEventListener('animationend', () => {
    flashEl.classList.remove('firing');
  });

  function triggerFlash() {
    flashEl.classList.remove('firing');
    // Force reflow so rapid re-takes replay the crisp flash cleanly
    void flashEl.offsetWidth;
    flashEl.classList.add('firing');
  }

  function triggerProgrammaticDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    showToast('📸 保存したよ！');
  }

  async function savePhoto() {
    if (!lastBlob) return;
    const filename = lastFilename || formatFilenameStamp();

    // Prefer native Web Share API with files on mobile so users save straight to Camera Roll / Photos
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function' && typeof File === 'function') {
        const file = new File([lastBlob], filename, { type: 'image/png' });
        if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
          await navigator.share({
            files: [file],
            title: 'ひつじハムスター記念チェキ',
          });
          showToast('📸 保存したよ！');
          return;
        }
      }
    } catch (err) {
      // User intentionally dismissed the OS share sheet
      if (err && err.name === 'AbortError') return;
    }

    // Smooth fallback to programmatic <a download>
    triggerProgrammaticDownload(lastBlob, filename);
  }

  async function capturePhoto() {
    if (!openState || isCapturing) return;
    if (!deps.renderer || !deps.scene || !deps.camera) return;

    isCapturing = true;
    const startedAt = performance.now();

    try {
      // 1. Trigger crisp white camera flash & shutter SFX
      triggerFlash();
      deps.playShutterSfx?.();

      // 2. Render synchronously immediately before reading WebGL drawing buffer (guarantees non-blank!)
      if (deps.controls && typeof deps.controls.update === 'function') {
        deps.controls.update();
      }
      deps.renderer.render(deps.scene, deps.camera);

      // 3. Composite high-res 780x1040 PNG on offscreen canvas
      const st = (typeof deps.getState === 'function' ? deps.getState() : null) || {};
      const now = new Date();
      const composed = composePhotoCanvas(deps.renderer.domElement, {
        frameId: currentFrame,
        caption: PHOTO_CAPTIONS[captionIdx],
        level: st.level ?? 1,
        date: now,
      });

      const blob = await canvasToPngBlob(composed);
      revokeLastBlobUrl();
      lastBlob = blob;
      lastBlobUrl = URL.createObjectURL(blob);
      lastFilename = formatFilenameStamp(now);
      previewImg.src = lastBlobUrl;

      // 4. Log to diary on first capture per studio session
      if (!diaryLoggedThisSession) {
        diaryLoggedThisSession = true;
        deps.addDiary?.('📷 記念チェキを撮影した！');
      }

      // 5. Open preview modal right after the bright shutter-flash peak (~120ms)
      const elapsed = performance.now() - startedAt;
      const delay = THREE.MathUtils.clamp(120 - elapsed, 0, 120);
      clearTimeout(previewOpenTimer);
      previewOpenTimer = setTimeout(() => {
        previewOpenTimer = null;
        if (openState) openPreviewModal();
      }, delay);
    } finally {
      isCapturing = false;
    }
  }

  // Event wiring
  poseRow.addEventListener('click', (e) => {
    const btn = e.target.closest('.ps-pose-pill');
    if (!btn) return;
    const nextPose = btn.dataset.pose;
    if (!nextPose) return;
    currentPose = nextPose;
    syncPoseButtons();
    deps.onPoseSelect?.(currentPose);
    const preset = PHOTO_POSES.find((p) => p.id === currentPose);
    if (preset && preset.say) deps.say?.(preset.say, 2200);
  });

  frameRow.addEventListener('click', (e) => {
    const btn = e.target.closest('.ps-frame-pill');
    if (!btn) return;
    const nextFrame = btn.dataset.frame;
    if (!nextFrame) return;
    currentFrame = nextFrame;
    syncFrameButtons();
  });

  captionBtn.addEventListener('click', () => {
    captionIdx = (captionIdx + 1) % PHOTO_CAPTIONS.length;
    captionTextEl.textContent = PHOTO_CAPTIONS[captionIdx];
  });

  shutterBtn.addEventListener('click', () => {
    capturePhoto();
  });

  backBtn.addEventListener('click', () => {
    close();
  });

  saveBtn.addEventListener('click', () => {
    savePhoto();
  });

  retakeBtn.addEventListener('click', () => {
    closePreviewModal();
  });

  doneBtn.addEventListener('click', () => {
    close();
  });

  previewDialog.addEventListener('close', () => {
    previewDialog.returnValue = '';
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && openState && !previewDialog.open) {
      close();
    }
  });

  // Public API
  function open() {
    if (openState) return;
    openState = true;
    diaryLoggedThisSession = false;
    currentPose = PHOTO_POSES[0].id;
    syncPoseButtons();
    syncFrameButtons();
    overlayEl.classList.add('open');
    overlayEl.setAttribute('aria-hidden', 'false');
    deps.onOpen?.();
  }

  function close() {
    if (!openState && !previewDialog.open) return;
    closePreviewModal();
    openState = false;
    overlayEl.classList.remove('open');
    overlayEl.setAttribute('aria-hidden', 'true');
    revokeLastBlobUrl();
    lastBlob = null;
    deps.onClose?.();
  }

  function isOpen() {
    return openState;
  }

  function getPose() {
    return currentPose;
  }

  function getPoseOverrides(t, rig, floorY, roomRefs) {
    return computePoseOverrides(currentPose, t, rig, floorY, roomRefs);
  }

  return {
    open,
    close,
    isOpen,
    getPose,
    getPoseOverrides,
  };
}
