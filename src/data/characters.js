/**
 * @fileoverview キャラクター定義データモジュール（オリキャラ拡張対応設計）
 *
 * 【このファイルの役割】
 * 3Dひつじハムスター生活ゲームに登場するキャラクターのプロフィール、
 * 3DモデルURL、称号リスト、食べ物の好み、機嫌（拗ね・怒り）からの仲直り条件、
 * シチュエーション別セリフ、通知文面を一元管理します。
 *
 * 【オリジナルキャラクター（オリキャラ）を追加する方法】
 * 1. 下の `CHARACTERS` オブジェクトに、新しい一意のIDをキーとして追加します。
 *    例: `CHARACTERS.fluffy_rabbit = { id: 'fluffy_rabbit', ... }`
 * 2. `modelUrl` に配置した `.glb` モデルの相対パスを指定します。
 * 3. `favoriteRecipeIds` に `src/data/recipes.js` に存在するレシピIDを設定すると、
 *    料理評価（`evaluateCooking`）や大好物での一発仲直り判定が自動で連動します。
 * 4. `dialogues` の各カテゴリ配列にキャラらしいセリフを記入します。
 *    一部カテゴリが未定義でも `pickDialogue()` が安全にフォールバックします。
 *
 * ※ ブラウザ標準ESモジュール（依存ライブラリ・ビルド不要）として動作します。
 */

/**
 * 初期選択およびフォールバック先となるデフォルトキャラクターID。
 * 存在しないIDが指定された場合も、このキャラクターが返されます。
 * @type {string}
 */
export const DEFAULT_CHARACTER_ID = 'sheep_hamster';

/**
 * @typedef {Object} RecoveryConfig
 * @property {number} sulk1PetsNeeded 寂しい／ちょっと拗ね（段階1）からなでなでで仲直りするまでに必要な回数
 * @property {number} sulk2PetsNeeded 怒り・激おこ（段階2）からなでなでで仲直りするまでに必要な回数
 */

/**
 * @typedef {Object} NotificationTemplate
 * @property {string} title 通知のタイトル文
 * @property {string} body 通知の本文
 */

/**
 * @typedef {Object} CharacterProfile
 * @property {string} id キャラクターを一意に識別するID（セーブデータ保存キーにも使用）
 * @property {string} name キャラクターのフルネーム
 * @property {string} shortName UIの狭い場所やログで使う愛称
 * @property {string} species 種族・モチーフ説明
 * @property {string} modelUrl 読み込む3Dモデル（GLB）のパス
 * @property {string[]} titles レベルアップに応じて解放される称号リスト（昇順）
 * @property {string[]} favoriteRecipeIds 大好物レシピID一覧（recipes.js の id と対応・一発仲直り対象）
 * @property {string[]} likedTags 好きな料理・食材タグ（将来の相性ボーナス拡張用）
 * @property {string[]} dislikedTags 苦手な料理・食材タグ（リアクション分岐拡張用）
 * @property {RecoveryConfig} recoveryConfig 拗ね・怒り状態からの回復バランス設定
 * @property {Record<string, string[]>} dialogues 状態・アクション別のセリフ辞書
 * @property {{ hungry6h: NotificationTemplate, sulk24h: NotificationTemplate }} notificationMessages 放置時間に応じた通知メッセージ
 */

/**
 * 登場キャラクター全定義のマスターマップ。
 * 将来キャラクター選択機能を追加する際は、ここへエントリを増やすだけで拡張できます。
 * @type {Record<string, CharacterProfile>}
 */
