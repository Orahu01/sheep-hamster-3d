/**
 * ============================================================================
 * 永続ステート管理モジュール (src/state/storage.js)
 * ============================================================================
 *
 * 【このモジュールの役割】
 * 3Dひつじハムスター育成ゲームのセーブデータ読み書き・マイグレーション・
 * 時間経過によるステータス変化・感情（拗ね／寂しい／怒り）状態遷移・
 * 無制限パントリー（食材倉庫）・にっき記録・JSONバックアップを一元管理します。
 *
 * 【設計方針】
 * 1. 既存セーブの完全互換:
 *    SAVE_KEY ('sheep_hamster_life_v1') を維持し、既存プレイヤーのレベル・
 *    コイン・衣装・家具・にっきを1つも失わずにスキーマ v2 へ自動移行します。
 * 2. 永続化ストレージの抽象化:
 *    LocalStorageAdapter を差し替え可能（setStorageAdapter）にしており、
 *    将来的に IndexedDB や Android APK 向け Capacitor Preferences / Storage へ
 *    呼び出し側コードを一切変えずに移行できます。
 * 3. 「絶対に死なない・逃げない」やさしい育成設計:
 *    長時間放置してもパラメーターには必ず下限値があり、ゲームオーバーになりません。
 *    代わりに「寂しい」「拗ね」「怒り」状態へ移行し、なでなでや好物料理で
 *    必ず仲直りできます。
 */

// ============================================================================
// 定数定義
// ============================================================================

/**
 * 既存プレイヤーのセーブデータを引き継ぐためのストレージキー。
 * このキー名は互換性維持のため変更しないでください。
 */
export const SAVE_KEY = 'sheep_hamster_life_v1';

/**
 * 現在のセーブデータ・スキーマバージョン。
 * - v1: 初期版（基本パラメーター、着せ替え、家具、14件までの簡易にっき）
 * - v2: 感情/拗ね状態、なでなで仲直り進捗、無制限パントリー、レシピ図鑑、長期にっき
 */
export const STORAGE_SCHEMA_VERSION = 2;

/** にっきに保持する最大件数（1日1件でも1年以上思い出を残せる400件） */
export const DIARY_MAX_ENTRIES = 400;

/** 1時間あたりのミリ秒数 */
const MS_PER_HOUR = 3600000;

/**
 * 時間経過によるパラメーター増減レートおよび下限・上限設定。
 * ゲームバランス調整時はこの定数オブジェクトのみを編集すれば全体に反映されます。
 */
export const DECAY_CONFIG = Object.freeze({
  hungerPerHour: 4.2,       // おなか減少量 / 時間
  hungerFloor: 8,           // おなか下限値（絶対に0にはしない）
  moodPerHour: 3.5,         // ごきげん減少量 / 時間
  moodFloor: 10,            // ごきげん下限値
  cleanlinessPerHour: 1.8,  // きれいさ減少量 / 時間
  cleanlinessFloor: 20,     // きれいさ下限値
  energyRegenPerHour: 5.0,  // げんき自然回復量 / 時間（お留守番中に休んで回復）
  energyCeil: 100,          // げんき上限値
});

/** 有効な感情ステート一覧 */
export const VALID_EMOTIONS = Object.freeze(['happy', 'lonely', 'sulking', 'angry']);

// ============================================================================
// ストレージアダプター抽象化レイヤー
// ============================================================================

/**
 * ブラウザ標準の localStorage を安全にラップするストレージアダプター。
 * シークレットモードでの容量制限エラーや、Node.js テスト環境など
 * localStorage が存在しない環境でも例外でクラッシュしないよう保護しています。
 *
 * 【将来の移行イメージ（Capacitor / IndexedDB）】
 * getItem / setItem / removeItem の3メソッドを持つクラスを実装し、
 * setStorageAdapter(new CapacitorStorageAdapter()) を起動時に呼ぶだけで移行できます。
 */
export class LocalStorageAdapter {
  /**
   * @param {Storage | null} [storage=null] 明示的に差し替える Storage 実装（省略時は globalThis.localStorage）
   */
  constructor(storage = null) {
    this._customStorage = storage;
  }

  /**
   * 利用可能な Storage インスタンスを取得します。
   * @returns {Storage | null}
   */
  _resolveStorage() {
    if (this._customStorage) return this._customStorage;
    try {
      if (typeof globalThis !== 'undefined' && globalThis.localStorage) {
        return globalThis.localStorage;
      }
    } catch {
      // セキュリティ制限等で globalThis.localStorage へのアクセス自体が拒否された場合
    }
    return null;
  }

  /**
   * 指定キーの文字列データを取得します。
   * @param {string} key
   * @returns {string | null}
   */
  getItem(key) {
    try {
      const store = this._resolveStorage();
      if (!store) return null;
      return store.getItem(key);
    } catch {
      return null;
    }
  }

  /**
   * 指定キーへ文字列データを保存します。
   * @param {string} key
   * @param {string} val
   * @returns {boolean} 保存に成功した場合 true
   */
  setItem(key, val) {
    try {
      const store = this._resolveStorage();
      if (!store) return false;
      store.setItem(key, String(val));
      return true;
    } catch {
      return false;
    }
  }

  /**
   * 指定キーのデータを削除します。
   * @param {string} key
   * @returns {boolean} 削除に成功した場合 true
   */
  removeItem(key) {
    try {
      const store = this._resolveStorage();
      if (!store) return false;
      store.removeItem(key);
      return true;
    } catch {
      return false;
    }
  }
}

