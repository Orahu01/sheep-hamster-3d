/**
 * @fileoverview 食材・レシピ・料理判定・2D料理カードSVG描画モジュール（Phase 2 拡張版）
 *
 * 【このファイルの役割】
 * 1. パントリー（食材庫）に無制限ストックできる全12種の食材マスターデータ（`INGREDIENTS`）
 * 2. ゲーム開始時にすぐ料理を楽しめる初期在庫（`STARTER_PANTRY`）
 * 3. 大好物6種・おいしい日常料理11種・おもしろ珍味／なぞ料理8種の計25レシピ（`RECIPES`）
 * 4. 2〜3個の食材組み合わせから料理を評価し、好物・味タイプ（`taste`）・珍味判定（`isBadTaste`）・
 *    一発仲直り可否を返す関数（`evaluateCooking`）
 * 5. 外部画像アセットゼロでパステル調の2D料理イラストカードを描画するSVGジェネレータ（`renderDishCardSVG`）
 *    （ぴり辛の炎＆熱気ウェーブ、すっぱ珍味のぐるぐる渦＆ビリビリ稲妻演出にも対応）
 *
 * 【設計ポリシー：ストレスフリーな試行錯誤】
 * どの2〜3食材の組み合わせでも必ず25レシピのいずれかに着地し、
 * 「激辛・すっぱ・珍味なぞ料理」も含めてすべてレシピ図鑑に登録できます。
 * 失敗してもペナルティではなく、ひつじハムの「むぅう…😖」リアクションや経験値獲得として楽しめる設計です。
 *
 * ※ ブラウザ標準ESモジュール（依存ライブラリ・ビルド不要）として動作します。
 */

/**
 * @typedef {Object} IngredientDef
 * @property {string} id 食材を一意に識別するID
 * @property {string} name 表示用の日本語名
 * @property {string} emoji アイコン表示用の絵文字
 * @property {string} category 食材カテゴリ（'grain' | 'dairy' | 'protein' | 'sweetener' | 'seed' | 'fruit' | 'flavor' | 'spice'）
 * @property {'common' | 'uncommon' | 'rare'} rarity 採集・入手レア度
 * @property {string[]} tags 料理の傾向やキャラ嗜好判定に使うタグ配列
 * @property {string} color UIバッジやカード背景に使う代表カラー（HEX）
 * @property {string} desc 図鑑・パントリー用のひとこと説明
 */

/**
 * @typedef {'favorite' | 'tasty' | 'bad' | 'spicy' | 'sour'} DishTaste
 */

/**
 * @typedef {Object} RecipeDef
 * @property {string} id レシピを一意に識別するID（characters.js の favoriteRecipeIds と連動）
 * @property {string} name 料理名
 * @property {string} emoji 料理を表すメイン絵文字
 * @property {'favorite' | 'tasty' | 'mystery'} grade 料理ランク（大好物 / おいしい / なぞ料理）
 * @property {DishTaste} taste 味タイプ（'favorite' | 'tasty' | 'bad' | 'spicy' | 'sour'・3Dリアクション＆セリフ分岐用）
 * @property {boolean} isMystery おもしろ失敗・珍味なぞ料理フラグ（true でもレシピ図鑑へ登録可能）
 * @property {string[]} tags 料理タグ一覧
 * @property {string[]} requiredIngredients 厳密一致に必要な食材ID配列（汎用なぞ料理フォールバック枠は空配列）
 * @property {number} hunger 満腹度回復量
 * @property {number} mood 機嫌回復量
 * @property {number} energy 元気回復量
 * @property {number} coins 調理・試食で得られるごほうびコイン
 * @property {number} exp 獲得経験値
 * @property {string} accentColor カードの縁取り・アクセント色（HEX）
 * @property {string} bgColor カード背景のパステル基調色（HEX）
 * @property {string} desc 図鑑・完成モーダル用の料理説明文
 * @property {string} hint 図鑑で未解放／再調理時に見せるレシピヒント文
 * @property {'shortcake' | 'seed' | 'pudding' | 'cookie'} treatVisualId 3Dシーンで手に持つ・お皿に置くおやつメッシュID
 */

/**
 * 全12種の食材マスターデータ。
 * 新しい食材を追加する場合はここにエントリを足し、対応するレシピを `RECIPES` に追加します。
 * @type {IngredientDef[]}
 */
export const INGREDIENTS = [
  {
    id: 'flour',
    name: 'こむぎこ',
    emoji: '🌾',
    category: 'grain',
    rarity: 'common',
    tags: ['grain', 'baking'],
    color: '#F3E3C3',
    desc: 'ふわふわ生地のきほん素材。ケーキやクッキーに大かつやく！',
  },
  {
    id: 'milk',
    name: 'みるく',
    emoji: '🥛',
    category: 'dairy',
    rarity: 'common',
    tags: ['dairy', 'liquid'],
    color: '#EBF4FF',
    desc: '牧場しぼりのまろやかミルク。やさしい甘さがふわっと広がるよ。',
  },
  {
    id: 'egg',
    name: 'たまご',
    emoji: '🥚',
    category: 'protein',
    rarity: 'common',
    tags: ['protein', 'baking'],
    color: '#FDE8B6',
    desc: 'とれたてぷるぷるタマゴ。スフレやプリンをふんわり仕上げるよ。',
  },
  {
    id: 'sugar',
    name: 'おさとう',
    emoji: '🍬',
    category: 'sweetener',
    rarity: 'common',
    tags: ['sweet'],
    color: '#FFD7E8',
    desc: 'きらきら甘い魔法のこな。おやつ作りにかかせない定番！',
  },
  {
    id: 'rice',
    name: 'ほかほかごはん',
    emoji: '🍚',
    category: 'grain',
    rarity: 'common',
    tags: ['grain', 'savory'],
    color: '#FFF8E8',
    desc: 'つやつや炊きたてごはん。しっかりお腹にたまるあったか主食。',
  },
  {
    id: 'sunflower_seed',
    name: 'ひまわりのタネ',
    emoji: '🌻',
    category: 'seed',
    rarity: 'common',
    tags: ['seed', 'crunchy'],
    color: '#F5CA6A',
    desc: 'ハムスター界の王道ごちそう！カリッと香ばしい自慢のタネ。',
  },
  {
    id: 'strawberry',
    name: '完熟いちご',
    emoji: '🍓',
    category: 'fruit',
    rarity: 'uncommon',
    tags: ['berry', 'sweet', 'fruit'],
    color: '#FF8AA2',
    desc: '甘酸っぱくて真っ赤ないちご。見た目も味もスペシャル級！',
  },
  {
    id: 'cream',
    name: '生クリーム',
    emoji: '🍦',
    category: 'dairy',
    rarity: 'uncommon',
    tags: ['dairy', 'sweet', 'liquid'],
    color: '#FFF4DE',
    desc: '雲みたいにふわふわのホイップ。食べるとお口まわりにつきがち！',
  },
  {
    id: 'honey',
    name: '黄金はちみつ',
    emoji: '🍯',
    category: 'sweetener',
    rarity: 'rare',
    tags: ['sweet', 'rich'],
    color: '#F6B83B',
    desc: '森のみつばち特製とろ〜り蜂蜜。ぜいたくな香りが広がるレア食材。',
  },
  {
    id: 'cheese',
    name: 'ふわとろチーズ',
    emoji: '🧀',
    category: 'dairy',
    rarity: 'uncommon',
    tags: ['dairy', 'savory'],
    color: '#FFD166',
    desc: 'コクたっぷりまろやかチーズ。甘いお菓子にもごはんにも相性バツグン！',
  },
  {
    id: 'cocoa',
    name: 'ほろにがココア',
    emoji: '🍫',
    category: 'flavor',
    rarity: 'uncommon',
    tags: ['sweet', 'chocolate'],
    color: '#B57B5E',
    desc: '香り高いカカオパウダー。焼き菓子やスイーツをぐっとリッチにするよ。',
  },
  {
    id: 'chili',
    name: 'ぴり辛とうがらし',
    emoji: '🌶️',
    category: 'spice',
    rarity: 'uncommon',
    tags: ['spicy'],
    color: '#FF6B5E',
    desc: 'ちょっぴり刺激的な赤いスパイス。混ぜると予想外のびっくり料理に…！？',
  },
];

