/**
 * 🛝 2階建て木製ロフト＆すべり台アスレチック（Cozy 2-Story Wooden Loft & Slide Playground）
 *
 * 3Dひつじハムスター生活ゲーム専用の室内3D遊具＆インタラクティブ演出モジュールです。
 *
 * ============================================================================
 * お部屋3D座標マップ＆ゼロ・クリッピング検証（全既存プロップとの干渉ゼロ保証）
 * ============================================================================
 *  - 床面: floorY = 0.003 / 奥壁: z = -0.145 / 腰壁トリム前面: z = -0.130
 *  - 窓枠: x ∈ [-0.076, +0.076], y ∈ [0.133, 0.257], 窓台前面: z = -0.123
 *  - 既存家具の正確な3D占有範囲（回転含む）:
 *      1. 回し車: (-0.105, 0, -0.036), rotation.y = +0.42
 *         → 回転ドラム(半径0.0845, 幅0.071)の右奥縁は
 *           z=-0.100付近で x≈-0.041、z=-0.065付近で x≈-0.025 まで張り出す
 *      2. クッションベッド: (0.102, 0, -0.018), 外半径 0.065, y ∈ [0, 0.034]
 *         → 左縁は z=-0.065で x≈+0.056、z=-0.022で x≈+0.037
 *      3. ナイトスタンド: (0.128, 0, -0.095), x ∈ [0.094, 0.162], z ∈ [-0.123, -0.068]
 *      4. 多肉植物: (-0.095, 0, -0.108), 半径 0.018, x ∈ [-0.113, -0.077]
 *      5. 模様替え本棚: (0.042, 0, -0.122), x ∈ [0.008, 0.076], z ∈ [-0.133, -0.111]
 *
 *  - 本ロフト＆すべり台の厳密クリアランス配置（窓の真下の中央クリアゾーン）:
 *      - ロフト本体中心: (+0.017, 0, -0.085)
 *      - デッキ天板上面: y = 0.068（幅 0.064: x ∈ [-0.015, +0.049], 奥行 0.040: z ∈ [-0.105, -0.065]）
 *        → 回し車ドラムから +13mm以上、本棚前面から +6.0mm以上、ベッドから +6.7mm以上、
 *          ナイトスタンドから +45mm、多肉植物から +62mm、腰壁トリムから +25mm、窓台下から +38mm確保！
 *      - 左前木製はしご（5段）: 床 (-0.002, floorY, -0.049) → デッキ上 (-0.002, 0.068, -0.065)
 *        → 回し車から +15mm以上、すべり台から +10mm以上確保！
 *      - 右前パステルすべり台: デッキ右前 (+0.028, 0.068, -0.065) → 着地マット (+0.006, floorY+0.004, -0.022)
 *        → ベッドから +9.5mm以上、回し車から +20mm以上確保！
 *      - `roomGroup` に直接追加されるため、お部屋（'room'）でのみ表示され、
 *        カフェや草原へのお出かけ時は自動で非表示になります。
 */
import * as THREE from 'three';

// ============================================================================
// 1. 空間座標＆アニメーション時間定数
// ============================================================================

const DEFAULT_FLOOR_Y = 0.003;

// ロフトプラットフォーム寸法（窓の真下・全プロップ完全クリアランス検証済み）
const LOFT_CENTER_X = 0.017;
const LOFT_CENTER_Z = -0.085;
const DECK_WIDTH = 0.064;  // x ∈ [-0.015, +0.049]
const DECK_DEPTH = 0.040;  // z ∈ [-0.105, -0.065]
const DECK_TOP_Y = 0.068;  // 2階デッキの上面高さ
const DECK_THICKNESS = 0.0055;

const DECK_X_MIN = LOFT_CENTER_X - DECK_WIDTH * 0.5;   // -0.015
const DECK_X_MAX = LOFT_CENTER_X + DECK_WIDTH * 0.5;   // +0.049
const DECK_Z_MIN = LOFT_CENTER_Z - DECK_DEPTH * 0.5;   // -0.105
const DECK_Z_MAX = LOFT_CENTER_Z + DECK_DEPTH * 0.5;   // -0.065

// 4隅の丸み付き木製支柱（半径 0.0038）
const POST_RADIUS = 0.0038;
const POST_INSET = 0.0045;
const POST_X_LEFT = DECK_X_MIN + POST_INSET;   // -0.0105
const POST_X_RIGHT = DECK_X_MAX - POST_INSET;  // +0.0445
const POST_Z_BACK = DECK_Z_MIN + POST_INSET;   // -0.1005
const POST_Z_FRONT = DECK_Z_MAX - POST_INSET;  // -0.0695
const RAIL_TOP_Y = 0.087;                      // 安全柵の手すり高さ（窓台 0.127 の十分下）
const RAIL_MID_Y = 0.073;

// 左前エッジの木製はしご（5段）
const LADDER_X = -0.002;
const LADDER_BOT_Z = -0.049;
const LADDER_TOP_Z = DECK_Z_MAX;               // -0.065
const LADDER_HALF_W = 0.0085;                  // 幅 17mm（左端 -0.0105 / 右端 +0.0065）
const LADDER_RUNG_COUNT = 5;
const LADDER_RUNG_FRACS = [0.14, 0.31, 0.48, 0.65, 0.82];

// 右前エッジの曲線パステルすべり台＆着地マット
const SLIDE_TOP_X = 0.028;
const SLIDE_TOP_Z = DECK_Z_MAX;                // -0.065
const SLIDE_BOT_X = 0.008;
const SLIDE_BOT_Z = -0.026;
const SLIDE_HALF_W = 0.0125;                   // 滑り面幅 25mm
const SLIDE_RAIL_HEIGHT = 0.0082;              // 左右ガード柵の高さ

const MAT_CENTER_X = 0.006;
const MAT_CENTER_Z = -0.022;
const MAT_HEIGHT = 0.004;
const MAT_RX = 0.021;
const MAT_RZ = 0.016;

// ハムスターアニメーション経由点（ロフト・はしご・すべり台と完全同期）
const HAM_LADDER_APPROACH_X = LADDER_X;
const HAM_LADDER_APPROACH_Z = -0.041;          // はしご正面の少し手前
const HAM_CLIMB_Z_OFFSET = 0.0055;             // はしご段にめり込まない手前オフセット
const HAM_DECK_ENTRY_X = 0.001;
const HAM_DECK_ENTRY_Z = -0.079;
const HAM_DECK_CHEER_X = 0.026;
const HAM_DECK_CHEER_Z = -0.079;
const HAM_LAND_FINAL_X = 0.006;
const HAM_LAND_FINAL_Z = -0.017;

// 5段階すべり台遊びシーケンス（合計 6.2 秒）
const PHASE1_END = 1.0;   // 0.0s .. 1.0s : はしごへトコトコ
const PHASE2_END = 2.7;   // 1.0s .. 2.7s : よいしょっ！はしご登り
const PHASE3_END = 3.7;   // 2.7s .. 3.7s : ロフトのてっぺんで「やっほー！✨」
const PHASE4_END = 4.9;   // 3.7s .. 4.9s : シューーーッ！すべり台滑走！
const TOTAL_DURATION = 6.2; // 4.9s .. 6.2s : ポヨンッと着地＆大喜び！

// 完了時ごほうび（指定仕様と完全一致）
const COMPLETE_REWARD = Object.freeze({
  coins: 10,
  exp: 12,
  mood: 18,
  diaryMsg: '🛝 2階建てロフトに登ってすべり台をシューッと滑った！',
});

// ============================================================================
// 2. 安全数値＆補間ヘルパー（ゼロNaN保証）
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

/**
 * 角度を [-PI, +PI] に正規化し、最短回転経路で補間する
 */
function normalizeAngle(rad) {
  let a = safeNum(rad, 0);
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function lerpAngle(a, b, alpha) {
  const diff = normalizeAngle(b - a);
  return normalizeAngle(a + diff * alpha);
}

/**
 * 任意のコールバックを安全に呼び出す（未指定や例外でもアニメーションを止めない）
 */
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

// ============================================================================
// 3. プロシージャル CanvasTexture 生成（sRGB・Nodeテスト時フォールバック付き）
// ============================================================================

function makeCanvasTexture(width, height, drawFn, repeat = null) {
  if (typeof document === 'undefined' || typeof document.createElement !== 'function') {
    return null;
  }
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) drawFn(ctx, width, height);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat[0], repeat[1]);
  }
  return tex;
}

/**
 * ぬくもりのあるハニーオーク木目テクスチャ（ロフト天板用）
 */
function makeWarmWoodTexture() {
  return makeCanvasTexture(256, 128, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#e8c48d');
    grad.addColorStop(0.5, '#dfba80');
    grad.addColorStop(1, '#d6ac6e');
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);

    // 細かな木目ライン
    for (let i = 0; i < 34; i++) {
      const y = (i / 34) * h;
      g.strokeStyle = i % 2 === 0 ? 'rgba(155, 102, 46, 0.14)' : 'rgba(255, 244, 222, 0.16)';
      g.lineWidth = 1.2 + (i % 3) * 0.5;
      g.beginPath();
      g.moveTo(0, y);
      for (let x = 0; x <= w; x += 32) {
        g.lineTo(x, y + Math.sin(x * 0.03 + i * 0.7) * 1.6);
      }
      g.stroke();
    }

    // 4枚の板継ぎ目（ミニチュア木工の可愛いディテール）
    const planks = 4;
    for (let p = 1; p < planks; p++) {
      const py = (p / planks) * h;
      g.fillStyle = 'rgba(138, 86, 36, 0.24)';
      g.fillRect(0, py - 1, w, 2);
      g.fillStyle = 'rgba(255, 248, 232, 0.22)';
      g.fillRect(0, py + 1, w, 1.5);
    }
  });
}

/**
 * 2階デッキの上の小さな星あしらいミニマットテクスチャ
 */
function makeLoftMiniRugTexture() {
  return makeCanvasTexture(128, 128, (g, w, h) => {
    const cx = w * 0.5;
    const cy = h * 0.5;
    g.fillStyle = '#fff5e6';
    g.fillRect(0, 0, w, h);

    // ふんわりパステルリング
    g.strokeStyle = '#f6c3d0';
    g.lineWidth = 8;
    g.beginPath();
    g.arc(cx, cy, 48, 0, Math.PI * 2);
    g.stroke();

    g.strokeStyle = '#b9e4d3';
    g.lineWidth = 4;
    g.setLineDash([7, 5]);
    g.beginPath();
    g.arc(cx, cy, 36, 0, Math.PI * 2);
    g.stroke();
    g.setLineDash([]);

    // 中央のかわいいお星さま
    drawStar2D(g, cx, cy, 18, 8.5, 5, '#ffd470');
  });
}

/**
 * つるつるパステルミント＆クリームのすべり面テクスチャ
 */
