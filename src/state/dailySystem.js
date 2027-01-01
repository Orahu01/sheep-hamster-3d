/**
 * ============================================================================
 * まいにちシステム＆プロフィール育成モジュール (src/state/dailySystem.js)
 * ============================================================================
 *
 * 【このモジュールの役割】
 * 3Dひつじハムスター育成ゲームの「毎日あそびたくなる仕掛け」と「愛着づくり」を
 * ひとまとめに提供する、依存ライブラリゼロの純粋ESモジュールです。
 *
 * 【主な実装機能】
 * 1. 毎日ログインスタンプ（7日間連続報酬カード）
 *    - 1日1回スタンプを押してコイン・人気食材を獲得。
 *    - 連続ログイン日数（streak）と通算ログイン日数（totalDays）を追跡し、
 *      7日目の豪華ボーナス達成後は8日目以降も新しいカードで周回継続します。
 * 2. 今日のおねがいミッション（毎日3つ自動生成）
 *    - ローカル日付（YYYY-MM-DD）をシードにした決定論的シャッフルにより、
 *      7種のミッションプールから毎日バランスよく3つを自動選出します。
 *    - ゲーム内アクションごとの進捗記録（recordMissionProgress）と
 *      達成後の報酬受取（claimMissionReward）を管理します。
 * 3. オリジナル名前つけ（カスタムネーム）＆育て方で変わる性格育成システム
 *    - 最大12文字までのオリジナル愛称を保存し、未設定時はキャラ既定名へ自動フォールバック。
 *    - 5つの性格軸（amabou / gourmet / active / chef / challenger）にポイントを加算し、
 *      いずれかの軸が3pt以上になると個性が開花します（未満時は「🌸 ほのぼのマイペース」）。
 * 4. モバイル向け3タブモーダルUI（createDailyModal）
 *    - 「📅 スタンプ」「🎯 おねがい」「🏷️ プロフィール」の3タブ構成。
 *    - ネイティブ `<dialog>`（z-index: 37 / `showModal()` / `closedby="any"`＋Safariフォールバック）と
 *      昼・夜（`body.night-ui`）対応グラスモーフィズムCSS（`<style id="daily-system-styles">`）を自己注入します。
 *
 * 【既存セーブデータとの互換性】
 * - `ensureDailyState(state)` が既存の v1 / v2 セーブへ安全に不足フィールド
 *   （`customName`, `personalityStats`, `daily`）を補完するため、既存データを壊しません。
 * - 外部モジュールとの競合（並列開発中のレースコンディション等）を避けるため、
 *   性格マスター定義や食材ラベル表も安全なフォールバックを自己完結で内蔵しています。
 */

// ============================================================================
// 定数定義：ログインスタンプ・ミッションプール・性格マスター・食材表示メタ
// ============================================================================

/** 自動注入する `<style>` タグのID（二重注入防止用） */
const STYLE_ELEMENT_ID = 'daily-system-styles';

/** カスタムネームの最大文字数（モバイルHUDの横幅に心地よく収まる長さ） */
const MAX_CUSTOM_NAME_LENGTH = 12;

/** 性格が「🌸 ほのぼのマイペース」から固有性格へ開花するための必要ポイント閾値 */
const PERSONALITY_UNLOCK_THRESHOLD = 3;

/** 1日あたりに自動生成する「今日のおねがい」ミッション数 */
const DAILY_MISSION_COUNT = 3;

/**
 * 毎日ログインスタンプ（7日間連続報酬テーブル）。
 * 7日目クリア後も8日目からは新しい7日カード（Day 1〜7）として気持ちよく周回できます。
 */
export const LOGIN_REWARDS = Object.freeze([
  Object.freeze({
    day: 1,
    emoji: '🪙',
    label: '20コイン',
    coins: 20,
    items: Object.freeze({}),
  }),
  Object.freeze({
    day: 2,
    emoji: '🍓',
    label: 'いちご&クリーム×3',
    coins: 10,
    items: Object.freeze({ strawberry: 3, cream: 3 }),
  }),
  Object.freeze({
    day: 3,
    emoji: '🪙',
    label: '35コイン',
    coins: 35,
    items: Object.freeze({}),
  }),
  Object.freeze({
    day: 4,
    emoji: '🍯',
    label: '黄金はちみつ×3',
    coins: 15,
    items: Object.freeze({ honey: 3, cheese: 2 }),
  }),
  Object.freeze({
    day: 5,
    emoji: '🪙',
    label: '50コイン',
    coins: 50,
    items: Object.freeze({}),
  }),
  Object.freeze({
    day: 6,
    emoji: '🧺',
    label: '人気食材セット',
    coins: 20,
    items: Object.freeze({ flour: 3, milk: 3, egg: 3, strawberry: 3, cocoa: 3 }),
  }),
  Object.freeze({
    day: 7,
    emoji: '👑',
    label: '豪華100コイン＆はちみつ×5!',
    coins: 100,
    items: Object.freeze({ honey: 5, strawberry: 5, cream: 5 }),
  }),
]);

/**
 * 今日のおねがいミッションのマスタープール（全7種）。
 * 毎日このプールから決定論的に3種が選ばれます。
 */
export const DAILY_MISSION_POOL = Object.freeze([
  Object.freeze({
    id: 'pet',
    type: 'pet',
    emoji: '🖐️',
    title: 'なでなで3回',
    desc: 'ほっぺやあたまを3回やさしくなでてあげよう！',
    target: 3,
    coins: 15,
    items: Object.freeze({ sugar: 1 }),
    trait: 'amabou',
  }),
  Object.freeze({
    id: 'cook',
    type: 'cook',
    emoji: '🍳',
    title: 'いっしょに料理1回',
    desc: 'キッチンで1品いっしょに作ってあげよう！',
    target: 1,
    coins: 25,
    items: Object.freeze({ cream: 2 }),
    trait: 'chef',
  }),
  Object.freeze({
    id: 'forage',
    type: 'forage',
    emoji: '🧺',
    title: '食材さがし1回',
    desc: 'おさんぽに出かけておいしい食材をあつめよう！',
    target: 1,
    coins: 20,
    items: Object.freeze({ strawberry: 2 }),
    trait: 'challenger',
  }),
  Object.freeze({
    id: 'wheel',
    type: 'wheel',
    emoji: '🎡',
    title: 'まわし車ラン1回',
    desc: 'まわし車で元気いっぱい走ってあそぼう！',
    target: 1,
    coins: 20,
    items: Object.freeze({ sunflower_seed: 2 }),
    trait: 'active',
  }),
  Object.freeze({
    id: 'care',
    type: 'care',
    emoji: '🛁',
    title: 'おふろorブラッシング1回',
    desc: 'おふろかブラシでもこもこ毛並みをピカピカにしよう！',
    target: 1,
    coins: 18,
    items: Object.freeze({ milk: 2 }),
    trait: 'amabou',
  }),
  Object.freeze({
    id: 'chat',
    type: 'chat',
    emoji: '💬',
    title: 'ひとこと話しかける1回',
    desc: 'ひとこと話しかけて仲よしおしゃべりタイム！',
    target: 1,
    coins: 15,
    items: Object.freeze({ honey: 1 }),
    trait: 'amabou',
  }),
  Object.freeze({
    id: 'dance_or_toy',
    type: 'dance_or_toy',
    emoji: '🎵',
    title: 'ダンスorおもちゃで遊ぶ1回',
    desc: 'ダンスかおもちゃで楽しくいっしょに遊ぼう！',
    target: 1,
    coins: 20,
    items: Object.freeze({ cocoa: 2 }),
    trait: 'active',
  }),
]);

/** ミッションID -> マスター定義の高速参照マップ */
const MISSION_TEMPLATE_BY_ID = Object.freeze(
  Object.fromEntries(DAILY_MISSION_POOL.map((m) => [m.id, m]))
);

/**
 * イベント種別のエイリアス正規化テーブル。
 * 呼び出し元が `'bath'` や `'dance'` 等の細分化イベントを渡しても
 * 対応するミッション種別へ自然にマッチさせます。
 */
const MISSION_EVENT_ALIASES = Object.freeze({
  pet: 'pet',
  cook: 'cook',
  forage: 'forage',
  wheel: 'wheel',
  care: 'care',
  bath: 'care',
  brush: 'care',
  chat: 'chat',
  dance_or_toy: 'dance_or_toy',
  dance: 'dance_or_toy',
  toy: 'dance_or_toy',
});

/** 性格パラメーターの5軸キー一覧（同点時の決定論的な優先順にも使用） */
export const PERSONALITY_KEYS = Object.freeze([
  'amabou',
  'gourmet',
  'active',
  'chef',
  'challenger',
]);

/**
 * 育て方で変化する性格マスター定義（自己完結フォールバック内蔵）。
 * 外部から性格辞書が渡された場合も、不足項目をこのテーブルで安全に補完します。
 */
export const DEFAULT_PERSONALITIES = Object.freeze({
  balanced: Object.freeze({
    id: 'balanced',
    name: 'ほのぼのマイペース',
    emoji: '🌸',
    desc: 'どんな性格に育つかワクワクの時期！なでなで・料理・運動・珍味チャレンジを重ねると、その子らしい個性が花ひらくよ。',
    bonusDesc: 'いろんな遊び方で5つの性格気質へ自由に成長！',
    statLabel: 'バランス',
    hint: 'どれかの個性が3pt以上になると性格が開花するよ！',
    color: '#d97b9b',
  }),
  amabou: Object.freeze({
    id: 'amabou',
    name: 'あまえんぼ気質',
    emoji: '💖',
    desc: 'なでなでや声かけが大好きな甘えん坊タイプ！いつもきみのそばにぴったりくっついていたいよ。',
    bonusDesc: 'なでなで時のごきげん回復＋仲直りしやすさUP',
    statLabel: 'あまえんぼ',
    hint: 'なでなで・おしゃべり・お世話でアップ',
    color: '#e25d76',
  }),
  gourmet: Object.freeze({
    id: 'gourmet',
    name: 'くいしんぼ気質',
    emoji: '🍰',
    desc: 'おいしいおやつに目がないグルメタイプ！甘い香りをかぎわける鼻のよさはハムスター界トップクラス。',
    bonusDesc: 'おいしい料理・大好物を食べたときの幸せ＆EXPボーナスUP',
    statLabel: 'くいしんぼ',
    hint: 'おやつ・大好物・もぐもぐでアップ',
    color: '#e29b24',
  }),
  active: Object.freeze({
    id: 'active',
    name: 'やんちゃスポーツ気質',
    emoji: '🎡',
    desc: '回し車やジャンプ、おさんぽ探検が大好きな元気いっぱいタイプ！じっとしてられないムードメーカー。',
    bonusDesc: 'おあそび・おさんぽ時の元気消費ダウン＆ごほうびコインUP',
    statLabel: 'スポーツ',
    hint: 'まわし車・ダンス・おもちゃ・おさんぽでアップ',
    color: '#3b82c4',
  }),
  chef: Object.freeze({
    id: 'chef',
    name: 'パティシエ気質',
    emoji: '👨‍🍳',
    desc: 'きみとのお料理タイムに目覚めた小さな名シェフタイプ！レシピ図鑑のコンプリートに燃えているよ。',
    bonusDesc: '料理完成時のEXP＆コインボーナスUP・新レシピ発見を応援！',
    statLabel: 'パティシエ',
    hint: 'いっしょに料理・レシピ発見でアップ',
    color: '#2f7048',
  }),
  challenger: Object.freeze({
    id: 'challenger',
    name: '珍味チャレンジャー気質',
    emoji: '🎲',
    desc: '激辛もすっぱもなぞ料理もどんとこい！どんな衝撃の味でも笑い飛ばせるたくましい冒険家タイプ。',
    bonusDesc: 'なぞ料理・びっくり味を食べたときの経験値＆メンタル耐性UP',
    statLabel: 'チャレンジャー',
    hint: 'なぞ料理・びっくり味・食材さがしでアップ',
    color: '#8a5fd1',
  }),
});