/**
 * 新規ゲーム開始時の初期パントリー在庫数。
 * プレイヤーが初回から大好物・日常料理・なぞ料理をすぐ試せるよう余裕を持たせています。
 * @type {Record<string, number>}
 */
export const STARTER_PANTRY = {
  flour: 4,
  milk: 4,
  egg: 3,
  sugar: 4,
  rice: 3,
  sunflower_seed: 4,
  strawberry: 3,
  cream: 3,
  honey: 2,
  cheese: 2,
  cocoa: 2,
  chili: 1,
};

/**
 * 全25種のレシピマスターデータ（Phase 2 拡張版）。
 * - 大好物料理（favorite）: 6種（characters.js の sheep_hamster.favoriteRecipeIds と対応）
 * - おいしい日常料理（tasty）: 11種（2食材・3食材の王道おうちメニュー）
 * - おもしろ珍味／なぞ料理（mystery）: 8種（専用コンボ珍味4種 ＋ 汎用フォールバック枠4種・すべて図鑑登録OK！）
 * @type {RecipeDef[]}
 */
export const RECIPES = [
  // ===========================================================================
  // 1. 大好物料理（6種）— 与えると特大リアクション＆拗ね・怒りから一発仲直り！
  // ===========================================================================
  {
    id: 'special_shortcake',
    name: 'スペシャルいちごショート',
    emoji: '🍰',
    grade: 'favorite',
    taste: 'favorite',
    isMystery: false,
    tags: ['sweet', 'berry', 'dairy'],
    requiredIngredients: ['flour', 'cream', 'strawberry'],
    hunger: 38,
    mood: 36,
    energy: 14,
    coins: 22,
    exp: 30,
    accentColor: '#FF6B8B',
    bgColor: '#FFF0F4',
    desc: 'ふわふわスポンジと雲みたいな生クリームに完熟いちごがどーん！ひつじハムのだいすきな王道ケーキ。',
    hint: 'こむぎこ ＋ 生クリーム ＋ 完熟いちご',
    treatVisualId: 'shortcake',
  },
  {
    id: 'honey_sunflower_cookie',
    name: 'はちみつタネクッキー',
    emoji: '🍪',
    grade: 'favorite',
    taste: 'favorite',
    isMystery: false,
    tags: ['sweet', 'seed'],
    requiredIngredients: ['flour', 'sunflower_seed', 'honey'],
    hunger: 34,
    mood: 35,
    energy: 16,
    coins: 24,
    exp: 30,
    accentColor: '#E09132',
    bgColor: '#FFF6E5',
    desc: 'カリッと香ばしいひまわりのタネに黄金はちみつがとろり。ほっぺに詰めたくなるサクサクごほうび！',
    hint: 'こむぎこ ＋ ひまわりのタネ ＋ 黄金はちみつ',
    treatVisualId: 'cookie',
  },
  {
    id: 'fluffy_cheese_souffle',
    name: 'ふわふわチーズスフレ',
    emoji: '🍮',
    grade: 'favorite',
    taste: 'favorite',
    isMystery: false,
    tags: ['sweet', 'dairy'],
    requiredIngredients: ['egg', 'milk', 'cheese'],
    hunger: 36,
    mood: 34,
    energy: 15,
    coins: 22,
    exp: 28,
    accentColor: '#E8A817',
    bgColor: '#FFF9E2',
    desc: 'スプーンを入れるとしゅわっと溶ける夢ごこちスフレ。ひつじハムのふわふわ毛並みそっくり！',
    hint: 'たまご ＋ みるく ＋ ふわとろチーズ',
    treatVisualId: 'pudding',
  },
  {
    id: 'royal_berry_parfait',
    name: '夢みるベリーパフェ',
    emoji: '🍨',
    grade: 'favorite',
    taste: 'favorite',
    isMystery: false,
    tags: ['sweet', 'berry', 'dairy'],
    requiredIngredients: ['strawberry', 'cream', 'honey'],
    hunger: 32,
    mood: 40,
    energy: 14,
    coins: 26,
    exp: 32,
    accentColor: '#E05B9E',
    bgColor: '#FCEEFF',
    desc: '完熟いちごと生クリームに黄金はちみつをとろ〜りかけた宝石パフェ。一口で目がキラキラ星に！',
    hint: '完熟いちご ＋ 生クリーム ＋ 黄金はちみつ',
    treatVisualId: 'shortcake',
  },
  {
    id: 'berry_crepe_bouquet',
    name: 'いちごクレープブーケ',
    emoji: '💐',
    grade: 'favorite',
    taste: 'favorite',
    isMystery: false,
    tags: ['sweet', 'berry', 'baking'],
    requiredIngredients: ['flour', 'egg', 'strawberry'],
    hunger: 35,
    mood: 38,
    energy: 15,
    coins: 24,
    exp: 30,
    accentColor: '#FF6E9C',
    bgColor: '#FFF0F6',
    desc: 'もちもち薄焼きクレープで完熟いちごを花束みたいにくるりん！香りも見た目もときめく大好物スイーツ。',
    hint: 'こむぎこ ＋ たまご ＋ 完熟いちご',
    treatVisualId: 'shortcake',
  },
  {
    id: 'golden_honey_toast',
    name: '黄金ハニートースト',
    emoji: '🍞',
    grade: 'favorite',
    taste: 'favorite',
    isMystery: false,
    tags: ['sweet', 'dairy', 'baking'],
    requiredIngredients: ['flour', 'milk', 'honey'],
    hunger: 38,
    mood: 36,
    energy: 16,
    coins: 25,
    exp: 32,
    accentColor: '#E59A28',
    bgColor: '#FFF8E6',
    desc: 'みるく仕込みの厚切りトーストに黄金はちみつがじゅわ〜っと染みこんだ宝石パン！外サク中ふわの大好物。',
    hint: 'こむぎこ ＋ みるく ＋ 黄金はちみつ',
    treatVisualId: 'shortcake',
  },

  // ===========================================================================
  // 2. おいしい日常料理（11種）— 手軽な2食材・3食材のしあわせおうちメニュー
  // ===========================================================================
  {
    id: 'custard_pudding',
    name: 'ぷるぷるカスタードプリン',
    emoji: '🍮',
    grade: 'tasty',
    taste: 'tasty',
    isMystery: false,
    tags: ['sweet', 'dairy'],
    requiredIngredients: ['egg', 'milk', 'sugar'],
    hunger: 28,
    mood: 22,
    energy: 10,
    coins: 12,
    exp: 18,
    accentColor: '#F09D2B',
    bgColor: '#FFF8E6',
    desc: 'お皿の上でぷるぷる揺れるやさしい甘さの定番カスタードプリン。',
    hint: 'たまご ＋ みるく ＋ おさとう',
    treatVisualId: 'pudding',
  },
  {
    id: 'choco_cookie',
    name: 'さくさくチョコクッキー',
    emoji: '🍪',
    grade: 'tasty',
    taste: 'tasty',
    isMystery: false,
    tags: ['sweet', 'chocolate'],
    requiredIngredients: ['flour', 'cocoa', 'sugar'],
    hunger: 26,
    mood: 24,
    energy: 11,
    coins: 13,
    exp: 18,
    accentColor: '#9C6244',
    bgColor: '#F9EFEA',
    desc: 'ほろにがココアが香る焼き立てクッキー。午後のティータイムにぴったり！',
    hint: 'こむぎこ ＋ ほろにがココア ＋ おさとう',
    treatVisualId: 'cookie',
  },
  {
    id: 'strawberry_milk',
    name: 'いちごみるく',
    emoji: '🍓',
    grade: 'tasty',
    taste: 'tasty',
    isMystery: false,
    tags: ['sweet', 'berry', 'dairy'],
    requiredIngredients: ['strawberry', 'milk'],
    hunger: 20,
    mood: 22,
    energy: 12,
    coins: 10,
    exp: 15,
    accentColor: '#FF7FA0',
    bgColor: '#FFF0F5',
    desc: 'つぶつぶ完熟いちごをたっぷり混ぜたピンクのしあわせドリンク。',
    hint: '完熟いちご ＋ みるく',
    treatVisualId: 'pudding',
  },
  {
    id: 'sunflower_onigiri',
    name: 'タネ入り香ばしおにぎり',
    emoji: '🍙',
    grade: 'tasty',
    taste: 'tasty',
    isMystery: false,
    tags: ['savory', 'seed'],
    requiredIngredients: ['rice', 'sunflower_seed'],
    hunger: 32,
    mood: 18,
    energy: 14,
    coins: 10,
    exp: 15,
    accentColor: '#67A36B',
    bgColor: '#EFF9EE',
    desc: 'ほかほかごはんにカリカリのひまわりのタネを混ぜこんだハムスター流おにぎり！',
    hint: 'ほかほかごはん ＋ ひまわりのタネ',
    treatVisualId: 'seed',
  },
  {
    id: 'cheese_omurice',
    name: 'とろとろチーズオムライス',
    emoji: '🍳',
    grade: 'tasty',
    taste: 'tasty',
    isMystery: false,
    tags: ['savory', 'dairy'],
    requiredIngredients: ['rice', 'egg', 'cheese'],
    hunger: 36,
    mood: 22,
    energy: 16,
    coins: 15,
    exp: 20,
    accentColor: '#F09B36',
    bgColor: '#FFF6E6',
    desc: 'ふわとろタマゴと伸び〜るチーズがごはんに絡む、おなかいっぱい満腹メニュー！',
    hint: 'ほかほかごはん ＋ たまご ＋ ふわとろチーズ',
    treatVisualId: 'pudding',
  },
  {
    id: 'honey_pancake',
    name: 'はちみつふわふわパンケーキ',
    emoji: '🥞',
    grade: 'tasty',
    taste: 'tasty',
    isMystery: false,
    tags: ['sweet'],
    requiredIngredients: ['flour', 'egg', 'honey'],
    hunger: 30,
    mood: 26,
    energy: 14,
    coins: 16,
    exp: 22,
    accentColor: '#E59638',
    bgColor: '#FFF7E8',
    desc: 'きつね色に焼いた厚焼きパンケーキに黄金はちみつをとろ〜りかけたごちそう！',
    hint: 'こむぎこ ＋ たまご ＋ 黄金はちみつ',
    treatVisualId: 'shortcake',
  },
  {
    id: 'cocoa_truffle',
    name: 'とろける生チョコトリュフ',
    emoji: '🍫',
    grade: 'tasty',
    taste: 'tasty',
    isMystery: false,
    tags: ['sweet', 'chocolate', 'dairy'],
    requiredIngredients: ['cocoa', 'cream'],
    hunger: 22,
    mood: 25,
    energy: 10,
    coins: 14,
    exp: 16,
    accentColor: '#7E4E3D',
    bgColor: '#F6ECE8',
    desc: '生クリームとココアをじっくり練り上げた、お口でほろっと溶ける贅沢トリュフ。',
    hint: 'ほろにがココア ＋ 生クリーム',
    treatVisualId: 'cookie',
  },
  {
    id: 'rare_cheese_berry',
    name: 'レアチーズいちご',
    emoji: '🍰',
    grade: 'tasty',
    taste: 'tasty',
    isMystery: false,
    tags: ['sweet', 'berry', 'dairy'],
    requiredIngredients: ['cheese', 'cream', 'strawberry'],
    hunger: 28,
    mood: 27,
    energy: 12,
    coins: 17,
    exp: 22,
    accentColor: '#F26B8A',
    bgColor: '#FFF2F6',
    desc: 'ひんやりなめらかレアチーズに完熟いちごの甘酸っぱさがきゅんっ！お口でふわっと溶ける上品デザート。',
    hint: 'ふわとろチーズ ＋ 生クリーム ＋ 完熟いちご',
    treatVisualId: 'shortcake',
  },
  {
    id: 'choco_milk_latte',
    name: 'ほっこりチョコミルク',
    emoji: '☕',
    grade: 'tasty',
    taste: 'tasty',
    isMystery: false,
    tags: ['sweet', 'chocolate', 'dairy'],
    requiredIngredients: ['cocoa', 'milk'],
    hunger: 20,
    mood: 23,
    energy: 14,
    coins: 11,
    exp: 16,
    accentColor: '#9A634A',
    bgColor: '#F8EFEA',
    desc: 'あったかみるくにほろにがココアを溶かした癒しの一杯。おひげみたいに泡がついちゃうかも♪',
    hint: 'ほろにがココア ＋ みるく',
    treatVisualId: 'pudding',
  },
  {
    id: 'sweet_tamagoyaki',
    name: 'あまふわ玉子焼き',
    emoji: '🍳',
    grade: 'tasty',
    taste: 'tasty',
    isMystery: false,
    tags: ['sweet', 'protein'],
    requiredIngredients: ['egg', 'sugar'],
    hunger: 26,
    mood: 20,
    energy: 14,
    coins: 10,
    exp: 15,
    accentColor: '#F2B029',
    bgColor: '#FFF9E5',
    desc: 'くるくる丁寧に巻いた甘めのふわとろ玉子焼き。おやつにも朝ごはんにもぴったりのやさしい味！',
    hint: 'たまご ＋ おさとう',
    treatVisualId: 'pudding',
  },
  {
    id: 'milk_cheese_risotto',
    name: 'とろとろチーズリゾット',
    emoji: '🍲',
    grade: 'tasty',
    taste: 'tasty',
    isMystery: false,
    tags: ['savory', 'dairy'],
    requiredIngredients: ['rice', 'milk', 'cheese'],
    hunger: 36,
    mood: 24,
    energy: 16,
    coins: 16,
    exp: 21,
    accentColor: '#E8A534',
    bgColor: '#FFF7E8',
    desc: 'ほかほかごはんをみるくとチーズでコトコト煮込んだクリーミーリゾット。体のしんからぽかぽかに！',
    hint: 'ほかほかごはん ＋ みるく ＋ ふわとろチーズ',
    treatVisualId: 'pudding',
  },

  // ===========================================================================
  // 3. おもしろ珍味／なぞ料理（8種）
  //    — 食べると「むぅう…😖」リアクション発生＆すべてレシピ図鑑に登録OK！
  //    前半4種：特定コンボで誕生する個性派びっくり珍味
  //    後半4種：レシピ未定義コンボを受け止める安心フォールバック枠
  // ===========================================================================
  {
    id: 'chili_milk_soup',
    name: '激辛ミルクポタージュ',
    emoji: '🌶️',
    grade: 'mystery',
    taste: 'spicy',
    isMystery: true,
    tags: ['spicy', 'dairy', 'mystery'],
    requiredIngredients: ['chili', 'milk'],
    hunger: 16,
    mood: 6,
    energy: 14,
    coins: 9,
    exp: 14,
    accentColor: '#F25444',
    bgColor: '#FFF0EC',
    desc: 'まろやかそうな見た目なのに一口でボーッ🔥と火をふく衝撃ポタージュ！ほっぺが真っ赤になっちゃう！',
    hint: 'みるくに赤いスパイスを混ぜると…！？',
    treatVisualId: 'pudding',
  },
  {
    id: 'bitter_cocoa_rice',
    name: 'ほろにがココアごはん',
    emoji: '🍫',
    grade: 'mystery',
    taste: 'bad',
    isMystery: true,
    tags: ['chocolate', 'savory', 'mystery'],
    requiredIngredients: ['cocoa', 'rice'],
    hunger: 18,
    mood: 5,
    energy: 9,
    coins: 8,
    exp: 13,
    accentColor: '#7F5647',
    bgColor: '#F4ECE9',
    desc: '湯気とともに甘いカカオと炊きたて米がせめぎ合う問題作！むぅう…と言いつつ図鑑にはしっかり残る珍味。',
    hint: 'ほかほかごはんにココアをかけると…！？',
    treatVisualId: 'cookie',
  },
  {
    id: 'chaos_sour_cheese',
    name: 'むぅう…カオスチーズ団子',
    emoji: '😖',
    grade: 'mystery',
    taste: 'sour',
    isMystery: true,
    tags: ['spicy', 'chocolate', 'dairy', 'mystery'],
    requiredIngredients: ['cheese', 'cocoa', 'chili'],
    hunger: 15,
    mood: 5,
    energy: 11,
    coins: 11,
    exp: 16,
    accentColor: '#9C6ADE',
    bgColor: '#F6F0FF',
    desc: 'コクと苦みと辛みが謎の化学反応を起こし、なぜかキョーレツにすっぱい団子に！？顔がきゅーっとなる一撃！',
    hint: 'チーズとココアととうがらしの禁断トリオ…',
    treatVisualId: 'cookie',
  },
  {
    id: 'mystery_seed_jelly',
    name: 'ぶよぶよタネゼリー',
    emoji: '🫧',
    grade: 'mystery',
    taste: 'sour',
    isMystery: true,
    tags: ['seed', 'dairy', 'spicy', 'mystery'],
    requiredIngredients: ['sunflower_seed', 'milk', 'chili'],
    hunger: 16,
    mood: 6,
    energy: 10,
    coins: 11,
    exp: 16,
    accentColor: '#66A6B8',
    bgColor: '#EEF9FB',
    desc: 'ぷるぷる通り越してぶよぶよ揺れる謎ゼリーの中にカリッとタネ！刺激的なすっぱさで目がしょぼしょぼに！',
    hint: 'タネとみるくととうがらしの衝撃ぷるぷる…',
    treatVisualId: 'pudding',
  },
  {
    id: 'spicy_chaos_cake',
    name: 'ぴり辛びっくりケーキ',
    emoji: '🔥',
    grade: 'mystery',
    taste: 'spicy',
    isMystery: true,
    tags: ['spicy', 'mystery'],
    requiredIngredients: [],
    hunger: 16,
    mood: 8,
    energy: 12,
    coins: 8,
    exp: 12,
    accentColor: '#EE5A4F',
    bgColor: '#FFF0EE',
    desc: '甘い香りの奥からメラメラ辛さが飛び出す衝撃作！なぜか笑いながら完食できちゃう。',
    hint: 'ぴり辛とうがらしを甘い材料などと混ぜると誕生するかも…！？',
    treatVisualId: 'shortcake',
  },
  {
    id: 'mystery_onigiri',
    name: 'なぞのおむすび',
    emoji: '🍙',
    grade: 'mystery',
    taste: 'bad',
    isMystery: true,
    tags: ['savory', 'mystery'],
    requiredIngredients: [],
    hunger: 20,
    mood: 8,
    energy: 10,
    coins: 7,
    exp: 12,
    accentColor: '#8B74C4',
    bgColor: '#F4F0FF',
    desc: '予想外の具材をぎゅっと握ったミステリアスおむすび。断面を見るまで何味かわからない！',
    hint: 'ほかほかごはんをレシピにない意外な組み合わせで混ぜてみよう！',
    treatVisualId: 'seed',
  },
  {
    id: 'rainbow_slime_pudding',
    name: 'なぞのキラキラぷりん',
    emoji: '🌈',
    grade: 'mystery',
    taste: 'bad',
    isMystery: true,
    tags: ['dairy', 'mystery'],
    requiredIngredients: [],
    hunger: 18,
    mood: 10,
    energy: 10,
    coins: 8,
    exp: 12,
    accentColor: '#7C83E5',
    bgColor: '#F0F4FF',
    desc: '七色にぷるぷる光るふしぎな液体スイーツ！？不思議と元気が出るゆめかわ味。',
    hint: 'みるくや生クリームを不思議な組み合わせで混ぜてみよう！',
    treatVisualId: 'pudding',
  },
  {
    id: 'charcoal_biscuit',
    name: 'こんがりなぞクッキー',
    emoji: '🪨',
    grade: 'mystery',
    taste: 'bad',
    isMystery: true,
    tags: ['mystery'],
    requiredIngredients: [],
    hunger: 15,
    mood: 6,
    energy: 8,
    coins: 6,
    exp: 10,
    accentColor: '#8C7B75',
    bgColor: '#F4F1EF',
    desc: 'ちょっぴり焼きすぎた（？）カチコチなぞクッキー。カリカリかじると意外と香ばしい！',
    hint: 'レシピにない自由な組み合わせから生まれる幻（？）の一品！',
    treatVisualId: 'cookie',
  },
];

