/**
 * 🎵 音楽リズムダンス＆3Dおもちゃ遊びシステム
 * （リズムダンス / ぽよぽよボール遊び / 3Dかくれんぼ）
 *
 * お部屋座標系（game.html と完全一致）:
 *  - ひつじハムスター基準位置: (0, 0.003, 0), rotation.order = 'YXZ', 床面 floorY = 0.003
 *  - まわし車: (-0.105, 0, -0.036)
 *  - クッションベッド: (0.102, 0, -0.018)
 *  - ラグ安全プレイ範囲: x ∈ [-0.075, +0.075], z ∈ [-0.035, +0.068]
 */
import * as THREE from 'three';

// ============================================================================
// 1. 公開カタログ: リズムダンス楽曲リスト（DANCE_SONGS）
// ============================================================================

export const DANCE_SONGS = [
  {
    id: 'happy_march',
    emoji: '🎵',
    name: 'ぽかぽかマーチ',
    label: '🎵 ぽかぽかマーチ',
    bpm: 116,
    beatsPerBar: 4,
    durationSec: 14,
    desc: 'リズムに合わせて元気ダンス！',
    accent: '#e68a1e',
  },
  {
    id: 'cake_waltz',
    emoji: '🍰',
    name: 'ケーキのワルツ',
    label: '🍰 ケーキのワルツ',
    bpm: 104,
    beatsPerBar: 3,
    durationSec: 14,
    desc: 'くるくる可愛いスイーツワルツ',
    accent: '#df567a',
  },
  {
    id: 'star_pop',
    emoji: '🌟',
    name: 'ほしぞらポップ',
    label: '🌟 ほしぞらポップ',
    bpm: 126,
    beatsPerBar: 4,
    durationSec: 14,
    desc: 'ノリノリ高速ステップ！',
    accent: '#5b6ce2',
  },
];

// ============================================================================
// 2. 定数・音階テーブル・楽曲シーケンス（8分音符ステップ）
// ============================================================================

const FLOOR_Y_DEFAULT = 0.003;
const DEFAULT_WHEEL_POS = { x: -0.105, y: 0, z: -0.036 };
const DEFAULT_BED_POS = { x: 0.102, y: 0, z: -0.018 };

// ラグ上の安全なプレイ範囲（家具にぶつからない領域）
const RUG_X_MIN = -0.075;
const RUG_X_MAX = 0.075;
const RUG_Z_MIN = -0.035;
const RUG_Z_MAX = 0.068;

// ボール物理パラメータ（ミニチュア3D部屋のスケールに最適化）
const BALL_RADIUS = 0.018;
const BALL_GRAVITY = 1.65;
const BALL_RESTITUTION = 0.68;
const BALL_TARGET_BOOPS = 5;

// リズムダンス時間・判定ウィンドウ
const DANCE_DURATION_SEC = 14;
const PEEK_CELEBRATE_SEC = 2.35;

// Web Audio 音名 → 周波数（Hz）テーブル
const NOTE_HZ = {
  C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.00, A4: 440.00, B4: 493.88,
  C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, Fs5: 739.99, G5: 783.99, A5: 880.00, B5: 987.77,
  C6: 1046.50, D6: 1174.66,
  // ベース用
  C3: 130.81, D3: 146.83, E3: 164.81, F3: 174.61, G3: 196.00, A3: 220.00, B3: 246.94,
};

// 各楽曲の8分音符メロディ＆ベースパターン（0/nullは休符）
const SONG_PATTERNS = {
  // 🎵 ぽかぽかマーチ（明るく弾むCメジャー・4拍子・32ステップループ）
  happy_march: {
    wave: 'triangle',
    melody: [
      'C5', null, 'E5', 'G5', 'A5', null, 'G5', null,
      'E5', 'G5', 'C6', null, 'A5', 'G5', 'E5', null,
      'F5', null, 'A5', 'G5', 'E5', null, 'D5', 'E5',
      'G5', 'A5', 'G5', 'E5', 'C5', null, 'G4', null,
    ],
    bass: [
      'C3', null, null, null, 'G3', null, null, null,
      'C3', null, null, null, 'G3', null, 'E3', null,
      'F3', null, null, null, 'C3', null, null, null,
      'G3', null, 'D3', null, 'C3', null, null, null,
    ],
    spinEveryBeats: 8,
    spinStartBeat: 6,
  },
  // 🍰 ケーキのワルツ（優しくて甘い3/4ワルツ・24ステップループ = 4小節）
  cake_waltz: {
    wave: 'sine',
    melody: [
      'E5', null, 'G5', null, 'C6', null,
      'B5', null, 'A5', 'G5', 'E5', null,
      'F5', null, 'A5', null, 'G5', 'E5',
      'D5', null, 'E5', null, 'C5', null,
    ],
    bass: [
      'C3', null, 'G3', null, 'G3', null,
      'A3', null, 'E3', null, 'E3', null,
      'F3', null, 'C3', null, 'C3', null,
      'G3', null, 'D3', null, 'C3', null,
    ],
    spinEveryBeats: 6,
    spinStartBeat: 4,
  },
  // 🌟 ほしぞらポップ（キラキラ軽快なDメジャー/ペンタトニック・32ステップループ）
  star_pop: {
    wave: 'triangle',
    melody: [
      'D5', 'Fs5', 'A5', null, 'B5', 'A5', 'Fs5', 'A5',
      'D6', null, 'B5', 'A5', 'Fs5', null, 'E5', null,
      'G5', 'A5', 'B5', null, 'A5', 'G5', 'Fs5', 'E5',
      'D5', 'Fs5', 'A5', 'B5', 'D6', null, 'A5', null,
    ],
    bass: [
      'D3', null, 'A3', null, 'D3', null, 'A3', null,
      'G3', null, 'D3', null, 'A3', null, 'E3', null,
      'G3', null, 'B3', null, 'A3', null, 'E3', null,
      'D3', null, 'A3', null, 'D3', null, null, null,
    ],
    spinEveryBeats: 8,
    spinStartBeat: 6,
  },
};

// かくれんぼの3つの隠れ場所定義
const PEEK_SPOTS = [
  { id: 'left', label: '左のほう', emoji: '🎡', hint: 'まわし車のうしろかも…？' },
  { id: 'center', label: 'まんなか', emoji: '⭐', hint: 'おくのほうで丸くなってる…？' },
  { id: 'right', label: '右のほう', emoji: '🛏️', hint: 'ベッドのかげから気配が…？' },
];

// ============================================================================
// 3. 汎用安全ヘルパー（ゼロNaN保証・負のMath.pow不使用）
// ============================================================================

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function safeNum(v, fallback = 0) {
  return (typeof v === 'number' && Number.isFinite(v)) ? v : fallback;
}

function lerp(a, b, alpha) {
  return a + (b - a) * alpha;
}

function smoothstep(edge0, edge1, x) {
  const denom = edge1 - edge0;
  if (Math.abs(denom) < 1e-8) return x >= edge1 ? 1 : 0;
  const u = clamp((x - edge0) / denom, 0, 1);
  return u * u * (3 - 2 * u);
}

