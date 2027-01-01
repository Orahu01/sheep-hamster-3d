/**
 * 🐾 おともだち3Dキャラ訪問＆2匹でかけっこシステム
 * （3D Mochi Friend Visits & Tag/Chase Play）
 *
 * もちもち癒やし3Dキャラクター（./mochi-characters/models/*.glb）を
 * ひつじハムスターの3Dお部屋・お出かけ先へ招待し、2匹でなかよく遊べるモジュールです。
 *
 * 座標系・スケール設計（game.html と完全一致）:
 *  - 各GLBモデル仕様: unitHeightMeters ≈ 1.0、足元中央ピボット (0, 0, 0)、正面 +Z、上方向 +Y
 *  - 表示スケール: 0.088（約0.11mのひつじハムスターの隣で少し小柄＆キュートなサイズ感）
 *  - 接地高さ: floorY = 0.003（足裏がラグ・床にぴったり接地し浮き・めり込みゼロ）
 *  - お部屋プレイ安全領域: x ∈ [-0.078, +0.078], z ∈ [-0.062, +0.088]
 *  - 回避する家具障害物（お部屋）:
 *      まわし車 (-0.105, -0.036) / クッションベッド (0.102, -0.018) / ロフト (-0.034, -0.096)
 *  - ハムスターとの最小距離: 0.046m 以上を毎フレーム厳守（2匹の3Dキャラが絶対に重ならない！）
 *  - モーフターゲット制御: blink / mouthOpen / happy / sleepy / pout / squish
 */

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// ============================================================================
// 1. 公開カタログ: 遊びに来てくれるおともだち一覧（FRIENDS_CATALOG）
// ============================================================================

export const FRIENDS_CATALOG = [
  {
    id: 'mochifuku',
    name: 'いちごもちふく',
    shortName: 'もちふく',
    emoji: '🍓',
    modelUrl: './mochi-characters/models/mochifuku.glb',
    desc: '甘えん坊ないちご大福の妖精',
    greetings: [
      '🍓 あそびに来たよ〜！いっしょにゴロゴロしよ♪',
      '🍓 甘いにおいがして来ちゃった〜♡',
    ],
  },
  {
    id: 'mitaran',
    name: 'バタみたらん',
    shortName: 'みたらん',
    emoji: '🍡',
    modelUrl: './mochi-characters/models/mitaran.glb',
    desc: '食いしん坊な焼きみたらしの妖精',
    greetings: [
      '🍡 やっほー！おやつタイムかな〜？',
      '🍡 いっしょにかけっこしてお腹すかせよっ♪',
    ],
  },
  {
    id: 'yukimaru',
    name: 'ベリーゆきまる',
    shortName: 'ゆきまる',
    emoji: '🐦',
    modelUrl: './mochi-characters/models/yukimaru.glb',
    desc: 'おしゃべり好きな雪玉シマエナガ',
    greetings: [
      '🐦 ぴよぴよっ！きょうも元気そうだね♪',
      '🐦 おさんぽ日和だよ〜いっしょに遊ぼっ✨',
    ],
  },
  {
    id: 'kororisu',
    name: 'どんぐりころりす',
    shortName: 'ころりす',
    emoji: '🐿️',
    modelUrl: './mochi-characters/models/kororisu.glb',
    desc: '探検大好きなもふもふ森リス',
    greetings: [
      '🐿️ 探検仲間が遊びに来たぞ〜っ！',
      '🐿️ かけっこ勝負だーっ！まけないよ♪',
    ],
  },
];

// ============================================================================
// 2. 内部定数・性格別ボイス＆セリフ定義
// ============================================================================

/** GLB標準モーフターゲット名一覧 */
const MORPH_NAMES = Object.freeze(['blink', 'mouthOpen', 'happy', 'sleepy', 'pout', 'squish']);

/** おともだちの基本表示スケール（ひつじハムスター約0.11mの隣に合う約0.088m） */
const FRIEND_BASE_SCALE = 0.088;

/** 2匹が絶対にめり込まない最小パーソナルスペース距離（m） */
const MIN_HAMSTER_SPACING = 0.046;

/** 通常おさんぽ（Follow & Play）時に目標とするハムスターとのほどよい距離（m） */
const FOLLOW_PREFERRED_DIST = 0.058;

/** 2匹でかけっこモードの継続時間（ミリ秒: 10秒） */
const CHASE_DURATION_MS = 10000;

/** かけっこ完了時の報酬定数 */
const CHASE_REWARD_COINS = 12;
const CHASE_REWARD_EXP = 14;
const CHASE_REWARD_MOOD = 18;

/** ロケーションごとの安全な移動範囲（XZ平面） */
const LOCATION_BOUNDS = {
  room:   { minX: -0.078, maxX: 0.078, minZ: -0.062, maxZ: 0.088 },
  cafe:   { minX: -0.082, maxX: 0.082, minZ: -0.048, maxZ: 0.078 },
  meadow: { minX: -0.086, maxX: 0.086, minZ: -0.050, maxZ: 0.082 },
};

/**
 * ロケーションごとの回避障害物（中心XZと安全な進入禁止半径）
 * - room: まわし車(-0.105, -0.036)、クッションベッド(0.102, -0.018)、ロフト(-0.034, -0.096)
 * - cafe: ビストロテーブル(0.112, -0.048)、ペストリーカウンター(-0.142, -0.092)
 */
const LOCATION_OBSTACLES = {
  room: [
    { name: 'wheel', x: -0.105, z: -0.036, r: 0.062 },
    { name: 'bed',   x:  0.102, z: -0.018, r: 0.064 },
    { name: 'loft',  x:  0.017, z: -0.085, r: 0.054 },
  ],
  cafe: [
    { name: 'table',   x:  0.112, z: -0.048, r: 0.078 },
    { name: 'counter', x: -0.142, z: -0.092, r: 0.086 },
  ],
  meadow: [],
};

/** キャラクターごとの鳴き声ピッチ＆会話バリエーション */
const FRIEND_PERSONA = {
  mochifuku: {
    chirpBaseHz: 560,
    chirpTopHz: 780,
    welcomeNotes: [523.25, 659.25, 783.99],
    tapLines: [
      '🍓 ぷにぷに〜♡ くすぐったいよ〜♪',
      '🍓 もちもちっ！なでなでうれしいな♡',
      '🍓 いちごの甘い香りする？えへへ〜♪',
    ],
    chatLines: [
      '🍓 きょうのお部屋、ぽかぽかで気持ちいいね〜♪',
      '🍓 いっしょにのんびりするの最高だよ♡',
    ],
    chaseStart: '🍓 わーい！もちもちかけっこ勝負だ〜っ♪',
    chaseFinish: '🍓 ふぅ〜楽しかったね♡ またいっしょに走ろう♪',
  },
  mitaran: {
    chirpBaseHz: 495,
    chirpTopHz: 690,
    welcomeNotes: [440.0, 554.37, 659.25],
    tapLines: [
      '🍡 ぷるんっ！バターがとけちゃうよ〜♪',
      '🍡 えへへ！いっぱい遊んでお腹すいてきた〜🍡',
      '🍡 もちっとタッチ！元気まんたんだよーっ✨',
    ],
    chatLines: [
      '🍡 あとでいっしょにおやつタイムにしよっ♪',
      '🍡 なにか美味しいにおいがする気がするよ〜！',
    ],
    chaseStart: '🍡 よーいドン！走ってお腹すかせるぞ〜っ！',
    chaseFinish: '🍡 いい運動になったーっ！おやつが楽しみだね♪',
  },
  yukimaru: {
    chirpBaseHz: 760,
    chirpTopHz: 1080,
    welcomeNotes: [659.25, 880.0, 1046.5],
    tapLines: [
      '🐦 ぴよぴよっ♡ ふわっふわでしょ〜♪',
      '🐦 ぴっぴー！なでてくれてありがとう✨',
      '🐦 羽ぱたぱた〜！きょうはごきげんだよ♪',
    ],
    chatLines: [
      '🐦 ぴよぴよ♪ きょうも楽しいお話しようね！',
      '🐦 ふわ〜ん、いっしょにいると落ち着くよ♪',
    ],
    chaseStart: '🐦 ぴよっ！ぱたぱた全速力で追いかけるよ〜✨',
    chaseFinish: '🐦 ぴよぴよっ！2匹でかけっこ最高に楽しかったね✨',
  },
  kororisu: {
    chirpBaseHz: 620,
    chirpTopHz: 890,
    welcomeNotes: [587.33, 739.99, 880.0],
    tapLines: [
      '🐿️ きゅっきゅっ！どんぐり帽子似合うでしょ♪',
      '🐿️ もふもふしっぽ触ったな〜！えへへ✨',
      '🐿️ よーし、次の探検はどこにする？🐾',
    ],
    chatLines: [
      '🐿️ このお部屋、宝物がありそうだな〜！',
      '🐿️ 今日もいっしょに大冒険しようぜっ♪',
    ],
    chaseStart: '🐿️ かけっこ勝負だーっ！しっぽ全開でいくぞーっ🐾',
    chaseFinish: '🐿️ いい勝負だったな〜！またいつでも挑んでこいよっ♪',
  },
};

