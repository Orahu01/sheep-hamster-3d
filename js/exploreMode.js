/**
 * 🎮 かんたんスティック操作の3D探索モード（Easy Virtual Joystick 3D Treasure Exploration）
 *
 * 「難しすぎないようにね」を最優先に設計した、ふわっと気持ちいい3Dおさんぽ探索モジュール！
 *  - ゲームオーバー・制限時間・ペナルティ一切なし（のんびり自分のペースで楽しめる）
 *  - 左下の大きなパステル・バーチャルスティックでカメラ基準の直感的なXZ移動
 *  - 右下の大きな「ぴょん! 🐾」ボタンで軽快ジャンプ＆二段ジャンプ＆おたからバウンス！
 *  - PCテスト用にキーボード（WASD / 矢印キー + Space）にも自動対応
 *  - 8個のキラキラ3Dおたから（黄金コイン×4・星キャンディ×2・ミニ食材バスケット×2）を
 *    ゆったり吸着マグネット＋広めの回収判定でサクサク気持ちよくゲット！
 *
 * お部屋・おでかけ座標系（game.html / js/outing.js と完全一致）:
 *  - ひつじハムスター基準位置: (0, floorY, 0), rotation.order = 'YXZ', 既定 floorY = 0.003
 *  - room 障害物: まわし車(-0.105, -0.036) r=0.052 / ベッド(0.102, -0.018) r=0.056 / ロフト(-0.032, -0.094) r=0.044
 *  - cafe 障害物: テーブル(0.112, -0.048) r=0.068 / カウンター(-0.142, -0.092) r=0.075
 */
import * as THREE from 'three';

// ============================================================================
// 1. 定数・食材カタログ・ロケーション別プレイエリア＆障害物定義
// ============================================================================

const FLOOR_Y_DEFAULT = 0.003;
const TOTAL_COLLECTIBLES = 8;
const START_X = 0.0;
const START_Z = 0.012;

// 広くてストレスゼロの回収＆マグネット吸引半径（メートル）
const PICKUP_RADIUS = 0.036;
const MAGNET_RADIUS = 0.052;
const MAGNET_PULL_SPEED = 0.34;

// なめらか移動＆ぽよんジャンプ物理パラメータ（ミニチュア3Dスケールに最適化）
const MOVE_MAX_SPEED = 0.145;     // m/s（お部屋を約2秒で横断できる軽快テンポ）
const MOVE_ACCEL_RATE = 18.0;     // 入力への立ち上がり応答性
const MOVE_DECEL_RATE = 14.0;     // 指を離したときのふわっと減速
const TURN_RATE = 16.0;           // 進行方向への滑らかな旋回速度
const STICK_DEADZONE = 0.10;      // 微小ブレ吸収デッドゾーン
const STICK_MAX_TRAVEL_PX = 34;   // 親指ノブの最大移動半径(px)

const JUMP_VELOCITY = 0.56;       // 1段目ジャンプ初速（game.htmlのlerp越しでも可愛く高く跳ねる）
const DOUBLE_JUMP_VELOCITY = 0.48;// 2段目空中ジャンプ初速
const BOUNCE_VELOCITY = 0.38;     // 空中でおたからを拾ったときのぽよんバウンス初速
const GRAVITY = 1.72;             // ふわりと滞空感があるやさしい重力
const JUMP_BUFFER_SEC = 0.12;     // 着地直前の先行入力を優しく受け止めるバッファ

// 報酬設定
const COIN_REWARD = 4;            // 🪙 コイン1個あたりの獲得コイン
const STAR_REWARD = 6;            // ⭐ 星キャンディ1個あたりの獲得コイン
const BASKET_COIN_REWARD = 3;     // 🧺 バスケット1個あたりの小おまけコイン
const COMPLETE_BONUS_COINS = 20;  // 🎉 8個コンプリート時のボーナスコイン

// 拾うたびに楽しく上がるCメジャーペンタトニック音階（1/8 → 8/8）
const PICKUP_SCALE_HZ = [
  523.25, // C5
  587.33, // D5
  659.25, // E5
  783.99, // G5
  880.00, // A5
  1046.50, // C6
  1174.66, // D6
  1318.51, // E6
];

// ミニ食材バスケットから手に入るランダム料理食材（src/data/recipes.js のパントリーIDと一致）
const BASKET_INGREDIENTS = [
  { id: 'strawberry',     emoji: '🍓', name: '完熟いちご' },
  { id: 'honey',          emoji: '🍯', name: '黄金はちみつ' },
  { id: 'milk',           emoji: '🥛', name: 'みるく' },
  { id: 'cream',          emoji: '🍦', name: '生クリーム' },
  { id: 'sunflower_seed', emoji: '🌻', name: 'ひまわりのタネ' },
  { id: 'cocoa',          emoji: '🍫', name: 'ほろにがココア' },
];

// ロケーションごとの表示ラベル・境界・障害物円（ソフト押し出し用）
const LOCATION_CONFIG = {
  room: {
    label: 'おへや',
    bounds: { minX: -0.145, maxX: 0.145, minZ: -0.088, maxZ: 0.115 },
    // 部屋の丸みにも優しく沿わせるソフト円クランプ（角の引っかかり防止）
    softCircle: { cx: 0.0, cz: 0.012, r: 0.168 },
    obstacles: [
      { id: 'wheel', x: -0.105, z: -0.036, r: 0.052 },
      { id: 'bed',   x:  0.102, z: -0.018, r: 0.056 },
      { id: 'loft',  x:  0.017, z: -0.085, r: 0.046 },
    ],
    // 家具を避けて見渡しやすく散りばめた基準アンカー（微小ゆらぎ付きで使用）
    anchors: [
      { x: -0.118, z:  0.044 },
      { x: -0.088, z:  0.095 },
      { x: -0.020, z:  0.098 },
      { x:  0.056, z:  0.095 },
      { x:  0.118, z:  0.068 },
      { x: -0.072, z:  0.036 },
      { x:  0.058, z:  0.050 },
      { x:  0.028, z: -0.066 },
      { x:  0.018, z: -0.062 },
      { x: -0.124, z:  0.074 },
    ],
  },
  cafe: {
    label: 'カフェ',
    bounds: { minX: -0.15, maxX: 0.15, minZ: -0.085, maxZ: 0.115 },
    softCircle: { cx: 0.0, cz: 0.014, r: 0.175 },
    obstacles: [
      { id: 'table',   x:  0.112, z: -0.048, r: 0.068 },
      { id: 'counter', x: -0.142, z: -0.092, r: 0.075 },
    ],
    anchors: [
      { x: -0.125, z:  0.022 },
      { x: -0.118, z:  0.088 },
      { x: -0.046, z:  0.096 },
      { x:  0.036, z:  0.096 },
      { x:  0.116, z:  0.072 },
      { x: -0.052, z: -0.044 },
      { x:  0.012, z: -0.064 },
      { x:  0.058, z:  0.046 },
      { x: -0.068, z:  0.036 },
      { x:  0.126, z:  0.044 },
    ],
  },
  meadow: {
    label: 'おはなばたけ',
    bounds: { minX: -0.15, maxX: 0.15, minZ: -0.085, maxZ: 0.115 },
    softCircle: { cx: 0.0, cz: 0.014, r: 0.178 },
    obstacles: [],
    anchors: [
      { x: -0.124, z: -0.056 },
      { x: -0.126, z:  0.036 },
      { x: -0.084, z:  0.094 },
      { x:  0.002, z:  0.098 },
      { x:  0.088, z:  0.092 },
      { x:  0.126, z:  0.028 },
      { x:  0.112, z: -0.058 },
      { x: -0.012, z: -0.066 },
      { x: -0.058, z:  0.022 },
      { x:  0.060, z:  0.018 },
    ],
  },
};

// 8個のアイテム構成（コイン×4、星キャンディ×2、ミニ食材バスケット×2）
const COLLECTIBLE_SLOTS = [
  { kind: 'coin',   variant: 0, baseHeight: 0.023, emoji: '🪙' },
  { kind: 'coin',   variant: 1, baseHeight: 0.023, emoji: '🪙' },
  { kind: 'coin',   variant: 2, baseHeight: 0.023, emoji: '🪙' },
  { kind: 'coin',   variant: 3, baseHeight: 0.023, emoji: '🪙' },
  { kind: 'star',   variant: 0, baseHeight: 0.027, emoji: '⭐' },
  { kind: 'star',   variant: 1, baseHeight: 0.027, emoji: '⭐' },
  { kind: 'basket', variant: 0, baseHeight: 0.022, emoji: '🧺' },
  { kind: 'basket', variant: 1, baseHeight: 0.022, emoji: '🧺' },
];

// ============================================================================
// 2. 汎用安全ヘルパー（ゼロNaN保証・角度正規化・安全なコールバック呼び出し）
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