function makeSlideChuteTexture() {
  return makeCanvasTexture(128, 256, (g, w, h) => {
    // 縦方向：パステルミント〜やわらかクリームのツヤ感グラデーション
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0.0, '#c6eee0');
    grad.addColorStop(0.45, '#b6e6d5');
    grad.addColorStop(0.85, '#d6f2e7');
    grad.addColorStop(1.0, '#f4f7e8');
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);

    // 滑り方向に沿った光沢ハイライト帯
    g.fillStyle = 'rgba(255, 255, 255, 0.34)';
    g.fillRect(w * 0.14, 0, w * 0.11, h);
    g.fillStyle = 'rgba(255, 255, 255, 0.22)';
    g.fillRect(w * 0.74, 0, w * 0.08, h);

    // 左右フチのクリームライン
    g.fillStyle = '#fff5e2';
    g.fillRect(0, 0, 8, h);
    g.fillRect(w - 8, 0, 8, h);

    // 中央に可愛く並ぶちいさな星＆ドット装飾
    for (let i = 0; i < 6; i++) {
      const sy = 26 + i * 40;
      drawStar2D(g, w * 0.5, sy, 6.5, 3.0, 5, 'rgba(255, 250, 230, 0.78)');
      g.fillStyle = 'rgba(255, 235, 195, 0.55)';
      g.beginPath();
      g.arc(w * 0.34, sy + 18, 2.5, 0, Math.PI * 2);
      g.arc(w * 0.66, sy + 18, 2.5, 0, Math.PI * 2);
      g.fill();
    }
  });
}

/**
 * ふかふかパステルキルト着地マットテクスチャ
 */
function makeLandingMatTexture() {
  return makeCanvasTexture(256, 256, (g, w, h) => {
    const grad = g.createRadialGradient(w * 0.5, h * 0.5, 12, w * 0.5, h * 0.5, w * 0.52);
    grad.addColorStop(0, '#fffaf0');
    grad.addColorStop(0.68, '#fde9d4');
    grad.addColorStop(1, '#f8d8c2');
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);

    // やさしいダイヤキルトステッチ
    g.strokeStyle = 'rgba(176, 219, 200, 0.52)';
    g.lineWidth = 2.5;
    for (let i = -w; i < w * 2; i += 32) {
      g.beginPath();
      g.moveTo(i, 0);
      g.lineTo(i + h, h);
      g.stroke();
      g.beginPath();
      g.moveTo(i + h, 0);
      g.lineTo(i, h);
      g.stroke();
    }

    // 外周ステッチリング＆中央スター
    g.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    g.lineWidth = 4;
    g.setLineDash([10, 7]);
    g.beginPath();
    g.arc(w * 0.5, h * 0.5, w * 0.41, 0, Math.PI * 2);
    g.stroke();
    g.setLineDash([]);

    drawStar2D(g, w * 0.5, h * 0.5, 28, 13, 5, '#ffd775');
    drawStar2D(g, w * 0.5, h * 0.5, 15, 7, 5, '#fff4cf');
  });
}

function drawStar2D(g, x, y, outerR, innerR, points, fillStyle) {
  g.save();
  g.translate(x, y);
  g.fillStyle = fillStyle;
  g.beginPath();
  const step = Math.PI / points;
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = i * step - Math.PI * 0.5;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) g.moveTo(px, py);
    else g.lineTo(px, py);
  }
  g.closePath();
  g.fill();
  g.restore();
}

// ============================================================================
// 4. 3Dジオメトリ生成ヘルパー（すべり台曲線・3D星・支柱・ガーランド）
// ============================================================================

/**
 * 5芒星の立体メッシュジオメトリを生成（手すり飾り・ガーランド用）
 */
function createStar3DGeometry(outerR, innerR, depth = 0.0014) {
  const shape = new THREE.Shape();
  const points = 5;
  const step = Math.PI / points;
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = i * step + Math.PI * 0.5;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: depth * 0.28,
    bevelSize: outerR * 0.08,
    bevelSegments: 2,
  });
  geo.center();
  return geo;
}

/**
 * 2点間を結ぶ丸み付き木製シリンダーメッシュを作成（はしご側板・筋交いなど）
 */
function createSegmentCylinder(pA, pB, rTop, rBot, material, radialSegs = 10) {
  const dir = new THREE.Vector3().subVectors(pB, pA);
  const len = Math.max(0.0005, dir.length());
  const geo = new THREE.CylinderGeometry(rTop, rBot, len, radialSegs);
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.addVectors(pA, pB).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * すべり台の中心スプラインを生成（3Dメッシュ造形＆ハムスター滑走の両方で共有！）
 *  - 上端: デッキ右前 (+0.028, 0.068, -0.065) でなだらかに水平発進
 *  - 中腹: 気持ちよい傾斜で前方やや中央寄りへカーブ降下
 *  - 下端: 着地マット直前 (+0.008, floorY + 0.0045, -0.026) で優しく水平フレア
 */
function createSlideCurve(floorY) {
  const botY = floorY + MAT_HEIGHT + 0.0005;
  return new THREE.CatmullRomCurve3([
    new THREE.Vector3(SLIDE_TOP_X, DECK_TOP_Y, SLIDE_TOP_Z),
    new THREE.Vector3(0.0265, DECK_TOP_Y - 0.0042, -0.0585),
    new THREE.Vector3(0.0205, lerp(botY, DECK_TOP_Y, 0.56), -0.0480),
    new THREE.Vector3(0.0135, lerp(botY, DECK_TOP_Y, 0.21), -0.0365),
    new THREE.Vector3(SLIDE_BOT_X, botY, SLIDE_BOT_Z),
  ], false, 'centripetal', 0.45);
}

/**
 * スプライン上の位置 u における右手正規直交フレーム (right, normalUp, tangent) を計算
 */
function computeSlideFrame(curve, u, outPos, outRight, outUp, outTan) {
  const clampedU = clamp(u, 0, 1);
  curve.getPoint(clampedU, outPos);
  curve.getTangent(clampedU, outTan).normalize();
  // 世界UP (0,1,0) × tangent → 進行方向に向かって左・カメラから見て+X側（右）を指す
  outRight.set(outTan.z, 0, -outTan.x);
  if (outRight.lengthSq() < 1e-8) {
    outRight.set(1, 0, 0);
  } else {
    outRight.normalize();
  }
  outUp.crossVectors(outTan, outRight).normalize();
}

/**
 * スプラインに沿った厚みのある滑らかな凹面すべり台シュート（BufferGeometry）を生成
 *  - どの角度から見ても薄っぺらくならない閉断面構造（上面凹カーブ＋下面フラット）
 */
function buildSlideChuteGeometry(curve, segments = 28) {
  const halfW = SLIDE_HALF_W;
  const thickness = 0.0028;
  const cupRise = 0.0018;

  // 断面プロファイル（8頂点ループ: 左端上→凹面→右端上→右端下→左端下）
  // [rOffset, nOffset, uCoord]
  const profile = [
    [-halfW, cupRise, 0.0],
    [-halfW * 0.52, 0.0003, 0.24],
    [0.0, 0.0, 0.5],
    [halfW * 0.52, 0.0003, 0.76],
    [halfW, cupRise, 1.0],
    [halfW, -thickness, 1.0],
    [0.0, -thickness - 0.0004, 0.5],
    [-halfW, -thickness, 0.0],
  ];
  const ringCount = profile.length;

  const positions = [];
  const uvs = [];
  const indices = [];

  const p = new THREE.Vector3();
  const r = new THREE.Vector3();
  const n = new THREE.Vector3();
  const t = new THREE.Vector3();

  for (let i = 0; i <= segments; i++) {
    const v = i / segments;
    computeSlideFrame(curve, v, p, r, n, t);
    for (let j = 0; j < ringCount; j++) {
      const [ro, no, uTex] = profile[j];
      const vx = p.x + r.x * ro + n.x * no;
      const vy = p.y + r.y * ro + n.y * no;
      const vz = p.z + r.z * ro + n.z * no;
      positions.push(vx, vy, vz);
      uvs.push(uTex, v);
    }
  }

  // 側面（上面＋側面＋下面）を接続（法線が外側を向くワインディング）
  for (let i = 0; i < segments; i++) {
    const rowA = i * ringCount;
    const rowB = (i + 1) * ringCount;
    for (let j = 0; j < ringCount; j++) {
      const jNext = (j + 1) % ringCount;
      const a0 = rowA + j;
      const a1 = rowA + jNext;
      const b0 = rowB + j;
      const b1 = rowB + jNext;
      indices.push(a0, b0, a1);
      indices.push(a1, b0, b1);
    }
  }

  // 上端・下端のキャップ（きれいな閉じ口）
  const capStartCenterIdx = positions.length / 3;
  computeSlideFrame(curve, 0, p, r, n, t);
  positions.push(p.x, p.y - thickness * 0.4, p.z);
  uvs.push(0.5, 0);
  for (let j = 0; j < ringCount; j++) {
    const jNext = (j + 1) % ringCount;
    indices.push(capStartCenterIdx, j, jNext);
  }

  const lastRow = segments * ringCount;
  const capEndCenterIdx = positions.length / 3;
  computeSlideFrame(curve, 1, p, r, n, t);
  positions.push(p.x, p.y - thickness * 0.4, p.z);
  uvs.push(0.5, 1);
  for (let j = 0; j < ringCount; j++) {
    const jNext = (j + 1) % ringCount;
    indices.push(capEndCenterIdx, lastRow + jNext, lastRow + j);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * すべり台左右の滑らかなガードパネル（BufferGeometry）＋丸い手すりチューブを生成
 */
function buildSlideSideRailGroup(curve, sideSign, panelMat, railMat, segments = 28) {
  const grp = new THREE.Group();
  const baseR = sideSign * (SLIDE_HALF_W + 0.0005);
  const wallHalfT = 0.0011;
  const wallBottom = -0.0024;
  const wallTop = SLIDE_RAIL_HEIGHT;

  // ガード壁パネルの断面4点（厚み付きソリッドリボン）
  const cross = [
    [baseR - wallHalfT, wallTop],
    [baseR + wallHalfT, wallTop],
    [baseR + wallHalfT, wallBottom],
    [baseR - wallHalfT, wallBottom],
  ];

  const positions = [];
  const indices = [];
  const railPts = [];

  const p = new THREE.Vector3();
  const r = new THREE.Vector3();
  const n = new THREE.Vector3();
  const t = new THREE.Vector3();

  for (let i = 0; i <= segments; i++) {
    const v = i / segments;
    computeSlideFrame(curve, v, p, r, n, t);

    // 末端に向けてガード高さを少し優しく低くする可愛らしいカーブ
    const heightScale = 1.0 - 0.28 * smoothstep(0.74, 1.0, v);
    const topH = wallTop * heightScale;

    for (let j = 0; j < 4; j++) {
      const ro = cross[j][0];
      const no = j < 2 ? topH : wallBottom;
      positions.push(
        p.x + r.x * ro + n.x * no,
        p.y + r.y * ro + n.y * no,
        p.z + r.z * ro + n.z * no
      );
    }

    railPts.push(new THREE.Vector3(
      p.x + r.x * baseR + n.x * (topH + 0.0006),
      p.y + r.y * baseR + n.y * (topH + 0.0006),
      p.z + r.z * baseR + n.z * (topH + 0.0006)
    ));
  }

  for (let i = 0; i < segments; i++) {
    const a = i * 4;
    const b = (i + 1) * 4;
    for (let j = 0; j < 4; j++) {
      const jn = (j + 1) % 4;
      indices.push(a + j, b + j, a + jn);
      indices.push(a + jn, b + j, b + jn);
    }
  }

  const wallGeo = new THREE.BufferGeometry();
  wallGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  wallGeo.setIndex(indices);
  wallGeo.computeVertexNormals();

  const wallMesh = new THREE.Mesh(wallGeo, panelMat);
  wallMesh.castShadow = true;
  wallMesh.receiveShadow = true;
  grp.add(wallMesh);

  // 上端を包む丸みのある手すりチューブ
  const railCurve = new THREE.CatmullRomCurve3(railPts);
  const tubeGeo = new THREE.TubeGeometry(railCurve, segments, 0.0020, 8, false);
  const tubeMesh = new THREE.Mesh(tubeGeo, railMat);
  tubeMesh.castShadow = true;
  tubeMesh.receiveShadow = true;
  grp.add(tubeMesh);

  // 上端・下端の丸い安全キャップ
  const capGeo = new THREE.SphereGeometry(0.0022, 10, 8);
  const topCap = new THREE.Mesh(capGeo, railMat);
  topCap.position.copy(railPts[0]);
  topCap.castShadow = true;
  const botCap = new THREE.Mesh(capGeo, railMat);
  botCap.position.copy(railPts[railPts.length - 1]);
  botCap.castShadow = true;
  grp.add(topCap, botCap);

  // ロフト入口側の小さなグリップ手すり（デッキ上へ滑らかに接続）
  const deckJoin = new THREE.Vector3(
    railPts[0].x,
    DECK_TOP_Y + 0.0005,
    DECK_Z_MAX - 0.0035
  );
  const deckPost = createSegmentCylinder(deckJoin, railPts[0], 0.0017, 0.0018, railMat, 8);
  grp.add(deckPost);

  return grp;
}

/**
 * ロフト下部に揺れるパステル三角ペナント＆お星さまガーランドを生成
 */
function buildPastelGarland(woodCreamMat) {
  const garlandGroup = new THREE.Group();
  garlandGroup.name = 'loft_garland';
  const animatedItems = [];

  const yEnds = DECK_TOP_Y - DECK_THICKNESS - 0.002; // 0.0605
  const yDip = yEnds - 0.0085;                       // 0.0520
  const zLine = POST_Z_FRONT;                        // -0.0695（はしご・すべり台の奥にスッキリ収まる）

  const cordCurve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(POST_X_LEFT + 0.001, yEnds, zLine),
    new THREE.Vector3(LOFT_CENTER_X, yDip - 0.004, zLine),
    new THREE.Vector3(POST_X_RIGHT - 0.001, yEnds, zLine)
  );

  // やわらかクリーム色の紐
  const cordMesh = new THREE.Mesh(
    new THREE.TubeGeometry(cordCurve, 22, 0.00055, 6, false),
    woodCreamMat
  );
  garlandGroup.add(cordMesh);

  // パステル三角ペナント 7枚
  const pennantColors = [
    0xf8b2c4, // いちごピンク
    0xffe394, // バターイエロー
    0xa9e4cd, // パステルミント
    0xaad8f7, // そらいろブルー
    0xd8c1f8, // ラベンダー
    0xffc7a6, // ピーチ
    0xfff0a8, // レモンクリーム
  ];

  const flagShape = new THREE.Shape();
  flagShape.moveTo(-0.0030, 0);
  flagShape.lineTo(0.0030, 0);
  flagShape.lineTo(0, -0.0072);
  flagShape.closePath();
  const flagGeo = new THREE.ExtrudeGeometry(flagShape, {
    depth: 0.0007,
    bevelEnabled: false,
  });
  flagGeo.translate(0, 0, -0.00035);

  for (let i = 0; i < pennantColors.length; i++) {
    const u = 0.11 + (i / (pennantColors.length - 1)) * 0.78;
    const pt = cordCurve.getPoint(u);
    const tan = cordCurve.getTangent(u);
    const slopeZ = Math.atan2(tan.y, tan.x);

    const pivot = new THREE.Group();
    pivot.position.copy(pt);
    pivot.rotation.z = slopeZ * 0.55;

    const flagMat = new THREE.MeshStandardMaterial({
      color: pennantColors[i],
      roughness: 0.78,
      metalness: 0.02,
    });
    const flag = new THREE.Mesh(flagGeo, flagMat);
    flag.castShadow = true;
    pivot.add(flag);

    garlandGroup.add(pivot);
    animatedItems.push({
      pivot,
      baseRotZ: pivot.rotation.z,
      phase: i * 0.65,
      ampX: 0.085,
      ampZ: 0.035,
    });
  }

  // ちいさな金色のお星さま飾り 2個（ガーランドの間に吊り下げ）
  const miniStarGeo = createStar3DGeometry(0.0034, 0.0016, 0.0009);
  const goldStarMat = new THREE.MeshStandardMaterial({
    color: 0xffd96b,
    emissive: 0xffb833,
    emissiveIntensity: 0.16,
    roughness: 0.36,
    metalness: 0.18,
  });

  for (const [idx, u] of [[0, 0.29], [1, 0.71]]) {
    const pt = cordCurve.getPoint(u);
    const pivot = new THREE.Group();
    pivot.position.set(pt.x, pt.y - 0.0005, pt.z + 0.0008);

    // 細い吊り糸
    const thread = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0003, 0.0003, 0.0068, 5),
      woodCreamMat
    );
    thread.position.y = -0.0034;

    const star = new THREE.Mesh(miniStarGeo, goldStarMat);
    star.position.y = -0.0082;
    star.castShadow = true;

    pivot.add(thread, star);
    garlandGroup.add(pivot);
    animatedItems.push({
      pivot,
      baseRotZ: 0,
      phase: idx * 1.9 + 0.5,
      ampX: 0.11,
      ampZ: 0.06,
      spinStar: star,
    });
  }

  return { garlandGroup, animatedItems };
}