/** おしゃべり応援モードで飛ばす可愛い絵文字バリエーション */
const CHAT_FX_EMOJIS = ['💬', '🎵', '💖'];

/** かけっこモードで飛ばす躍動感のある絵文字バリエーション */
const CHASE_FX_EMOJIS = ['🐾', '✨', '💨'];

// ============================================================================
// 3. 安全な数値・角度・空間制約ヘルパー関数（ゼロNaN保証）
// ============================================================================

function safeNum(v, fallback = 0) {
  return (typeof v === 'number' && Number.isFinite(v)) ? v : fallback;
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function randRange(min, max) {
  return min + Math.random() * (max - min);
}

/** 角度差を [-π, +π] の最短経路に正規化する */
function angleDiff(from, to) {
  let d = (safeNum(to, 0) - safeNum(from, 0)) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/** 配列から直前と同じ要素を避けてランダムに1つ選ぶ */
function pickNonRepeating(list, lastValue = null) {
  if (!Array.isArray(list) || list.length === 0) return '';
  if (list.length === 1) return list[0];
  const filtered = list.filter((item) => item !== lastValue);
  const pool = filtered.length > 0 ? filtered : list;
  return pool[Math.floor(Math.random() * pool.length)];
}

function getBounds(location) {
  return LOCATION_BOUNDS[location] || LOCATION_BOUNDS.room;
}

function getObstacles(location) {
  return LOCATION_OBSTACLES[location] || LOCATION_OBSTACLES.room;
}

/** 指定座標がプレイ領域内かつ全家具障害物の外側にあるかを判定 */
function isInsidePlayableClearSpace(x, z, location) {
  const b = getBounds(location);
  if (x < b.minX - 1e-4 || x > b.maxX + 1e-4 || z < b.minZ - 1e-4 || z > b.maxZ + 1e-4) {
    return false;
  }
  const obstacles = getObstacles(location);
  for (let i = 0; i < obstacles.length; i++) {
    const ob = obstacles[i];
    const dist = Math.hypot(x - ob.x, z - ob.z);
    if (dist < ob.r - 1e-4) return false;
  }
  return true;
}

/**
 * 座標 (x, z) を必ず以下の3条件すべてを満たす安全な位置へ押し出す制約ソルバ:
 *  1) 現在ロケーションのプレイ領域内（壁・画面外に飛び出さない）
 *  2) 家具障害物（まわし車・ベッド・ロフト等）の外側
 *  3) ハムスター位置 (hx, hz) から最小距離 MIN_HAMSTER_SPACING (0.046m) 以上離れる
 *
 * これにより、通常移動・急旋回・かけっこ中・ハムスター接近時のいずれでも
 * 2匹の3Dキャラクターがめり込むことを構造的に完全に防ぎます。
 */
function resolveSafePosition(rawX, rawZ, hx, hz, location) {
  const b = getBounds(location);
  const obstacles = getObstacles(location);
  let x = clamp(safeNum(rawX, 0.052), b.minX, b.maxX);
  let z = clamp(safeNum(rawZ, 0.032), b.minZ, b.maxZ);

  // 反復射影（4パス）で領域・家具・ハムスター間隔を滑らかに同時解決
  for (let pass = 0; pass < 4; pass++) {
    // (1) 家具障害物からの押し出し
    for (let i = 0; i < obstacles.length; i++) {
      const ob = obstacles[i];
      const dx = x - ob.x;
      const dz = z - ob.z;
      const dist = Math.hypot(dx, dz);
      if (dist < ob.r) {
        if (dist > 1e-5) {
          const push = ob.r / dist;
          x = ob.x + dx * push;
          z = ob.z + dz * push;
        } else {
          // 中心と完全一致した場合はラグ中央前方へ押し出す
          const fx = 0 - ob.x;
          const fz = 0.04 - ob.z;
          const fl = Math.hypot(fx, fz) || 1;
          x = ob.x + (fx / fl) * ob.r;
          z = ob.z + (fz / fl) * ob.r;
        }
      }
    }

    // (2) ハムスターとの最小距離（0.046m）を厳守して押し出し
    const hdx = x - hx;
    const hdz = z - hz;
    const hDist = Math.hypot(hdx, hdz);
    if (hDist < MIN_HAMSTER_SPACING) {
      if (hDist > 1e-5) {
        const push = (MIN_HAMSTER_SPACING + 0.001) / hDist;
        x = hx + hdx * push;
        z = hz + hdz * push;
      } else {
        // 万が一完全一致した場合はラグの開けた側（手前・空き側）へ逃がす
        const dirX = hx >= 0 ? -0.82 : 0.82;
        const dirZ = hz > 0.03 ? -0.57 : 0.57;
        x = hx + dirX * (MIN_HAMSTER_SPACING + 0.004);
        z = hz + dirZ * (MIN_HAMSTER_SPACING + 0.004);
      }
    }

    // (3) プレイ領域内へクランプ
    x = clamp(x, b.minX, b.maxX);
    z = clamp(z, b.minZ, b.maxZ);
  }

  // 角や家具とハムスターに挟まれてまだ距離が足りない場合のフォールバック探索
  // ハムスター周囲の安全半径上から最も現在位置に近い有効座標を選択する
  if (Math.hypot(x - hx, z - hz) < MIN_HAMSTER_SPACING || !isInsidePlayableClearSpace(x, z, location)) {
    const searchRadii = [MIN_HAMSTER_SPACING + 0.005, 0.062, 0.076, 0.092];
    let bestX = x;
    let bestZ = z;
    let bestScore = Infinity;

    for (let ri = 0; ri < searchRadii.length; ri++) {
      const r = searchRadii[ri];
      for (let k = 0; k < 20; k++) {
        const ang = (k / 20) * Math.PI * 2;
        const cx = hx + Math.cos(ang) * r;
        const cz = hz + Math.sin(ang) * r;
        if (!isInsidePlayableClearSpace(cx, cz, location)) continue;
        if (Math.hypot(cx - hx, cz - hz) < MIN_HAMSTER_SPACING) continue;
        const distToCur = Math.hypot(cx - x, cz - z);
        if (distToCur < bestScore) {
          bestScore = distToCur;
          bestX = cx;
          bestZ = cz;
        }
      }
      if (bestScore < Infinity) break;
    }

    if (bestScore < Infinity) {
      x = bestX;
      z = bestZ;
    } else {
      // 極端な異常座標の最終安全地点（ラグ中央前方）
      x = clamp(hx >= 0 ? -0.048 : 0.048, b.minX, b.maxX);
      z = clamp(0.056, b.minZ, b.maxZ);
    }
  }

  return { x, z };
}

/**
 * ハムスターの近く（距離約 0.058m）で、カメラからも可愛く見えやすく
 * かつ家具・壁・ハムスターにぶつからない同伴目標スポットを選ぶ
 */
function pickCompanionSpot(hx, hz, curX, curZ, location, preferOppositeSide = false) {
  const b = getBounds(location);
  // ハムスターが部屋の端（まわし車・ベッド等）にいる時は、ラグ中央寄りの近い位置を基準にする
  const anchorX = clamp(hx, b.minX * 0.72, b.maxX * 0.72);
  const anchorZ = clamp(hz, b.minZ * 0.65, b.maxZ * 0.72);

  // カメラが +Z 側にあるため、やや手前〜左右に立つと見栄えが良い
  const curSide = curX >= anchorX ? 1 : -1;
  const preferredSign = preferOppositeSide ? -curSide : (Math.random() < 0.5 ? 1 : -1);

  let best = null;
  let bestScore = -Infinity;

  for (let i = 0; i < 24; i++) {
    // 角度候補: 左右＋やや手前を中心に全方位探索
    const baseAngle = (i / 24) * Math.PI * 2;
    const dist = FOLLOW_PREFERRED_DIST + randRange(-0.005, 0.012);
    const cx = anchorX + Math.cos(baseAngle) * dist;
    const cz = anchorZ + Math.sin(baseAngle) * dist;

    if (!isInsidePlayableClearSpace(cx, cz, location)) continue;
    const dHam = Math.hypot(cx - hx, cz - hz);
    if (dHam < MIN_HAMSTER_SPACING + 0.005) continue;

    // 理想距離への近さ + カメラ手前側ボーナス + 反対側移動ボーナス
    const distErr = Math.abs(dHam - FOLLOW_PREFERRED_DIST);
    const frontBonus = cz >= anchorZ - 0.01 ? 0.018 : -0.010;
    const sideMatch = ((cx - anchorX) * preferredSign > 0) ? 0.014 : 0;
    const moveBonus = Math.hypot(cx - curX, cz - curZ) >= 0.032 ? 0.012 : 0;
    const score = -distErr * 2.2 + frontBonus + sideMatch + moveBonus + Math.random() * 0.006;

    if (score > bestScore) {
      bestScore = score;
      best = { x: cx, z: cz };
    }
  }

  if (best) return best;
  // フォールバック: 安全制約ソルバで解決
  return resolveSafePosition(anchorX + preferredSign * FOLLOW_PREFERRED_DIST, anchorZ + 0.025, hx, hz, location);
}

// ============================================================================
// 4. GLBアセット準備（モーフ収集・リグ探索・影設定・足元接地）
// ============================================================================

/**
 * 読み込んだGLTFシーンをゲーム内スケール(0.088)＆接地状態へセットアップし、
 * モーフ対象メッシュや可動パーツ（腕・足・しっぽ・耳・頭飾り）をキャッシュする。
 */
function prepareFriendAsset(def, gltf) {
  const modelScene = gltf.scene;
  modelScene.updateMatrixWorld(true);

  // 原寸でのバウンディングボックスを確認し、足裏最小Yが厳密に 0 になるよう補正
  const rawBox = new THREE.Box3().setFromObject(modelScene);
  const rawMinY = Number.isFinite(rawBox.min.y) ? rawBox.min.y : 0;
  modelScene.position.y -= rawMinY;

  // スケール保持用の専用ラッパー（pop-in 演出スケールと分離して管理しやすくする）
  const wrapper = new THREE.Group();
  wrapper.name = `MochiFriend_${def.id}`;
  wrapper.scale.setScalar(FRIEND_BASE_SCALE);
  wrapper.add(modelScene);

  const morphMeshes = [];
  const nodes = {
    bodyPivot: null,
    armL: null,
    armR: null,
    footL: null,
    footR: null,
    earL: null,
    earR: null,
    tail: null,
    accessory: null,
  };

  // 全メッシュへ影設定（castShadow / receiveShadow）を適用し、モーフ・リグを収集
  modelScene.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
      obj.userData.friendId = def.id;

      // モーフターゲットを持つメッシュだけを安全に登録
      if (obj.morphTargetDictionary && Array.isArray(obj.morphTargetInfluences)) {
        morphMeshes.push(obj);
      }
    }

    switch (obj.name) {
      case 'BodyPivot':     nodes.bodyPivot = obj; break;
      case 'Arm_L':         nodes.armL = obj; break;
      case 'Arm_R':         nodes.armR = obj; break;
      case 'Foot_L':        nodes.footL = obj; break;
      case 'Foot_R':        nodes.footR = obj; break;
      case 'Ear_L':         nodes.earL = obj; break;
      case 'Ear_R':         nodes.earR = obj; break;
      case 'Tail':          nodes.tail = obj; break;
      case 'HeadAccessory': nodes.accessory = obj; break;
      default: break;
    }
  });

  // 各パーツの初期姿勢（レストポーズ）を保存して、相対アニメ＋切り替え時リセットを安全に行う
  const restRot = {};
  const restPos = {};
  for (const [key, node] of Object.entries(nodes)) {
    if (!node) continue;
    restRot[key] = node.rotation.clone();
    restPos[key] = node.position.clone();
  }

  return {
    id: def.id,
    wrapper,
    morphMeshes,
    nodes,
    restRot,
    restPos,
  };
}