/**
 * メモリ上だけで動作する軽量ストレージアダプター。
 * Node.js での自動テストや、localStorage が使えない環境でのフォールバックに利用できます。
 */
export class MemoryStorageAdapter {
  constructor() {
    /** @type {Map<string, string>} */
    this._map = new Map();
  }

  getItem(key) {
    return this._map.has(key) ? this._map.get(key) : null;
  }

  setItem(key, val) {
    this._map.set(String(key), String(val));
    return true;
  }

  removeItem(key) {
    this._map.delete(String(key));
    return true;
  }
}

/** 現在アクティブなストレージアダプター（デフォルトは LocalStorageAdapter） */
let activeStorageAdapter = new LocalStorageAdapter();

/**
 * 永続化に利用するストレージアダプターを差し替えます。
 * IndexedDB ラッパーや Capacitor Preferences アダプターへ切り替える際に使用します。
 *
 * @param {{ getItem: Function, setItem: Function, removeItem: Function }} adapter
 */
export function setStorageAdapter(adapter) {
  if (
    !adapter ||
    typeof adapter.getItem !== 'function' ||
    typeof adapter.setItem !== 'function' ||
    typeof adapter.removeItem !== 'function'
  ) {
    throw new TypeError(
      'ストレージアダプターには getItem / setItem / removeItem メソッドが必要です。'
    );
  }
  activeStorageAdapter = adapter;
}

/**
 * 現在設定されているストレージアダプターを取得します（デバッグ・テスト用）。
 * @returns {LocalStorageAdapter | MemoryStorageAdapter | object}
 */
export function getStorageAdapter() {
  return activeStorageAdapter;
}

// ============================================================================
// 内部ユーティリティ（安全な型正規化・クランプ）
// ============================================================================

/**
 * 数値を [min, max] の範囲に収めます。非数値の場合は fallback を返します。
 * @param {unknown} value
 * @param {number} min
 * @param {number} max
 * @param {number} fallback
 * @returns {number}
 */
