/**
 * @fileoverview 3D 季節＆お天気システム（桜吹雪・雨・雪・流れ星・晴れ・季節おまかせ）
 *
 * Three.js ひつじハムスター生活ゲーム（game.html）向けの軽量モバイル WebGL 対応
 * パーティクル演出モジュールです。
 *
 * 【空間座標系・レイアウト仕様（game.html / js/outing.js 準拠）】
 * - お部屋（'room'）の奥壁     : z = -0.145（前面 z ≈ -0.139）
 * - お部屋の窓（ガラス面）     : 中心 (0, 0.195, -0.138)、サイズ 0.145 × 0.118（窓枠前面 z ≈ -0.129）
 * - ハムスターの立ち位置       : (0, 0.003, 0) 付近（身長約 0.12m、顔・お鼻は z ≈ +0.038 付近）
 *   → ハムスターのお顔・お鼻の正面（|x| < 0.06, y ∈ [0.02, 0.145], z > -0.045）を避け、
 *     窓の前後や左右の余白を彩るようにフレーミングします。
 * - お出かけ先（'meadow' / 'cafe'）の屋外空間:
 *   x ∈ [-0.28, +0.28], y ∈ [0.02, 0.34], z ∈ [-0.20, +0.12]
 *   （※ 'cafe' は奥壁 z = -0.148 の手前側 z >= -0.134 に収めて壁裏への隠れを防止）
 *
 * 【パフォーマンス設計】
 * - すべてのジオメトリ・マテリアル・パーティクル状態配列を初期化時に事前確保（プーリング）
 * - update() 内ではオブジェクト・Vector3・配列の新規確保を一切行わない（ゼロアロケーション）
 * - 同時描画パーティクル数は最大 62 個（屋外の雨：雨粒 48 + 水はね輪 14）に抑制し、
 *   すべてのメッシュで castShadow / receiveShadow を無効化してモバイル WebGL でも軽快に動作
 * - Math.pow の負数呼び出しを一切使用せず、乗算・三角関数のみで安全に補間
 */

import * as THREE from 'three';

// ============================================================================
// 1. お天気モード定義カタログ（UI セレクター・保存値・説明文）
// ============================================================================

/**
 * UI で選択可能な季節＆お天気モード一覧。
 * 各エントリは game.html / js/outing.js / js/photo.js のカタログ規約（id, emoji, name, label, desc）に準拠。
 * @type {Array<{id: string, emoji: string, name: string, label: string, desc: string}>}
 */
export const WEATHER_MODES = [
  {
    id: 'auto',
    emoji: '🗓️',
    name: '季節おまかせ',
    label: '🗓️ 季節おまかせ',
    desc: '今の季節に合わせるよ',
  },
  {
    id: 'clear',
    emoji: '☀️',
    name: 'ぽかぽか晴れ',
    label: '☀️ ぽかぽか晴れ',
    desc: 'やわらかい日差し♪',
  },
  {
    id: 'sakura',
    emoji: '🌸',
    name: 'さくら吹雪',
    label: '🌸 さくら吹雪',
    desc: 'ひらひらピンクの花びら',
  },
  {
    id: 'rain',
    emoji: '☔',
    name: 'しとしと雨',
    label: '☔ しとしと雨',
    desc: 'おうちでまったり雨の日',
  },
  {
    id: 'snow',
    emoji: '❄️',
    name: 'ふわふわ雪',
    label: '❄️ ふわふわ雪',
    desc: 'きらきら白い雪の結晶',
  },
  {
    id: 'starfall',
    emoji: '🌠',
    name: 'ながれ星',
    label: '🌠 ながれ星',
    desc: 'お願いごとしよう！',
  },
];

/** 有効なお天気モードID集合（バリデーション用） */
const VALID_MODES = new Set(['auto', 'clear', 'sakura', 'rain', 'snow', 'starfall']);

/** 有効なロケーションID集合 */
const VALID_LOCATIONS = new Set(['room', 'meadow', 'cafe']);

// ============================================================================
// 2. 季節カレンダー判定（月ごとのおすすめお天気）
// ============================================================================

/**
 * 指定された日付（デフォルトは現在日時）の月から、季節に合ったお天気IDを返します。
 *
 * - 3〜5月（春）     : `'sakura'`   （さくら吹雪）
 * - 6月（梅雨）      : `'rain'`     （しとしと雨）
 * - 7〜8月（夏）     : `'starfall'` （ながれ星・七夕＆夏の星空）
 * - 9〜11月（秋）    : `'clear'`    （ぽかぽか秋晴れ）
 * - 12〜2月（冬）    : `'snow'`     （ふわふわ雪）
 *
 * @param {Date|string|number} [date=new Date()] 判定対象の日時
 * @returns {'sakura'|'rain'|'starfall'|'clear'|'snow'} 解決された具体的なお天気ID
 */
export function resolveSeasonalWeather(date = new Date()) {
  let d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) {
    d = new Date();
  }
  const month = d.getMonth() + 1; // 1 〜 12

  if (month >= 3 && month <= 5) return 'sakura';
  if (month === 6) return 'rain';
  if (month === 7 || month === 8) return 'starfall';
  if (month >= 9 && month <= 11) return 'clear';
  return 'snow'; // 12月, 1月, 2月
}

// ============================================================================
// 3. お部屋の窓・屋外エリア・ハムスターお鼻回避の定数＆ヘルパー
// ============================================================================

/** お部屋・窓・屋外の基準座標定数（game.html / outing.js と厳密一致） */
const ROOM_WINDOW = Object.freeze({
  centerX: 0.0,
  centerY: 0.195,
  paneZ: -0.138,
  width: 0.145,
  height: 0.118,
  minX: -0.0725,
  maxX: 0.0725,
  minY: 0.136,
  maxY: 0.254,
  // 窓枠前面（z ≈ -0.129）のすぐ手前側に浮かせて Z ファイティングを防止
  frontZMin: -0.124,
  frontZMax: -0.078,
});

/** 屋外（meadow / cafe）の基準ボリューム */
const OUTDOOR_BOUNDS = Object.freeze({
  minX: -0.28,
  maxX: 0.28,
  minY: 0.02,
  maxY: 0.34,
  minZMeadow: -0.20,
  minZCafe: -0.134, // カフェ奥壁 (z = -0.148) の手前に収める安全マージン
  maxZ: 0.12,
});

/** プール粒子数の設定（どの天候でも同時描画 65 個以内に収める軽量設計） */
const POOL_COUNTS = Object.freeze({
  sakura: 36,       // 桜の花びら
  rain: 48,         // 雨粒のしずく線
  rainSplash: 14,   // 屋外専用の床の水はねリング（48 + 14 = 62 <= 65）
  snow: 44,         // 雪の結晶
  sparkles: 24,     // きらめく金色の光の粒（流れ星＆ぽかぽか晴れで共有）
  shootingStars: 3, // 上空を横切る流れ星（3本）
  sunbeams: 3,      // ぽかぽか晴れのやわらかな光の帯（3本）
});

/** 各天候の環境カラーティント＆ライト倍率（夜モードを潰さない控えめ調整） */
const ATMOSPHERE_TINTS = Object.freeze({
  clear: null,
  sakura: Object.freeze({
    room: Object.freeze({ bgTintHex: 0xf9e6ec, keyMult: 1.02 }),
    outdoor: Object.freeze({ bgTintHex: 0xfce1ea, keyMult: 1.03 }),
  }),
  rain: Object.freeze({
    room: Object.freeze({ bgTintHex: 0xc2d0dc, keyMult: 0.88 }),
    outdoor: Object.freeze({ bgTintHex: 0xa9bfcf, keyMult: 0.84 }),
  }),
  snow: Object.freeze({
    room: Object.freeze({ bgTintHex: 0xdfeaf5, keyMult: 0.96 }),
    outdoor: Object.freeze({ bgTintHex: 0xd3e5f6, keyMult: 0.95 }),
  }),
  starfall: Object.freeze({
    room: Object.freeze({ bgTintHex: 0x6c74a4, keyMult: 0.90 }),
    outdoor: Object.freeze({ bgTintHex: 0x566094, keyMult: 0.88 }),
  }),
});

/** 乱数ユーティリティ [min, max) */
function randRange(min, max) {
  return min + Math.random() * (max - min);
}