/**
 * 2階建て木製ロフト＆すべり台アスレチック全体の3Dグループを構築
 */
function buildLoftSlidePlayground(floorY) {
  const loftGroup = new THREE.Group();
  loftGroup.name = 'loft_slide_playground';

  // --- 共通マテリアル（お部屋のナチュラル＆パステル調に完全調和） ---
  const woodTex = makeWarmWoodTexture();
  const deckWoodMat = new THREE.MeshStandardMaterial({
    color: woodTex ? 0xffffff : 0xdcb47b,
    map: woodTex || null,
    roughness: 0.70,
    metalness: 0.02,
  });
  const warmWoodMat = new THREE.MeshStandardMaterial({
    color: 0xcf9b60,
    roughness: 0.70,
    metalness: 0.02,
  });
  const darkWoodMat = new THREE.MeshStandardMaterial({
    color: 0xa9723b,
    roughness: 0.74,
    metalness: 0.02,
  });
  const pastelCreamMat = new THREE.MeshStandardMaterial({
    color: 0xfbf3e4,
    roughness: 0.62,
    metalness: 0.02,
  });
  const softTrimMat = new THREE.MeshStandardMaterial({
    color: 0xf3dfc0,
    roughness: 0.66,
    metalness: 0.02,
  });
  const goldAccentMat = new THREE.MeshStandardMaterial({
    color: 0xffd56b,
    emissive: 0xffb338,
    emissiveIntensity: 0.14,
    roughness: 0.38,
    metalness: 0.15,
  });

  // ==========================================================================
  // (A) 4隅の丸み付き木製支柱（radius = 0.0038）＋床足パッド＋先端丸飾り
  // ==========================================================================
  const postGroup = new THREE.Group();
  postGroup.name = 'loft_posts';

  const footGeo = new THREE.CylinderGeometry(POST_RADIUS * 1.20, POST_RADIUS * 1.32, 0.0024, 14);
  const finialGeo = new THREE.SphereGeometry(POST_RADIUS * 1.18, 12, 10);
  const collarGeo = new THREE.TorusGeometry(POST_RADIUS * 1.02, 0.0008, 8, 14);

  const corners = [
    // [x, z, topY, hasFinial]
    [POST_X_LEFT, POST_Z_BACK, RAIL_TOP_Y + 0.002, true],   // 奥左（安全柵あり）
    [POST_X_RIGHT, POST_Z_BACK, RAIL_TOP_Y + 0.002, true],  // 奥右（安全柵あり）
    [POST_X_RIGHT, POST_Z_FRONT, RAIL_TOP_Y + 0.002, true], // 手前右（右安全柵あり）
    [POST_X_LEFT, POST_Z_FRONT, DECK_TOP_Y - 0.001, false], // 手前左（はしご入口開放のためデッキ下まで）
  ];

  for (const [px, pz, topY, hasFinial] of corners) {
    const h = Math.max(0.01, topY - floorY);
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(POST_RADIUS, POST_RADIUS, h, 14),
      warmWoodMat
    );
    post.position.set(px, floorY + h * 0.5, pz);
    post.castShadow = true;
    post.receiveShadow = true;
    postGroup.add(post);

    // 床にぴったり接地する丸い木製足パッド
    const foot = new THREE.Mesh(footGeo, darkWoodMat);
    foot.position.set(px, floorY + 0.0012, pz);
    foot.castShadow = true;
    foot.receiveShadow = true;
    postGroup.add(foot);

    // 柵付き支柱の頂上にかわいいどんぐり丸玉キャップ＆クリームリング
    if (hasFinial) {
      const collar = new THREE.Mesh(collarGeo, pastelCreamMat);
      collar.rotation.x = Math.PI * 0.5;
      collar.position.set(px, topY - 0.0008, pz);
      postGroup.add(collar);

      const finial = new THREE.Mesh(finialGeo, pastelCreamMat);
      finial.position.set(px, topY + 0.0022, pz);
      finial.castShadow = true;
      postGroup.add(finial);
    }
  }

  // デッキ下の補強幕板（4辺フレーム）＆奥下横桟（家具の安定感演出）
  const apronY = DECK_TOP_Y - DECK_THICKNESS - 0.0022;
  const spanX = POST_X_RIGHT - POST_X_LEFT;
  const spanZ = POST_Z_FRONT - POST_Z_BACK;

  const frontApron = new THREE.Mesh(new THREE.BoxGeometry(spanX, 0.0042, 0.0030), darkWoodMat);
  frontApron.position.set(LOFT_CENTER_X, apronY, POST_Z_FRONT);
  frontApron.castShadow = true;
  const backApron = frontApron.clone();
  backApron.position.z = POST_Z_BACK;

  const leftApron = new THREE.Mesh(new THREE.BoxGeometry(0.0030, 0.0042, spanZ), darkWoodMat);
  leftApron.position.set(POST_X_LEFT, apronY, LOFT_CENTER_Z);
  leftApron.castShadow = true;
  const rightApron = leftApron.clone();
  rightApron.position.x = POST_X_RIGHT;

  // 奥側と右側の低い横桟（ミニチュア木工の可愛さアップ）
  const lowBackBar = new THREE.Mesh(new THREE.CylinderGeometry(0.0017, 0.0017, spanX, 10), warmWoodMat);
  lowBackBar.rotation.z = Math.PI * 0.5;
  lowBackBar.position.set(LOFT_CENTER_X, floorY + 0.015, POST_Z_BACK);
  lowBackBar.castShadow = true;

  const lowRightBar = new THREE.Mesh(new THREE.CylinderGeometry(0.0017, 0.0017, spanZ, 10), warmWoodMat);
  lowRightBar.rotation.x = Math.PI * 0.5;
  lowRightBar.position.set(POST_X_RIGHT, floorY + 0.015, LOFT_CENTER_Z);
  lowRightBar.castShadow = true;

  postGroup.add(frontApron, backApron, leftApron, rightApron, lowBackBar, lowRightBar);
  loftGroup.add(postGroup);

  // ==========================================================================
  // (B) 2階ロフト木製デッキ天板（y = 0.068）＋縁取り＋ミニ星ラグ
  // ==========================================================================
  const deckGroup = new THREE.Group();
  deckGroup.name = 'loft_deck';

  const deckMesh = new THREE.Mesh(
    new THREE.BoxGeometry(DECK_WIDTH, DECK_THICKNESS, DECK_DEPTH),
    deckWoodMat
  );
  deckMesh.position.set(LOFT_CENTER_X, DECK_TOP_Y - DECK_THICKNESS * 0.5, LOFT_CENTER_Z);
  deckMesh.castShadow = true;
  deckMesh.receiveShadow = true;
  deckGroup.add(deckMesh);

  // 天板の周囲をやさしく包むクリームウッド面取りモールディング
  const trimR = 0.0014;
  const trimY = DECK_TOP_Y - 0.0012;
  const trimFront = new THREE.Mesh(
    new THREE.CylinderGeometry(trimR, trimR, DECK_WIDTH, 10),
    softTrimMat
  );
  trimFront.rotation.z = Math.PI * 0.5;
  trimFront.position.set(LOFT_CENTER_X, trimY, DECK_Z_MAX);
  const trimBack = trimFront.clone();
  trimBack.position.z = DECK_Z_MIN;

  const trimLeft = new THREE.Mesh(
    new THREE.CylinderGeometry(trimR, trimR, DECK_DEPTH, 10),
    softTrimMat
  );
  trimLeft.rotation.x = Math.PI * 0.5;
  trimLeft.position.set(DECK_X_MIN, trimY, LOFT_CENTER_Z);
  const trimRight = trimLeft.clone();
  trimRight.position.x = DECK_X_MAX;
  deckGroup.add(trimFront, trimBack, trimLeft, trimRight);

  // 2階デッキの上の小さなパステル星ラグ（ハムスターが「やっほー！」するお立ち台）
  const miniRugTex = makeLoftMiniRugTexture();
  const miniRug = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0145, 0.0150, 0.0010, 24),
    new THREE.MeshStandardMaterial({
      color: miniRugTex ? 0xffffff : 0xfff3e2,
      map: miniRugTex || null,
      roughness: 0.90,
    })
  );
  miniRug.position.set(HAM_DECK_CHEER_X - 0.003, DECK_TOP_Y + 0.0005, LOFT_CENTER_Z);
  miniRug.receiveShadow = true;
  deckGroup.add(miniRug);

  loftGroup.add(deckGroup);

  // ==========================================================================
  // (C) パステルクリーム木製安全柵（奥辺＆右辺＋奥左コーナー保護）
  // ==========================================================================
  const railGroup = new THREE.Group();
  railGroup.name = 'loft_railings';

  const balusterH = RAIL_TOP_Y - DECK_TOP_Y;
  const balusterGeo = new THREE.CylinderGeometry(0.0014, 0.0015, balusterH, 8);

  // 1) 奥辺の安全柵（x: POST_X_LEFT .. POST_X_RIGHT, z = POST_Z_BACK）
  const backTopRail = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0020, 0.0020, spanX, 12),
    pastelCreamMat
  );
  backTopRail.rotation.z = Math.PI * 0.5;
  backTopRail.position.set(LOFT_CENTER_X, RAIL_TOP_Y, POST_Z_BACK);
  backTopRail.castShadow = true;

  const backMidRail = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0013, 0.0013, spanX, 10),
    pastelCreamMat
  );
  backMidRail.rotation.z = Math.PI * 0.5;
  backMidRail.position.set(LOFT_CENTER_X, RAIL_MID_Y, POST_Z_BACK);
  railGroup.add(backTopRail, backMidRail);

  const backSpindleCount = 6;
  for (let i = 1; i <= backSpindleCount; i++) {
    const u = i / (backSpindleCount + 1);
    const bx = lerp(POST_X_LEFT, POST_X_RIGHT, u);
    const sp = new THREE.Mesh(balusterGeo, pastelCreamMat);
    sp.position.set(bx, DECK_TOP_Y + balusterH * 0.5, POST_Z_BACK);
    sp.castShadow = true;
    railGroup.add(sp);
  }

  // 奥柵中央のワンポイント金色スター飾り
  const railStar = new THREE.Mesh(createStar3DGeometry(0.0052, 0.0025, 0.0016), goldAccentMat);
  railStar.position.set(LOFT_CENTER_X, (RAIL_TOP_Y + RAIL_MID_Y) * 0.5, POST_Z_BACK + 0.0016);
  railStar.castShadow = true;
  railGroup.add(railStar);

  // 2) 右辺の安全柵（x = POST_X_RIGHT, z: POST_Z_BACK .. POST_Z_FRONT）
  const rightTopRail = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0020, 0.0020, spanZ, 12),
    pastelCreamMat
  );
  rightTopRail.rotation.x = Math.PI * 0.5;
  rightTopRail.position.set(POST_X_RIGHT, RAIL_TOP_Y, LOFT_CENTER_Z);
  rightTopRail.castShadow = true;

  const rightMidRail = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0013, 0.0013, spanZ, 10),
    pastelCreamMat
  );
  rightMidRail.rotation.x = Math.PI * 0.5;
  rightMidRail.position.set(POST_X_RIGHT, RAIL_MID_Y, LOFT_CENTER_Z);
  railGroup.add(rightTopRail, rightMidRail);

  const rightSpindleCount = 3;
  for (let i = 1; i <= rightSpindleCount; i++) {
    const u = i / (rightSpindleCount + 1);
    const bz = lerp(POST_Z_BACK, POST_Z_FRONT, u);
    const sp = new THREE.Mesh(balusterGeo, pastelCreamMat);
    sp.position.set(POST_X_RIGHT, DECK_TOP_Y + balusterH * 0.5, bz);
    sp.castShadow = true;
    railGroup.add(sp);
  }

  // 3) 左奥ハーフ安全ガード（手前左のはしご乗降口を広く開放しつつ転落防止の可愛さUP！）
  const leftGuardZEnd = -0.0845;
  const leftGuardLen = leftGuardZEnd - POST_Z_BACK;
  const leftGuardMidZ = (POST_Z_BACK + leftGuardZEnd) * 0.5;

  const leftHalfPost = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0023, 0.0024, balusterH + 0.002, 10),
    warmWoodMat
  );
  leftHalfPost.position.set(POST_X_LEFT, DECK_TOP_Y + (balusterH + 0.002) * 0.5, leftGuardZEnd);
  leftHalfPost.castShadow = true;
  const leftHalfCap = new THREE.Mesh(new THREE.SphereGeometry(0.0030, 10, 8), pastelCreamMat);
  leftHalfCap.position.set(POST_X_LEFT, RAIL_TOP_Y + 0.003, leftGuardZEnd);

  const leftTopRail = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0019, 0.0019, leftGuardLen, 10),
    pastelCreamMat
  );
  leftTopRail.rotation.x = Math.PI * 0.5;
  leftTopRail.position.set(POST_X_LEFT, RAIL_TOP_Y, leftGuardMidZ);
  leftTopRail.castShadow = true;

  const leftMidSpindle = new THREE.Mesh(balusterGeo, pastelCreamMat);
  leftMidSpindle.position.set(POST_X_LEFT, DECK_TOP_Y + balusterH * 0.5, leftGuardMidZ);

  railGroup.add(leftHalfPost, leftHalfCap, leftTopRail, leftMidSpindle);
  loftGroup.add(railGroup);

  // ==========================================================================
  // (D) ロフト下のパステルペナント＆お星さまガーランド
  // ==========================================================================
  const { garlandGroup, animatedItems: garlandItems } = buildPastelGarland(pastelCreamMat);
  loftGroup.add(garlandGroup);

  // ==========================================================================
  // (E) 左前エッジの5段木製はしご（床 → 2階デッキ）
  // ==========================================================================
  const ladderGroup = new THREE.Group();
  ladderGroup.name = 'loft_ladder';

  const ladderBotCenter = new THREE.Vector3(LADDER_X, floorY + 0.0015, LADDER_BOT_Z);
  const ladderTopCenter = new THREE.Vector3(LADDER_X, DECK_TOP_Y + 0.0025, LADDER_TOP_Z);

  // 左右の傾斜側板（ストリンガー）
  const capSphGeo = new THREE.SphereGeometry(0.0020, 10, 8);
  for (const sgn of [-1, 1]) {
    const sx = LADDER_X + sgn * LADDER_HALF_W;
    const pB = new THREE.Vector3(sx, ladderBotCenter.y, ladderBotCenter.z);
    const pT = new THREE.Vector3(sx, ladderTopCenter.y, ladderTopCenter.z);
    const rail = createSegmentCylinder(pB, pT, 0.0018, 0.0019, warmWoodMat, 10);
    ladderGroup.add(rail);

    // 上下の丸いエンドキャップ
    const cTop = new THREE.Mesh(capSphGeo, pastelCreamMat);
    cTop.position.copy(pT);
    const cBot = new THREE.Mesh(capSphGeo, darkWoodMat);
    cBot.position.copy(pB);
    ladderGroup.add(cTop, cBot);
  }

  // 5本の丈夫な水平木製ステップ（踏桟）
  const rungLen = LADDER_HALF_W * 2 + 0.001;
  const rungGeo = new THREE.CylinderGeometry(0.00165, 0.00165, rungLen, 10);
  const dowelGeo = new THREE.SphereGeometry(0.0011, 6, 6);

  for (let i = 0; i < LADDER_RUNG_COUNT; i++) {
    const frac = LADDER_RUNG_FRACS[i];
    const ry = lerp(ladderBotCenter.y, ladderTopCenter.y, frac);
    const rz = lerp(ladderBotCenter.z, ladderTopCenter.z, frac);
    const rungMat = i % 2 === 0 ? softTrimMat : deckWoodMat;

    const rung = new THREE.Mesh(rungGeo, rungMat);
    rung.rotation.z = Math.PI * 0.5;
    rung.position.set(LADDER_X, ry, rz);
    rung.castShadow = true;
    rung.receiveShadow = true;
    ladderGroup.add(rung);

    // 側板外側のちいさな木ダボ飾り
    for (const sgn of [-1, 1]) {
      const dowel = new THREE.Mesh(dowelGeo, darkWoodMat);
      dowel.position.set(LADDER_X + sgn * (LADDER_HALF_W + 0.0014), ry, rz);
      ladderGroup.add(dowel);
    }
  }
  loftGroup.add(ladderGroup);

  // ==========================================================================
  // (F) 右前エッジの滑らかな曲線パステルすべり台＋両側ガード＋支柱＋着地マット
  // ==========================================================================
  const slideGroup = new THREE.Group();
  slideGroup.name = 'loft_slide';

  const slideCurve = createSlideCurve(floorY);
  const chuteTex = makeSlideChuteTexture();
  const chuteMat = new THREE.MeshStandardMaterial({
    color: chuteTex ? 0xffffff : 0xbce8d8,
    map: chuteTex || null,
    roughness: 0.28,
    metalness: 0.03,
  });

  // 滑らかな凹面すべり台シュート
  const chuteMesh = new THREE.Mesh(buildSlideChuteGeometry(slideCurve, 28), chuteMat);
  chuteMesh.castShadow = true;
  chuteMesh.receiveShadow = true;
  slideGroup.add(chuteMesh);

  // 左右の滑らかパステルクリーム側壁＆丸み手すり
  const leftRail = buildSlideSideRailGroup(slideCurve, -1, pastelCreamMat, softTrimMat, 28);
  const rightRail = buildSlideSideRailGroup(slideCurve, 1, pastelCreamMat, softTrimMat, 28);
  slideGroup.add(leftRail, rightRail);

  // すべり台中央下を支えるミニ木製サポート脚（すっきり収まって干渉ゼロ）
  const midPt = slideCurve.getPoint(0.48);
  const supTopY = midPt.y - 0.0024;
  if (supTopY > floorY + 0.006) {
    const supH = supTopY - floorY;
    for (const sgn of [-1, 1]) {
      const leg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0019, 0.0022, supH, 10),
        warmWoodMat
      );
      leg.position.set(midPt.x + sgn * 0.0072, floorY + supH * 0.5, midPt.z);
      leg.castShadow = true;
      leg.receiveShadow = true;
      slideGroup.add(leg);
    }
    const crossBar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0014, 0.0014, 0.015, 8),
      darkWoodMat
    );
    crossBar.rotation.z = Math.PI * 0.5;
    crossBar.position.set(midPt.x, floorY + supH * 0.45, midPt.z);
    slideGroup.add(crossBar);
  }

  // すべり台下端のふかふかパステル着地クッションマット（(+0.006, floorY+0.004, -0.022)）
  const matGroup = new THREE.Group();
  matGroup.name = 'loft_landing_mat';
  matGroup.position.set(MAT_CENTER_X, floorY, MAT_CENTER_Z);

  const matTex = makeLandingMatTexture();
  const matBody = new THREE.Mesh(
    new THREE.CylinderGeometry(1.0, 1.04, MAT_HEIGHT, 32),
    new THREE.MeshStandardMaterial({
      color: matTex ? 0xffffff : 0xfce7d2,
      map: matTex || null,
      roughness: 0.90,
    })
  );
  matBody.scale.set(MAT_RX, 1, MAT_RZ);
  matBody.position.y = MAT_HEIGHT * 0.5;
  matBody.castShadow = true;
  matBody.receiveShadow = true;
  matGroup.add(matBody);

  // パステルミントのふっくらパイピング縁取り
  const matRim = new THREE.Mesh(
    new THREE.TorusGeometry(1.0, 0.105, 10, 32),
    new THREE.MeshStandardMaterial({ color: 0xb7e4d2, roughness: 0.88 })
  );
  matRim.rotation.x = Math.PI * 0.5;
  matRim.scale.set(MAT_RX * 0.99, MAT_RZ * 0.99, 0.017);
  matRim.position.y = MAT_HEIGHT * 0.58;
  matRim.receiveShadow = true;
  matGroup.add(matRim);

  slideGroup.add(matGroup);
  loftGroup.add(slideGroup);

  // ==========================================================================
  // (G) 滑走＆着地用の軽量3Dキラキラパーティクルプール（常時非表示・ゼロアロケーション）
  // ==========================================================================
  const sparkleGroup = new THREE.Group();
  sparkleGroup.name = 'loft_slide_sparkles';
  const sparkles = [];
  const sparkleGeo = new THREE.OctahedronGeometry(0.0025, 0);
  const sparkleColors = [0xffe074, 0xb8f0dc, 0xffbdd2, 0xffffff, 0xc9dcff];

  for (let i = 0; i < 12; i++) {
    const spMat = new THREE.MeshBasicMaterial({
      color: sparkleColors[i % sparkleColors.length],
      transparent: true,
      opacity: 0.92,
    });
    const mesh = new THREE.Mesh(sparkleGeo, spMat);
    mesh.visible = false;
    sparkleGroup.add(mesh);
    sparkles.push({
      mesh,
      mat: spMat,
      life: 0,
      maxLife: 0.6,
      x: 0, y: 0, z: 0,
      vx: 0, vy: 0, vz: 0,
    });
  }
  loftGroup.add(sparkleGroup);

  // 全メッシュにレイキャスト識別タグを付与（タップ一発ですべり台起動できるように！）
  loftGroup.traverse((obj) => {
    if (obj.isMesh) {
      obj.userData.interactive = 'loftSlide';
    }
  });

  return {
    loftGroup,
    slideCurve,
    garlandItems,
    sparkles,
  };
}

