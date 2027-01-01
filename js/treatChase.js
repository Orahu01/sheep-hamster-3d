/**
 * ============================================================================
 * 🍓 指でおやつ誘導＆追いかけっこ (Finger-Guided 3D Treat Chase)
 *    for 3D Sheep-Hamster Life Game
 * ============================================================================
 *
 * スマホでも片手で直感的に遊べる、やさしく楽しい3Dおやつ追いかけっこモジュールです。
 *
 * ■ 遊び方・しくみ
 * 1. start() で画面上部にすっきりしたガラス調フロートHUD（#treat-chase-hud）を表示し、
 *    ハムスターの前にぷかぷか浮かぶ3Dおやつ（いちご🍓 → 黄金ひまわりのタネ🌻 → ミニケーキ🍰）
 *    と、床面のやわらかい光のリングハローを出現させます。
 * 2. 画面をタップまたは指でなぞると、水平床面（y = floorY）へレイキャストし、
 *    3Dおやつが指先に吸い付くように滑らかに追従します（タップだけでもOK！）。
 * 3. ハムスターがおやつを見つけてワクワク全速力（約0.095 m/s）で追いかけ、
 *    0.024m以内に追いつくと、ぴょんっ！と飛びつきキャッチ（約0.85秒のもぐもぐ演出）！
 * 4. 食べたあとは自動で次のおやつが別の位置にぽんっと湧くので、
 *    好きなだけシームレスに追いかけっこを楽しめます。
 *
 * ■ パフォーマンス＆安全性設計
 * - ジオメトリ・マテリアル・計算用Vector/Plane/Raycasterはすべて初期化時に一度だけ生成し、
 *   毎フレームのアロケーションはゼロに抑えています。
 * - getPose() の全出力数値は必ず有限値（finite）へサニタイズし、NaNを完全に防止します。
 * - stop() で3DオブジェクトとHUDをきれいに非表示・状態リセットします。
 * ============================================================================
 */

import * as THREE from 'three';

// ============================================================================
// 1. 定数・プレイ可能エリア・おやつカタログ
// ============================================================================

const DEFAULT_FLOOR_Y = 0.003;

/** 場所ごとの安全な移動範囲（家具や壁にめり込まないプレイ可能エリア） */
const PLAY_BOUNDS = {
  room: { xMin: -0.078, xMax: 0.078, zMin: -0.055, zMax: 0.088 },
  wide: { xMin: -0.095, xMax: 0.095, zMin: -0.055, zMax: 0.088 }, // cafe / meadow 等
};

/** 初期おやつスポーン座標（ハムスターの少し斜め前） */
const INITIAL_TREAT_X = 0.045;
const INITIAL_TREAT_Z = 0.035;
const INITIAL_TREAT_HEIGHT = 0.036;

/** 通常追従時の浮遊ベース高さ＆ボブ振幅 */
const FLOAT_BASE_HEIGHT = 0.034;
const FLOAT_BOB_AMP = 0.0042;
const FLOAT_BOB_SPEED = 4.4;

/** ハムスター追いかけ＆飛びつきパラメータ */
const CHASE_SPEED = 0.095;       // ハムスターの元気な追いかけ速度 (m/s)
const CATCH_RADIUS = 0.024;      // キャッチ判定距離 (m)
const FORCE_CATCH_RADIUS = 0.015;// 速く動かしていても完全接触ならキャッチ (m)
const FAST_DRAG_SPEED = 0.42;    // これ以上速く逃がしている最中は「じらし」判定 (m/s)
const POUNCE_DURATION = 0.85;    // 飛びつき→もぐもぐ演出の長さ (秒)
const POUNCE_LEAP_TIME = 0.30;   // うち飛びつきジャンプ前半 (秒)

/** 報酬設定（1キャッチごと） */
const REWARD_COINS = 4;
const REWARD_EXP = 5;

/** 3Dキラキラパーティクル数（事前確保） */
const SPARKLE_COUNT = 6;

/** 交互に出現する3種類の3Dおやつ定義 */
const TREAT_DEFS = [
  {
    id: 'strawberry',
    name: 'いちご',
    emoji: '🍓',
    haloHex: 0xff5e7e,
    auraHex: 0xffccd8,
    catchLines: [
      '🍓 ぱくっ！あま〜いいちごつかまえたよ〜！',
      '🍓 もぐもぐ…ジューシーでおいちぃ〜♪',
    ],
  },
  {
    id: 'seed',
    name: 'ひまわりのタネ',
    emoji: '🌻',
    haloHex: 0xf7b933,
    auraHex: 0xfff0b8,
    catchLines: [
      '🌻 かりぽりっ！黄金のタネみーっけ♪',
      '🌻 ぱくっ！こうばしくて大すき〜✨',
    ],
  },
  {
    id: 'cake',
    name: 'ミニケーキ',
    emoji: '🍰',
    haloHex: 0xff8fb1,
    auraHex: 0xffe4ef,
    catchLines: [
      '🍰 ぱくっ！ふわふわケーキつかまえた〜💖',
      '🍰 もぐもぐ…クリームあまくてしあわせ〜♪',
    ],
  },
];

/** 節目キャッチ時の特別セリフ */
const MILESTONE_LINES = {
  3: '✨ 3コめゲット！追いかけっこたのしすぎる〜♪',
  5: '🎉 5コ達成〜！ぼく、おやつハンターかもっ💖',
  10: '👑 10コもつかまえたよ〜！おなかいっぱい幸せ〜✨',
};

// ============================================================================
// 2. 安全な数値・角度・コールバックヘルパー
// ============================================================================

/**
 * 有限値ならそのまま、NaN / Infinity ならフォールバックを返す
 */
function safeNum(v, fallback = 0) {
  return Number.isFinite(v) ? v : fallback;
}

/**
 * 安全なクランプ（NaN混入を防止）
 */
function clamp(v, min, max) {
  const n = safeNum(v, min);
  if (n < min) return min;
  if (n > max) return max;
  return n;
}

/**
 * 線形補間
 */
function lerp(a, b, t) {
  const sa = safeNum(a, 0);
  const sb = safeNum(b, 0);
  const st = clamp(t, 0, 1);
  return sa + (sb - sa) * st;
}

/**
 * 角度を [-π, π] へ正規化（無限ループ防止ガード付き）
 */
function normalizeAngle(rad) {
  const a = safeNum(rad, 0);
  const twoPi = Math.PI * 2;
  let wrapped = ((a + Math.PI) % twoPi + twoPi) % twoPi - Math.PI;
  if (!Number.isFinite(wrapped)) wrapped = 0;
  return wrapped;
}

/**
 * 任意のコールバックを安全に呼び出す
 */
function safeCall(fn, ...args) {
  if (typeof fn !== 'function') return undefined;
  try {
    return fn(...args);
  } catch (err) {
    // ゲームループを止めないよう警告のみにとどめる
    if (typeof console !== 'undefined' && console.warn) {
      console.warn('[treatChase] callback error:', err);
    }
    return undefined;
  }
}

/**
 * ロケーション名に応じた安全プレイ境界を返す
 */
function getBoundsForLocation(location) {
  return location === 'room' || !location ? PLAY_BOUNDS.room : PLAY_BOUNDS.wide;
}

// ============================================================================
// 3. スコープドHUDスタイル（game.html 昼/夜 body.night-ui ガラス調準拠, z-index: 26）
// ============================================================================

const HUD_STYLE_ID = 'treat-chase-styles';
const HUD_ELEMENT_ID = 'treat-chase-hud';