/** 範囲クランプ */
function clamp(v, lo, hi) {
  return v < lo ? lo : (v > hi ? hi : v);
}

/** ロケーション文字列を正規化 */
function normalizeLocation(loc) {
  return VALID_LOCATIONS.has(loc) ? loc : 'room';
}

/**
 * ハムスターの顔・お鼻の正面（カメラとの視線上）を塞いでいないか判定します。
 * ハムスターは (0, 0.003, 0) 付近・高さ 0.12m に立っているため、
 * お鼻周辺の円柱ゾーンに入っている場合は true を返します。
 *
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @param {boolean} isRoom お部屋内ならやや広めに保護
 * @returns {boolean}
 */
function isNearHamsterNose(x, y, z, isRoom) {
  const halfX = isRoom ? 0.068 : 0.052;
  const minZ = isRoom ? -0.052 : -0.025;
  const maxZ = isRoom ? 0.095 : 0.095;
  return Math.abs(x) < halfX && y > 0.01 && y < 0.148 && z > minZ && z < maxZ;
}

/**
 * 座標がハムスターのお鼻正面に入ってしまった場合、左右へそっと寄せて
 * キャラクターの可愛らしい表情が常にクリアに見えるように調整します。
 *
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @param {boolean} isRoom
 * @param {number} fallbackSign 左右どちらに逃がすかの符号 (+1 or -1)
 * @returns {number} 調整後の X 座標
 */
function nudgeAwayFromNoseX(x, y, z, isRoom, fallbackSign) {
  if (!isNearHamsterNose(x, y, z, isRoom)) return x;
  const minClear = isRoom ? 0.074 : 0.058;
  const sign = x === 0 ? (fallbackSign >= 0 ? 1 : -1) : (x > 0 ? 1 : -1);
  return sign * (minClear + Math.abs(x) * 0.35);
}

// ============================================================================
// 4. 軽量ローポリ 3D ジオメトリ生成（すべて事前生成してプール共有）
// ============================================================================

/**
 * 桜の花びら用カスタムローポリ BufferGeometry（9頂点・8三角形）。
 * 先端に桜特有の可愛らしいV字の切れ込みがあり、中央がわずかに反った
 * 立体カーブ形状のため、ひらひら回転するたびに光をやわらかく受け止めます。
 *
 * @returns {THREE.BufferGeometry}
 */