// ============================================================================
// 5. メイン公開ファクトリ: createLoftSlideSystem(...)
// ============================================================================

/**
 * 2階建て木製ロフト＆すべり台アスレチックシステムを生成して roomGroup に追加する。
 *
 * @param {Object} options
 * @param {THREE.Group} options.roomGroup    お部屋グループ（お出かけ時の自動表示切替に連動）
 * @param {number} [options.floorY=0.003]    お部屋の床面高さ
 * @param {Function} [options.playTone]      単音シンセSE: (freq, dur, type, gain, delay) => void
 * @param {Function} [options.playChime]     和音/アルペジオSE: (freqs, step) => void
 * @param {Function} [options.say]           セリフ吹き出し: (text, durationMs) => void
 * @param {Function} [options.spawnFX]       2D絵文字FX: (emoji, xPct, yPct) => void
 * @param {Function} [options.spawnBurstFX]  2DバーストFX: (emoji, count) => void
 * @param {Function} [options.onComplete]    着地完了コールバック: ({ coins, exp, mood, diaryMsg }) => void
 * @param {Function} [options.onModeChange]  モード開始/終了コールバック: (active: boolean) => void
 * @returns {{ loftGroup, startSlidePlay, stop, isActive, update, getPose }}
 */
export function createLoftSlideSystem({
  roomGroup,
  floorY = DEFAULT_FLOOR_Y,
  playTone,
  playChime,
  say,
  spawnFX,
  spawnBurstFX,
  onComplete,
  onModeChange,
} = {}) {
  const initFloorY = safeNum(floorY, DEFAULT_FLOOR_Y);
  const { loftGroup, slideCurve, garlandItems, sparkles } = buildLoftSlidePlayground(initFloorY);

  // roomGroup へ直接追加（'room' では表示、'cafe' / 'meadow' 時は自動で隠れる）
  if (roomGroup && typeof roomGroup.add === 'function') {
    roomGroup.add(loftGroup);
  }

  // --- 内部ステート ---
  let active = false;
  let elapsed = 0;
  let lastFloorY = initFloorY;
  let lastT = 0;

  // 開始時のハムスター位置をシームレスに引き継ぐための記憶変数
  let needsStartCapture = false;
  let startX = 0;
  let startZ = 0;
  let startYaw = 0;
  const lastKnownRig = { x: 0, z: 0, yaw: 0, valid: false };

  // 各フェーズ演出の1回限り発火フラグ＆インターバルタイマー
  let phase1StepCount = 0;
  let climbedRungIndex = 0;
  let phase3CheerFired = false;
  let phase4SlideShoutFired = false;
  let phase4WhooshTimer = 0;
  let phase4SparkleTimer = 0;
  let phase5LandFired = false;
  let sparkleCursor = 0;

  // 毎フレームのゼロアロケーション用スクラッチベクトル
  const _tmpPos = new THREE.Vector3();
  const _tmpRight = new THREE.Vector3();
  const _tmpUp = new THREE.Vector3();
  const _tmpTan = new THREE.Vector3();

  // --------------------------------------------------------------------------
  // 内部ヘルパー: 3Dキラキラ発生・更新
  // --------------------------------------------------------------------------

  function emitSparkle3D(x, y, z, burst = false) {
    const count = burst ? 8 : 1;
    for (let k = 0; k < count; k++) {
      const sp = sparkles[sparkleCursor % sparkles.length];
      sparkleCursor += 1;
      const angle = (k / Math.max(1, count)) * Math.PI * 2 + Math.random() * 0.6;
      const speed = burst ? (0.028 + Math.random() * 0.026) : (0.008 + Math.random() * 0.012);
      sp.maxLife = burst ? (0.55 + Math.random() * 0.30) : (0.38 + Math.random() * 0.22);
      sp.life = sp.maxLife;
      sp.x = x + (Math.random() - 0.5) * 0.012;
      sp.y = y + (Math.random() - 0.3) * 0.010;
      sp.z = z + (Math.random() - 0.5) * 0.012;
      sp.vx = Math.cos(angle) * speed;
      sp.vy = burst ? (0.045 + Math.random() * 0.032) : (0.020 + Math.random() * 0.018);
      sp.vz = Math.sin(angle) * speed;
      sp.mesh.position.set(sp.x, sp.y, sp.z);
      sp.mesh.scale.setScalar(1);
      sp.mat.opacity = 0.92;
      sp.mesh.visible = true;
    }
  }

  function clearSparkles3D() {
    for (const sp of sparkles) {
      sp.life = 0;
      sp.mesh.visible = false;
    }
  }

  function updateSparkles3D(dt) {
    for (const sp of sparkles) {
      if (sp.life <= 0) continue;
      sp.life -= dt;
      if (sp.life <= 0) {
        sp.life = 0;
        sp.mesh.visible = false;
        continue;
      }
      sp.vy -= 0.08 * dt;
      sp.x += sp.vx * dt;
      sp.y = Math.max(lastFloorY + 0.003, sp.y + sp.vy * dt);
      sp.z += sp.vz * dt;
      const ratio = clamp(sp.life / sp.maxLife, 0, 1);
      sp.mesh.position.set(sp.x, sp.y, sp.z);
      sp.mesh.rotation.y += 6.5 * dt;
      sp.mesh.rotation.x += 4.2 * dt;
      sp.mesh.scale.setScalar(0.35 + 0.85 * Math.sin(ratio * Math.PI));
      sp.mat.opacity = ratio * 0.92;
    }
  }

  /**
   * ガーランドのやさしい揺らめき（待機中・プレイ中ともに常時ゆっくり動作）
   */
  function updateGarland(t) {
    const breezeBoost = active ? 1.55 : 1.0;
    for (const item of garlandItems) {
      const sway = Math.sin(t * 1.9 + item.phase);
      const sway2 = Math.cos(t * 1.35 + item.phase * 1.3);
      item.pivot.rotation.x = item.ampX * breezeBoost * sway;
      item.pivot.rotation.z = item.baseRotZ + item.ampZ * breezeBoost * sway2;
      if (item.spinStar) {
        item.spinStar.rotation.y = Math.sin(t * 1.4 + item.phase) * 0.65;
      }
    }
  }

  /**
   * rig から現在のハムスター位置・向きを安全に読み取る
   */
  function captureRigState(rig) {
    if (!rig) return false;
    const pos = (rig.root && rig.root.position) ? rig.root.position : rig.basePos;
    if (pos && Number.isFinite(pos.x) && Number.isFinite(pos.z)) {
      lastKnownRig.x = clamp(pos.x, -0.09, 0.09);
      lastKnownRig.z = clamp(pos.z, -0.09, 0.09);
      lastKnownRig.yaw = (rig.root && rig.root.rotation && Number.isFinite(rig.root.rotation.y))
        ? normalizeAngle(rig.root.rotation.y)
        : 0;
      lastKnownRig.valid = true;
      return true;
    }
    return false;
  }

  /**
   * 滑走進行度 g ∈ [0, 1] → 曲線パラメータ u ∈ [0, 1]（重力加速→下端ソフト減速）
   */
  function slideEaseU(g) {
    const cg = clamp(g, 0, 1);
    if (cg < 0.72) {
      const a = clamp(cg / 0.72, 0, 1);
      return Math.pow(a, 1.45) * 0.76;
    }
    const b = clamp(1 - (cg - 0.72) / 0.28, 0, 1);
    return 0.76 + (1 - Math.pow(b, 1.65)) * 0.24;
  }

  /**
   * すべての姿勢フィールドが必ず有限値（finite）になるよう安全化
   */
  function sanitizePose(pose, fallbackFloorY) {
    const safeOpen = clamp(safeNum(pose.targetOpen, 0.24), 0, 1);
    return {
      mode: 'loft_slide',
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
      targetOpen: safeOpen,
      mouthOpen: safeOpen,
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

  // --------------------------------------------------------------------------
  // 公開メソッド1: startSlidePlay(rig?)
  // --------------------------------------------------------------------------

  function startSlidePlay(rig = null) {
    if (active) return false;

    active = true;
    elapsed = 0;
    phase1StepCount = 0;
    climbedRungIndex = 0;
    phase3CheerFired = false;
    phase4SlideShoutFired = false;
    phase4WhooshTimer = 0;
    phase4SparkleTimer = 0;
    phase5LandFired = false;
    clearSparkles3D();

    if (captureRigState(rig)) {
      startX = lastKnownRig.x;
      startZ = lastKnownRig.z;
      startYaw = lastKnownRig.yaw;
      needsStartCapture = false;
    } else if (lastKnownRig.valid) {
      startX = lastKnownRig.x;
      startZ = lastKnownRig.z;
      startYaw = lastKnownRig.yaw;
      needsStartCapture = true;
    } else {
      startX = 0;
      startZ = 0;
      startYaw = 0;
      needsStartCapture = true;
    }

    safeCall(onModeChange, true);
    safeCall(playChime, [440, 554.37, 659.25], 0.055);
    safeCall(say, '🛝 ロフトのはしごを登ってすべり台しよ〜っ！', 1600);
    safeCall(spawnFX, '🐾', 49, 50);
    return true;
  }

  // --------------------------------------------------------------------------
  // 公開メソッド2: stop()
  // --------------------------------------------------------------------------

  function stop() {
    if (!active) return;
    active = false;
    elapsed = 0;
    needsStartCapture = false;
    clearSparkles3D();
    safeCall(onModeChange, false);
  }

  // --------------------------------------------------------------------------
  // 公開メソッド3: isActive()
  // --------------------------------------------------------------------------

  function isActive() {
    return active;
  }

  // --------------------------------------------------------------------------
  // 公開メソッド4: update(...)
  //  - update(nowMs, dt, t, rig, floorY) と update(dt, t, rig, floorY) の両シグネチャに柔軟対応
  // --------------------------------------------------------------------------

  function update(arg0, arg1, arg2, arg3, arg4) {
    let dt = 0.016;
    let t = lastT;
    let rig = null;
    let curFloorY = lastFloorY;

    // 呼び出しシグネチャ自動判別:
    //   (nowMs, dt, t, rig, floorY)  [toysSys 準拠]
    //   (dt, t, rig, floorY)         [bathSys / weatherSys 準拠]
    if (typeof arg2 === 'number') {
      dt = safeNum(arg1, 0.016);
      t = safeNum(arg2, safeNum(arg0, 0) * 0.001);
      rig = arg3 || null;
      if (typeof arg4 === 'number') curFloorY = safeNum(arg4, lastFloorY);
    } else if (typeof arg0 === 'number' && typeof arg1 === 'number') {
      dt = safeNum(arg0, 0.016);
      t = safeNum(arg1, lastT + dt);
      rig = arg2 || null;
      if (typeof arg3 === 'number') curFloorY = safeNum(arg3, lastFloorY);
    } else if (typeof arg0 === 'number') {
      dt = safeNum(arg0, 0.016);
      t = lastT + dt;
    }

    const safeDt = clamp(dt, 0, 0.08);
    lastT = safeNum(t, lastT + safeDt);
    lastFloorY = safeNum(curFloorY, initFloorY);

    // 待機中も現在位置をゆるく記憶＆ガーランド揺らめき更新
    if (!active) {
      captureRigState(rig);
      updateGarland(lastT);
      updateSparkles3D(safeDt);
      return;
    }

    // startSlidePlay() に rig を渡さなかった場合、初回フレームで現在座標を確定
    if (needsStartCapture && captureRigState(rig)) {
      startX = lastKnownRig.x;
      startZ = lastKnownRig.z;
      startYaw = lastKnownRig.yaw;
      needsStartCapture = false;
    }

    elapsed += safeDt;
    updateGarland(lastT);
    updateSparkles3D(safeDt);

    // --- Phase 1 (0.0s .. 1.0s): はしごへトコトコ（かわいい足音） ---
    if (elapsed < PHASE1_END) {
      const targetSteps = Math.floor(elapsed / 0.34);
      if (targetSteps > phase1StepCount && phase1StepCount < 2) {
        phase1StepCount = targetSteps;
        safeCall(playTone, 280 + phase1StepCount * 35, 0.032, 'triangle', 0.032, 0);
        safeCall(spawnFX, '🐾', 47 + Math.random() * 6, 52);
      }
      return;
    }

    // --- Phase 2 (1.0s .. 2.7s): よいしょっ！5段はしご登り（木ステップ音＋🐾FX） ---
    if (elapsed < PHASE2_END) {
      const p2 = clamp((elapsed - PHASE1_END) / (PHASE2_END - PHASE1_END), 0, 1);
      const climbProgress = clamp(p2 / 0.84, 0, 1);

      while (
        climbedRungIndex < LADDER_RUNG_COUNT &&
        climbProgress >= LADDER_RUNG_FRACS[climbedRungIndex]
      ) {
        // 1段ごとに上がる軽快なペンタトニック木琴ステップ音！
        const stepNotes = [330, 392, 440, 523.25, 587.33];
        const freq = stepNotes[climbedRungIndex] || 523.25;
        safeCall(playTone, freq, 0.055, 'triangle', 0.052, 0);
        safeCall(playTone, freq * 0.5, 0.032, 'sine', 0.028, 0.01);
        const yPct = 48 - climbedRungIndex * 5;
        const xPct = 47 + (climbedRungIndex % 2 === 0 ? -2.5 : 2.5);
        safeCall(spawnFX, '🐾', xPct, yPct);
        climbedRungIndex += 1;
      }
      return;
    }

    // --- Phase 3 (2.7s .. 3.7s): ロフトのてっぺんで「やっほー！✨」 ---
    if (elapsed < PHASE3_END) {
      if (!phase3CheerFired && elapsed >= PHASE2_END + 0.08) {
        phase3CheerFired = true;
        safeCall(say, '🛝 やっほー！ロフトのてっぺんだよ〜！✨', 2200);
        safeCall(playChime, [523.25, 659.25, 783.99, 1046.5], 0.06);
        safeCall(spawnFX, '✨', 56, 22);
        safeCall(spawnFX, '🎵', 49, 20);
        emitSparkle3D(HAM_DECK_CHEER_X, DECK_TOP_Y + 0.04, HAM_DECK_CHEER_Z, false);
      }
      return;
    }

    // --- Phase 4 (3.7s .. 4.9s): シューーーッ！すべり台滑走！（昇降シンセ＋✨トレイル） ---
    if (elapsed < PHASE4_END) {
      const p4 = clamp((elapsed - PHASE3_END) / (PHASE4_END - PHASE3_END), 0, 1);

      if (!phase4SlideShoutFired && p4 >= 0.14) {
        phase4SlideShoutFired = true;
        safeCall(say, '🛝 シューーーッ！！✨', 1300);
      }

      // 上昇→下降の気持ちいい滑走ヒューン音（約85msごとに滑らかスイープ）
      phase4WhooshTimer -= safeDt;
      if (p4 >= 0.12 && phase4WhooshTimer <= 0) {
        phase4WhooshTimer = 0.085;
        const g = clamp((p4 - 0.12) / 0.88, 0, 1);
        // 序盤キュイッと上昇(420→860Hz) → 中盤〜終盤シューッと下降(860→340Hz)
        const pitchHz = g < 0.32
          ? lerp(420, 860, g / 0.32)
          : lerp(860, 340, (g - 0.32) / 0.68);
        safeCall(playTone, pitchHz, 0.10, 'sine', 0.048, 0);
        safeCall(playTone, pitchHz * 1.25, 0.065, 'triangle', 0.024, 0.02);
      }

      // キラキラ2D＆3Dトレイル
      phase4SparkleTimer -= safeDt;
      if (p4 >= 0.16 && phase4SparkleTimer <= 0) {
        phase4SparkleTimer = 0.14;
        const g = clamp((p4 - 0.18) / 0.82, 0, 1);
        const uSlide = slideEaseU(g);
        slideCurve.getPoint(uSlide, _tmpPos);
        emitSparkle3D(_tmpPos.x, _tmpPos.y + 0.014, _tmpPos.z, false);
        safeCall(spawnFX, '✨', 55 - g * 6 + (Math.random() - 0.5) * 4, 30 + g * 24);
      }
      return;
    }

    // --- Phase 5 (4.9s .. 6.2s): ポヨンッと着地＆大喜び！＋報酬コールバック ---
    if (!phase5LandFired) {
      phase5LandFired = true;
      safeCall(say, '🛝 わーい！すべり台たのし〜い！！', 2600);
      safeCall(playChime, [523.25, 659.25, 783.99, 1046.5, 1318.5], 0.06);
      safeCall(spawnBurstFX, '✨', 6);
      safeCall(spawnBurstFX, '🎉', 4);
      emitSparkle3D(MAT_CENTER_X, lastFloorY + 0.022, MAT_CENTER_Z, true);
      safeCall(onComplete, { ...COMPLETE_REWARD });
    }

    // 全シーケンス終了（6.2s）→ スムーズに通常待機へ復帰
    if (elapsed >= TOTAL_DURATION) {
      active = false;
      elapsed = 0;
      needsStartCapture = false;
      safeCall(onModeChange, false);
    }
  }

  // --------------------------------------------------------------------------
  // 公開メソッド5: getPose(t, rig, floorY)
  // --------------------------------------------------------------------------

  function getPose(t, rig, curFloorY = lastFloorY) {
    if (!active) return null;

    const safeT = safeNum(t, lastT);
    const fy = safeNum(curFloorY, lastFloorY);

    // モデルの足底と原点に微差がある場合も正確にデッキ・床面へ接地させる補正値
    const baseY = (rig && rig.basePos && Number.isFinite(rig.basePos.y))
      ? rig.basePos.y
      : fy;
    const footOffset = clamp(baseY - fy, -0.02, 0.02);
    const yAtSurface = (worldSurfaceY) => worldSurfaceY + footOffset;

    if (needsStartCapture && captureRigState(rig)) {
      startX = lastKnownRig.x;
      startZ = lastKnownRig.z;
      startYaw = lastKnownRig.yaw;
      needsStartCapture = false;
    }

    // ========================================================================
    // Phase 1 (0.0s .. 1.0s): はしごへトコトコ歩き
    // ========================================================================
    if (elapsed < PHASE1_END) {
      const p = clamp(elapsed / PHASE1_END, 0, 1);
      const u = smoothstep(0, 1, p);
      const bx = lerp(startX, HAM_LADDER_APPROACH_X, u);
      const bz = lerp(startZ, HAM_LADDER_APPROACH_Z, u);

      const dx = HAM_LADDER_APPROACH_X - startX;
      const dz = HAM_LADDER_APPROACH_Z - startZ;
      const dist = Math.hypot(dx, dz);
      const moveYaw = dist > 0.005 ? Math.atan2(dx, dz) : Math.PI;
      // 序盤は進行方向を向き、終盤ではしご正面(Math.PI = -Z方向)へくるっと向く
      const yawToMove = lerpAngle(startYaw, moveYaw, smoothstep(0, 0.30, p));
      const rotY = lerpAngle(yawToMove, Math.PI, smoothstep(0.68, 1.0, p));

      const stride = Math.sin(safeT * 17.5);
      const stepBob = Math.abs(Math.cos(safeT * 17.5));
      const walkEnergy = Math.sin(p * Math.PI); // 発進＆停止で自然に減衰

      return sanitizePose({
        bodyX: bx,
        bodyY: yAtSurface(fy) + 0.0042 * stepBob * (0.4 + 0.6 * walkEnergy),
        bodyZ: bz,
        bodyRotX: 0.11 * (0.35 + 0.65 * walkEnergy),
        bodyRotY: rotY,
        bodyRotZ: 0.065 * stride * walkEnergy,
        bodyScaleX: 1.0 - 0.04 * u,
        bodyScaleY: 1.0 - 0.04 * u + 0.03 * stepBob * walkEnergy,
        bodyScaleZ: 1.0 - 0.04 * u,
        headPitch: -0.06 - 0.08 * smoothstep(0.65, 1.0, p), // 近づくとはしごの上を見上げる！
        headRoll: 0.08 * stride * walkEnergy,
        headYaw: 0,
        headRoundCompY: 1.0,
        armRX: -0.22 + 0.48 * stride * walkEnergy,
        armRY: 0.08,
        armRZ: -0.24,
        armLX: -0.22 - 0.48 * stride * walkEnergy,
        armLY: -0.08,
        armLZ: 0.24,
        footRX: 0.62 * stride * walkEnergy,
        footLX: -0.62 * stride * walkEnergy,
        targetOpen: 0.42 + 0.15 * stepBob,
        targetPuff: 0.06,
        hug: 0,
        squint: 0.22,
        noseTwitch: 0.30 * Math.sin(safeT * 14),
      }, fy);
    }

    // ========================================================================
    // Phase 2 (1.0s .. 2.7s): よいしょっ！はしご登り（5段交互登攀 → デッキ乗り上がり）
    // ========================================================================
    if (elapsed < PHASE2_END) {
      const p = clamp((elapsed - PHASE1_END) / (PHASE2_END - PHASE1_END), 0, 1);
      const climbAlt = Math.sin(safeT * 16.0); // 仕様どおり Math.sin(t * 16) で交互に手足を動かす！

      if (p < 0.84) {
        // 5段のはしごを一段ずつよいしょっ！と登る
        const c = clamp(p / 0.84, 0, 1);
        // 段ごとのリズム感が出る単調増加カーブ
        const cStepped = clamp(
          c + 0.015 * Math.sin(c * LADDER_RUNG_COUNT * Math.PI * 2) / (LADDER_RUNG_COUNT * Math.PI * 2),
          0,
          1
        );
        const curY = lerp(fy, DECK_TOP_Y + 0.002, cStepped);
        // はしごの傾斜に合わせつつ手前側に +5.5mm 浮かせてめり込みゼロ！
        const rungZ = lerp(LADDER_BOT_Z, LADDER_TOP_Z, cStepped);
        const curZ = rungZ + HAM_CLIMB_Z_OFFSET + 0.0025 * (1 - cStepped);

        return sanitizePose({
          bodyX: LADDER_X + 0.0016 * climbAlt,
          bodyY: yAtSurface(curY),
          bodyZ: curZ,
          bodyRotX: 0.22, // 可愛いはしご登り前傾（仕様準拠）
          bodyRotY: Math.PI,
          bodyRotZ: 0.065 * climbAlt,
          bodyScaleX: 0.92,
          bodyScaleY: 0.93 + 0.025 * Math.abs(climbAlt),
          bodyScaleZ: 0.92,
          headPitch: -0.20 + 0.04 * Math.abs(climbAlt), // 上のロフトを見上げながら登る！
          headRoll: 0.09 * climbAlt,
          headYaw: 0.04 * climbAlt,
          headRoundCompY: 1.0,
          // 交互に腕を伸ばしてはしご段をつかむ動作
          armRX: -0.82 + 0.62 * climbAlt,
          armRY: 0.16,
          armRZ: -0.34 - 0.26 * Math.max(0, climbAlt),
          armLX: -0.82 - 0.62 * climbAlt,
          armLY: -0.16,
          armLZ: 0.34 + 0.26 * Math.max(0, -climbAlt),
          // 交互に足を上げて踏桟を踏みしめる動作
          footRX: 0.72 * climbAlt,
          footLX: -0.72 * climbAlt,
          targetOpen: 0.36 + 0.16 * Math.abs(climbAlt),
          targetPuff: 0.10,
          hug: 0,
          squint: 0.18 + 0.12 * Math.abs(climbAlt),
          noseTwitch: 0.28 * Math.sin(safeT * 16),
        }, fy);
      }

      // 登り切り（p ∈ [0.84, 1.0]）：デッキ前縁をぴょんと跨いで2階デッキへ着地！
      const s = smoothstep(0.84, 1.0, p);
      const stepArc = Math.sin(s * Math.PI);
      const topZStart = LADDER_TOP_Z + HAM_CLIMB_Z_OFFSET;

      return sanitizePose({
        bodyX: lerp(LADDER_X, HAM_DECK_ENTRY_X, s),
        bodyY: yAtSurface(DECK_TOP_Y) + 0.0065 * stepArc,
        bodyZ: lerp(topZStart, HAM_DECK_ENTRY_Z, s),
        bodyRotX: lerp(0.22, 0.04, s),
        // はしご向き(PI) → デッキ上を右へ進む向き(PI*0.52)へ自然回転
        bodyRotY: lerpAngle(Math.PI, Math.PI * 0.52, s),
        bodyRotZ: 0.05 * Math.sin(s * Math.PI * 2),
        bodyScaleX: 0.92,
        bodyScaleY: 0.93 + 0.04 * stepArc,
        bodyScaleZ: 0.92,
        headPitch: lerp(-0.18, -0.05, s),
        headRoll: 0.06 * stepArc,
        headYaw: 0,
        headRoundCompY: 1.0,
        armRX: lerp(-0.45, -0.10, s),
        armRY: 0.10,
        armRZ: lerp(-0.42, -0.35, s),
        armLX: lerp(-0.45, -0.10, s),
        armLY: -0.10,
        armLZ: lerp(0.42, 0.35, s),
        footRX: 0.35 * stepArc,
        footLX: -0.35 * stepArc,
        targetOpen: 0.52,
        targetPuff: 0.08,
        hug: 0,
        squint: 0.30,
        noseTwitch: 0.20 * Math.sin(safeT * 12),
      }, fy);
    }

    // ========================================================================
    // Phase 3 (2.7s .. 3.7s): ロフトのてっぺんで「やっほー！✨」大喜びバンザイ
    // ========================================================================
    if (elapsed < PHASE3_END) {
      const p = clamp((elapsed - PHASE2_END) / (PHASE3_END - PHASE2_END), 0, 1);

      // 前半 0..0.40 でデッキ上をすべり台入口へトコトコ移動 → 0.40..1.00 でカメラ向きバンザイ！
      const walkU = smoothstep(0.0, 0.40, p);
      const cheerU = smoothstep(0.30, 0.52, p);

      const bx = lerp(HAM_DECK_ENTRY_X, HAM_DECK_CHEER_X, walkU);
      const bz = lerp(HAM_DECK_ENTRY_Z, HAM_DECK_CHEER_Z, walkU);
      const rotY = lerpAngle(Math.PI * 0.52, 0.15, smoothstep(0.12, 0.48, p))
        + 0.05 * Math.sin(safeT * 7.5) * cheerU;

      const walkStep = Math.sin(safeT * 19.0) * (1 - cheerU);
      const cheerBounce = cheerU > 0.05 ? Math.abs(Math.sin(Math.max(0, p - 0.38) * Math.PI * 3.4)) : 0;
      const bounceY = 0.0038 * Math.abs(walkStep) + 0.0068 * cheerBounce * cheerU;
      const wave = Math.sin(safeT * 14.0);

      return sanitizePose({
        bodyX: bx,
        bodyY: yAtSurface(DECK_TOP_Y) + bounceY,
        bodyZ: bz,
        bodyRotX: lerp(0.08, -0.05 - 0.04 * cheerBounce, cheerU),
        bodyRotY: rotY,
        bodyRotZ: 0.06 * walkStep + 0.07 * Math.sin(safeT * 6.5) * cheerU,
        bodyScaleX: 0.93 - 0.04 * cheerBounce * cheerU,
        bodyScaleY: 0.93 + 0.06 * cheerBounce * cheerU,
        bodyScaleZ: 0.93 - 0.02 * cheerBounce * cheerU,
        headPitch: -0.10 - 0.05 * cheerBounce * cheerU,
        headRoll: 0.11 * Math.sin(safeT * 8.5) * cheerU,
        headYaw: 0.06 * Math.sin(safeT * 5.2) * cheerU,
        headRoundCompY: 1.0,
        // 両腕バンザイ！（armRZ = -2.1, armLZ = 2.1 の元気ポーズ）
        armRX: lerp(-0.15 + 0.40 * walkStep, 0.24, cheerU),
        armRY: 0.06 * (1 - cheerU),
        armRZ: lerp(-0.32, -2.10 - 0.10 * wave, cheerU),
        armLX: lerp(-0.15 - 0.40 * walkStep, 0.24, cheerU),
        armLY: -0.06 * (1 - cheerU),
        armLZ: lerp(0.32, 2.10 + 0.10 * wave, cheerU),
        footRX: 0.50 * walkStep + 0.16 * cheerBounce * cheerU,
        footLX: -0.50 * walkStep - 0.16 * cheerBounce * cheerU,
        targetOpen: lerp(0.46, 0.80, cheerU),
        targetPuff: 0.12 * cheerU,
        hug: 0,
        squint: lerp(0.24, 0.52, cheerU),
        noseTwitch: 0.32 * Math.sin(safeT * 15),
      }, fy);
    }

    // ========================================================================
    // Phase 4 (3.7s .. 4.9s): シューーーッ！すべり台滑走！
    // ========================================================================
    if (elapsed < PHASE4_END) {
      const p = clamp((elapsed - PHASE3_END) / (PHASE4_END - PHASE3_END), 0, 1);

      // すべり台開始点（p: 0..0.18 でデッキ→すべり台トップへお尻をぽこんと乗せる）
      if (p < 0.18) {
        const sc = smoothstep(0, 0.18, p);
        computeSlideFrame(slideCurve, 0, _tmpPos, _tmpRight, _tmpUp, _tmpTan);
        const startSlideYaw = Math.atan2(_tmpTan.x, _tmpTan.z);

        return sanitizePose({
          bodyX: lerp(HAM_DECK_CHEER_X, _tmpPos.x, sc),
          bodyY: yAtSurface(lerp(DECK_TOP_Y, _tmpPos.y + 0.004, sc)) + 0.004 * Math.sin(sc * Math.PI),
          bodyZ: lerp(HAM_DECK_CHEER_Z, _tmpPos.z, sc),
          bodyRotX: lerp(-0.05, -0.35, sc),
          bodyRotY: lerpAngle(0.15, startSlideYaw, sc),
          bodyRotZ: 0.04 * Math.sin(sc * Math.PI),
          bodyScaleX: lerp(0.93, 1.03, sc),
          bodyScaleY: lerp(0.93, 0.88, sc),
          bodyScaleZ: lerp(0.93, 1.02, sc),
          headPitch: lerp(-0.10, -0.14, sc),
          headRoll: 0.05 * sc,
          headYaw: 0,
          headRoundCompY: 1.02,
          armRX: 0.26,
          armRY: 0,
          armRZ: -2.05,
          armLX: 0.26,
          armLY: 0,
          armLZ: 2.05,
          footRX: lerp(0, -0.58, sc),
          footLX: lerp(0, -0.58, sc),
          targetOpen: lerp(0.76, 0.85, sc),
          targetPuff: 0.10,
          hug: 0,
          squint: lerp(0.46, 0.55, sc),
          noseTwitch: 0.35 * Math.sin(safeT * 18),
        }, fy);
      }

      // すべり台スプライン完全追従滑走（p: 0.18..1.00）
      const g = clamp((p - 0.18) / 0.82, 0, 1);
      const uSlide = slideEaseU(g);
      slideCurve.getPoint(uSlide, _tmpPos);
      slideCurve.getTangent(uSlide, _tmpTan).normalize();

      // 終端 12% でシュート下端から着地マット中央 (+0.006, floorY+0.006, -0.022) へ滑らかにランアウト
      const runout = smoothstep(0.86, 1.0, g);
      const curX = lerp(_tmpPos.x, MAT_CENTER_X, runout);
      const curY = lerp(_tmpPos.y + 0.0038, fy + 0.006, runout);
      const curZ = lerp(_tmpPos.z, MAT_CENTER_Z, runout);

      const slideYaw = Math.atan2(_tmpTan.x, _tmpTan.z);
      const thrillWave = Math.sin(safeT * 20.0);

      return sanitizePose({
        bodyX: curX,
        bodyY: yAtSurface(curY),
        bodyZ: curZ,
        // 楽しそうに後ろに傾いてお尻でシューッ！（仕様: bodyRotX = -0.35, bodyScaleY = 0.88）
        bodyRotX: -0.35 + 0.04 * runout,
        bodyRotY: slideYaw,
        bodyRotZ: 0.055 * Math.sin(safeT * 13.0),
        bodyScaleX: 1.04,
        bodyScaleY: 0.88,
        bodyScaleZ: 1.03,
        headPitch: -0.14 + 0.04 * Math.sin(safeT * 10.0),
        headRoll: 0.08 * Math.sin(safeT * 11.5),
        headYaw: 0.05 * Math.sin(safeT * 9.0),
        headRoundCompY: 1.04,
        // 両手バンザイで大はしゃぎ！
        armRX: 0.28,
        armRY: 0,
        armRZ: -2.06 - 0.14 * thrillWave,
        armLX: 0.28,
        armLY: 0,
        armLZ: 2.06 + 0.14 * thrillWave,
        // あんよを前へちょこんと投げ出しバタバタ！
        footRX: -0.58 + 0.14 * thrillWave,
        footLX: -0.58 - 0.14 * thrillWave,
        // とびきりの笑顔！（仕様: targetOpen = 0.85, squint = 0.55）
        targetOpen: 0.85,
        targetPuff: 0.12,
        hug: 0,
        squint: 0.55,
        noseTwitch: 0.40 * Math.sin(safeT * 22.0),
      }, fy);
    }

    // ========================================================================
    // Phase 5 (4.9s .. 6.2s): ポヨンッと着地（+0.022m 大ジャンプ）＆大喜び！
    // ========================================================================
    const p5 = clamp((elapsed - PHASE4_END) / (TOTAL_DURATION - PHASE4_END), 0, 1);

    // 1回目：ドーンと大喜び着地ホップ (+0.022m アーク) / 2回目：かわいい余韻ミニホップ (+0.009m)
    let hopArc = 0;
    let hopHeight = 0;
    if (p5 < 0.46) {
      const h1 = clamp(p5 / 0.46, 0, 1);
      hopArc = Math.sin(h1 * Math.PI);
      hopHeight = 0.022 * hopArc;
    } else if (p5 < 0.78) {
      const h2 = clamp((p5 - 0.46) / 0.32, 0, 1);
      hopArc = Math.sin(h2 * Math.PI) * 0.55;
      hopHeight = 0.0095 * Math.sin(h2 * Math.PI);
    }

    // 着地直後のぷにゅっと着地クッション弾性
    const landSquish = (p5 >= 0.44 && p5 < 0.54)
      ? Math.sin(((p5 - 0.44) / 0.10) * Math.PI)
      : 0;

    // 終盤 0.80..1.00 でアイドル待機姿勢へやわらかくフェード
    const settle = smoothstep(0.80, 1.0, p5);
    const matLift = lerp(0.004, 0.0, smoothstep(0.70, 1.0, p5));

    const bx = lerp(MAT_CENTER_X, HAM_LAND_FINAL_X, smoothstep(0, 0.50, p5));
    const bz = lerp(MAT_CENTER_Z, HAM_LAND_FINAL_Z, smoothstep(0, 0.55, p5));
    const rotY = lerpAngle(-0.42, 0.0, smoothstep(0.0, 0.36, p5))
      + 0.10 * Math.sin(safeT * 6.5) * (1 - settle);

    const cheerWave = Math.sin(safeT * 15.0);

    return sanitizePose({
      bodyX: bx,
      bodyY: yAtSurface(fy + matLift) + hopHeight,
      bodyZ: bz,
      bodyRotX: lerp(-0.35, -0.07 * hopArc, smoothstep(0, 0.24, p5)) * (1 - settle),
      bodyRotY: rotY,
      bodyRotZ: 0.08 * Math.sin(safeT * 8.5) * (1 - settle),
      bodyScaleX: 1.0 - 0.06 * hopArc + 0.09 * landSquish,
      bodyScaleY: 1.0 + 0.11 * hopArc - 0.12 * landSquish,
      bodyScaleZ: 1.0 - 0.04 * hopArc + 0.07 * landSquish,
      headPitch: (-0.15 - 0.05 * hopArc) * (1 - settle),
      headRoll: 0.12 * Math.sin(safeT * 7.8) * (1 - settle),
      headYaw: 0.06 * Math.sin(safeT * 5.0) * (1 - settle),
      headRoundCompY: 1.0,
      armRX: lerp(0.32, 0, settle),
      armRY: 0,
      armRZ: lerp(-2.18 - 0.14 * cheerWave, -0.08, settle),
      armLX: lerp(0.32, 0, settle),
      armLY: 0,
      armLZ: lerp(2.18 + 0.14 * cheerWave, 0.08, settle),
      footRX: (0.28 * hopArc) * (1 - settle),
      footLX: (-0.28 * hopArc) * (1 - settle),
      targetOpen: lerp(0.88, 0.28, settle),
      targetPuff: 0.14 * (1 - settle),
      hug: 0,
      squint: lerp(0.68, 0.14, settle),
      noseTwitch: 0.36 * Math.sin(safeT * 16.0) * (1 - settle),
    }, fy);
  }

  // --------------------------------------------------------------------------
  // 公開API（指定インターフェースと完全一致）
  // --------------------------------------------------------------------------

  return {
    loftGroup,
    startSlidePlay,
    stop,
    isActive,
    update,
    getPose,
  };
}