const TREAT_CHASE_CSS = `
/* 🍓 指でおやつ誘導＆追いかけっこ 上部フロートピルHUD (z-index: 26) */
#${HUD_ELEMENT_ID} {
  position: fixed;
  top: calc(max(10px, env(safe-area-inset-top, 0px)) + 88px);
  left: 50%;
  transform: translate(-50%, -8px) scale(0.96);
  z-index: 26;
  max-width: calc(100vw - 20px);
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 5px 7px 5px 14px;
  border-radius: 999px;
  background: var(--surface, rgba(255, 252, 246, 0.88));
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  border: 1px solid var(--border, rgba(74, 56, 40, 0.14));
  box-shadow: var(--shadow, 0 8px 26px rgba(45, 32, 18, 0.16));
  color: var(--fg, #2c241d);
  font-family: -apple-system, BlinkMacSystemFont, "Hiragino Maru Gothic ProN", "Hiragino Sans", "Noto Sans JP", sans-serif;
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
  transition: opacity 200ms ease, transform 220ms cubic-bezier(0.22, 1, 0.36, 1), visibility 200ms ease;
}

#${HUD_ELEMENT_ID}.open {
  opacity: 1;
  visibility: visible;
  pointer-events: auto;
  transform: translate(-50%, 0) scale(1);
}

/* ナイトモード（body.night-ui）時のガラス調コントラスト最適化 */
body.night-ui #${HUD_ELEMENT_ID} {
  background: var(--surface, rgba(26, 30, 44, 0.88));
  border-color: var(--border, rgba(255, 255, 255, 0.16));
  color: var(--fg, #f4f1ea);
  box-shadow: var(--shadow, 0 10px 30px rgba(0, 0, 0, 0.45));
}

/* チェキ撮影モード中は自動で非表示 */
body.photo-mode #${HUD_ELEMENT_ID} {
  opacity: 0 !important;
  pointer-events: none !important;
}

.treat-chase-hint {
  min-width: 0;
  font-size: 12px;
  font-weight: 800;
  line-height: 1.25;
  letter-spacing: 0.01em;
  color: var(--fg, #2c241d);
}

.treat-chase-count {
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 5px 10px;
  border-radius: 999px;
  background: rgba(226, 93, 118, 0.14);
  border: 1px solid rgba(226, 93, 118, 0.28);
  color: #c93b5a;
  font-size: 12.5px;
  font-weight: 900;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
  transition: transform 150ms cubic-bezier(0.22, 1, 0.36, 1);
}

body.night-ui .treat-chase-count {
  background: rgba(255, 118, 148, 0.20);
  border-color: rgba(255, 145, 170, 0.36);
  color: #ff9bb3;
}

.treat-chase-count.pop {
  transform: scale(1.18);
}

.treat-chase-stop {
  flex: 0 0 auto;
  min-height: 42px;
  min-width: 56px;
  padding: 0 13px;
  border-radius: 999px;
  border: 1px solid var(--border, rgba(74, 56, 40, 0.16));
  background: rgba(120, 100, 80, 0.11);
  color: var(--fg, #2c241d);
  font: inherit;
  font-size: 12px;
  font-weight: 800;
  white-space: nowrap;
  cursor: pointer;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
  transition: transform 110ms ease, background-color 140ms ease;
}

body.night-ui .treat-chase-stop {
  background: rgba(255, 255, 255, 0.12);
  border-color: rgba(255, 255, 255, 0.18);
  color: var(--fg, #f4f1ea);
}

.treat-chase-stop:active {
  transform: scale(0.94);
}

.treat-chase-stop:focus-visible {
  outline: 2.5px solid var(--accent, #2f7048);
  outline-offset: 2px;
}

@media (max-width: 390px) {
  #${HUD_ELEMENT_ID} {
    gap: 6px;
    padding: 5px 6px 5px 11px;
  }
  .treat-chase-hint {
    font-size: 11px;
  }
  .treat-chase-count {
    padding: 4px 8px;
    font-size: 11.5px;
  }
  .treat-chase-stop {
    min-width: 50px;
    padding: 0 11px;
    font-size: 11.5px;
  }
}
`;

function injectHUDStylesOnce() {
  if (typeof document === 'undefined' || !document.head) return;
  if (document.getElementById(HUD_STYLE_ID)) return;
  const styleEl = document.createElement('style');
  styleEl.id = HUD_STYLE_ID;
  styleEl.textContent = TREAT_CHASE_CSS;
  document.head.appendChild(styleEl);
}

// ============================================================================
// 4. 軽量Three.jsプリミティブによる3Dおやつビルダー（初期化時に一度だけ構築）
// ============================================================================

/**
 * 🍓 つやつや真っ赤な3Dいちごを構築
 */
function buildStrawberryMesh() {
  const group = new THREE.Group();
  group.name = 'TreatStrawberry';

  // ぽってり可愛いイチゴシルエット（上を丸く広く、下をやさしく尖らせる）
  const bodyGeo = new THREE.SphereGeometry(0.0112, 18, 14);
  const pos = bodyGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    // ny: 0(先端/下) .. 1(ヘタ側/上)
    const ny = clamp((y + 0.0112) / 0.0224, 0, 1);
    const taper = 0.48 + 0.68 * Math.pow(Math.sin(ny * Math.PI * 0.82), 0.72);
    const shoulder = 0.84 + 0.24 * ny;
    pos.setXYZ(i, x * taper * shoulder, y * 1.16, z * taper * shoulder);
  }
  bodyGeo.computeVertexNormals();

  const berryMat = new THREE.MeshStandardMaterial({
    color: 0xe82546,
    emissive: 0x420714,
    roughness: 0.22,
    metalness: 0.05,
  });
  const bodyMesh = new THREE.Mesh(bodyGeo, berryMat);
  bodyMesh.castShadow = true;
  group.add(bodyMesh);

  // つぶつぶの黄色いタネ（共有ジオメトリ＆共有マテリアルで軽量描画）
  const seedGeo = new THREE.SphereGeometry(0.00105, 6, 5);
  const seedMat = new THREE.MeshStandardMaterial({
    color: 0xffe484,
    emissive: 0x5c3e00,
    roughness: 0.35,
  });
  const seedRings = [
    { y: 0.0042, r: 0.0098, n: 6, phase: 0.0 },
    { y: -0.0010, r: 0.0086, n: 5, phase: 0.5 },
    { y: -0.0062, r: 0.0056, n: 4, phase: 0.2 },
  ];
  for (let rIdx = 0; rIdx < seedRings.length; rIdx++) {
    const ring = seedRings[rIdx];
    for (let j = 0; j < ring.n; j++) {
      const a = (j / ring.n) * Math.PI * 2 + ring.phase;
      const dot = new THREE.Mesh(seedGeo, seedMat);
      dot.position.set(Math.cos(a) * ring.r, ring.y, Math.sin(a) * ring.r);
      group.add(dot);
    }
  }

  // 鮮やかな緑の5枚ヘタ＆ちょこんと小さな茎
  const leafMat = new THREE.MeshStandardMaterial({
    color: 0x3ea64b,
    emissive: 0x0b2610,
    roughness: 0.52,
  });
  const petalGeo = new THREE.ConeGeometry(0.0034, 0.0082, 5);
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2;
    const petal = new THREE.Mesh(petalGeo, leafMat);
    petal.position.set(Math.cos(a) * 0.0048, 0.0112, Math.sin(a) * 0.0048);
    petal.rotation.z = -Math.cos(a) * 1.15;
    petal.rotation.x = Math.sin(a) * 1.15;
    petal.scale.set(1, 1, 0.48);
    group.add(petal);
  }
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.0010, 0.0014, 0.0055, 8), leafMat);
  stem.position.set(0, 0.0145, 0);
  stem.rotation.z = 0.14;
  group.add(stem);

  return group;
}

/**
 * 🌻 きらめく黄金のひまわりのタネを構築
 */
function buildSunflowerSeedMesh() {
  const group = new THREE.Group();
  group.name = 'TreatSunflowerSeed';

  // しずく型のぷっくりタネ本体（黄金にきらめく殻）
  const hullGeo = new THREE.SphereGeometry(0.0094, 18, 14);
  const pos = hullGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ny = clamp((y + 0.0094) / 0.0188, 0, 1);
    // 下がふっくら丸く、上がすっと尖るひまわりのタネ形状
    const widthProfile = 0.34 + 0.88 * Math.pow(Math.sin(ny * Math.PI * 0.90), 0.68);
    const tipPinch = ny > 0.62 ? lerp(1.0, 0.42, (ny - 0.62) / 0.38) : 1.0;
    pos.setXYZ(
      i,
      x * widthProfile * tipPinch * 0.92,
      y * 1.52,
      z * widthProfile * tipPinch * 0.56
    );
  }
  hullGeo.computeVertexNormals();

  const goldHullMat = new THREE.MeshStandardMaterial({
    color: 0xf6c445,
    emissive: 0x4d3004,
    roughness: 0.26,
    metalness: 0.24,
  });
  const hullMesh = new THREE.Mesh(hullGeo, goldHullMat);
  hullMesh.castShadow = true;
  group.add(hullMesh);

  // タネらしい香ばしい縦じまライン（表裏に2本ずつ）
  const stripeGeo = new THREE.SphereGeometry(0.0018, 8, 8);
  const stripeMat = new THREE.MeshStandardMaterial({
    color: 0x6e451b,
    roughness: 0.55,
  });
  const stripeOffsets = [
    [-0.0030, 0.0042],
    [0.0030, 0.0042],
    [-0.0030, -0.0042],
    [0.0030, -0.0042],
  ];
  for (let i = 0; i < stripeOffsets.length; i++) {
    const [sx, sz] = stripeOffsets[i];
    const st = new THREE.Mesh(stripeGeo, stripeMat);
    st.scale.set(0.68, 5.4, 0.52);
    st.position.set(sx, -0.001, sz);
    st.rotation.z = sx > 0 ? 0.10 : -0.10;
    group.add(st);
  }

  // 先端のきらっと光る黄金アクセント
  const glintMat = new THREE.MeshStandardMaterial({
    color: 0xfff3b0,
    emissive: 0x8a6400,
    roughness: 0.18,
    metalness: 0.35,
  });
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.0036, 0.0048, 10), glintMat);
  cap.position.set(0, 0.0138, 0);
  group.add(cap);

  // 見栄えよく少し斜めに傾ける
  group.rotation.z = -0.22;

  return group;
}