// -----------------------------------------------------------------------------
// 高速検索用の内部マップ（O(1)ルックアップ）
// -----------------------------------------------------------------------------

/** @type {Map<string, IngredientDef>} */
const INGREDIENT_BY_ID = new Map(INGREDIENTS.map((item) => [item.id, item]));

/** @type {Map<string, RecipeDef>} */
const RECIPE_BY_ID = new Map(RECIPES.map((recipe) => [recipe.id, recipe]));

/**
 * 厳密一致判定の対象となる3食材レシピ一覧。
 * 専用コンボを持つ珍味・なぞ料理（requiredIngredients.length === 3）も含めて評価します。
 */
const EXACT_THREE_RECIPES = RECIPES.filter(
  (recipe) => Array.isArray(recipe.requiredIngredients) && recipe.requiredIngredients.length === 3
);

/**
 * 厳密一致判定の対象となる2食材レシピ一覧。
 * 専用コンボを持つ珍味・なぞ料理（requiredIngredients.length === 2）も含めて評価します。
 */
const EXACT_TWO_RECIPES = RECIPES.filter(
  (recipe) => Array.isArray(recipe.requiredIngredients) && recipe.requiredIngredients.length === 2
);

/** 「むぅう…😖」系リアクション（まずい・激辛・すっぱい）を発生させる味タイプ集合 */
const BAD_TASTE_TYPES = new Set(['bad', 'spicy', 'sour']);