/**
 * 報酬アイテム表示用の食材メタ情報（`src/data/recipes.js` のIDと一致）。
 * レシピモジュールへ直接依存せず、安全に可愛い絵文字＆日本語名を表示できます。
 */
const ITEM_DISPLAY_META = Object.freeze({
  flour: { emoji: '🌾', name: 'こむぎこ' },
  milk: { emoji: '🥛', name: 'みるく' },
  egg: { emoji: '🥚', name: 'たまご' },
  sugar: { emoji: '🍬', name: 'おさとう' },
  rice: { emoji: '🍚', name: 'ごはん' },
  sunflower_seed: { emoji: '🌻', name: 'ひまわりのタネ' },
  strawberry: { emoji: '🍓', name: '完熟いちご' },
  cream: { emoji: '🍦', name: '生クリーム' },
  honey: { emoji: '🍯', name: '黄金はちみつ' },
  cheese: { emoji: '🧀', name: 'チーズ' },
  cocoa: { emoji: '🍫', name: 'ココア' },
  chili: { emoji: '🌶️', name: 'とうがらし' },
});

/** `YYYY-MM-DD` 形式の日付キー検証用正規表現 */
const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

// ============================================================================
// 内部ユーティリティ関数（日付・決定論的乱数・数値正規化・XSSエスケープ）
// ============================================================================

/**
 * Date / タイムスタンプ / 日付文字列から有効な Date インスタンスを返します。
 * 不正値が渡された場合は現在時刻へフォールバックします。
 *
 * @param {Date | number | string} [input]
 * @returns {Date}
 */
function toSafeDate(input) {
  if (input instanceof Date) {
    return Number.isNaN(input.getTime()) ? new Date() : input;
  }
  if (input === undefined || input === null) {
    return new Date();
  }
  const parsed = new Date(input);
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
}

/**
 * 指定日の「ローカルタイムゾーンにおける前日」の `YYYY-MM-DD` キーを返します。
 * 24時間減算ではなくカレンダー日付から1日引くため、夏時間（DST）やうるう年・月またぎでも正確です。
 *
 * @param {Date | number | string} [date=new Date()]
 * @returns {string}
 */
function getYesterdayDateKey(date = new Date()) {
  const safe = toSafeDate(date);
  const prev = new Date(safe.getFullYear(), safe.getMonth(), safe.getDate() - 1);
  return getLocalDateKey(prev);
}

/**
 * 値を0以上の整数に安全に正規化します。
 *
 * @param {unknown} value
 * @param {number} [fallback=0]
 * @returns {number}
 */
function toNonNegativeInt(value, fallback = 0) {
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) return fallback;
  return Math.floor(num);
}

/**
 * プレーンオブジェクトかどうかを判定します。
 *
 * @param {unknown} value
 * @returns {boolean}
 */
function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/**
 * 食材報酬マップ `{ [itemId]: count }` を安全にディープコピーします。
 *
 * @param {unknown} rawItems
 * @returns {Record<string, number>}
 */
function cloneItemMap(rawItems) {
  /** @type {Record<string, number>} */
  const out = {};
  if (!isPlainObject(rawItems)) return out;
  for (const [key, val] of Object.entries(rawItems)) {
    const count = toNonNegativeInt(val, 0);
    if (typeof key === 'string' && key.trim().length > 0 && count > 0) {
      out[key] = count;
    }
  }
  return out;
}

/**
 * 文字列から32ビットの決定論的シード値を生成します（FNV-1a + アバランチ混合）。
 * 日付文字列（例: '2027-01-01' と '2027-01-02'）の1文字違いでも十分にハッシュが散らばる設計です。
 *
 * @param {string} str
 * @returns {number}
 */