/**
 * 🍰 ふわふわミニショートケーキを構築
 */
function buildMiniCakeMesh() {
  const group = new THREE.Group();
  group.name = 'TreatMiniCake';

  // 三角〜曲線カットの可愛いショートケーキ断面
  const wedgeShape = new THREE.Shape();
  wedgeShape.moveTo(-0.0095, -0.0085);
  wedgeShape.lineTo(0.0095, -0.0085);
  wedgeShape.lineTo(0.0072, 0.0092);
  wedgeShape.quadraticCurveTo(0, 0.0110, -0.0072, 0.0092);
  wedgeShape.closePath();

  const spongeMat = new THREE.MeshStandardMaterial({
    color: 0xf7d486,
    emissive: 0x332206,
    roughness: 0.72,
  });
  const creamMat = new THREE.MeshStandardMaterial({
    color: 0xfffbf4,
    emissive: 0x262018,
    roughness: 0.36,
  });
  const berryMat = new THREE.MeshStandardMaterial({
    color: 0xe62947,
    emissive: 0x3d0610,
    roughness: 0.24,
  });
  const berryInnerMat = new THREE.MeshStandardMaterial({
    color: 0xff6b84,
    roughness: 0.38,
  });
  const leafMat = new THREE.MeshStandardMaterial({
    color: 0x45a351,
    roughness: 0.55,
  });

  const makeLayer = (height, yBottom, mat) => {
    const geo = new THREE.ExtrudeGeometry(wedgeShape, {
      depth: height,
      bevelEnabled: true,
      bevelThickness: 0.0006,
      bevelSize: 0.0005,
      bevelSegments: 2,
    });
    geo.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = yBottom;
    mesh.castShadow = true;
    return mesh;
  };

  // スポンジ → クリーム → スポンジ → トップクリームの4層構造
  group.add(
    makeLayer(0.0052, -0.0082, spongeMat),
    makeLayer(0.0034, -0.0030, creamMat),
    makeLayer(0.0050, 0.0004, spongeMat),
    makeLayer(0.0028, 0.0054, creamMat)
  );

  // 側面からチラッと見えるスライスいちご
  const sliceGeo = new THREE.CylinderGeometry(0.0028, 0.0028, 0.0020, 10);
  const sl1 = new THREE.Mesh(sliceGeo, berryInnerMat);
  sl1.rotation.x = Math.PI / 2;
  sl1.position.set(-0.0032, -0.0012, 0.0090);
  const sl2 = new THREE.Mesh(sliceGeo, berryInnerMat);
  sl2.rotation.x = Math.PI / 2;
  sl2.position.set(0.0034, -0.0012, 0.0088);
  group.add(sl1, sl2);

  // ホイップクリーム絞り＆つやつや頂上いちご＆ミントの葉
  const whip = new THREE.Mesh(new THREE.SphereGeometry(0.0046, 12, 9), creamMat);
  whip.scale.set(1.12, 0.68, 1.12);
  whip.position.set(0, 0.0098, 0);

  const topBerry = new THREE.Mesh(new THREE.SphereGeometry(0.0042, 12, 10), berryMat);
  topBerry.scale.set(0.94, 1.18, 0.94);
  topBerry.position.set(0, 0.0136, 0.0008);

  const mint = new THREE.Mesh(new THREE.ConeGeometry(0.0022, 0.0052, 5), leafMat);
  mint.position.set(0.0036, 0.0124, -0.0015);
  mint.rotation.set(0.3, 0.2, -0.95);
  mint.scale.set(1, 1, 0.45);

  group.add(whip, topBerry, mint);
  return group;
}

// ============================================================================
// 5. メインファクトリ: createTreatChaseSystem
// ============================================================================

/**
 * 🍓 指でおやつ誘導＆追いかけっこシステムを生成します。
 *
 * @param {object} config
 * @param {THREE.Scene} config.scene
 * @param {THREE.Camera} config.camera
 * @param {THREE.WebGLRenderer} config.renderer
 * @param {number} [config.floorY=0.003]
 * @param {Function} [config.playTone]
 * @param {Function} [config.playChime]
 * @param {Function} [config.say]
 * @param {Function} [config.spawnFX]
 * @param {Function} [config.spawnBurstFX]
 * @param {Function} [config.onCatch]      ({ count, coins, exp, treatName }) => void
 * @param {Function} [config.onModeChange] (active: boolean) => void
 */