/**
 * IDから食材定義を取得します。見つからない場合は `null` を返します。
 *
 * @param {string} id 食材ID（例: 'strawberry'）
 * @returns {IngredientDef | null} 食材定義オブジェクト、または `null`
 */
export function getIngredientById(id) {
  return INGREDIENT_BY_ID.get(id) ?? null;
}

/**
 * IDからレシピ定義を取得します。見つからない場合は `null` を返します。
 *
 * @param {string} id レシピID（例: 'special_shortcake'）
 * @returns {RecipeDef | null} レシピ定義オブジェクト、または `null`
 */
export function getRecipeById(id) {
  return RECIPE_BY_ID.get(id) ?? null;
}

/**
 * 指定された重複なし食材集合が、対象レシピの必須食材セットと完全一致するかを判定します。
 * （投入順序には依存しません）
 *
 * @param {Set<string>} uniqueSet プレイヤーが選んだ重複除去済み食材IDセット
 * @param {RecipeDef} recipe 判定対象レシピ
 * @returns {boolean} 完全一致していれば `true`
 */
function isExactRecipeMatch(uniqueSet, recipe) {
  if (uniqueSet.size !== recipe.requiredIngredients.length) {
    return false;
  }
  return recipe.requiredIngredients.every((reqId) => uniqueSet.has(reqId));
}