export const CHARACTERS = {
  /**
   * 初期パートナー：ひつじハムスター
   * もこもこの羊フードをかぶった甘えん坊のゴールデン系ハムスター。
   */
  sheep_hamster: {
    id: 'sheep_hamster',
    name: 'ひつじハムスター',
    shortName: 'ひつじハム',
    species: 'ゴールデン系ひつじハムスター',
    modelUrl: './models/sheep_hamster_plushie.glb?v=3',

    // レベル1〜8に対応するなかよし称号（既存の生活ゲーム称号と統一）
    titles: [
      'はじめまして',
      'おやつ仲間',
      'ほっぺ友だち',
      'ひつじ親友',
      'ケーキ相棒',
      'もぐもぐ名人',
      'ずっと一緒',
      '伝説のひつじハム',
    ],

    // recipes.js で定義された大好物レシピID（与えると特大リアクション＋拗ね・怒りから一発仲直り）
    favoriteRecipeIds: [
      'special_shortcake',
      'honey_sunflower_cookie',
      'fluffy_cheese_souffle',
      'royal_berry_parfait',
    ],

    // 食べ物の好みタグ（将来の新キャラ追加時に、同じ料理でも反応を変えるためのデータ軸）
    likedTags: ['sweet', 'berry', 'seed', 'dairy'],
    dislikedTags: ['spicy', 'mystery'],

    // なでなででの仲直り必要回数（段階1：寂しい・拗ね / 段階2：激おこ）
    recoveryConfig: {
      sulk1PetsNeeded: 3,
      sulk2PetsNeeded: 5,
    },

    // シチュエーション別のセリフ集（表示ごとにランダム選択）
    dialogues: {
      // 通常時・ごきげん
      happy: [
        'きょうもいっしょに遊ぼうねっ♪',
        'もこもこ日和だよ〜！おやつまだかな？',
        'ほっぺがぷっくり幸せきぶん〜♡',
        'きみとお部屋にいると、ぽかぽかするなぁ♪',
        'つぎは何を作ってくれるの？わくわく！',
      ],

      // 寂しがっている（しばらく会えなかった時など）
      lonely: [
        '…さみしかったよぅ…置いてかないで…',
        'ずっと待ってたんだよ…？',
        'お部屋がしずかで、ほっぺがしぼんじゃった…',
        'きみの足音、まだかなぁってずっと聞いてたよ…',
        'もこもこ毛布にくるまって、ひとりで待ってたの…',
      ],

      // 拗ねている（段階1のぷいっ状態）
      sulking: [
        'ぷいっ…！ちょっとすねてるんだからね',
        'べつに怒ってないし…（ちらっ）',
        'むぅ…そんなにすぐ許してあげないんだから…',
        'いま、ひつじフードの奥で考えごとしてるのっ…！',
        'なでてくれたら、ちょっとだけ考えてあげてもいいよ…？',
      ],

      // 怒っている・激おこ（段階2の放置マックス状態）
      angry: [
        'もうしらない！！壁とお話してるもん！',
        'むぅーーっ！大好物くれなきゃ許さない！',
        'ぷんぷんっ！ほっぺが膨らみすぎて飛んでっちゃうよ！',
        'こんなに待たせるなんてひどいっ！もう絶交…（ウソ、ちょっとだけ）',
        'ふんっ！お詫びはスペシャルなおやつじゃないとダメなんだから！',
      ],

      // ごきげん時になでなでされた時
      petWhileHappy: [
        'えへへ〜、そこそこっ♪ とろけちゃう〜♡',
        'もふもふ気持ちいいよぉ…もっとなでて〜！',
        'きみの手、あったかくてだいすきっ♪',
        'うっとり…ひつじフードまでふわふわになるね♡',
      ],

      // 寂しい時になでなでされた時
      petWhileLonely: [
        'うぅ…あったかい…やっと会えたね…',
        'もうどこにも行かないでね…ぎゅっ…',
        'きみの手だぁ…さみしいの、少しずつ溶けていくよ…',
        'もっとそばにいて…まだ少しだけ甘えたいの…',
      ],

      // 拗ねている時になでなでされた時（仲直り途中）
      petWhileSulking: [
        'むっ…なでてもごまかされないもん…（ちょっと気持ちいい）',
        'ぷいっ…！…あ、もう一回だけなら許すかも…',
        'そ、そんな優しくなでられたら…すね続けられないじゃん…',
        'べつに嬉しくないしっ…でもやめないで…',
      ],

      // 激おこ時になでなでされた時（仲直り途中）
      petWhileAngry: [
        'むぅーっ！なでなで攻撃は反則だよぉ…！',
        'まだ怒ってるんだからねっ！（しっぽがちょっと揺れてる）',
        'ふんっ…そんな簡単に機嫌なおさないもん…たぶん…',
        'ぐぬぬ…あたまナデナデはちょっとズルいよぉ…',
      ],

      // なでなで規定回数達成で仲直りした瞬間
      reconcileByPet: [
        'えへへ…もう怒ってないよ！ぎゅーってしよ♡',
        'しかたないなぁ、仲直りしてあげるっ♪ だーいすき！',
        'たくさんなでてくれてありがとう…ほっぺがぽかぽかになったよ♡',
        'もう、これからはちゃんとお話しに来てね！約束だよっ♪',
      ],

      // 大好物料理をあげて一発で仲直りした瞬間
      reconcileByFavorite: [
        'わあっ！！ぼくの大好物じゃないかっ！！もうぜーんぶ許しちゃう♡',
        'もぐもぐ…うわぁん美味しすぎるよぉ！怒ってたの忘れちゃった♪',
        'ずるいよぉ、一番すきな料理だなんて…！仲直り決定っ♡',
        'きらきら大好物パワーで完全復活！！きみって天才シェフだねっ☆',
      ],

      // 大好物料理を食べた時（通常時）
      eatFavorite: [
        'ほっぺが落ちちゃうっ！！世界一おいしい大好物だよ〜♡',
        'うわぁ〜最高っ！！目がきらきら星になっちゃう☆',
        'これこれっ！ひつじハム史上いちばんのごちそうだよ〜♪',
        'もぐもぐ…幸せすぎてふわふわ浮いちゃいそう♡',
      ],

      // おいしい通常料理を食べた時
      eatTasty: [
        'もぐもぐ…おいしい〜っ！作ってくれてありがとう♪',
        'わぁ、やさしいお味！ほっぺにいっぱい詰めたいな〜',
        'うんうんっ、大成功だね！おかわりしたくなっちゃう♪',
        '手作りごはんってあったかいね〜！元気わいてきたっ！',
      ],

      // なぞ料理（おもしろ失敗作）を食べた時（ストレスフリーなコミカル反応）
      eatMystery: [
        'もぐ…！？ び、びっくり味だけど…クセになるかも！？',
        'わわっ、お口の中で花火があがったみたい！新発見だねっ☆',
        'なんだろこれ〜！？ 図鑑にのせたくなるミラクル料理だっ！',
        'うひゃ〜摩訶ふしぎ味！でもきみが作ってくれたから完食するよっ♪',
      ],

      // 食材あつめ（おさんぽ・採集）に出発する時
      forageStart: [
        'おいしい食材、たんまり見つけてくるねっ！いってきまーす♪',
        'くんくん…あっちから甘いにおいがするよ！探検スタート！',
        'ほっぺポケット空っぽにして準備OK！お宝食材とってくるね☆',
        'もこもこ探検隊、出動っ！レアな食材あるといいなぁ♪',
      ],

      // 食材あつめから帰ってきた時
      forageDone: [
        'ただいまーっ！ほっぺいっぱいに食材あつめてきたよ♪',
        'みてみてっ！いい食材がたくさん見つかったんだ〜☆',
        'おさんぽ楽しかったぁ！さっそくキッチンでお料理しよっ♪',
        '大収穫だよ〜！どんなレシピができるか楽しみだね♡',
      ],
    },

    // Web Notification API などで使用するお留守番・通知用メッセージ
    notificationMessages: {
      hungry6h: {
        title: '🍰 ひつじハムのおなかがぐぅ〜',
        body: 'そろそろおやつの時間だよ〜！おいしいお料理を作ってあげよう♪',
      },
      sulk24h: {
        title: '🐑 ひつじハムがさみしくて拗ねちゃった…',
        body: '「ずっと待ってたんだよ…？」なでなでか大好物で仲直りしに来てあげてね！',
      },
    },
  },
};