function clampNumber(value, min, max, fallback) {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

/**
 * 0以上の整数に正規化します（パントリー在庫数や累計カウント向け・上限なし）。
 * @param {unknown} value
 * @param {number} [fallback=0]
 * @returns {number}
 */
function toNonNegativeInt(value, fallback = 0) {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(0, Math.floor(num));
}

/**
 * 文字列配列を安全にコピー・重複排除します。
 * @param {unknown} arr
 * @param {string[]} fallback
 * @param {boolean} [requireNonEmpty=false]
 * @returns {string[]}
 */
function sanitizeStringArray(arr, fallback, requireNonEmpty = false) {
  if (!Array.isArray(arr)) return [...fallback];
  const unique = [];
  const seen = new Set();
  for (const item of arr) {
    if (typeof item === 'string' && item.length > 0 && !seen.has(item)) {
      seen.add(item);
      unique.push(item);
    }
  }
  if (requireNonEmpty && unique.length === 0) return [...fallback];
  return unique;
}

/**
 * パントリー（無制限の食材倉庫）マップを安全な `{ [ingredientId]: integer >= 0 }` に整形します。
 * 食材ごとの所持数には一切の上限を設けません。
 *
 * @param {unknown} rawPantry
 * @returns {Record<string, number>}
 */
function sanitizePantry(rawPantry) {
  /** @type {Record<string, number>} */
  const result = {};
  if (!rawPantry || typeof rawPantry !== 'object' || Array.isArray(rawPantry)) {
    return result;
  }
  for (const [ingredientId, count] of Object.entries(rawPantry)) {
    if (typeof ingredientId !== 'string' || ingredientId.trim().length === 0) continue;
    const safeCount = toNonNegativeInt(count, -1);
    if (safeCount >= 0) {
      result[ingredientId] = safeCount;
    }
  }
  return result;
}

/**
 * レシピ調理回数マップ `{ [recipeId]: number }` を整形します。
 * @param {unknown} rawCounts
 * @returns {Record<string, number>}
 */
function sanitizeCountMap(rawCounts) {
  /** @type {Record<string, number>} */
  const result = {};
  if (!rawCounts || typeof rawCounts !== 'object' || Array.isArray(rawCounts)) {
    return result;
  }
  for (const [id, count] of Object.entries(rawCounts)) {
    if (typeof id !== 'string' || id.trim().length === 0) continue;
    result[id] = toNonNegativeInt(count, 0);
  }
  return result;
}

/**
 * 妥当な UNIX タイムスタンプ（ミリ秒）を検証します。
 * @param {unknown} value
 * @returns {number | null}
 */
function toValidTimestamp(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return null;
  return Math.floor(num);
}

/**
 * プレーンオブジェクトかどうかを判定します。
 * @param {unknown} value
 * @returns {boolean}
 */
function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

// ============================================================================
// デフォルトステート生成・マイグレーション
// ============================================================================

/**
 * 新規ゲーム開始時のデフォルト状態オブジェクトを生成します。
 * 既存の game.html 全フィールドに加えて、Phase 1 の感情・パントリー・レシピ図鑑
 * フィールドをすべて含みます。
 *
 * @param {Record<string, number>} [starterPantry={}] 初期所持食材マップ（上限なし）
 * @returns {object}
 */
export function createDefaultState(starterPantry = {}) {
  const now = Date.now();
  return {
    // --- スキーマ・識別情報（Phase 1 追加） ---
    schemaVersion: STORAGE_SCHEMA_VERSION,
    characterId: 'sheep_hamster',

    // --- 基本育成パラメーター（既存互換） ---
    hunger: 74,
    mood: 80,
    energy: 86,
    cleanliness: 84,
    coins: 60,
    level: 1,
    exp: 0,

    // --- お食事スタイル・見た目の状態（既存互換） ---
    eatStyle: 'hamster', // 'hamster' | 'fork'
    hasCream: true,

    // --- 着せ替え・おへやカスタマイズ（既存互換） ---
    outfit: 'default',
    ownedOutfits: ['default'],
    accessory: 'none',
    ownedAcc: ['none'],
    roomTheme: 'cozy',
    ownedThemes: ['cozy'],
    bedStyle: 'classic',
    ownedBeds: ['classic'],
    ownedFurniture: [],
    placedFurniture: [],

    // --- ロケーション・環境設定（既存互換） ---
    location: 'room',
    timePref: 'auto',
    sfx: true,

    // --- タイムスタンプ（lastUpdated と既存 lastSaved を常に同期） ---
    lastUpdated: now,
    lastSaved: now,

    // --- 感情・拗ね／仲直りシステム（Phase 1 追加） ---
    sulkLevel: 0,        // 0: 通常(happy), 1: 寂しい/拗ね(lonely/sulking), 2: 怒り(angry)
    emotion: 'happy',    // 'happy' | 'lonely' | 'sulking' | 'angry'
    petRecovery: 0,      // なでなで仲直りの累積回数
    awayHoursLast: 0,    // 前回復帰時またはデバッグジャンプ時の経過時間（時間）

    // --- 無制限パントリー・料理図鑑・統計（Phase 1 追加） ---
    pantry: sanitizePantry(starterPantry), // 食材ごとの所持数（上限なし）
    discoveredRecipes: [],                 // 解放済みレシピID一覧
    recipeCounts: {},                      // レシピごとの調理回数
    totalMealsCooked: 0,                   // 累計調理回数
    totalForages: 0,                       // 累計おさんぽ採集回数
    reconcileCount: 0,                     // 仲直り成功回数

    // --- にっき（既存互換・最大400件まで拡張） ---
    diary: ['🏠 ひつじハムスターとの暮らしがスタート！'],
  };
}

/**
 * 読み込んだ生データ（v1 旧セーブや部分的な JSON バックアップを含む）を
 * 現在のスキーマ v2 形式へ安全に正規化・マイグレーションします。
 *
 * @param {object} rawData
 * @param {Record<string, number>} [starterPantry={}] v1 旧セーブ移行時などに補完する初期食材
 * @returns {object}
 */
function normalizeGameState(rawData, starterPantry = {}) {
  const defaults = createDefaultState(starterPantry);
  if (!isPlainObject(rawData)) return defaults;

  const state = Object.assign({}, defaults, rawData);

  // スキーマバージョンは常に最新へ更新
  state.schemaVersion = STORAGE_SCHEMA_VERSION;
  state.characterId =
    typeof rawData.characterId === 'string' && rawData.characterId.trim().length > 0
      ? rawData.characterId.trim()
      : defaults.characterId;

  // 数値パラメーターの安全な範囲クランプ
  state.hunger = Math.round(clampNumber(rawData.hunger, 0, 100, defaults.hunger));
  state.mood = Math.round(clampNumber(rawData.mood, 0, 100, defaults.mood));
  state.energy = Math.round(clampNumber(rawData.energy, 0, 100, defaults.energy));
  state.cleanliness = Math.round(clampNumber(rawData.cleanliness, 0, 100, defaults.cleanliness));
  state.coins = toNonNegativeInt(rawData.coins, defaults.coins);
  state.level = Math.max(1, toNonNegativeInt(rawData.level, defaults.level));
  state.exp = toNonNegativeInt(rawData.exp, defaults.exp);

  // お食事・見た目・着せ替え・おへや設定（既存互換の厳密なフォールバック）
  state.eatStyle = rawData.eatStyle === 'fork' ? 'fork' : 'hamster';
  state.hasCream = typeof rawData.hasCream === 'boolean' ? rawData.hasCream : defaults.hasCream;

  state.ownedOutfits = sanitizeStringArray(rawData.ownedOutfits, ['default'], true);
  state.outfit =
    typeof rawData.outfit === 'string' && rawData.outfit.length > 0 ? rawData.outfit : 'default';

  state.ownedAcc = sanitizeStringArray(rawData.ownedAcc, ['none'], true);
  state.accessory =
    typeof rawData.accessory === 'string' && rawData.accessory.length > 0 ? rawData.accessory : 'none';

  state.ownedThemes = sanitizeStringArray(rawData.ownedThemes, ['cozy'], true);
  state.roomTheme =
    typeof rawData.roomTheme === 'string' && rawData.roomTheme.length > 0 ? rawData.roomTheme : 'cozy';

  state.ownedBeds = sanitizeStringArray(rawData.ownedBeds, ['classic'], true);
  state.bedStyle =
    typeof rawData.bedStyle === 'string' && rawData.bedStyle.length > 0 ? rawData.bedStyle : 'classic';

  state.ownedFurniture = sanitizeStringArray(rawData.ownedFurniture, [], false);
  state.placedFurniture = sanitizeStringArray(rawData.placedFurniture, [], false);

  state.location =
    typeof rawData.location === 'string' && rawData.location.length > 0 ? rawData.location : 'room';
  state.timePref =
    typeof rawData.timePref === 'string' && rawData.timePref.length > 0 ? rawData.timePref : 'auto';
  state.sfx = typeof rawData.sfx === 'boolean' ? rawData.sfx : defaults.sfx;

  // タイムスタンプ：lastUpdated を優先しつつ、v1 セーブの lastSaved も確実に引き継ぐ
  const resolvedTimestamp =
    toValidTimestamp(rawData.lastUpdated) ??
    toValidTimestamp(rawData.lastSaved) ??
    defaults.lastUpdated;
  state.lastUpdated = resolvedTimestamp;
  state.lastSaved = resolvedTimestamp;

  // 感情・拗ね状態
  const rawSulk = toNonNegativeInt(rawData.sulkLevel, 0);
  state.sulkLevel = Math.min(2, rawSulk);
  state.emotion = VALID_EMOTIONS.includes(rawData.emotion) ? rawData.emotion : 'happy';

  // sulkLevel と emotion の不整合を自動修復
  if (state.sulkLevel === 2) {
    state.emotion = 'angry';
  } else if (state.sulkLevel === 1 && state.emotion !== 'lonely' && state.emotion !== 'sulking') {
    state.emotion = 'sulking';
  } else if (state.sulkLevel === 0) {
    state.emotion = 'happy';
  }

  state.petRecovery = toNonNegativeInt(rawData.petRecovery, 0);
  state.awayHoursLast = Number.isFinite(Number(rawData.awayHoursLast))
    ? Math.max(0, Number(rawData.awayHoursLast))
    : 0;

  // パントリー：既存 v2 データに pantry があればそれを保持、v1 旧データには初期食材を補完
  if (isPlainObject(rawData.pantry)) {
    state.pantry = sanitizePantry(rawData.pantry);
  } else {
    state.pantry = sanitizePantry(starterPantry);
  }

  // レシピ図鑑・累計統計
  state.discoveredRecipes = sanitizeStringArray(rawData.discoveredRecipes, [], false);
  state.recipeCounts = sanitizeCountMap(rawData.recipeCounts);
  state.totalMealsCooked = toNonNegativeInt(rawData.totalMealsCooked, 0);
  state.totalForages = toNonNegativeInt(rawData.totalForages, 0);
  state.reconcileCount = toNonNegativeInt(rawData.reconcileCount, 0);

  // にっき（文字列のみ抽出し、最大 DIARY_MAX_ENTRIES 件に収める）
  if (Array.isArray(rawData.diary)) {
    const validDiary = rawData.diary.filter((entry) => typeof entry === 'string' && entry.length > 0);
    state.diary =
      validDiary.length > 0 ? validDiary.slice(0, DIARY_MAX_ENTRIES) : [...defaults.diary];
  } else {
    state.diary = [...defaults.diary];
  }

  return state;
}

// ============================================================================
// 感情・拗ね状態ロジック（絶対に死なない・逃げない）
// ============================================================================

/**
 * 現在のステータスと経過時間から、あるべき `{ sulkLevel, emotion }` を計算する純粋関数です。
 *
 * 【状態遷移ルール】
 * - 絶対に死亡・逃亡は起きません。
 * - `sulkLevel = 2`, `emotion = 'angry'`（ぷんぷん怒り）:
 *     - 24時間以上の放置 (`awayHours >= 24`)
 *     - または `mood <= 25` または `hunger <= 20`
 *     - またはすでに `sulkLevel === 2`（怒りは自動解除されず、明示的な仲直りが必要）
 * - `sulkLevel = 1`, `emotion = 'lonely'`（さみしい）:
 *     - 6時間以上24時間未満の放置かつ `hunger > 30`
 *     - または `mood <= 55 && mood > 25 && hunger > 45`
 * - `sulkLevel = 1`, `emotion = 'sulking'`（すねてる）:
 *     - `hunger <= 45` または `mood <= 55`（怒り・寂しいに該当しない場合）
 * - すでに `sulkLevel === 1` の場合（粘着ルール）:
 *     - 受動的な時間経過・げんき自然回復だけでは `sulkLevel = 0` に戻りません。
 *     - `allowSoftRecovery === true` かつ、おやつ等のお世話で `hunger > 50 && mood > 60` まで
 *       回復した場合は自然に `happy` へ戻ります。
 *     - それ以外は既存の `sulkLevel = 1` を維持します。
 * - 上記以外: `sulkLevel = 0`, `emotion = 'happy'`（ごきげん）
 *
 * @param {object} state 現在のゲーム状態（読み取り専用・破壊しません）
 * @param {number} [awayHours=0] 今回の経過時間（時間）
 * @param {{ allowSoftRecovery?: boolean }} [options={}]
 *   - `allowSoftRecovery` (既定 true): sulkLevel=1 時に hunger>50 && mood>60 で自然回復を許すか。
 *     受動的な時間経過処理 (applyElapsedTime) からは false を渡して誤解除を防ぎます。
 * @returns {{ sulkLevel: 0 | 1 | 2, emotion: 'happy' | 'lonely' | 'sulking' | 'angry' }}
 */
export function computeEmotionState(state, awayHours = 0, options = {}) {
  const { allowSoftRecovery = true } = options;

  const hunger = Number.isFinite(state?.hunger) ? state.hunger : 74;
  const mood = Number.isFinite(state?.mood) ? state.mood : 80;
  const prevSulk = clampNumber(state?.sulkLevel, 0, 2, 0);
  const prevEmotion = VALID_EMOTIONS.includes(state?.emotion) ? state.emotion : 'happy';
  const hours = Number.isFinite(awayHours) ? Math.max(0, awayHours) : 0;

  // 1. 怒り状態（sulkLevel = 2）
  //    一度怒りになった場合は、reconcileState / applyPetRecovery / reconcileByFavoriteMeal でのみ解除されます。
  if (hours >= 24 || mood <= 25 || hunger <= 20 || prevSulk >= 2) {
    return { sulkLevel: 2, emotion: 'angry' };
  }

  // 2. さみしい状態（sulkLevel = 1, 'lonely'）
  //    6時間以上のお留守番でまだ極端な空腹ではない場合、またはごきげん低下（お腹は余裕あり）の場合
  if ((hours >= 6 && hours < 24 && hunger > 30) || (mood <= 55 && mood > 25 && hunger > 45)) {
    return { sulkLevel: 1, emotion: 'lonely' };
  }

  // 3. すね状態（sulkLevel = 1, 'sulking'）
  //    空腹が進んでいる、またはごきげんが下がっている場合（6時間以上放置で空腹<=30のケースもここへ到達）
  if (hunger <= 45 || mood <= 55 || (hours >= 6 && hours < 24)) {
    return { sulkLevel: 1, emotion: 'sulking' };
  }

  // 4. sulkLevel = 1 の粘着判定
  //    お留守番の受動処理では解除せず、お世話で hunger > 50 && mood > 60 を満たしたときだけ仲直り
  if (prevSulk === 1) {
    if (allowSoftRecovery && hunger > 50 && mood > 60) {
      return { sulkLevel: 0, emotion: 'happy' };
    }
    const stickyEmotion = prevEmotion === 'lonely' ? 'lonely' : 'sulking';
    return { sulkLevel: 1, emotion: stickyEmotion };
  }

  // 5. 通常のごきげん状態
  return { sulkLevel: 0, emotion: 'happy' };
}

/**
 * `computeEmotionState` の結果を `state` へ反映し、変化サマリーを返します。
 * おやつ・ごはん・おふろ等の通常お世話の直後に呼び出すことで、
 * `sulkLevel = 1` からの自然な回復や、状態悪化の即時反映を行います。
 *
 * @param {object} state
 * @param {number} [awayHours=0]
 * @param {{ allowSoftRecovery?: boolean }} [options={}]
 * @returns {{
 *   prevSulkLevel: number,
 *   nextSulkLevel: number,
 *   prevEmotion: string,
 *   nextEmotion: string,
 *   emotionChanged: boolean
 * }}
 */
export function recomputeEmotion(state, awayHours = 0, options = {}) {
  const prevSulkLevel = clampNumber(state.sulkLevel, 0, 2, 0);
  const prevEmotion = VALID_EMOTIONS.includes(state.emotion) ? state.emotion : 'happy';

  const next = computeEmotionState(state, awayHours, options);
  state.sulkLevel = next.sulkLevel;
  state.emotion = next.emotion;

  // sulkLevel=1 から通常お世話等で happy へ戻った場合はなでなで進捗をリセットし仲直り回数を記録
  if (prevSulkLevel > 0 && next.sulkLevel === 0) {
    state.petRecovery = 0;
    state.reconcileCount = toNonNegativeInt(state.reconcileCount, 0) + 1;
  }

  return {
    prevSulkLevel,
    nextSulkLevel: next.sulkLevel,
    prevEmotion,
    nextEmotion: next.emotion,
    emotionChanged: prevSulkLevel !== next.sulkLevel || prevEmotion !== next.emotion,
  };
}

/**
 * 拗ね／寂しい／怒り状態から明示的に仲直りさせる共通関数です。
 * なでなで完了・好物料理・イベント報酬などの仲直り導線から利用します。
 *
 * @param {object} state
 * @param {string} [reason='care'] 仲直り理由（例: 'pet', 'favorite_meal', 'care'）
 * @param {{ minMood?: number }} [options={}] 仲直り時に保証する最低ごきげん値
 * @returns {{
 *   reconciled: boolean,
 *   prevSulkLevel: number,
 *   prevEmotion: string,
 *   reason: string
 * }}
 */
export function reconcileState(state, reason = 'care', options = {}) {
  const prevSulkLevel = clampNumber(state.sulkLevel, 0, 2, 0);
  const prevEmotion = VALID_EMOTIONS.includes(state.emotion) ? state.emotion : 'happy';
  const wasSulking = prevSulkLevel > 0 || prevEmotion !== 'happy';

  const defaultMinMood = reason === 'favorite_meal' ? 82 : 72;
  const minMood = clampNumber(options.minMood, 0, 100, defaultMinMood);

  state.sulkLevel = 0;
  state.emotion = 'happy';
  state.petRecovery = 0;
  state.mood = Math.min(100, Math.max(Math.round(clampNumber(state.mood, 0, 100, 0)), minMood));

  if (wasSulking) {
    state.reconcileCount = toNonNegativeInt(state.reconcileCount, 0) + 1;
  }

  return {
    reconciled: wasSulking,
    prevSulkLevel,
    prevEmotion,
    reason,
  };
}

// ============================================================================
// 時間経過・デバッグ時間ジャンプ処理
// ============================================================================

/**
 * 経過時間（ミリ秒）に応じてパラメーター減衰・げんき回復・感情変化を適用します。
 * アプリ起動時のオフライン経過反映およびデバッグ時間進行の両方から使われます。
 *
 * @param {object} state
 * @param {number} elapsedMs 経過ミリ秒（負の値は 0 にクランプされます）
 * @returns {{
 *   hours: number,
 *   prevSulkLevel: number,
 *   nextSulkLevel: number,
 *   prevEmotion: string,
 *   nextEmotion: string,
 *   emotionChanged: boolean
 * }}
 */
export function applyElapsedTime(state, elapsedMs) {
  const safeMs = Number.isFinite(elapsedMs) ? Math.max(0, elapsedMs) : 0;
  const hours = safeMs / MS_PER_HOUR;

  if (hours > 0) {
    const curHunger = clampNumber(state.hunger, 0, 100, 74);
    const curMood = clampNumber(state.mood, 0, 100, 80);
    const curClean = clampNumber(state.cleanliness, 0, 100, 84);
    const curEnergy = clampNumber(state.energy, 0, 100, 86);

    // 減衰は必ず下限値で止まり、げんきはお留守番中の休息でやさしく回復します
    state.hunger = Math.max(
      DECAY_CONFIG.hungerFloor,
      Math.min(100, Math.round(curHunger - hours * DECAY_CONFIG.hungerPerHour))
    );
    state.mood = Math.max(
      DECAY_CONFIG.moodFloor,
      Math.min(100, Math.round(curMood - hours * DECAY_CONFIG.moodPerHour))
    );
    state.cleanliness = Math.max(
      DECAY_CONFIG.cleanlinessFloor,
      Math.min(100, Math.round(curClean - hours * DECAY_CONFIG.cleanlinessPerHour))
    );
    state.energy = Math.min(
      DECAY_CONFIG.energyCeil,
      Math.max(0, Math.round(curEnergy + hours * DECAY_CONFIG.energyRegenPerHour))
    );
  }

  state.awayHoursLast = hours;

  // 受動的な時間経過では既存の拗ね状態が勝手に解除されないよう allowSoftRecovery: false を指定
  const transition = recomputeEmotion(state, hours, { allowSoftRecovery: false });

  return {
    hours,
    prevSulkLevel: transition.prevSulkLevel,
    nextSulkLevel: transition.nextSulkLevel,
    prevEmotion: transition.prevEmotion,
    nextEmotion: transition.nextEmotion,
    emotionChanged: transition.emotionChanged,
  };
}

/**
 * デバッグUIの「+6時間」「+24時間」ボタン用ヘルパー。
 * 指定時間分の経過減衰・感情遷移を即時適用し、二重減衰が起きないよう
 * `lastUpdated` / `lastSaved` を現在時刻へきれいに同期します。
 *
 * @param {object} state
 * @param {number} hours 進める時間数（例: 6, 24）
 * @returns {{
 *   hours: number,
 *   prevSulkLevel: number,
 *   nextSulkLevel: number,
 *   prevEmotion: string,
 *   nextEmotion: string,
 *   emotionChanged: boolean
 * }}
 */
export function simulateElapsedHours(state, hours) {
  const safeHours = Number.isFinite(hours) ? Math.max(0, hours) : 0;
  const elapsedMs = safeHours * MS_PER_HOUR;

  // まず指定時間ぶんの減衰と感情遷移を適用
  const summary = applyElapsedTime(state, elapsedMs);

  // シミュレーション済み時刻としてタイムスタンプを現在時刻に揃え、
  // 次回リロード時に同じ経過時間が二重適用されるのを防ぎます。
  const now = Date.now();
  state.lastUpdated = now;
  state.lastSaved = now;

  return summary;
}

// ============================================================================
// 仲直り導線（なでなで／好物料理）
// ============================================================================

/**
 * 拗ね／寂しい／怒り状態の子を「なでなで」して仲直りに近づけます。
 * - `sulkLevel === 1`: 規定回数（既定 3回）で仲直り
 * - `sulkLevel === 2`: 規定回数（既定 5回）で仲直り
 *
 * @param {object} state
 * @param {number} [neededFor1=3] sulkLevel=1 の仲直り必要回数
 * @param {number} [neededFor2=5] sulkLevel=2 の仲直り必要回数
 * @returns {{ reconciled: boolean, progress: number, needed: number }}
 */
export function applyPetRecovery(state, neededFor1 = 3, neededFor2 = 5) {
  const currentSulk = clampNumber(state.sulkLevel, 0, 2, 0);
  if (currentSulk === 0) {
    return { reconciled: false, progress: 0, needed: 0 };
  }

  const needed = currentSulk === 2 ? Math.max(1, Math.floor(neededFor2)) : Math.max(1, Math.floor(neededFor1));
  state.petRecovery = toNonNegativeInt(state.petRecovery, 0) + 1;

  if (state.petRecovery >= needed) {
    reconcileState(state, 'pet', { minMood: 72 });
    return { reconciled: true, progress: needed, needed };
  }

  return { reconciled: false, progress: state.petRecovery, needed };
}

/**
 * 好物料理をあげた際の「一発仲直り」処理です。
 * `sulkLevel === 2`（怒り）であっても即座に機嫌を直し、ごきげんを 82 以上に引き上げます。
 *
 * @param {object} state
 * @returns {boolean} もともと拗ね／寂しい／怒り状態で今回仲直りした場合 true
 */
export function reconcileByFavoriteMeal(state) {
  const result = reconcileState(state, 'favorite_meal', { minMood: 82 });
  return result.reconciled;
}

// ============================================================================
// 無制限パントリー（食材倉庫）ヘルパー
// ============================================================================

/**
 * パントリーに食材を追加します。
 * 倉庫容量に上限はありません（いくらでも貯められます）。
 *
 * @param {object} state
 * @param {Record<string, number>} gainsMap 例: `{ strawberry: 2, milk: 1 }`
 * @returns {Record<string, number>} 更新後の `state.pantry`
 */
export function addToPantry(state, gainsMap) {
  if (!isPlainObject(state.pantry)) {
    state.pantry = {};
  }
  if (!isPlainObject(gainsMap)) {
    return state.pantry;
  }

  for (const [ingredientId, rawAmount] of Object.entries(gainsMap)) {
    if (typeof ingredientId !== 'string' || ingredientId.trim().length === 0) continue;
    const amount = toNonNegativeInt(rawAmount, 0);
    if (amount <= 0) continue;

    const current = toNonNegativeInt(state.pantry[ingredientId], 0);
    state.pantry[ingredientId] = current + amount;
  }

  return state.pantry;
}

/**
 * パントリーから指定食材を消費します（アトミック実行）。
 * 1つでも在庫が足りない場合は、パントリーを一切変更せず `false` を返します。
 *
 * 配列形式（例: `['strawberry', 'strawberry', 'milk']`）と
 * マップ形式（例: `{ strawberry: 2, milk: 1 }`）の両方を受け付けます。
 *
 * @param {object} state
 * @param {string[] | Record<string, number>} ingredientIds
 * @returns {boolean} すべての食材が揃っていて消費できた場合 true
 */
export function consumeFromPantry(state, ingredientIds) {
  if (!isPlainObject(state.pantry)) {
    state.pantry = {};
  }

  /** @type {Record<string, number>} */
  const required = {};

  if (Array.isArray(ingredientIds)) {
    for (const id of ingredientIds) {
      if (typeof id !== 'string' || id.trim().length === 0) return false;
      required[id] = (required[id] || 0) + 1;
    }
  } else if (isPlainObject(ingredientIds)) {
    for (const [id, rawCount] of Object.entries(ingredientIds)) {
      if (typeof id !== 'string' || id.trim().length === 0) return false;
      const count = Number(rawCount);
      if (!Number.isFinite(count) || count < 0 || !Number.isInteger(count)) return false;
      if (count > 0) {
        required[id] = (required[id] || 0) + count;
      }
    }
  } else {
    return false;
  }

  // 第1段階: すべての必要食材の在庫が足りているか事前検証
  for (const [id, needed] of Object.entries(required)) {
    const stock = toNonNegativeInt(state.pantry[id], 0);
    if (stock < needed) {
      return false;
    }
  }

  // 第2段階: 検証通過後にまとめて減算（負数にならないことを保証）
  for (const [id, needed] of Object.entries(required)) {
    const stock = toNonNegativeInt(state.pantry[id], 0);
    state.pantry[id] = Math.max(0, stock - needed);
  }

  return true;
}

/**
 * パントリーに入っている全食材の合計所持数を返します。
 *
 * @param {object} state
 * @returns {number}
 */
export function getTotalPantryCount(state) {
  if (!isPlainObject(state?.pantry)) return 0;
  let total = 0;
  for (const count of Object.values(state.pantry)) {
    total += toNonNegativeInt(count, 0);
  }
  return total;
}

// ============================================================================
// にっき（長期思い出ログ）ヘルパー
// ============================================================================

/**
 * 日時つきのにっきエントリを先頭に追加します（最大 400 件を保持）。
 * フォーマット: `YYYY/MM/DD HH:MM メッセージ`
 *
 * @param {object} state
 * @param {string} message 記録する出来事テキスト
 * @param {Date} [date=new Date()] 記録日時
 * @returns {string} 追加されたフォーマット済み文字列
 */
export function appendDiaryEntry(state, message, date = new Date()) {
  if (!Array.isArray(state.diary)) {
    state.diary = [];
  }
  const d = date instanceof Date && !Number.isNaN(date.getTime()) ? date : new Date();
  const yyyy = String(d.getFullYear());
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');

  const entry = `${yyyy}/${mm}/${dd} ${hh}:${mi} ${String(message)}`;
  state.diary.unshift(entry);

  if (state.diary.length > DIARY_MAX_ENTRIES) {
    state.diary.length = DIARY_MAX_ENTRIES;
  }

  return entry;
}

// ============================================================================
// セーブ・ロード・リセット・JSON バックアップ
// ============================================================================

/**
 * ストレージからセーブデータを読み込み、必要に応じて v1→v2 マイグレーションと
 * 前回保存からの経過時間反映を行って返します。
 *
 * @param {Record<string, number>} [starterPantry={}] 新規開始または v1 移行時の初期食材
 * @param {{ now?: number }} [options={}] テスト用に現在時刻（ms）を差し替えるオプション
 * @returns {{
 *   state: object,
 *   elapsedSummary: {
 *     hours: number,
 *     prevSulkLevel: number,
 *     nextSulkLevel: number,
 *     prevEmotion: string,
 *     nextEmotion: string,
 *     emotionChanged: boolean
 *   },
 *   isNewSave: boolean,
 *   migrated: boolean
 * }}
 */
export function loadGameState(starterPantry = {}, options = {}) {
  const now = Number.isFinite(options.now) ? options.now : Date.now();
  const raw = activeStorageAdapter.getItem(SAVE_KEY);

  if (!raw) {
    const fresh = createDefaultState(starterPantry);
    fresh.lastUpdated = now;
    fresh.lastSaved = now;
    return {
      state: fresh,
      elapsedSummary: {
        hours: 0,
        prevSulkLevel: 0,
        nextSulkLevel: 0,
        prevEmotion: 'happy',
        nextEmotion: 'happy',
        emotionChanged: false,
      },
      isNewSave: true,
      migrated: false,
    };
  }

  try {
    const parsed = JSON.parse(raw);
    if (!isPlainObject(parsed)) {
      throw new Error('セーブデータがオブジェクト形式ではありません。');
    }

    const prevVersion = Number.isFinite(Number(parsed.schemaVersion))
      ? Number(parsed.schemaVersion)
      : 1;
    const migrated = prevVersion < STORAGE_SCHEMA_VERSION;

    const state = normalizeGameState(parsed, starterPantry);
    const lastTimestamp = state.lastUpdated || state.lastSaved || now;
    const elapsedMs = Math.max(0, now - lastTimestamp);

    const elapsedSummary = applyElapsedTime(state, elapsedMs);
    state.lastUpdated = now;
    state.lastSaved = now;

    return {
      state,
      elapsedSummary,
      isNewSave: false,
      migrated,
    };
  } catch {
    // JSON 破損時でもクラッシュせず安全に初期状態へフォールバック
    const fallback = createDefaultState(starterPantry);
    fallback.lastUpdated = now;
    fallback.lastSaved = now;
    return {
      state: fallback,
      elapsedSummary: {
        hours: 0,
        prevSulkLevel: 0,
        nextSulkLevel: 0,
        prevEmotion: 'happy',
        nextEmotion: 'happy',
        emotionChanged: false,
      },
      isNewSave: true,
      migrated: false,
    };
  }
}

/**
 * 現在のゲーム状態をストレージへ永続保存します。
 * `lastUpdated` と既存互換用の `lastSaved` を現在時刻で同時更新します。
 *
 * @param {object} state
 * @returns {boolean} 保存成功時 true
 */
export function saveGameState(state) {
  if (!isPlainObject(state)) return false;
  const now = Date.now();
  state.schemaVersion = STORAGE_SCHEMA_VERSION;
  state.lastUpdated = now;
  state.lastSaved = now;

  try {
    return activeStorageAdapter.setItem(SAVE_KEY, JSON.stringify(state));
  } catch {
    return false;
  }
}

/**
 * セーブデータを削除し、新規の初期状態を返します。
 *
 * @param {Record<string, number>} [starterPantry={}]
 * @returns {object}
 */
export function resetGameState(starterPantry = {}) {
  activeStorageAdapter.removeItem(SAVE_KEY);
  return createDefaultState(starterPantry);
}

/**
 * 現在のセーブデータをバックアップ用の整形済み JSON 文字列へ書き出します。
 * 機種変更・キャッシュ削除前の退避・デバッグ共有に利用できます。
 *
 * @param {object} state
 * @returns {string}
 */
export function exportSaveJson(state) {
  const payload = {
    app: 'sheep-hamster-3d',
    schemaVersion: STORAGE_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    state,
  };
  return JSON.stringify(payload, null, 2);
}

/** セーブデータらしさを検証するための代表キー集合 */
const RECOGNIZED_STATE_KEYS = [
  'hunger',
  'mood',
  'energy',
  'cleanliness',
  'coins',
  'level',
  'exp',
  'pantry',
  'diary',
  'outfit',
  'characterId',
  'sulkLevel',
];

/**
 * バックアップ JSON 文字列を検証・復元し、デフォルト値と安全にマージして保存します。
 * 不正な JSON や別アプリのデータが渡された場合は既存セーブを上書きせずエラーを返します。
 *
 * @param {string} jsonText エクスポートされた JSON 文字列
 * @param {Record<string, number>} [starterPantry={}] 欠損項目を補完する初期食材
 * @returns {{ ok: true, state: object } | { ok: false, error: string }}
 */
export function importSaveJson(jsonText, starterPantry = {}) {
  if (typeof jsonText !== 'string' || jsonText.trim().length === 0) {
    return { ok: false, error: 'インポートするJSONテキストが空です。' };
  }

  let parsed;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return { ok: false, error: 'JSONの形式が正しくありません。ファイル内容を確認してください。' };
  }

  if (!isPlainObject(parsed)) {
    return { ok: false, error: 'セーブデータのルート構造がオブジェクトではありません。' };
  }

  // ラップ形式 ({ app, schemaVersion, exportedAt, state }) または生 state 形式の両方に対応
  let rawState = null;
  if ('state' in parsed) {
    if (parsed.app !== undefined && parsed.app !== 'sheep-hamster-3d') {
      return {
        ok: false,
        error: `別アプリのバックアップデータです (app: ${String(parsed.app)})。`,
      };
    }
    if (!isPlainObject(parsed.state)) {
      return { ok: false, error: 'バックアップ内の state フィールドが不正です。' };
    }
    rawState = parsed.state;
  } else {
    rawState = parsed;
  }

  // まったく無関係な JSON オブジェクト（例: {"hello":"world"}）を弾くための最低限のキー検証
  const hasKnownKey = RECOGNIZED_STATE_KEYS.some((key) => key in rawState);
  if (!hasKnownKey) {
    return {
      ok: false,
      error: 'ひつじハムスターのセーブデータ項目が見つかりませんでした。',
    };
  }

  // 欠損・部分的なデータでもクラッシュしないようデフォルト値とマージして正規化
  const restoredState = normalizeGameState(rawState, starterPantry);
  saveGameState(restoredState);

  return { ok: true, state: restoredState };
}