/**
 * 選択された食材ID配列とキャラクター情報から、完成する料理と各種ボーナス・味タイプ判定を評価します。
 *
 * 【評価の優先順位】
 * 1. 3食材レシピとの完全一致（大好物・日常料理・専用コンボ珍味を含む／順不同・重複入力安全処理）
 * 2. 2食材レシピとの完全一致（日常料理・専用コンボ珍味を含む／順不同・重複入力安全処理）
 * 3. 汎用なぞ料理フォールバック
 *    - `chili` を含む -> `spicy_chaos_cake`（taste: 'spicy'）
 *    - `rice` を含む -> `mystery_onigiri`（taste: 'bad'）
 *    - `milk` または `cream` を含む -> `rainbow_slime_pudding`（taste: 'bad'）
 * 4. 最終フォールバック -> `charcoal_biscuit`（taste: 'bad'）
 *
 * @param {string[]} selectedIngredientIds 選択された食材ID配列（2〜3個想定）
 * @param {{ favoriteRecipeIds?: string[] } | null | undefined} [character] 対象キャラクター定義（省略時はレシピの grade で好物判定）
 * @returns {{
 *   recipe: RecipeDef,
 *   isFavorite: boolean,
 *   isMystery: boolean,
 *   canInstantReconcile: boolean,
 *   taste: DishTaste,
 *   isBadTaste: boolean
 * }} 調理評価結果
 */