/** アセットのモーフウェイトとリグ姿勢を初期状態へ戻す（キャラ切り替え時の残留防止） */
function resetAssetPose(asset) {
  if (!asset) return;
  for (let i = 0; i < asset.morphMeshes.length; i++) {
    const mesh = asset.morphMeshes[i];
    const inf = mesh.morphTargetInfluences;
    if (!inf) continue;
    for (let j = 0; j < inf.length; j++) {
      inf[j] = 0;
    }
  }
  for (const [key, node] of Object.entries(asset.nodes)) {
    if (!node) continue;
    if (asset.restRot[key]) node.rotation.copy(asset.restRot[key]);
    if (asset.restPos[key]) node.position.copy(asset.restPos[key]);
  }
}

// ============================================================================
// 5. メインシステム生成ファクトリ（createFriendSystem）
// ============================================================================

export function createFriendSystem({
  scene,
  floorY = 0.003,
  playTone,
  playChime,
  say,
  spawnFX,
  spawnBurstFX,
  onFriendAction,
} = {}) {
  const baseFloorY = safeNum(floorY, 0.003);

  // 安全なコールバックラッパー（未指定でも例外を起こさない）
  const emitTone = (freq, dur = 0.08, type = 'sine', gain = 0.06, delay = 0) => {
    if (typeof playTone === 'function') playTone(freq, dur, type, gain, delay);
  };
  const emitChime = (freqs, step = 0.07) => {
    if (typeof playChime === 'function') playChime(freqs, step);
  };
  const emitSay = (text, ms = 2800) => {
    if (typeof say === 'function' && text) say(text, ms);
  };
  const emitFX = (emoji, xPct = 50, yPct = 44) => {
    if (typeof spawnFX === 'function' && emoji) spawnFX(emoji, xPct, yPct);
  };
  const emitBurstFX = (emoji, count = 4) => {
    if (typeof spawnBurstFX === 'function' && emoji) spawnBurstFX(emoji, count);
  };
  const emitFriendAction = (payload) => {
    if (typeof onFriendAction === 'function') onFriendAction(payload);
  };

  // GLTFローダーとロード済みモデルキャッシュ（初回ロード後は切り替えが一瞬！）
  const loader = new GLTFLoader();
  const modelCache = new Map();       // friendId -> preparedAsset
  const loadingPromises = new Map();  // friendId -> Promise<preparedAsset>

  // 3Dシーンに常駐させるルートグループ（game.html からのタップレイキャスト対象）
  const friendRoot = new THREE.Group();
  friendRoot.name = 'MochiFriendRoot';
  friendRoot.rotation.order = 'YXZ';
  friendRoot.visible = false;
  if (scene && typeof scene.add === 'function') {
    scene.add(friendRoot);
  }

  // ---- 状態管理変数 ----
  let activeFriend = null;      // FRIENDS_CATALOG の現在訪問中エントリ（未訪問時は null）
  let activeAsset = null;       // modelCache 内の現在表示中アセット
  let inviteToken = 0;          // 非同期ロード競合防止トークン
  let internalTime = 0;

  // 直近のハムスター位置＆ロケーション（未訪問中も追跡し、招待時にベスト位置へ出現させる）
  let lastHamsterX = 0;
  let lastHamsterZ = 0;
  let lastLocation = 'room';

  // おともだちの3D移動＆回転状態
  let curX = 0.056;
  let curZ = 0.028;
  let targetX = 0.056;
  let targetZ = 0.028;
  let curRotY = -0.6;
  let moveSpeedSmooth = 0;      // 現在の実移動速度（腕振り・足踏みの強さ連動用）
  let turnRateSmooth = 0;       // 旋回角速度（かけっこ中の体傾きバンク演出用）

  // 飛び出し（出現）ポップイン演出
  let appearProgress = 1;       // 0 -> 1（0.42秒でぽよんと登場）

  // ソーシャルAIステートマシン: 'follow' | 'chat' | 'chase'
  // すべてのタイマーをフレーム dt 加算（秒）で管理することで、タブ切替や時計差分に完全耐性を持つ
  let aiState = 'follow';
  let aiStateRemainSec = 0;
  let walkCyclePhase = 0;       // ホップ＆足踏みの位相（rad）
  let prevHopSin = 0;           // 着地瞬間を検出してぷにっと squish を鳴らす用

  // おしゃべり＆FX周期管理（秒）
  let chatFxCooldownSec = 0;
  let chatTalkCooldownSec = 0;
  let lastChatLine = '';
  let lastTapLine = '';
  let lastGreetingLine = '';

  // 2匹でかけっこモード（10秒間）の状態
  let chaseActive = false;
  let chaseElapsedSec = 0;
  let chaseOrbitAngle = 0;
  let chaseOrbitDir = 1;        // 1: 反時計回り / -1: 時計回り（途中で楽しく反転！）
  let chaseReversed = false;
  let chaseFxCooldownSec = 0;
  let chaseStepToneCooldownSec = 0;

  // 直接タップ（なでなで／つつき）リアクション状態（秒）
  let tapHappyRemainSec = 0;
  let tapGiggleRemainSec = 0;
  let tapHopY = 0;
  let tapHopVel = 0;

  // モーフターゲット状態（瞬き・口パク・笑顔・眠り・すね・もちもち弾力）
  const morphWeights = {
    blink: 0,
    mouthOpen: 0,
    happy: 0,
    sleepy: 0,
    pout: 0,
    squish: 0,
  };

  // 自然なランダム瞬きスケジューラ
  let blinkTimer = 1.6 + Math.random() * 2.2;
  let blinkPhase = -1;          // -1: 開眼, 0..1: 瞬き進行中
  let blinkDuration = 0.16;
  let pendingDoubleBlink = false;

  // もちもちスクイッシュのバネ減衰振動子（着地＆タップ時にぷにょんと弾む！）
  let squishPos = 0;
  let squishVel = 0;
  let talkSyllableSeed = Math.random() * 100;

  // ---- 内部ユーティリティ ----

  /** 3D位置から画面上の絵文字FX出現位置（%座標）を自然に推定 */
  function getFriendScreenFxPos(hopY = 0) {
    const xPct = clamp(50 + curX * 210 + randRange(-4, 4), 24, 76);
    const yPct = clamp(42 - hopY * 320 + randRange(-4, 3), 24, 54);
    return { xPct, yPct };
  }

  /** もちもちスクイッシュの弾力インパルスを加える */
  function triggerSquish(strength = 0.85) {
    const clamped = clamp(safeNum(strength, 0.85), 0.15, 1.5);
    squishVel += clamped * 9.8;
  }

  /** キャラ個性に合わせた可愛い鳴き声チャープを鳴らす */
  function playFriendChirp(friendId, excited = false) {
    const persona = FRIEND_PERSONA[friendId] || FRIEND_PERSONA.mochifuku;
    const base = persona.chirpBaseHz * (excited ? 1.08 : 1.0);
    const top = persona.chirpTopHz * (excited ? 1.06 : 1.0);
    emitTone(base, 0.065, 'sine', 0.065, 0);
    emitTone(top, 0.095, 'triangle', 0.065, 0.055);
    if (excited) {
      emitTone(top * 1.15, 0.08, 'sine', 0.05, 0.115);
    }
  }

  /** モーフウェイトを現在の全メッシュへ安全に反映（未対応モーフは静かにスキップ） */
  function applyMorphWeights(asset) {
    if (!asset || !asset.morphMeshes) return;
    for (let i = 0; i < asset.morphMeshes.length; i++) {
      const mesh = asset.morphMeshes[i];
      const dict = mesh.morphTargetDictionary;
      const inf = mesh.morphTargetInfluences;
      if (!dict || !inf) continue;
      for (let m = 0; m < MORPH_NAMES.length; m++) {
        const name = MORPH_NAMES[m];
        const idx = dict[name];
        if (idx !== undefined && idx >= 0 && idx < inf.length) {
          inf[idx] = clamp(safeNum(morphWeights[name], 0), 0, 1);
        }
      }
    }
  }

  /** GLBモデルをキャッシュ付きで非同期ロード（同一IDの並行リクエストも自動統合） */
  function loadFriendAsset(def) {
    if (modelCache.has(def.id)) {
      return Promise.resolve(modelCache.get(def.id));
    }
    if (loadingPromises.has(def.id)) {
      return loadingPromises.get(def.id);
    }

    const promise = new Promise((resolve, reject) => {
      loader.load(
        def.modelUrl,
        (gltf) => {
          try {
            const prepared = prepareFriendAsset(def, gltf);
            modelCache.set(def.id, prepared);
            loadingPromises.delete(def.id);
            resolve(prepared);
          } catch (err) {
            loadingPromises.delete(def.id);
            reject(err);
          }
        },
        undefined,
        (err) => {
          loadingPromises.delete(def.id);
          reject(err);
        }
      );
    });

    loadingPromises.set(def.id, promise);
    return promise;
  }

  /** Follow & Play ステートへ切り替え */
  function enterFollowState(preferOppositeSide = false) {
    aiState = 'follow';
    aiStateRemainSec = randRange(3.6, 5.6);
    const spot = pickCompanionSpot(lastHamsterX, lastHamsterZ, curX, curZ, lastLocation, preferOppositeSide);
    targetX = spot.x;
    targetZ = spot.z;
  }

  /** Chat & Cheer Together ステートへ切り替え */
  function enterChatState(durationMinSec = 3.6, durationMaxSec = 5.4) {
    aiState = 'chat';
    aiStateRemainSec = randRange(durationMinSec, durationMaxSec);
    chatFxCooldownSec = randRange(0.45, 0.95);
  }

  /** 2匹でかけっこモード（10秒）の完了処理（報酬＆日記コールバック発火） */
  function finishChasePlay() {
    if (!chaseActive) return;
    chaseActive = false;
    chaseElapsedSec = 0;
    const finishedFriend = activeFriend;

    // 喜びの着地＆おしゃべり応援モードへスムーズに戻る
    enterChatState(4.2, 5.8);
    tapHappyRemainSec = Math.max(tapHappyRemainSec, 3.4);
    tapGiggleRemainSec = Math.max(tapGiggleRemainSec, 2.2);
    tapHopVel = 0.24;
    triggerSquish(1.1);

    if (finishedFriend) {
      const persona = FRIEND_PERSONA[finishedFriend.id] || FRIEND_PERSONA.mochifuku;
      emitChime([523.25, 659.25, 783.99, 1046.5], 0.072);
      emitBurstFX('✨', 5);
      const fxPos = getFriendScreenFxPos(0.015);
      emitFX('💖', fxPos.xPct, fxPos.yPct);
      emitSay(persona.chaseFinish || `${finishedFriend.emoji} かけっこ楽しかったね〜！また遊ぼう♪`, 3400);

      const diaryMsg = `${finishedFriend.emoji} ${finishedFriend.name}と2匹で元気いっぱいかけっこして遊んだよ！🐾✨`;
      emitFriendAction({
        friend: finishedFriend,
        diaryMsg,
        coins: CHASE_REWARD_COINS,
        exp: CHASE_REWARD_EXP,
        mood: CHASE_REWARD_MOOD,
      });
    }
  }

  // ==========================================================================
  // 6. 公開APIメソッド実装
  // ==========================================================================

  /**
   * おともだちを招待して3Dシーンに登場させる（Promiseを返す）。
   * friendId 省略／null 時は、現在訪問中の子以外からランダムに選択する。
   */
  async function inviteFriend(friendId = null) {
    // 招待するキャラクター定義を決定
    let targetDef = null;
    if (friendId) {
      targetDef = FRIENDS_CATALOG.find((f) => f.id === friendId) || null;
    }
    if (!targetDef) {
      const candidates = activeFriend
        ? FRIENDS_CATALOG.filter((f) => f.id !== activeFriend.id)
        : FRIENDS_CATALOG;
      const pool = candidates.length > 0 ? candidates : FRIENDS_CATALOG;
      targetDef = pool[Math.floor(Math.random() * pool.length)];
    }

    // すでに同じおともだちが訪問中なら再ロードせず嬉しそうに再あいさつ！
    if (activeFriend && activeFriend.id === targetDef.id && activeAsset && friendRoot.visible) {
      tapHappyRemainSec = Math.max(tapHappyRemainSec, 2.6);
      tapGiggleRemainSec = Math.max(tapGiggleRemainSec, 1.5);
      tapHopVel = 0.22;
      triggerSquish(1.0);
      playFriendChirp(targetDef.id, true);
      const fxPos = getFriendScreenFxPos(0.01);
      emitFX(targetDef.emoji, fxPos.xPct, fxPos.yPct);
      const greet = pickNonRepeating(targetDef.greetings, lastGreetingLine);
      lastGreetingLine = greet;
      emitSay(greet, 3000);
      return activeFriend;
    }

    // 進行中のかけっこがあれば安全にリセット（未完了なので報酬は発生させない）
    chaseActive = false;
    chaseElapsedSec = 0;

    const myToken = ++inviteToken;
    let asset;
    try {
      asset = await loadFriendAsset(targetDef);
    } catch (err) {
      console.warn('[friends.js] おともだちGLBの読み込みに失敗しました:', targetDef.modelUrl, err);
      if (myToken === inviteToken) {
        emitSay('💦 おともだちが道に迷っちゃったみたい…もう一回呼んでみてね！', 2800);
      }
      return null;
    }

    // ロード中に別のおともだちが呼ばれた／帰ってもらった場合は反映をスキップ
    if (myToken !== inviteToken) {
      return activeFriend;
    }

    // 古いおともだちラッパーをルートから切り離す（キャッシュ自体は保持）
    if (activeAsset && activeAsset.wrapper.parent === friendRoot) {
      friendRoot.remove(activeAsset.wrapper);
    }

    // 新しいおともだちの姿勢・モーフを綺麗に初期化してアタッチ
    resetAssetPose(asset);
    activeFriend = targetDef;
    activeAsset = asset;
    friendRoot.add(asset.wrapper);
    friendRoot.visible = true;

    // 状態変数を初期化
    appearProgress = 0;
    moveSpeedSmooth = 0;
    turnRateSmooth = 0;
    walkCyclePhase = 0;
    prevHopSin = 0;
    tapHopY = 0;
    tapHopVel = 0;
    squishPos = 0;
    squishVel = 0;
    blinkPhase = -1;
    blinkTimer = 1.4 + Math.random() * 2.0;
    talkSyllableSeed = Math.random() * 100;

    morphWeights.blink = 0;
    morphWeights.mouthOpen = 0.25;
    morphWeights.happy = 0.85;
    morphWeights.sleepy = 0;
    morphWeights.pout = 0;
    morphWeights.squish = 0.25;
    applyMorphWeights(asset);

    // ハムスターの隣（重ならずカメラからよく見える位置）へ配置
    const spawnSpot = pickCompanionSpot(lastHamsterX, lastHamsterZ, -0.05, 0.03, lastLocation, false);
    const safeSpawn = resolveSafePosition(spawnSpot.x, spawnSpot.z, lastHamsterX, lastHamsterZ, lastLocation);
    curX = safeSpawn.x;
    curZ = safeSpawn.z;
    targetX = safeSpawn.x;
    targetZ = safeSpawn.z;

    // 登場時はハムスターの方を向きつつ、少しカメラ寄りへ可愛く振り向く
    curRotY = Math.atan2(lastHamsterX - curX, lastHamsterZ - curZ);
    friendRoot.position.set(curX, baseFloorY, curZ);
    friendRoot.rotation.set(0, curRotY, 0);
    friendRoot.scale.set(0.01, 0.01, 0.01);

    // 登場直後は少しおしゃべり＆ごあいさつしてから楽しくついて回る！
    enterChatState(3.2, 4.4);
    chatTalkCooldownSec = 16.0;
    tapHappyRemainSec = 2.8;
    tapGiggleRemainSec = 1.6;
    triggerSquish(0.95);

    // 歓迎サウンド・エフェクト・あいさつセリフ
    const persona = FRIEND_PERSONA[targetDef.id] || FRIEND_PERSONA.mochifuku;
    emitChime(persona.welcomeNotes || [523.25, 659.25, 783.99], 0.07);
    emitBurstFX(targetDef.emoji, 3);
    const fxPos = getFriendScreenFxPos(0.01);
    emitFX('✨', fxPos.xPct, fxPos.yPct);

    const greeting = pickNonRepeating(targetDef.greetings, lastGreetingLine);
    lastGreetingLine = greeting;
    emitSay(greeting, 3200);

    return activeFriend;
  }

  /**
   * 訪問中のおともだちにお別れして3Dシーンから非表示・クリアする。
   */
  function dismissFriend() {
    // 非同期ロード中の招待も確実にキャンセル
    inviteToken++;
    chaseActive = false;
    chaseElapsedSec = 0;

    if (!activeFriend && !activeAsset) {
      friendRoot.visible = false;
      return false;
    }

    const leaving = activeFriend;
    if (activeAsset && activeAsset.wrapper.parent === friendRoot) {
      friendRoot.remove(activeAsset.wrapper);
    }
    friendRoot.visible = false;
    activeFriend = null;
    activeAsset = null;

    emitChime([659.25, 587.33, 523.25], 0.065);
    const fxPos = getFriendScreenFxPos(0.01);
    emitFX('👋', fxPos.xPct, fxPos.yPct);
    const prefix = leaving ? `${leaving.emoji} ${leaving.shortName}：` : '';
    emitSay(`${prefix}👋 また遊びに来るね〜！`, 2800);
    return true;
  }

  /**
   * 2匹でかけっこモード（10秒間の元気な周回ダッシュ）を開始する！
   * 完了するとコイン・経験値・ごきげん・日記を onFriendAction 経由で付与する。
   */
  function startChasePlay() {
    if (!activeFriend || !activeAsset || !friendRoot.visible) {
      emitSay('🐾 先におともだちを遊びに呼んでね♪', 2400);
      return false;
    }

    chaseActive = true;
    chaseElapsedSec = 0;
    aiState = 'chase';
    chaseOrbitDir = Math.random() < 0.5 ? 1 : -1;
    chaseReversed = false;

    // 現在位置からスムーズに周回へ入れる初期軌道角度を計算
    const orbitCx = clamp(lastHamsterX * 0.45, -0.020, 0.020);
    const orbitCz = clamp(lastHamsterZ * 0.45 + 0.018, -0.002, 0.036);
    chaseOrbitAngle = Math.atan2(curZ - orbitCz, curX - orbitCx);
    chaseFxCooldownSec = 0.28;
    chaseStepToneCooldownSec = 0.18;

    // スタートの元気ジャンプ＆弾力＆かけ声
    tapHopVel = 0.25;
    triggerSquish(1.05);
    emitChime([523.25, 659.25, 783.99, 987.77], 0.055);
    emitBurstFX('🐾', 4);

    const persona = FRIEND_PERSONA[activeFriend.id] || FRIEND_PERSONA.mochifuku;
    emitSay(persona.chaseStart || `${activeFriend.emoji} 2匹でかけっこスタートだーっ！🐾`, 3000);
    return true;
  }

  /** おともだちが現在訪問表示中かどうか */
  function isVisiting() {
    return Boolean(activeFriend && activeAsset && friendRoot.visible);
  }

  /** 2匹でかけっこモードが現在実行中かどうか */
  function isChaseActive() {
    return Boolean(chaseActive && activeFriend && activeAsset && friendRoot.visible);
  }

  /** 現在訪問中のおともだちカタログ情報（未訪問時は null） */
  function getActiveFriend() {
    return activeFriend;
  }

  /**
   * 現在表示中のおともだち3Dルート（THREE.Object3D）を返す（未訪問時は null）。
   * game.html 側の Raycaster タップ判定にそのまま渡して利用できます。
   */
  function getFriendObject() {
    return (activeFriend && activeAsset && friendRoot.visible) ? friendRoot : null;
  }

  /**
   * 3D空間上のおともだちが直接タップされた時のリアクション！
   * ぷにょん弾力バネ squish + にっこり表情 + 鳴き声チャープ + 💖エフェクト + セリフ
   */
  function onFriendTap() {
    if (!activeFriend || !activeAsset || !friendRoot.visible) return false;

    // バネ弾力スクイッシュ＋嬉しいミニジャンプ
    triggerSquish(1.22);
    tapHopVel = Math.max(tapHopVel, 0.26);
    tapHappyRemainSec = Math.max(tapHappyRemainSec, 2.5);
    tapGiggleRemainSec = Math.max(tapGiggleRemainSec, 1.45);

    // 鳴き声チャープ＆ハートFX＆セリフ
    playFriendChirp(activeFriend.id, true);
    const fxPos = getFriendScreenFxPos(tapHopY + 0.012);
    emitFX('💖', fxPos.xPct, fxPos.yPct);
    emitBurstFX('💖', 3);

    const persona = FRIEND_PERSONA[activeFriend.id] || FRIEND_PERSONA.mochifuku;
    const line = pickNonRepeating(persona.tapLines, lastTapLine);
    lastTapLine = line;
    emitSay(line || `${activeFriend.emoji} ぷにっ♡ なでてくれてありがとう〜♪`, 2800);
    return true;
  }

  // ==========================================================================
  // 7. 毎フレーム更新ループ（移動AI・衝突回避・モーフ・二次揺れアニメ）
  // ==========================================================================

  /**
   * 毎フレームのアニメーション＆自律ソーシャルAI更新。
   * @param {number} nowMs performance.now() 相当の現在時刻（ms）
   * @param {number} dt 前フレームからの経過時間（秒）
   * @param {number} t 経過時間（秒）
   * @param {{ x?: number, y?: number, z?: number } | null} hamsterPos ひつじハムスターの現在3D座標
   * @param {'room'|'cafe'|'meadow'|string} location 現在のロケーションID
   */
  function update(nowMs, dt, t, hamsterPos, location = 'room') {
    const safeDt = clamp(safeNum(dt, 0.016), 0, 0.05);
    const safeT = safeNum(t, safeNum(nowMs, internalTime * 1000) * 0.001);

    const hx = safeNum(hamsterPos?.x, lastHamsterX);
    const hz = safeNum(hamsterPos?.z, lastHamsterZ);
    const loc = (typeof location === 'string' && LOCATION_BOUNDS[location]) ? location : 'room';
    const locationChanged = loc !== lastLocation;
    lastHamsterX = hx;
    lastHamsterZ = hz;
    lastLocation = loc;

    // おともだちが未訪問の時はCPU負荷ゼロで早期リターン
    if (!activeFriend || !activeAsset || !friendRoot.visible) return;

    internalTime += safeDt;

    // タップ余韻・おしゃべりクールダウンなどのカウントダウン進行
    if (tapHappyRemainSec > 0) tapHappyRemainSec = Math.max(0, tapHappyRemainSec - safeDt);
    if (tapGiggleRemainSec > 0) tapGiggleRemainSec = Math.max(0, tapGiggleRemainSec - safeDt);
    if (chatTalkCooldownSec > 0) chatTalkCooldownSec = Math.max(0, chatTalkCooldownSec - safeDt);

    // お出かけ先へ移動した場合は、新しい場所の安全領域へ位置をスムーズに再補正
    if (locationChanged) {
      const relocated = resolveSafePosition(curX, curZ, hx, hz, loc);
      curX = relocated.x;
      curZ = relocated.z;
      if (!chaseActive) {
        enterFollowState(false);
      }
    }

    // ------------------------------------------------------------------------
    // A. ポップイン登場の弾力スケール演出（0.42秒でぽよんと等倍へ収束）
    // ------------------------------------------------------------------------
    if (appearProgress < 1) {
      appearProgress = Math.min(1, appearProgress + safeDt / 0.42);
      const p = appearProgress;
      // なめらかな弾性オーバーシュート（着地時に少し横にぷにっと広がる）
      const overshoot = 1 + Math.sin(p * Math.PI) * 0.14 * (1 - p);
      const easeOut = 1 - Math.pow(1 - p, 3);
      const sY = clamp(easeOut * overshoot, 0.01, 1.15);
      const sXZ = clamp(easeOut * (1 + (1 - overshoot) * 0.45), 0.01, 1.15);
      friendRoot.scale.set(sXZ, sY, sXZ);
      if (appearProgress >= 1) {
        friendRoot.scale.set(1, 1, 1);
      }
    } else {
      friendRoot.scale.set(1, 1, 1);
    }

    // ------------------------------------------------------------------------
    // B. タップ／喜びの縦ミニホップ物理（重力＋着地スクイッシュ）
    // ------------------------------------------------------------------------
    if (tapHopY > 0 || tapHopVel > 0) {
      tapHopVel -= 1.85 * safeDt;
      tapHopY += tapHopVel * safeDt;
      if (tapHopY <= 0) {
        tapHopY = 0;
        if (tapHopVel < -0.06) {
          triggerSquish(0.75);
        }
        tapHopVel = 0;
      }
    }

    // ------------------------------------------------------------------------
    // C. 自律ソーシャルAI（Follow & Play / Chat & Cheer / 10秒 Chase Play）
    // ------------------------------------------------------------------------
    let desiredX = curX;
    let desiredZ = curZ;
    let desiredRotY = curRotY;
    let maxSpeed = 0.062;
    let locomotionHopAmp = 0;
    let locomotionHopFreq = 0;

    if (chaseActive) {
      // ---- 3) 2匹でかけっこモード（10秒間）----
      chaseElapsedSec += safeDt;
      const chaseDurationSec = CHASE_DURATION_MS / 1000;
      if (chaseElapsedSec >= chaseDurationSec) {
        finishChasePlay();
      } else {
        // 中盤（5秒地点）で楽しく周回方向を反転し、ミニジャンプ＆応援！
        if (!chaseReversed && chaseElapsedSec >= chaseDurationSec * 0.5) {
          chaseReversed = true;
          chaseOrbitDir *= -1;
          tapHopVel = Math.max(tapHopVel, 0.21);
          triggerSquish(0.85);
          playFriendChirp(activeFriend.id, true);
          const fxPos = getFriendScreenFxPos(0.015);
          emitFX('✨', fxPos.xPct, fxPos.yPct);
        }

        // ラグ中央とハムスター位置をブレンドした安全な周回中心（角や家具裏に行かない）
        const orbitCx = clamp(hx * 0.42, -0.020, 0.020);
        const orbitCz = clamp(hz * 0.42 + 0.018, -0.002, 0.036);

        // 軌道角を元気に進め、わずかに楕円うねりを加えて「追いかけっこ」感を演出
        const angularVel = 3.25; // rad/s
        chaseOrbitAngle += chaseOrbitDir * angularVel * safeDt;
        const rX = 0.066 + Math.sin(safeT * 3.1) * 0.006;
        const rZ = 0.056 + Math.cos(safeT * 2.7) * 0.006;

        const rawGoalX = orbitCx + Math.cos(chaseOrbitAngle) * rX;
        const rawGoalZ = orbitCz + Math.sin(chaseOrbitAngle) * rZ;
        const safeGoal = resolveSafePosition(rawGoalX, rawGoalZ, hx, hz, loc);

        desiredX = safeGoal.x;
        desiredZ = safeGoal.z;
        maxSpeed = 0.175;
        locomotionHopAmp = 0.016;
        locomotionHopFreq = 16.5;

        // 定期的に足あと🐾／キラキラ✨エフェクト＆軽快なステップ音を鳴らす
        chaseFxCooldownSec -= safeDt;
        if (chaseFxCooldownSec <= 0) {
          chaseFxCooldownSec = randRange(0.52, 0.82);
          const fxPos = getFriendScreenFxPos(0.012);
          const em = CHASE_FX_EMOJIS[Math.floor(Math.random() * CHASE_FX_EMOJIS.length)];
          emitFX(em, fxPos.xPct, fxPos.yPct);
        }
        chaseStepToneCooldownSec -= safeDt;
        if (chaseStepToneCooldownSec <= 0) {
          chaseStepToneCooldownSec = randRange(0.42, 0.62);
          const persona = FRIEND_PERSONA[activeFriend.id] || FRIEND_PERSONA.mochifuku;
          emitTone(persona.chirpBaseHz * randRange(0.95, 1.22), 0.042, 'triangle', 0.035, 0);
        }
      }
    }

    if (!chaseActive && aiState === 'follow') {
      // ---- 1) Follow & Play（ハムスターの近くへぴょこぴょこ追従）----
      aiStateRemainSec -= safeDt;
      const distHamToTarget = Math.hypot(targetX - hx, targetZ - hz);
      const distCurToHam = Math.hypot(curX - hx, curZ - hz);

      // ハムスターが大きく動いた・目標点が近すぎる場合は同伴スポットを更新
      if (distHamToTarget < MIN_HAMSTER_SPACING + 0.003 || distHamToTarget > 0.088 || distCurToHam > 0.105) {
        const spot = pickCompanionSpot(hx, hz, curX, curZ, loc, false);
        targetX = spot.x;
        targetZ = spot.z;
      }

      const safeGoal = resolveSafePosition(targetX, targetZ, hx, hz, loc);
      desiredX = safeGoal.x;
      desiredZ = safeGoal.z;
      maxSpeed = 0.064;
      locomotionHopAmp = 0.011;
      locomotionHopFreq = 11.0;

      const distToGoal = Math.hypot(desiredX - curX, desiredZ - curZ);
      if (distToGoal < 0.007 || aiStateRemainSec <= 0) {
        // 到着したらおしゃべり＆応援モードへ！
        enterChatState();
      }
    } else if (!chaseActive && aiState === 'chat') {
      // ---- 2) Chat & Cheer Together（ハムスターの方を向いておしゃべり＆応援）----
      aiStateRemainSec -= safeDt;
      desiredX = curX;
      desiredZ = curZ;
      maxSpeed = 0.045;

      // ハムスターが遠くへ歩き出したらすぐ追いかける！
      const distToHam = Math.hypot(curX - hx, curZ - hz);
      if (distToHam > 0.095) {
        enterFollowState(false);
      } else if (aiStateRemainSec <= 0) {
        // しばらくおしゃべりしたら反対側へぽてぽて移動して遊び続ける
        enterFollowState(true);
      } else {
        // 定期的に 💬 / 🎵 / 💖 のおしゃべりエフェクトをぽわっと出す
        chatFxCooldownSec -= safeDt;
        if (chatFxCooldownSec <= 0) {
          chatFxCooldownSec = randRange(1.65, 2.45);
          const fxPos = getFriendScreenFxPos(0.012);
          const em = CHAT_FX_EMOJIS[Math.floor(Math.random() * CHAT_FX_EMOJIS.length)];
          emitFX(em, fxPos.xPct, fxPos.yPct);
        }
        // たまにさりげなく一言おしゃべり（長いクールダウンで邪魔しない設計）
        if (chatTalkCooldownSec <= 0 && tapHappyRemainSec <= 0) {
          chatTalkCooldownSec = randRange(20.0, 28.0);
          const persona = FRIEND_PERSONA[activeFriend.id] || FRIEND_PERSONA.mochifuku;
          const line = pickNonRepeating(persona.chatLines, lastChatLine);
          lastChatLine = line;
          emitSay(line, 2600);
        }
      }
    }

    // ------------------------------------------------------------------------
    // D. 滑らかな移動ステアリング＋毎フレーム絶対めり込み防止制約の適用
    // ------------------------------------------------------------------------
    const prevX = curX;
    const prevZ = curZ;
    const dxGoal = desiredX - curX;
    const dzGoal = desiredZ - curZ;
    const distGoal = Math.hypot(dxGoal, dzGoal);

    let stepX = curX;
    let stepZ = curZ;
    if (distGoal > 0.0015 && safeDt > 0) {
      const stepDist = Math.min(distGoal, maxSpeed * safeDt);
      stepX = curX + (dxGoal / distGoal) * stepDist;
      stepZ = curZ + (dzGoal / distGoal) * stepDist;
    }

    // 毎フレーム必ずプレイ範囲・家具回避・ハムスター最小間隔(0.046m)を解決
    const resolved = resolveSafePosition(stepX, stepZ, hx, hz, loc);
    curX = resolved.x;
    curZ = resolved.z;

    const frameDx = curX - prevX;
    const frameDz = curZ - prevZ;
    const instSpeed = safeDt > 1e-4 ? Math.hypot(frameDx, frameDz) / safeDt : 0;
    const speedBlend = 1 - Math.exp(-safeDt * 12);
    moveSpeedSmooth += (instSpeed - moveSpeedSmooth) * speedBlend;

    // 向き（+Zが正面）: 移動中は進行方向を向き、停止／おしゃべり時はハムスターを見つめる
    if (chaseActive && instSpeed > 0.012) {
      desiredRotY = Math.atan2(frameDx, frameDz);
    } else if (aiState === 'follow' && distGoal > 0.012 && instSpeed > 0.008) {
      desiredRotY = Math.atan2(frameDx, frameDz);
    } else {
      // ハムスターの方を向く（ただしタップ直後は少しカメラ側へ愛嬌を振り向く）
      const lookX = tapHappyRemainSec > 0 ? (hx * 0.45) : hx;
      const lookZ = tapHappyRemainSec > 0 ? Math.max(hz, curZ + 0.065) : hz;
      desiredRotY = Math.atan2(lookX - curX, lookZ - curZ);
    }

    const yawDelta = angleDiff(curRotY, desiredRotY);
    const turnAlpha = 1 - Math.exp(-safeDt * (chaseActive ? 13.0 : 8.5));
    const appliedYaw = yawDelta * turnAlpha;
    curRotY = angleDiff(0, curRotY + appliedYaw);

    const instTurnRate = safeDt > 1e-4 ? appliedYaw / safeDt : 0;
    turnRateSmooth += (instTurnRate - turnRateSmooth) * (1 - Math.exp(-safeDt * 10));

    // ------------------------------------------------------------------------
    // E. ホップ軌道（hopArc）＆着地スクイッシュ判定
    // ------------------------------------------------------------------------
    let hopArcY = 0;
    const moveFactor = clamp(moveSpeedSmooth / (chaseActive ? 0.12 : 0.048), 0, 1);

    if (moveFactor > 0.08 && locomotionHopFreq > 0) {
      walkCyclePhase += safeDt * locomotionHopFreq * (0.65 + 0.45 * moveFactor);
      const rawSin = Math.sin(walkCyclePhase);
      // 絶対値サイン波でぴょんぴょん弾む可愛らしいホップ軌道を作る
      const absSin = Math.abs(rawSin);
      hopArcY = Math.pow(absSin, 0.78) * locomotionHopAmp * moveFactor;

      // サイン波のゼロ交差（＝足が地面に着地した瞬間）でぷにっと着地スクイッシュ！
      if ((prevHopSin > 0 && rawSin <= 0) || (prevHopSin < 0 && rawSin >= 0)) {
        triggerSquish(chaseActive ? 0.48 : 0.30);
      }
      prevHopSin = rawSin;
    } else if (aiState === 'chat') {
      // おしゃべり＆応援中の軽やかなリズム小弾み
      const cheerWave = Math.max(0, Math.sin(internalTime * 5.6));
      hopArcY = cheerWave * 0.0038;
      prevHopSin = 0;
    } else {
      prevHopSin = 0;
    }

    const totalHopY = Math.max(0, hopArcY + tapHopY);
    friendRoot.position.set(curX, baseFloorY + totalHopY, curZ);
    friendRoot.rotation.set(0, curRotY, 0);

    // ------------------------------------------------------------------------
    // F. モーフターゲット計算（blink / happy / mouthOpen / squish / sleepy / pout）
    // ------------------------------------------------------------------------
    const isTapHappy = tapHappyRemainSec > 0;
    const isTapGiggle = tapGiggleRemainSec > 0;

    // 1) 笑顔モーフ（happy）
    let targetHappy = 0.30;
    if (isTapHappy) {
      targetHappy = 1.0;
    } else if (chaseActive) {
      targetHappy = 0.92;
    } else if (aiState === 'chat') {
      targetHappy = 0.85;
    } else {
      targetHappy = 0.34;
    }
    const exprRate = 1 - Math.exp(-safeDt * 10.5);
    morphWeights.happy += (targetHappy - morphWeights.happy) * exprRate;
    morphWeights.sleepy += (0 - morphWeights.sleepy) * exprRate;
    morphWeights.pout += (0 - morphWeights.pout) * exprRate;

    // 2) 自然なランダム瞬き（blink）
    //    にっこり弧目（happy）が強い時は二重変形を防ぐため自動的に減衰させる
    let targetBlink = 0;
    if (blinkPhase >= 0) {
      blinkPhase += safeDt / blinkDuration;
      if (blinkPhase >= 1) {
        blinkPhase = -1;
        if (pendingDoubleBlink) {
          pendingDoubleBlink = false;
          blinkTimer = 0.095;
        } else {
          blinkTimer = 2.1 + Math.random() * 3.0;
        }
      } else {
        const p = blinkPhase;
        targetBlink = p < 0.42
          ? Math.sin((p / 0.42) * Math.PI * 0.5)
          : Math.cos(((p - 0.42) / 0.58) * Math.PI * 0.5);
      }
    } else {
      blinkTimer -= safeDt;
      if (blinkTimer <= 0) {
        blinkPhase = 0;
        blinkDuration = 0.16;
        pendingDoubleBlink = Math.random() < 0.20;
      }
    }
    const eyeArcGuard = Math.max(0, 1 - morphWeights.happy * 1.2);
    morphWeights.blink = clamp(targetBlink * eyeArcGuard, 0, 1);

    // 3) 口パク・おしゃべり＆うきうき笑顔口（mouthOpen）
    let targetMouth = 0.08;
    const st = internalTime + talkSyllableSeed;
    if (isTapGiggle) {
      // タップ直後のうれしそうな「えへへっ♪」口パク
      targetMouth = clamp(0.48 + 0.36 * Math.sin(st * 17.5), 0.15, 0.92);
    } else if (chaseActive) {
      // かけっこ中の元気な笑い声パクパク
      targetMouth = clamp(0.42 + 0.34 * Math.sin(st * 14.8) + 0.16 * Math.cos(st * 9.2), 0.18, 0.90);
    } else if (aiState === 'chat') {
      // 自然な音節リズムの「パ・ク・パ・ク」おしゃべり
      const pauseGate = Math.sin(st * 1.45) > -0.55 ? 1.0 : 0.12;
      const syllable =
        0.50 +
        0.33 * Math.sin(st * 13.0) +
        0.21 * Math.sin(st * 21.3 + 1.1) +
        0.12 * Math.cos(st * 7.6);
      targetMouth = clamp(syllable * pauseGate, 0.06, 0.92);
    } else {
      // Follow中はにっこり少し口元が開いた可愛い待機表情
      targetMouth = 0.12 + 0.07 * Math.sin(internalTime * 4.2);
    }
    const mouthRate = 1 - Math.exp(-safeDt * 22);
    morphWeights.mouthOpen += (targetMouth - morphWeights.mouthOpen) * mouthRate;

    // 4) もちもち弾力スクイッシュ（バネ減衰物理＋やさしい呼吸）
    const springK = 135;
    const damping = 9.8;
    const acc = -springK * squishPos - damping * squishVel;
    squishVel += acc * safeDt;
    squishPos += squishVel * safeDt;
    if (Math.abs(squishPos) < 0.0005 && Math.abs(squishVel) < 0.0005) {
      squishPos = 0;
      squishVel = 0;
    }

    const breathSpeed = chaseActive ? 5.5 : aiState === 'chat' ? 4.2 : 2.5;
    const breathAmp = chaseActive ? 0.14 : aiState === 'chat' ? 0.12 : 0.08;
    const breath = (Math.sin(internalTime * breathSpeed) * 0.5 + 0.5) * breathAmp;
    const chatBounce = aiState === 'chat' ? morphWeights.mouthOpen * 0.10 : 0;
    morphWeights.squish = clamp(breath + chatBounce + squishPos, 0, 1);

    // 全メッシュへ安全に反映
    applyMorphWeights(activeAsset);

    // ------------------------------------------------------------------------
    // G. 二次モーション（体幹傾き・腕パタパタ・小足ステップ・しっぽ・耳・頭飾り）
    // ------------------------------------------------------------------------
    updateSecondaryRigMotion(activeAsset, moveFactor, totalHopY, isTapHappy);
  }

  /** GLB内の名前付きリグパーツに可愛らしい二次揺れ・歩行・応援モーションを適用する */
  function updateSecondaryRigMotion(asset, moveFactor, totalHopY, isTapHappy) {
    const { nodes, restRot, restPos } = asset;
    const tt = internalTime;

    // 1) BodyPivot: 走りの前傾＆バンク角、おしゃべり揺れ、もちリバウンド
    if (nodes.bodyPivot && restRot.bodyPivot && restPos.bodyPivot) {
      const r0 = restRot.bodyPivot;
      const p0 = restPos.bodyPivot;

      let rx = 0;
      let ry = 0;
      let rz = 0;
      let py = 0;

      if (chaseActive) {
        // かけっこ中: ぐっと前傾＋旋回内側へのバンク＋元気な左右スウェイ
        rx = 0.14 + Math.sin(walkCyclePhase * 2) * 0.03;
        rz = clamp(-turnRateSmooth * 0.045, -0.22, 0.22) + Math.sin(walkCyclePhase) * 0.075;
      } else if (moveFactor > 0.08) {
        // とことこ移動中: 可愛いよちよち左右ロール＆軽い前傾
        rx = 0.065 * moveFactor;
        rz = Math.sin(walkCyclePhase) * 0.085 * moveFactor;
      } else if (aiState === 'chat' || isTapHappy) {
        // おしゃべり＆喜び応援: にこにこ左右ゆらゆら＋話しながら少しうなずき
        rz = Math.sin(tt * 5.2) * 0.065;
        rx = -0.025 - morphWeights.mouthOpen * 0.045;
      } else {
        rz = Math.sin(tt * 1.8) * 0.028;
        ry = Math.sin(tt * 1.0) * 0.035;
      }

      // もちバネが伸び側（負のsquish）にある時の上方向リバウンド
      if (squishPos < 0) {
        py += -squishPos * 0.08;
      }

      nodes.bodyPivot.rotation.set(r0.x + rx, r0.y + ry, r0.z + rz);
      nodes.bodyPivot.position.set(p0.x, p0.y + py, p0.z);
    }

    // 2) Arm_L / Arm_R: かけっこ・おしゃべり・タップ時の腕／羽パタパタ
    if (nodes.armL && nodes.armR && restRot.armL && restRot.armR) {
      const rL = restRot.armL;
      const rR = restRot.armR;
      let flapL = 0;
      let flapR = 0;
      let swingL = 0;
      let swingR = 0;

      if (chaseActive || isTapHappy) {
        const wave = Math.sin(tt * 14.0) * 0.36 + 0.26;
        flapL = wave;
        flapR = wave;
      } else if (aiState === 'chat') {
        const wave = Math.sin(tt * 9.5) * 0.24 + 0.16 + morphWeights.mouthOpen * 0.14;
        flapL = wave;
        flapR = wave;
      } else if (moveFactor > 0.08) {
        swingL = Math.sin(walkCyclePhase) * 0.34 * moveFactor;
        swingR = -swingL;
        flapL = 0.10 * moveFactor;
        flapR = 0.10 * moveFactor;
      } else {
        const idleFlap = Math.sin(tt * 2.4) * 0.08;
        flapL = idleFlap;
        flapR = idleFlap;
      }

      nodes.armL.rotation.set(rL.x + swingL, rL.y, rL.z + flapL);
      nodes.armR.rotation.set(rR.x + swingR, rR.y, rR.z - flapR);
    }

    // 3) Foot_L / Foot_R: 移動中のぴょこぴょこ小足ステップ（床下へ沈まないよう必ず py >= 0！）
    if (nodes.footL && nodes.footR && restPos.footL && restPos.footR) {
      const pL = restPos.footL;
      const pR = restPos.footR;
      if (moveFactor > 0.08) {
        const sL = Math.max(0, Math.sin(walkCyclePhase));
        const sR = Math.max(0, -Math.sin(walkCyclePhase));
        const lift = (chaseActive ? 0.065 : 0.045) * moveFactor;
        const stride = (chaseActive ? 0.075 : 0.050) * moveFactor;
        nodes.footL.position.set(pL.x, pL.y + sL * lift, pL.z + Math.cos(walkCyclePhase) * stride);
        nodes.footR.position.set(pR.x, pR.y + sR * lift, pR.z - Math.cos(walkCyclePhase) * stride);
      } else {
        nodes.footL.position.copy(pL);
        nodes.footR.position.copy(pR);
      }
    }

    // 4) Tail: ゆきまる・ころりすの元気なしっぽフリフリ
    if (nodes.tail && restRot.tail) {
      const rT = restRot.tail;
      const wagSpeed = chaseActive ? 14.0 : (aiState === 'chat' || isTapHappy) ? 9.8 : 4.2;
      const wagAmp = chaseActive ? 0.34 : (aiState === 'chat' || isTapHappy) ? 0.26 : 0.14;
      nodes.tail.rotation.set(
        rT.x + (chaseActive || aiState === 'chat' ? 0.09 : 0),
        rT.y + Math.sin(tt * wagSpeed) * wagAmp,
        rT.z
      );
    }

    // 5) Ear_L / Ear_R: ころりすのお耳ぴょこぴょこ
    if (nodes.earL && nodes.earR && restRot.earL && restRot.earR) {
      const rL = restRot.earL;
      const rR = restRot.earR;
      const perk = morphWeights.happy * 0.15 + Math.sin(tt * (chaseActive ? 11.0 : 3.6)) * 0.05;
      nodes.earL.rotation.set(rL.x, rL.y, rL.z + perk);
      nodes.earR.rotation.set(rR.x, rR.y, rR.z - perk);
    }

    // 6) HeadAccessory: 苺・バター・木の実・どんぐり帽のぷるぷる遅延揺れ
    if (nodes.accessory && restRot.accessory) {
      const rA = restRot.accessory;
      const wobbleZ = Math.sin(tt * (chaseActive ? 8.5 : 4.0) - 0.5) * (chaseActive ? 0.09 : 0.048);
      const bouncePitch = clamp(-squishVel * 0.016 - totalHopY * 3.5, -0.18, 0.18);
      nodes.accessory.rotation.set(rA.x + bouncePitch, rA.y, rA.z + wobbleZ);
    }
  }

  // 公開APIオブジェクトを返却
  return {
    inviteFriend,
    dismissFriend,
    startChasePlay,
    isVisiting,
    isChaseActive,
    getActiveFriend,
    getFriendObject,
    onFriendTap,
    update,
  };
}