function angleDiff(from, to) {
  let d = (safeNum(to, 0) - safeNum(from, 0)) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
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

function getLocationConfig(loc) {
  return LOCATION_CONFIG[loc] || LOCATION_CONFIG.room;
}

function shuffleCopy(arr) {
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}

/**
 * ブラウザ環境でのみオフスクリーン2D Canvasを作成（Node.js検証時は安全にnull）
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
// 3. プロシージャル CanvasTexture 生成（外部画像ゼロ・軽量共有）
// ============================================================================

/**
 * 床面でやさしく光るおたからビーコンリング用テクスチャを生成
 */
function makeGlowRingTexture(coreColor, ringColor) {
  const c2d = createCanvas2D(128, 128);
  if (!c2d) return null;
  const { canvas, ctx } = c2d;

  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0.0, coreColor);
  grad.addColorStop(0.52, 'rgba(255, 255, 255, 0.14)');
  grad.addColorStop(0.76, ringColor);
  grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  // やわらかい外周リングで3Dの奥行き（地面位置）を一目で分かりやすく！
  ctx.strokeStyle = ringColor;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(64, 64, 46, 0, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * 足元の柔らかい接地シャドウリング用テクスチャ（ジャンプ高さが直感的に分かる）
 */
function makeHamsterShadowTexture() {
  const c2d = createCanvas2D(128, 128);
  if (!c2d) return null;
  const { canvas, ctx } = c2d;

  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 58);
  grad.addColorStop(0.0, 'rgba(82, 62, 42, 0.34)');
  grad.addColorStop(0.58, 'rgba(82, 62, 42, 0.14)');
  grad.addColorStop(1.0, 'rgba(82, 62, 42, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * ミニ食材バスケット用のあたたかい編み目テクスチャを生成
 */
function makeWovenBasketTexture() {
  const c2d = createCanvas2D(128, 64);
  if (!c2d) return null;
  const { canvas, ctx } = c2d;

  ctx.fillStyle = '#d79e5e';
  ctx.fillRect(0, 0, 128, 64);

  // かご編み格子模様
  for (let row = 0; row < 4; row++) {
    const y = row * 16;
    ctx.fillStyle = row % 2 === 0 ? '#e3b174' : '#c98d4b';
    ctx.fillRect(0, y, 128, 14);
    ctx.fillStyle = 'rgba(112, 68, 28, 0.24)';
    ctx.fillRect(0, y + 14, 128, 2);

    for (let col = 0; col < 8; col++) {
      const x = col * 16 + (row % 2) * 8;
      ctx.fillStyle = 'rgba(255, 240, 210, 0.26)';
      ctx.fillRect(x, y + 2, 10, 10);
      ctx.fillStyle = 'rgba(112, 68, 28, 0.20)';
      ctx.fillRect(x + 12, y, 2, 16);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  return tex;
}

// ============================================================================
// 4. スコープドUIスタイル注入（#explore-mode-styles / 昼・夜 body.night-ui 両対応）
// ============================================================================

const EXPLORE_MODE_CSS = `
/* 🎮 かんたんスティック操作 3Dおさんぽ探索モード UI (z-index: 26) */
#explore-mode-root {
  position: fixed;
  inset: 0;
  z-index: 26;
  pointer-events: none;
  opacity: 0;
  visibility: hidden;
  transition: opacity 200ms ease, visibility 200ms ease;
}
#explore-mode-root.active {
  opacity: 1;
  visibility: visible;
}
/* チェキ撮影モード中はUIを自動で隠す */
body.photo-mode #explore-mode-root {
  opacity: 0 !important;
  pointer-events: none !important;
}
/* 探索モード中のセリフ吹き出しを上部ステータスバーと重ならない高さへやさしく調整 */
body.explore-mode-active #speech {
  top: calc(max(10px, env(safe-area-inset-top, 0px)) + 144px);
}

/* ── 上部コンパクトステータスバー（Top HUDの下にすっきり収まり重ならない） ── */
.exp-topbar {
  position: fixed;
  top: calc(max(10px, env(safe-area-inset-top, 0px)) + 88px);
  left: 50%;
  transform: translateX(-50%);
  z-index: 26;
  pointer-events: auto;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  max-width: calc(100vw - max(20px, env(safe-area-inset-left, 0px) + env(safe-area-inset-right, 0px)));
  padding: 5px 8px 5px 12px;
  border-radius: 999px;
  background: var(--surface, rgba(255, 252, 246, 0.90));
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  border: 1px solid var(--border, rgba(74, 56, 40, 0.14));
  box-shadow: var(--shadow, 0 8px 24px rgba(45, 32, 18, 0.15));
  color: var(--fg, #2c241d);
  font-size: 12px;
  font-weight: 800;
}
body.night-ui .exp-topbar {
  background: rgba(26, 31, 48, 0.88);
  border-color: rgba(190, 210, 255, 0.22);
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.48), 0 0 18px rgba(130, 175, 255, 0.14);
}
.exp-title {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  white-space: nowrap;
  font-size: 12px;
  font-weight: 800;
  color: var(--fg, #2c241d);
}
.exp-progress-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 10px;
  border-radius: 999px;
  background: linear-gradient(135deg, rgba(255, 224, 130, 0.42), rgba(255, 186, 206, 0.36));
  border: 1px solid rgba(226, 155, 36, 0.30);
  color: #6b4308;
  font-size: 12px;
  font-weight: 900;
  white-space: nowrap;
  transition: transform 140ms cubic-bezier(0.22, 1, 0.36, 1);
}
body.night-ui .exp-progress-pill {
  background: linear-gradient(135deg, rgba(255, 213, 96, 0.24), rgba(242, 140, 184, 0.24));
  border-color: rgba(255, 218, 128, 0.38);
  color: #ffe9a8;
}
.exp-progress-pill.pop {
  transform: scale(1.18);
}
.exp-stop-btn {
  min-block-size: 36px;
  min-inline-size: 54px;
  padding: 0 12px;
  border-radius: 999px;
  border: 1px solid var(--border, rgba(74, 56, 40, 0.16));
  background: rgba(120, 100, 80, 0.11);
  color: var(--fg, #2c241d);
  font: inherit;
  font-size: 11.5px;
  font-weight: 800;
  cursor: pointer;
  touch-action: manipulation;
  white-space: nowrap;
  transition: transform 100ms ease, background-color 140ms ease;
}
@media (pointer: coarse) {
  .exp-stop-btn {
    min-block-size: 44px;
    min-inline-size: 58px;
  }
}
body.night-ui .exp-stop-btn {
  background: rgba(255, 255, 255, 0.12);
  border-color: rgba(255, 255, 255, 0.18);
  color: #f4f1ea;
}
.exp-stop-btn:active {
  transform: scale(0.94);
}

/* ── 左下バーチャルスティック（112pxパステル外輪＋48px発光ノブ） ── */
.exp-stick-zone {
  position: fixed;
  left: max(16px, env(safe-area-inset-left, 0px));
  bottom: calc(92px + env(safe-area-inset-bottom, 0px));
  z-index: 26;
  pointer-events: auto;
  width: 112px;
  height: 112px;
  border-radius: 50%;
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
  display: flex;
  align-items: center;
  justify-content: center;
  background:
    radial-gradient(circle at 50% 42%, rgba(255, 253, 248, 0.62) 0%, rgba(255, 244, 232, 0.42) 64%, rgba(244, 214, 198, 0.34) 100%);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  border: 2.5px solid rgba(255, 255, 255, 0.80);
  box-shadow:
    0 10px 26px rgba(64, 42, 24, 0.16),
    inset 0 2px 10px rgba(255, 255, 255, 0.68),
    0 0 0 3px rgba(244, 168, 192, 0.24);
  cursor: grab;
  transition: box-shadow 160ms ease, transform 160ms ease;
}
.exp-stick-zone.dragging {
  cursor: grabbing;
  box-shadow:
    0 12px 30px rgba(226, 118, 148, 0.26),
    inset 0 2px 12px rgba(255, 255, 255, 0.78),
    0 0 0 4px rgba(244, 168, 192, 0.44);
}
body.night-ui .exp-stick-zone {
  background:
    radial-gradient(circle at 50% 42%, rgba(56, 66, 104, 0.64) 0%, rgba(30, 36, 62, 0.56) 72%, rgba(22, 27, 48, 0.62) 100%);
  border-color: rgba(182, 214, 255, 0.42);
  box-shadow:
    0 10px 28px rgba(0, 0, 0, 0.44),
    inset 0 2px 12px rgba(180, 215, 255, 0.18),
    0 0 18px rgba(132, 196, 255, 0.22);
}
body.night-ui .exp-stick-zone.dragging {
  border-color: rgba(255, 206, 232, 0.68);
  box-shadow:
    0 12px 32px rgba(0, 0, 0, 0.52),
    inset 0 2px 14px rgba(255, 214, 236, 0.26),
    0 0 24px rgba(244, 152, 204, 0.36);
}

/* スティック外輪のやさしい4方向ガイドドット */
.exp-stick-dot {
  position: absolute;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: rgba(128, 96, 76, 0.28);
  pointer-events: none;
}
body.night-ui .exp-stick-dot {
  background: rgba(206, 224, 255, 0.36);
}
.exp-stick-dot.up    { top: 10px; left: 50%; transform: translateX(-50%); }
.exp-stick-dot.down  { bottom: 10px; left: 50%; transform: translateX(-50%); }
.exp-stick-dot.left  { left: 10px; top: 50%; transform: translateY(-50%); }
.exp-stick-dot.right { right: 10px; top: 50%; transform: translateY(-50%); }

/* 48px パステル発光ノブ */
.exp-stick-knob {
  width: 48px;
  height: 48px;
  border-radius: 50%;
  pointer-events: none;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 18px;
  line-height: 1;
  background: radial-gradient(circle at 34% 30%, #ffffff 0%, #ffe6f0 46%, #f9b6cc 100%);
  border: 2px solid rgba(255, 255, 255, 0.94);
  box-shadow:
    0 6px 16px rgba(226, 93, 118, 0.32),
    0 0 14px rgba(255, 198, 218, 0.65),
    inset 0 -3px 6px rgba(226, 118, 148, 0.24);
  transform: translate3d(0, 0, 0);
  will-change: transform;
}
body.night-ui .exp-stick-knob {
  background: radial-gradient(circle at 34% 30%, #fff7fc 0%, #e7b8ff 48%, #9d8df2 100%);
  border-color: rgba(255, 245, 255, 0.88);
  box-shadow:
    0 6px 18px rgba(0, 0, 0, 0.45),
    0 0 18px rgba(196, 152, 255, 0.62),
    inset 0 -3px 6px rgba(96, 72, 180, 0.28);
}

/* ── 右下の大きなジャンプボタン（74px丸パステル「ぴょん! 🐾」） ── */
.exp-jump-btn {
  position: fixed;
  right: max(16px, env(safe-area-inset-right, 0px));
  bottom: calc(92px + env(safe-area-inset-bottom, 0px));
  z-index: 26;
  pointer-events: auto;
  width: 74px;
  height: 74px;
  border-radius: 50%;
  border: 2.5px solid rgba(255, 255, 255, 0.90);
  background: linear-gradient(145deg, #ffd87a 0%, #ff9eb5 55%, #f27597 100%);
  color: #ffffff;
  font: inherit;
  cursor: pointer;
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1px;
  box-shadow:
    0 9px 22px rgba(226, 93, 118, 0.36),
    inset 0 2px 6px rgba(255, 255, 255, 0.56),
    0 0 0 3px rgba(255, 212, 146, 0.28);
  text-shadow: 0 1px 3px rgba(140, 42, 68, 0.38);
  transition: transform 95ms cubic-bezier(0.22, 1, 0.36, 1), filter 120ms ease, box-shadow 120ms ease;
}
body.night-ui .exp-jump-btn {
  background: linear-gradient(145deg, #7be6c8 0%, #7aa8ff 54%, #b388ff 100%);
  border-color: rgba(236, 248, 255, 0.84);
  box-shadow:
    0 10px 26px rgba(0, 0, 0, 0.48),
    0 0 20px rgba(132, 198, 255, 0.44),
    inset 0 2px 6px rgba(255, 255, 255, 0.45);
  text-shadow: 0 1px 4px rgba(22, 34, 78, 0.48);
}
.exp-jump-btn:active,
.exp-jump-btn.pressed {
  transform: scale(0.90);
  filter: brightness(1.07);
}
.exp-jump-label {
  font-size: 13px;
  font-weight: 900;
  line-height: 1.1;
  letter-spacing: 0.01em;
}
.exp-jump-paw {
  font-size: 17px;
  line-height: 1;
}

/* ── コンプリート祝福インラインバナー（8個ぜんぶ達成時） ── */
.exp-complete-banner {
  position: fixed;
  top: calc(max(10px, env(safe-area-inset-top, 0px)) + 144px);
  left: 50%;
  transform: translateX(-50%) translateY(-8px) scale(0.96);
  z-index: 27;
  pointer-events: none;
  opacity: 0;
  visibility: hidden;
  width: min(356px, calc(100vw - max(24px, env(safe-area-inset-left, 0px) + env(safe-area-inset-right, 0px))));
  padding: 14px 16px;
  border-radius: 22px;
  background: var(--surface-solid, #fffdf9);
  border: 2px solid rgba(240, 182, 74, 0.55);
  box-shadow: 0 14px 36px rgba(56, 38, 18, 0.22), 0 0 0 4px rgba(255, 224, 140, 0.25);
  color: var(--fg, #2c241d);
  text-align: center;
  display: flex;
  flex-direction: column;
  gap: 8px;
  transition: opacity 220ms ease, transform 240ms cubic-bezier(0.22, 1, 0.36, 1), visibility 220ms ease;
}
.exp-complete-banner.show {
  pointer-events: auto;
  opacity: 1;
  visibility: visible;
  transform: translateX(-50%) translateY(0) scale(1);
}
body.night-ui .exp-complete-banner {
  background: rgba(28, 33, 52, 0.95);
  border-color: rgba(255, 214, 122, 0.52);
  box-shadow: 0 16px 40px rgba(0, 0, 0, 0.56), 0 0 24px rgba(255, 212, 124, 0.22);
  color: #f4f1ea;
}
.exp-complete-title {
  font-size: 14.5px;
  font-weight: 900;
  line-height: 1.35;
  text-wrap: balance;
}
.exp-complete-sub {
  font-size: 12px;
  font-weight: 700;
  color: var(--muted, #76685b);
  line-height: 1.4;
  overflow-wrap: break-word;
}
body.night-ui .exp-complete-sub {
  color: #c2c9df;
}
.exp-complete-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
  margin-top: 2px;
}
.exp-banner-btn {
  flex: 1 1 124px;
  min-block-size: 44px;
  padding: 8px 14px;
  border-radius: 999px;
  border: 1px solid var(--border, rgba(74, 56, 40, 0.16));
  font: inherit;
  font-size: 13px;
  font-weight: 900;
  cursor: pointer;
  touch-action: manipulation;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  transition: transform 100ms ease, filter 120ms ease;
}
.exp-banner-btn:active {
  transform: scale(0.95);
}
.exp-banner-btn.primary {
  border-color: transparent;
  background: linear-gradient(135deg, #f5a638, #ec668b);
  color: #ffffff;
  box-shadow: 0 6px 16px rgba(236, 102, 139, 0.30);
}
.exp-banner-btn.secondary {
  background: rgba(120, 100, 80, 0.11);
  color: var(--fg, #2c241d);
}
body.night-ui .exp-banner-btn.secondary {
  background: rgba(255, 255, 255, 0.12);
  border-color: rgba(255, 255, 255, 0.18);
  color: #f4f1ea;
}

/* キーボードフォーカスリング（アクセシビリティ確保） */
.exp-stop-btn:focus-visible,
.exp-jump-btn:focus-visible,
.exp-banner-btn:focus-visible {
  outline: 2.5px solid var(--accent, #2f7048);
  outline-offset: 2px;
}

/* 横画面など高さが低い端末での重なり防止調整 */
@media (max-height: 540px) {
  .exp-topbar {
    top: calc(max(6px, env(safe-area-inset-top, 0px)) + 76px);
  }
  .exp-complete-banner {
    top: calc(max(6px, env(safe-area-inset-top, 0px)) + 122px);
    padding: 10px 12px;
  }
}

/* 低モーション設定への配慮 */
@media (prefers-reduced-motion: reduce) {
  #explore-mode-root,
  .exp-progress-pill,
  .exp-stop-btn,
  .exp-stick-zone,
  .exp-jump-btn,
  .exp-complete-banner,
  .exp-banner-btn {
    transition-duration: 0.01s;
  }
}
`;

function ensureExploreStyles() {
  if (typeof document === 'undefined' || !document.head) return;
  if (document.getElementById('explore-mode-styles')) return;
  const styleEl = document.createElement('style');
  styleEl.id = 'explore-mode-styles';
  styleEl.textContent = EXPLORE_MODE_CSS;
  document.head.appendChild(styleEl);
}

// ============================================================================
// 5. 3Dおたから＆演出プール構築（完全事前生成・フレーム毎アロケーションゼロ）
// ============================================================================

/**
 * 🪙 くるくる回る黄金3Dコイン（円盤＋立体リム＋星エンブレム＋黄金オーラ）
 */
function buildGoldenCoinVisual(shared) {
  const visual = new THREE.Group();

  // コイン本体（縦向きに立たせてY軸でくるくる回転！）
  const disc = new THREE.Mesh(shared.coinDiscGeo, shared.coinBodyMat);
  disc.rotation.x = Math.PI * 0.5;
  disc.castShadow = true;
  visual.add(disc);

  // 表・裏の立体リム
  const rimFront = new THREE.Mesh(shared.coinRimGeo, shared.coinRimMat);
  rimFront.position.z = 0.0017;
  const rimBack = new THREE.Mesh(shared.coinRimGeo, shared.coinRimMat);
  rimBack.position.z = -0.0017;
  visual.add(rimFront, rimBack);

  // 中央のキラキラ立体ダイヤエンブレム
  const emblem = new THREE.Mesh(shared.coinEmblemGeo, shared.coinEmblemMat);
  emblem.scale.set(1.0, 1.0, 0.36);
  visual.add(emblem);

  // 外周のやさしい金色グロウリング
  const aura = new THREE.Mesh(shared.coinAuraGeo, shared.coinAuraMat);
  visual.add(aura);

  return { visual, orbiters: null };
}

/**
 * ⭐ ふわふわ浮かぶパステル星キャンディ（こんぺいとう風多面体＋ミニ光粒オービット）
 */
function buildStarCandyVisual(variant, shared) {
  const visual = new THREE.Group();
  const isPink = variant % 2 === 0;
  const coreMat = isPink ? shared.starPinkMat : shared.starMintMat;
  const spikeMat = isPink ? shared.starPeachMat : shared.starLavMat;

  // ころんと甘い多面体コア
  const core = new THREE.Mesh(shared.starCoreGeo, coreMat);
  core.castShadow = true;
  visual.add(core);

  // 2つの八面体を斜めに重ねてキラキラ星キャンディシルエットを表現
  const octA = new THREE.Mesh(shared.starOctGeo, spikeMat);
  const octB = new THREE.Mesh(shared.starOctGeo, coreMat);
  octB.rotation.set(Math.PI * 0.25, Math.PI * 0.25, Math.PI * 0.25);
  visual.add(octA, octB);

  // 周りをくるくる回る2つの小さな光粒
  const orb1 = new THREE.Mesh(shared.tinyPearlGeo, shared.pearlGlowMat);
  const orb2 = new THREE.Mesh(shared.tinyPearlGeo, shared.pearlGlowMat);
  orb1.position.set(0.017, 0.005, 0);
  orb2.position.set(-0.017, -0.004, 0);
  visual.add(orb1, orb2);

  return { visual, orbiters: [orb1, orb2] };
}

/**
 * 🧺 ふわふわ浮かぶミニ食材バスケット（編みかご＋アーチ取っ手＋山盛りベリー＆葉っぱ）
 */
function buildBasketVisual(variant, shared) {
  const visual = new THREE.Group();

  // かご本体（底が少しすぼまった可愛いミニバスケット）
  const body = new THREE.Mesh(shared.basketBodyGeo, shared.basketMat);
  body.position.y = -0.002;
  body.castShadow = true;
  visual.add(body);

  // かごのフチ
  const rim = new THREE.Mesh(shared.basketRimGeo, shared.basketRimMat);
  rim.rotation.x = Math.PI * 0.5;
  rim.position.y = 0.0046;
  visual.add(rim);

  // 丸い取っ手アーチ
  const handle = new THREE.Mesh(shared.basketHandleGeo, shared.basketRimMat);
  handle.position.y = 0.0046;
  visual.add(handle);

  // ふんわりクリーム色のクロス／中身ベース
  const cloth = new THREE.Mesh(shared.basketClothGeo, shared.basketClothMat);
  cloth.scale.set(1.0, 0.56, 1.0);
  cloth.position.y = 0.0048;
  visual.add(cloth);

  // 山盛りミニベリー（バリアントで配色にちょっぴり変化）
  const berryMatA = variant % 2 === 0 ? shared.berryRedMat : shared.berryHoneyMat;
  const berryMatB = variant % 2 === 0 ? shared.berryHoneyMat : shared.berryRedMat;

  const b1 = new THREE.Mesh(shared.berryGeo, berryMatA);
  b1.position.set(-0.0038, 0.0084, 0.0022);
  const b2 = new THREE.Mesh(shared.berryGeo, berryMatB);
  b2.position.set(0.0040, 0.0080, 0.0018);
  const b3 = new THREE.Mesh(shared.berryGeo, shared.berryRedMat);
  b3.position.set(0.0, 0.0096, -0.0032);
  visual.add(b1, b2, b3);

  // ちょこんと添えた小さなミント葉っぱ×2
  const leaf1 = new THREE.Mesh(shared.leafGeo, shared.leafMat);
  leaf1.position.set(-0.0068, 0.0092, -0.0012);
  leaf1.rotation.z = 0.65;
  const leaf2 = new THREE.Mesh(shared.leafGeo, shared.leafMat);
  leaf2.position.set(0.0066, 0.0092, -0.0010);
  leaf2.rotation.z = -0.65;
  visual.add(leaf1, leaf2);

  return { visual, orbiters: null };
}

/**
 * 探索モード用の全3Dオブジェクト群（おたから8個＋3Dキラキラ粒子24個＋足元シャドウ）を事前生成
 */
function buildExplore3DPool() {
  const root = new THREE.Group();
  root.name = 'ExploreModeRoot';
  root.visible = false;

  // 共有ジオメトリ＆マテリアル（省メモリ・高FPS）
  const goldBeaconTex = makeGlowRingTexture('rgba(255, 224, 108, 0.56)', 'rgba(255, 200, 62, 0.72)');
  const starBeaconTex = makeGlowRingTexture('rgba(255, 178, 224, 0.54)', 'rgba(196, 152, 255, 0.72)');
  const basketBeaconTex = makeGlowRingTexture('rgba(164, 240, 206, 0.54)', 'rgba(255, 168, 134, 0.70)');
  const basketWovenTex = makeWovenBasketTexture();
  const shadowTex = makeHamsterShadowTexture();

  const shared = {
    // 🪙 コイン用
    coinDiscGeo: new THREE.CylinderGeometry(0.0132, 0.0132, 0.0036, 24),
    coinRimGeo: new THREE.TorusGeometry(0.0120, 0.0018, 10, 24),
    coinEmblemGeo: new THREE.OctahedronGeometry(0.0050, 0),
    coinAuraGeo: new THREE.TorusGeometry(0.0168, 0.0009, 8, 24),
    coinBodyMat: new THREE.MeshStandardMaterial({
      color: 0xffd247,
      emissive: 0xe69400,
      emissiveIntensity: 0.30,
      metalness: 0.52,
      roughness: 0.25,
    }),
    coinRimMat: new THREE.MeshStandardMaterial({
      color: 0xffe885,
      emissive: 0xffb724,
      emissiveIntensity: 0.28,
      metalness: 0.58,
      roughness: 0.22,
    }),
    coinEmblemMat: new THREE.MeshStandardMaterial({
      color: 0xfff7c2,
      emissive: 0xffd24c,
      emissiveIntensity: 0.48,
      metalness: 0.35,
      roughness: 0.20,
    }),
    coinAuraMat: new THREE.MeshBasicMaterial({
      color: 0xffe888,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    }),

    // ⭐ 星キャンディ用
    starCoreGeo: new THREE.DodecahedronGeometry(0.0115, 0),
    starOctGeo: new THREE.OctahedronGeometry(0.0148, 0),
    tinyPearlGeo: new THREE.SphereGeometry(0.0023, 8, 8),
    starPinkMat: new THREE.MeshStandardMaterial({
      color: 0xff9ec7,
      emissive: 0xff5a9c,
      emissiveIntensity: 0.34,
      roughness: 0.22,
      metalness: 0.08,
    }),
    starPeachMat: new THREE.MeshStandardMaterial({
      color: 0xffe29a,
      emissive: 0xffa852,
      emissiveIntensity: 0.32,
      roughness: 0.24,
      metalness: 0.08,
    }),
    starMintMat: new THREE.MeshStandardMaterial({
      color: 0x8ef0dc,
      emissive: 0x38ccb8,
      emissiveIntensity: 0.34,
      roughness: 0.22,
      metalness: 0.08,
    }),
    starLavMat: new THREE.MeshStandardMaterial({
      color: 0xd0b4ff,
      emissive: 0x9372ff,
      emissiveIntensity: 0.32,
      roughness: 0.24,
      metalness: 0.08,
    }),
    pearlGlowMat: new THREE.MeshBasicMaterial({
      color: 0xfffbe0,
      transparent: true,
      opacity: 0.88,
    }),

    // 🧺 バスケット用
    basketBodyGeo: new THREE.CylinderGeometry(0.0132, 0.0094, 0.0124, 16),
    basketRimGeo: new THREE.TorusGeometry(0.0130, 0.0018, 8, 20),
    basketHandleGeo: new THREE.TorusGeometry(0.0126, 0.0015, 8, 18, Math.PI),
    basketClothGeo: new THREE.SphereGeometry(0.0106, 12, 10),
    berryGeo: new THREE.SphereGeometry(0.0044, 10, 10),
    leafGeo: new THREE.ConeGeometry(0.0026, 0.0052, 6),
    basketMat: new THREE.MeshStandardMaterial({
      map: basketWovenTex || null,
      color: basketWovenTex ? 0xffffff : 0xd89f5e,
      emissive: 0x7c4814,
      emissiveIntensity: 0.14,
      roughness: 0.80,
    }),
    basketRimMat: new THREE.MeshStandardMaterial({
      color: 0xe6b476,
      emissive: 0x8c551a,
      emissiveIntensity: 0.16,
      roughness: 0.72,
    }),
    basketClothMat: new THREE.MeshStandardMaterial({
      color: 0xfff5e4,
      emissive: 0xffe4b8,
      emissiveIntensity: 0.14,
      roughness: 0.88,
    }),
    berryRedMat: new THREE.MeshStandardMaterial({
      color: 0xf44b6d,
      emissive: 0xc92a4d,
      emissiveIntensity: 0.28,
      roughness: 0.30,
    }),
    berryHoneyMat: new THREE.MeshStandardMaterial({
      color: 0xf7be3c,
      emissive: 0xd98c16,
      emissiveIntensity: 0.28,
      roughness: 0.28,
    }),
    leafMat: new THREE.MeshStandardMaterial({
      color: 0x52b870,
      emissive: 0x26703c,
      emissiveIntensity: 0.20,
      roughness: 0.65,
    }),

    // 床面ビーコン用
    beaconGeo: new THREE.PlaneGeometry(0.044, 0.044),
  };

  // 8個の再利用可能コレクティブル・スロットを構築
  const items = COLLECTIBLE_SLOTS.map((slot, index) => {
    const holder = new THREE.Group();
    holder.name = `ExploreCollectible_${slot.kind}_${index}`;

    let built;
    let beaconTex;
    let fallbackColor;
    if (slot.kind === 'coin') {
      built = buildGoldenCoinVisual(shared);
      beaconTex = goldBeaconTex;
      fallbackColor = 0xffd54f;
    } else if (slot.kind === 'star') {
      built = buildStarCandyVisual(slot.variant, shared);
      beaconTex = starBeaconTex;
      fallbackColor = 0xf4a4d4;
    } else {
      built = buildBasketVisual(slot.variant, shared);
      beaconTex = basketBeaconTex;
      fallbackColor = 0x9ce8c2;
    }

    const beaconMat = new THREE.MeshBasicMaterial({
      map: beaconTex || null,
      color: beaconTex ? 0xffffff : fallbackColor,
      transparent: true,
      opacity: 0.80,
      depthWrite: false,
    });
    const beacon = new THREE.Mesh(shared.beaconGeo, beaconMat);
    beacon.rotation.x = -Math.PI * 0.5;
    beacon.position.y = 0.0024;

    holder.add(beacon, built.visual);
    root.add(holder);

    return {
      index,
      kind: slot.kind,
      variant: slot.variant,
      emoji: slot.emoji,
      baseHeight: slot.baseHeight,
      holder,
      visual: built.visual,
      orbiters: built.orbiters,
      beacon,
      beaconMat,
      // 動的状態（再利用時にリセット）
      x: 0,
      z: 0,
      originX: 0,
      originZ: 0,
      phase: index * 0.85,
      collected: false,
      popTimer: 0,        // 回収直後のぽんっ消滅アニメ用
      magnetAmount: 0,    // マグネット吸引強度 0..1
      ingredient: null,   // kind === 'basket' 時の割り当て食材オブジェクト
    };
  });

  // 足元のやわらかジャンプ影リング
  const shadowGeo = new THREE.PlaneGeometry(0.064, 0.064);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex || null,
    color: shadowTex ? 0xffffff : 0x523e2a,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });
  const hamsterShadow = new THREE.Mesh(shadowGeo, shadowMat);
  hamsterShadow.rotation.x = -Math.PI * 0.5;
  hamsterShadow.position.y = FLOOR_Y_DEFAULT + 0.0022;
  root.add(hamsterShadow);

  // 再利用可能な3Dキラキラ粒子プール（24個・ゼロアロケーション）
  const sparkGeo = new THREE.OctahedronGeometry(0.0038, 0);
  const sparkMats = [
    new THREE.MeshBasicMaterial({ color: 0xffe46b, transparent: true, opacity: 0.95 }),
    new THREE.MeshBasicMaterial({ color: 0xff9ec6, transparent: true, opacity: 0.95 }),
    new THREE.MeshBasicMaterial({ color: 0x82f0d8, transparent: true, opacity: 0.95 }),
    new THREE.MeshBasicMaterial({ color: 0xfffef0, transparent: true, opacity: 0.95 }),
  ];
  const sparkles = [];
  for (let i = 0; i < 24; i++) {
    const mesh = new THREE.Mesh(sparkGeo, sparkMats[i % sparkMats.length]);
    mesh.visible = false;
    root.add(mesh);
    sparkles.push({
      mesh,
      active: false,
      x: 0, y: 0, z: 0,
      vx: 0, vy: 0, vz: 0,
      life: 0,
      maxLife: 0.6,
      spin: 8,
    });
  }

  return { root, items, hamsterShadow, shadowMat, sparkles };
}

// ============================================================================
// 6. ソフト障害物押し出し・境界クランプ・おたから安全配置
// ============================================================================

/**
 * ハムスターの (x, z) を家具の周りにすべすべ押し出し、境界内にやさしくクランプする
 * （角や家具で引っかからないよう2回反復して滑らかに収束させる）
 */
function resolvePositionConstraints(loc, x, z) {
  const cfg = getLocationConfig(loc);
  const b = cfg.bounds;
  const obs = cfg.obstacles;
  const sc = cfg.softCircle;

  let px = safeNum(x, 0);
  let pz = safeNum(z, 0);

  for (let iter = 0; iter < 2; iter++) {
    // 1. 家具の障害物円からのソフト押し出し
    for (let i = 0; i < obs.length; i++) {
      const o = obs[i];
      const dx = px - o.x;
      const dz = pz - o.z;
      const distSq = dx * dx + dz * dz;
      const minR = o.r;
      if (distSq < minR * minR) {
        const dist = Math.sqrt(distSq);
        if (dist > 1e-5) {
          const push = minR - dist;
          px += (dx / dist) * push;
          pz += (dz / dist) * push;
        } else {
          // 中心完全一致時は安全に中央側へ押し出す
          px += (o.x <= 0 ? minR : -minR) * 0.7;
          pz += minR * 0.7;
        }
      }
    }

    // 2. ソフト円クランプ（部屋の四隅の不自然なはみ出し防止）
    if (sc) {
      const cdx = px - sc.cx;
      const cdz = pz - sc.cz;
      const cDist = Math.hypot(cdx, cdz);
      if (cDist > sc.r && cDist > 1e-5) {
        const scale = sc.r / cDist;
        px = sc.cx + cdx * scale;
        pz = sc.cz + cdz * scale;
      }
    }

    // 3. ロケーション矩形境界クランプ
    px = clamp(px, b.minX, b.maxX);
    pz = clamp(pz, b.minZ, b.maxZ);
  }

  return { x: px, z: pz };
}

/**
 * おたから配置地点が安全（境界内・家具から十分な余裕・スタート直下でない・他と重ならない）か判定
 */
function isSafeCollectibleSpot(loc, x, z, existingSpots, minSpacing = 0.044) {
  const cfg = getLocationConfig(loc);
  const b = cfg.bounds;
  const edgeMargin = 0.010;
  if (x < b.minX + edgeMargin || x > b.maxX - edgeMargin) return false;
  if (z < b.minZ + edgeMargin || z > b.maxZ - edgeMargin) return false;

  // 開始位置 (START_X, START_Z) からマグネット半径より外側にして、開始直後の意図せぬ即時回収を防ぐ
  if (Math.hypot(x - START_X, z - START_Z) < MAGNET_RADIUS + 0.010) return false;

  // すべての障害物円の外側に余裕をもって配置
  for (let i = 0; i < cfg.obstacles.length; i++) {
    const o = cfg.obstacles[i];
    if (Math.hypot(x - o.x, z - o.z) < o.r + 0.014) return false;
  }

  // ソフト円にも収まるか確認
  if (cfg.softCircle) {
    const sc = cfg.softCircle;
    if (Math.hypot(x - sc.cx, z - sc.cz) > sc.r - 0.006) return false;
  }

  // 他の配置済みおたからと十分に離れているか
  for (let i = 0; i < existingSpots.length; i++) {
    const s = existingSpots[i];
    if (Math.hypot(x - s.x, z - s.z) < minSpacing) return false;
  }

  return true;
}

/**
 * 現在のロケーションに合わせて安全な8か所の配置座標を生成する
 */
function generateSafeCollectibleSpots(loc) {
  const cfg = getLocationConfig(loc);
  const b = cfg.bounds;
  const chosen = [];

  // 1. 見渡しやすく計算されたアンカー候補をシャッフルして微小な自然ゆらぎを加えながら採用
  const shuffledAnchors = shuffleCopy(cfg.anchors);
  for (let i = 0; i < shuffledAnchors.length && chosen.length < TOTAL_COLLECTIBLES; i++) {
    const base = shuffledAnchors[i];
    let placed = false;

    for (let attempt = 0; attempt < 8; attempt++) {
      const jitter = attempt === 0 ? 0.007 : 0.011;
      const cx = base.x + (Math.random() * 2 - 1) * jitter;
      const cz = base.z + (Math.random() * 2 - 1) * jitter;
      if (isSafeCollectibleSpot(loc, cx, cz, chosen, 0.044)) {
        chosen.push({ x: cx, z: cz });
        placed = true;
        break;
      }
    }

    if (!placed && isSafeCollectibleSpot(loc, base.x, base.z, chosen, 0.036)) {
      chosen.push({ x: base.x, z: base.z });
    }
  }

  // 2. 万一不足した場合はランダム探索で安全スポットを補充（必ず8個そろう保証）
  let tries = 0;
  while (chosen.length < TOTAL_COLLECTIBLES && tries < 240) {
    tries++;
    const cx = lerp(b.minX + 0.012, b.maxX - 0.012, Math.random());
    const cz = lerp(b.minZ + 0.012, b.maxZ - 0.012, Math.random());
    const spacing = tries < 140 ? 0.042 : 0.028;
    if (isSafeCollectibleSpot(loc, cx, cz, chosen, spacing)) {
      chosen.push({ x: cx, z: cz });
    }
  }

  // 3. 最終フォールバック（理論上到達しないがゼロクラッシュ保証）
  while (chosen.length < TOTAL_COLLECTIBLES) {
    const idx = chosen.length;
    const angle = (idx / TOTAL_COLLECTIBLES) * Math.PI * 2;
    const fallback = resolvePositionConstraints(loc, Math.cos(angle) * 0.082, Math.sin(angle) * 0.072);
    chosen.push(fallback);
  }

  return chosen;
}

// ============================================================================
// 7. メインファクトリ: createExploreMode
// ============================================================================

export function createExploreMode({
  scene,
  floorY = FLOOR_Y_DEFAULT,
  playTone,
  playChime,
  say,
  spawnFX,
  spawnBurstFX,
  onCollect,    // ({ kind, ingredientId, coins }) => void
  onComplete,   // ({ totalCollected, coins, gainedMap, diaryMsg }) => void
  onModeChange, // (active: boolean) => void
  camera = null,
} = {}) {
  // --------------------------------------------------------------------------
  // 状態変数
  // --------------------------------------------------------------------------
  let active = false;
  let currentLocation = 'room';
  let currentFloorY = safeNum(floorY, FLOOR_Y_DEFAULT);
  let activeCamera = camera && (camera.isCamera || typeof camera.getWorldDirection === 'function') ? camera : null;
  let elapsedT = 0;

  // ハムスターの探索座標・速度・向き・ジャンプ物理
  let hamX = 0;
  let hamY = 0;           // floorY からの相対浮上高さ（m）
  let hamZ = 0;
  let hamVx = 0;
  let hamVz = 0;
  let hamVy = 0;
  let hamRotY = 0;
  let walkPhase = 0;
  let moveRatio = 0;      // 現在の移動速度割合 0..1
  let jumpCount = 0;      // 0:接地, 1:1段目空中, 2:2段目空中
  let jumpBufferTimer = 0;
  let doubleJumpSpin = 0; // 二段ジャンプ時のくるっと1回転演出用 (0..1)
  let landSquash = 0;     // 着地ぷにゅっ弾性タイマー
  let stepSoundCooldown = 0;

  // 回収・コンプリート管理
  let collectedCount = 0;
  let completed = false;
  let celebrateTimer = 0;
  let happyGrabTimer = 0; // おたからゲット直後のニコニコ演出タイマー
  let gainedMap = {};     // バスケットで手に入れた食材マップ { [ingredientId]: count }
  let gainedIngredientList = [];

  // 入力状態（バーチャルスティック + キーボード）
  let stickX = 0;         // -1..+1（右が正）
  let stickY = 0;         // -1..+1（下が正、上が負）
  let stickPointerId = null;
  let stickCenterX = 0;
  let stickCenterY = 0;
  const pressedKeys = new Set();

  // ゼロアロケーション用の再利用ベクトル
  const _camForward = new THREE.Vector3(0, 0, -1);
  const _camRight = new THREE.Vector3(1, 0, 0);
  const _projVec = new THREE.Vector3();

  // 3Dプール構築＆シーンへ登録
  const pool = buildExplore3DPool();
  if (scene && typeof scene.add === 'function') {
    scene.add(pool.root);
  }

  // --------------------------------------------------------------------------
  // 8. 3Dキラキラ粒子スポーン＆画面投影FXヘルパー
  // --------------------------------------------------------------------------

  function spawn3DSparkles(wx, wy, wz, count = 8, spreadSpeed = 0.14) {
    let spawned = 0;
    for (let i = 0; i < pool.sparkles.length && spawned < count; i++) {
      const p = pool.sparkles[i];
      if (p.active) continue;
      const angle = (spawned / Math.max(1, count)) * Math.PI * 2 + Math.random() * 0.45;
      const spd = spreadSpeed * (0.55 + Math.random() * 0.65);
      p.active = true;
      p.x = wx;
      p.y = wy;
      p.z = wz;
      p.vx = Math.cos(angle) * spd;
      p.vy = 0.16 + Math.random() * 0.18;
      p.vz = Math.sin(angle) * spd;
      p.maxLife = 0.42 + Math.random() * 0.24;
      p.life = p.maxLife;
      p.spin = (Math.random() < 0.5 ? -1 : 1) * (8 + Math.random() * 8);
      p.mesh.position.set(wx, wy, wz);
      p.mesh.scale.setScalar(1.0);
      p.mesh.visible = true;
      spawned++;
    }
  }

  function worldToScreenPct(wx, wy, wz) {
    if (activeCamera && typeof _projVec.project === 'function') {
      try {
        _projVec.set(wx, wy, wz).project(activeCamera);
        if (Number.isFinite(_projVec.x) && Number.isFinite(_projVec.y)) {
          const xPct = clamp((_projVec.x * 0.5 + 0.5) * 100, 14, 86);
          const yPct = clamp((-_projVec.y * 0.5 + 0.5) * 100, 20, 74);
          return { xPct, yPct };
        }
      } catch (_) {
        // 投影失敗時は下の簡易フォールバックを使用
      }
    }
    return {
      xPct: clamp(50 + (wx / 0.15) * 26, 18, 82),
      yPct: clamp(46 + (wz / 0.12) * 14 - wy * 160, 22, 70),
    };
  }

  // --------------------------------------------------------------------------
  // 9. ジャンプ実行ロジック（1段目・二段ジャンプ・空中バウンス対応）
  // --------------------------------------------------------------------------

  function performJump(isDouble = false) {
    if (isDouble) {
      hamVy = DOUBLE_JUMP_VELOCITY;
      jumpCount = 2;
      doubleJumpSpin = 0.001; // くるっと1回転スタート
      safeCall(playTone, 660, 0.075, 'triangle', 0.065, 0);
      safeCall(playTone, 987.77, 0.095, 'sine', 0.055, 0.045);
      spawn3DSparkles(hamX, currentFloorY + hamY + 0.014, hamZ, 6, 0.13);
      const pt = worldToScreenPct(hamX, currentFloorY + hamY + 0.04, hamZ);
      safeCall(spawnFX, '✨', pt.xPct, pt.yPct);
    } else {
      hamVy = JUMP_VELOCITY;
      jumpCount = 1;
      landSquash = 0;
      safeCall(playTone, 420, 0.065, 'sine', 0.06, 0);
      safeCall(playTone, 620, 0.085, 'triangle', 0.055, 0.035);
      spawn3DSparkles(hamX, currentFloorY + 0.010, hamZ, 4, 0.10);
    }
  }

  function requestJump() {
    if (!active) return;
    if (hamY <= 0.0025 && jumpCount === 0) {
      performJump(false);
    } else if (jumpCount < 2) {
      performJump(true);
    } else {
      // 着地直前に押しても気持ちよく反応する先行入力バッファ
      jumpBufferTimer = JUMP_BUFFER_SEC;
    }
  }

  // --------------------------------------------------------------------------
  // 10. おたから配置＆回収・コンプリート処理
  // --------------------------------------------------------------------------

  function resetRoundCollectibles() {
    collectedCount = 0;
    completed = false;
    celebrateTimer = 0;
    gainedMap = {};
    gainedIngredientList = [];

    const spots = generateSafeCollectibleSpots(currentLocation);
    // バスケット2個にはなるべく別々の食材を割り当ててワクワク感アップ！
    const shuffledIngredients = shuffleCopy(BASKET_INGREDIENTS);
    let basketPickIdx = 0;

    for (let i = 0; i < pool.items.length; i++) {
      const item = pool.items[i];
      const spot = spots[i];
      item.x = spot.x;
      item.z = spot.z;
      item.originX = spot.x;
      item.originZ = spot.z;
      item.collected = false;
      item.popTimer = 0;
      item.magnetAmount = 0;
      item.ingredient = item.kind === 'basket'
        ? shuffledIngredients[basketPickIdx++ % shuffledIngredients.length]
        : null;

      item.holder.visible = true;
      item.holder.position.set(item.x, currentFloorY, item.z);
      item.visual.position.set(0, item.baseHeight, 0);
      item.visual.scale.setScalar(1);
      item.beacon.visible = true;
      item.beacon.scale.setScalar(1);
      item.beaconMat.opacity = 0.78;
    }

    updateProgressUI(false);
    hideCompleteBanner();
  }

  function handleCollectItem(item) {
    if (item.collected) return;
    item.collected = true;
    item.popTimer = 0.24; // ぽんっ！と弾けて消える短いアニメ
    item.beacon.visible = false;

    collectedCount = Math.min(TOTAL_COLLECTIBLES, collectedCount + 1);
    happyGrabTimer = 0.42;

    // 空中（ジャンプ中）にゲットしたらぽよんと楽しいバウンス＆空中ジャンプ復活！
    if (hamY > 0.008) {
      hamVy = Math.max(hamVy, BOUNCE_VELOCITY);
      jumpCount = 1;
    }

    // 獲得報酬＆食材の決定
    let coins = COIN_REWARD;
    let ingredientId = null;
    let fxEmoji = item.emoji;

    if (item.kind === 'star') {
      coins = STAR_REWARD;
      fxEmoji = '⭐';
    } else if (item.kind === 'basket') {
      coins = BASKET_COIN_REWARD;
      const ing = item.ingredient || BASKET_INGREDIENTS[0];
      ingredientId = ing.id;
      fxEmoji = ing.emoji;
      gainedMap[ingredientId] = (gainedMap[ingredientId] || 0) + 1;
      gainedIngredientList.push(ing);
    }

    // 3Dキラキラ粒子＋画面エフェクト＋上昇メロディ音
    spawn3DSparkles(item.x, currentFloorY + item.baseHeight, item.z, 9, 0.16);
    const pt = worldToScreenPct(item.x, currentFloorY + item.baseHeight + 0.02, item.z);
    safeCall(spawnFX, fxEmoji, pt.xPct, pt.yPct);
    safeCall(spawnFX, '✨', clamp(pt.xPct + (Math.random() * 10 - 5), 14, 86), clamp(pt.yPct - 5, 16, 72));

    const noteHz = PICKUP_SCALE_HZ[Math.min(PICKUP_SCALE_HZ.length - 1, collectedCount - 1)];
    safeCall(playTone, noteHz, 0.095, 'triangle', 0.075, 0);
    if (item.kind === 'star' || item.kind === 'basket') {
      safeCall(playTone, noteHz * 1.25, 0.11, 'sine', 0.06, 0.055);
    }

    // コールバック通知
    safeCall(onCollect, {
      kind: item.kind,
      ingredientId,
      coins,
    });

    // 進捗UI更新
    updateProgressUI(true);

    // ひとことリアクション（最後の1個はコンプリート祝福に譲る）
    if (collectedCount < TOTAL_COLLECTIBLES) {
      if (item.kind === 'basket' && item.ingredient) {
        safeCall(say, `🧺 ${item.ingredient.emoji}${item.ingredient.name} みーつけたっ！料理につかえるよ♪`, 2200);
      } else if (collectedCount === 4) {
        safeCall(say, '✨ はんぶん見つけたよ〜！たのしいね♪', 2000);
      } else if (collectedCount === TOTAL_COLLECTIBLES - 1) {
        safeCall(say, '🌟 あと1個だよ〜！どこかな？', 2000);
      }
    } else {
      triggerAllCollectedCelebration();
    }
  }

  function triggerAllCollectedCelebration() {
    if (completed) return;
    completed = true;
    celebrateTimer = 2.6;

    // にぎやかなファンファーレ＆3D/2Dお祝いエフェクト
    safeCall(playChime, [523.25, 659.25, 783.99, 1046.5, 1318.51], 0.068);
    safeCall(spawnBurstFX, '🎉', 6);
    safeCall(spawnBurstFX, '✨', 6);
    spawn3DSparkles(hamX, currentFloorY + hamY + 0.036, hamZ, 16, 0.22);

    const locLabel = getLocationConfig(currentLocation).label;
    const ingSummary = gainedIngredientList.length > 0
      ? gainedIngredientList.map((g) => `${g.emoji}${g.name}`).join('・')
      : '';
    const diaryMsg = ingSummary
      ? `🎮 ${locLabel}の3Dおさんぽ探索でおたから全8個コンプリート！（${ingSummary}＆🪙+${COMPLETE_BONUS_COINS}ゲット！）`
      : `🎮 ${locLabel}の3Dおさんぽ探索でおたから全8個コンプリート！（🪙+${COMPLETE_BONUS_COINS}ゲット！）`;

    safeCall(say, `🎉 ぜんぶ見つけたよ〜！やったぁ！🪙+${COMPLETE_BONUS_COINS}`, 3400);

    safeCall(onComplete, {
      totalCollected: TOTAL_COLLECTIBLES,
      coins: COMPLETE_BONUS_COINS,
      gainedMap: { ...gainedMap },
      diaryMsg,
    });

    showCompleteBanner(ingSummary);
  }

  // --------------------------------------------------------------------------
  // 11. 画面上UI（上部ステータスバー・左下スティック・右下ジャンプ・祝福バナー）
  // --------------------------------------------------------------------------

  let uiRoot = null;
  let progressEl = null;
  let stickZoneEl = null;
  let stickKnobEl = null;
  let jumpBtnEl = null;
  let bannerEl = null;
  let bannerSubEl = null;
  let uiBound = false;

  function updateStickKnobVisual(nx, ny) {
    if (!stickKnobEl) return;
    const px = clamp(nx, -1, 1) * STICK_MAX_TRAVEL_PX;
    const py = clamp(ny, -1, 1) * STICK_MAX_TRAVEL_PX;
    stickKnobEl.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0)`;
  }

  function updateProgressUI(withPop = false) {
    if (!progressEl) return;
    progressEl.textContent = `✨ ${collectedCount}/${TOTAL_COLLECTIBLES}`;
    if (withPop) {
      progressEl.classList.remove('pop');
      // リフローを軽く促して連続ゲット時もぷるんと弾ませる
      void progressEl.offsetWidth;
      progressEl.classList.add('pop');
      setTimeout(() => {
        if (progressEl) progressEl.classList.remove('pop');
      }, 170);
    }
  }

  function showCompleteBanner(ingSummary) {
    if (!bannerEl) return;
    if (bannerSubEl) {
      bannerSubEl.textContent = ingSummary
        ? `🪙 ボーナス +${COMPLETE_BONUS_COINS}コイン＆${ingSummary}をゲット♪`
        : `🪙 ボーナス +${COMPLETE_BONUS_COINS}コインをゲットしたよ♪`;
    }
    bannerEl.classList.add('show');
  }

  function hideCompleteBanner() {
    if (bannerEl) bannerEl.classList.remove('show');
  }

  function updateStickFromPointer(clientX, clientY) {
    const dx = clientX - stickCenterX;
    const dy = clientY - stickCenterY;
    const dist = Math.hypot(dx, dy);
    if (dist <= 1e-4) {
      stickX = 0;
      stickY = 0;
    } else {
      const clamped = Math.min(dist, STICK_MAX_TRAVEL_PX);
      const ratio = clamped / STICK_MAX_TRAVEL_PX;
      stickX = (dx / dist) * ratio;
      stickY = (dy / dist) * ratio;
    }
    updateStickKnobVisual(stickX, stickY);
  }

  function releaseStick() {
    stickPointerId = null;
    stickX = 0;
    stickY = 0;
    if (stickZoneEl) stickZoneEl.classList.remove('dragging');
    updateStickKnobVisual(0, 0);
  }

  // キーボード入力ハンドラ（WASD / 矢印キー + Space）
  function isTypingInFormField(target) {
    if (!target || !target.tagName) return false;
    const tag = String(target.tagName).toUpperCase();
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || Boolean(target.isContentEditable);
  }

  function onKeyDown(e) {
    if (!active) return;
    if (isTypingInFormField(e.target)) return;
    const code = e.code;
    if (
      code === 'KeyW' || code === 'KeyA' || code === 'KeyS' || code === 'KeyD' ||
      code === 'ArrowUp' || code === 'ArrowDown' || code === 'ArrowLeft' || code === 'ArrowRight'
    ) {
      e.preventDefault();
      pressedKeys.add(code);
    } else if (code === 'Space') {
      if (e.target && String(e.target.tagName || '').toUpperCase() === 'BUTTON' && e.target !== jumpBtnEl) {
        return;
      }
      e.preventDefault();
      if (!e.repeat) {
        if (jumpBtnEl) jumpBtnEl.classList.add('pressed');
        requestJump();
      }
    }
  }

  function onKeyUp(e) {
    const code = e.code;
    pressedKeys.delete(code);
    if (code === 'Space' && jumpBtnEl) {
      jumpBtnEl.classList.remove('pressed');
    }
  }

  function onWindowBlur() {
    pressedKeys.clear();
    releaseStick();
    if (jumpBtnEl) jumpBtnEl.classList.remove('pressed');
  }

  function ensureOverlayDOM() {
    if (typeof document === 'undefined' || !document.body) return;
    ensureExploreStyles();

    if (uiRoot && document.body.contains(uiRoot)) return;

    uiRoot = document.createElement('div');
    uiRoot.id = 'explore-mode-root';
    uiRoot.setAttribute('aria-label', '3Dおさんぽ探索コントロール');

    // 1. 上部コンパクトステータスバー
    const topbar = document.createElement('div');
    topbar.className = 'exp-topbar';

    const titleEl = document.createElement('span');
    titleEl.className = 'exp-title';
    titleEl.textContent = '🎮 3Dおさんぽ探索';

    progressEl = document.createElement('span');
    progressEl.className = 'exp-progress-pill';
    progressEl.setAttribute('aria-live', 'polite');
    progressEl.textContent = `✨ 0/${TOTAL_COLLECTIBLES}`;

    const stopBtn = document.createElement('button');
    stopBtn.type = 'button';
    stopBtn.className = 'exp-stop-btn';
    stopBtn.textContent = 'おわり';
    stopBtn.setAttribute('aria-label', '3Dおさんぽ探索をおわる');
    stopBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
    stopBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      safeCall(playTone, 440, 0.06, 'sine', 0.05, 0);
      stop();
    });

    topbar.append(titleEl, progressEl, stopBtn);

    // 2. 左下バーチャルスティック（112px外輪＋48px発光パステルノブ）
    stickZoneEl = document.createElement('div');
    stickZoneEl.className = 'exp-stick-zone';
    stickZoneEl.setAttribute('role', 'application');
    stickZoneEl.setAttribute('aria-label', '移動スティック（ドラッグしてハムスターを動かす）');

    for (const dir of ['up', 'down', 'left', 'right']) {
      const dot = document.createElement('span');
      dot.className = `exp-stick-dot ${dir}`;
      dot.setAttribute('aria-hidden', 'true');
      stickZoneEl.appendChild(dot);
    }

    stickKnobEl = document.createElement('div');
    stickKnobEl.className = 'exp-stick-knob';
    stickKnobEl.setAttribute('aria-hidden', 'true');
    stickKnobEl.textContent = '🐾';
    stickZoneEl.appendChild(stickKnobEl);

    stickZoneEl.addEventListener('pointerdown', (e) => {
      if (!active) return;
      if (stickPointerId !== null) return;
      e.preventDefault();
      e.stopPropagation();
      stickPointerId = e.pointerId;
      const rect = stickZoneEl.getBoundingClientRect();
      stickCenterX = rect.left + rect.width * 0.5;
      stickCenterY = rect.top + rect.height * 0.5;
      stickZoneEl.classList.add('dragging');
      try {
        stickZoneEl.setPointerCapture(e.pointerId);
      } catch (_) {
        // 合成イベント時は無視
      }
      updateStickFromPointer(e.clientX, e.clientY);
    });

    stickZoneEl.addEventListener('pointermove', (e) => {
      if (stickPointerId === null || e.pointerId !== stickPointerId) return;
      e.preventDefault();
      e.stopPropagation();
      updateStickFromPointer(e.clientX, e.clientY);
    });

    const onStickEnd = (e) => {
      if (stickPointerId === null || e.pointerId !== stickPointerId) return;
      e.stopPropagation();
      try {
        if (stickZoneEl.hasPointerCapture && stickZoneEl.hasPointerCapture(e.pointerId)) {
          stickZoneEl.releasePointerCapture(e.pointerId);
        }
      } catch (_) {
        // 無視
      }
      releaseStick();
    };
    stickZoneEl.addEventListener('pointerup', onStickEnd);
    stickZoneEl.addEventListener('pointercancel', onStickEnd);
    stickZoneEl.addEventListener('lostpointercapture', () => {
      if (stickPointerId !== null) releaseStick();
    });

    // 3. 右下の大きなジャンプボタン（74px「ぴょん! 🐾」）
    jumpBtnEl = document.createElement('button');
    jumpBtnEl.type = 'button';
    jumpBtnEl.className = 'exp-jump-btn';
    jumpBtnEl.setAttribute('aria-label', 'ぴょんとジャンプ');
    jumpBtnEl.innerHTML = '<span class="exp-jump-label">ぴょん!</span><span class="exp-jump-paw" aria-hidden="true">🐾</span>';

    jumpBtnEl.addEventListener('pointerdown', (e) => {
      if (!active) return;
      e.preventDefault();
      e.stopPropagation();
      jumpBtnEl.classList.add('pressed');
      requestJump();
    });
    const clearJumpPressed = () => {
      if (jumpBtnEl) jumpBtnEl.classList.remove('pressed');
    };
    jumpBtnEl.addEventListener('pointerup', clearJumpPressed);
    jumpBtnEl.addEventListener('pointercancel', clearJumpPressed);
    jumpBtnEl.addEventListener('pointerleave', clearJumpPressed);
    // キーボードフォーカス後のEnter/Space押下にも対応
    jumpBtnEl.addEventListener('click', (e) => {
      if (e.detail === 0 && active) {
        e.stopPropagation();
        requestJump();
      }
    });

    // 4. 8個コンプリート祝福インラインバナー
    bannerEl = document.createElement('div');
    bannerEl.className = 'exp-complete-banner';
    bannerEl.setAttribute('role', 'status');
    bannerEl.setAttribute('aria-live', 'polite');

    const bannerTitle = document.createElement('div');
    bannerTitle.className = 'exp-complete-title';
    bannerTitle.textContent = '🎉 ぜんぶ見つけたよ！もう1回あそぶ？';

    bannerSubEl = document.createElement('div');
    bannerSubEl.className = 'exp-complete-sub';
    bannerSubEl.textContent = `🪙 ボーナス +${COMPLETE_BONUS_COINS}コインをゲットしたよ♪`;

    const actions = document.createElement('div');
    actions.className = 'exp-complete-actions';

    const replayBtn = document.createElement('button');
    replayBtn.type = 'button';
    replayBtn.className = 'exp-banner-btn primary';
    replayBtn.textContent = '🔄 もう1回';
    replayBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
    replayBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      resetRoundCollectibles();
      safeCall(playChime, [523.25, 659.25, 783.99], 0.055);
      safeCall(say, '✨ 新しいおたからが出たよ！もう1回さがそう〜♪', 2400);
    });

    const backBtn = document.createElement('button');
    backBtn.type = 'button';
    backBtn.className = 'exp-banner-btn secondary';
    backBtn.textContent = '🏠 もどる';
    backBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
    backBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      safeCall(playTone, 493.88, 0.06, 'sine', 0.05, 0);
      stop();
    });

    actions.append(replayBtn, backBtn);
    bannerEl.append(bannerTitle, bannerSubEl, actions);

    uiRoot.append(topbar, stickZoneEl, jumpBtnEl, bannerEl);
    document.body.appendChild(uiRoot);

    if (!uiBound && typeof window !== 'undefined') {
      uiBound = true;
      window.addEventListener('keydown', onKeyDown);
      window.addEventListener('keyup', onKeyUp);
      window.addEventListener('blur', onWindowBlur);
    }
  }

  // --------------------------------------------------------------------------
  // 12. 入力合成（スティック＋キーボード）＆カメラ基準XZベクトル変換
  // --------------------------------------------------------------------------

  function getCombinedInput() {
    let kx = 0;
    let ky = 0;
    if (pressedKeys.has('KeyA') || pressedKeys.has('ArrowLeft'))  kx -= 1;
    if (pressedKeys.has('KeyD') || pressedKeys.has('ArrowRight')) kx += 1;
    if (pressedKeys.has('KeyW') || pressedKeys.has('ArrowUp'))    ky -= 1;
    if (pressedKeys.has('KeyS') || pressedKeys.has('ArrowDown'))  ky += 1;

    if (kx !== 0 || ky !== 0) {
      const kLen = Math.hypot(kx, ky);
      kx /= kLen;
      ky /= kLen;
    }

    // タッチ操作中ならスティックを優先、キーボード入力中はノブ表示も連動させる！
    let rawX = stickPointerId !== null ? stickX : kx;
    let rawY = stickPointerId !== null ? stickY : ky;

    if (stickPointerId === null) {
      updateStickKnobVisual(rawX, rawY);
    }

    const mag = Math.hypot(rawX, rawY);
    if (mag < STICK_DEADZONE) {
      return { ix: 0, iy: 0, mag: 0 };
    }

    // デッドゾーン外を 0..1 になめらか再マッピング（少し傾けるとちょこちょこ歩き！）
    const remapped = clamp((mag - STICK_DEADZONE) / (1 - STICK_DEADZONE), 0, 1);
    const easedMag = Math.pow(remapped, 1.15);
    return {
      ix: (rawX / mag) * easedMag,
      iy: (rawY / mag) * easedMag,
      mag: easedMag,
    };
  }

  /**
   * カメラの向きに合わせた XZ 平面の前方向・右方向をゼロアロケーションで算出
   */
  function updateCameraBasisXZ() {
    if (activeCamera && typeof activeCamera.getWorldDirection === 'function') {
      activeCamera.getWorldDirection(_camForward);
      _camForward.y = 0;
      if (_camForward.lengthSq() > 1e-6) {
        _camForward.normalize();
      } else {
        _camForward.set(0, 0, -1);
      }
    } else {
      // カメラ未指定時は game.html の標準正面ビュー（+Z側から-Z方向を見る）を基準にする
      _camForward.set(0, 0, -1);
    }
    // 画面右方向 = forward × up(0,1,0) = (-forward.z, 0, forward.x)
    _camRight.set(-_camForward.z, 0, _camForward.x);
  }

  // --------------------------------------------------------------------------
  // 13. 開始 / 終了 / フレーム更新
  // --------------------------------------------------------------------------

  function start(location = 'room') {
    currentLocation = LOCATION_CONFIG[location] ? location : 'room';
    active = true;

    // ハムスターを安全な中央からスタート
    const startPos = resolvePositionConstraints(currentLocation, START_X, START_Z);
    hamX = startPos.x;
    hamZ = startPos.z;
    hamY = 0;
    hamVx = 0;
    hamVz = 0;
    hamVy = 0;
    hamRotY = 0;
    walkPhase = 0;
    moveRatio = 0;
    jumpCount = 0;
    jumpBufferTimer = 0;
    doubleJumpSpin = 0;
    landSquash = 0;
    happyGrabTimer = 0;

    pressedKeys.clear();
    releaseStick();

    ensureOverlayDOM();
    if (uiRoot) uiRoot.classList.add('active');
    if (typeof document !== 'undefined' && document.body) {
      document.body.classList.add('explore-mode-active');
    }

    pool.root.visible = true;
    pool.hamsterShadow.position.set(hamX, currentFloorY + 0.0022, hamZ);
    resetRoundCollectibles();

    safeCall(onModeChange, true);
    safeCall(playChime, [440, 554.37, 659.25, 880], 0.055);
    safeCall(say, '🎮 スティックで自由にうごかせるよ！キラキラ8個あつめよう〜♪', 3200);
  }

  function stop() {
    if (!active) return;
    active = false;

    pressedKeys.clear();
    releaseStick();
    hideCompleteBanner();

    if (uiRoot) uiRoot.classList.remove('active');
    if (jumpBtnEl) jumpBtnEl.classList.remove('pressed');
    if (typeof document !== 'undefined' && document.body) {
      document.body.classList.remove('explore-mode-active');
    }

    pool.root.visible = false;
    for (let i = 0; i < pool.sparkles.length; i++) {
      pool.sparkles[i].active = false;
      pool.sparkles[i].mesh.visible = false;
    }

    safeCall(onModeChange, false);
  }

  /**
   * 呼び出し元（game.html）のどんな引数順にも柔軟に対応するフレーム更新:
   *  - update(dt, t, camera, floorY)
   *  - update(t, dt, camera)
   *  - update(nowMs, dt, t, camera, floorY)
   */
  function update(a, b, c, d, e) {
    // 任意の位置に渡されたカメラやオプションオブジェクトを自動検出
    const args = [a, b, c, d, e];
    for (let i = 0; i < args.length; i++) {
      const arg = args[i];
      if (!arg) continue;
      if (typeof arg === 'object') {
        if (arg.isCamera || typeof arg.getWorldDirection === 'function') {
          activeCamera = arg;
        } else if (arg.camera && (arg.camera.isCamera || typeof arg.camera.getWorldDirection === 'function')) {
          activeCamera = arg.camera;
        }
        if (typeof arg.floorY === 'number' && Number.isFinite(arg.floorY)) {
          currentFloorY = arg.floorY;
        }
        if (typeof arg.location === 'string' && LOCATION_CONFIG[arg.location]) {
          currentLocation = arg.location;
        }
      } else if (typeof arg === 'string' && LOCATION_CONFIG[arg]) {
        currentLocation = arg;
      }
    }

    // dt と経過時間 t を安全に抽出
    let dt = 0.016;
    if (typeof a === 'number' && typeof b === 'number' && typeof c === 'number') {
      // (nowMs, dt, t, ...) 形式か (dt, t, floorY) 形式かを判定
      if (a > 2.0 && b >= 0 && b <= 0.25 && Math.abs(a * 0.001 - c) < 2.0) {
        dt = b;
        elapsedT = c;
        if (typeof e === 'number' && Number.isFinite(e) && Math.abs(e) < 1.0) {
          currentFloorY = e;
        }
      } else {
        dt = a;
        elapsedT = b;
        if (Number.isFinite(c) && Math.abs(c) < 1.0) {
          currentFloorY = c;
        }
      }
    } else if (typeof a === 'number' && typeof b === 'number') {
      if (a >= 0 && a <= 0.25 && (b > 0.25 || b >= a)) {
        dt = a;
        elapsedT = b;
      } else if (b >= 0 && b <= 0.25 && a > 0.25) {
        elapsedT = a;
        dt = b;
      } else {
        dt = a;
        elapsedT = b;
      }
    } else if (typeof a === 'number') {
      dt = a;
      elapsedT += clamp(safeNum(dt, 0.016), 0, 0.08);
    } else {
      elapsedT += dt;
    }

    const safeDt = clamp(safeNum(dt, 0.016), 0, 0.06);
    if (!active) return;

    // 1. 入力 → カメラ基準XZ移動速度の更新
    updateCameraBasisXZ();
    const input = getCombinedInput();
    // 画面上（iy < 0）がカメラ前方（_camForward）、画面右（ix > 0）がカメラ右方（_camRight）
    const wishWorldX = _camRight.x * input.ix + _camForward.x * (-input.iy);
    const wishWorldZ = _camRight.z * input.ix + _camForward.z * (-input.iy);
    const targetVx = wishWorldX * MOVE_MAX_SPEED;
    const targetVz = wishWorldZ * MOVE_MAX_SPEED;

    const accelAlpha = 1 - Math.exp(-(input.mag > 0 ? MOVE_ACCEL_RATE : MOVE_DECEL_RATE) * safeDt);
    hamVx += (targetVx - hamVx) * accelAlpha;
    hamVz += (targetVz - hamVz) * accelAlpha;

    if (Math.hypot(hamVx, hamVz) < 0.0012 && input.mag === 0) {
      hamVx = 0;
      hamVz = 0;
    }

    // 2. 位置更新＋ソフト障害物押し出し＆境界クランプ
    const nextPos = resolvePositionConstraints(
      currentLocation,
      hamX + hamVx * safeDt,
      hamZ + hamVz * safeDt
    );
    hamX = nextPos.x;
    hamZ = nextPos.z;

    const speed = Math.hypot(hamVx, hamVz);
    moveRatio = clamp(speed / MOVE_MAX_SPEED, 0, 1);

    // 進行方向へくるりとスムーズ旋回
    if (input.mag > 0.02) {
      const targetYaw = Math.atan2(wishWorldX, wishWorldZ);
      const turnAlpha = 1 - Math.exp(-TURN_RATE * safeDt);
      hamRotY += angleDiff(hamRotY, targetYaw) * turnAlpha;
    } else if (speed > 0.01) {
      const targetYaw = Math.atan2(hamVx, hamVz);
      const turnAlpha = 1 - Math.exp(-TURN_RATE * 0.7 * safeDt);
      hamRotY += angleDiff(hamRotY, targetYaw) * turnAlpha;
    }

    // 歩行サイクル＆かわいいトコトコ足音
    if (moveRatio > 0.06 && hamY <= 0.004) {
      walkPhase += safeDt * (10.5 + 11.5 * moveRatio);
      stepSoundCooldown -= safeDt;
      if (stepSoundCooldown <= 0) {
        stepSoundCooldown = 0.24 - 0.06 * moveRatio;
        safeCall(playTone, 250 + Math.random() * 75, 0.024, 'triangle', 0.016, 0);
      }
    } else {
      stepSoundCooldown = Math.min(stepSoundCooldown, 0.06);
    }

    // 3. ジャンプ＆重力＆先行入力バッファ物理
    if (jumpBufferTimer > 0) {
      jumpBufferTimer = Math.max(0, jumpBufferTimer - safeDt);
    }
    if (hamY > 0 || hamVy > 0) {
      hamVy -= GRAVITY * safeDt;
      hamY += hamVy * safeDt;
      if (hamY <= 0) {
        hamY = 0;
        hamVy = 0;
        jumpCount = 0;
        doubleJumpSpin = 0;
        landSquash = 1.0;
        safeCall(playTone, 220, 0.04, 'sine', 0.03, 0);
        // 先行入力があれば即座にぴょん！
        if (jumpBufferTimer > 0) {
          jumpBufferTimer = 0;
          performJump(false);
        }
      }
    }
    if (doubleJumpSpin > 0) {
      doubleJumpSpin = Math.min(1, doubleJumpSpin + safeDt * 3.1);
      if (doubleJumpSpin >= 1) doubleJumpSpin = 0;
    }
    if (landSquash > 0) {
      landSquash = Math.max(0, landSquash - safeDt * 5.2);
    }
    if (happyGrabTimer > 0) {
      happyGrabTimer = Math.max(0, happyGrabTimer - safeDt);
    }
    if (celebrateTimer > 0) {
      celebrateTimer = Math.max(0, celebrateTimer - safeDt);
    }

    // 足元のやわらか影リングを更新（高く跳ぶほど少し小さく淡くなる）
    pool.hamsterShadow.position.set(hamX, currentFloorY + 0.0022, hamZ);
    const heightNorm = clamp(hamY / 0.085, 0, 1);
    pool.hamsterShadow.scale.setScalar(1.0 - 0.34 * heightNorm);
    pool.shadowMat.opacity = 0.45 * (1.0 - 0.55 * heightNorm);

    // 4. 8個の3Dおたから更新（ふわふわ浮遊・回転・マグネット吸引・広め回収判定）
    for (let i = 0; i < pool.items.length; i++) {
      const item = pool.items[i];

      if (item.collected) {
        // 回収直後の「ぽんっ！」と膨らんで消える気持ちいいアニメ
        if (item.popTimer > 0) {
          item.popTimer = Math.max(0, item.popTimer - safeDt);
          const u = 1 - item.popTimer / 0.24;
          const popScale = u < 0.35 ? lerp(1.0, 1.42, u / 0.35) : lerp(1.42, 0.01, (u - 0.35) / 0.65);
          item.visual.scale.setScalar(Math.max(0.001, popScale));
          item.visual.position.y = item.baseHeight + u * 0.036;
          item.visual.rotation.y += safeDt * 12.0;
          if (item.popTimer <= 0) {
            item.holder.visible = false;
          }
        }
        continue;
      }

      const dx = hamX - item.x;
      const dz = hamZ - item.z;
      const distXZ = Math.hypot(dx, dz);

      // やさしいマグネット吸引（0.052m以内でスッと吸い寄る！）
      if (distXZ < MAGNET_RADIUS && distXZ > 1e-5) {
        const pullFactor = clamp(1 - distXZ / MAGNET_RADIUS, 0, 1);
        item.magnetAmount = lerp(item.magnetAmount, 0.45 + 0.55 * pullFactor, 1 - Math.exp(-14 * safeDt));
        const pullStep = Math.min(distXZ, MAGNET_PULL_SPEED * (0.35 + 0.85 * pullFactor) * safeDt);
        item.x += (dx / distXZ) * pullStep;
        item.z += (dz / distXZ) * pullStep;
      } else {
        item.magnetAmount *= Math.exp(-8 * safeDt);
      }

      // 広々回収判定（0.036m以内で即ゲット！）
      const newDistXZ = Math.hypot(hamX - item.x, hamZ - item.z);
      if (newDistXZ <= PICKUP_RADIUS) {
        handleCollectItem(item);
        continue;
      }

      // ふわふわ浮遊＆くるくる回転演出
      const bob = Math.sin(elapsedT * 3.2 + item.phase) * 0.0046;
      item.holder.position.set(item.x, currentFloorY, item.z);
      item.visual.position.y = item.baseHeight + bob + item.magnetAmount * 0.006;

      if (item.kind === 'coin') {
        item.visual.rotation.y = elapsedT * 2.7 + item.phase;
        item.visual.rotation.z = Math.sin(elapsedT * 2.2 + item.phase) * 0.10;
      } else if (item.kind === 'star') {
        item.visual.rotation.y = elapsedT * 1.9 + item.phase;
        item.visual.rotation.x = Math.sin(elapsedT * 2.1 + item.phase) * 0.24;
        if (item.orbiters) {
          const oa = elapsedT * 3.6 + item.phase;
          item.orbiters[0].position.set(Math.cos(oa) * 0.017, Math.sin(oa * 1.4) * 0.006, Math.sin(oa) * 0.017);
          item.orbiters[1].position.set(-Math.cos(oa) * 0.017, -Math.sin(oa * 1.4) * 0.006, -Math.sin(oa) * 0.017);
        }
      } else {
        // ミニバスケットはゆらゆら可愛く揺れながらゆっくり回転
        item.visual.rotation.y = elapsedT * 1.35 + item.phase;
        item.visual.rotation.z = Math.sin(elapsedT * 2.6 + item.phase) * 0.12;
      }

      // マグネット圏内に入るとキラッと少し膨らんで「あとちょっと！」を視覚フィードバック
      const pulse = 1.0 + 0.05 * Math.sin(elapsedT * 4.5 + item.phase) + item.magnetAmount * 0.18;
      item.visual.scale.setScalar(pulse);
      item.beacon.scale.setScalar(0.92 + 0.12 * Math.sin(elapsedT * 3.0 + item.phase) + item.magnetAmount * 0.24);
      item.beaconMat.opacity = clamp(0.68 + 0.18 * Math.sin(elapsedT * 3.0 + item.phase) + item.magnetAmount * 0.2, 0.35, 1.0);
    }

    // 5. 3Dキラキラ粒子プール更新
    for (let i = 0; i < pool.sparkles.length; i++) {
      const p = pool.sparkles[i];
      if (!p.active) continue;
      p.life -= safeDt;
      if (p.life <= 0) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      p.vy -= 0.58 * safeDt;
      p.x += p.vx * safeDt;
      p.y = Math.max(currentFloorY + 0.003, p.y + p.vy * safeDt);
      p.z += p.vz * safeDt;
      p.mesh.position.set(p.x, p.y, p.z);
      p.mesh.rotation.x += p.spin * safeDt;
      p.mesh.rotation.y += p.spin * 0.8 * safeDt;
      const lifeRatio = clamp(p.life / p.maxLife, 0, 1);
      p.mesh.scale.setScalar(Math.sin(lifeRatio * Math.PI) * 1.15 + 0.15);
    }
  }

  // --------------------------------------------------------------------------
  // 14. 3Dハムスター姿勢出力: getPose(t, rig, floorY)
  // --------------------------------------------------------------------------

  /**
   * 停止中にいちばん近い未回収おたからの方向へちょこんと視線を向ける（やさしい道しるべ！）
   */
  function computeNearestTreasureHeadYaw() {
    let bestDist = Infinity;
    let bestDx = 0;
    let bestDz = 0;
    for (let i = 0; i < pool.items.length; i++) {
      const it = pool.items[i];
      if (it.collected) continue;
      const dx = it.x - hamX;
      const dz = it.z - hamZ;
      const d = Math.hypot(dx, dz);
      if (d < bestDist) {
        bestDist = d;
        bestDx = dx;
        bestDz = dz;
      }
    }
    if (!Number.isFinite(bestDist) || bestDist < 1e-4) return 0;
    const worldAngle = Math.atan2(bestDx, bestDz);
    return clamp(angleDiff(hamRotY, worldAngle), -0.42, 0.42);
  }

  function getPose(t, rig, floorYOverride = currentFloorY) {
    if (!active) return null;

    const safeT = safeNum(t, elapsedT);
    const fy = safeNum(floorYOverride, currentFloorY);
    const baseY = (rig && rig.basePos) ? safeNum(rig.basePos.y, fy) : fy;

    const inAir = hamY > 0.0025;
    const airFactor = clamp(hamY / 0.045, 0, 1);
    const stride = Math.sin(walkPhase);
    const walkBounce = Math.abs(Math.cos(walkPhase));

    // コンプリート祝福中のハッピーバンザイホップ！
    const celebrating = celebrateTimer > 0 && moveRatio < 0.12 && !inAir;
    const celHop = celebrating ? Math.abs(Math.sin(safeT * 9.5)) : 0;
    const grabCheer = clamp(happyGrabTimer / 0.42, 0, 1);

    // ぷにゅっと弾むスクワッシュ＆ストレッチ
    const stretchUp = inAir ? clamp(hamVy * 0.24, -0.05, 0.13) : 0;
    const squashDown = Math.sin(landSquash * Math.PI) * 0.14;
    const bodyScaleX = clamp(1.0 - stretchUp * 0.55 + squashDown * 0.68 - 0.04 * celHop, 0.72, 1.24);
    const bodyScaleY = clamp(1.0 + stretchUp - squashDown + 0.06 * celHop, 0.72, 1.24);
    const bodyScaleZ = clamp(1.0 - stretchUp * 0.45 + squashDown * 0.58 - 0.03 * celHop, 0.72, 1.24);

    // 体の高さ（床 + ジャンプ高さ + てちてち歩き上下揺れ + お祝いホップ）
    const walkLift = !inAir ? (0.0042 * walkBounce * moveRatio + 0.0011 * Math.sin(safeT * 2.4) * (1 - moveRatio)) : 0;
    const bodyY = baseY + hamY + walkLift + 0.017 * celHop;

    // 体の回転（前進前傾・てちてち左右揺れ・二段ジャンプのくるりんスピン！）
    const spinOffset = doubleJumpSpin > 0 ? (doubleJumpSpin * Math.PI * 2) : 0;
    const bodyRotX = inAir
      ? clamp(-hamVy * 0.34, -0.22, 0.16)
      : (0.11 * moveRatio - 0.05 * celHop);
    const bodyRotY = hamRotY + spinOffset;
    const bodyRotZ = inAir
      ? 0.06 * Math.sin(safeT * 10.0) * airFactor
      : (0.10 * stride * moveRatio + (celebrating ? 0.09 * Math.sin(safeT * 6.0) : 0.015 * Math.sin(safeT * 1.6)));

    // 頭の動き（立ち止まり時は次のおたから方向をちら見！）
    const lookYaw = (!inAir && moveRatio < 0.08 && !celebrating)
      ? computeNearestTreasureHeadYaw()
      : (0.06 * stride * moveRatio);
    const headPitch = inAir
      ? -0.14 * airFactor
      : (-0.05 * moveRatio - 0.12 * celHop + 0.028 * Math.sin(safeT * 1.9) * (1 - moveRatio));
    const headRoll = inAir
      ? 0.09 * Math.sin(safeT * 8.0)
      : (-0.06 * stride * moveRatio + 0.11 * Math.sin(safeT * 5.2) * Math.max(grabCheer, celebrating ? 1 : 0));

    // 両腕・両足（歩き振り / ジャンプ万歳 / ゲット喜び）
    const cheerAmt = Math.max(airFactor * 0.85, grabCheer * 0.72, celebrating ? 1.0 : 0);
    const wave = Math.sin(safeT * 11.0);
    const armRX = lerp(-0.56 * stride * moveRatio - 0.06, 0.28, cheerAmt);
    const armLX = lerp(0.56 * stride * moveRatio - 0.06, 0.28, cheerAmt);
    const armRY = 0.08 * (1 - cheerAmt);
    const armLY = -0.08 * (1 - cheerAmt);
    const armRZ = lerp(-0.14 - 0.12 * moveRatio, -1.95 - 0.16 * wave, cheerAmt);
    const armLZ = lerp(0.14 + 0.12 * moveRatio, 1.95 + 0.16 * wave, cheerAmt);

    const footRX = inAir ? (0.34 * airFactor) : (0.68 * stride * moveRatio + 0.20 * celHop);
    const footLX = inAir ? (-0.28 * airFactor) : (-0.68 * stride * moveRatio - 0.20 * celHop);

    // 表情（楽しくニコニコ・ジャンプやゲット時に目を細めて満面の笑み！）
    const targetOpen = clamp(
      0.26 + 0.22 * moveRatio + 0.36 * airFactor + 0.34 * grabCheer + (celebrating ? 0.52 : 0),
      0,
      1
    );
    const targetPuff = clamp(0.08 + 0.12 * grabCheer + (celebrating ? 0.14 : 0), 0, 1);
    const squint = clamp(
      0.10 + 0.14 * moveRatio + 0.44 * airFactor + 0.56 * grabCheer + (celebrating ? 0.68 : 0),
      0,
      1
    );
    const noseTwitch = 0.26 * Math.sin(safeT * (10.0 + 14.0 * moveRatio));

    return {
      bodyX: safeNum(hamX, 0),
      bodyY: safeNum(bodyY, fy),
      bodyZ: safeNum(hamZ, 0),
      bodyRotX: safeNum(bodyRotX, 0),
      bodyRotY: safeNum(bodyRotY, 0),
      bodyRotZ: safeNum(bodyRotZ, 0),
      bodyScaleX: safeNum(bodyScaleX, 1),
      bodyScaleY: safeNum(bodyScaleY, 1),
      bodyScaleZ: safeNum(bodyScaleZ, 1),
      headPitch: safeNum(headPitch, 0),
      headRoll: safeNum(headRoll, 0),
      headYaw: safeNum(lookYaw, 0),
      headRoundCompY: 1.0,
      armRX: safeNum(armRX, 0),
      armRY: safeNum(armRY, 0),
      armRZ: safeNum(armRZ, 0),
      armLX: safeNum(armLX, 0),
      armLY: safeNum(armLY, 0),
      armLZ: safeNum(armLZ, 0),
      footRX: safeNum(footRX, 0),
      footLX: safeNum(footLX, 0),
      targetOpen: safeNum(targetOpen, 0.26),
      targetPuff: safeNum(targetPuff, 0),
      hug: 0,
      squint: safeNum(squint, 0),
      noseTwitch: safeNum(noseTwitch, 0),
      showFork: false,
    };
  }

  function getPosition() {
    return {
      x: safeNum(hamX, 0),
      y: safeNum(currentFloorY + hamY, currentFloorY),
      z: safeNum(hamZ, 0),
      rotY: safeNum(hamRotY, 0),
    };
  }

  // --------------------------------------------------------------------------
  // 15. 公開API
  // --------------------------------------------------------------------------

  return {
    start,
    stop,
    isActive: () => active,
    update,
    getPose,
    getPosition,
  };
}