/**
 * 指定IDのキャラクター定義を取得します。
 * 未指定または未登録のIDが渡された場合は、安全にデフォルトキャラクター（ひつじハムスター）へフォールバックします。
 *
 * @param {string} [id=DEFAULT_CHARACTER_ID] 取得したいキャラクターID
 * @returns {CharacterProfile} キャラクター定義オブジェクト
 */
export function getCharacter(id = DEFAULT_CHARACTER_ID) {
  if (typeof id === 'string' && Object.prototype.hasOwnProperty.call(CHARACTERS, id)) {
    return CHARACTERS[id];
  }
  return CHARACTERS[DEFAULT_CHARACTER_ID];
}

/**
 * 登録済みキャラクター一覧を配列で取得します（将来のキャラ選択UI向けヘルパー）。
 *
 * @returns {CharacterProfile[]} 全キャラクター定義の配列
 */
export function getCharacterList() {
  return Object.values(CHARACTERS);
}

/**
 * キャラクターのセリフ辞書から、指定カテゴリのセリフをランダムに1件返します。
 * 不正な引数や未定義カテゴリが渡されても例外を出さず安全にフォールバックします。
 *
 * @param {CharacterProfile | string | null | undefined} character キャラクター定義オブジェクト（またはキャラクターID）
 * @param {string} category セリフカテゴリ名（例: 'happy', 'sulking', 'eatFavorite'）
 * @returns {string} ランダムに選ばれた日本語セリフ
 */
export function pickDialogue(character, category) {
  // 文字列IDやnullが渡された場合も、自動で有効なキャラクター定義へ解決する
  const profile =
    character && typeof character === 'object' && character.dialogues
      ? character
      : getCharacter(typeof character === 'string' ? character : DEFAULT_CHARACTER_ID);

  const dialogues = profile.dialogues || {};
  const candidates =
    Array.isArray(dialogues[category]) && dialogues[category].length > 0
      ? dialogues[category]
      : Array.isArray(dialogues.happy) && dialogues.happy.length > 0
        ? dialogues.happy
        : ['きゅっ♪'];

  const index = Math.floor(Math.random() * candidates.length);
  return candidates[index];
}