export function createTreatChaseSystem({
  scene,
  camera,
  renderer,
  floorY = DEFAULT_FLOOR_Y,
  playTone = null,
  playChime = null,
  say = null,
  spawnFX = null,
  spawnBurstFX = null,
  onCatch = null,
  onModeChange = null,
} = {}) {
  // --------------------------------------------------------------------------
  // 5-1. 状態変数（すべてプリミティブ管理で毎フレームGCゼロ）
  // --------------------------------------------------------------------------
  let active = false;
  let currentFloorY = safeNum(floorY, DEFAULT_FLOOR_Y);
  let currentLocation = 'room';
  let lastElapsedT = 0;

  let catchCount = 0;
  let treatIndex = 0;

  // 'chase': 追いかけ中 / 'pounce': 飛びつきキャッチ＆もぐもぐ中
  let phase = 'chase';
  let pounceTimer = 0;
  let munchTickCount = 0;
  let treatAge = 0;

  // おやつの現在位置＆目標（指先）位置
  let treatX = INITIAL_TREAT_X;
  let treatY = currentFloorY + INITIAL_TREAT_HEIGHT;
  let treatZ = INITIAL_TREAT_Z;
  let targetX = INITIAL_TREAT_X;
  let targetZ = INITIAL_TREAT_Z;
  let treatVelX = 0;
  let treatVelZ = 0;

  // ハムスターの論理座標・向き・走行強度
  let hamX = 0;
  let hamZ = 0;
  let hamYaw = Math.atan2(INITIAL_TREAT_X, INITIAL_TREAT_Z);
  let hamSpeed = 0;
  let hamTurnRate = 0;
  let lastDist = Math.hypot(INITIAL_TREAT_X, INITIAL_TREAT_Z);

  // 飛びつき開始・着地座標
  let pounceStartX = 0;
  let pounceStartZ = 0;
  let pounceEndX = INITIAL_TREAT_X;
  let pounceEndZ = INITIAL_TREAT_Z;
  let pounceTreatStartY = currentFloorY + INITIAL_TREAT_HEIGHT;

  // 指のドラッグ状態＆逃がし速度（じらし判定用）
  let isDragging = false;
  let activePointerId = null;
  let fingerDragSpeed = 0;
  let lastPointerMoveMs = 0;

  // 効果音・エフェクトのクールダウン管理
  let lastStepToneMs = 0;
  let lastSparkleFxMs = 0;
  let haloPulse = 0;

  // --------------------------------------------------------------------------
  // 5-2. 再利用Three.js計算オブジェクト（毎フレーム割り当てゼロ！）
  // --------------------------------------------------------------------------
  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();
  const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -currentFloorY);
  const planeHit = new THREE.Vector3();
  const screenProj = new THREE.Vector3();

  // おやつごとの事前確保カラー（色切替時のnew THREE.Colorゼロ）
  const treatHaloColors = TREAT_DEFS.map((d) => new THREE.Color(d.haloHex));
  const treatAuraColors = TREAT_DEFS.map((d) => new THREE.Color(d.auraHex));

  // --------------------------------------------------------------------------
  // 5-3. 3Dシーンオブジェクト構築（初期化時に一度だけ生成＆シーンへ登録）
  // --------------------------------------------------------------------------
  const chaseGroup = new THREE.Group();
  chaseGroup.name = 'TreatChaseRoot';
  chaseGroup.visible = false;

  // 浮遊おやつホルダー
  const treatHolder = new THREE.Group();
  treatHolder.name = 'TreatChaseFloatingProp';

  const treatMeshes = [
    buildStrawberryMesh(),
    buildSunflowerSeedMesh(),
    buildMiniCakeMesh(),
  ];
  for (let i = 0; i < treatMeshes.length; i++) {
    treatMeshes[i].visible = i === 0;
    treatHolder.add(treatMeshes[i]);
  }

  // おやつを包むやわらかい発光オーラ球（昼も夜もくっきり可愛く見える！）
  const auraMat = new THREE.MeshBasicMaterial({
    color: treatAuraColors[0],
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
  });
  const auraMesh = new THREE.Mesh(new THREE.SphereGeometry(0.0178, 14, 12), auraMat);
  treatHolder.add(auraMesh);

  chaseGroup.add(treatHolder);

  // 床面のやわらかい光のリングハロー（3Dの奥行きが一目でわかる！）
  const haloGroup = new THREE.Group();
  haloGroup.name = 'TreatChaseFloorHalo';

  const haloDiscMat = new THREE.MeshBasicMaterial({
    color: treatHaloColors[0],
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
  });
  const haloDisc = new THREE.Mesh(new THREE.CircleGeometry(0.021, 28), haloDiscMat);
  haloDisc.rotation.x = -Math.PI / 2;
  haloGroup.add(haloDisc);

  const haloRingMat = new THREE.MeshBasicMaterial({
    color: treatHaloColors[0],
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const haloRing = new THREE.Mesh(new THREE.RingGeometry(0.0155, 0.0205, 36), haloRingMat);
  haloRing.rotation.x = -Math.PI / 2;
  haloRing.position.y = 0.0003;
  haloGroup.add(haloRing);

  // タップ・移動・キャッチ時に広がる光の波紋リング
  const rippleMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const rippleRing = new THREE.Mesh(new THREE.RingGeometry(0.0185, 0.0215, 36), rippleMat);
  rippleRing.rotation.x = -Math.PI / 2;
  rippleRing.position.y = 0.0005;
  haloGroup.add(rippleRing);

  // 浮遊おやつと床ハローをやさしくつなぐ淡い光の柱（奥行きガイド）
  const beamMat = new THREE.MeshBasicMaterial({
    color: treatAuraColors[0],
    transparent: true,
    opacity: 0.13,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const beamMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0032, 0.0085, 0.032, 14, 1, true),
    beamMat
  );
  beamMesh.position.y = 0.016;
  haloGroup.add(beamMesh);

  chaseGroup.add(haloGroup);

  // 事前確保した3Dキラキラパーティクル（周回＆キャッチ時の弾け演出用）
  const sparkleGeo = new THREE.OctahedronGeometry(0.0023, 0);
  const sparkles = [];
  for (let i = 0; i < SPARKLE_COUNT; i++) {
    const spMat = new THREE.MeshBasicMaterial({
      color: i % 2 === 0 ? 0xfff3a8 : 0xffb3c8,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    const spMesh = new THREE.Mesh(sparkleGeo, spMat);
    spMesh.visible = false;
    chaseGroup.add(spMesh);
    sparkles.push({
      mesh: spMesh,
      mat: spMat,
      burstX: 0,
      burstY: 0,
      burstZ: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      life: 0,
      maxLife: 0.5,
      orbitAngle: (i / 4) * Math.PI * 2,
    });
  }

  if (scene && typeof scene.add === 'function') {
    scene.add(chaseGroup);
  }

  // --------------------------------------------------------------------------
  // 5-4. 上部フロートピルHUD（#treat-chase-hud）の生成＆更新
  // --------------------------------------------------------------------------
  let hudEl = null;
  let countEl = null;
  let stopBtnEl = null;
  let countPopTimer = null;

  function ensureHUD() {
    if (typeof document === 'undefined' || !document.body) return null;
    injectHUDStylesOnce();

    if (hudEl && document.body.contains(hudEl)) return hudEl;

    // 別インスタンスの残存要素があればクリーンに入れ替えてボタンハンドラを確実に紐づける
    const existing = document.getElementById(HUD_ELEMENT_ID);
    if (existing && existing.parentNode) {
      existing.parentNode.removeChild(existing);
    }

    hudEl = document.createElement('div');
    hudEl.id = HUD_ELEMENT_ID;
    hudEl.setAttribute('role', 'region');
    hudEl.setAttribute('aria-label', 'おやつ誘導追いかけっこ操作バー');
    hudEl.setAttribute('aria-hidden', 'true');

    const hintEl = document.createElement('span');
    hintEl.className = 'treat-chase-hint';
    hintEl.textContent = '🍓 画面をなぞっておやつで誘導してね！';

    countEl = document.createElement('span');
    countEl.className = 'treat-chase-count';
    countEl.setAttribute('aria-live', 'polite');
    countEl.textContent = '🍓 0コ';

    stopBtnEl = document.createElement('button');
    stopBtnEl.type = 'button';
    stopBtnEl.className = 'treat-chase-stop';
    stopBtnEl.setAttribute('aria-label', 'おやつ追いかけっこをおわる');
    stopBtnEl.textContent = 'おわり';

    // 「おわり」タップ時にキャンバスへイベントが伝播しないようガード
    stopBtnEl.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
    });
    stopBtnEl.addEventListener('click', (e) => {
      e.stopPropagation();
      const caught = catchCount;
      stop();
      if (caught > 0) {
        safeCall(playChime, [523, 659, 784], 0.05);
        safeCall(say, `🍓 ${caught}コも食べられて大まんぞく〜！また追いかけっこしようね♪`, 2600);
      } else {
        safeCall(say, '🍓 またあとでおやつ追いかけっこしようね♪', 2200);
      }
    });

    hudEl.appendChild(hintEl);
    hudEl.appendChild(countEl);
    hudEl.appendChild(stopBtnEl);
    document.body.appendChild(hudEl);
    return hudEl;
  }

  function updateHUDCounter(animatePop = false) {
    if (!countEl) return;
    countEl.textContent = `🍓 ${catchCount}コ`;
    if (animatePop) {
      countEl.classList.remove('pop');
      // 連続キャッチ時にも確実に再ポップさせる
      void countEl.offsetWidth;
      countEl.classList.add('pop');
      if (countPopTimer) clearTimeout(countPopTimer);
      countPopTimer = setTimeout(() => {
        if (countEl) countEl.classList.remove('pop');
      }, 220);
    }
  }

  // --------------------------------------------------------------------------
  // 5-5. 内部演出＆おやつ切り替えヘルパー
  // --------------------------------------------------------------------------

  /**
   * 3Dおやつ種類（いちご → タネ → ミニケーキ）を切り替えてハロー色も連動更新
   */
  function applyActiveTreatVisual(idx) {
    const safeIdx = ((idx % TREAT_DEFS.length) + TREAT_DEFS.length) % TREAT_DEFS.length;
    treatIndex = safeIdx;
    for (let i = 0; i < treatMeshes.length; i++) {
      treatMeshes[i].visible = i === safeIdx;
    }
    const hColor = treatHaloColors[safeIdx];
    const aColor = treatAuraColors[safeIdx];
    haloDiscMat.color.copy(hColor);
    haloRingMat.color.copy(hColor);
    auraMat.color.copy(aColor);
    beamMat.color.copy(aColor);
  }

  /**
   * 3Dワールド座標をビューポート百分率（0..100）に投影して spawnFX へ渡す
   */
  function spawnFXAtWorld(emoji, wx, wy, wz) {
    if (!camera || typeof spawnFX !== 'function') return;
    screenProj.set(safeNum(wx, 0), safeNum(wy, currentFloorY + 0.04), safeNum(wz, 0));
    screenProj.project(camera);
    const xPct = clamp((screenProj.x * 0.5 + 0.5) * 100, 12, 88);
    const yPct = clamp((-screenProj.y * 0.5 + 0.5) * 100, 16, 82);
    safeCall(spawnFX, emoji, xPct, yPct);
  }

  /**
   * キャッチ時の3Dキラキラ弾けパーティクルを起動
   */
  function triggerSparkleBurst(ox, oy, oz) {
    for (let i = 0; i < sparkles.length; i++) {
      const sp = sparkles[i];
      const a = (i / sparkles.length) * Math.PI * 2 + Math.random() * 0.35;
      const spd = 0.042 + Math.random() * 0.032;
      sp.burstX = ox;
      sp.burstY = oy;
      sp.burstZ = oz;
      sp.vx = Math.cos(a) * spd;
      sp.vy = 0.055 + Math.random() * 0.038;
      sp.vz = Math.sin(a) * spd;
      sp.maxLife = 0.58 + Math.random() * 0.22;
      sp.life = sp.maxLife;
      sp.mesh.position.set(ox, oy, oz);
      sp.mesh.scale.setScalar(1.25);
      sp.mat.opacity = 0.95;
      sp.mesh.visible = true;
    }
  }

  /**
   * 食べ終わったあとに次のおやつを楽しいオフセット位置へ自動スポーン
   */
  function spawnNextTreatAtPlayfulOffset() {
    applyActiveTreatVisual(treatIndex + 1);
    const bounds = getBoundsForLocation(currentLocation);

    // ハムスターの反対側寄りに、しっかり追いかけられる距離（>= 0.058m）の座標を選ぶ
    const preferSignX = hamX >= 0 ? -1 : 1;
    let bestX = clamp(preferSignX * 0.052, bounds.xMin + 0.008, bounds.xMax - 0.008);
    let bestZ = clamp(0.025, bounds.zMin + 0.012, bounds.zMax - 0.010);
    let bestDist = Math.hypot(bestX - hamX, bestZ - hamZ);

    for (let tries = 0; tries < 8; tries++) {
      const side = tries < 5 ? preferSignX : (Math.random() < 0.5 ? -1 : 1);
      const rx = side > 0
        ? lerp(0.012, bounds.xMax - 0.008, Math.random())
        : lerp(bounds.xMin + 0.008, -0.012, Math.random());
      const rz = lerp(bounds.zMin + 0.014, bounds.zMax - 0.010, Math.random());
      const d = Math.hypot(rx - hamX, rz - hamZ);
      if (d > bestDist) {
        bestX = rx;
        bestZ = rz;
        bestDist = d;
      }
      if (d >= 0.068) break;
    }

    treatX = bestX;
    treatZ = bestZ;
    treatY = currentFloorY + INITIAL_TREAT_HEIGHT;
    treatVelX = 0;
    treatVelZ = 0;
    treatAge = 0;
    phase = 'chase';
    pounceTimer = 0;
    haloPulse = 0.9;

    // ユーザーがすでに離れた場所へ指を置いてドラッグ中ならそちらへ滑らかに向かわせる
    const fingerDistFromHam = Math.hypot(targetX - hamX, targetZ - hamZ);
    if (!(isDragging && fingerDistFromHam >= 0.042)) {
      targetX = treatX;
      targetZ = treatZ;
    }

    treatHolder.visible = true;
    treatHolder.scale.setScalar(0.05);
    treatHolder.position.set(treatX, treatY, treatZ);
    haloGroup.visible = true;
    haloGroup.position.set(treatX, currentFloorY + 0.0014, treatZ);

    safeCall(playTone, 740, 0.06, 'sine', 0.036, 0);
  }

  /**
   * 画面ポインタ座標を水平床面（y = currentFloorY）へレイキャストし安全クランプ座標を算出
   */
  function raycastFloorPoint(e) {
    if (!e || !camera || !renderer || !renderer.domElement) return null;

    // PointerEvent / MouseEvent / TouchEvent のいずれにも柔軟に対応
    let clientX = e.clientX;
    let clientY = e.clientY;
    if (!Number.isFinite(clientX) || !Number.isFinite(clientY)) {
      const touch = (e.touches && e.touches[0]) || (e.changedTouches && e.changedTouches[0]);
      if (!touch) return null;
      clientX = touch.clientX;
      clientY = touch.clientY;
    }
    if (!Number.isFinite(clientX) || !Number.isFinite(clientY)) return null;

    const rect = renderer.domElement.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return null;

    pointerNdc.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    if (!Number.isFinite(pointerNdc.x) || !Number.isFinite(pointerNdc.y)) return null;

    floorPlane.constant = -currentFloorY;
    raycaster.setFromCamera(pointerNdc, camera);
    const hit = raycaster.ray.intersectPlane(floorPlane, planeHit);
    if (!hit || !Number.isFinite(hit.x) || !Number.isFinite(hit.z)) return null;

    const bounds = getBoundsForLocation(currentLocation);
    hit.x = clamp(hit.x, bounds.xMin, bounds.xMax);
    hit.z = clamp(hit.z, bounds.zMin, bounds.zMax);
    return hit;
  }

  // --------------------------------------------------------------------------
  // 5-6. 公開ライフサイクル: start / stop / isActive
  // --------------------------------------------------------------------------

  /**
   * 🍓 指でおやつ誘導＆追いかけっこモードを開始します
   */
  function start() {
    const wasActive = active;
    active = true;

    catchCount = 0;
    phase = 'chase';
    pounceTimer = 0;
    munchTickCount = 0;
    treatAge = 0;

    isDragging = false;
    activePointerId = null;
    fingerDragSpeed = 0;
    lastPointerMoveMs = 0;
    lastStepToneMs = 0;
    lastSparkleFxMs = 0;
    haloPulse = 1.0;

    // 最初はハムスターを中央寄りに、おやつは指定の (0.045, floorY + 0.036, 0.035) にぷかぷか配置
    hamX = 0;
    hamZ = 0;
    hamSpeed = 0;
    hamTurnRate = 0;

    applyActiveTreatVisual(0); // 1コめはつやつや3Dいちご🍓
    treatX = INITIAL_TREAT_X;
    treatZ = INITIAL_TREAT_Z;
    treatY = currentFloorY + INITIAL_TREAT_HEIGHT;
    targetX = INITIAL_TREAT_X;
    targetZ = INITIAL_TREAT_Z;
    treatVelX = 0;
    treatVelZ = 0;
    hamYaw = Math.atan2(treatX - hamX, treatZ - hamZ);
    lastDist = Math.hypot(treatX - hamX, treatZ - hamZ);

    // 3Dオブジェクトを初期配置して可視化
    chaseGroup.visible = true;
    treatHolder.visible = true;
    treatHolder.position.set(treatX, treatY, treatZ);
    treatHolder.rotation.set(0, 0, 0);
    treatHolder.scale.setScalar(1);
    auraMesh.scale.setScalar(1);
    auraMat.opacity = 0.22;

    haloGroup.visible = true;
    haloGroup.position.set(treatX, currentFloorY + 0.0014, treatZ);
    haloGroup.scale.setScalar(1);
    haloDiscMat.opacity = 0.24;
    haloRingMat.opacity = 0.78;
    beamMat.opacity = 0.13;
    rippleRing.scale.setScalar(1);
    rippleMat.opacity = 0;

    for (let i = 0; i < sparkles.length; i++) {
      sparkles[i].life = 0;
      sparkles[i].mesh.visible = i < 4;
    }

    // 上部フロートピルHUDを表示
    const el = ensureHUD();
    updateHUDCounter(false);
    if (el) {
      el.classList.add('open');
      el.setAttribute('aria-hidden', 'false');
    }

    safeCall(playChime, [523, 659, 784], 0.05);
    safeCall(say, '🍓 わぁ！おいしそうなおやつ！画面をなぞって追いかけっこしよ〜♪', 2800);

    if (!wasActive) {
      safeCall(onModeChange, true);
    }
  }

  /**
   * 追いかけっこモードをきれいに終了し、3D小物とHUDをすべて非表示にします
   */
  function stop() {
    const wasActive = active;
    active = false;

    isDragging = false;
    activePointerId = null;
    fingerDragSpeed = 0;
    hamSpeed = 0;
    hamTurnRate = 0;
    phase = 'chase';
    pounceTimer = 0;

    // 3Dプロップ＆パーティクルを完全に非表示
    chaseGroup.visible = false;
    treatHolder.visible = false;
    haloGroup.visible = false;
    for (let i = 0; i < sparkles.length; i++) {
      sparkles[i].life = 0;
      sparkles[i].mesh.visible = false;
    }

    // HUDを非表示
    if (countPopTimer) {
      clearTimeout(countPopTimer);
      countPopTimer = null;
    }
    if (hudEl) {
      hudEl.classList.remove('open');
      hudEl.setAttribute('aria-hidden', 'true');
    }

    if (wasActive) {
      safeCall(onModeChange, false);
    }
  }

  function isActive() {
    return active;
  }

  // --------------------------------------------------------------------------
  // 5-7. タッチ / ドラッグ / タップ入力ハンドラ
  // --------------------------------------------------------------------------

  /**
   * ポインタ押下：タップだけでもその床地点へおやつがすーっと移動します
   */
  function onPointerDown(e) {
    if (!active || !e) return false;
    if (hudEl && e.target && typeof hudEl.contains === 'function' && hudEl.contains(e.target)) {
      return false;
    }

    const hit = raycastFloorPoint(e);
    if (!hit) return false;

    isDragging = true;
    activePointerId = e.pointerId !== undefined ? e.pointerId : null;
    targetX = hit.x;
    targetZ = hit.z;
    fingerDragSpeed = 0;
    lastPointerMoveMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    haloPulse = 1.0;

    // タップへの心地よい小さなフィードバック音
    safeCall(playTone, 680, 0.045, 'sine', 0.032, 0);
    return true;
  }

  /**
   * ポインタ移動：指の動きに合わせて3Dおやつを床面上で滑らかに誘導します
   */
  function onPointerMove(e) {
    if (!active || !isDragging || !e) return false;
    if (activePointerId !== null && e.pointerId !== undefined && e.pointerId !== activePointerId) {
      return false;
    }

    const hit = raycastFloorPoint(e);
    if (!hit) return false;

    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const dtMove = Math.max(0.008, (now - lastPointerMoveMs) / 1000);
    lastPointerMoveMs = now;

    const moveDist = Math.hypot(hit.x - targetX, hit.z - targetZ);
    const instSpeed = moveDist / dtMove;
    fingerDragSpeed = lerp(fingerDragSpeed, clamp(instSpeed, 0, 2.5), 0.45);

    targetX = hit.x;
    targetZ = hit.z;
    haloPulse = Math.max(haloPulse, 0.35);
    return true;
  }

  /**
   * ポインタ離脱：ドラッグ終了（おやつはその場にふわっと留まりハムスターが追いつけます）
   */
  function onPointerUp(e) {
    if (activePointerId !== null && e && e.pointerId !== undefined && e.pointerId !== activePointerId) {
      return false;
    }
    isDragging = false;
    activePointerId = null;
    fingerDragSpeed = 0;
    return active;
  }

  // --------------------------------------------------------------------------
  // 5-8. 毎フレーム更新: update(nowMs, dt, t, rig, location)
  // --------------------------------------------------------------------------

  /**
   * おやつ浮遊追従・ハムスター追いかけAI・飛びつきキャッチ演出を毎フレーム更新
   */
  function update(nowMs, dt, t, rig, location) {
    if (!active) return;

    const safeDt = clamp(safeNum(dt, 0.016), 0, 0.08);
    const safeT = safeNum(t, lastElapsedT + safeDt);
    const safeNow = safeNum(nowMs, safeT * 1000);
    lastElapsedT = safeT;

    if (typeof location === 'string' && location) {
      currentLocation = location;
    }
    if (rig && rig.basePos && Number.isFinite(rig.basePos.y)) {
      // floorYが未確定の環境でもモデルの足元高さに自然に合わせる
      currentFloorY = safeNum(currentFloorY, rig.basePos.y);
    }

    const bounds = getBoundsForLocation(currentLocation);
    // ロケーション切替時（meadow→roomなど）でも範囲内に収める
    targetX = clamp(targetX, bounds.xMin, bounds.xMax);
    targetZ = clamp(targetZ, bounds.zMin, bounds.zMax);
    hamX = clamp(hamX, bounds.xMin, bounds.xMax);
    hamZ = clamp(hamZ, bounds.zMin, bounds.zMax);

    // ドラッグ速度＆床ハロー波紋の自然減衰
    fingerDragSpeed *= Math.exp(-8.5 * safeDt);
    haloPulse = Math.max(0, haloPulse - safeDt * 2.2);

    // ------------------------------------------------------------------------
    // A) キャッチ＆もぐもぐフェーズ（pounce ~0.85秒）
    // ------------------------------------------------------------------------
    if (phase === 'pounce') {
      pounceTimer += safeDt;
      const leapU = clamp(pounceTimer / POUNCE_LEAP_TIME, 0, 1);

      // 飛びつき前半でハムスターがおやつの位置へぴょんっと着地
      const easeOut = 1 - Math.pow(1 - leapU, 2);
      hamX = clamp(lerp(pounceStartX, pounceEndX, easeOut), bounds.xMin, bounds.xMax);
      hamZ = clamp(lerp(pounceStartZ, pounceEndZ, easeOut), bounds.zMin, bounds.zMax);
      hamSpeed = lerp(hamSpeed, 0, Math.min(1, safeDt * 14));
      hamTurnRate = lerp(hamTurnRate, 0, Math.min(1, safeDt * 14));

      // おやつがハムスターのお口へすぽんっと吸い込まれて消える演出
      const eatShrink = clamp(1 - (pounceTimer / 0.28), 0, 1);
      if (eatShrink > 0.01) {
        treatHolder.visible = true;
        treatHolder.scale.setScalar(eatShrink * (1 + 0.18 * Math.sin(leapU * Math.PI)));
        treatHolder.position.set(
          lerp(pounceEndX, hamX, 0.5),
          lerp(currentFloorY + 0.028, pounceTreatStartY, eatShrink),
          lerp(pounceEndZ, hamZ, 0.5)
        );
        treatHolder.rotation.y += safeDt * 9.0;
      } else {
        treatHolder.visible = false;
      }

      // 床ハローをふわっと広げてフェードアウト
      const haloFade = clamp(1 - pounceTimer / 0.36, 0, 1);
      haloGroup.visible = haloFade > 0.01;
      if (haloGroup.visible) {
        const expand = 1 + (1 - haloFade) * 0.75;
        haloGroup.position.set(pounceEndX, currentFloorY + 0.0014, pounceEndZ);
        haloGroup.scale.set(expand, 1, expand);
        haloDiscMat.opacity = 0.24 * haloFade;
        haloRingMat.opacity = 0.78 * haloFade;
        beamMat.opacity = 0.13 * haloFade;
        rippleMat.opacity = 0.55 * haloFade;
        rippleRing.scale.setScalar(1 + (1 - haloFade) * 1.15);
      }

      // 飛びつき弾けキラキラの物理更新
      for (let i = 0; i < sparkles.length; i++) {
        const sp = sparkles[i];
        if (sp.life <= 0) {
          sp.mesh.visible = false;
          continue;
        }
        sp.life -= safeDt;
        if (sp.life <= 0) {
          sp.mesh.visible = false;
          continue;
        }
        sp.vy -= 0.18 * safeDt;
        sp.burstX += sp.vx * safeDt;
        sp.burstY = Math.max(currentFloorY + 0.003, sp.burstY + sp.vy * safeDt);
        sp.burstZ += sp.vz * safeDt;
        const lifeFrac = clamp(sp.life / sp.maxLife, 0, 1);
        sp.mesh.position.set(sp.burstX, sp.burstY, sp.burstZ);
        sp.mesh.rotation.y += safeDt * 8.0;
        sp.mesh.rotation.x += safeDt * 5.0;
        sp.mesh.scale.setScalar(0.35 + 1.05 * lifeFrac);
        sp.mat.opacity = 0.95 * lifeFrac;
      }

      // もぐもぐ中の可愛い咀嚼リズム音（2回ちいさくポクポク♪）
      if (munchTickCount === 0 && pounceTimer >= 0.36) {
        munchTickCount = 1;
        safeCall(playTone, 360, 0.035, 'triangle', 0.036, 0);
      } else if (munchTickCount === 1 && pounceTimer >= 0.56) {
        munchTickCount = 2;
        safeCall(playTone, 420, 0.035, 'triangle', 0.036, 0);
      }

      // ~0.85秒食べ終わったら、自動で次の新しい3Dおやつを出現させてシームレス継続！
      if (pounceTimer >= POUNCE_DURATION) {
        spawnNextTreatAtPlayfulOffset();
      }
      return;
    }

    // ------------------------------------------------------------------------
    // B) おやつ追いかけフェーズ（chase）
    // ------------------------------------------------------------------------
    treatAge += safeDt;

    // 1) 浮遊おやつを指先ターゲットへ滑らかにグライド追従
    const prevTX = treatX;
    const prevTZ = treatZ;
    const glideAlpha = 1 - Math.exp(-15.0 * safeDt);
    treatX = clamp(lerp(treatX, targetX, glideAlpha), bounds.xMin, bounds.xMax);
    treatZ = clamp(lerp(treatZ, targetZ, glideAlpha), bounds.zMin, bounds.zMax);

    if (safeDt > 0.0001) {
      treatVelX = lerp(treatVelX, (treatX - prevTX) / safeDt, 0.35);
      treatVelZ = lerp(treatVelZ, (treatZ - prevTZ) / safeDt, 0.35);
    }

    // 初回スポーン時は floorY + 0.036 から滑らかに floorY + 0.034 + bob へ移行
    const bob = Math.sin(treatAge * FLOAT_BOB_SPEED) * FLOAT_BOB_AMP;
    const initialBias = (INITIAL_TREAT_HEIGHT - FLOAT_BASE_HEIGHT) * Math.exp(-treatAge * 3.5);
    treatY = currentFloorY + FLOAT_BASE_HEIGHT + initialBias + bob;

    // ぽんっと出現するバウンススケール
    const spawnU = clamp(treatAge / 0.24, 0, 1);
    const spawnScale = spawnU < 1
      ? (spawnU * (1.16 - 0.16 * spawnU))
      : (1.0 + 0.035 * Math.sin(safeT * 5.2));

    treatHolder.visible = true;
    treatHolder.position.set(treatX, treatY, treatZ);
    treatHolder.scale.setScalar(spawnScale);
    treatHolder.rotation.y = safeT * 1.9;
    // 移動方向へふんわり傾く浮遊感
    treatHolder.rotation.z = clamp(-treatVelX * 1.35, -0.35, 0.35);
    treatHolder.rotation.x = clamp(treatVelZ * 1.35, -0.35, 0.35);

    // オーラの呼吸きらめき
    const auraPulse = 1.0 + 0.10 * Math.sin(safeT * 5.6);
    auraMesh.scale.setScalar(auraPulse);
    auraMat.opacity = 0.18 + 0.08 * Math.sin(safeT * 5.6);

    // 床面グローリングハローの更新（おやつ真下＋高さに応じたサイズ連動）
    const heightNorm = clamp((treatY - currentFloorY) / 0.044, 0.5, 1.3);
    const haloScale = (1.02 - 0.12 * (heightNorm - 0.8)) * spawnScale;
    haloGroup.visible = true;
    haloGroup.position.set(treatX, currentFloorY + 0.0014, treatZ);
    haloGroup.scale.set(haloScale, 1, haloScale);
    haloRing.rotation.z = safeT * 0.9;
    haloDiscMat.opacity = 0.22 + 0.06 * Math.sin(safeT * 4.4);
    haloRingMat.opacity = 0.68 + 0.18 * Math.sin(safeT * 5.0);
    beamMat.opacity = 0.11 + 0.05 * Math.sin(safeT * 4.4);

    if (haloPulse > 0.01) {
      const p = 1 - haloPulse;
      rippleRing.scale.setScalar(1.0 + p * 0.95);
      rippleMat.opacity = haloPulse * 0.62;
    } else {
      rippleRing.scale.setScalar(1.0);
      rippleMat.opacity = 0;
    }

    // おやつの周りをくるくる回る4粒の魔法キラキラ
    for (let i = 0; i < sparkles.length; i++) {
      const sp = sparkles[i];
      if (i < 4) {
        const a = sp.orbitAngle + safeT * 2.6;
        const r = 0.0175 + 0.0028 * Math.sin(safeT * 4.0 + i);
        const sy = treatY + Math.sin(safeT * 3.6 + i * 1.7) * 0.0075;
        sp.mesh.visible = spawnU > 0.25;
        sp.mesh.position.set(treatX + Math.cos(a) * r, sy, treatZ + Math.sin(a) * r);
        sp.mesh.rotation.y = safeT * 4.0 + i;
        sp.mesh.scale.setScalar((0.65 + 0.35 * Math.sin(safeT * 7.0 + i * 2.1)) * spawnScale);
        sp.mat.opacity = 0.72 + 0.22 * Math.sin(safeT * 6.0 + i);
      } else {
        sp.mesh.visible = false;
      }
    }

    // 2) ハムスターのおやつ追いかけAI
    const dx = treatX - hamX;
    const dz = treatZ - hamZ;
    const dist = Math.hypot(dx, dz);
    lastDist = dist;

    // おやつの方向へくるっと滑らかに振り向く
    if (dist > 0.004) {
      const desiredYaw = Math.atan2(dx, dz);
      const dYaw = normalizeAngle(desiredYaw - hamYaw);
      const turnStep = dYaw * Math.min(1, safeDt * 12.0);
      hamYaw = normalizeAngle(hamYaw + turnStep);
      hamTurnRate = lerp(hamTurnRate, clamp(dYaw, -1.2, 1.2), Math.min(1, safeDt * 10));
    } else {
      hamTurnRate = lerp(hamTurnRate, 0, Math.min(1, safeDt * 10));
    }

    // 元気にトコトコ全力ダッシュ！（speed ≈ 0.095 m/s）
    if (dist > 0.005) {
      const step = Math.min(dist, CHASE_SPEED * safeDt);
      hamX = clamp(hamX + (dx / dist) * step, bounds.xMin, bounds.xMax);
      hamZ = clamp(hamZ + (dz / dist) * step, bounds.zMin, bounds.zMax);
      const targetSpeed = clamp(dist / 0.028, 0.45, 1.0);
      hamSpeed = lerp(hamSpeed, targetSpeed, Math.min(1, safeDt * 12));

      // とことこ可愛い足音（控えめ音量）
      if (hamSpeed > 0.5 && safeNow - lastStepToneMs > 185) {
        lastStepToneMs = safeNow;
        safeCall(playTone, 240 + Math.random() * 65, 0.026, 'triangle', 0.018, 0);
      }
      // 追いかけワクワク感のキラキラ演出（ときどき）
      if (hamSpeed > 0.65 && safeNow - lastSparkleFxMs > 1450) {
        lastSparkleFxMs = safeNow;
        spawnFXAtWorld('✨', hamX, currentFloorY + 0.075, hamZ);
      }
    } else {
      hamSpeed = lerp(hamSpeed, 0, Math.min(1, safeDt * 10));
    }

    // 3) キャッチ判定（0.024m以内でキャッチ！指でビュンッと逃がしている最中は少しだけじらしOK）
    const nextDx = treatX - hamX;
    const nextDz = treatZ - hamZ;
    const nextDist = Math.hypot(nextDx, nextDz);
    lastDist = nextDist;

    const pullingAwayFast =
      isDragging &&
      fingerDragSpeed > FAST_DRAG_SPEED &&
      (targetX - treatX) * nextDx + (targetZ - treatZ) * nextDz > 0.00015;

    const reachedCatch =
      treatAge > 0.14 &&
      ((nextDist <= CATCH_RADIUS && !pullingAwayFast) || nextDist <= FORCE_CATCH_RADIUS);

    if (reachedCatch) {
      const caughtDef = TREAT_DEFS[treatIndex] || TREAT_DEFS[0];
      catchCount += 1;
      phase = 'pounce';
      pounceTimer = 0;
      munchTickCount = 0;

      pounceStartX = hamX;
      pounceStartZ = hamZ;
      pounceEndX = clamp(treatX, bounds.xMin, bounds.xMax);
      pounceEndZ = clamp(treatZ, bounds.zMin, bounds.zMax);
      pounceTreatStartY = treatY;

      // HUDカウント更新＆ぽよんポップ演出
      updateHUDCounter(true);

      // 3Dキラキラ弾け＆2Dハッピーエフェクト＆チャイム＆セリフ
      triggerSparkleBurst(treatX, treatY, treatZ);
      safeCall(playChime, [523, 659, 784, 1046], 0.05);
      safeCall(spawnBurstFX, caughtDef.emoji, 4);
      safeCall(spawnBurstFX, '💖', 4);
      spawnFXAtWorld('✨', treatX, treatY + 0.025, treatZ);

      const milestoneMsg = MILESTONE_LINES[catchCount];
      if (milestoneMsg) {
        safeCall(say, milestoneMsg, 2600);
      } else {
        const linePool = caughtDef.catchLines;
        const picked = linePool[(catchCount - 1) % linePool.length];
        safeCall(say, picked, 2100);
      }

      // 報酬・進捗コールバック通知
      safeCall(onCatch, {
        count: catchCount,
        coins: REWARD_COINS,
        exp: REWARD_EXP,
        treatName: caughtDef.name,
      });
    }
  }

  // --------------------------------------------------------------------------
  // 5-9. ハムスター3Dアニメーション姿勢出力: getPose(t, rig, floorY)
  // --------------------------------------------------------------------------

  /**
   * 出力ポーズの全数値を有限値に安全化（NaN・極端値を完全防止）
   */
  function sanitizePose(pose, fallbackFloorY) {
    return {
      bodyX: safeNum(pose.bodyX, 0),
      bodyY: safeNum(pose.bodyY, fallbackFloorY),
      bodyZ: safeNum(pose.bodyZ, 0),
      bodyRotX: safeNum(pose.bodyRotX, 0),
      bodyRotY: safeNum(pose.bodyRotY, 0),
      bodyRotZ: safeNum(pose.bodyRotZ, 0),
      bodyScaleX: clamp(safeNum(pose.bodyScaleX, 1), 0.4, 1.5),
      bodyScaleY: clamp(safeNum(pose.bodyScaleY, 1), 0.4, 1.5),
      bodyScaleZ: clamp(safeNum(pose.bodyScaleZ, 1), 0.4, 1.5),
      headPitch: safeNum(pose.headPitch, 0),
      headRoll: safeNum(pose.headRoll, 0),
      headYaw: safeNum(pose.headYaw, 0),
      headRoundCompY: clamp(safeNum(pose.headRoundCompY, 1), 0.75, 1.3),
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
      showFork: false,
    };
  }

  /**
   * game.html 標準フォーマットの3Dポーズを返す（非アクティブ時は null）
   */
  function getPose(t, rig, floorYArg = currentFloorY) {
    if (!active) return null;

    const safeT = safeNum(t, lastElapsedT);
    const fy = Number.isFinite(floorYArg) ? floorYArg : currentFloorY;
    currentFloorY = fy;
    const baseY = (rig && rig.basePos && Number.isFinite(rig.basePos.y)) ? rig.basePos.y : fy;

    // ------------------------------------------------------------------------
    // 1) キャッチ＆もぐもぐ姿勢（pounce: 前半0.30秒ぴょんっと飛びつき → 後半0.55秒ニコニコ咀嚼！）
    // ------------------------------------------------------------------------
    if (phase === 'pounce') {
      if (pounceTimer < POUNCE_LEAP_TIME) {
        const u = clamp(pounceTimer / POUNCE_LEAP_TIME, 0, 1);
        const arc = Math.sin(u * Math.PI);

        return sanitizePose({
          bodyX: hamX,
          bodyY: baseY + 0.028 * arc,
          bodyZ: hamZ,
          bodyRotX: lerp(0.24, -0.10, u),
          bodyRotY: hamYaw,
          bodyRotZ: 0.06 * Math.sin(u * Math.PI * 2),
          bodyScaleX: 1.0 - 0.08 * arc,
          bodyScaleY: 1.0 + 0.13 * arc,
          bodyScaleZ: 1.0 - 0.05 * arc,
          headPitch: lerp(-0.18, 0.05, u),
          headRoll: 0.08 * Math.sin(u * Math.PI),
          headYaw: 0,
          headRoundCompY: 1.0,
          // 両手をパッと前に広げておやつをぱくっとキャッチ！
          armRX: lerp(-0.42, -0.26, u) + 0.36 * arc,
          armRY: lerp(0.20, 0.72, u),
          armRZ: lerp(-0.48, -0.34, u) - 1.10 * arc,
          armLX: lerp(-0.42, -0.26, u) + 0.36 * arc,
          armLY: lerp(-0.20, -0.72, u),
          armLZ: lerp(0.48, 0.34, u) + 1.10 * arc,
          footRX: 0.56 * arc,
          footLX: -0.56 * arc,
          targetOpen: 0.90 * (1 - 0.62 * u),
          targetPuff: lerp(0.12, 0.48, u),
          hug: 0.68 * u,
          squint: lerp(0.18, 0.75, u),
          noseTwitch: 0.42 * Math.sin(safeT * 26.0),
          showFork: false,
        }, baseY);
      }

      // 後半：満面のニコニコ笑顔（squint = 0.75）でおやつを幸せもぐもぐ！
      const m = clamp((pounceTimer - POUNCE_LEAP_TIME) / (POUNCE_DURATION - POUNCE_LEAP_TIME), 0, 1);
      const chew = Math.sin(safeT * 36.0) * 0.5 + 0.5;
      const happyHop = Math.abs(Math.sin(m * Math.PI * 2.0)) * (1 - m * 0.35);
      const pawWiggle = Math.sin(safeT * 26.0);

      return sanitizePose({
        bodyX: hamX,
        bodyY: baseY + 0.0065 * happyHop,
        bodyZ: hamZ,
        bodyRotX: 0.11 + 0.03 * chew,
        bodyRotY: hamYaw,
        bodyRotZ: 0.09 * Math.sin(safeT * 10.5),
        bodyScaleX: 1.03 + 0.02 * (1 - happyHop),
        bodyScaleY: 0.95 + 0.06 * happyHop,
        bodyScaleZ: 1.02,
        headPitch: 0.07 + 0.06 * chew,
        headRoll: 0.13 * Math.sin(safeT * 9.5),
        headYaw: 0.05 * Math.sin(safeT * 7.0),
        headRoundCompY: 1.04,
        // お手々を口元へ寄せてハムハム抱え食い！
        armRX: -0.26 + 0.09 * pawWiggle,
        armRY: 0.76,
        armRZ: -0.34,
        armLX: -0.26 - 0.09 * pawWiggle,
        armLY: -0.76,
        armLZ: 0.34,
        footRX: 0.18 * Math.sin(safeT * 12.0),
        footLX: -0.18 * Math.sin(safeT * 12.0),
        targetOpen: 0.10 + 0.44 * chew,
        targetPuff: 0.54 + 0.20 * Math.sin(m * Math.PI),
        hug: 0.72,
        squint: 0.75,
        noseTwitch: 0.55 * Math.sin(safeT * 32.0),
        showFork: false,
      }, baseY);
    }

    // ------------------------------------------------------------------------
    // 2) 元気に追いかけダッシュ姿勢（chase）
    // ------------------------------------------------------------------------
    const run = clamp(hamSpeed, 0, 1);
    const stride = Math.sin(safeT * 24.0);
    const runBounce = Math.abs(Math.cos(safeT * 24.0));
    const nearFactor = clamp(1 - lastDist / 0.068, 0, 1);
    const idleWiggle = Math.sin(safeT * 5.2) * (1 - run);

    return sanitizePose({
      bodyX: hamX,
      bodyY: baseY + 0.0056 * runBounce * run + 0.0014 * Math.abs(idleWiggle),
      bodyZ: hamZ,
      bodyRotX: 0.21 * run - 0.04 * nearFactor,
      bodyRotY: hamYaw,
      bodyRotZ: 0.09 * stride * run + 0.04 * idleWiggle,
      bodyScaleX: 1.0 + 0.03 * (1 - runBounce) * run,
      bodyScaleY: 1.0 + 0.055 * runBounce * run - 0.03 * (1 - runBounce) * run,
      bodyScaleZ: 1.0 + 0.02 * runBounce * run,
      // 浮かぶおやつをキラキラ見上げながら走る！
      headPitch: -0.14 - 0.05 * nearFactor + 0.035 * runBounce * run,
      headRoll: 0.08 * stride * run + 0.06 * idleWiggle,
      headYaw: clamp(hamTurnRate * 0.28, -0.28, 0.28),
      headRoundCompY: 1.0,
      // てちてち全力パンプ＆おやつに近づくとお手々をワクワク伸ばす！
      armRX: -0.56 + 0.76 * stride * run - 0.20 * nearFactor,
      armRY: 0.14 + 0.18 * nearFactor,
      armRZ: -0.25 - 0.26 * nearFactor,
      armLX: -0.56 - 0.76 * stride * run - 0.20 * nearFactor,
      armLY: -0.14 - 0.18 * nearFactor,
      armLZ: 0.25 + 0.26 * nearFactor,
      footRX: 0.86 * stride * run,
      footLX: -0.86 * stride * run,
      // 近づくほど「あーん！」とワクワクお口が大きく開く！
      targetOpen: 0.36 + 0.26 * run + 0.22 * nearFactor + 0.07 * runBounce,
      targetPuff: 0.08 + 0.06 * nearFactor,
      hug: 0,
      squint: 0.08 + 0.10 * runBounce * run,
      noseTwitch: 0.45 * Math.sin(safeT * 22.0),
      showFork: false,
    }, baseY);
  }

  // --------------------------------------------------------------------------
  // 5-10. 公開API返却
  // --------------------------------------------------------------------------
  return {
    start,
    stop,
    isActive,
    onPointerDown,
    onPointerMove,
    onPointerUp,
    update,
    getPose,
  };
}