export function evaluateCooking(selectedIngredientIds, character) {
  // 不正な値や重複食材を安全に正規化する
  const normalizedIds = Array.isArray(selectedIngredientIds)
    ? selectedIngredientIds.filter((id) => typeof id === 'string' && id.length > 0)
    : [];
  const uniqueSet = new Set(normalizedIds);

  /** @type {RecipeDef | undefined} */
  let matchedRecipe;

  // 1. 3食材レシピとの完全一致を最優先で検索
  if (uniqueSet.size === 3) {
    matchedRecipe = EXACT_THREE_RECIPES.find((recipe) => isExactRecipeMatch(uniqueSet, recipe));
  }

  // 2. 2食材レシピとの完全一致を検索（重複食材でユニーク数2になった場合も優雅に対応）
  if (!matchedRecipe && uniqueSet.size === 2) {
    matchedRecipe = EXACT_TWO_RECIPES.find((recipe) => isExactRecipeMatch(uniqueSet, recipe));
  }

  // 3. 該当レシピがない場合、食材の特徴に応じた楽しいなぞ料理へフォールバック
  if (!matchedRecipe) {
    if (uniqueSet.has('chili')) {
      matchedRecipe = RECIPE_BY_ID.get('spicy_chaos_cake');
    } else if (uniqueSet.has('rice')) {
      matchedRecipe = RECIPE_BY_ID.get('mystery_onigiri');
    } else if (uniqueSet.has('milk') || uniqueSet.has('cream')) {
      matchedRecipe = RECIPE_BY_ID.get('rainbow_slime_pudding');
    } else {
      matchedRecipe = RECIPE_BY_ID.get('charcoal_biscuit');
    }
  }

  // 万一マップ解決に失敗した場合の最終安全ガード
  const recipe = matchedRecipe || RECIPES[RECIPES.length - 1];
  const isMystery = Boolean(recipe.isMystery);

  // キャラクター個別の大好物リストがあればそちらを優先（オリキャラごとに好物を変えられる設計）
  const hasCharacterFavorites = Array.isArray(character?.favoriteRecipeIds);
  const isFavorite = hasCharacterFavorites
    ? character.favoriteRecipeIds.includes(recipe.id)
    : recipe.grade === 'favorite';

  // 大好物かつ通常料理（非なぞ料理）なら、拗ね・激おこから一発で仲直り可能
  const canInstantReconcile = Boolean(isFavorite && !isMystery);

  // 味タイプ（favorite / tasty / bad / spicy / sour）と「むぅう…😖」系フラグ
  /** @type {DishTaste} */
  const taste =
    recipe.taste || (isMystery ? 'bad' : recipe.grade === 'favorite' ? 'favorite' : 'tasty');
  const isBadTaste = BAD_TASTE_TYPES.has(taste);

  return {
    recipe,
    isFavorite,
    isMystery,
    canInstantReconcile,
    taste,
    isBadTaste,
  };
}

// -----------------------------------------------------------------------------
// 2D パステル料理カード SVG レンダラー（外部アセット不要・完全自己完結）
// -----------------------------------------------------------------------------

/** 同一ページに複数カードを並べても <defs> ID が衝突しないようにするための連番カウンタ */
let dishCardSvgCounter = 0;

/**
 * SVG属性・テキストノードへ安全に埋め込むためのXMLエスケープ処理。
 *
 * @param {unknown} value エスケープ対象の文字列
 * @returns {string} エスケープ済み文字列
 */
function escapeXml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/**
 * キラキラ4芒星パスを生成する小さなヘルパー。
 *
 * @param {number} cx 中心X座標
 * @param {number} cy 中心Y座標
 * @param {number} r 半径
 * @param {string} fill 塗りつぶし色
 * @param {number} [opacity=0.9] 不透明度
 * @returns {string} SVG `<path>` 要素文字列
 */
function sparklePath(cx, cy, r, fill, opacity = 0.9) {
  const inner = (r * 0.22).toFixed(2);
  const d = [
    `M ${cx} ${cy - r}`,
    `Q ${cx} ${cy - Number(inner)} ${cx + r} ${cy}`,
    `Q ${cx + Number(inner)} ${cy} ${cx} ${cy + r}`,
    `Q ${cx} ${cy + Number(inner)} ${cx - r} ${cy}`,
    `Q ${cx - Number(inner)} ${cy} ${cx} ${cy - r} Z`,
  ].join(' ');
  return `<path d="${d}" fill="${fill}" opacity="${opacity}" />`;
}

/**
 * 料理レシピをかわいいパステル調の2D料理カードSVG（`viewBox="0 0 220 150"`）として描画します。
 * 外部画像やCSSファイルに一切依存せず、そのまま `innerHTML` 等へ挿入して使えます。
 * - `taste === 'spicy'`：かわいい炎＆ゆらゆら熱気ウェーブ装飾
 * - `taste === 'sour'`：すっぱぐるぐる渦＆ビリビリ稲妻装飾
 * - その他なぞ料理（`bad`）：もくもく不思議雲＆ハテナ装飾
 * - 通常・大好物：キラキラ4芒星＆パステルハート装飾
 *
 * @param {RecipeDef} recipe 描画対象のレシピ定義
 * @param {{ isFavorite?: boolean, isNew?: boolean }} [options={}] バッジ表示オプション
 * @returns {string} インライン埋め込み可能な `<svg ...>...</svg>` 文字列
 */