function hashStringToUint32(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  // Murmur3 系の最終ミキシングで連続日付間の相関を完全に解消
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

/**
 * Mulberry32 擬似乱数生成器（シード固定で常に同じ乱数列を返します）。
 *
 * @param {number} seed
 * @returns {() => number} 0以上1未満の乱数を返す関数
 */
function createSeededRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * 指定日付キー（`YYYY-MM-DD`）に対して決定論的に3つの日替わりミッションを生成します。
 * 同じ日付なら何度呼んでも同じ3つになり、日付が変わると新しい組み合わせに切り替わります。
 *
 * @param {string} dateKey
 * @returns {Array<object>}
 */
function generateDailyMissionsForDate(dateKey) {
  const poolCopy = DAILY_MISSION_POOL.slice();
  const rand = createSeededRandom(hashStringToUint32(`sheep-hamster-daily:${dateKey}`));

  // Fisher-Yates シャッフル（決定論的）
  for (let i = poolCopy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = poolCopy[i];
    poolCopy[i] = poolCopy[j];
    poolCopy[j] = tmp;
  }

  return poolCopy.slice(0, DAILY_MISSION_COUNT).map((tpl) => ({
    id: tpl.id,
    type: tpl.type,
    emoji: tpl.emoji,
    title: tpl.title,
    desc: tpl.desc,
    target: tpl.target,
    progress: 0,
    completed: false,
    claimed: false,
    coins: tpl.coins,
    items: cloneItemMap(tpl.items),
    trait: tpl.trait,
  }));
}

/**
 * 既存セーブ内のミッションエントリを安全な構造へ正規化します。
 *
 * @param {unknown} rawMission
 * @returns {object | null}
 */
function sanitizeMissionEntry(rawMission) {
  if (!isPlainObject(rawMission)) return null;
  const id = typeof rawMission.id === 'string' && rawMission.id.trim().length > 0
    ? rawMission.id.trim()
    : null;
  if (!id) return null;

  const tpl = MISSION_TEMPLATE_BY_ID[id] || null;
  const target = Math.max(1, toNonNegativeInt(rawMission.target, tpl ? tpl.target : 1));
  const rawProgress = toNonNegativeInt(rawMission.progress, 0);
  const progress = Math.min(target, rawProgress);
  const completed = Boolean(rawMission.completed) || progress >= target;
  const claimed = completed && Boolean(rawMission.claimed);

  return {
    id,
    type: typeof rawMission.type === 'string' && rawMission.type.trim().length > 0
      ? rawMission.type.trim()
      : (tpl ? tpl.type : id),
    emoji: typeof rawMission.emoji === 'string' && rawMission.emoji.length > 0
      ? rawMission.emoji
      : (tpl ? tpl.emoji : '🎯'),
    title: typeof rawMission.title === 'string' && rawMission.title.length > 0
      ? rawMission.title
      : (tpl ? tpl.title : '今日のおねがい'),
    desc: typeof rawMission.desc === 'string' && rawMission.desc.length > 0
      ? rawMission.desc
      : (tpl ? tpl.desc : 'チャレンジしてみよう！'),
    target,
    progress: completed ? target : progress,
    completed,
    claimed,
    coins: toNonNegativeInt(rawMission.coins, tpl ? tpl.coins : 15),
    items: isPlainObject(rawMission.items) ? cloneItemMap(rawMission.items) : (tpl ? cloneItemMap(tpl.items) : {}),
    trait: typeof rawMission.trait === 'string' ? rawMission.trait : (tpl ? tpl.trait : 'amabou'),
  };
}

/**
 * `state.personalityStats` のみ安全に初期化・正規化します。
 * 日付判定を伴わないため、`addPersonalityPoints` から呼んでも
 * テスト等で指定した日付のミッションを意図せず再生成しません。
 *
 * @param {Record<string, any>} state
 * @returns {Record<string, number>}
 */
function ensurePersonalityStats(state) {
  const raw = isPlainObject(state.personalityStats) ? state.personalityStats : {};
  const normalized = {
    amabou: toNonNegativeInt(raw.amabou, 0),
    gourmet: toNonNegativeInt(raw.gourmet, 0),
    active: toNonNegativeInt(raw.active, 0),
    chef: toNonNegativeInt(raw.chef, 0),
    challenger: toNonNegativeInt(raw.challenger, 0),
  };
  state.personalityStats = normalized;
  return normalized;
}

/**
 * カスタムネーム入力文字列を安全に整形します（制御文字除去・前後空白除去・最大文字数制限）。
 *
 * @param {unknown} rawName
 * @returns {string}
 */
function sanitizeCustomName(rawName) {
  if (typeof rawName !== 'string') return '';
  // 改行・タブ・制御文字をスペースへ正規化してから前後トリム
  const cleaned = rawName.replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim();
  // サロゲートペア（絵文字等）を途中で壊さないよう Array.from でコードポイント単位切り詰め
  return Array.from(cleaned).slice(0, MAX_CUSTOM_NAME_LENGTH).join('');
}

/**
 * HTML文字列へ埋め込むテキストをXSS安全にエスケープします。
 *
 * @param {unknown} value
 * @returns {string}
 */
function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * 報酬アイテムマップを日本語の短いラベル配列（例: `['🍓 完熟いちご×3']`）へ変換します。
 *
 * @param {Record<string, number> | null | undefined} items
 * @returns {string[]}
 */
function formatItemChips(items) {
  if (!isPlainObject(items)) return [];
  const chips = [];
  for (const [id, rawCount] of Object.entries(items)) {
    const count = toNonNegativeInt(rawCount, 0);
    if (count <= 0) continue;
    const meta = ITEM_DISPLAY_META[id];
    if (meta) {
      chips.push(`${meta.emoji} ${meta.name}×${count}`);
    } else {
      chips.push(`🎁 ${id}×${count}`);
    }
  }
  return chips;
}

/**
 * 報酬内容（コイン＋食材）を1行のわかりやすい日本語テキストにまとめます。
 *
 * @param {number} coins
 * @param {Record<string, number>} items
 * @returns {string}
 */
function formatRewardSummary(coins, items) {
  const parts = [];
  if (coins > 0) parts.push(`🪙${coins}コイン`);
  for (const chip of formatItemChips(items)) {
    parts.push(chip);
  }
  return parts.length > 0 ? parts.join('・') : 'ごほうび';
}

/**
 * スタンプカードの現在表示状態（押印済み数・今日対象スロット・連続中か）を計算します。
 *
 * @param {Record<string, any>} state
 * @param {Date} [date=new Date()]
 * @returns {{
 *   todayKey: string,
 *   claimedToday: boolean,
 *   streakActive: boolean,
 *   currentStreak: number,
 *   nextStreak: number,
 *   totalDays: number,
 *   filledCount: number,
 *   todaySlotIndex: number,
 *   todayReward: object,
 * }}
 */
function computeStampCardView(state, date = new Date()) {
  const todayKey = getLocalDateKey(date);
  const yesterdayKey = getYesterdayDateKey(date);
  const daily = isPlainObject(state?.daily) ? state.daily : {};
  const lastClaimDate = typeof daily.lastClaimDate === 'string' ? daily.lastClaimDate : null;
  const currentStreak = toNonNegativeInt(daily.streak, 0);
  const totalDays = toNonNegativeInt(daily.totalDays, 0);

  const claimedToday = lastClaimDate === todayKey;
  const streakContinues = lastClaimDate === yesterdayKey && currentStreak > 0;
  const streakActive = claimedToday || streakContinues;

  if (claimedToday) {
    // 今日すでに押印済み：現在の連続日数に応じたスロット（1〜7）まで押印表示
    const effectiveStreak = Math.max(1, currentStreak);
    const filledCount = ((effectiveStreak - 1) % LOGIN_REWARDS.length) + 1;
    const todaySlotIndex = filledCount - 1;
    return {
      todayKey,
      claimedToday: true,
      streakActive: true,
      currentStreak: effectiveStreak,
      nextStreak: effectiveStreak,
      totalDays,
      filledCount,
      todaySlotIndex,
      todayReward: LOGIN_REWARDS[todaySlotIndex],
    };
  }

  // 今日まだ未押印：昨日から継続中なら streak+1、途切れていれば 1日目から再開
  const nextStreak = streakContinues ? currentStreak + 1 : 1;
  const todaySlotIndex = (nextStreak - 1) % LOGIN_REWARDS.length;
  // 新しい7日サイクルの1日目（Day 1 / Day 8 / ...）はまっさらなカード（0個押印）で表示
  const filledCount = todaySlotIndex;

  return {
    todayKey,
    claimedToday: false,
    streakActive,
    currentStreak: streakContinues ? currentStreak : 0,
    nextStreak,
    totalDays,
    filledCount,
    todaySlotIndex,
    todayReward: LOGIN_REWARDS[todaySlotIndex],
  };
}

// ============================================================================
// コア公開API：日付・初期化・ログインスタンプ・日替わりミッション・性格・名前
// ============================================================================

/**
 * 指定日時（既定は現在時刻）をローカルタイムゾーン基準の `YYYY-MM-DD` 文字列に変換します。
 * UTC ではなくプレイヤーの端末ローカル日付を使うため、日本時間の午前0時に自然に日付が切り替わります。
 *
 * @param {Date | number | string} [date=new Date()] 変換対象の日時
 * @returns {string} `YYYY-MM-DD` 形式のローカル日付キー
 */
export function getLocalDateKey(date = new Date()) {
  const safe = toSafeDate(date);
  const year = String(safe.getFullYear()).padStart(4, '0');
  const month = String(safe.getMonth() + 1).padStart(2, '0');
  const day = String(safe.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * 既存のセーブ状態（v1 / v2 を含む）に対して、まいにちシステム用の永続フィールド
 * （`state.customName`, `state.personalityStats`, `state.daily`）を安全に初期化・補完します。
 *
 * また、`state.daily.missionDate` が今日の日付と一致しない場合は、
 * 7種のプールから今日用の新鮮なミッション3件を決定論的に自動生成します。
 *
 * @param {Record<string, any>} state ゲーム状態オブジェクト（インプレースで安全に補完）
 * @param {Date | number | string} [date=new Date()] 基準日時（テスト時注入可能）
 * @returns {Record<string, any>} 補完後のゲーム状態オブジェクト
 */
export function ensureDailyState(state, date = new Date()) {
  if (!state || typeof state !== 'object') {
    throw new TypeError('ensureDailyState(state) にはゲーム状態オブジェクトを渡してください。');
  }

  // 1. カスタムネーム（既存値が文字列でなければ空文字へ）
  if (typeof state.customName !== 'string') {
    state.customName = '';
  }

  // 2. 性格育成パラメーター（5軸すべて0以上の整数を保証）
  ensurePersonalityStats(state);

  // 3. 毎日ログインスタンプ＆日替わりミッション状態
  const todayKey = getLocalDateKey(date);
  const rawDaily = isPlainObject(state.daily) ? state.daily : {};

  const lastClaimDate =
    typeof rawDaily.lastClaimDate === 'string' && DATE_KEY_PATTERN.test(rawDaily.lastClaimDate)
      ? rawDaily.lastClaimDate
      : null;
  const streak = toNonNegativeInt(rawDaily.streak, 0);
  const totalDays = toNonNegativeInt(rawDaily.totalDays, 0);
  const prevMissionDate =
    typeof rawDaily.missionDate === 'string' && DATE_KEY_PATTERN.test(rawDaily.missionDate)
      ? rawDaily.missionDate
      : null;

  let missions = [];
  let missionDate = prevMissionDate;

  if (prevMissionDate === todayKey && Array.isArray(rawDaily.missions)) {
    // すでに今日分のミッションが存在する場合は進捗・受取状態を保持したまま正規化
    missions = rawDaily.missions
      .map((entry) => sanitizeMissionEntry(entry))
      .filter(Boolean);
  }

  // 日付が切り替わった、または未生成／空だった場合は今日用の3ミッションを新規生成
  if (missionDate !== todayKey || missions.length === 0) {
    missionDate = todayKey;
    missions = generateDailyMissionsForDate(todayKey);
  }

  state.daily = {
    lastClaimDate,
    streak,
    totalDays,
    missionDate,
    missions,
  };

  return state;
}

/**
 * 本日のログインスタンプがまだ受け取れる状態かどうかを判定します（読み取り専用・副作用なし）。
 *
 * @param {Record<string, any> | null | undefined} state ゲーム状態
 * @param {Date | number | string} [date=new Date()] 基準日時
 * @returns {boolean} 今日まだスタンプを押していなければ `true`
 */
export function canClaimDailyStamp(state, date = new Date()) {
  if (!state || typeof state !== 'object') return false;
  const todayKey = getLocalDateKey(date);
  const lastClaimDate =
    isPlainObject(state.daily) && typeof state.daily.lastClaimDate === 'string'
      ? state.daily.lastClaimDate
      : null;
  return lastClaimDate !== todayKey;
}

/**
 * 本日のログインスタンプを押印し、連続日数・通算日数を更新して今日の報酬情報を返します。
 *
 * ※ コインや食材の実付与（`state.coins` / `state.pantry` / にっき追記 / HUD更新）は
 *    呼び出し元の `onGrantReward` 側で行う設計のため、二重付与は発生しません。
 *
 * @param {Record<string, any>} state ゲーム状態
 * @param {Date | number | string} [date=new Date()] 基準日時
 * @returns {{
 *   ok: boolean,
 *   reward: { day: number, emoji: string, label: string, coins: number, items: Record<string, number> } | null,
 *   streak: number,
 *   totalDays: number,
 * }}
 */
export function claimDailyStamp(state, date = new Date()) {
  if (!state || typeof state !== 'object') {
    return { ok: false, reward: null, streak: 0, totalDays: 0 };
  }

  ensureDailyState(state, date);
  const todayKey = getLocalDateKey(date);
  const yesterdayKey = getYesterdayDateKey(date);

  // 同日の二重受取を厳密にブロック
  if (state.daily.lastClaimDate === todayKey) {
    return {
      ok: false,
      reward: null,
      streak: state.daily.streak,
      totalDays: state.daily.totalDays,
    };
  }

  // 昨日押印していれば連続日数 +1、それ以外（初回または1日以上空いた）は 1日目からリスタート
  const nextStreak =
    state.daily.lastClaimDate === yesterdayKey ? state.daily.streak + 1 : 1;
  const nextTotalDays = state.daily.totalDays + 1;

  // 7日周期で報酬テーブルを参照（8日目はDay 1へ循環しつつ、streak自体は 8 として継続）
  const rewardIndex = (nextStreak - 1) % LOGIN_REWARDS.length;
  const baseReward = LOGIN_REWARDS[rewardIndex];
  const reward = {
    day: baseReward.day,
    emoji: baseReward.emoji,
    label: baseReward.label,
    coins: baseReward.coins,
    items: cloneItemMap(baseReward.items),
  };

  state.daily.lastClaimDate = todayKey;
  state.daily.streak = nextStreak;
  state.daily.totalDays = nextTotalDays;

  return {
    ok: true,
    reward,
    streak: nextStreak,
    totalDays: nextTotalDays,
  };
}

/**
 * ゲーム内アクションに応じて、今日の該当ミッション進捗を加算します。
 * 今回の加算で新しく達成条件を満たしたミッションの配列（`completedNow`）を返します。
 *
 * @param {Record<string, any>} state ゲーム状態
 * @param {string} eventType アクション種別（`'pet' | 'cook' | 'forage' | 'wheel' | 'care' | 'chat' | 'dance_or_toy'` 等）
 * @param {number} [amount=1] 進捗加算量（正の整数）
 * @param {Date | number | string} [date=new Date()] 基準日時
 * @returns {Array<object>} 今回新たに達成したミッションの配列
 */
export function recordMissionProgress(state, eventType, amount = 1, date = new Date()) {
  if (!state || typeof state !== 'object') return [];

  ensureDailyState(state, date);

  const rawKey = typeof eventType === 'string' ? eventType.trim() : '';
  const normalizedType = MISSION_EVENT_ALIASES[rawKey] || rawKey;
  const step = toNonNegativeInt(amount, 0);
  if (!normalizedType || step <= 0) return [];

  /** @type {Array<object>} */
  const completedNow = [];

  for (const mission of state.daily.missions) {
    if (!mission || mission.type !== normalizedType) continue;
    if (mission.completed) continue;

    const nextProgress = Math.min(mission.target, toNonNegativeInt(mission.progress, 0) + step);
    mission.progress = nextProgress;

    if (nextProgress >= mission.target) {
      mission.completed = true;
      completedNow.push(mission);
    }
  }

  return completedNow;
}

/**
 * 達成済みの日替わりミッション報酬を受取済みにマークし、獲得コイン・食材を返します。
 * 未達成・存在しないID・すでに受取済みの場合は `{ ok: false, ... }` を返します。
 *
 * ※ テスト等で過去／未来日付で生成したミッションをそのまま受け取れるよう、
 *    この関数内では現在日時によるミッション再生成を行いません。
 *
 * @param {Record<string, any>} state ゲーム状態
 * @param {string} missionId 受け取るミッションID
 * @returns {{
 *   ok: boolean,
 *   mission: object | null,
 *   coins: number,
 *   items: Record<string, number>,
 * }}
 */
export function claimMissionReward(state, missionId) {
  if (!state || typeof state !== 'object' || typeof missionId !== 'string' || !missionId.trim()) {
    return { ok: false, mission: null, coins: 0, items: {} };
  }

  const missions = isPlainObject(state.daily) && Array.isArray(state.daily.missions)
    ? state.daily.missions
    : [];
  const mission = missions.find((m) => m && m.id === missionId) || null;

  if (!mission) {
    return { ok: false, mission: null, coins: 0, items: {} };
  }

  const isDone = Boolean(mission.completed) || toNonNegativeInt(mission.progress, 0) >= Math.max(1, toNonNegativeInt(mission.target, 1));
  if (!isDone || mission.claimed) {
    return { ok: false, mission, coins: 0, items: {} };
  }

  mission.completed = true;
  mission.claimed = true;

  return {
    ok: true,
    mission,
    coins: toNonNegativeInt(mission.coins, 0),
    items: cloneItemMap(mission.items),
  };
}

/**
 * 育て方に応じた性格ポイントを指定軸へ加算します。
 *
 * @param {Record<string, any>} state ゲーム状態
 * @param {'amabou' | 'gourmet' | 'active' | 'chef' | 'challenger'} trait 性格パラメーター軸
 * @param {number} [amount=1] 加算ポイント（既定 1）
 * @returns {{ id: string, name: string, emoji: string, desc: string, stats: Record<string, number> } | null} 更新後の解決済み性格
 */
export function addPersonalityPoints(state, trait, amount = 1) {
  if (!state || typeof state !== 'object') return null;

  const stats = ensurePersonalityStats(state);
  const delta = toNonNegativeInt(amount, 0);

  if (typeof trait === 'string' && PERSONALITY_KEYS.includes(trait) && delta > 0) {
    stats[trait] += delta;
  }

  const resolved = resolvePersonality(state);
  // characters.js の会話返答等が参照する state.personality も同期しておく
  state.personality = resolved.id;
  return resolved;
}

/**
 * 現在の `state.personalityStats` からパートナーの性格を判定して返します。
 *
 * 【判定ルール】
 * - すべての性格軸が 3ポイント未満（`maxScore < 3`）の間は
 *   初期性格 `'balanced'`（「🌸 ほのぼのマイペース」）を返します。
 * - いずれかの性格軸が 3ポイント以上に達したら、最もスコアの高い性格軸が開花します。
 *
 * @param {Record<string, any> | null | undefined} state ゲーム状態
 * @param {Record<string, any> | null} [customPersonalities=null] 任意の性格定義上書きマップ
 * @returns {{
 *   id: string,
 *   name: string,
 *   emoji: string,
 *   desc: string,
 *   stats: { amabou: number, gourmet: number, active: number, chef: number, challenger: number },
 * }}
 */
export function resolvePersonality(state, customPersonalities = null) {
  const raw = isPlainObject(state?.personalityStats) ? state.personalityStats : {};
  const stats = {
    amabou: toNonNegativeInt(raw.amabou, 0),
    gourmet: toNonNegativeInt(raw.gourmet, 0),
    active: toNonNegativeInt(raw.active, 0),
    chef: toNonNegativeInt(raw.chef, 0),
    challenger: toNonNegativeInt(raw.challenger, 0),
  };

  let bestId = null;
  let bestScore = 0;

  for (const key of PERSONALITY_KEYS) {
    const score = stats[key];
    if (score > bestScore) {
      bestScore = score;
      bestId = key;
    }
  }

  const resolvedId =
    bestId && bestScore >= PERSONALITY_UNLOCK_THRESHOLD ? bestId : 'balanced';

  const fallbackMeta = DEFAULT_PERSONALITIES[resolvedId] || DEFAULT_PERSONALITIES.balanced;
  const overrideMeta =
    isPlainObject(customPersonalities) && isPlainObject(customPersonalities[resolvedId])
      ? customPersonalities[resolvedId]
      : null;

  return {
    id: resolvedId,
    name: typeof overrideMeta?.name === 'string' && overrideMeta.name.trim()
      ? overrideMeta.name.trim()
      : fallbackMeta.name,
    emoji: typeof overrideMeta?.emoji === 'string' && overrideMeta.emoji.trim()
      ? overrideMeta.emoji.trim()
      : fallbackMeta.emoji,
    desc: typeof overrideMeta?.desc === 'string' && overrideMeta.desc.trim()
      ? overrideMeta.desc.trim()
      : fallbackMeta.desc,
    stats,
  };
}

/**
 * パートナーの表示名を返します。
 * プレイヤーが付けたオリジナル名前（`state.customName`）が空白以外で設定されていればそれを優先し、
 * 未設定の場合は `character?.name`、さらに未指定なら `'ひつじハムスター'` を返します。
 *
 * @param {Record<string, any> | null | undefined} state ゲーム状態
 * @param {Record<string, any> | null | undefined} [character] キャラクター定義オブジェクト
 * @returns {string}
 */
export function getDisplayName(state, character) {
  const custom = typeof state?.customName === 'string' ? state.customName.trim() : '';
  if (custom.length > 0) return custom;

  const charName = typeof character?.name === 'string' ? character.name.trim() : '';
  if (charName.length > 0) return charName;

  return 'ひつじハムスター';
}

/**
 * 「まいにち」ボタン等に赤い通知バッジを表示すべきかどうかを返します。
 * 以下のいずれかを満たす場合に `true` を返します：
 * 1. 本日のログインスタンプが未受取
 * 2. 本日のミッションのうち、達成済みかつ報酬未受取のものが1件以上ある
 *
 * @param {Record<string, any> | null | undefined} state ゲーム状態
 * @param {Date | number | string} [date=new Date()] 基準日時
 * @returns {boolean}
 */
export function hasUnclaimedDailyBadge(state, date = new Date()) {
  if (!state || typeof state !== 'object') return false;
  if (canClaimDailyStamp(state, date)) return true;

  const todayKey = getLocalDateKey(date);
  const daily = isPlainObject(state.daily) ? state.daily : null;
  if (!daily || daily.missionDate !== todayKey || !Array.isArray(daily.missions)) {
    return false;
  }

  return daily.missions.some((m) => {
    if (!m || m.claimed) return false;
    return Boolean(m.completed) || toNonNegativeInt(m.progress, 0) >= Math.max(1, toNonNegativeInt(m.target, 1));
  });
}

// ============================================================================
// モバイルファースト・スコープ付きCSS定義（昼・夜グラスモーフィズム対応）
// ============================================================================

const DAILY_SYSTEM_CSS = `
/* --------------------------------------------------------------------------
 * まいにち＆プロフィール ネイティブ <dialog>（z-index: 37）
 * ※ display は [open] 時のみ指定し、閉状態のネイティブ非表示を保つ
 * -------------------------------------------------------------------------- */
dialog.ds-dialog {
  margin: auto;
  padding: 0;
  border: none;
  background: transparent;
  color: var(--fg, #2c241d);
  width: min(452px, calc(100vw - 20px));
  max-width: min(452px, calc(100vw - 20px));
  max-height: calc(100dvh - max(18px, env(safe-area-inset-top)) - max(18px, env(safe-area-inset-bottom)));
  overflow: visible;
  z-index: 37;
  font-family: -apple-system, BlinkMacSystemFont, "Hiragino Maru Gothic ProN", "Hiragino Sans", "Noto Sans JP", sans-serif;
}

/* モーダル表示中の背面スクロール防止（dialog:modal と ::backdrop 両方に必須） */
dialog.ds-dialog:modal {
  overscroll-behavior: contain;
}
dialog.ds-dialog::backdrop {
  background: rgba(24, 18, 14, 0.56);
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
  overflow: hidden;
  overscroll-behavior: contain;
}

dialog.ds-dialog[open] {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  justify-content: center;
  animation: dsDialogIn 220ms cubic-bezier(0.22, 1, 0.36, 1);
}

@keyframes dsDialogIn {
  from { opacity: 0; transform: translateY(16px) scale(0.96); }
  to   { opacity: 1; transform: translateY(0) scale(1); }
}

dialog.ds-dialog :where(button, input, [tabindex]):focus-visible {
  outline: 3px solid var(--accent, #2f7048);
  outline-offset: 2px;
}

/* --------------------------------------------------------------------------
 * 角丸グラスモーフィズム カード本体
 * -------------------------------------------------------------------------- */
.ds-card {
  position: relative;
  display: flex;
  flex-direction: column;
  width: 100%;
  max-height: calc(100dvh - max(20px, env(safe-area-inset-top)) - max(20px, env(safe-area-inset-bottom)));
  border-radius: 24px;
  background: var(--surface-solid, #fffdf9);
  border: 1px solid var(--border, rgba(74, 56, 40, 0.14));
  box-shadow: 0 22px 54px rgba(28, 20, 12, 0.28);
  overflow: hidden;
}
body.night-ui .ds-card {
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.62);
}

/* ヘッダー */
.ds-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 12px 14px 10px 16px;
  border-bottom: 1px solid var(--border, rgba(74, 56, 40, 0.12));
  background: var(--surface, rgba(255, 252, 246, 0.88));
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  flex-shrink: 0;
}
.ds-title-wrap {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  flex: 1 1 auto;
}
.ds-title {
  margin: 0;
  font-size: 16px;
  font-weight: 800;
  line-height: 1.25;
  color: var(--fg, #2c241d);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.ds-coin-pill {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 4px 9px;
  border-radius: 999px;
  background: var(--accent-soft, #e3f2e8);
  color: var(--accent, #2f7048);
  font-size: 11.5px;
  font-weight: 800;
  white-space: nowrap;
  flex-shrink: 0;
}
.ds-close-btn {
  min-width: 44px;
  min-height: 44px;
  padding: 0 12px;
  border: 1px solid var(--border, rgba(74, 56, 40, 0.14));
  border-radius: 999px;
  background: rgba(128, 110, 92, 0.08);
  color: var(--fg, #2c241d);
  font: inherit;
  font-size: 14px;
  font-weight: 800;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  touch-action: manipulation;
  transition: transform 100ms ease, background-color 140ms ease;
}
body.night-ui .ds-close-btn {
  background: rgba(255, 255, 255, 0.09);
}
.ds-close-btn:active {
  transform: scale(0.93);
}

/* --------------------------------------------------------------------------
 * 3タブ切替ナビゲーション（1行固定・44px以上・色以外の選択インジケーター付き）
 * -------------------------------------------------------------------------- */
.ds-tabs {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px;
  padding: 10px 12px 8px;
  background: var(--surface-solid, #fffdf9);
  border-bottom: 1px solid var(--border, rgba(74, 56, 40, 0.10));
  flex-shrink: 0;
}
.ds-tab-btn {
  position: relative;
  min-height: 44px;
  padding: 6px 6px 8px;
  border-radius: 14px;
  border: 1px solid var(--border, rgba(74, 56, 40, 0.14));
  background: rgba(128, 110, 92, 0.06);
  color: var(--muted, #76685b);
  font: inherit;
  font-size: 12px;
  font-weight: 800;
  line-height: 1.2;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  white-space: nowrap;
  touch-action: manipulation;
  transition: background-color 140ms ease, color 140ms ease, transform 100ms ease, border-color 140ms ease;
}
body.night-ui .ds-tab-btn {
  background: rgba(255, 255, 255, 0.06);
}
.ds-tab-btn:active {
  transform: scale(0.96);
}
.ds-tab-btn[aria-selected="true"] {
  background: var(--accent, #2f7048);
  color: var(--accent-fg, #ffffff);
  border-color: transparent;
  box-shadow: 0 4px 12px rgba(47, 112, 72, 0.24);
}
/* WCAG 1.4.1 / Forced Colors 準拠：色だけでなく下線形状でも選択中タブを明示 */
.ds-tab-btn[aria-selected="true"]::after {
  content: "";
  position: absolute;
  inset-inline: 16%;
  inset-block-end: 3px;
  border-block-end: 3px solid currentColor;
  border-radius: 999px;
  opacity: 0.9;
}
.ds-tab-badge {
  position: absolute;
  top: 4px;
  right: 5px;
  min-width: 16px;
  height: 16px;
  padding: 0 4px;
  border-radius: 999px;
  background: var(--pink, #e25d76);
  color: #ffffff;
  font-size: 10px;
  font-weight: 900;
  line-height: 16px;
  text-align: center;
  box-shadow: 0 2px 6px rgba(226, 93, 118, 0.45);
  pointer-events: none;
}
.ds-tab-badge[hidden] {
  display: none;
}

/* モーダル内ステータス通知バー */
.ds-toast {
  margin: 8px 14px 0;
  padding: 9px 12px;
  border-radius: 13px;
  background: var(--accent-soft, #e3f2e8);
  border: 1px solid rgba(47, 112, 72, 0.28);
  color: var(--fg, #2c241d);
  font-size: 12.5px;
  font-weight: 800;
  line-height: 1.4;
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}
.ds-toast[hidden] {
  display: none;
}

/* 本文スクロールコンテナ（セーフエリア対応） */
.ds-body {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
  padding: 12px 14px calc(18px + env(safe-area-inset-bottom, 0px));
}
.ds-panel[hidden] {
  display: none;
}
.ds-panel-inner {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

/* --------------------------------------------------------------------------
 * タブ1：📅 毎日ログインスタンプ（7日間連続報酬カード）
 * -------------------------------------------------------------------------- */
.ds-hero-banner {
  padding: 12px 14px;
  border-radius: 18px;
  background: linear-gradient(135deg, rgba(226, 155, 36, 0.16), rgba(47, 112, 72, 0.12));
  border: 1px solid var(--border, rgba(74, 56, 40, 0.13));
  display: flex;
  flex-direction: column;
  gap: 6px;
}
body.night-ui .ds-hero-banner {
  background: linear-gradient(135deg, rgba(226, 155, 36, 0.18), rgba(91, 191, 131, 0.16));
}
.ds-hero-stats {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
.ds-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 10px;
  border-radius: 999px;
  background: var(--surface-solid, #fffdf9);
  border: 1px solid var(--border, rgba(74, 56, 40, 0.12));
  color: var(--fg, #2c241d);
  font-size: 11.5px;
  font-weight: 800;
}
.ds-hero-note {
  margin: 0;
  font-size: 12px;
  font-weight: 700;
  line-height: 1.45;
  color: var(--muted, #76685b);
}

.ds-stamp-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
}
.ds-stamp-slot {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  min-height: 98px;
  padding: 10px 6px 9px;
  border-radius: 16px;
  background: rgba(128, 110, 92, 0.06);
  border: 1.5px solid var(--border, rgba(74, 56, 40, 0.14));
  text-align: center;
  transition: transform 160ms ease, border-color 160ms ease, background-color 160ms ease;
}
body.night-ui .ds-stamp-slot {
  background: rgba(255, 255, 255, 0.05);
}
.ds-stamp-slot.is-day7 {
  grid-column: 1 / -1;
  min-height: 82px;
  flex-direction: row;
  justify-content: flex-start;
  text-align: left;
  gap: 12px;
  padding: 12px 14px;
  background: linear-gradient(135deg, rgba(246, 184, 59, 0.22), rgba(226, 93, 118, 0.16));
  border-color: rgba(226, 155, 36, 0.45);
}
.ds-stamp-slot.is-claimed {
  background: var(--accent-soft, #e3f2e8);
  border-color: rgba(47, 112, 72, 0.38);
}
.ds-stamp-slot.is-today {
  background: linear-gradient(145deg, rgba(246, 184, 59, 0.24), rgba(47, 112, 72, 0.14));
  border: 2px solid var(--amber, #e29b24);
  box-shadow: 0 6px 18px rgba(226, 155, 36, 0.24);
}
.ds-stamp-slot.is-just-stamped {
  animation: dsStampPop 420ms cubic-bezier(0.18, 1.32, 0.32, 1);
}
@keyframes dsStampPop {
  0%   { transform: scale(0.92); }
  55%  { transform: scale(1.06); }
  100% { transform: scale(1); }
}
.ds-stamp-day {
  font-size: 10.5px;
  font-weight: 900;
  letter-spacing: 0.04em;
  color: var(--muted, #76685b);
}
.ds-stamp-slot.is-today .ds-stamp-day {
  color: var(--amber, #b67208);
}
body.night-ui .ds-stamp-slot.is-today .ds-stamp-day {
  color: #ffd166;
}
.ds-stamp-emoji {
  font-size: 26px;
  line-height: 1.1;
}
.ds-stamp-slot.is-day7 .ds-stamp-emoji {
  font-size: 34px;
  flex-shrink: 0;
}
.ds-stamp-day7-copy {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.ds-stamp-label {
  font-size: 11px;
  font-weight: 800;
  line-height: 1.3;
  color: var(--fg, #2c241d);
  word-break: keep-all;
}
.ds-stamp-slot.is-day7 .ds-stamp-label {
  font-size: 13.5px;
}
.ds-stamp-sub {
  font-size: 10.5px;
  font-weight: 700;
  color: var(--muted, #76685b);
}
.ds-stamp-seal {
  position: absolute;
  top: 5px;
  right: 5px;
  padding: 2px 6px;
  border-radius: 999px;
  background: var(--accent, #2f7048);
  color: var(--accent-fg, #ffffff);
  font-size: 10px;
  font-weight: 900;
  transform: rotate(6deg);
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.14);
}
.ds-stamp-today-tag {
  position: absolute;
  top: -8px;
  left: 50%;
  transform: translateX(-50%);
  padding: 2px 8px;
  border-radius: 999px;
  background: var(--pink, #e25d76);
  color: #ffffff;
  font-size: 10px;
  font-weight: 900;
  white-space: nowrap;
  box-shadow: 0 3px 8px rgba(226, 93, 118, 0.35);
}

/* --------------------------------------------------------------------------
 * タブ2：🎯 今日のおねがいミッション
 * -------------------------------------------------------------------------- */
.ds-mission-summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 10px 13px;
  border-radius: 16px;
  background: var(--accent-soft, #e3f2e8);
  border: 1px solid var(--border, rgba(74, 56, 40, 0.10));
  font-size: 12.5px;
  font-weight: 800;
  color: var(--fg, #2c241d);
}
.ds-mission-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.ds-mission-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 13px;
  border-radius: 18px;
  background: rgba(128, 110, 92, 0.05);
  border: 1.5px solid var(--border, rgba(74, 56, 40, 0.13));
}
body.night-ui .ds-mission-card {
  background: rgba(255, 255, 255, 0.05);
}
.ds-mission-card.is-claimable {
  background: linear-gradient(135deg, rgba(246, 184, 59, 0.16), rgba(47, 112, 72, 0.12));
  border-color: var(--amber, #e29b24);
  box-shadow: 0 6px 16px rgba(226, 155, 36, 0.18);
}
.ds-mission-card.is-claimed {
  opacity: 0.78;
}
.ds-mission-top {
  display: flex;
  align-items: flex-start;
  gap: 10px;
}
.ds-mission-icon {
  width: 42px;
  height: 42px;
  border-radius: 14px;
  background: var(--surface-solid, #fffdf9);
  border: 1px solid var(--border, rgba(74, 56, 40, 0.12));
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 22px;
  flex-shrink: 0;
}
.ds-mission-meta {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.ds-mission-title {
  margin: 0;
  font-size: 14px;
  font-weight: 800;
  line-height: 1.3;
  color: var(--fg, #2c241d);
}
.ds-mission-desc {
  margin: 0;
  font-size: 11.5px;
  font-weight: 600;
  line-height: 1.4;
  color: var(--muted, #76685b);
}
.ds-reward-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin-top: 2px;
}
.ds-reward-pill {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 2px 8px;
  border-radius: 999px;
  background: var(--surface-solid, #fffdf9);
  border: 1px solid var(--border, rgba(74, 56, 40, 0.12));
  font-size: 11px;
  font-weight: 800;
  color: var(--fg, #2c241d);
}
.ds-mission-prog-row {
  display: flex;
  align-items: center;
  gap: 8px;
}
.ds-prog-track {
  flex: 1 1 auto;
  height: 10px;
  border-radius: 999px;
  background: var(--border, rgba(74, 56, 40, 0.14));
  overflow: hidden;
}
.ds-prog-fill {
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, var(--accent, #2f7048), #5bbf83);
  transition: width 220ms cubic-bezier(0.22, 1, 0.36, 1);
}
.ds-prog-label {
  font-size: 11.5px;
  font-weight: 900;
  color: var(--fg, #2c241d);
  white-space: nowrap;
  min-width: 40px;
  text-align: right;
}
.ds-mission-status-pill {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  align-self: flex-end;
  padding: 6px 12px;
  border-radius: 999px;
  background: rgba(128, 110, 92, 0.10);
  color: var(--muted, #76685b);
  font-size: 11.5px;
  font-weight: 800;
}
.ds-mission-status-pill.is-done {
  background: var(--accent-soft, #e3f2e8);
  color: var(--accent, #2f7048);
}
.ds-all-clear-banner {
  padding: 11px 13px;
  border-radius: 16px;
  background: linear-gradient(135deg, rgba(91, 191, 131, 0.18), rgba(246, 184, 59, 0.18));
  border: 1px solid rgba(47, 112, 72, 0.25);
  font-size: 12px;
  font-weight: 800;
  line-height: 1.45;
  text-align: center;
  color: var(--fg, #2c241d);
}

/* --------------------------------------------------------------------------
 * タブ3：🏷️ プロフィール（オリジナル名前つけ＆性格育成）
 * -------------------------------------------------------------------------- */
.ds-profile-card {
  padding: 14px;
  border-radius: 18px;
  background: linear-gradient(135deg, rgba(226, 93, 118, 0.10), rgba(47, 112, 72, 0.10));
  border: 1px solid var(--border, rgba(74, 56, 40, 0.13));
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.ds-profile-head {
  display: flex;
  align-items: center;
  gap: 11px;
}
.ds-profile-avatar {
  width: 52px;
  height: 52px;
  border-radius: 18px;
  background: var(--surface-solid, #fffdf9);
  border: 1.5px solid var(--border, rgba(74, 56, 40, 0.14));
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 28px;
  flex-shrink: 0;
  box-shadow: 0 4px 12px rgba(45, 32, 18, 0.10);
}
.ds-profile-id {
  min-width: 0;
  flex: 1 1 auto;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.ds-profile-name {
  margin: 0;
  font-size: 18px;
  font-weight: 900;
  line-height: 1.2;
  color: var(--fg, #2c241d);
  word-break: break-word;
}
.ds-personality-badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  align-self: flex-start;
  padding: 4px 10px;
  border-radius: 999px;
  background: var(--surface-solid, #fffdf9);
  border: 1px solid var(--border, rgba(74, 56, 40, 0.16));
  font-size: 12px;
  font-weight: 900;
  color: var(--fg, #2c241d);
}
.ds-profile-desc {
  margin: 0;
  font-size: 12px;
  font-weight: 600;
  line-height: 1.5;
  color: var(--muted, #76685b);
}

/* 名前変更フォーム（iOSズーム防止の16px以上・テキスト選択許可・48px高入力） */
.ds-section-box {
  padding: 13px;
  border-radius: 18px;
  background: rgba(128, 110, 92, 0.05);
  border: 1px solid var(--border, rgba(74, 56, 40, 0.12));
  display: flex;
  flex-direction: column;
  gap: 9px;
}
body.night-ui .ds-section-box {
  background: rgba(255, 255, 255, 0.05);
}
.ds-section-heading {
  margin: 0;
  font-size: 13.5px;
  font-weight: 900;
  color: var(--fg, #2c241d);
  display: flex;
  align-items: center;
  gap: 6px;
}
.ds-name-form {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.ds-label {
  font-size: 12px;
  font-weight: 800;
  color: var(--fg, #2c241d);
}
.ds-input {
  width: 100%;
  min-height: 48px;
  padding: 10px 13px;
  border-radius: 14px;
  border: 1.5px solid var(--border, rgba(74, 56, 40, 0.24));
  background: var(--surface-solid, #fffdf9);
  color: var(--fg, #2c241d);
  font: inherit;
  font-size: max(1rem, 16px);
  font-weight: 700;
  line-height: 1.3;
  box-sizing: border-box;
  /* game.html の全体 user-select: none を上書きして文字入力・選択を可能にする */
  user-select: text;
  -webkit-user-select: text;
}
.ds-input::placeholder {
  color: var(--muted, #76685b);
  opacity: 0.75;
}
.ds-help-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 11px;
  font-weight: 700;
  color: var(--muted, #76685b);
}
.ds-form-actions {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 8px;
}

/* 性格パラメーター一覧 */
.ds-trait-list {
  display: flex;
  flex-direction: column;
  gap: 9px;
}
.ds-trait-row {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 8px 10px;
  border-radius: 13px;
  background: var(--surface-solid, #fffdf9);
  border: 1px solid var(--border, rgba(74, 56, 40, 0.10));
}
.ds-trait-row.is-top {
  border-color: var(--accent, #2f7048);
  box-shadow: 0 3px 10px rgba(47, 112, 72, 0.14);
}
.ds-trait-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  font-size: 12.5px;
  font-weight: 800;
  color: var(--fg, #2c241d);
}
.ds-trait-hint {
  font-size: 10.5px;
  font-weight: 600;
  color: var(--muted, #76685b);
}
.ds-trait-bar-track {
  width: 100%;
  height: 8px;
  border-radius: 999px;
  background: var(--border, rgba(74, 56, 40, 0.13));
  overflow: hidden;
}
.ds-trait-bar-fill {
  height: 100%;
  border-radius: 999px;
  transition: width 240ms cubic-bezier(0.22, 1, 0.36, 1);
}

/* ミニ記録グリッド */
.ds-mini-stats {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 7px;
}
.ds-mini-stat {
  padding: 9px 11px;
  border-radius: 14px;
  background: var(--surface-solid, #fffdf9);
  border: 1px solid var(--border, rgba(74, 56, 40, 0.10));
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.ds-mini-stat-label {
  font-size: 10.5px;
  font-weight: 700;
  color: var(--muted, #76685b);
}
.ds-mini-stat-val {
  font-size: 14px;
  font-weight: 900;
  color: var(--fg, #2c241d);
}

/* --------------------------------------------------------------------------
 * 共通ボタンスタイル（すべて44px以上のタップ領域を保証）
 * -------------------------------------------------------------------------- */
.ds-btn-primary {
  width: 100%;
  min-height: 48px;
  padding: 10px 16px;
  border: none;
  border-radius: 16px;
  background: linear-gradient(135deg, var(--accent, #2f7048), #459665);
  color: #ffffff;
  font: inherit;
  font-size: 14.5px;
  font-weight: 900;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  box-shadow: 0 6px 18px rgba(47, 112, 72, 0.28);
  touch-action: manipulation;
  transition: transform 100ms ease, filter 120ms ease, opacity 120ms ease;
}
.ds-btn-primary.is-warm {
  background: linear-gradient(135deg, #e25d76, #ec9437);
  box-shadow: 0 6px 18px rgba(226, 93, 118, 0.30);
}
.ds-btn-primary:active:not(:disabled) {
  transform: scale(0.97);
}
.ds-btn-primary:disabled {
  opacity: 0.56;
  cursor: not-allowed;
  box-shadow: none;
}

.ds-btn-secondary {
  min-height: 48px;
  padding: 10px 14px;
  border-radius: 16px;
  border: 1.5px solid var(--border, rgba(74, 56, 40, 0.18));
  background: var(--surface-solid, #fffdf9);
  color: var(--fg, #2c241d);
  font: inherit;
  font-size: 13px;
  font-weight: 800;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  white-space: nowrap;
  touch-action: manipulation;
  transition: transform 100ms ease, background-color 140ms ease;
}
.ds-btn-secondary:active:not(:disabled) {
  transform: scale(0.96);
}

@media (prefers-reduced-motion: reduce) {
  dialog.ds-dialog[open],
  .ds-stamp-slot.is-just-stamped {
    animation: none;
  }
  .ds-prog-fill,
  .ds-trait-bar-fill,
  .ds-tab-btn,
  .ds-btn-primary,
  .ds-btn-secondary {
    transition: none;
  }
}
`;

/**
 * スコープ付きCSSを `<head>` に1回だけ注入します（Node.js環境では安全に何もしません）。
 */
function ensureStylesInjected() {
  if (typeof document === 'undefined' || !document.head) return;
  if (document.getElementById(STYLE_ELEMENT_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ELEMENT_ID;
  style.textContent = DAILY_SYSTEM_CSS;
  document.head.appendChild(style);
}

/**
 * `<dialog>` を安全にモーダル表示します。
 *
 * @param {HTMLDialogElement} dialog
 */
function openDialogModal(dialog) {
  if (!dialog || dialog.open) return;
  if (typeof dialog.showModal === 'function') {
    dialog.showModal();
  } else {
    dialog.setAttribute('open', '');
  }
}

/**
 * `<dialog>` を安全に閉じます。
 *
 * @param {HTMLDialogElement} dialog
 */
function closeDialogModal(dialog) {
  if (!dialog || !dialog.open) return;
  if (typeof dialog.close === 'function') {
    dialog.close();
  } else {
    dialog.removeAttribute('open');
  }
}

/**
 * `closedby="any"` 未実装ブラウザ（Safari等）向けに背景タップでのライトディスミスを補完します。
 * テキスト選択ドラッグ等で誤閉じしないよう、pointerdown と pointerup の両方が外側にある場合のみ閉じます。
 *
 * @param {HTMLDialogElement} dialog
 * @param {string} cardSelector
 * @param {() => void} onDismiss
 */
function attachDialogLightDismiss(dialog, cardSelector, onDismiss) {
  dialog.addEventListener('close', () => {
    dialog.returnValue = '';
  });

  if (typeof HTMLDialogElement !== 'undefined' && !('closedBy' in HTMLDialogElement.prototype)) {
    const isOutsideCard = (event) => {
      const card = dialog.querySelector(cardSelector);
      if (!card) return false;
      const rect = card.getBoundingClientRect();
      return (
        event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom
      );
    };

    let pressedOutside = false;
    dialog.addEventListener('pointerdown', (event) => {
      pressedOutside = isOutsideCard(event);
    });
    dialog.addEventListener('pointerup', (event) => {
      if (pressedOutside && isOutsideCard(event) && dialog.open) {
        onDismiss();
      }
      pressedOutside = false;
    });
  }
}

// ============================================================================
// メインUIファクトリ：モバイル向け3タブモーダル (`createDailyModal`)
// ============================================================================

/**
 * 「📅 スタンプ」「🎯 おねがい」「🏷️ プロフィール」の3タブを備えた
 * モバイル向けネイティブ `<dialog>` モーダルUIを生成します。
 *
 * @param {Object} [deps={}] ゲーム本体から注入される依存コールバック群
 * @param {() => Record<string, any>} [deps.getState] 現在のゲーム状態を取得
 * @param {() => Record<string, any>} [deps.getCharacter] アクティブなキャラクター定義を取得
 * @param {() => Record<string, any>} [deps.getPersonalities] 任意の性格定義上書きマップを取得
 * @param {(payload: { coins: number, items: Record<string, number>, label: string, diaryMsg: string }) => void} [deps.onGrantReward] スタンプ／ミッション報酬付与コールバック
 * @param {(newName: string) => void} [deps.onNameChanged] カスタムネーム保存・リセット時のコールバック
 * @param {(kind: 'tap' | 'done' | 'fanfare' | 'error') => void} [deps.playSfx] 効果音再生コールバック
 * @param {(text: string, ms?: number) => void} [deps.say] キャラクターセリフ表示コールバック
 * @returns {{
 *   open: (initialTab?: 'stamp' | 'missions' | 'profile') => void,
 *   close: () => void,
 *   isOpen: () => boolean,
 *   refresh: () => void,
 * }}
 */
export function createDailyModal(deps = {}) {
  // Node.js 等の非DOM環境でも安全にハンドルを返すためのガード
  if (typeof document === 'undefined' || !document.body) {
    let fallbackOpen = false;
    return {
      open() { fallbackOpen = true; },
      close() { fallbackOpen = false; },
      isOpen() { return fallbackOpen; },
      refresh() {},
    };
  }

  ensureStylesInjected();

  // --------------------------------------------------------------------------
  // 内部状態＆依存コールバック安全ラッパー
  // --------------------------------------------------------------------------
  /** 現在表示中のタブID：'stamp' | 'missions' | 'profile' */
  let activeTab = 'stamp';

  /** 直前に押印されたスロットインデックス（ポップ演出用・0..6 または -1） */
  let justStampedSlot = -1;

  /** モーダル内ステータス通知メッセージ＆自動非表示タイマー */
  let toastText = '';
  let toastTimer = null;

  /** プロフィールタブの入力編集中フラグ（refresh で入力中テキストを上書きしない保護用） */
  let isNameInputDirty = false;

  const getState = () => {
    const st = typeof deps.getState === 'function' ? deps.getState() : null;
    if (!st || typeof st !== 'object') return ensureDailyState({});
    return ensureDailyState(st);
  };

  const getCharacter = () => (typeof deps.getCharacter === 'function' ? deps.getCharacter() : null) || {};

  const getPersonalities = () =>
    typeof deps.getPersonalities === 'function' ? deps.getPersonalities() : null;

  const playSfx = (kind) => {
    try {
      deps.playSfx?.(kind);
    } catch {
      // 効果音再生エラーでUI操作を妨げない
    }
  };

  const say = (text, ms = 2800) => {
    try {
      deps.say?.(text, ms);
    } catch {
      // セリフ表示コールバック未接続時は静かに無視
    }
  };

  /**
   * 報酬をホスト側へ委譲します。`onGrantReward` 未指定の単体動作時のみ
   * フォールバックとして `state.coins` / `state.pantry` へ直接反映します。
   *
   * @param {{ coins: number, items: Record<string, number>, label: string, diaryMsg: string }} payload
   */
  const grantReward = (payload) => {
    if (typeof deps.onGrantReward === 'function') {
      deps.onGrantReward(payload);
      return;
    }
    const st = getState();
    if (payload.coins > 0) {
      st.coins = toNonNegativeInt(st.coins, 0) + payload.coins;
    }
    if (isPlainObject(payload.items)) {
      if (!isPlainObject(st.pantry)) st.pantry = {};
      for (const [id, count] of Object.entries(payload.items)) {
        const add = toNonNegativeInt(count, 0);
        if (add > 0) {
          st.pantry[id] = toNonNegativeInt(st.pantry[id], 0) + add;
        }
      }
    }
  };

  /**
   * タブ指定文字列を内部IDへ正規化します（`'mission'` のような揺れも吸収）。
   *
   * @param {string} [tab]
   * @returns {'stamp' | 'missions' | 'profile'}
   */
  const normalizeTab = (tab) => {
    if (tab === 'missions' || tab === 'mission') return 'missions';
    if (tab === 'profile') return 'profile';
    return 'stamp';
  };

  // --------------------------------------------------------------------------
  // DOM構築（ネイティブ <dialog> + 3タブ + 3タブパネル）
  // --------------------------------------------------------------------------
  const existing = document.getElementById('daily-system-dialog');
  if (existing && existing.parentNode) {
    existing.parentNode.removeChild(existing);
  }

  const dialog = document.createElement('dialog');
  dialog.id = 'daily-system-dialog';
  dialog.className = 'ds-dialog';
  dialog.setAttribute('closedby', 'any');
  dialog.setAttribute('aria-labelledby', 'ds-modal-title');

  dialog.innerHTML = `
    <div class="ds-card" data-ds-card>
      <header class="ds-header">
        <div class="ds-title-wrap">
          <h1 id="ds-modal-title" class="ds-title">📅 まいにち＆プロフィール</h1>
          <span class="ds-coin-pill" id="ds-header-coins">🪙 0</span>
        </div>
        <button type="button" class="ds-close-btn" id="ds-close-btn" aria-label="まいにちモーダルを閉じる">✕</button>
      </header>

      <div class="ds-tabs" role="tablist" aria-label="まいにちメニュー">
        <button type="button" class="ds-tab-btn" role="tab" id="ds-tab-stamp" data-ds-tab="stamp" aria-selected="true" tabindex="0">
          <span aria-hidden="true">📅</span><span>スタンプ</span>
          <span class="ds-tab-badge" id="ds-badge-stamp" hidden aria-label="未受取のスタンプあり">!</span>
        </button>
        <button type="button" class="ds-tab-btn" role="tab" id="ds-tab-missions" data-ds-tab="missions" aria-selected="false" tabindex="-1">
          <span aria-hidden="true">🎯</span><span>おねがい</span>
          <span class="ds-tab-badge" id="ds-badge-missions" hidden aria-label="受取可能な報酬あり">1</span>
        </button>
        <button type="button" class="ds-tab-btn" role="tab" id="ds-tab-profile" data-ds-tab="profile" aria-selected="false" tabindex="-1">
          <span aria-hidden="true">🏷️</span><span>プロフィール</span>
        </button>
      </div>

      <div class="ds-toast" id="ds-toast" role="status" aria-live="polite" hidden></div>

      <div class="ds-body" id="ds-body">
        <section class="ds-panel" id="ds-panel-stamp" role="tabpanel" aria-labelledby="ds-tab-stamp"></section>
        <section class="ds-panel" id="ds-panel-missions" role="tabpanel" aria-labelledby="ds-tab-missions" hidden></section>
        <section class="ds-panel" id="ds-panel-profile" role="tabpanel" aria-labelledby="ds-tab-profile" hidden></section>
      </div>
    </div>
  `;

  document.body.appendChild(dialog);

  // 主要要素参照
  const headerCoinsEl = dialog.querySelector('#ds-header-coins');
  const closeBtnEl = dialog.querySelector('#ds-close-btn');
  const tabListEl = dialog.querySelector('.ds-tabs');
  const tabButtons = Array.from(dialog.querySelectorAll('.ds-tab-btn'));
  const badgeStampEl = dialog.querySelector('#ds-badge-stamp');
  const badgeMissionsEl = dialog.querySelector('#ds-badge-missions');
  const toastEl = dialog.querySelector('#ds-toast');
  const panelStampEl = dialog.querySelector('#ds-panel-stamp');
  const panelMissionsEl = dialog.querySelector('#ds-panel-missions');
  const panelProfileEl = dialog.querySelector('#ds-panel-profile');

  // --------------------------------------------------------------------------
  // トースト通知ヘルパー
  // --------------------------------------------------------------------------
  const showToast = (message, durationMs = 3200) => {
    toastText = message;
    if (toastEl) {
      toastEl.textContent = message;
      toastEl.hidden = !message;
    }
    if (toastTimer) {
      clearTimeout(toastTimer);
      toastTimer = null;
    }
    if (message && durationMs > 0) {
      toastTimer = setTimeout(() => {
        toastText = '';
        if (toastEl) {
          toastEl.hidden = true;
          toastEl.textContent = '';
        }
        toastTimer = null;
      }, durationMs);
    }
  };

  // --------------------------------------------------------------------------
  // 各タブの描画ロジック
  // --------------------------------------------------------------------------

  /** ヘッダー残高・タブ未受取バッジ・タブ選択状態を最新化します */
  const renderChrome = (state) => {
    if (headerCoinsEl) {
      headerCoinsEl.textContent = `🪙 ${toNonNegativeInt(state.coins, 0)}`;
    }

    // タブ選択状態同期（aria-selected + roving tabindex）
    for (const btn of tabButtons) {
      const isSelected = btn.dataset.dsTab === activeTab;
      btn.setAttribute('aria-selected', isSelected ? 'true' : 'false');
      btn.tabIndex = isSelected ? 0 : -1;
    }

    // パネル表示切替
    if (panelStampEl) panelStampEl.hidden = activeTab !== 'stamp';
    if (panelMissionsEl) panelMissionsEl.hidden = activeTab !== 'missions';
    if (panelProfileEl) panelProfileEl.hidden = activeTab !== 'profile';

    // スタンプ未受取バッジ
    const stampAvailable = canClaimDailyStamp(state);
    if (badgeStampEl) {
      badgeStampEl.hidden = !stampAvailable;
    }

    // 達成済み＆未受取ミッション数バッジ
    const claimableMissions = Array.isArray(state.daily?.missions)
      ? state.daily.missions.filter((m) => m && m.completed && !m.claimed).length
      : 0;
    if (badgeMissionsEl) {
      badgeMissionsEl.hidden = claimableMissions <= 0;
      if (claimableMissions > 0) {
        badgeMissionsEl.textContent = String(claimableMissions);
      }
    }
  };

  /** タブ1：「📅 スタンプ」の描画 */
  const renderStampTab = (state, character) => {
    if (!panelStampEl) return;

    const view = computeStampCardView(state);
    const displayName = getDisplayName(state, character);

    const statusNote = view.claimedToday
      ? `きょうのスタンプは獲得ずみ！あしたも遊びに来て連続${view.currentStreak + 1}日目をめざそう♪`
      : view.currentStreak > 0
        ? `連続${view.currentStreak}日ログイン中！きょうのスタンプを押して${view.nextStreak}日目のごほうびをもらおう✨`
        : `${displayName}が待ってたよ！毎日スタンプを押して7日目の豪華ボーナスをゲットしよう✨`;

    const slotsHtml = LOGIN_REWARDS.map((reward, index) => {
      const isDay7 = reward.day === 7;
      const isClaimed = index < view.filledCount;
      const isToday = !view.claimedToday && index === view.todaySlotIndex;
      const isJustStamped = index === justStampedSlot;

      const classes = [
        'ds-stamp-slot',
        isDay7 ? 'is-day7' : '',
        isClaimed ? 'is-claimed' : '',
        isToday ? 'is-today' : '',
        isJustStamped ? 'is-just-stamped' : '',
      ].filter(Boolean).join(' ');

      const itemChips = formatItemChips(reward.items);
      const subText = itemChips.length > 0
        ? (reward.coins > 0 ? `🪙${reward.coins} + ${itemChips.slice(0, 2).join(' ')}${itemChips.length > 2 ? ' ほか' : ''}` : itemChips.join(' '))
        : `コイン +${reward.coins}`;

      const badgeHtml = isClaimed
        ? '<span class="ds-stamp-seal" aria-label="獲得済み">🐾 済</span>'
        : isToday
          ? '<span class="ds-stamp-today-tag">TODAY!</span>'
          : '';

      if (isDay7) {
        return `
          <div class="${classes}">
            ${badgeHtml}
            <div class="ds-stamp-emoji" aria-hidden="true">${escapeHtml(reward.emoji)}</div>
            <div class="ds-stamp-day7-copy">
              <span class="ds-stamp-day">DAY 7 SPECIAL</span>
              <span class="ds-stamp-label">${escapeHtml(reward.label)}</span>
              <span class="ds-stamp-sub">${escapeHtml(subText)}</span>
            </div>
          </div>
        `;
      }

      return `
        <div class="${classes}">
          ${badgeHtml}
          <span class="ds-stamp-day">DAY ${reward.day}</span>
          <span class="ds-stamp-emoji" aria-hidden="true">${escapeHtml(reward.emoji)}</span>
          <span class="ds-stamp-label">${escapeHtml(reward.label)}</span>
        </div>
      `;
    }).join('');

    const claimBtnLabel = view.claimedToday
      ? '✅ 今日のスタンプは受け取り済み！またあしたね♪'
      : `✨ 今日のスタンプをおす！（${view.todayReward.emoji} ${view.todayReward.label}）`;

    panelStampEl.innerHTML = `
      <div class="ds-panel-inner">
        <div class="ds-hero-banner">
          <div class="ds-hero-stats">
            <span class="ds-chip">🔥 連続 ${view.currentStreak}日</span>
            <span class="ds-chip">📆 通算 ${view.totalDays}日</span>
            <span class="ds-chip">🐾 カード ${view.filledCount} / 7</span>
          </div>
          <p class="ds-hero-note">${escapeHtml(statusNote)}</p>
        </div>

        <div class="ds-stamp-grid" aria-label="7日間ログインスタンプカード">
          ${slotsHtml}
        </div>

        <button
          type="button"
          class="ds-btn-primary ${view.claimedToday ? '' : 'is-warm'}"
          id="ds-claim-stamp-btn"
          ${view.claimedToday ? 'disabled' : ''}
        >
          ${escapeHtml(claimBtnLabel)}
        </button>
      </div>
    `;

    const claimBtn = panelStampEl.querySelector('#ds-claim-stamp-btn');
    if (claimBtn && !view.claimedToday) {
      claimBtn.addEventListener('click', () => {
        const currentState = getState();
        const currentChar = getCharacter();
        const res = claimDailyStamp(currentState);
        if (!res.ok || !res.reward) {
          playSfx('error');
          refresh();
          return;
        }

        justStampedSlot = (res.reward.day - 1) % LOGIN_REWARDS.length;
        const name = getDisplayName(currentState, currentChar);
        const rewardSummary = formatRewardSummary(res.reward.coins, res.reward.items);
        const diaryMsg = `📅 連続${res.streak}日目のログインスタンプ達成！「${res.reward.label}」をもらった！`;

        grantReward({
          coins: res.reward.coins,
          items: res.reward.items,
          label: res.reward.label,
          diaryMsg,
        });

        playSfx(res.reward.day === 7 ? 'fanfare' : 'done');
        say(
          res.reward.day === 7
            ? `👑 7日目コンプリート！！${name}も大喜びだよ〜っ🎉`
            : `📅 スタンプぺたっ！${res.reward.label}をもらったよ♪`,
          3400
        );
        showToast(`🎉 DAY ${res.reward.day} スタンプ獲得！ ${rewardSummary}`);
        refresh();

        // 1回のアニメーション再生後にフラグをクリア
        setTimeout(() => {
          justStampedSlot = -1;
        }, 480);
      });
    }
  };

  /** タブ2：「🎯 おねがい」の描画 */
  const renderMissionsTab = (state, character) => {
    if (!panelMissionsEl) return;

    const missions = Array.isArray(state.daily?.missions) ? state.daily.missions : [];
    const todayFormatted = (state.daily?.missionDate || getLocalDateKey()).replace(/-/g, '/');
    const completedCount = missions.filter((m) => m.completed).length;
    const claimedCount = missions.filter((m) => m.claimed).length;
    const allClaimed = missions.length > 0 && claimedCount === missions.length;

    const cardsHtml = missions.map((m) => {
      const pct = Math.min(100, Math.round((m.progress / Math.max(1, m.target)) * 100));
      const isClaimable = m.completed && !m.claimed;
      const cardClasses = [
        'ds-mission-card',
        isClaimable ? 'is-claimable' : '',
        m.claimed ? 'is-claimed' : '',
      ].filter(Boolean).join(' ');

      const rewardPills = [];
      if (m.coins > 0) {
        rewardPills.push(`<span class="ds-reward-pill">🪙 +${m.coins}</span>`);
      }
      for (const chip of formatItemChips(m.items)) {
        rewardPills.push(`<span class="ds-reward-pill">${escapeHtml(chip)}</span>`);
      }

      const actionHtml = isClaimable
        ? `<button type="button" class="ds-btn-primary is-warm" data-ds-claim-mission="${escapeHtml(m.id)}">🎁 報酬をもらう！</button>`
        : m.claimed
          ? '<span class="ds-mission-status-pill is-done">✅ 受け取り済み</span>'
          : `<span class="ds-mission-status-pill">チャレンジ中（あと${Math.max(0, m.target - m.progress)}回）</span>`;

      return `
        <article class="${cardClasses}">
          <div class="ds-mission-top">
            <div class="ds-mission-icon" aria-hidden="true">${escapeHtml(m.emoji)}</div>
            <div class="ds-mission-meta">
              <h2 class="ds-mission-title">${escapeHtml(m.title)}</h2>
              <p class="ds-mission-desc">${escapeHtml(m.desc)}</p>
              <div class="ds-reward-pills">${rewardPills.join('')}</div>
            </div>
          </div>
          <div class="ds-mission-prog-row">
            <div class="ds-prog-track" role="progressbar" aria-valuemin="0" aria-valuemax="${m.target}" aria-valuenow="${m.progress}" aria-label="${escapeHtml(m.title)}の進捗">
              <div class="ds-prog-fill" style="width: ${pct}%"></div>
            </div>
            <span class="ds-prog-label">${m.progress} / ${m.target}</span>
          </div>
          ${actionHtml}
        </article>
      `;
    }).join('');

    panelMissionsEl.innerHTML = `
      <div class="ds-panel-inner">
        <div class="ds-mission-summary">
          <span>🎯 ${escapeHtml(todayFormatted)} のおねがい</span>
          <span>達成 ${completedCount} / ${missions.length}</span>
        </div>

        <div class="ds-mission-list">
          ${cardsHtml}
        </div>

        ${
          allClaimed
            ? `<div class="ds-all-clear-banner">🌟 きょうのおねがいをぜんぶ叶えたよ！${escapeHtml(getDisplayName(state, character))}もニコニコ大満足っ♪ あしたも新しいおねがいが届くよ！</div>`
            : ''
        }
      </div>
    `;

    // 各「報酬をもらう！」ボタンへイベント登録
    panelMissionsEl.querySelectorAll('[data-ds-claim-mission]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const missionId = btn.getAttribute('data-ds-claim-mission');
        if (!missionId) return;

        const currentState = getState();
        const currentChar = getCharacter();
        const res = claimMissionReward(currentState, missionId);
        if (!res.ok || !res.mission) {
          playSfx('error');
          refresh();
          return;
        }

        const summary = formatRewardSummary(res.coins, res.items);
        const diaryMsg = `🎯 今日のおねがい「${res.mission.title}」を達成！${summary}をもらった！`;

        grantReward({
          coins: res.coins,
          items: res.items,
          label: res.mission.title,
          diaryMsg,
        });

        playSfx('fanfare');
        say(`🎯 おねがい達成ありがとう〜！${getDisplayName(currentState, currentChar)}うれしいっ♪`, 3200);
        showToast(`🎁 「${res.mission.title}」の報酬 ${summary} を受け取ったよ！`);
        refresh();
      });
    });
  };

  /** タブ3：「🏷️ プロフィール」の描画 */
  const renderProfileTab = (state, character) => {
    if (!panelProfileEl) return;

    // 名前入力欄の編集中に他要因で refresh() された場合は入力中テキストを保護
    const existingInput = panelProfileEl.querySelector('#ds-custom-name-input');
    const preserveInputValue = isNameInputDirty && existingInput ? existingInput.value : null;

    const customPersonalities = getPersonalities();
    const personality = resolvePersonality(state, customPersonalities);
    const displayName = getDisplayName(state, character);
    const defaultCharName =
      typeof character?.name === 'string' && character.name.trim()
        ? character.name.trim()
        : 'ひつじハムスター';
    const currentCustom = typeof state.customName === 'string' ? state.customName : '';
    const inputValue = preserveInputValue !== null ? preserveInputValue : currentCustom;
    const inputLen = Array.from(inputValue).length;

    const maxStat = Math.max(
      PERSONALITY_UNLOCK_THRESHOLD,
      ...PERSONALITY_KEYS.map((k) => personality.stats[k] || 0)
    );
    const highestCurrent = Math.max(...PERSONALITY_KEYS.map((k) => personality.stats[k] || 0));
    const remainingToBloom = Math.max(0, PERSONALITY_UNLOCK_THRESHOLD - highestCurrent);

    const traitsHtml = PERSONALITY_KEYS.map((key) => {
      const meta = DEFAULT_PERSONALITIES[key];
      const val = personality.stats[key] || 0;
      const pct = Math.min(100, Math.round((val / Math.max(5, maxStat)) * 100));
      const isTop = personality.id === key;
      return `
        <div class="ds-trait-row ${isTop ? 'is-top' : ''}">
          <div class="ds-trait-head">
            <span>${escapeHtml(meta.emoji)} ${escapeHtml(meta.statLabel)}${isTop ? ' ★' : ''}</span>
            <span>${val} pt</span>
          </div>
          <div class="ds-trait-bar-track">
            <div class="ds-trait-bar-fill" style="width: ${pct}%; background: ${meta.color};"></div>
          </div>
          <span class="ds-trait-hint">${escapeHtml(meta.hint)}</span>
        </div>
      `;
    }).join('');

    const level = Math.max(1, toNonNegativeInt(state.level, 1));
    const totalMeals = toNonNegativeInt(state.totalMealsCooked, 0);
    const totalForages = toNonNegativeInt(state.totalForages, 0);
    const totalDays = toNonNegativeInt(state.daily?.totalDays, 0);

    panelProfileEl.innerHTML = `
      <div class="ds-panel-inner">
        <div class="ds-profile-card">
          <div class="ds-profile-head">
            <div class="ds-profile-avatar" aria-hidden="true">${escapeHtml(personality.emoji)}</div>
            <div class="ds-profile-id">
              <h2 class="ds-profile-name" id="ds-profile-display-name">${escapeHtml(displayName)}</h2>
              <span class="ds-personality-badge">
                <span aria-hidden="true">${escapeHtml(personality.emoji)}</span>
                <span>性格：${escapeHtml(personality.name)}</span>
              </span>
            </div>
          </div>
          <p class="ds-profile-desc">${escapeHtml(personality.desc)}</p>
        </div>

        <section class="ds-section-box" aria-labelledby="ds-name-section-title">
          <h2 id="ds-name-section-title" class="ds-section-heading">🏷️ オリジナル名前つけ</h2>
          <form class="ds-name-form" id="ds-name-form" novalidate>
            <label class="ds-label" for="ds-custom-name-input">すきな呼び名をつけよう（最大${MAX_CUSTOM_NAME_LENGTH}文字）</label>
            <input
              type="text"
              id="ds-custom-name-input"
              name="customName"
              class="ds-input"
              maxlength="${MAX_CUSTOM_NAME_LENGTH}"
              autocomplete="off"
              autocorrect="off"
              spellcheck="false"
              enterkeyhint="done"
              placeholder="例：もこまる、もちこ"
              aria-describedby="ds-name-help"
            />
            <div class="ds-help-row" id="ds-name-help">
              <span>空欄で「${escapeHtml(defaultCharName)}」に戻るよ</span>
              <span id="ds-name-counter">${inputLen} / ${MAX_CUSTOM_NAME_LENGTH}</span>
            </div>
            <div class="ds-form-actions">
              <button type="submit" class="ds-btn-primary">🏷️ 名前を保存</button>
              <button type="button" class="ds-btn-secondary" id="ds-name-reset-btn">もとに戻す</button>
            </div>
          </form>
        </section>

        <section class="ds-section-box" aria-labelledby="ds-trait-section-title">
          <h2 id="ds-trait-section-title" class="ds-section-heading">🌱 育て方で変わる性格パラメーター</h2>
          <p class="ds-hero-note">
            ${
              remainingToBloom > 0
                ? `あと ${remainingToBloom} pt どれかの個性を伸ばすと、固有の性格が開花するよ！`
                : `いまは「${escapeHtml(personality.emoji)} ${escapeHtml(personality.name)}」タイプ！別の遊び方を増やすと性格も変化していくよ♪`
            }
          </p>
          <div class="ds-trait-list">
            ${traitsHtml}
          </div>
        </section>

        <section class="ds-section-box" aria-labelledby="ds-record-section-title">
          <h2 id="ds-record-section-title" class="ds-section-heading">📖 ふたりのきろく</h2>
          <div class="ds-mini-stats">
            <div class="ds-mini-stat">
              <span class="ds-mini-stat-label">なかよしレベル</span>
              <span class="ds-mini-stat-val">Lv.${level}</span>
            </div>
            <div class="ds-mini-stat">
              <span class="ds-mini-stat-label">通算ログイン</span>
              <span class="ds-mini-stat-val">${totalDays}日</span>
            </div>
            <div class="ds-mini-stat">
              <span class="ds-mini-stat-label">いっしょに料理</span>
              <span class="ds-mini-stat-val">${totalMeals}回</span>
            </div>
            <div class="ds-mini-stat">
              <span class="ds-mini-stat-label">食材さがし</span>
              <span class="ds-mini-stat-val">${totalForages}回</span>
            </div>
          </div>
        </section>
      </div>
    `;

    // DOMプロパティ経由で安全に初期値をセット（HTML属性経由のエスケープ崩れ防止）
    const nameInput = panelProfileEl.querySelector('#ds-custom-name-input');
    const counterEl = panelProfileEl.querySelector('#ds-name-counter');
    const nameForm = panelProfileEl.querySelector('#ds-name-form');
    const resetBtn = panelProfileEl.querySelector('#ds-name-reset-btn');

    if (nameInput) {
      nameInput.value = inputValue;

      nameInput.addEventListener('input', () => {
        isNameInputDirty = true;
        if (counterEl) {
          counterEl.textContent = `${Array.from(nameInput.value).length} / ${MAX_CUSTOM_NAME_LENGTH}`;
        }
      });

      // IME変換中のEnterで誤送信しないようガード
      nameInput.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' && event.isComposing) {
          event.preventDefault();
        }
      });
    }

    if (nameForm) {
      nameForm.addEventListener('submit', (event) => {
        event.preventDefault();
        const currentState = getState();
        const currentChar = getCharacter();
        const cleaned = sanitizeCustomName(nameInput ? nameInput.value : '');

        currentState.customName = cleaned;
        isNameInputDirty = false;

        try {
          deps.onNameChanged?.(cleaned);
        } catch {
          // コールバック例外時もUI表示更新は継続
        }

        const effectiveName = getDisplayName(currentState, currentChar);
        playSfx('done');
        if (cleaned) {
          say(`🏷️ きょうから「${cleaned}」って呼んでねっ♪ うれしいなぁ♡`, 3200);
          showToast(`🏷️ おなまえを「${cleaned}」に保存したよ！`);
        } else {
          say(`🏷️ おなまえを「${effectiveName}」に戻したよっ♪`, 2800);
          showToast(`🏷️ デフォルト名「${effectiveName}」に戻したよ！`);
        }
        refresh();
      });
    }

    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        const currentState = getState();
        const currentChar = getCharacter();
        currentState.customName = '';
        isNameInputDirty = false;

        try {
          deps.onNameChanged?.('');
        } catch {
          // 無視してUI更新を続行
        }

        const effectiveName = getDisplayName(currentState, currentChar);
        playSfx('tap');
        say(`🏷️ 「${effectiveName}」に戻したよっ♪`, 2600);
        showToast(`🏷️ 「${effectiveName}」にリセットしたよ！`);
        refresh();
      });
    }
  };

  // --------------------------------------------------------------------------
  // 全体再描画・タブ切替・イベント結線
  // --------------------------------------------------------------------------
  const refresh = () => {
    const state = getState();
    const character = getCharacter();
    renderChrome(state);
    if (activeTab === 'stamp') {
      renderStampTab(state, character);
    } else if (activeTab === 'missions') {
      renderMissionsTab(state, character);
    } else {
      renderProfileTab(state, character);
    }
  };

  const switchTab = (nextTab, { focusTab = false, playSound = true } = {}) => {
    const normalized = normalizeTab(nextTab);
    if (normalized !== activeTab) {
      activeTab = normalized;
      isNameInputDirty = false;
      if (playSound) playSfx('tap');
    }
    refresh();
    if (focusTab) {
      const targetBtn = tabButtons.find((b) => b.dataset.dsTab === activeTab);
      targetBtn?.focus();
    }
  };

  // タブクリック＆キーボード操作（ArrowLeft / ArrowRight / Home / End）
  tabButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      switchTab(btn.dataset.dsTab, { focusTab: false, playSound: true });
    });
  });

  if (tabListEl) {
    tabListEl.addEventListener('keydown', (event) => {
      const currentIndex = tabButtons.findIndex((b) => b.dataset.dsTab === activeTab);
      if (currentIndex < 0) return;

      let nextIndex = null;
      if (event.key === 'ArrowRight') {
        nextIndex = (currentIndex + 1) % tabButtons.length;
      } else if (event.key === 'ArrowLeft') {
        nextIndex = (currentIndex - 1 + tabButtons.length) % tabButtons.length;
      } else if (event.key === 'Home') {
        nextIndex = 0;
      } else if (event.key === 'End') {
        nextIndex = tabButtons.length - 1;
      }

      if (nextIndex !== null) {
        event.preventDefault();
        const nextBtn = tabButtons[nextIndex];
        if (nextBtn) {
          switchTab(nextBtn.dataset.dsTab, { focusTab: true, playSound: true });
        }
      }
    });
  }

  // 閉じるボタン＆ライトディスミス（背景クリック＋Esc）
  const close = () => {
    isNameInputDirty = false;
    closeDialogModal(dialog);
  };

  if (closeBtnEl) {
    closeBtnEl.addEventListener('click', () => {
      playSfx('tap');
      close();
    });
  }

  attachDialogLightDismiss(dialog, '[data-ds-card]', close);

  // ダイアログが閉じられたとき編集中フラグとトーストを整理
  dialog.addEventListener('close', () => {
    isNameInputDirty = false;
    if (toastTimer) {
      clearTimeout(toastTimer);
      toastTimer = null;
    }
    if (toastEl && !toastText) {
      toastEl.hidden = true;
    }
  });

  const open = (initialTab = 'stamp') => {
    activeTab = normalizeTab(initialTab);
    isNameInputDirty = false;
    showToast('', 0);
    refresh();
    openDialogModal(dialog);
    playSfx('tap');
  };

  const isOpen = () => Boolean(dialog.open);

  return {
    open,
    close,
    isOpen,
    refresh,
  };
}