function createSakuraPetalGeometry() {
  const geo = new THREE.BufferGeometry();

  // カップ状にわずかに反った桜の花びら座標（幅約 8.8mm、長さ約 11.4mm）
  const positions = new Float32Array([
    // 0: 中心（わずかに奥へ凹ませて立体感を出す）
    0.0,     0.0,    -0.0007,
    // 1〜8: 反時計回りの外周輪郭
    0.0,    -0.0058,  0.0004, // 1: 根元
    0.0036, -0.0024,  0.0007, // 2: 右下
    0.0044,  0.0024,  0.0010, // 3: 右上
    0.0022,  0.0056,  0.0008, // 4: 右先端の丸み
    0.0,     0.0034,  0.0003, // 5: 桜の花びら先端の切れ込み（V字ノッチ）
   -0.0022,  0.0056,  0.0008, // 6: 左先端の丸み
   -0.0044,  0.0024,  0.0010, // 7: 左上
   -0.0036, -0.0024,  0.0007, // 8: 左下
  ]);

  const indices = [
    0, 1, 2,
    0, 2, 3,
    0, 3, 4,
    0, 4, 5,
    0, 5, 6,
    0, 6, 7,
    0, 7, 8,
    0, 8, 1,
  ];

  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

/**
 * 雪の結晶用カスタムローポリ 3D 六芒星 BufferGeometry（14頂点・24三角形）。
 * 表裏にわずかな厚みを持たせた立体星形のため、カメラを回して真横から見ても
 * 消えずにきらきらと可愛らしく輝きます。
 *
 * @returns {THREE.BufferGeometry}
 */
function createSnowflakeGeometry() {
  const geo = new THREE.BufferGeometry();
  const outerR = 0.0044;
  const innerR = 0.0019;
  const depthZ = 0.00075;

  // 頂点 0: 前面中心, 頂点 1: 背面中心, 頂点 2〜13: 12角交互の六芒星リム
  const positions = new Float32Array(14 * 3);
  positions[0] = 0; positions[1] = 0; positions[2] = depthZ;
  positions[3] = 0; positions[4] = 0; positions[5] = -depthZ;

  for (let i = 0; i < 12; i++) {
    const angle = (i * Math.PI) / 6; // 30度刻み
    const r = (i % 2 === 0) ? outerR : innerR;
    const base = (2 + i) * 3;
    positions[base]     = Math.cos(angle) * r;
    positions[base + 1] = Math.sin(angle) * r;
    positions[base + 2] = 0;
  }

  const indices = [];
  for (let i = 0; i < 12; i++) {
    const curr = 2 + i;
    const next = 2 + ((i + 1) % 12);
    // 前面 (+Z)
    indices.push(0, curr, next);
    // 背面 (-Z)
    indices.push(1, next, curr);
  }

  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

/**
 * 流れ星の尾（彗星テール）用ジオメトリ。
 * ローカル原点 (0,0,0) に星頭と接続する太い側を置き、
 * ローカル +Y 方向へ細く伸びるように事前オフセットします。
 * （移動速度ベクトル (vx, vy) に対して rotation.z = Math.atan2(vx, -vy) とすると
 *   常に進行方向の真後ろへ綺麗に尾を引きます）
 *
 * @param {number} radius 根元半径
 * @param {number} length 尾の長さ
 * @returns {THREE.ConeGeometry}
 */
function createShootingStarTailGeometry(radius, length) {
  const geo = new THREE.ConeGeometry(radius, length, 4, 1, true);
  // ConeGeometry のデフォルトは底面 y = -length/2、頂点 y = +length/2。
  // +length/2 ずらすことで底面が原点 (0,0,0)、尖端が +Y 方向（後方）になる。
  geo.translate(0, length * 0.5, 0);
  geo.computeBoundingSphere();
  return geo;
}

// ============================================================================
// 5. ハムスターの可愛らしいお天気セリフ辞書
// ============================================================================

/**
 * 具体的なお天気IDごとの日本語セリフテンプレート（各3種・順繰り＋多様性あり）。
 * 関数受け取りの displayName が空の場合は「ひつじハム」にフォールバックします。
 */
const WEATHER_REMARK_BUILDERS = Object.freeze({
  clear: [
    (name) => `☀️ ぽかぽかいいお天気〜！${name}、おひさまでうとうとしちゃいそう♪`,
    (name) => `☀️ やわらかい日差しが気持ちいいね！${name}とおさんぽしたくなっちゃう♪`,
    (name) => `☀️ きらきらおひさま日和だよ！${name}のほっぺもぽかぽか〜♡`,
  ],
  sakura: [
    (name) => `🌸 わぁっ、さくらの花びら！${name}のお耳にひらひら乗っちゃった〜♪`,
    (name) => `🌸 ピンクのさくら吹雪きれい〜！${name}、お花見スイーツ食べたいなっ`,
    (name) => `🌸 ふわ〜春のかぜだぁ！${name}といっしょに花びらキャッチしよっ♪`,
  ],
  rain: [
    (name) => `☔ しとしと雨の音って落ち着くね…${name}とおうちでまったりしよ〜♪`,
    (name) => `☔ 窓のそと、ぽつぽつ雨だよ！${name}はぬれないから安心だねっ`,
    (name) => `☔ 雨の日のおやつタイム最高〜！${name}とあたたかいお茶のみたいな♪`,
  ],
  snow: [
    (name) => `❄️ わぁ〜ふわふわ雪だぁ！${name}のもこもこフードとおそろいみたい♪`,
    (name) => `❄️ きらきら白い雪の結晶！${name}、お鼻がひんやりしちゃった〜`,
    (name) => `❄️ 雪の日はぬくぬくがいちばん！${name}とぎゅーってあたたまろ♪`,
  ],
  starfall: [
    (name) => `🌠 ながれ星みつけたよ！${name}、おいしいおやつがいっぱい届きますようにっ♪`,
    (name) => `🌠 わぁ、お空がきらきらしてる〜！${name}といっしょにお願いごとしよっ`,
    (name) => `🌠 流れ星さん見えたかな？${name}、ずっときみと仲よしでいられますように♪`,
  ],
});

// ============================================================================
// 6. 3D 季節＆お天気システム本体（createWeatherSystem）
// ============================================================================

/**
 * 3D 季節＆お天気システムを構築し、`scene` に専用の `weatherGroup` を追加します。
 *
 * @param {THREE.Scene} scene Three.js シーンオブジェクト
 * @returns {{
 *   weatherGroup: THREE.Group,
 *   setWeather: (mode: string) => void,
 *   getMode: () => string,
 *   getResolvedWeather: () => string,
 *   update: (dt: number, t: number, location?: string) => void,
 *   getAtmosphereTint: (location?: string) => ({ bgTintHex: number, keyMult: number } | null),
 *   getWeatherRemark: (displayName?: string) => string,
 *   dispose: () => void,
 * }}
 */
export function createWeatherSystem(scene) {
  // ルートグループ（すべての季節エフェクトをひとまとめに管理）
  const weatherGroup = new THREE.Group();
  weatherGroup.name = 'SeasonalWeatherGroup';
  if (scene && typeof scene.add === 'function') {
    scene.add(weatherGroup);
  }

  // 現在の状態（モード選択値・解決済みお天気・ロケーション）
  let selectedMode = 'auto';
  let resolvedWeather = resolveSeasonalWeather(new Date());
  let currentLocation = 'room';

  // セリフの連続重複を防ぐカーソル
  const remarkCursor = {
    clear: 0,
    sakura: 0,
    rain: 0,
    snow: 0,
    starfall: 0,
  };

  // 破棄用リスト（ジオメトリ・マテリアルを一元管理）
  const disposableGeometries = [];
  const disposableMaterials = [];

  function trackGeo(geo) {
    disposableGeometries.push(geo);
    return geo;
  }

  function trackMat(mat) {
    disposableMaterials.push(mat);
    return mat;
  }

  // ==========================================================================
  // 6-1. 桜吹雪プール（~36 枚のやわらかいピンクの立体花びら）
  // ==========================================================================
  const sakuraGroup = new THREE.Group();
  sakuraGroup.name = 'WeatherSakuraGroup';
  weatherGroup.add(sakuraGroup);

  const sakuraGeo = trackGeo(createSakuraPetalGeometry());
  // 夕方や夜でもくすまず可愛く見えるよう、ほんのり emissive を添えた 3 色のパステルピンク
  const sakuraMats = [
    trackMat(new THREE.MeshStandardMaterial({
      color: 0xffc2d4,
      emissive: 0xff99b8,
      emissiveIntensity: 0.28,
      roughness: 0.52,
      metalness: 0.0,
      transparent: true,
      opacity: 0.90,
      side: THREE.DoubleSide,
      depthWrite: false,
    })),
    trackMat(new THREE.MeshStandardMaterial({
      color: 0xffdce8,
      emissive: 0xffb8cf,
      emissiveIntensity: 0.26,
      roughness: 0.50,
      metalness: 0.0,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
      depthWrite: false,
    })),
    trackMat(new THREE.MeshStandardMaterial({
      color: 0xffa6c4,
      emissive: 0xf47fa6,
      emissiveIntensity: 0.24,
      roughness: 0.56,
      metalness: 0.0,
      transparent: true,
      opacity: 0.86,
      side: THREE.DoubleSide,
      depthWrite: false,
    })),
  ];

  const sakuraPool = [];
  for (let i = 0; i < POOL_COUNTS.sakura; i++) {
    const mesh = new THREE.Mesh(sakuraGeo, sakuraMats[i % sakuraMats.length]);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    sakuraGroup.add(mesh);
    sakuraPool.push({
      mesh,
      // お部屋内では約55%を窓周辺ゾーン、約45%を左右エッジフレーミングゾーンに割り当て
      roomZone: i < 20 ? 'window' : 'edge',
      sideSign: (i % 2 === 0) ? 1 : -1,
      x: 0,
      y: 0,
      z: 0,
      vy: -0.045,
      driftX: 0.015,
      swayAmp: 0.016,
      swayFreq: 1.5,
      swayZ: 0.008,
      phase: randRange(0, Math.PI * 2),
      rotX: randRange(0, Math.PI * 2),
      rotY: randRange(0, Math.PI * 2),
      rotZ: randRange(0, Math.PI * 2),
      spinX: randRange(1.0, 2.2),
      spinY: randRange(0.8, 1.8),
      spinZ: randRange(-1.4, 1.4),
      baseScale: randRange(0.76, 1.24),
      minY: 0.015,
      maxY: 0.28,
    });
  }

  /**
   * 桜の花びら 1 枚を指定ロケーションに合わせて配置・再スポーンします。
   * @param {object} p パーティクル状態
   * @param {string} loc ロケーションID
   * @param {boolean} initialSpread 初回展開時は高さ全体に散らす
   */
  function spawnSakuraPetal(p, loc, initialSpread) {
    const isRoom = loc === 'room';
    p.phase = randRange(0, Math.PI * 2);
    p.vy = -randRange(0.034, 0.056);
    p.driftX = randRange(0.010, 0.022); // 穏やかな春のそよ風（右方向へわずかに流す）
    p.swayAmp = randRange(0.012, 0.026);
    p.swayFreq = randRange(1.15, 2.10);
    p.swayZ = isRoom ? randRange(0.003, 0.007) : randRange(0.008, 0.018);
    p.spinX = randRange(0.9, 2.2) * (Math.random() < 0.5 ? 1 : -1);
    p.spinY = randRange(0.7, 1.7) * (Math.random() < 0.5 ? 1 : -1);
    p.spinZ = randRange(0.6, 1.6) * (Math.random() < 0.5 ? 1 : -1);
    p.baseScale = isRoom ? randRange(0.72, 1.08) : randRange(0.85, 1.28);

    if (isRoom) {
      if (p.roomZone === 'window') {
        // 窓の前〜少し手前をひらひら舞う花びら
        p.minY = 0.122;
        p.maxY = 0.272;
        p.x = randRange(-0.095, 0.088);
        p.y = initialSpread ? randRange(p.minY, p.maxY) : randRange(p.maxY - 0.020, p.maxY);
        p.z = randRange(ROOM_WINDOW.frontZMin, ROOM_WINDOW.frontZMax);
      } else {
        // お部屋の左右フレーム側を舞い、ハムスターの正面を避ける
        p.minY = 0.018;
        p.maxY = 0.268;
        const side = p.sideSign;
        p.x = side * randRange(0.086, 0.205);
        p.y = initialSpread ? randRange(p.minY, p.maxY) : randRange(p.maxY - 0.028, p.maxY);
        p.z = randRange(-0.115, 0.048);
        p.x = nudgeAwayFromNoseX(p.x, p.y, p.z, true, side);
      }
    } else {
      // 屋外（meadow / cafe）はステージ全体へ広く展開
      const minZ = loc === 'cafe' ? OUTDOOR_BOUNDS.minZCafe : OUTDOOR_BOUNDS.minZMeadow;
      p.minY = OUTDOOR_BOUNDS.minY;
      p.maxY = OUTDOOR_BOUNDS.maxY;
      p.x = randRange(OUTDOOR_BOUNDS.minX, OUTDOOR_BOUNDS.maxX);
      p.y = initialSpread ? randRange(p.minY, p.maxY) : randRange(p.maxY - 0.035, p.maxY);
      p.z = randRange(minZ, OUTDOOR_BOUNDS.maxZ);
      p.x = nudgeAwayFromNoseX(p.x, p.y, p.z, false, p.sideSign);
    }

    p.mesh.position.set(p.x, p.y, p.z);
    p.mesh.rotation.set(p.rotX, p.rotY, p.rotZ);
    p.mesh.scale.setScalar(p.baseScale);
  }

  // ==========================================================================
  // 6-2. しとしと雨プール（~48 本の細長いシアンブルーの雨筋 ＋ 屋外用 水はね輪 14 個）
  // ==========================================================================
  const rainGroup = new THREE.Group();
  rainGroup.name = 'WeatherRainGroup';
  weatherGroup.add(rainGroup);

  // 4角形の極細テーパード円柱（角度が変わっても細く透き通った雨筋として視認しやすい）
  const rainGeo = trackGeo(new THREE.CylinderGeometry(0.00032, 0.00072, 0.022, 4, 1, false));
  const rainMats = [
    trackMat(new THREE.MeshBasicMaterial({
      color: 0xaee4ff,
      transparent: true,
      opacity: 0.54,
      depthWrite: false,
    })),
    trackMat(new THREE.MeshBasicMaterial({
      color: 0xc8eeff,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
    })),
  ];

  const rainPool = [];
  for (let i = 0; i < POOL_COUNTS.rain; i++) {
    const mesh = new THREE.Mesh(rainGeo, rainMats[i % rainMats.length]);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    rainGroup.add(mesh);
    rainPool.push({
      mesh,
      // お部屋内では 75% を窓ガラス越しゾーン、25% を外側マージンに配置して室内を濡らさない
      roomZone: i < 36 ? 'window' : 'edge',
      sideSign: (i % 2 === 0) ? 1 : -1,
      x: 0,
      y: 0,
      z: 0,
      vx: -0.072,
      vy: -0.48,
      scaleY: 1.0,
      scaleXZ: 1.0,
      minY: 0.005,
      maxY: 0.34,
      minX: -0.28,
      maxX: 0.28,
    });
  }

  // 屋外専用の床の水はねリングプール（お部屋では完全に非表示！）
  const splashGroup = new THREE.Group();
  splashGroup.name = 'WeatherRainSplashGroup';
  rainGroup.add(splashGroup);

  const splashGeo = trackGeo(new THREE.RingGeometry(0.0028, 0.0044, 12));
  const splashPool = [];
  let splashWriteIndex = 0;
  for (let i = 0; i < POOL_COUNTS.rainSplash; i++) {
    // 各リングが独立したフェードアウトを行えるよう、極軽量な BasicMaterial を事前確保
    const mat = trackMat(new THREE.MeshBasicMaterial({
      color: 0xcbeeff,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false,
    }));
    const mesh = new THREE.Mesh(splashGeo, mat);
    mesh.rotation.x = -Math.PI * 0.5;
    mesh.visible = false;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    splashGroup.add(mesh);
    splashPool.push({
      mesh,
      mat,
      life: 0,
      maxLife: 0.34,
      maxScale: 2.0,
    });
  }

  /**
   * 屋外の床に雨粒が着地した地点へ小さな水はねリングを発生させます。
   * ハムスターの足元直下を避けて、地面に軽やかな波紋が広がるようにします。
   */
  function triggerRainSplash(x, z) {
    // ハムスター本体の真下には出さない
    if ((x * x + z * z) < 0.0024) return;
    const s = splashPool[splashWriteIndex];
    splashWriteIndex = (splashWriteIndex + 1) % splashPool.length;
    s.life = 0.0001;
    s.maxLife = randRange(0.24, 0.38);
    s.maxScale = randRange(1.55, 2.35);
    s.mesh.position.set(x, 0.0042, z);
    s.mesh.scale.setScalar(0.35);
    s.mat.opacity = 0.56;
    s.mesh.visible = true;
  }

  /**
   * 雨粒 1 本を指定ロケーションに合わせてスポーンします。
   * @param {object} p 雨粒状態
   * @param {string} loc ロケーションID
   * @param {boolean} initialSpread 初回展開フラグ
   */
  function spawnRaindrop(p, loc, initialSpread) {
    const isRoom = loc === 'room';
    // 斜め方向へ軽快に降る速度（vx / vy の傾き角をそのまま mesh.rotation.z へ反映）
    const speed = isRoom ? randRange(0.34, 0.50) : randRange(0.44, 0.64);
    p.vy = -speed;
    p.vx = -speed * randRange(0.13, 0.18);
    p.mesh.rotation.set(0, 0, Math.atan2(p.vx, -p.vy));

    if (isRoom) {
      if (p.roomZone === 'window') {
        // 窓枠の内側〜すぐ手前でしとしと降る雨筋（窓枠の下端 y ≈ 0.136 で自然に消える）
        p.minX = ROOM_WINDOW.minX + 0.004;
        p.maxX = ROOM_WINDOW.maxX - 0.004;
        p.minY = ROOM_WINDOW.minY + 0.003;
        p.maxY = ROOM_WINDOW.maxY - 0.002;
        p.x = randRange(p.minX, p.maxX);
        p.y = initialSpread ? randRange(p.minY, p.maxY) : randRange(p.maxY - 0.014, p.maxY);
        p.z = randRange(-0.125, -0.114);
        p.scaleY = randRange(0.75, 1.05);
        p.scaleXZ = randRange(0.85, 1.05);
      } else {
        // 左右外枠の淡い雨の気配（室内中央の居心地を邪魔しない）
        const side = p.sideSign;
        p.minX = side > 0 ? 0.155 : -0.235;
        p.maxX = side > 0 ? 0.235 : -0.155;
        p.minY = 0.032;
        p.maxY = 0.275;
        p.x = randRange(p.minX, p.maxX);
        p.y = initialSpread ? randRange(p.minY, p.maxY) : randRange(p.maxY - 0.024, p.maxY);
        p.z = randRange(-0.122, -0.090);
        p.scaleY = randRange(0.62, 0.90);
        p.scaleXZ = 0.72;
      }
    } else {
      const minZ = loc === 'cafe' ? OUTDOOR_BOUNDS.minZCafe : OUTDOOR_BOUNDS.minZMeadow;
      p.minX = OUTDOOR_BOUNDS.minX;
      p.maxX = OUTDOOR_BOUNDS.maxX;
      p.minY = 0.005;
      p.maxY = OUTDOOR_BOUNDS.maxY;
      p.x = randRange(p.minX, p.maxX);
      p.y = initialSpread ? randRange(p.minY, p.maxY) : randRange(p.maxY - 0.04, p.maxY);
      p.z = randRange(minZ, OUTDOOR_BOUNDS.maxZ);
      // 斜め降下の軌道がハムスターのお顔・お鼻正面（y ≈ 0.08, |x| < 0.06, z ∈ [-0.025, 0.095]）を
      // 横切る場合は、背景側の Z 帯へ逃がして視界をクリアに保つ
      if (p.z > -0.025 && p.z < 0.095) {
        const slopeXPerY = p.vx / p.vy; // 正の値（y が下がるほど x も下がる）
        const xAtFace = p.x - (p.y - 0.08) * slopeXPerY;
        if (Math.abs(xAtFace) < 0.065 || Math.abs(p.x) < 0.055) {
          p.z = randRange(minZ, -0.045);
        }
      }
      p.scaleY = randRange(0.88, 1.32);
      p.scaleXZ = randRange(0.85, 1.15);
    }

    p.mesh.position.set(p.x, p.y, p.z);
    p.mesh.scale.set(p.scaleXZ, p.scaleY, p.scaleXZ);
  }

  // ==========================================================================
  // 6-3. ふわふわ雪プール（~44 個のきらきら白い雪の結晶）
  // ==========================================================================
  const snowGroup = new THREE.Group();
  snowGroup.name = 'WeatherSnowGroup';
  weatherGroup.add(snowGroup);

  const snowGeo = trackGeo(createSnowflakeGeometry());
  // 夜モードでも暗く沈まずふんわり発光して見える MeshBasicMaterial（透過・3段階の白）
  const snowMats = [
    trackMat(new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    })),
    trackMat(new THREE.MeshBasicMaterial({
      color: 0xeef8ff,
      transparent: true,
      opacity: 0.80,
      depthWrite: false,
    })),
    trackMat(new THREE.MeshBasicMaterial({
      color: 0xdcf0ff,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
    })),
  ];

  const snowPool = [];
  for (let i = 0; i < POOL_COUNTS.snow; i++) {
    const mesh = new THREE.Mesh(snowGeo, snowMats[i % snowMats.length]);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    snowGroup.add(mesh);
    snowPool.push({
      mesh,
      roomZone: i < 26 ? 'window' : 'edge',
      sideSign: (i % 2 === 0) ? 1 : -1,
      anchorX: 0,
      anchorZ: 0,
      y: 0,
      vy: -0.030,
      spiralR: 0.012,
      spiralFreq: 1.2,
      phase: randRange(0, Math.PI * 2),
      rotZ: randRange(0, Math.PI * 2),
      spinZ: randRange(-1.4, 1.4),
      wobbleFreq: randRange(1.0, 2.0),
      baseScale: randRange(0.70, 1.25),
      minY: 0.016,
      maxY: 0.28,
    });
  }

  /**
   * 雪の結晶 1 個を指定ロケーションに合わせてスポーンします。
   * @param {object} p 雪パーティクル状態
   * @param {string} loc ロケーションID
   * @param {boolean} initialSpread 初回展開フラグ
   */
  function spawnSnowflake(p, loc, initialSpread) {
    const isRoom = loc === 'room';
    p.phase = randRange(0, Math.PI * 2);
    p.vy = -randRange(0.020, 0.040);
    p.spiralFreq = randRange(0.85, 1.75);
    p.spinZ = randRange(0.6, 1.6) * (Math.random() < 0.5 ? 1 : -1);
    p.wobbleFreq = randRange(0.9, 1.9);

    if (isRoom) {
      if (p.roomZone === 'window') {
        p.minY = 0.122;
        p.maxY = 0.272;
        p.anchorX = randRange(-0.088, 0.088);
        p.anchorZ = randRange(ROOM_WINDOW.frontZMin, ROOM_WINDOW.frontZMax);
        p.spiralR = randRange(0.006, 0.013);
        p.baseScale = randRange(0.68, 1.08);
      } else {
        const side = p.sideSign;
        p.minY = 0.018;
        p.maxY = 0.270;
        p.anchorX = side * randRange(0.090, 0.212);
        p.anchorZ = randRange(-0.115, 0.046);
        p.spiralR = randRange(0.008, 0.015);
        p.baseScale = randRange(0.72, 1.15);
        p.anchorX = nudgeAwayFromNoseX(p.anchorX, 0.09, p.anchorZ, true, side);
      }
      p.y = initialSpread ? randRange(p.minY, p.maxY) : randRange(p.maxY - 0.022, p.maxY);
    } else {
      const minZ = loc === 'cafe' ? OUTDOOR_BOUNDS.minZCafe : OUTDOOR_BOUNDS.minZMeadow;
      p.minY = OUTDOOR_BOUNDS.minY;
      p.maxY = OUTDOOR_BOUNDS.maxY;
      p.anchorX = randRange(OUTDOOR_BOUNDS.minX, OUTDOOR_BOUNDS.maxX);
      p.anchorZ = randRange(minZ, OUTDOOR_BOUNDS.maxZ);
      p.spiralR = randRange(0.010, 0.024);
      p.baseScale = randRange(0.78, 1.30);
      p.y = initialSpread ? randRange(p.minY, p.maxY) : randRange(p.maxY - 0.035, p.maxY);
      p.anchorX = nudgeAwayFromNoseX(p.anchorX, p.y, p.anchorZ, false, p.sideSign);
    }

    p.mesh.position.set(p.anchorX, p.y, p.anchorZ);
    p.mesh.scale.setScalar(p.baseScale);
  }

  // ==========================================================================
  // 6-4. きらめく金色の星粒プール（~24 個：流れ星＆ぽかぽか晴れの日差し粒で共用）
  // ==========================================================================
  const sparkleGroup = new THREE.Group();
  sparkleGroup.name = 'WeatherSparkleGroup';
  weatherGroup.add(sparkleGroup);

  // 8三角形の縦長ダイヤモンド星結晶（昼の明るい背景でも夜でも映えるソフトゴールド）
  const sparkleGeo = trackGeo(new THREE.OctahedronGeometry(0.0034, 0));
  sparkleGeo.scale(0.85, 1.38, 0.85);
  sparkleGeo.computeBoundingSphere();

  const sparkleMats = [
    trackMat(new THREE.MeshBasicMaterial({
      color: 0xffe478, // やわらかゴールド
      transparent: true,
      opacity: 0.90,
      depthWrite: false,
    })),
    trackMat(new THREE.MeshBasicMaterial({
      color: 0xfff3b8, // シャンパン星あかり
      transparent: true,
      opacity: 0.84,
      depthWrite: false,
    })),
    trackMat(new THREE.MeshBasicMaterial({
      color: 0xffd25e, // あたたかいハニーゴールド
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
    })),
  ];

  const sparklePool = [];
  for (let i = 0; i < POOL_COUNTS.sparkles; i++) {
    const mesh = new THREE.Mesh(sparkleGeo, sparkleMats[i % sparkleMats.length]);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    sparkleGroup.add(mesh);
    sparklePool.push({
      mesh,
      roomZone: i < 14 ? 'window' : 'edge',
      sideSign: (i % 2 === 0) ? 1 : -1,
      anchorX: 0,
      anchorY: 0,
      anchorZ: 0,
      bobAmp: 0.008,
      bobFreq: 1.2,
      driftAmp: 0.008,
      twinkleFreq: 2.6,
      phase: randRange(0, Math.PI * 2),
      baseScale: randRange(0.70, 1.20),
    });
  }

  /**
   * きらめき星粒（starfall / clear 共用）の位置をロケーションに合わせて初期化します。
   * @param {object} p スパークル状態
   * @param {string} loc ロケーションID
   */
  function spawnSparkle(p, loc) {
    const isRoom = loc === 'room';
    p.phase = randRange(0, Math.PI * 2);
    p.bobAmp = randRange(0.005, 0.012);
    p.bobFreq = randRange(0.7, 1.5);
    p.driftAmp = randRange(0.005, 0.012);
    p.twinkleFreq = randRange(2.0, 4.2);

    if (isRoom) {
      if (p.roomZone === 'window') {
        // 窓の周辺〜上部バックドロップを彩る星あかり／日差しの粒
        p.anchorX = randRange(-0.125, 0.125);
        p.anchorY = randRange(0.140, 0.278);
        p.anchorZ = randRange(ROOM_WINDOW.frontZMin, -0.082);
        p.baseScale = randRange(0.66, 1.12);
      } else {
        const side = p.sideSign;
        p.anchorX = side * randRange(0.095, 0.215);
        p.anchorY = randRange(0.055, 0.258);
        p.anchorZ = randRange(-0.116, 0.025);
        p.baseScale = randRange(0.62, 1.05);
        p.anchorX = nudgeAwayFromNoseX(p.anchorX, p.anchorY, p.anchorZ, true, side);
      }
    } else {
      const minZ = loc === 'cafe' ? OUTDOOR_BOUNDS.minZCafe : OUTDOOR_BOUNDS.minZMeadow;
      p.anchorX = randRange(OUTDOOR_BOUNDS.minX * 0.94, OUTDOOR_BOUNDS.maxX * 0.94);
      p.anchorY = randRange(0.055, OUTDOOR_BOUNDS.maxY - 0.015);
      p.anchorZ = randRange(minZ, OUTDOOR_BOUNDS.maxZ * 0.85);
      p.baseScale = randRange(0.75, 1.25);
      p.anchorX = nudgeAwayFromNoseX(p.anchorX, p.anchorY, p.anchorZ, false, p.sideSign);
    }

    p.mesh.position.set(p.anchorX, p.anchorY, p.anchorZ);
  }

  // ==========================================================================
  // 6-5. 流れ星ストリークプール（3 本：上空バックドロップ y ≈ 0.18..0.28, z ≈ -0.13 を周期的に横切る）
  // ==========================================================================
  const shootingStarGroup = new THREE.Group();
  shootingStarGroup.name = 'WeatherShootingStarsGroup';
  weatherGroup.add(shootingStarGroup);

  const starHeadGeo = trackGeo(new THREE.OctahedronGeometry(0.0044, 0));
  const starTailInnerGeo = trackGeo(createShootingStarTailGeometry(0.0020, 0.046));
  const starTailHaloGeo = trackGeo(createShootingStarTailGeometry(0.0040, 0.058));

  const starHeadMat = trackMat(new THREE.MeshBasicMaterial({
    color: 0xfffce0,
    transparent: true,
    opacity: 0.96,
    depthWrite: false,
  }));
  const starTailInnerMat = trackMat(new THREE.MeshBasicMaterial({
    color: 0xffe07d,
    transparent: true,
    opacity: 0.80,
    side: THREE.DoubleSide,
    depthWrite: false,
  }));
  const starTailHaloMat = trackMat(new THREE.MeshBasicMaterial({
    color: 0xfff2b8,
    transparent: true,
    opacity: 0.30,
    side: THREE.DoubleSide,
    depthWrite: false,
  }));

  // 3本の流れ星を異なる周期・位相でずらし、交互に途切れず夜空を駆け抜けるように設定
  const SHOOTING_STAR_CONFIGS = [
    { cycle: 3.8, duration: 0.78, offset: 0.35, startY: 0.268, endY: 0.205, zOffset: 0.0 },
    { cycle: 5.1, duration: 0.86, offset: 2.15, startY: 0.246, endY: 0.184, zOffset: 0.002 },
    { cycle: 6.4, duration: 0.72, offset: 4.10, startY: 0.278, endY: 0.222, zOffset: -0.001 },
  ];

  const shootingStarPool = [];
  for (let i = 0; i < POOL_COUNTS.shootingStars; i++) {
    const cfg = SHOOTING_STAR_CONFIGS[i];
    const grp = new THREE.Group();
    grp.visible = false;

    const head = new THREE.Mesh(starHeadGeo, starHeadMat);
    const tailInner = new THREE.Mesh(starTailInnerGeo, starTailInnerMat);
    const tailHalo = new THREE.Mesh(starTailHaloGeo, starTailHaloMat);
    head.castShadow = head.receiveShadow = false;
    tailInner.castShadow = tailInner.receiveShadow = false;
    tailHalo.castShadow = tailHalo.receiveShadow = false;

    grp.add(head, tailInner, tailHalo);
    shootingStarGroup.add(grp);

    shootingStarPool.push({
      group: grp,
      head,
      tailInner,
      tailHalo,
      cycle: cfg.cycle,
      duration: cfg.duration,
      offset: cfg.offset,
      startY: cfg.startY,
      endY: cfg.endY,
      zOffset: cfg.zOffset,
    });
  }

  // ==========================================================================
  // 6-6. ぽかぽか晴れのやわらかな光の帯（サンビーム 3 本）
  // ==========================================================================
  const sunbeamGroup = new THREE.Group();
  sunbeamGroup.name = 'WeatherSunbeamGroup';
  weatherGroup.add(sunbeamGroup);

  const sunbeamGeo = trackGeo(new THREE.PlaneGeometry(0.036, 0.22));
  const sunbeamPool = [];
  for (let i = 0; i < POOL_COUNTS.sunbeams; i++) {
    const mat = trackMat(new THREE.MeshBasicMaterial({
      color: 0xfff4cc,
      transparent: true,
      opacity: 0.065,
      side: THREE.DoubleSide,
      depthWrite: false,
    }));
    const mesh = new THREE.Mesh(sunbeamGeo, mat);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    sunbeamGroup.add(mesh);
    sunbeamPool.push({
      mesh,
      mat,
      index: i,
      phase: i * 2.1,
    });
  }

  /**
   * ぽかぽか晴れ時のサンビーム（柔らかな光の筋）をロケーションに合わせて配置します。
   * お部屋内では窓から斜めに差し込む木漏れ日風に、屋外では上空からふんわり降り注ぐように配置。
   * @param {string} loc ロケーションID
   */
  function layoutSunbeams(loc) {
    const isRoom = loc === 'room';
    for (let i = 0; i < sunbeamPool.length; i++) {
      const sb = sunbeamPool[i];
      const offsetIdx = i - 1; // -1, 0, +1
      if (isRoom) {
        // 窓中心 (0, 0.195, -0.138) から手前右下へ斜めに優しく差し込む光線
        sb.mesh.position.set(
          0.018 + offsetIdx * 0.046,
          0.168 - offsetIdx * 0.008,
          -0.118 + i * 0.006
        );
        sb.mesh.rotation.set(0.14, 0.06, -0.34);
        sb.mesh.scale.set(0.95 + (i === 1 ? 0.28 : 0.0), 0.92, 1.0);
      } else {
        // 屋外（meadow / cafe）は空の広がりに合わせてゆったり展開
        const zPos = loc === 'cafe' ? -0.112 : -0.130;
        sb.mesh.position.set(
          offsetIdx * 0.115,
          0.215,
          zPos + i * 0.012
        );
        sb.mesh.rotation.set(0.08, 0.0, -0.28);
        sb.mesh.scale.set(1.35 + (i === 1 ? 0.35 : 0.0), 1.18, 1.0);
      }
    }
  }

  // ==========================================================================
  // 6-7. 天候・ロケーション切り替え時のグループ可視性＆再配置制御
  // ==========================================================================

  /**
   * 現在の resolvedWeather と currentLocation に応じて各サブグループの可視性を切り替えます。
   */
  function syncVisibility() {
    const isOutdoor = currentLocation !== 'room';
    sakuraGroup.visible = resolvedWeather === 'sakura';
    rainGroup.visible = resolvedWeather === 'rain';
    splashGroup.visible = resolvedWeather === 'rain' && isOutdoor;
    snowGroup.visible = resolvedWeather === 'snow';
    sparkleGroup.visible = resolvedWeather === 'starfall' || resolvedWeather === 'clear';
    shootingStarGroup.visible = resolvedWeather === 'starfall';
    sunbeamGroup.visible = resolvedWeather === 'clear';

    // clear モード時は 24 粒のうち 16 粒（窓＆左右エッジへ均等配分）を日差しモートとして表示
    if (resolvedWeather === 'clear') {
      for (let i = 0; i < sparklePool.length; i++) {
        sparklePool[i].mesh.visible = (i % 3) !== 2;
      }
    } else if (resolvedWeather === 'starfall') {
      for (let i = 0; i < sparklePool.length; i++) {
        sparklePool[i].mesh.visible = true;
      }
    }

    // 室内へ戻った際に屋外の水はねリングをリセットして非表示化
    if (!splashGroup.visible) {
      for (let i = 0; i < splashPool.length; i++) {
        splashPool[i].life = 0;
        splashPool[i].mesh.visible = false;
      }
    }
  }

  /**
   * アクティブな天候のパーティクルを、指定ロケーションの空間へ初期展開します。
   * @param {string} loc ロケーションID
   */
  function reseedActiveWeather(loc) {
    if (resolvedWeather === 'sakura') {
      for (let i = 0; i < sakuraPool.length; i++) {
        spawnSakuraPetal(sakuraPool[i], loc, true);
      }
    } else if (resolvedWeather === 'rain') {
      for (let i = 0; i < rainPool.length; i++) {
        spawnRaindrop(rainPool[i], loc, true);
      }
      for (let i = 0; i < splashPool.length; i++) {
        splashPool[i].life = 0;
        splashPool[i].mesh.visible = false;
      }
    } else if (resolvedWeather === 'snow') {
      for (let i = 0; i < snowPool.length; i++) {
        spawnSnowflake(snowPool[i], loc, true);
      }
    } else if (resolvedWeather === 'starfall' || resolvedWeather === 'clear') {
      for (let i = 0; i < sparklePool.length; i++) {
        spawnSparkle(sparklePool[i], loc);
      }
      if (resolvedWeather === 'clear') {
        layoutSunbeams(loc);
      }
    }
  }

  // 全プールを一度初期座標にセット（切り替え直後から自然に舞うように準備）
  for (let i = 0; i < sakuraPool.length; i++) spawnSakuraPetal(sakuraPool[i], currentLocation, true);
  for (let i = 0; i < rainPool.length; i++) spawnRaindrop(rainPool[i], currentLocation, true);
  for (let i = 0; i < snowPool.length; i++) spawnSnowflake(snowPool[i], currentLocation, true);
  for (let i = 0; i < sparklePool.length; i++) spawnSparkle(sparklePool[i], currentLocation);
  layoutSunbeams(currentLocation);
  syncVisibility();

  // ==========================================================================
  // 6-8. 公開メソッド群
  // ==========================================================================

  /**
   * お天気モードを設定します。
   * `'auto'` の場合は現在の季節（月）に応じたお天気へ自動解決します。
   *
   * @param {'auto'|'clear'|'sakura'|'rain'|'snow'|'starfall'} mode お天気モード
   */
  function setWeather(mode) {
    const nextMode = VALID_MODES.has(mode) ? mode : 'auto';
    const nextResolved = nextMode === 'auto'
      ? resolveSeasonalWeather(new Date())
      : nextMode;

    const changed = (nextMode !== selectedMode) || (nextResolved !== resolvedWeather);
    selectedMode = nextMode;
    resolvedWeather = nextResolved;

    syncVisibility();
    if (changed) {
      reseedActiveWeather(currentLocation);
    }
  }

  /**
   * 選択されているお天気モード（`'auto'` を含む）を返します。
   * @returns {string}
   */
  function getMode() {
    return selectedMode;
  }

  /**
   * 現在シーン上で有効になっている具体的なお天気ID（`'clear'|'sakura'|'rain'|'snow'|'starfall'`）を返します。
   * @returns {string}
   */
  function getResolvedWeather() {
    return resolvedWeather;
  }

  /**
   * 毎フレーム呼ばれるアニメーション更新関数（完全ゼロアロケーション設計）。
   *
   * - `'room'` では窓の前後と左右エッジを彩るように Z バンドを狭め、ハムスターの顔を塞ぎません。
   * - `'meadow'` / `'cafe'` では屋外ステージ全体へワイドに展開し、雨天時は床の水はねも演出します。
   *
   * @param {number} dt 経過時間（秒）
   * @param {number} t 累計時間（秒）
   * @param {string} [location='room'] 現在のロケーション（`'room' | 'meadow' | 'cafe'`）
   */
  function update(dt, t, location = 'room') {
    const safeDt = (Number.isFinite(dt) && dt > 0) ? Math.min(dt, 0.05) : 0;
    const safeT = Number.isFinite(t) ? t : 0;
    const loc = normalizeLocation(location);

    // ロケーションが切り替わったフレームで空間配置を滑らかに再展開
    if (loc !== currentLocation) {
      currentLocation = loc;
      syncVisibility();
      reseedActiveWeather(currentLocation);
    }

    const isRoom = currentLocation === 'room';
    const isOutdoor = !isRoom;

    // ------------------------------------------------------------------------
    // A. 🌸 桜吹雪アニメーション
    // ------------------------------------------------------------------------
    if (resolvedWeather === 'sakura') {
      const boundMaxX = isRoom ? 0.225 : OUTDOOR_BOUNDS.maxX + 0.02;
      const boundMinX = isRoom ? -0.225 : OUTDOOR_BOUNDS.minX - 0.02;

      for (let i = 0; i < sakuraPool.length; i++) {
        const p = sakuraPool[i];
        // サイン波のそよ風でひらひらと蛇行しながら降下
        const breeze = Math.sin(safeT * p.swayFreq + p.phase);
        const breezeCos = Math.cos(safeT * (p.swayFreq * 0.72) + p.phase);

        p.x += (p.driftX + breeze * p.swayAmp) * safeDt;
        p.y += p.vy * safeDt;
        p.z += breezeCos * p.swayZ * safeDt;

        // Z バンドをお部屋／屋外それぞれの適正レンジ内へそっと保持
        if (isRoom) {
          if (p.roomZone === 'window') {
            p.z = clamp(p.z, ROOM_WINDOW.frontZMin, ROOM_WINDOW.frontZMax);
          } else {
            p.z = clamp(p.z, -0.118, 0.052);
          }
        } else {
          const minZ = currentLocation === 'cafe' ? OUTDOOR_BOUNDS.minZCafe : OUTDOOR_BOUNDS.minZMeadow;
          p.z = clamp(p.z, minZ, OUTDOOR_BOUNDS.maxZ);
        }

        // お鼻正面を横切りそうな花びらは滑らかに左右へそらす
        if (isNearHamsterNose(p.x, p.y, p.z, isRoom)) {
          const pushSign = p.x >= 0 ? 1 : -1;
          p.x += pushSign * 0.065 * safeDt;
        }

        // ふわっと宙を舞う 3 軸タンブリング回転
        p.rotX += p.spinX * safeDt;
        p.rotY += p.spinY * safeDt;
        p.rotZ += (p.spinZ + breeze * 0.8) * safeDt;

        // 上端の出現・下端の消滅でスケールを滑らかにフェード（ポップ防止）
        const spanY = p.maxY - p.minY;
        const progressTop = spanY > 0.001 ? clamp((p.maxY - p.y) / 0.025, 0, 1) : 1;
        const progressBot = spanY > 0.001 ? clamp((p.y - p.minY) / 0.028, 0, 1) : 1;
        const fade = progressTop < progressBot ? progressTop : progressBot;
        const s = p.baseScale * (0.15 + 0.85 * fade);

        p.mesh.position.set(p.x, p.y, p.z);
        p.mesh.rotation.set(p.rotX, p.rotY, p.rotZ);
        p.mesh.scale.setScalar(s);

        // 床または横端に達したら上部へ再スポーン
        const outX = (isRoom && p.roomZone === 'window')
          ? (p.x > 0.105 || p.x < -0.105)
          : (p.x > boundMaxX || p.x < boundMinX);

        if (p.y <= p.minY || outX) {
          spawnSakuraPetal(p, currentLocation, false);
        }
      }
      return;
    }

    // ------------------------------------------------------------------------
    // B. ☔ しとしと雨アニメーション（＋屋外床の水はねリング）
    // ------------------------------------------------------------------------
    if (resolvedWeather === 'rain') {
      for (let i = 0; i < rainPool.length; i++) {
        const p = rainPool[i];
        p.x += p.vx * safeDt;
        p.y += p.vy * safeDt;

        if (p.y <= p.minY) {
          // 屋外なら着地地点に小さな水はねリングをポンッと発生
          if (isOutdoor) {
            triggerRainSplash(p.x, p.z);
          }
          spawnRaindrop(p, currentLocation, false);
          continue;
        }

        // 横端から出たら反対側の余白へラップまたは再スポーン
        if (p.x < p.minX) {
          if (isRoom && p.roomZone === 'window') {
            spawnRaindrop(p, currentLocation, false);
            continue;
          }
          p.x = p.maxX;
        }

        p.mesh.position.set(p.x, p.y, p.z);
      }

      // 屋外の床の水はねリングを拡大＆透明フェードアウト
      if (isOutdoor) {
        for (let i = 0; i < splashPool.length; i++) {
          const s = splashPool[i];
          if (s.life <= 0) continue;

          s.life += safeDt;
          if (s.life >= s.maxLife) {
            s.life = 0;
            s.mesh.visible = false;
            continue;
          }

          const u = s.life / s.maxLife; // 0 -> 1
          const inv = 1.0 - u;
          // イーズアウト広がり（Math.pow 不使用・乗算のみ）
          const easeOut = 1.0 - inv * inv;
          const sc = 0.35 + (s.maxScale - 0.35) * easeOut;
          s.mesh.scale.setScalar(sc);
          s.mat.opacity = 0.54 * inv * inv;
        }
      }
      return;
    }

    // ------------------------------------------------------------------------
    // C. ❄️ ふわふわ雪アニメーション（らせん状に舞い降りる雪の結晶）
    // ------------------------------------------------------------------------
    if (resolvedWeather === 'snow') {
      for (let i = 0; i < snowPool.length; i++) {
        const p = snowPool[i];
        p.y += p.vy * safeDt;
        p.rotZ += p.spinZ * safeDt;

        const spiralAngle = safeT * p.spiralFreq + p.phase;
        let wx = p.anchorX + Math.cos(spiralAngle) * p.spiralR;
        let wz = p.anchorZ + Math.sin(spiralAngle) * p.spiralR * 0.60;

        if (isRoom) {
          if (p.roomZone === 'window') {
            wz = clamp(wz, ROOM_WINDOW.frontZMin, ROOM_WINDOW.frontZMax);
          } else {
            wz = clamp(wz, -0.118, 0.050);
          }
        } else {
          const minZ = currentLocation === 'cafe' ? OUTDOOR_BOUNDS.minZCafe : OUTDOOR_BOUNDS.minZMeadow;
          wz = clamp(wz, minZ, OUTDOOR_BOUNDS.maxZ);
        }

        // お鼻の正面はそっと避けて雪景色とハムスター両方を映えさせる
        wx = nudgeAwayFromNoseX(wx, p.y, wz, isRoom, p.sideSign);

        const fadeTop = clamp((p.maxY - p.y) / 0.024, 0, 1);
        const fadeBot = clamp((p.y - p.minY) / 0.026, 0, 1);
        const fade = fadeTop < fadeBot ? fadeTop : fadeBot;
        const shimmer = 0.88 + 0.14 * Math.sin(safeT * 2.4 + p.phase);
        const sc = p.baseScale * shimmer * (0.18 + 0.82 * fade);

        p.mesh.position.set(wx, p.y, wz);
        p.mesh.rotation.set(
          0.26 * Math.sin(safeT * p.wobbleFreq + p.phase),
          0.32 * Math.cos(safeT * (p.wobbleFreq * 0.8) + p.phase),
          p.rotZ
        );
        p.mesh.scale.setScalar(sc);

        if (p.y <= p.minY) {
          spawnSnowflake(p, currentLocation, false);
        }
      }
      return;
    }

    // ------------------------------------------------------------------------
    // D. 🌠 ながれ星アニメーション（きらめく 24 粒の星あかり ＋ 3 本の流れ星）
    // ------------------------------------------------------------------------
    if (resolvedWeather === 'starfall') {
      // 1) きらめく金色の星粒（tw * tw でメリハリのある星瞬きを実現・負数べき乗ゼロ）
      for (let i = 0; i < sparklePool.length; i++) {
        const p = sparklePool[i];
        const tw = 0.5 + 0.5 * Math.sin(safeT * p.twinkleFreq + p.phase);
        const pulse = tw * tw;

        const wx = p.anchorX + Math.sin(safeT * 0.65 + p.phase) * p.driftAmp;
        const wy = p.anchorY + Math.cos(safeT * p.bobFreq + p.phase) * p.bobAmp;
        const sc = p.baseScale * (0.28 + 1.02 * pulse);

        p.mesh.position.set(wx, wy, p.anchorZ);
        p.mesh.rotation.set(
          0.2 * Math.sin(safeT * 1.1 + p.phase),
          safeT * 1.4 + p.phase,
          0.25 * Math.cos(safeT * 0.9 + p.phase)
        );
        p.mesh.scale.setScalar(sc);
      }

      // 2) 上空バックドロップ（y ≈ 0.18..0.28, z ≈ -0.13）を周期的に駆け抜ける 3 本の流れ星
      const startXBase = isRoom ? 0.125 : 0.235;
      const endXBase = isRoom ? -0.125 : -0.235;
      // 窓枠 (z = -0.129) やカフェ奥壁 (z = -0.148) に埋まらず綺麗に見える z ≈ -0.13 帯
      const baseZ = isRoom ? -0.126 : (currentLocation === 'cafe' ? -0.130 : -0.136);

      for (let i = 0; i < shootingStarPool.length; i++) {
        const st = shootingStarPool[i];
        const phaseTime = ((safeT + st.offset) % st.cycle + st.cycle) % st.cycle;

        if (phaseTime > st.duration) {
          st.group.visible = false;
          continue;
        }

        const u = phaseTime / st.duration; // 0 -> 1
        // 滑らかな加速・減速付きでスッと駆け抜ける
        const ease = u * (1.28 - 0.28 * u);
        const env = Math.sin(u * Math.PI); // 0 -> 1 -> 0

        const sx = startXBase - i * 0.015;
        const ex = endXBase + i * 0.012;
        const sy = st.startY;
        const ey = st.endY;

        const curX = sx + (ex - sx) * ease;
        const curY = sy + (ey - sy) * ease;
        const curZ = baseZ + st.zOffset;

        // 進行方向 (ex - sx, ey - sy) の真後ろへ彗星の尾をピタッと整列
        const vx = ex - sx;
        const vy = ey - sy;
        st.group.position.set(curX, curY, curZ);
        st.group.rotation.set(0, 0, Math.atan2(vx, -vy));

        const headSc = 0.35 + 0.95 * env;
        const tailLen = 0.22 + 1.18 * env;
        st.head.scale.setScalar(headSc);
        st.head.rotation.y = safeT * 9.0;
        st.tailInner.scale.set(0.55 + 0.55 * env, tailLen, 0.55 + 0.55 * env);
        st.tailHalo.scale.set(0.65 + 0.55 * env, tailLen * 1.05, 0.65 + 0.55 * env);
        st.group.visible = true;
      }
      return;
    }

    // ------------------------------------------------------------------------
    // E. ☀️ ぽかぽか晴れアニメーション（柔らかな光の帯 ＋ ゆったり漂う光の粒）
    // ------------------------------------------------------------------------
    if (resolvedWeather === 'clear') {
      // 3本のやわらかな日差しサンビームをゆったり呼吸させる
      for (let i = 0; i < sunbeamPool.length; i++) {
        const sb = sunbeamPool[i];
        const breath = 0.5 + 0.5 * Math.sin(safeT * 0.68 + sb.phase);
        sb.mat.opacity = isRoom ? (0.042 + 0.042 * breath) : (0.048 + 0.046 * breath);
      }

      // 16 粒（窓＆左右エッジ均等配分）の控えめな日差しモートがぽかぽかと浮遊
      for (let i = 0; i < sparklePool.length; i++) {
        if ((i % 3) === 2) continue;
        const p = sparklePool[i];
        const shimmer = 0.55 + 0.45 * Math.sin(safeT * 1.35 + p.phase);
        const wx = p.anchorX + Math.sin(safeT * 0.45 + p.phase) * (p.driftAmp * 1.25);
        const wy = p.anchorY + Math.sin(safeT * 0.60 + p.phase) * (p.bobAmp * 1.20);
        const sc = p.baseScale * 0.52 * shimmer;

        p.mesh.position.set(wx, wy, p.anchorZ);
        p.mesh.rotation.set(0, safeT * 0.7 + p.phase, 0);
        p.mesh.scale.setScalar(sc);
      }
    }
  }

  /**
   * 現在の天候とロケーションに応じた、ごく控えめな雰囲気ティントを返します。
   * 呼び出し側（game.html の applyRoomAtmosphere）で背景色の微ブレンドや
   * キーライト強度の乗算に使用でき、夜モードの視認性を損なわない安全な範囲に設計しています。
   *
   * - `'clear'` の場合は `null`（デフォルトのぽかぽか照明をそのまま使用）
   * - それ以外は `{ bgTintHex, keyMult }` を返却
   *
   * @param {string} [location] ロケーションID（省略時は現在ロケーション）
   * @returns {{ bgTintHex: number, keyMult: number } | null}
   */
  function getAtmosphereTint(location) {
    const entry = ATMOSPHERE_TINTS[resolvedWeather];
    if (!entry) return null;
    const loc = normalizeLocation(location || currentLocation);
    const chosen = loc === 'room' ? entry.room : entry.outdoor;
    return {
      bgTintHex: chosen.bgTintHex,
      keyMult: chosen.keyMult,
    };
  }

  /**
   * 現在のお天気に合わせた、ハムスターの可愛らしい日本語セリフを 1 行返します。
   * 連続呼び出し時は同じセリフが続かないよう自然にローテーションします。
   *
   * @param {string} [displayName='ひつじハム'] キャラクターの表示名・愛称
   * @returns {string} 日本語のお天気セリフ
   */
  function getWeatherRemark(displayName) {
    const name = (typeof displayName === 'string' && displayName.trim())
      ? displayName.trim()
      : 'ひつじハム';
    const list = WEATHER_REMARK_BUILDERS[resolvedWeather] || WEATHER_REMARK_BUILDERS.clear;
    const idx = remarkCursor[resolvedWeather] % list.length;
    remarkCursor[resolvedWeather] = idx + 1;
    return list[idx](name);
  }

  /**
   * シーンから天候グループを取り外し、確保したすべての GPU リソースを解放します。
   */
  function dispose() {
    if (weatherGroup.parent) {
      weatherGroup.parent.remove(weatherGroup);
    }
    for (let i = 0; i < disposableGeometries.length; i++) {
      disposableGeometries[i].dispose();
    }
    for (let i = 0; i < disposableMaterials.length; i++) {
      disposableMaterials[i].dispose();
    }
  }

  return {
    weatherGroup,
    setWeather,
    getMode,
    getResolvedWeather,
    update,
    getAtmosphereTint,
    getWeatherRemark,
    dispose,
  };
}