export function renderDishCardSVG(recipe, { isFavorite = false, isNew = false } = {}) {
  const safeRecipe = recipe && typeof recipe === 'object' ? recipe : RECIPES[RECIPES.length - 1];
  const uid = ++dishCardSvgCounter;
  const safeIdKey = String(safeRecipe.id || 'dish').replace(/[^a-zA-Z0-9_-]/g, '');

  const bgGradId = `dish-bg-${safeIdKey}-${uid}`;
  const haloGradId = `dish-halo-${safeIdKey}-${uid}`;
  const plateGradId = `dish-plate-${safeIdKey}-${uid}`;

  const isMystery = Boolean(safeRecipe.isMystery);
  const showFavorite = Boolean(isFavorite && !isMystery);
  const taste =
    safeRecipe.taste || (isMystery ? 'bad' : showFavorite ? 'favorite' : 'tasty');

  const accentColor = escapeXml(safeRecipe.accentColor || '#FF8FA3');
  const bgColor = escapeXml(safeRecipe.bgColor || '#FFF5F7');
  const emoji = escapeXml(safeRecipe.emoji || '🍽️');
  const ariaLabel = escapeXml(safeRecipe.name || 'おりょうりカード');

  // 味タイプ・状態に応じた左上ステータスバッジ（大好物 / ぴり辛 / すっぱ / なぞ料理 / おいしい）
  let leftBadgeFill = accentColor;
  let leftBadgeText = '♪ おいしい';
  let leftBadgeWidth = 70;

  if (showFavorite) {
    leftBadgeFill = '#FF6B8B';
    leftBadgeText = '★ だいすき';
    leftBadgeWidth = 74;
  } else if (taste === 'spicy') {
    leftBadgeFill = '#E94E3C';
    leftBadgeText = '🔥 ぴり辛！';
    leftBadgeWidth = 74;
  } else if (taste === 'sour') {
    leftBadgeFill = '#8C5FD9';
    leftBadgeText = '😖 すっぱ!?';
    leftBadgeWidth = 78;
  } else if (isMystery) {
    leftBadgeFill = '#7B66B8';
    leftBadgeText = '？ なぞ料理';
    leftBadgeWidth = 74;
  }

  // 左上バッジ（パステル丸角ピル）
  const leftBadgeSvg = `
    <g transform="translate(14, 14)">
      <rect x="0" y="0" width="${leftBadgeWidth}" height="22" rx="11" fill="${leftBadgeFill}" />
      <rect x="1.5" y="1.5" width="${leftBadgeWidth - 3}" height="19" rx="9.5" fill="none" stroke="#FFFFFF" stroke-opacity="0.45" stroke-width="1" />
      <text x="${leftBadgeWidth / 2}" y="11.5" text-anchor="middle" dominant-baseline="central"
        font-family="'Hiragino Maru Gothic ProN', 'Yu Gothic', 'Meiryo', sans-serif"
        font-size="10.5" font-weight="700" fill="#FFFFFF">${leftBadgeText}</text>
    </g>
  `;

  // 初回発見時のみ表示する右上「NEW!」リボンバッジ
  const newBadgeSvg = isNew
    ? `
    <g transform="translate(158, 14)">
      <rect x="0" y="0" width="48" height="22" rx="11" fill="#FF8C2E" />
      <rect x="1.5" y="1.5" width="45" height="19" rx="9.5" fill="none" stroke="#FFF4C2" stroke-width="1.2" />
      <text x="24" y="11.5" text-anchor="middle" dominant-baseline="central"
        font-family="'Hiragino Maru Gothic ProN', 'Rounded Mplus 1c', sans-serif"
        font-size="10.5" font-weight="800" letter-spacing="0.6" fill="#FFFFFF">NEW!</text>
    </g>
  `
    : '';

  // 背景デコレーション：taste に応じて炎・すっぱ渦＆稲妻・ふしぎ煙・キラキラ星を出し分け
  let decorSvg = '';
  if (taste === 'spicy') {
    decorSvg = `
    <!-- 激辛・ぴり辛用のキュートなミニ炎＆ゆらゆら熱気ウェーブ装飾 -->
    <g data-taste-decor="spicy">
      <!-- 左右のかわいい2層ミニ炎 -->
      <g transform="translate(41, 74)">
        <path d="M 0 -16 C 6 -8, 10 -1, 7 7 C 5 12, -5 12, -7 7 C -10 -1, -5 -6, -2 -10 C -1 -12, 0 -14, 0 -16 Z" fill="#FF6242" opacity="0.88" />
        <path d="M 0 -7 C 3 -2, 5 2, 3.5 6.5 C 2 9, -2 9, -3.5 6.5 C -5 2, -2.5 -2, 0 -7 Z" fill="#FFD452" opacity="0.95" />
      </g>
      <g transform="translate(179, 74)">
        <path d="M 0 -16 C 6 -8, 10 -1, 7 7 C 5 12, -5 12, -7 7 C -10 -1, -5 -6, -2 -10 C -1 -12, 0 -14, 0 -16 Z" fill="#FF6242" opacity="0.88" />
        <path d="M 0 -7 C 3 -2, 5 2, 3.5 6.5 C 2 9, -2 9, -3.5 6.5 C -5 2, -2.5 -2, 0 -7 Z" fill="#FFD452" opacity="0.95" />
      </g>
      <!-- 立ちのぼる熱気ウェーブ（ヒートスクイグル） -->
      <g fill="none" stroke="#FF5744" stroke-width="2.3" stroke-linecap="round" opacity="0.68">
        <path d="M 60 88 C 52 78, 67 68, 59 56 C 54 49, 62 43, 58 38" />
        <path d="M 160 88 C 168 78, 153 68, 161 56 C 166 49, 158 43, 162 38" />
      </g>
      <g fill="none" stroke="#FF8F3D" stroke-width="2" stroke-linecap="round" opacity="0.72">
        <path d="M 102 39 C 97 33, 106 27, 101 21" />
        <path d="M 118 39 C 113 33, 122 27, 117 21" />
      </g>
      <!-- 火花ドット＆びっくりマーク -->
      <circle cx="33" cy="51" r="2.8" fill="#FF8F3D" opacity="0.82" />
      <circle cx="187" cy="52" r="2.8" fill="#FF8F3D" opacity="0.82" />
      <circle cx="52" cy="44" r="2.1" fill="#FFD452" opacity="0.9" />
      <circle cx="168" cy="44" r="2.1" fill="#FFD452" opacity="0.9" />
      <g fill="#E94E3C" font-family="'Hiragino Maru Gothic ProN', sans-serif" font-weight="800" opacity="0.78">
        <text x="46" y="106" font-size="13" transform="rotate(-12 46 106)">!</text>
        <text x="171" y="105" font-size="13" transform="rotate(14 171 105)">!</text>
      </g>
    </g>
  `;
  } else if (taste === 'sour') {
    decorSvg = `
    <!-- すっぱ珍味用のきゅーっとぐるぐる渦＆ビリビリ稲妻スクイグル装飾 -->
    <g data-taste-decor="sour">
      <!-- 左右のコミカルなぐるぐる渦巻き -->
      <g fill="none" stroke="#9B6ADE" stroke-width="2.2" stroke-linecap="round" opacity="0.78">
        <path d="M 42 66 C 42 63, 46 63, 46 66 C 46 71, 38 72, 37 66 C 36 59, 48 57, 51 65 C 53 73, 40 78, 33 71" />
        <path d="M 178 66 C 178 63, 174 63, 174 66 C 174 71, 182 72, 183 66 C 184 59, 172 57, 169 65 C 167 73, 180 78, 187 71" />
      </g>
      <!-- すっぱ刺激のビリビリ稲妻スクイグル -->
      <g fill="none" stroke="#EAB816" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" opacity="0.9">
        <path d="M 55 96 L 62 87 L 57 85 L 65 75" />
        <path d="M 165 96 L 158 87 L 163 85 L 155 75" />
        <path d="M 113 19 L 106 29 L 112 29 L 107 39" />
      </g>
      <!-- 顔がきゅーっとなる波々スクイグル＆レモン色ドット -->
      <g fill="none" stroke="#8C5FD9" stroke-width="1.8" stroke-linecap="round" opacity="0.62">
        <path d="M 29 93 Q 34 88 38 93 Q 42 98 47 93" />
        <path d="M 173 93 Q 178 88 182 93 Q 186 98 191 93" />
      </g>
      <circle cx="56" cy="46" r="2.8" fill="#EAB816" opacity="0.86" />
      <circle cx="164" cy="46" r="2.8" fill="#EAB816" opacity="0.86" />
      <circle cx="34" cy="50" r="2.2" fill="#9B6ADE" opacity="0.65" />
      <circle cx="186" cy="50" r="2.2" fill="#9B6ADE" opacity="0.65" />
    </g>
  `;
  } else if (isMystery) {
    decorSvg = `
    <!-- なぞ料理用のコミカルなゆらゆら湯気・もくもく雲・ハテナ飾り -->
    <g data-taste-decor="mystery">
      <g fill="none" stroke="${accentColor}" stroke-width="2.4" stroke-linecap="round" opacity="0.58">
        <path d="M 62 84 C 54 74, 68 64, 58 53" />
        <path d="M 158 84 C 166 74, 152 64, 162 53" />
        <path d="M 110 38 C 103 31, 117 25, 110 18" stroke-dasharray="3 3" />
      </g>
      <g fill="#FFFFFF" opacity="0.82">
        <circle cx="42" cy="64" r="9" />
        <circle cx="51" cy="60" r="7" />
        <circle cx="34" cy="67" r="6" />
        <circle cx="178" cy="64" r="9" />
        <circle cx="169" cy="60" r="7" />
        <circle cx="186" cy="67" r="6" />
      </g>
      <g fill="${accentColor}" font-family="'Hiragino Maru Gothic ProN', sans-serif" font-weight="800" opacity="0.72">
        <text x="45" y="102" font-size="14" transform="rotate(-14 45 102)">?</text>
        <text x="172" y="100" font-size="15" transform="rotate(16 172 100)">?</text>
        <text x="155" y="47" font-size="11" transform="rotate(10 155 47)">!</text>
      </g>
    </g>
  `;
  } else {
    decorSvg = `
    <!-- 通常・大好物用のキラキラ4芒星＆パステルドット装飾 -->
    <g>
      ${sparklePath(44, 56, showFavorite ? 10 : 8, showFavorite ? '#FFD154' : accentColor, 0.92)}
      ${sparklePath(176, 58, showFavorite ? 10 : 8, showFavorite ? '#FFD154' : accentColor, 0.92)}
      ${sparklePath(62, 108, 6, accentColor, 0.55)}
      ${sparklePath(162, 108, 6, accentColor, 0.55)}
      ${showFavorite ? sparklePath(110, 32, 7.5, '#FFB830', 0.95) : ''}
      <circle cx="34" cy="84" r="3.5" fill="${accentColor}" opacity="0.32" />
      <circle cx="186" cy="82" r="3.5" fill="${accentColor}" opacity="0.32" />
      <circle cx="58" cy="40" r="2.6" fill="#FFD166" opacity="0.75" />
      <circle cx="164" cy="42" r="2.6" fill="#FFD166" opacity="0.75" />
    </g>
    ${
      showFavorite
        ? `
    <!-- 大好物限定のちいさなパステルハート -->
    <g fill="#FF7597" opacity="0.78">
      <path d="M 38 100 C 38 96.5, 33 96.5, 33 100 C 33 103, 38 106, 38 106 C 38 106, 43 103, 43 100 C 43 96.5, 38 96.5, 38 100 Z" />
      <path d="M 182 100 C 182 96.5, 177 96.5, 177 100 C 177 103, 182 106, 182 106 C 182 106, 187 103, 187 100 C 187 96.5, 182 96.5, 182 100 Z" />
    </g>
    `
        : ''
    }
  `;
  }

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 150" role="img" aria-label="${ariaLabel}">`,
    `  <defs>`,
    `    <linearGradient id="${bgGradId}" x1="0%" y1="0%" x2="0%" y2="100%">`,
    `      <stop offset="0%" stop-color="#FFFFFF" />`,
    `      <stop offset="55%" stop-color="${bgColor}" />`,
    `      <stop offset="100%" stop-color="${accentColor}" stop-opacity="0.22" />`,
    `    </linearGradient>`,
    `    <radialGradient id="${haloGradId}" cx="50%" cy="50%" r="50%">`,
    `      <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.95" />`,
    `      <stop offset="70%" stop-color="${bgColor}" stop-opacity="0.55" />`,
    `      <stop offset="100%" stop-color="${bgColor}" stop-opacity="0" />`,
    `    </radialGradient>`,
    `    <linearGradient id="${plateGradId}" x1="0%" y1="0%" x2="0%" y2="100%">`,
    `      <stop offset="0%" stop-color="#FFFFFF" />`,
    `      <stop offset="100%" stop-color="#F6EFEA" />`,
    `    </linearGradient>`,
    `  </defs>`,
    `  <!-- カード土台（パステルグラデーション＋手づくり風ステッチ枠） -->`,
    `  <rect x="3" y="3" width="214" height="144" rx="20" fill="url(#${bgGradId})" stroke="${accentColor}" stroke-opacity="0.45" stroke-width="2" />`,
    `  <rect x="9" y="9" width="202" height="132" rx="15" fill="none" stroke="${accentColor}" stroke-opacity="0.28" stroke-width="1.2" stroke-dasharray="5 4" />`,
    `  <!-- 料理のうしろのふんわりスポットライト -->`,
    `  <circle cx="110" cy="80" r="56" fill="url(#${haloGradId})" />`,
    decorSvg,
    `  <!-- お皿のやわらかい落ち影＆陶器プレート -->`,
    `  <ellipse cx="110" cy="117" rx="64" ry="15" fill="${accentColor}" opacity="0.16" />`,
    `  <ellipse cx="110" cy="109" rx="64" ry="19" fill="url(#${plateGradId})" stroke="${accentColor}" stroke-opacity="0.55" stroke-width="2" />`,
    `  <ellipse cx="110" cy="108" rx="48" ry="12" fill="${bgColor}" stroke="${accentColor}" stroke-opacity="0.28" stroke-width="1.2" />`,
    `  <path d="M 60 112 Q 78 122 104 122" fill="none" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round" opacity="0.85" />`,
    `  <!-- 中央メインの料理絵文字 -->`,
    `  <text x="110" y="77" text-anchor="middle" dominant-baseline="central" font-size="56">${emoji}</text>`,
    leftBadgeSvg,
    newBadgeSvg,
    `</svg>`,
  ].join('\n');
}