function normalizeAngle(rad) {
  let a = safeNum(rad, 0);
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function safeCall(fn, ...args) {
  if (typeof fn === 'function') {
    try {
      return fn(...args);
    } catch (_) {
      return undefined;
    }
  }
  return undefined;
}

/**
 * ブラウザ環境でのみオフスクリーンCanvasを生成（Node.jsテスト時は安全にnullを返す）
 */
function createCanvas2D(w, h) {
  if (typeof document === 'undefined' || typeof document.createElement !== 'function') {
    return null;
  }
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = typeof canvas.getContext === 'function' ? canvas.getContext('2d') : null;
  return ctx ? { canvas, ctx } : null;
}

// ============================================================================
// 4. プロシージャル CanvasTexture 生成（SRGBColorSpace 指定）
// ============================================================================

/**
 * カラフルなパステルしましま＋お星さま模様の3Dボール用テクスチャを生成
 */
function makePastelBallTexture() {
  const c2d = createCanvas2D(256, 128);
  if (!c2d) return null;
  const { canvas, ctx } = c2d;

  // 8色のパステル縦ストライプ
  const stripes = [
    '#ff92b1', // いちごピンク
    '#ffe07d', // たまごイエロー
    '#8ee3c5', // ミントグリーン
    '#8ecdf2', // そらいろブルー
    '#cbb7ff', // ラベンダー
    '#ffb88c', // ピーチオレンジ
    '#fff2b8', // クリームバニラ
    '#ffa3c4', // ピーチピンク
  ];
  const sw = 256 / stripes.length;
  for (let i = 0; i < stripes.length; i++) {
    ctx.fillStyle = stripes[i];
    ctx.fillRect(i * sw, 0, sw + 0.8, 128);
    // 境目のやさしいクリームライン
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.fillRect(i * sw, 0, 2.2, 128);
  }

  // 赤道ラインにかわいい白ドット＆小さなお星さまアクセント
  ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
  for (let i = 0; i < stripes.length; i++) {
    const cx = i * sw + sw * 0.5;
    const cy = 64 + (i % 2 === 0 ? -8 : 8);
    ctx.beginPath();
    ctx.arc(cx, cy, 5.2, 0, Math.PI * 2);
    ctx.fill();

    // 上下に小さなきらめきドット
    ctx.fillStyle = 'rgba(255, 252, 238, 0.65)';
    ctx.beginPath();
    ctx.arc(cx, cy + (i % 2 === 0 ? 22 : -22), 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
  }

  // 上下極のクリームキャップ（ビーチボール風の可愛い仕上げ）
  ctx.fillStyle = '#fff9eb';
  ctx.fillRect(0, 0, 256, 15);
  ctx.fillRect(0, 113, 256, 15);
  ctx.fillStyle = 'rgba(244, 178, 102, 0.45)';
  ctx.fillRect(0, 15, 256, 2.5);
  ctx.fillRect(0, 110.5, 256, 2.5);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

/**
 * ボールの床面ソフト接地シャドウ用テクスチャ
 */
function makeSoftShadowTexture() {
  const c2d = createCanvas2D(64, 64);
  if (!c2d) return null;
  const { canvas, ctx } = c2d;
  const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  grad.addColorStop(0, 'rgba(65, 44, 24, 0.42)');
  grad.addColorStop(0.6, 'rgba(65, 44, 24, 0.16)');
  grad.addColorStop(1, 'rgba(65, 44, 24, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * ダンス用ステージの黄金グローリングテクスチャ
 */
function makeDanceGlowTexture() {
  const c2d = createCanvas2D(128, 128);
  if (!c2d) return null;
  const { canvas, ctx } = c2d;

  const grad = ctx.createRadialGradient(64, 64, 12, 64, 64, 62);
  grad.addColorStop(0, 'rgba(255, 236, 158, 0.24)');
  grad.addColorStop(0.62, 'rgba(255, 214, 98, 0.12)');
  grad.addColorStop(0.84, 'rgba(255, 206, 86, 0.62)');
  grad.addColorStop(0.92, 'rgba(255, 244, 194, 0.42)');
  grad.addColorStop(1, 'rgba(255, 214, 98, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  // リング周りに小さな星粒
  ctx.fillStyle = 'rgba(255, 250, 224, 0.90)';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const x = 64 + Math.cos(a) * 53;
    const y = 64 + Math.sin(a) * 53;
    ctx.beginPath();
    ctx.arc(x, y, i % 2 === 0 ? 2.6 : 1.7, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * かくれんぼ用パステルお星さまクッションのテクスチャ
 */
function makeStarCushionTexture() {
  const c2d = createCanvas2D(128, 128);
  if (!c2d) return null;
  const { canvas, ctx } = c2d;

  ctx.fillStyle = '#fbe4ee';
  ctx.fillRect(0, 0, 128, 128);

  // やわらかい斜めギンガム風ストライプ
  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
  for (let i = -128; i < 256; i += 24) {
    ctx.fillRect(i, 0, 10, 128);
  }

  // 小さなパステル星ドット
  ctx.fillStyle = '#ffd56b';
  const pts = [[28, 32], [92, 30], [64, 64], [30, 96], [96, 94]];
  for (const [x, y] of pts) {
    ctx.beginPath();
    ctx.arc(x, y, 6.5, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ============================================================================
// 5. スコープドUIスタイル注入（#toys-overlay-styles, z-index: 22）
// ============================================================================

const TOYS_OVERLAY_CSS = `
/* 🎵 リズムダンス・ボール遊び・かくれんぼ用コンパクトUIオーバーレイ (z-index: 22) */
#toys-overlay {
  position: fixed;
  inset: 0;
  z-index: 22;
  pointer-events: none;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  align-items: center;
  padding:
    max(10px, env(safe-area-inset-top, 0px))
    max(10px, env(safe-area-inset-right, 0px))
    calc(max(12px, env(safe-area-inset-bottom, 0px)) + 76px)
    max(10px, env(safe-area-inset-left, 0px));
  opacity: 0;
  visibility: hidden;
  transition: opacity 180ms ease, visibility 180ms ease;
}
#toys-overlay.open {
  opacity: 1;
  visibility: visible;
}
/* チェキ撮影モード中は自動で隠して画面をすっきり保つ */
body.photo-mode #toys-overlay {
  opacity: 0 !important;
  pointer-events: none !important;
}

.toys-banner {
  pointer-events: auto;
  width: min(392px, calc(100vw - 20px));
  background: var(--surface, rgba(255, 252, 246, 0.90));
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  border: 1px solid var(--border, rgba(74, 56, 40, 0.14));
  box-shadow: var(--shadow, 0 8px 26px rgba(45, 32, 18, 0.16));
  border-radius: 22px;
  padding: 10px 12px;
  color: var(--fg, #2c241d);
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.toys-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.toys-title-wrap {
  min-inline-size: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.toys-title {
  font-size: 13px;
  font-weight: 800;
  line-height: 1.25;
  overflow-wrap: break-word;
}
.toys-sub {
  font-size: 11.5px;
  font-weight: 700;
  color: var(--muted, #76685b);
  line-height: 1.3;
  overflow-wrap: break-word;
}

.toys-stop-btn {
  flex: 0 0 auto;
  min-height: 44px;
  min-width: 54px;
  padding: 0 12px;
  border-radius: 999px;
  border: 1px solid var(--border, rgba(74, 56, 40, 0.16));
  background: rgba(120, 100, 80, 0.10);
  color: var(--fg, #2c241d);
  font: inherit;
  font-size: 12px;
  font-weight: 800;
  cursor: pointer;
  touch-action: manipulation;
  transition: transform 110ms ease, background-color 140ms ease;
}
body.night-ui .toys-stop-btn {
  background: rgba(255, 255, 255, 0.10);
}
.toys-stop-btn:active { transform: scale(0.95); }
.toys-stop-btn:focus-visible,
.toys-beat-btn:focus-visible,
.toys-action-btn:focus-visible,
.toys-guess-btn:focus-visible {
  outline: 2.5px solid var(--accent, #2f7048);
  outline-offset: 2px;
}

/* リズムダンス進行バー＆判定行 */
.toys-prog-track {
  width: 100%;
  height: 5px;
  border-radius: 999px;
  background: rgba(120, 100, 80, 0.15);
  overflow: hidden;
}
body.night-ui .toys-prog-track {
  background: rgba(255, 255, 255, 0.14);
}
.toys-prog-fill {
  height: 100%;
  width: 0%;
  border-radius: 999px;
  background: linear-gradient(90deg, #f59e0b, #ec5b83);
  transform-origin: left center;
}

.toys-dance-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
.toys-dance-stats {
  flex: 1 1 auto;
  min-inline-size: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.toys-judge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-block-size: 22px;
  font-size: 13.5px;
  font-weight: 900;
  color: var(--toys-accent, #e68a1e);
  transition: transform 120ms ease, opacity 140ms ease;
}
.toys-judge.pop {
  transform: scale(1.1);
}
.toys-combo-line {
  font-size: 11.5px;
  font-weight: 700;
  color: var(--muted, #76685b);
}

/* モバイル親指で気持ちよく叩ける 68px+ BPM連動リズムボタン */
.toys-beat-wrap {
  position: relative;
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 4px;
}
.toys-beat-ring {
  position: absolute;
  inset: 0;
  border-radius: 999px;
  border: 3px solid var(--toys-accent, #f59e0b);
  opacity: 0.45;
  pointer-events: none;
  transform: scale(1);
  will-change: transform, opacity;
}
.toys-beat-btn {
  position: relative;
  z-index: 1;
  min-width: 116px;
  min-height: 62px;
  padding: 8px 16px;
  border-radius: 999px;
  border: none;
  background: linear-gradient(135deg, #ff9d3b, #ec5b83);
  color: #ffffff;
  font: inherit;
  font-size: 14px;
  font-weight: 900;
  letter-spacing: 0.02em;
  box-shadow: 0 5px 16px rgba(236, 91, 131, 0.34);
  cursor: pointer;
  touch-action: manipulation;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  transition: transform 90ms ease, filter 120ms ease;
}
.toys-beat-btn:active,
.toys-beat-btn.tapped {
  transform: scale(0.93);
  filter: brightness(1.08);
}

/* ボール遊びメインボタン */
.toys-action-row {
  display: flex;
  align-items: center;
  gap: 8px;
}
.toys-action-btn {
  flex: 1 1 auto;
  min-height: 56px;
  padding: 10px 16px;
  border-radius: 16px;
  border: none;
  background: linear-gradient(135deg, #3ba776, #2f7048);
  color: #ffffff;
  font: inherit;
  font-size: 14px;
  font-weight: 800;
  box-shadow: 0 5px 14px rgba(47, 112, 72, 0.28);
  cursor: pointer;
  touch-action: manipulation;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  transition: transform 100ms ease, filter 120ms ease;
}
.toys-action-btn:active {
  transform: scale(0.96);
  filter: brightness(1.06);
}

/* かくれんぼ 3択クイック予想ボタン */
.toys-guess-row {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.toys-guess-btn {
  flex: 1 1 92px;
  min-height: 50px;
  padding: 8px 10px;
  border-radius: 14px;
  border: 1px solid var(--border, rgba(74, 56, 40, 0.16));
  background: rgba(255, 255, 255, 0.56);
  color: var(--fg, #2c241d);
  font: inherit;
  font-size: 12.5px;
  font-weight: 800;
  cursor: pointer;
  touch-action: manipulation;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  transition: transform 100ms ease, background-color 140ms ease, opacity 160ms ease;
}
body.night-ui .toys-guess-btn {
  background: rgba(255, 255, 255, 0.10);
}
.toys-guess-btn:active { transform: scale(0.95); }
.toys-guess-btn.tried {
  opacity: 0.48;
  text-decoration: line-through;
}
.toys-guess-btn.found {
  background: linear-gradient(135deg, #f59e0b, #ec5b83);
  color: #ffffff;
  border-color: transparent;
}

/* 低モーション設定への配慮（装飾パルスを抑えつつ操作反応は明瞭に維持） */
@media (prefers-reduced-motion: reduce) {
  #toys-overlay,
  .toys-judge,
  .toys-beat-btn,
  .toys-action-btn,
  .toys-guess-btn,
  .toys-stop-btn {
    transition-duration: 0.01s;
  }
  .toys-beat-ring {
    transform: none !important;
  }
}
`;

function ensureOverlayStyles() {
  if (typeof document === 'undefined' || !document.head) return;
  if (document.getElementById('toys-overlay-styles')) return;
  const styleEl = document.createElement('style');
  styleEl.id = 'toys-overlay-styles';
  styleEl.textContent = TOYS_OVERLAY_CSS;
  document.head.appendChild(styleEl);
}

// ============================================================================
// 6. 3Dおもちゃ＆ダンス演出オブジェクト構築
// ============================================================================

/**
 * 3D ぽよぽよパステルストライプボール（球体＋接地シャドウ）を生成
 */
function buildPastelBallProps() {
  const group = new THREE.Group();
  group.name = 'ToysBallGroup';
  group.visible = false;

  const ballTex = makePastelBallTexture();
  const ballGeo = new THREE.SphereGeometry(BALL_RADIUS, 22, 16);
  const ballMat = new THREE.MeshStandardMaterial({
    map: ballTex || null,
    color: ballTex ? 0xffffff : 0xffa8c2,
    roughness: 0.30,
    metalness: 0.04,
  });

  const ballMesh = new THREE.Mesh(ballGeo, ballMat);
  ballMesh.name = 'ToysPastelBall';
  ballMesh.castShadow = true;
  ballMesh.receiveShadow = true;
  ballMesh.position.set(0, FLOOR_Y_DEFAULT + BALL_RADIUS, 0.03);
  group.add(ballMesh);

  // 床面のやわらかい接地影リング（高さに応じて拡縮＆フェード）
  const shadowTex = makeSoftShadowTexture();
  const shadowGeo = new THREE.CircleGeometry(BALL_RADIUS * 1.18, 18);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex || null,
    color: shadowTex ? 0xffffff : 0x5c422a,
    transparent: true,
    opacity: shadowTex ? 0.65 : 0.24,
    depthWrite: false,
  });
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.name = 'ToysBallShadow';
  shadowMesh.rotation.x = -Math.PI * 0.5;
  shadowMesh.position.set(0, FLOOR_Y_DEFAULT + 0.0012, 0.03);
  group.add(shadowMesh);

  return { group, ballMesh, shadowMesh, shadowMat };
}

/**
 * ダンスステージ用の黄金パルスリング＆ぷかぷか3D音符プールを生成
 */
function buildDanceStageProps() {
  const group = new THREE.Group();
  group.name = 'ToysDanceGroup';
  group.visible = false;

  // 1) ラグ上に浮かぶ黄金のダンスステージグローリング（danceRing）
  const danceRing = new THREE.Group();
  danceRing.name = 'ToysDanceRing';
  danceRing.position.set(0, FLOOR_Y_DEFAULT + 0.0022, 0.004);

  const glowTex = makeDanceGlowTexture();
  const glowDiscMat = new THREE.MeshBasicMaterial({
    map: glowTex || null,
    color: glowTex ? 0xfff0b0 : 0xffd76a,
    transparent: true,
    opacity: glowTex ? 0.78 : 0.26,
    depthWrite: false,
  });
  const glowDisc = new THREE.Mesh(new THREE.CircleGeometry(0.088, 36), glowDiscMat);
  glowDisc.rotation.x = -Math.PI * 0.5;
  danceRing.add(glowDisc);

  // きらっと輪郭が映える細身の黄金トーラス枠
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xffdf78,
    emissive: 0xffb838,
    emissiveIntensity: 0.55,
    roughness: 0.30,
    metalness: 0.22,
    transparent: true,
    opacity: 0.88,
  });
  const rimTorus = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.0020, 8, 36), rimMat);
  rimTorus.rotation.x = Math.PI * 0.5;
  rimTorus.position.y = 0.0014;
  danceRing.add(rimTorus);

  // ビートに合わせて外側に広がるパルス波紋リング
  const rippleMat = new THREE.MeshBasicMaterial({
    color: 0xffe996,
    transparent: true,
    opacity: 0.0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const rippleMesh = new THREE.Mesh(new THREE.RingGeometry(0.068, 0.076, 36), rippleMat);
  rippleMesh.rotation.x = -Math.PI * 0.5;
  rippleMesh.position.y = 0.0018;
  danceRing.add(rippleMesh);

  group.add(danceRing);

  // 2) 軽量3D音符オブジェクトプール（8個・ジオメトリ共有）
  const noteHeadGeo = new THREE.SphereGeometry(0.0044, 10, 8);
  const noteStemGeo = new THREE.CylinderGeometry(0.0008, 0.0008, 0.0145, 6);
  const noteFlagGeo = new THREE.BoxGeometry(0.0068, 0.0026, 0.0014);
  const noteColors = [0xffcf4d, 0xff7da8, 0x6ce0b8, 0x72c2ff, 0xc39bff, 0xffa66b];
  const noteMats = noteColors.map((hex) => new THREE.MeshStandardMaterial({
    color: hex,
    emissive: hex,
    emissiveIntensity: 0.30,
    roughness: 0.32,
    metalness: 0.08,
  }));

  const notes = [];
  for (let i = 0; i < 8; i++) {
    const mat = noteMats[i % noteMats.length];
    const nGrp = new THREE.Group();

    const head = new THREE.Mesh(noteHeadGeo, mat);
    head.scale.set(1.22, 0.88, 0.85);
    head.rotation.z = 0.32;
    nGrp.add(head);

    const stem = new THREE.Mesh(noteStemGeo, mat);
    stem.position.set(0.0040, 0.0074, 0);
    nGrp.add(stem);

    const flag = new THREE.Mesh(noteFlagGeo, mat);
    flag.position.set(0.0072, 0.0128, 0);
    flag.rotation.z = -0.45;
    nGrp.add(flag);

    // 偶数インデックスは可愛い連桁♪（2連音符）にする
    if (i % 2 === 0) {
      const head2 = new THREE.Mesh(noteHeadGeo, mat);
      head2.scale.set(1.15, 0.84, 0.82);
      head2.rotation.z = 0.32;
      head2.position.set(0.0084, -0.0016, 0);
      nGrp.add(head2);

      const stem2 = new THREE.Mesh(noteStemGeo, mat);
      stem2.position.set(0.0122, 0.0058, 0);
      nGrp.add(stem2);
    }

    group.add(nGrp);
    notes.push({
      mesh: nGrp,
      baseAngle: (i / 8) * Math.PI * 2,
      orbitRadius: 0.060 + (i % 3) * 0.014,
      baseY: 0.056 + (i % 4) * 0.022,
      phase: i * 0.92,
      speed: 0.95 + (i % 3) * 0.25,
      burstBoost: 0,
    });
  }

  return { group, danceRing, glowDiscMat, rimMat, rippleMesh, rippleMat, notes };
}

/**
 * かくれんぼ中の可愛い3Dミニ遮蔽小物（左の草むら・中央の星クッション・右の飾り枕・きらめき粒）
 * ※ かくれんぼ中だけ表示され、ひつじ耳がひょっこり覗くちょうど良い高さ（約4.5cm）に設計
 */
function buildPeekabooProps() {
  const group = new THREE.Group();
  group.name = 'ToysPeekabooGroup';
  group.visible = false;

  // 1) 左のミニ草むら（まわし車の手前脇に添えるパステルリーフ）
  const leftBush = new THREE.Group();
  leftBush.position.set(-0.078, FLOOR_Y_DEFAULT, -0.044);
  const bushMat1 = new THREE.MeshStandardMaterial({ color: 0x86c993, roughness: 0.82 });
  const bushMat2 = new THREE.MeshStandardMaterial({ color: 0xa2daa7, roughness: 0.80 });
  const flowerMat = new THREE.MeshStandardMaterial({ color: 0xffd778, roughness: 0.55 });
  const puffGeo = new THREE.SphereGeometry(0.018, 12, 10);
  const bushSpecs = [
    [-0.012, 0.016, 0.002, 1.05, 0.92, 0.92, bushMat1],
    [0.010, 0.018, 0.005, 0.96, 1.05, 0.90, bushMat2],
    [0.000, 0.027, -0.002, 1.08, 0.95, 0.92, bushMat1],
  ];
  for (const [bx, by, bz, sx, sy, sz, mat] of bushSpecs) {
    const m = new THREE.Mesh(puffGeo, mat);
    m.position.set(bx, by, bz);
    m.scale.set(sx, sy, sz);
    m.castShadow = true;
    m.receiveShadow = true;
    leftBush.add(m);
  }
  const flowerGeo = new THREE.SphereGeometry(0.0042, 8, 6);
  for (const [fx, fy, fz] of [[-0.011, 0.032, 0.013], [0.011, 0.028, 0.015]]) {
    const fl = new THREE.Mesh(flowerGeo, flowerMat);
    fl.position.set(fx, fy, fz);
    leftBush.add(fl);
  }
  group.add(leftBush);

  // 2) 中央奥のミニ星柄フロアクッション（ハムスターが丸くしゃがんで耳だけチラ見え！）
  const centerCushion = new THREE.Group();
  centerCushion.position.set(0.0, FLOOR_Y_DEFAULT, -0.030);
  const starTex = makeStarCushionTexture();
  const cushMat = new THREE.MeshStandardMaterial({
    map: starTex || null,
    color: starTex ? 0xffffff : 0xf9d8e6,
    roughness: 0.88,
  });
  const cushBody = new THREE.Mesh(new THREE.SphereGeometry(0.029, 16, 12), cushMat);
  cushBody.scale.set(1.22, 0.78, 0.62);
  cushBody.position.set(0, 0.021, 0);
  cushBody.castShadow = true;
  cushBody.receiveShadow = true;
  centerCushion.add(cushBody);

  // クッションのてっぺんボタン飾り
  const btnMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.0052, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0xffd76a, roughness: 0.45 })
  );
  btnMesh.position.set(0, 0.022, 0.016);
  btnMesh.scale.set(1, 1, 0.55);
  centerCushion.add(btnMesh);
  group.add(centerCushion);

  // 3) 右のベッド奥に添えるふわふわ小枕（ベッドと一緒に体を隠して耳だけ覗かせる）
  const rightPillow = new THREE.Mesh(
    new THREE.SphereGeometry(0.024, 14, 10),
    new THREE.MeshStandardMaterial({ color: 0xfff3d8, roughness: 0.90 })
  );
  rightPillow.scale.set(1.18, 0.82, 0.62);
  rightPillow.position.set(0.094, FLOOR_Y_DEFAULT + 0.026, -0.034);
  rightPillow.castShadow = true;
  rightPillow.receiveShadow = true;
  group.add(rightPillow);

  // 4) くすくす揺れたとき・見つけたときに舞う小さな3Dきらめき星（6粒）
  const sparkleGeo = new THREE.OctahedronGeometry(0.0042, 0);
  const sparkleMat = new THREE.MeshBasicMaterial({ color: 0xffe476 });
  const sparkles = [];
  for (let i = 0; i < 6; i++) {
    const sp = new THREE.Mesh(sparkleGeo, sparkleMat);
    sp.visible = false;
    group.add(sp);
    sparkles.push({
      mesh: sp,
      life: 0,
      maxLife: 0.8,
      x: 0, y: 0, z: 0,
      vx: 0, vy: 0, vz: 0,
      phase: i * 1.1,
    });
  }

  return { group, leftBush, centerCushion, rightPillow, sparkles };
}

// ============================================================================
// 7. メインファクトリ: createToysSystem(deps)
// ============================================================================

export function createToysSystem(deps = {}) {
  const {
    scene = null,
    playTone = null,
    playChime = null,
    say = null,
    spawnFX = null,
    spawnBurstFX = null,
    onReward = null,
    onModeChange = null,
  } = deps || {};

  // --- 3Dプロップを生成してシーンに追加（初期状態はすべて非表示） ---
  const ballProps = buildPastelBallProps();
  const danceProps = buildDanceStageProps();
  const peekProps = buildPeekabooProps();

  if (scene && typeof scene.add === 'function') {
    scene.add(ballProps.group);
    scene.add(danceProps.group);
    scene.add(peekProps.group);
  }

  // --- 共通状態 ---
  let mode = 'none'; // 'none' | 'dance' | 'ball' | 'peekaboo'
  let lastFloorY = FLOOR_Y_DEFAULT;
  let lastRoomRefs = null;
  let lastElapsedT = 0;

  // --- モード1: 音楽リズムダンス状態 ---
  const dance = {
    song: DANCE_SONGS[0],
    elapsed: 0,
    lastStepIdx: -1,
    lastBeatIdx: -1,
    lastTapAtSec: -1,
    perfectCount: 0,
    goodCount: 0,
    okCount: 0,
    combo: 0,
    maxCombo: 0,
    score: 0,
    tapBoost: 0,       // 0..1 タップ直後のジャンプ＆きらめき増幅
    ringFlash: 0,      // 0..1 ステージリングの発光フラッシュ
    lastJudgeText: '🎵 リズムに合わせてタップ！',
    finished: false,
  };

  // --- モード2: ぽよぽよボール遊び状態 ---
  const ball = {
    x: 0.024,
    y: FLOOR_Y_DEFAULT + BALL_RADIUS + 0.06,
    z: 0.036,
    vx: 0,
    vy: 0,
    vz: 0,
    squash: 0,
    squashVel: 0,
    hamX: 0,
    hamZ: 0,
    hamYaw: 0,
    hamSpeed: 0,
    boopCount: 0,
    boopCooldown: 0,
    boopJumpTimer: 0,
    idleTimer: 0,
    finishTimer: -1,   // 5回達成後の喜びジャンプ余韻カウント
    tossCount: 0,
    awaitingToss: false,
    lastBounceSoundAt: -1,
  };

  // --- モード3: 3Dかくれんぼ状態 ---
  const peek = {
    spotId: 'left',
    lastSpotId: '',
    phase: 'hiding',   // 'hiding' | 'found'
    elapsed: 0,
    foundTimer: 0,
    giggleTimer: 0,
    nextAutoPeekAt: 1.6,
    wrongGuesses: 0,
    triedSpots: new Set(),
    originX: -0.090,
    originZ: -0.072,
    rewarded: false,
  };

  // --- オーバーレイDOM参照 ---
  let overlayEl = null;
  let bannerEl = null;
  let uiRefs = {};

  // ==========================================================================
  // 8. オーバーレイDOMの構築と更新（z-index: 22・モバイル快適タップ対応）
  // ==========================================================================

  function ensureOverlayDOM() {
    if (typeof document === 'undefined' || !document.body) return null;
    ensureOverlayStyles();

    if (!overlayEl) {
      overlayEl = document.getElementById('toys-overlay');
      if (!overlayEl) {
        overlayEl = document.createElement('div');
        overlayEl.id = 'toys-overlay';
        overlayEl.setAttribute('aria-live', 'polite');
        document.body.appendChild(overlayEl);
      }
    }
    return overlayEl;
  }

  function hideOverlay() {
    if (!overlayEl) return;
    overlayEl.classList.remove('open');
    overlayEl.innerHTML = '';
    bannerEl = null;
    uiRefs = {};
  }

  /**
   * リズムダンス用バナーを描画（62px+ BPMパルスボタン＆コンボ表示）
   */
  function renderDanceBanner() {
    const root = ensureOverlayDOM();
    if (!root) return;

    const song = dance.song;
    root.innerHTML = '';
    bannerEl = document.createElement('section');
    bannerEl.className = 'toys-banner';
    bannerEl.setAttribute('aria-label', '音楽リズムダンス操作パネル');
    bannerEl.style.setProperty('--toys-accent', song.accent || '#e68a1e');

    bannerEl.innerHTML = `
      <div class="toys-header">
        <div class="toys-title-wrap">
          <div class="toys-title">${song.label}</div>
          <div class="toys-sub" data-role="timer">⏱ あと ${DANCE_DURATION_SEC}びょう ・ BPM ${song.bpm}</div>
        </div>
        <button type="button" class="toys-stop-btn" data-role="stop" aria-label="ダンスをおわる">おわり</button>
      </div>
      <div class="toys-prog-track" aria-hidden="true">
        <div class="toys-prog-fill" data-role="prog"></div>
      </div>
      <div class="toys-dance-row">
        <div class="toys-dance-stats">
          <div class="toys-judge" data-role="judge">🎵 リズムに合わせてタップ！</div>
          <div class="toys-combo-line" data-role="combo">コンボ 0 ・ PERFECT 0</div>
        </div>
        <div class="toys-beat-wrap">
          <div class="toys-beat-ring" data-role="ring" aria-hidden="true"></div>
          <button type="button" class="toys-beat-btn" data-role="beat" aria-label="リズムに合わせてタップ">
            <span aria-hidden="true">🎵</span>
            <span>タップ！</span>
          </button>
        </div>
      </div>
    `;

    root.appendChild(bannerEl);
    root.classList.add('open');

    const timerEl = bannerEl.querySelector('[data-role="timer"]');
    const progEl = bannerEl.querySelector('[data-role="prog"]');
    const judgeEl = bannerEl.querySelector('[data-role="judge"]');
    const comboEl = bannerEl.querySelector('[data-role="combo"]');
    const ringEl = bannerEl.querySelector('[data-role="ring"]');
    const beatBtn = bannerEl.querySelector('[data-role="beat"]');
    const stopBtn = bannerEl.querySelector('[data-role="stop"]');

    uiRefs = { timerEl, progEl, judgeEl, comboEl, ringEl, beatBtn, stopBtn };

    // タッチ・マウスはpointerdownで低遅延反応、キーボード操作はclick(detail===0)で確実に反応
    beatBtn.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      handleDanceTap();
    });
    beatBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (e.detail === 0) handleDanceTap();
    });
    stopBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      stop();
    });
  }

  /**
   * ぽよぽよボール遊び用バナーを描画
   */
  function renderBallBanner() {
    const root = ensureOverlayDOM();
    if (!root) return;

    root.innerHTML = '';
    bannerEl = document.createElement('section');
    bannerEl.className = 'toys-banner';
    bannerEl.setAttribute('aria-label', 'ぽよぽよボール遊び操作パネル');

    bannerEl.innerHTML = `
      <div class="toys-header">
        <div class="toys-title-wrap">
          <div class="toys-title">⚽ ぽよぽよボール遊び</div>
          <div class="toys-sub" data-role="ball-status">ぽよん 0 / ${BALL_TARGET_BOOPS} ・ 画面タップでも投げられるよ！</div>
        </div>
        <button type="button" class="toys-stop-btn" data-role="stop" aria-label="ボール遊びをおわる">おわり</button>
      </div>
      <div class="toys-action-row">
        <button type="button" class="toys-action-btn" data-role="toss">
          <span aria-hidden="true">⚽</span>
          <span>ぽーんと投げる</span>
        </button>
      </div>
    `;

    root.appendChild(bannerEl);
    root.classList.add('open');

    const statusEl = bannerEl.querySelector('[data-role="ball-status"]');
    const tossBtn = bannerEl.querySelector('[data-role="toss"]');
    const stopBtn = bannerEl.querySelector('[data-role="stop"]');
    uiRefs = { statusEl, tossBtn, stopBtn };

    tossBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      tossBall();
    });
    stopBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      finishBallPlayEarly();
    });
  }

  /**
   * かくれんぼ用バナーを描画（3択予想ボタン＋直接3Dタップ案内）
   */
  function renderPeekBanner() {
    const root = ensureOverlayDOM();
    if (!root) return;

    root.innerHTML = '';
    bannerEl = document.createElement('section');
    bannerEl.className = 'toys-banner';
    bannerEl.setAttribute('aria-label', '3Dかくれんぼ操作パネル');

    bannerEl.innerHTML = `
      <div class="toys-header">
        <div class="toys-title-wrap">
          <div class="toys-title" data-role="peek-title">🫣 どこに隠れたかな？タップして見つけてね！</div>
          <div class="toys-sub" data-role="peek-sub">ぴょこんと覗くお耳を直接タップしてもOKだよ♪</div>
        </div>
        <button type="button" class="toys-stop-btn" data-role="stop" aria-label="かくれんぼをおわる">おわり</button>
      </div>
      <div class="toys-guess-row">
        ${PEEK_SPOTS.map((sp) => `
          <button type="button" class="toys-guess-btn" data-spot="${sp.id}">
            <span aria-hidden="true">${sp.emoji}</span>
            <span>${sp.label}</span>
          </button>
        `).join('')}
      </div>
    `;

    root.appendChild(bannerEl);
    root.classList.add('open');

    const titleEl = bannerEl.querySelector('[data-role="peek-title"]');
    const subEl = bannerEl.querySelector('[data-role="peek-sub"]');
    const stopBtn = bannerEl.querySelector('[data-role="stop"]');
    const guessBtns = {};
    bannerEl.querySelectorAll('[data-spot]').forEach((btn) => {
      const sid = btn.getAttribute('data-spot');
      guessBtns[sid] = btn;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        handlePeekGuess(sid);
      });
    });
    uiRefs = { titleEl, subEl, stopBtn, guessBtns };

    stopBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      stop();
    });
  }

  // ==========================================================================
  // 9. 内部モード切替＆クリーンアップ
  // ==========================================================================

  function setModeInternal(nextMode) {
    const prev = mode;
    mode = nextMode;

    // 3Dプロップの表示状態を同期
    danceProps.group.visible = (mode === 'dance');
    ballProps.group.visible = (mode === 'ball');
    peekProps.group.visible = (mode === 'peekaboo');

    if (mode === 'none') {
      hideOverlay();
    }

    if (prev !== mode) {
      safeCall(onModeChange, mode);
    }
  }

  /**
   * 進行中の遊びを安全に終了して通常状態に戻す
   */
  function stop() {
    if (mode === 'none') {
      hideOverlay();
      danceProps.group.visible = false;
      ballProps.group.visible = false;
      peekProps.group.visible = false;
      return;
    }
    setModeInternal('none');
  }

  // ==========================================================================
  // 10. モード1: 🎵 音楽リズムダンス（14秒間）ロジック
  // ==========================================================================

  function playSongStep(song, stepIdx) {
    const pat = SONG_PATTERNS[song.id] || SONG_PATTERNS.happy_march;
    const len = pat.melody.length;
    const idx = ((stepIdx % len) + len) % len;
    const melNote = pat.melody[idx];
    const bassNote = pat.bass[idx];

    // メロディ音を軽やかに再生
    if (melNote && NOTE_HZ[melNote]) {
      const freq = NOTE_HZ[melNote];
      const dur = song.id === 'cake_waltz' ? 0.21 : 0.14;
      safeCall(playTone, freq, dur, pat.wave || 'triangle', 0.068, 0);
      // ケーキのワルツは小節頭にオルゴール風の優しいオクターブ倍音を添える
      if (song.id === 'cake_waltz' && idx % 6 === 0) {
        safeCall(playTone, freq * 1.5, 0.13, 'sine', 0.028, 0.02);
      }
    }

    // ベース伴奏音
    if (bassNote && NOTE_HZ[bassNote]) {
      safeCall(playTone, NOTE_HZ[bassNote], 0.18, 'sine', 0.044, 0);
    }

    // 裏拍に軽やかなリズムパーカッション風チック音
    if (idx % 2 === 1) {
      const tickHz = song.id === 'star_pop' ? 1320 : 980;
      safeCall(playTone, tickHz, 0.024, 'triangle', 0.016, 0);
    }
  }

  function startDance(songId = 'happy_march') {
    const foundSong = DANCE_SONGS.find((s) => s.id === songId) || DANCE_SONGS[0];

    dance.song = foundSong;
    dance.elapsed = 0;
    dance.lastStepIdx = -1;
    dance.lastBeatIdx = -1;
    dance.lastTapAtSec = -1;
    dance.perfectCount = 0;
    dance.goodCount = 0;
    dance.okCount = 0;
    dance.combo = 0;
    dance.maxCombo = 0;
    dance.score = 0;
    dance.tapBoost = 0.45;
    dance.ringFlash = 0.65;
    dance.lastJudgeText = '🎵 リズムに合わせてタップ！';
    dance.finished = false;

    // 3Dステージリングを床面へ配置
    danceProps.danceRing.position.set(0, lastFloorY + 0.0022, 0.004);
    for (const n of danceProps.notes) {
      n.burstBoost = 0.35;
    }

    setModeInternal('dance');
    renderDanceBanner();

    // 開始カウントイン的チャイム＆ひとこと
    safeCall(playChime, [523.25, 659.25, 783.99], 0.055);
    safeCall(spawnBurstFX, '🎵', 4);
    safeCall(say, `${foundSong.label}！いっしょに踊ろう〜♪`, 2500);
  }

  function handleDanceTap() {
    if (mode !== 'dance' || dance.finished) return;

    // 極端な連打を防止（140msクールダウン）
    if (dance.elapsed - dance.lastTapAtSec < 0.14) return;
    dance.lastTapAtSec = dance.elapsed;

    const beatSec = 60 / dance.song.bpm;
    const beatPhase = (dance.elapsed / beatSec) % 1;
    const beatDist = Math.min(beatPhase, 1 - beatPhase); // 0.0（ジャスト）〜 0.5（裏拍）

    let judgeText = 'OK! 💛';
    let judgeColor = '#d98a1c';

    if (beatDist <= 0.18) {
      // PERFECT 判定！
      dance.perfectCount += 1;
      dance.combo += 1;
      dance.maxCombo = Math.max(dance.maxCombo, dance.combo);
      dance.score += 20 + Math.min(10, dance.combo);
      dance.tapBoost = 1.0;
      dance.ringFlash = 1.0;
      judgeText = dance.combo >= 3 ? `PERFECT! ✨ ${dance.combo}コンボ！` : 'PERFECT! ✨';
      judgeColor = '#e6557b';

      safeCall(playTone, 880 + Math.min(260, dance.combo * 24), 0.085, 'triangle', 0.075, 0);
      safeCall(playTone, 1174.66, 0.10, 'sine', 0.055, 0.035);
      safeCall(spawnFX, '✨', 44 + Math.random() * 14, 34 + Math.random() * 10);
      safeCall(spawnFX, '🎵', 48 + Math.random() * 12, 30 + Math.random() * 10);
    } else if (beatDist <= 0.35) {
      // GOOD 判定！
      dance.goodCount += 1;
      dance.combo += 1;
      dance.maxCombo = Math.max(dance.maxCombo, dance.combo);
      dance.score += 10;
      dance.tapBoost = 0.72;
      dance.ringFlash = 0.65;
      judgeText = dance.combo >= 3 ? `GOOD! 🎵 ${dance.combo}コンボ！` : 'GOOD! 🎵';
      judgeColor = '#2f8f5b';

      safeCall(playTone, 740 + Math.min(180, dance.combo * 18), 0.075, 'triangle', 0.062, 0);
      safeCall(spawnFX, '🎵', 45 + Math.random() * 12, 36 + Math.random() * 10);
    } else {
      // 少しズレても優しく盛り上げる
      dance.okCount += 1;
      dance.combo = 0;
      dance.score += 4;
      dance.tapBoost = 0.38;
      dance.ringFlash = 0.25;
      judgeText = 'NICE! 💛 もうすこしリズムに♪';
      judgeColor = '#b97b1e';

      safeCall(playTone, 523.25, 0.06, 'sine', 0.045, 0);
      safeCall(spawnFX, '💛', 48 + Math.random() * 8, 38);
    }

    // 3D音符たちをぴょんと弾ませる
    for (const n of danceProps.notes) {
      n.burstBoost = Math.min(1.0, n.burstBoost + dance.tapBoost * 0.65);
    }

    dance.lastJudgeText = judgeText;

    // UIフィードバックを即座に更新
    if (uiRefs.judgeEl) {
      uiRefs.judgeEl.textContent = judgeText;
      uiRefs.judgeEl.style.color = judgeColor;
      uiRefs.judgeEl.classList.remove('pop');
      // 再トリガ用に軽量クラス切替
      if (typeof uiRefs.judgeEl.offsetWidth === 'number') {
        void uiRefs.judgeEl.offsetWidth;
      }
      uiRefs.judgeEl.classList.add('pop');
    }
    if (uiRefs.comboEl) {
      uiRefs.comboEl.textContent = `コンボ ${dance.combo} ・ PERFECT ${dance.perfectCount}`;
    }
    if (uiRefs.beatBtn) {
      uiRefs.beatBtn.classList.add('tapped');
      setTimeout(() => {
        if (uiRefs.beatBtn) uiRefs.beatBtn.classList.remove('tapped');
      }, 95);
    }
  }

  function finishDance() {
    if (dance.finished) return;
    dance.finished = true;

    const song = dance.song;
    const totalHits = dance.perfectCount + dance.goodCount;
    const bonusCoins = Math.min(26, dance.perfectCount * 2 + dance.goodCount + Math.floor(dance.maxCombo * 0.8));
    const coins = 10 + bonusCoins;
    const exp = 16 + Math.min(24, dance.perfectCount * 2 + dance.goodCount);
    const mood = 14 + Math.min(12, Math.floor(totalHits * 0.85));

    safeCall(playChime, [523.25, 659.25, 783.99, 1046.5], 0.075);
    safeCall(spawnBurstFX, '🎵', 5);
    safeCall(spawnBurstFX, '✨', 5);

    const cheerLine = dance.perfectCount >= 6
      ? `🌟 さいこうのステージだったよ〜！PERFECT ${dance.perfectCount}回✨`
      : '🎵 たのしかった〜！いっしょに踊れてうれしいな♪';
    safeCall(say, cheerLine, 2800);

    const diaryMsg = `${song.label}に合わせて元気いっぱいダンスしたよ！（PERFECT ${dance.perfectCount}回 / 最大${dance.maxCombo}コンボ）`;
    safeCall(onReward, {
      exp,
      coins,
      mood,
      diaryMsg,
      personalityTrait: 'active',
      missionEvent: 'dance',
    });

    setModeInternal('none');
  }

  function updateDance(dt, t, floorY) {
    const song = dance.song;
    const duration = song.durationSec || DANCE_DURATION_SEC;
    dance.elapsed += dt;
    dance.tapBoost = Math.max(0, dance.tapBoost - dt * 2.4);
    dance.ringFlash = Math.max(0, dance.ringFlash - dt * 2.1);

    const beatSec = 60 / song.bpm;
    const stepSec = beatSec * 0.5; // 8分音符刻み

    // 1) 8分音符シーケンサ（フレーム落ち時も1ステップだけ安全に進める）
    const curStepIdx = Math.floor(dance.elapsed / stepSec);
    if (curStepIdx > dance.lastStepIdx && dance.elapsed < duration - 0.08) {
      dance.lastStepIdx = curStepIdx;
      playSongStep(song, curStepIdx);
    }

    // 2) 四分音符ビート到達時の演出（リング波紋・音符ふわっと）
    const beatFloat = dance.elapsed / beatSec;
    const curBeatIdx = Math.floor(beatFloat);
    const beatFrac = beatFloat - curBeatIdx; // 0..1
    if (curBeatIdx > dance.lastBeatIdx) {
      dance.lastBeatIdx = curBeatIdx;
      if (curBeatIdx % 4 === 0 && dance.elapsed < duration - 0.4) {
        safeCall(spawnFX, '🎵', 42 + Math.random() * 16, 36 + Math.random() * 10);
      }
    }

    // 3) 3D黄金ステージリング＆ぷかぷか音符の更新
    danceProps.danceRing.position.set(0, floorY + 0.0022, 0.004);
    const pulse = Math.max(0, Math.cos(beatFrac * Math.PI * 2));
    const ringScale = 1.0 + 0.055 * pulse + 0.08 * dance.ringFlash;
    danceProps.danceRing.scale.set(ringScale, 1, ringScale);
    danceProps.danceRing.rotation.y = t * 0.45;
    danceProps.glowDiscMat.opacity = clamp(0.62 + 0.24 * pulse + 0.14 * dance.ringFlash, 0.2, 1.0);
    danceProps.rimMat.emissiveIntensity = 0.45 + 0.55 * pulse + 0.65 * dance.ringFlash;

    // 外向きビート波紋
    const ripScale = 0.94 + beatFrac * 0.46;
    danceProps.rippleMesh.scale.set(ripScale, ripScale, 1);
    danceProps.rippleMat.opacity = (1 - beatFrac) * (0.48 + 0.36 * dance.ringFlash);

    // 浮遊する3D音符アニメーション
    for (let i = 0; i < danceProps.notes.length; i++) {
      const n = danceProps.notes[i];
      n.burstBoost = Math.max(0, n.burstBoost - dt * 1.9);
      const angle = n.baseAngle + t * n.speed + beatFloat * 0.18;
      const rad = n.orbitRadius + 0.008 * Math.sin(t * 2.2 + n.phase) + 0.012 * n.burstBoost;
      const bob = Math.sin(beatFloat * Math.PI + n.phase) * 0.010;
      const ny = floorY + n.baseY + bob + 0.022 * n.burstBoost;
      n.mesh.position.set(Math.cos(angle) * rad, ny, 0.004 + Math.sin(angle) * rad);
      n.mesh.rotation.y = -angle + Math.PI * 0.5;
      n.mesh.rotation.z = 0.18 * Math.sin(beatFloat * Math.PI * 2 + n.phase);
      const sc = 0.88 + 0.26 * pulse + 0.35 * n.burstBoost;
      n.mesh.scale.setScalar(sc);
    }

    // 4) コンパクトバナーUI更新（残り時間・バー・BPMパルスリング）
    const remSec = Math.max(0, duration - dance.elapsed);
    if (uiRefs.timerEl) {
      uiRefs.timerEl.textContent = `⏱ あと ${Math.ceil(remSec)}びょう ・ BPM ${song.bpm}`;
    }
    if (uiRefs.progEl) {
      const pct = clamp((dance.elapsed / duration) * 100, 0, 100);
      uiRefs.progEl.style.width = `${pct.toFixed(1)}%`;
    }
    if (uiRefs.ringEl) {
      // ビート瞬間にくっきり収束するパルスリング（コンポジタ専用 transform & opacity）
      const nearBeat = 1 - Math.min(beatFrac, 1 - beatFrac) * 2; // 0..1
      const sc = 1.0 + (1 - nearBeat) * 0.28 + dance.ringFlash * 0.12;
      uiRefs.ringEl.style.transform = `scale(${sc.toFixed(3)})`;
      uiRefs.ringEl.style.opacity = (0.28 + nearBeat * 0.65).toFixed(3);
    }

    // 14秒完走でフィナーレ報酬！
    if (dance.elapsed >= duration) {
      finishDance();
    }
  }

  // ==========================================================================
  // 11. モード2: ⚽ ぽよぽよボール遊び ロジック
  // ==========================================================================

  function updateBallBannerStatus() {
    if (!uiRefs.statusEl) return;
    if (ball.boopCount >= BALL_TARGET_BOOPS) {
      uiRefs.statusEl.textContent = `🎉 ${BALL_TARGET_BOOPS}回ぽよん達成！とっても楽しかったね✨`;
    } else {
      uiRefs.statusEl.textContent = `ぽよん ${ball.boopCount} / ${BALL_TARGET_BOOPS} ・ 画面タップでも投げられるよ！`;
    }
  }

  function startBallPlay() {
    ball.x = 0.026;
    ball.y = lastFloorY + BALL_RADIUS + 0.078;
    ball.z = 0.044;
    ball.vx = -0.025;
    ball.vy = -0.03;
    ball.vz = 0.008;
    ball.squash = 0;
    ball.squashVel = 0;
    ball.hamX = 0;
    ball.hamZ = 0;
    ball.hamYaw = 0.45;
    ball.hamSpeed = 0;
    ball.boopCount = 0;
    ball.boopCooldown = 0.35;
    ball.boopJumpTimer = 0;
    ball.idleTimer = 0;
    ball.finishTimer = -1;
    ball.tossCount = 0;
    // まずはラグにぽよんと落ちて、プレイヤーの「ぽーんと投げる」や画面タップをワクワク待つ！
    ball.awaitingToss = true;
    ball.lastBounceSoundAt = -1;

    // 3Dボールの初期配置
    ballProps.ballMesh.position.set(ball.x, ball.y, ball.z);
    ballProps.ballMesh.scale.set(1, 1, 1);
    ballProps.ballMesh.rotation.set(0, 0, 0);
    ballProps.shadowMesh.position.set(ball.x, lastFloorY + 0.0012, ball.z);

    setModeInternal('ball');
    renderBallBanner();

    safeCall(playChime, [440, 587.33, 783.99], 0.055);
    safeCall(spawnFX, '⚽', 54, 40);
    safeCall(say, '⚽ わーい！ぽよぽよボールだ！タップしてぽーんと投げてね♪', 2600);
  }

  /**
   * ラグ上の安全範囲内へボールをぽーんと放物線トス！
   */
  function tossBall() {
    if (mode !== 'ball' || ball.finishTimer >= 0) return;

    // ハムスターから少し離れたラグ内の着地点を選ぶ
    let targetX = 0;
    let targetZ = 0.02;
    for (let tries = 0; tries < 6; tries++) {
      targetX = lerp(RUG_X_MIN + 0.008, RUG_X_MAX - 0.008, Math.random());
      targetZ = lerp(RUG_Z_MIN + 0.008, RUG_Z_MAX - 0.008, Math.random());
      const d = Math.hypot(targetX - ball.hamX, targetZ - ball.hamZ);
      if (d >= 0.056) break;
    }

    const flightTime = 0.56;
    ball.vx = clamp((targetX - ball.x) / flightTime, -0.26, 0.26);
    ball.vz = clamp((targetZ - ball.z) / flightTime, -0.24, 0.24);
    ball.vy = 0.42 + Math.random() * 0.10;
    ball.squash = -0.28; // 縦にびよんと伸びるトス演出
    ball.squashVel = 0;
    ball.tossCount += 1;
    ball.awaitingToss = false;
    ball.idleTimer = 0;
    ball.boopCooldown = 0.24;

    safeCall(playTone, 420, 0.06, 'sine', 0.06, 0);
    safeCall(playTone, 640, 0.085, 'triangle', 0.065, 0.04);
    safeCall(spawnFX, '✨', 48 + Math.random() * 8, 42);
  }

  function finishBallPlayComplete() {
    safeCall(playChime, [523.25, 659.25, 783.99, 1046.5], 0.07);
    safeCall(spawnBurstFX, '⚽', 4);
    safeCall(spawnBurstFX, '💖', 5);
    safeCall(say, '🎉 5回ぽよん大成功！またボールで遊ぼうね〜！', 2800);

    safeCall(onReward, {
      exp: 22,
      coins: 18,
      mood: 16,
      diaryMsg: 'ぽよぽよボールを追いかけて5回も上手にぽよんできたよ！⚽✨',
      personalityTrait: 'active',
      missionEvent: 'toy',
    });

    setModeInternal('none');
  }

  function finishBallPlayEarly() {
    if (mode !== 'ball') return;
    if (ball.boopCount > 0 && ball.finishTimer < 0) {
      const b = ball.boopCount;
      safeCall(playChime, [523.25, 659.25, 783.99], 0.065);
      safeCall(say, `⚽ ${b}回ぽよん楽しかったね〜！また遊ぼう♪`, 2400);
      safeCall(onReward, {
        exp: 6 + b * 3,
        coins: 4 + b * 3,
        mood: 6 + b * 2,
        diaryMsg: `ぽよぽよボールを${b}回ぽよんって追いかけたよ！⚽`,
        personalityTrait: 'active',
        missionEvent: 'toy',
      });
    }
    setModeInternal('none');
  }

  function updateBall(dt, t, floorY) {
    const minY = floorY + BALL_RADIUS;

    // 5回達成後の喜びジャンプ余韻カウント
    if (ball.finishTimer >= 0) {
      ball.finishTimer -= dt;
      if (ball.finishTimer <= 0) {
        finishBallPlayComplete();
        return;
      }
    }

    ball.boopCooldown = Math.max(0, ball.boopCooldown - dt);
    ball.boopJumpTimer = Math.max(0, ball.boopJumpTimer - dt);

    // 1) ボールの放物線・バウンド・ラグ境界跳ね返り物理
    ball.vy -= BALL_GRAVITY * dt;
    const prevX = ball.x;
    const prevZ = ball.z;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    ball.z += ball.vz * dt;

    // 床バウンド＆ぷにゅっと弾性つぶれ
    if (ball.y <= minY) {
      ball.y = minY;
      if (Math.abs(ball.vy) > 0.055) {
        const impact = Math.abs(ball.vy);
        ball.vy = impact * BALL_RESTITUTION;
        ball.squash = clamp(impact * 0.65, 0.10, 0.36);
        ball.squashVel = 0;
        if (t - ball.lastBounceSoundAt > 0.09) {
          ball.lastBounceSoundAt = t;
          safeCall(playTone, 280 + Math.min(340, impact * 420), 0.055, 'sine', 0.045, 0);
        }
      } else {
        ball.vy = 0;
      }
      // ラグの転がり摩擦
      const drag = Math.exp(-2.1 * dt);
      ball.vx *= drag;
      ball.vz *= drag;
    } else {
      // 空中はわずかな抵抗のみ
      const airDrag = Math.exp(-0.25 * dt);
      ball.vx *= airDrag;
      ball.vz *= airDrag;
    }

    // 安全ラグ範囲（x ∈ [-0.075, +0.075], z ∈ [-0.035, +0.068]）で柔らかく跳ね返る
    if (ball.x < RUG_X_MIN) {
      ball.x = RUG_X_MIN;
      ball.vx = Math.abs(ball.vx) * 0.76;
      ball.squash = Math.max(ball.squash, 0.18);
    } else if (ball.x > RUG_X_MAX) {
      ball.x = RUG_X_MAX;
      ball.vx = -Math.abs(ball.vx) * 0.76;
      ball.squash = Math.max(ball.squash, 0.18);
    }
    if (ball.z < RUG_Z_MIN) {
      ball.z = RUG_Z_MIN;
      ball.vz = Math.abs(ball.vz) * 0.76;
      ball.squash = Math.max(ball.squash, 0.18);
    } else if (ball.z > RUG_Z_MAX) {
      ball.z = RUG_Z_MAX;
      ball.vz = -Math.abs(ball.vz) * 0.76;
      ball.squash = Math.max(ball.squash, 0.18);
    }

    // ボールの減衰バネ伸縮（ぽよぽよ感！）
    if (Math.abs(ball.squash) > 0.001 || Math.abs(ball.squashVel) > 0.001) {
      const acc = -220 * ball.squash - 15 * ball.squashVel;
      ball.squashVel += acc * dt;
      ball.squash = clamp(ball.squash + ball.squashVel * dt, -0.34, 0.40);
    } else {
      ball.squash = 0;
      ball.squashVel = 0;
    }

    // 移動量に応じた自然な転がり回転
    const moveDx = ball.x - prevX;
    const moveDz = ball.z - prevZ;
    ballProps.ballMesh.rotation.z -= moveDx / BALL_RADIUS;
    ballProps.ballMesh.rotation.x += moveDz / BALL_RADIUS;

    // 3Dボール＆床シャドウの位置・伸縮反映
    const sqY = 1.0 - ball.squash * 0.55;
    const sqXZ = 1.0 + ball.squash * 0.32;
    ballProps.ballMesh.scale.set(sqXZ, sqY, sqXZ);
    ballProps.ballMesh.position.set(ball.x, ball.y - ball.squash * 0.004, ball.z);

    const heightAboveFloor = Math.max(0, ball.y - minY);
    const shScale = clamp(1.0 - heightAboveFloor * 4.2, 0.35, 1.05);
    ballProps.shadowMesh.position.set(ball.x, floorY + 0.0012, ball.z);
    ballProps.shadowMesh.scale.set(shScale, shScale, 1);
    ballProps.shadowMat.opacity = clamp(0.62 * shScale, 0.14, 0.65);

    // 2) ハムスターのボール追いかけ＆ぽよんアタックAI
    const dx = ball.x - ball.hamX;
    const dz = ball.z - ball.hamZ;
    const dist = Math.hypot(dx, dz);

    if (ball.finishTimer >= 0) {
      // 達成後は正面を向いて大喜び！
      const dYaw = normalizeAngle(0 - ball.hamYaw);
      ball.hamYaw = normalizeAngle(ball.hamYaw + dYaw * Math.min(1, dt * 8));
      ball.hamSpeed = lerp(ball.hamSpeed, 0, Math.min(1, dt * 10));
      return;
    }

    // ボールの方角へくるっと振り向く
    if (dist > 0.006) {
      const targetYaw = Math.atan2(dx, dz);
      const dYaw = normalizeAngle(targetYaw - ball.hamYaw);
      ball.hamYaw = normalizeAngle(ball.hamYaw + dYaw * Math.min(1, dt * 11));
    }

    // プレイヤーのトス待ち状態：ボールを見つめながらワクワク待機
    if (ball.awaitingToss) {
      ball.hamSpeed = lerp(ball.hamSpeed, 0, Math.min(1, dt * 10));
      ball.idleTimer += dt;
      // 5.5秒以上操作がなければ可愛く催促
      if (ball.idleTimer >= 5.5) {
        ball.idleTimer = 0;
        safeCall(say, '⚽ ぽーんと投げてくれるの待ってるよ〜♪', 2000);
        safeCall(playTone, 540, 0.06, 'sine', 0.04, 0);
      }
      return;
    }

    // トスされたボールをてちてち一生懸命追いかける（ラグ内安全クランプ）
    if (dist > 0.030 && ball.boopCooldown <= 0.05) {
      const chaseSpeed = 0.165;
      const step = Math.min(dist - 0.026, chaseSpeed * dt);
      ball.hamX = clamp(ball.hamX + (dx / dist) * step, RUG_X_MIN + 0.005, RUG_X_MAX - 0.005);
      ball.hamZ = clamp(ball.hamZ + (dz / dist) * step, RUG_Z_MIN + 0.004, RUG_Z_MAX - 0.004);
      ball.hamSpeed = lerp(ball.hamSpeed, 1.0, Math.min(1, dt * 12));
    } else {
      ball.hamSpeed = lerp(ball.hamSpeed, 0.0, Math.min(1, dt * 10));
    }

    // ハムスターがボールに追いついたら可愛いジャンプでぽよんっ！と打ち返す
    if (dist <= 0.036 && ball.y <= minY + 0.044 && ball.boopCooldown <= 0) {
      ball.boopCount += 1;
      ball.boopCooldown = 0.65;
      ball.boopJumpTimer = 0.46;
      // 打ち返したあとは次のトスをワクワク待つ！
      ball.awaitingToss = true;
      ball.idleTimer = 0;

      // プレイヤー側（手前中央ラグ）へ可愛くぽよんと打ち返す
      const retX = clamp(-ball.hamX * 0.45 + (Math.random() - 0.5) * 0.024, RUG_X_MIN + 0.015, RUG_X_MAX - 0.015);
      const retZ = clamp(0.048 + (Math.random() - 0.5) * 0.012, RUG_Z_MIN + 0.02, RUG_Z_MAX - 0.006);
      ball.vx = clamp((retX - ball.x) * 2.0, -0.22, 0.22);
      ball.vz = clamp((retZ - ball.z) * 2.0, -0.20, 0.20);
      ball.vy = 0.36 + Math.random() * 0.08;
      ball.squash = 0.36;
      ball.squashVel = 0;

      // ぽよんSE＆ハートFX＆セリフ
      const baseHz = 500 + ball.boopCount * 68;
      safeCall(playTone, baseHz, 0.085, 'triangle', 0.075, 0);
      safeCall(playTone, baseHz * 1.42, 0.10, 'sine', 0.06, 0.05);
      safeCall(spawnFX, '💖', 46 + Math.random() * 10, 38);
      safeCall(spawnFX, '⭐', 50 + Math.random() * 10, 33);

      updateBallBannerStatus();

      const boopLines = [
        '⚽ ぽよんっ！キャッチしたよ〜！もう一回投げて♪',
        '🎵 えいっ！じょうずに跳ね返したよ！',
        '✨ まだまだいけるよ〜！ぽーんと投げてね！',
        '💖 わーい！あともう一回だよ！',
        '🎉 5回ぽよん大成功〜！やったぁ！！',
      ];
      safeCall(say, boopLines[Math.min(ball.boopCount - 1, boopLines.length - 1)], 2200);

      if (ball.boopCount >= BALL_TARGET_BOOPS) {
        ball.finishTimer = 0.85;
      }
    }
  }

  // ==========================================================================
  // 12. モード3: 🫣 3Dかくれんぼ（Peek-a-boo）ロジック
  // ==========================================================================

  /**
   * 現在の部屋オブジェクト配置から各隠れ場所の3D座標を計算
   */
  function getPeekSpotCoords(spotId, floorY, roomRefs) {
    const wPos = (roomRefs && roomRefs.wheelGrp && roomRefs.wheelGrp.position)
      ? roomRefs.wheelGrp.position
      : DEFAULT_WHEEL_POS;
    const bPos = (roomRefs && roomRefs.cushion && roomRefs.cushion.position)
      ? roomRefs.cushion.position
      : DEFAULT_BED_POS;

    if (spotId === 'left') {
      return {
        x: safeNum(wPos.x, DEFAULT_WHEEL_POS.x) + 0.018,
        y: floorY,
        z: safeNum(wPos.z, DEFAULT_WHEEL_POS.z) - 0.038,
        yaw: 0.28,
      };
    }
    if (spotId === 'right') {
      return {
        x: safeNum(bPos.x, DEFAULT_BED_POS.x) - 0.008,
        y: floorY,
        z: safeNum(bPos.z, DEFAULT_BED_POS.z) - 0.044,
        yaw: -0.28,
      };
    }
    // center: 中央奥の星クッションのうしろに丸まってかくれる
    return {
      x: 0.0,
      y: floorY,
      z: -0.058,
      yaw: 0.0,
    };
  }

  function spawnPeekSparkles(originX, originY, originZ, burst = false) {
    for (let i = 0; i < peekProps.sparkles.length; i++) {
      const sp = peekProps.sparkles[i];
      if (!burst && i >= 3) continue;
      const a = (i / peekProps.sparkles.length) * Math.PI * 2 + Math.random() * 0.4;
      sp.maxLife = burst ? (0.85 + Math.random() * 0.45) : (0.55 + Math.random() * 0.30);
      sp.life = sp.maxLife;
      sp.x = originX + (Math.random() - 0.5) * 0.024;
      sp.y = originY + 0.046 + Math.random() * 0.020;
      sp.z = originZ + (Math.random() - 0.5) * 0.018;
      sp.vx = Math.cos(a) * (burst ? 0.055 : 0.016);
      sp.vy = burst ? (0.075 + Math.random() * 0.045) : (0.030 + Math.random() * 0.020);
      sp.vz = Math.sin(a) * (burst ? 0.045 : 0.014);
      sp.mesh.visible = true;
    }
  }

  function startPeekaboo() {
    // 前回と同じ場所になりにくいようにランダム選択
    const candidates = PEEK_SPOTS.filter((s) => s.id !== peek.lastSpotId);
    const chosen = candidates[Math.floor(Math.random() * candidates.length)] || PEEK_SPOTS[0];

    peek.spotId = chosen.id;
    peek.lastSpotId = chosen.id;
    peek.phase = 'hiding';
    peek.elapsed = 0;
    peek.foundTimer = 0;
    peek.giggleTimer = 0.55;
    peek.nextAutoPeekAt = 1.6;
    peek.wrongGuesses = 0;
    peek.triedSpots = new Set();
    peek.rewarded = false;

    const coords = getPeekSpotCoords(peek.spotId, lastFloorY, lastRoomRefs);
    peek.originX = coords.x;
    peek.originZ = coords.z;

    // かくれんぼ小物の高さを現在床面に合わせる
    peekProps.leftBush.position.y = lastFloorY;
    peekProps.centerCushion.position.y = lastFloorY;
    peekProps.rightPillow.position.y = lastFloorY + 0.026;
    for (const sp of peekProps.sparkles) {
      sp.life = 0;
      sp.mesh.visible = false;
    }

    setModeInternal('peekaboo');
    renderPeekBanner();

    safeCall(playChime, [392.0, 493.88, 587.33], 0.065);
    safeCall(say, '🫣 い〜ち、に〜い、さ〜ん…もういいよ〜♪', 2600);
  }

  function triggerPeekFound() {
    if (mode !== 'peekaboo' || peek.phase === 'found') return;

    const coords = getPeekSpotCoords(peek.spotId, lastFloorY, lastRoomRefs);
    peek.originX = coords.x;
    peek.originZ = coords.z;
    peek.phase = 'found';
    peek.foundTimer = 0;

    // 見つけたボタンをハイライト＆テキスト更新
    if (uiRefs.titleEl) {
      uiRefs.titleEl.textContent = '🎉 ばぁっ！みつかっちゃった〜！';
    }
    if (uiRefs.subEl) {
      uiRefs.subEl.textContent = peek.wrongGuesses === 0
        ? '✨ 一発で見つけてくれたよ！すごーい！'
        : '💖 見つけてくれてうれしいな〜♪';
    }
    if (uiRefs.guessBtns && uiRefs.guessBtns[peek.spotId]) {
      uiRefs.guessBtns[peek.spotId].classList.add('found');
    }

    // ばぁっ！飛び出し演出＋豪華チャイム＆パーティクル
    spawnPeekSparkles(0, lastFloorY + 0.02, 0.018, true);
    safeCall(playChime, [523.25, 659.25, 783.99, 1046.5, 1318.5], 0.065);
    safeCall(spawnBurstFX, '🎉', 6);
    safeCall(spawnBurstFX, '✨', 5);
    safeCall(spawnFX, '💖', 50, 36);
    safeCall(say, '🎉 ばぁっ！みつかっちゃった〜！', 2800);

    if (!peek.rewarded) {
      peek.rewarded = true;
      const firstTry = peek.wrongGuesses === 0;
      safeCall(onReward, {
        exp: firstTry ? 18 : 14,
        coins: firstTry ? 18 : 12,
        mood: 16,
        diaryMsg: firstTry
          ? 'かくれんぼしたら一発で見つかっちゃった！「ばぁっ！」って飛び出したよ🎉'
          : 'かくれんぼで見つけてもらったよ！「ばぁっ！」って楽しかった〜🎉',
        personalityTrait: 'amabou',
        missionEvent: 'toy',
      });
    }
  }

  function handlePeekGuess(spotId) {
    if (mode !== 'peekaboo' || peek.phase !== 'hiding') return;

    if (spotId === peek.spotId) {
      triggerPeekFound();
      return;
    }

    // ハズレ時のくすくすヒント演出！
    peek.wrongGuesses += 1;
    peek.triedSpots.add(spotId);
    peek.giggleTimer = 0.85;

    const btn = uiRefs.guessBtns && uiRefs.guessBtns[spotId];
    if (btn) {
      btn.classList.add('tried');
    }
    const realSpot = PEEK_SPOTS.find((s) => s.id === peek.spotId);
    if (uiRefs.subEl && realSpot) {
      uiRefs.subEl.textContent = `🤭 くすくす…ヒント：${realSpot.hint}`;
    }

    const coords = getPeekSpotCoords(peek.spotId, lastFloorY, lastRoomRefs);
    spawnPeekSparkles(coords.x, lastFloorY, coords.z, false);
    safeCall(playTone, 340, 0.08, 'triangle', 0.06, 0);
    safeCall(playTone, 285, 0.10, 'triangle', 0.055, 0.075);
    safeCall(say, '🤭 そっちじゃないよ〜！くすくす♪', 2000);
  }

  function updatePeekaboo(dt, t, floorY, roomRefs) {
    peek.elapsed += dt;
    peek.giggleTimer = Math.max(0, peek.giggleTimer - dt);

    // 隠れ場所の3Dきらめき粒の更新
    for (const sp of peekProps.sparkles) {
      if (sp.life <= 0) continue;
      sp.life = Math.max(0, sp.life - dt);
      if (sp.life <= 0) {
        sp.mesh.visible = false;
        continue;
      }
      const prog = 1 - sp.life / Math.max(0.01, sp.maxLife);
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.z += sp.vz * dt;
      sp.vy -= 0.08 * dt;
      sp.mesh.position.set(sp.x, sp.y, sp.z);
      sp.mesh.rotation.y = t * 5.0 + sp.phase;
      const env = Math.sin(clamp(prog, 0, 1) * Math.PI);
      sp.mesh.scale.setScalar(Math.max(0.01, env * 1.15));
    }

    if (peek.phase === 'hiding') {
      // ときどき隠れ場所でぴょこっとお耳を動かしてくすくす合図！
      if (peek.elapsed >= peek.nextAutoPeekAt) {
        peek.nextAutoPeekAt = peek.elapsed + 2.4 + Math.random() * 1.4;
        peek.giggleTimer = 0.60;
        const coords = getPeekSpotCoords(peek.spotId, floorY, roomRefs);
        spawnPeekSparkles(coords.x, floorY, coords.z, false);
        safeCall(playTone, 620 + Math.random() * 120, 0.045, 'sine', 0.032, 0);
      }
    } else if (peek.phase === 'found') {
      peek.foundTimer += dt;
      if (peek.foundTimer >= PEEK_CELEBRATE_SEC) {
        setModeInternal('none');
      }
    }
  }

  // ==========================================================================
  // 13. シーンタップハンドラ: onSceneTap(hitHamster)
  // ==========================================================================

  /**
   * 3Dキャンバスがタップされたときに game.html から呼び出される連携フック
   * @param {boolean} hitHamster レイキャストがハムスター本体に当たったか
   * @returns {boolean} イベントを消費した場合 true
   */
  function onSceneTap(hitHamster = false) {
    if (mode === 'none') return false;

    if (mode === 'dance') {
      // ダンス中は画面のどこをタップしてもリズムタップとして遊べる！
      handleDanceTap();
      return true;
    }

    if (mode === 'ball') {
      // ボール遊び中は3Dシーンタップでぽーんとトス！
      tossBall();
      return true;
    }

    if (mode === 'peekaboo') {
      if (peek.phase === 'hiding') {
        if (hitHamster) {
          triggerPeekFound();
        } else {
          // 外したときは可愛くくすくすヒント
          peek.giggleTimer = 0.65;
          const coords = getPeekSpotCoords(peek.spotId, lastFloorY, lastRoomRefs);
          spawnPeekSparkles(coords.x, lastFloorY, coords.z, false);
          safeCall(playTone, 460, 0.055, 'sine', 0.04, 0);
          safeCall(say, '🤭 ぴょこんと出たお耳か、下のボタンをタップしてね♪', 2000);
        }
      }
      return true;
    }

    return false;
  }

  // ==========================================================================
  // 14. フレーム更新: update(nowMs, dt, t, rig, floorY, roomRefs)
  // ==========================================================================

  function update(nowMs, dt, t, rig, floorY = FLOOR_Y_DEFAULT, roomRefs = null) {
    const safeDt = clamp(safeNum(dt, 0.016), 0, 0.1);
    const safeT = safeNum(t, safeNum(nowMs, 0) * 0.001);
    const safeFloor = safeNum(floorY, FLOOR_Y_DEFAULT);

    lastFloorY = safeFloor;
    lastElapsedT = safeT;
    if (roomRefs) lastRoomRefs = roomRefs;

    if (mode === 'none') return;

    if (mode === 'dance') {
      updateDance(safeDt, safeT, safeFloor);
    } else if (mode === 'ball') {
      updateBall(safeDt, safeT, safeFloor);
    } else if (mode === 'peekaboo') {
      updatePeekaboo(safeDt, safeT, safeFloor, roomRefs || lastRoomRefs);
    }
  }

  // ==========================================================================
  // 15. ハムスター3Dアニメーション姿勢出力: getPose(t, rig, floorY, roomRefs)
  // ==========================================================================

  /**
   * 全ての出力数値が必ず有限値（finite）になるよう安全化
   */
  function sanitizePose(pose, fallbackFloorY) {
    return {
      mode: pose.mode || mode,
      bodyX: safeNum(pose.bodyX, 0),
      bodyY: safeNum(pose.bodyY, fallbackFloorY),
      bodyZ: safeNum(pose.bodyZ, 0),
      bodyRotX: safeNum(pose.bodyRotX, 0),
      bodyRotY: safeNum(pose.bodyRotY, 0),
      bodyRotZ: safeNum(pose.bodyRotZ, 0),
      bodyScaleX: clamp(safeNum(pose.bodyScaleX, 1), 0.35, 1.6),
      bodyScaleY: clamp(safeNum(pose.bodyScaleY, 1), 0.35, 1.6),
      bodyScaleZ: clamp(safeNum(pose.bodyScaleZ, 1), 0.35, 1.6),
      headPitch: safeNum(pose.headPitch, 0),
      headRoll: safeNum(pose.headRoll, 0),
      headYaw: safeNum(pose.headYaw, 0),
      headRoundCompY: clamp(safeNum(pose.headRoundCompY, 1), 0.7, 1.35),
      armRX: safeNum(pose.armRX, 0),
      armRY: safeNum(pose.armRY, 0),
      armRZ: safeNum(pose.armRZ, 0),
      armLX: safeNum(pose.armLX, 0),
      armLY: safeNum(pose.armLY, 0),
      armLZ: safeNum(pose.armLZ, 0),
      footRX: safeNum(pose.footRX, 0),
      footLX: safeNum(pose.footLX, 0),
      targetOpen: clamp(safeNum(pose.targetOpen, 0.24), 0, 1),
      targetPuff: clamp(safeNum(pose.targetPuff, 0), 0, 1),
      hug: clamp(safeNum(pose.hug, 0), 0, 1),
      squint: clamp(safeNum(pose.squint, 0), 0, 1),
      noseTwitch: safeNum(pose.noseTwitch, 0),
      showPlate: false,
      showHeld: false,
      showFork: false,
      showPlateFork: false,
      showForkBite: false,
      showBlanket: false,
    };
  }

  function getPose(t, rig, floorY = FLOOR_Y_DEFAULT, roomRefs = null) {
    if (mode === 'none') return null;

    const safeT = safeNum(t, lastElapsedT);
    const fy = safeNum(floorY, lastFloorY);
    const baseX = (rig && rig.basePos) ? safeNum(rig.basePos.x, 0) : 0;
    const baseY = (rig && rig.basePos) ? safeNum(rig.basePos.y, fy) : fy;
    const baseZ = (rig && rig.basePos) ? safeNum(rig.basePos.z, 0) : 0;

    // ------------------------------------------------------------------------
    // A) 🎵 リズムダンス姿勢（弾むステップ＋腰振り＋交互バンザイ＋サビ360°ターン！）
    // ------------------------------------------------------------------------
    if (mode === 'dance') {
      const song = dance.song;
      const pat = SONG_PATTERNS[song.id] || SONG_PATTERNS.happy_march;
      const beatSec = 60 / song.bpm;
      const beatPos = dance.elapsed / beatSec;

      const bounce = Math.abs(Math.sin(beatPos * Math.PI));
      const sway = Math.sin(beatPos * Math.PI * 0.5);
      const stepAlt = Math.sin(beatPos * Math.PI);
      const boost = dance.tapBoost;

      // サビ拍での360°くるくるターン（2拍かけて滑らかに回転するためgame.htmlのyaw補間でも途切れない）
      const cycleBeat = beatPos % pat.spinEveryBeats;
      const inSpin = cycleBeat >= pat.spinStartBeat;
      const spinProgress = inSpin
        ? smoothstep(0, pat.spinEveryBeats - pat.spinStartBeat, cycleBeat - pat.spinStartBeat)
        : 0;
      const spinYaw = spinProgress * Math.PI * 2;

      // 楽曲ごとの個性ある振り付けニュアンス
      const isWaltz = song.id === 'cake_waltz';
      const isPop = song.id === 'star_pop';

      const hopHeight = (isPop ? 0.014 : (isWaltz ? 0.0085 : 0.0115)) * bounce + 0.014 * boost;
      const swayDist = (isWaltz ? 0.028 : 0.021) * sway;
      const forwardGroove = 0.008 * Math.cos(beatPos * Math.PI * 0.5);

      // 交互に腕を高く振って、サビ回転中やPERFECTタップ時は両手バンザイ！
      const rightUp = clamp(0.5 + 0.5 * stepAlt + boost * 0.7 + (inSpin ? 0.9 : 0), 0, 1);
      const leftUp = clamp(0.5 - 0.5 * stepAlt + boost * 0.7 + (inSpin ? 0.9 : 0), 0, 1);

      const armRZ = -0.45 - 1.85 * rightUp;
      const armLZ = 0.45 + 1.85 * leftUp;
      const armRX = 0.24 + 0.34 * stepAlt;
      const armLX = 0.24 - 0.34 * stepAlt;

      // 弾むスクワッシュ＆ストレッチ
      const stretch = bounce * 0.075 + boost * 0.07;

      return sanitizePose({
        mode: 'dance',
        bodyX: clamp(baseX + swayDist, RUG_X_MIN + 0.01, RUG_X_MAX - 0.01),
        bodyY: baseY + hopHeight,
        bodyZ: clamp(baseZ + forwardGroove, RUG_Z_MIN + 0.01, RUG_Z_MAX - 0.01),
        bodyRotX: -0.05 + 0.06 * bounce - 0.05 * boost,
        bodyRotY: inSpin ? spinYaw : (0.24 * sway),
        bodyRotZ: -(isWaltz ? 0.17 : 0.13) * sway,
        bodyScaleX: 1.03 - stretch * 0.55,
        bodyScaleY: 0.97 + stretch,
        bodyScaleZ: 1.02 - stretch * 0.40,
        headPitch: -0.08 - 0.06 * bounce - 0.06 * boost,
        headRoll: 0.16 * sway + 0.06 * Math.sin(beatPos * Math.PI * 2),
        headYaw: inSpin ? 0 : (0.14 * sway),
        headRoundCompY: 1.0,
        armRX,
        armRY: 0.12 * Math.cos(beatPos * Math.PI),
        armRZ,
        armLX,
        armLY: -0.12 * Math.cos(beatPos * Math.PI),
        armLZ,
        footRX: (isPop ? 0.64 : 0.50) * stepAlt,
        footLX: -(isPop ? 0.64 : 0.50) * stepAlt,
        targetOpen: 0.52 + 0.26 * bounce + 0.18 * boost,
        targetPuff: 0.12 + 0.08 * boost,
        hug: 0,
        squint: 0.52 + 0.28 * boost + (inSpin ? 0.15 : 0),
        noseTwitch: 0.35 * Math.sin(beatPos * Math.PI * 4),
        showFork: false,
      }, fy);
    }

    // ------------------------------------------------------------------------
    // B) ⚽ ぽよぽよボール遊び姿勢（てちてち追いかけ＋ぽよんジャンプアタック！）
    // ------------------------------------------------------------------------
    if (mode === 'ball') {
      const running = ball.hamSpeed;
      const stride = Math.sin(safeT * 23.0);
      const runBounce = Math.abs(Math.cos(safeT * 23.0));

      // ボールを打ち返した直後の喜びジャンプ曲線
      const jumpProg = ball.boopJumpTimer > 0 ? clamp(1 - ball.boopJumpTimer / 0.46, 0, 1) : 0;
      const jumpArc = ball.boopJumpTimer > 0 ? Math.sin(jumpProg * Math.PI) : 0;

      // 5回達成フィナーレ中は両手バンザイの連続ハッピーホップ！
      const celebrating = ball.finishTimer >= 0;
      const celHop = celebrating ? Math.abs(Math.sin(safeT * 9.5)) : 0;

      // 頭でボールの高さを見上げる・追う
      const dx = ball.x - ball.hamX;
      const dz = ball.z - ball.hamZ;
      const horizDist = Math.max(0.02, Math.hypot(dx, dz));
      const ballHeight = Math.max(0, ball.y - (fy + BALL_RADIUS));
      const lookUpPitch = -clamp(Math.atan2(ballHeight, horizDist) * 0.65, 0, 0.34);

      const totalJumpY = 0.0055 * runBounce * running + 0.024 * jumpArc + 0.018 * celHop;
      const cheerUp = Math.max(jumpArc, celebrating ? 1 : 0);

      return sanitizePose({
        mode: 'ball',
        bodyX: clamp(ball.hamX, RUG_X_MIN + 0.005, RUG_X_MAX - 0.005),
        bodyY: baseY + totalJumpY,
        bodyZ: clamp(ball.hamZ, RUG_Z_MIN + 0.004, RUG_Z_MAX - 0.004),
        bodyRotX: celebrating ? -0.06 : (0.20 * running - 0.14 * jumpArc),
        bodyRotY: ball.hamYaw,
        bodyRotZ: 0.08 * stride * running + (celebrating ? 0.08 * Math.sin(safeT * 6.0) : 0),
        bodyScaleX: 1.02 - 0.06 * jumpArc - 0.04 * celHop,
        bodyScaleY: 0.98 + 0.09 * jumpArc + 0.06 * celHop,
        bodyScaleZ: 1.01 - 0.04 * jumpArc,
        headPitch: celebrating ? -0.14 : (lookUpPitch - 0.08 * jumpArc),
        headRoll: 0.07 * stride * running + 0.10 * Math.sin(safeT * 4.5) * cheerUp,
        headYaw: 0,
        headRoundCompY: 1.0,
        armRX: lerp(-0.55 + 0.72 * stride * running, 0.32, cheerUp),
        armRY: 0.14 * (1 - cheerUp),
        armRZ: lerp(-0.22, -2.22 - 0.12 * Math.sin(safeT * 10), cheerUp),
        armLX: lerp(-0.55 - 0.72 * stride * running, 0.32, cheerUp),
        armLY: -0.14 * (1 - cheerUp),
        armLZ: lerp(0.22, 2.22 + 0.12 * Math.sin(safeT * 10), cheerUp),
        footRX: (0.82 * stride * running) + 0.25 * jumpArc + 0.20 * celHop,
        footLX: (-0.82 * stride * running) - 0.25 * jumpArc - 0.20 * celHop,
        targetOpen: celebrating ? 0.86 : (0.34 + 0.24 * running + 0.44 * jumpArc),
        targetPuff: 0.10 + 0.10 * cheerUp,
        hug: 0,
        squint: celebrating ? 0.72 : (0.14 + 0.56 * jumpArc),
        noseTwitch: 0.40 * Math.sin(safeT * 16.0) * (0.4 + 0.6 * running),
        showFork: false,
      }, fy);
    }

    // ------------------------------------------------------------------------
    // C) 🫣 3Dかくれんぼ姿勢（ちょこんとお耳チラ見え隠れ → ばぁっ！大ジャンプ！）
    // ------------------------------------------------------------------------
    const activeRefs = roomRefs || lastRoomRefs;
    const hideCoords = getPeekSpotCoords(peek.spotId, fy, activeRefs);

    if (peek.phase === 'hiding') {
      // ときどきひょこっとお耳を覗かせてくすくす震える！
      const giggle = peek.giggleTimer > 0 ? Math.sin(safeT * 24.0) * Math.min(1, peek.giggleTimer * 1.6) : 0;
      const slowPeek = Math.max(0, Math.sin(safeT * 1.75));
      const earPeekLift = 0.0045 * slowPeek * slowPeek + (peek.giggleTimer > 0 ? 0.0065 : 0);

      // 小さく丸まって隠れつつ、黄色いひつじ耳が可愛い高さにちょこんと覗くスケール
      const crouchY = peek.spotId === 'center' ? 0.56 : 0.60;

      return sanitizePose({
        mode: 'peekaboo',
        bodyX: hideCoords.x,
        bodyY: fy + earPeekLift,
        bodyZ: hideCoords.z,
        bodyRotX: 0.30 - 0.08 * slowPeek,
        bodyRotY: hideCoords.yaw + 0.08 * giggle,
        bodyRotZ: 0.06 * giggle,
        bodyScaleX: 0.74 + 0.02 * Math.abs(giggle),
        bodyScaleY: crouchY + 0.04 * slowPeek,
        bodyScaleZ: 0.74,
        headPitch: 0.14 - 0.16 * slowPeek,
        headRoll: 0.10 * giggle + 0.06 * Math.sin(safeT * 2.1),
        headYaw: 0.10 * Math.sin(safeT * 1.4),
        headRoundCompY: 1.08,
        // お手々でお顔を隠す「いないいない…」ポーズ！
        armRX: -0.34,
        armRY: 0.76,
        armRZ: -0.36,
        armLX: -0.34,
        armLY: -0.76,
        armLZ: 0.36,
        footRX: 0,
        footLX: 0,
        targetOpen: 0.16 + 0.18 * Math.abs(giggle),
        targetPuff: 0.16,
        hug: 0.72,
        squint: 0.55 + 0.25 * Math.abs(giggle),
        noseTwitch: 0.32 * giggle,
        showFork: false,
      }, fy);
    }

    // phase === 'found': 「ばぁっ！みつかっちゃった〜！🎉」大ジャンプ飛び出し！
    const ft = peek.foundTimer;
    const leapU = smoothstep(0, 0.58, ft); // 隠れ場所から中央ラグへ飛び出す補間
    const leapArc = ft < 0.58 ? Math.sin(clamp(ft / 0.58, 0, 1) * Math.PI) : 0;
    const happyHop = ft >= 0.58 ? Math.abs(Math.sin((ft - 0.58) * 9.2)) * Math.exp(-(ft - 0.58) * 0.45) : 0;

    const popX = lerp(peek.originX, baseX, leapU);
    const popZ = lerp(peek.originZ, baseZ + 0.020, leapU);
    const popY = baseY + 0.044 * leapArc + 0.016 * happyHop;
    const wave = Math.sin(safeT * 12.0);

    return sanitizePose({
      mode: 'peekaboo',
      bodyX: popX,
      bodyY: popY,
      bodyZ: popZ,
      bodyRotX: -0.09 * leapArc - 0.04 * happyHop,
      bodyRotY: lerp(hideCoords.yaw, 0, leapU) + 0.12 * Math.sin(safeT * 5.0),
      bodyRotZ: 0.08 * wave * (0.4 + 0.6 * happyHop),
      bodyScaleX: lerp(0.76, 1.04, leapU) - 0.07 * leapArc,
      bodyScaleY: lerp(0.62, 1.00, leapU) + 0.12 * leapArc + 0.06 * happyHop,
      bodyScaleZ: lerp(0.76, 1.02, leapU) - 0.05 * leapArc,
      headPitch: -0.15 - 0.06 * leapArc,
      headRoll: 0.12 * Math.sin(safeT * 6.5),
      headYaw: 0.06 * Math.sin(safeT * 4.2),
      headRoundCompY: 1.0,
      // 大きく両手を広げて「ばぁっ！」バンザイ！
      armRX: 0.36,
      armRY: 0,
      armRZ: -2.32 - 0.14 * wave,
      armLX: 0.36,
      armLY: 0,
      armLZ: 2.32 + 0.14 * wave,
      footRX: 0.32 * leapArc + 0.18 * happyHop,
      footLX: -0.32 * leapArc - 0.18 * happyHop,
      targetOpen: 0.90,
      targetPuff: 0.16,
      hug: 0,
      squint: 0.72,
      noseTwitch: 0.42 * Math.sin(safeT * 18.0),
      showFork: false,
    }, fy);
  }

  // ==========================================================================
  // 16. 公開API
  // ==========================================================================

  return {
    startDance,
    startBallPlay,
    startPeekaboo,
    stop,
    isActive: () => mode !== 'none',
    getMode: () => mode,
    onSceneTap,
    update,
    getPose,
  };
}
