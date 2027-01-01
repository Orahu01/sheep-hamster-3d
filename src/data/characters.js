/**
 * @fileoverview キャラクター定義・性格気質・スマートおしゃべりデータモジュール（Phase 2 拡張版）
 *
 * 【このファイルの役割】
 * 1. 3Dひつじハムスター生活ゲームに登場するキャラクターのプロフィール、
 *    3DモデルURL、称号リスト、食べ物の好み、機嫌（拗ね・怒り）からの仲直り条件、
 *    シチュエーション別セリフ（大好物・おいしい・まずい/激辛/すっぱ珍味リアクション含む）、
 *    通知文面を一元管理します（`CHARACTERS`, `getCharacter`, `getCharacterList`, `pickDialogue`）。
 * 2. 日々のお世話バランスに応じて育つ5種類の「性格気質（`PERSONALITIES`）」定義を提供します。
 * 3. プレイヤーの自由なおしゃべりメッセージに温かく反応するキーワード辞書（`CHAT_REPLIES`）と、
 *    性格気質や拗ね状態を考慮して返答・ポーズ・仲直りブーストを返す関数（`matchChatReply`）を提供します。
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
 * @typedef {Object} PersonalityDef
 * @property {string} id 性格気質を一意に識別するID（'amabou' | 'gourmet' | 'active' | 'chef' | 'challenger'）
 * @property {string} name 表示用の気質名
 * @property {string} emoji 気質を表すアイコン絵文字
 * @property {string} desc どんな気質かのあたたかい説明文
 * @property {string} bonusDesc この気質によるプレイ上のうれしい特徴・ボーナス説明
 * @property {string[]} lines この気質ならではの口ぐせ・つぶやきセリフ配列
 */

/**
 * @typedef {'happy' | 'shy' | 'cheer' | 'comfort' | 'reconcile'} ChatReactionPose
 */

/**
 * @typedef {Object} ChatReplyRule
 * @property {string} id ルール識別ID
 * @property {string[]} keywords 反応するキーワード配列（部分一致・大文字小文字無視）
 * @property {ChatReactionPose} reactionPose 返答時に再生する3DリアクションポーズID
 * @property {boolean} forgiveBoost 拗ね・怒りの仲直り進行をブーストするかどうか
 * @property {string[]} replies 通常時にランダム選択されるあたたかい返答候補
 * @property {string[]} [sulkingReplies] 拗ね・怒り中に優先使用される返答候補（任意）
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

    // recipes.js で定義された大好物レシピID（計6種・与えると特大リアクション＋拗ね・怒りから一発仲直り）
    favoriteRecipeIds: [
      'special_shortcake',
      'honey_sunflower_cookie',
      'fluffy_cheese_souffle',
      'royal_berry_parfait',
      'berry_crepe_bouquet',
      'golden_honey_toast',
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

      // なぞ料理（おもしろ失敗作）を食べた時（汎用・後方互換用）
      eatMystery: [
        'もぐ…！？ び、びっくり味だけど…クセになるかも！？',
        'わわっ、お口の中で花火があがったみたい！新発見だねっ☆',
        'なんだろこれ〜！？ 図鑑にのせたくなるミラクル料理だっ！',
        'うひゃ〜摩訶ふしぎ味！でもきみが作ってくれたから完食するよっ♪',
      ],

      // まずい・ビミョー珍味を食べた時（taste: 'bad' の「むぅう…😖」リアクション）
      eatBad: [
        'むぅう…！これ、ちょっとなぞのあじがするぅ…😖',
        'むぅぅぅ…がんばって飲みこんだ…けどビミョーかも…💦',
        'むぅう！？ほっぺがびっくりしてるよぉ〜😖',
        'むぅう…お口の中が大こんらんしてるぅ…でも図鑑にのせようね💦',
        'うぅ〜ん…むぅう😖 きみのチャレンジ精神はすごいと思うよ…！',
      ],

      // 激辛・ぴり辛料理を食べた時（taste: 'spicy' の「むぅうっ🔥」リアクション）
      eatSpicy: [
        'むぅうっ🔥 か、からいよぉ〜！おみずぅ！！',
        'むぅぅ〜🔥 ほっぺから火がでそうっ！！',
        'ひぃっ🔥 むぅうう！お耳まで真っ赤になっちゃうよぉ〜！！',
        'むぅうっ！！🌶️ お口の中でちいさなドラゴンが暴れてるぅ〜🔥',
        'からっ！！むぅう🔥 みるくちょうだいっ、みるくぅ〜！！',
      ],

      // すっぱい・カオス珍味を食べた時（taste: 'sour' の「むぅう😖」リアクション）
      eatSour: [
        'むぅうぅ😖 すっぱぁ〜い！顔がきゅーってなるぅ！',
        'むぅう…！目がしょぼしょぼする不思議な味だぁ〜😖',
        'きゅぅぅ〜😖 むぅう！ほっぺが真ん中にあつまっちゃうよぉ〜！',
        'むぅうっ⚡ すっぱびっくりでひつじの毛がふわっと逆だったぁ！',
        'うわぁん😖 むぅう…！すっぱすぎて目が（＞＜）になっちゃったよ〜',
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

// =============================================================================
// Phase 2: 育つ性格気質（5タイプ）マスターデータ
// =============================================================================

/**
 * プレイヤーの接し方（なでなで・おやつ・おあそび・料理・珍味チャレンジ）によって
 * 自然に開花・変化していく5種類の性格気質アーキタイプ。
 *
 * キーは各アーキタイプの `id` と一致しており、
 * `PERSONALITIES[id]` でのO(1)参照と `Object.values(PERSONALITIES)` の一覧描画の両方に対応します。
 *
 * @type {Record<'amabou' | 'gourmet' | 'active' | 'chef' | 'challenger', PersonalityDef>}
 */
export const PERSONALITIES = {
  /** なでなで・おしゃべりが大好きな甘えん坊気質 */
  amabou: {
    id: 'amabou',
    name: 'あまえんぼ気質',
    emoji: '💖',
    desc: 'なでなでや声かけが大好きな甘えん坊タイプ！いつもきみのそばにぴったりくっついていたいよ。',
    bonusDesc: 'なでなで時のごきげん回復＋仲直りしやすさUP',
    lines: [
      'えへへ、きみのそばにいるだけでぽかぽか幸せだよ♡',
      'もっとなでてくれてもいいんだよ…？ほっぺ準備OKっ♪',
      'きみの声をきくと、お耳がぴょこって嬉しくなっちゃうの♡',
      'ぎゅーってしたら、きょうも100点満点だね♪',
      'ずっとずーっと、いっしょにいようねっ♡',
    ],
  },

  /** おいしいごはん・大好物に目がないグルメ気質 */
  gourmet: {
    id: 'gourmet',
    name: 'くいしんぼ気質',
    emoji: '🍰',
    desc: 'おいしいおやつに目がないグルメタイプ！甘い香りをかぎわける鼻のよさはハムスター界トップクラス。',
    bonusDesc: 'おいしい料理・大好物を食べたときの幸せ＆EXPボーナスUP',
    lines: [
      'くんくん…おやつの気配がするよぉ！つぎは何たべよっか🍰',
      'ほっぺポケット、いつでもおかわり受付ちゅうだよっ♪',
      'ふわふわケーキもカリカリタネも、ぜーんぶ世界一おいしいね！',
      'おいしいもの食べると、しっぽまでぷるぷる踊っちゃうよ〜♪',
      'きょうのおやつタイムが待ちきれないなぁ〜♡',
    ],
  },

  /** 回し車・ジャンプ・探検が大好きな元気スポーツ気質 */
  active: {
    id: 'active',
    name: 'やんちゃスポーツ気質',
    emoji: '🎡',
    desc: '回し車やジャンプ、おさんぽ探検が大好きな元気いっぱいタイプ！じっとしてられないムードメーカー。',
    bonusDesc: 'おあそび・おさんぽ時の元気消費ダウン＆ごほうびコインUP',
    lines: [
      'よーし！回し車で新記録めざしてダッシュするぞーっ🎡',
      'ぴょーんっ！見て見て、さっきより高くジャンプできたよ☆',
      'おさんぽ行こうよっ！レア食材ぜんぶ見つけちゃうもんね！',
      '体をうごかすとほっぺもぽかぽか！つぎは何してあそぶ？',
      '元気1000％フルチャージ！いっしょにダンスもしよっ♪',
    ],
  },

  /** お料理＆レシピ開拓に燃えるパティシエ気質 */
  chef: {
    id: 'chef',
    name: 'パティシエ気質',
    emoji: '👨‍🍳',
    desc: 'きみとのお料理タイムに目覚めた小さな名シェフタイプ！レシピ図鑑のコンプリートに燃えているよ。',
    bonusDesc: '料理完成時のEXP＆コインボーナスUP・新レシピ発見を応援！',
    lines: [
      'キッチン行こっ！きょうは究極のスイーツを研究するよ👨‍🍳',
      'こむぎことたまごの黄金比…むふふ、ひらめいちゃったかも☆',
      'レシピ図鑑がいっぱいになると、胸がきゅんって誇らしいね♪',
      'まぜまぜ・焼き焼き…きみとのコンビなら三ツ星まちがいなし！',
      'つぎはどの食材を合わせよう？シェフひつじハムにおまかせっ✨',
    ],
  },

  /** 激辛・すっぱ・なぞ料理を愛する冒険家気質 */
  challenger: {
    id: 'challenger',
    name: '珍味チャレンジャー気質',
    emoji: '🎲',
    desc: '激辛もすっぱもなぞ料理もどんとこい！どんな衝撃の味でも笑い飛ばせるたくましい冒険家タイプ。',
    bonusDesc: 'なぞ料理・びっくり味を食べたときの経験値＆メンタル耐性UP',
    lines: [
      'どんななぞ料理でもかかってこいっ！味見はおまかせあれ🎲',
      'むぅう…って顔も、あとで思い出したら笑っちゃうよね♪',
      'とうがらし×みるく…！？おもしろそうだから試してみようよ🔥',
      '未知の味こそロマン！めざせ全なぞ料理コンプリートっ☆',
      'びっくりする味を食べるたび、ちょっぴり大人になった気がするよ！',
    ],
  },
};

// =============================================================================
// Phase 2: キーワード連動スマートおしゃべり返答テーブル
// =============================================================================

/**
 * プレイヤーのおしゃべり入力に反応するキーワード別返答テーブル。
 * 配列の上から順に評価するため、「ごめん／悪かった」などの仲直り系を最優先に配置しています。
 *
 * @type {ChatReplyRule[]}
 */
export const CHAT_REPLIES = [
  {
    id: 'apology',
    keywords: [
      'ごめん',
      'ごめんなさい',
      '悪かった',
      'わるかった',
      'ゆるして',
      '許して',
      'すまない',
      '申し訳',
      'お詫び',
      'おわび',
    ],
    reactionPose: 'reconcile',
    forgiveBoost: true,
    sulkingReplies: [
      'むぅ…ちゃんと言ってくれたから、少しだけほっぺがやわらいだよ…♡ 仲直りしよ？',
      'ぷいっ…ってしてたけど、きみが謝ってくれたなら許してあげるっ♪ ぎゅーっ♡',
      'もう、ちゃんと「ごめんね」って言ってくれてありがとう…！仲直り決定だよ♡',
      'うぅ…ほんとはずっと仲直りしたかったの。これからはいっぱい会いに来てねっ♪',
    ],
    replies: [
      'ううん、全然いいんだよ♡ そう言ってくれるやさしいきみがだいすきっ♪',
      'えへへ、気にしないでね！もうほっぺもぽかぽかだよ〜♡',
      'だいじょうぶっ♪ きみと仲良しでいられるなら、ぜんぶハッピーだよ♡',
      'わざわざ言ってくれてありがとう♡ さぁ、気を取り直していっしょに笑おうね♪',
    ],
  },
  {
    id: 'cute',
    keywords: ['かわいい', '可愛い', 'カワイイ', 'かわいすぎ', 'キュート', 'もふもふ', 'ふわふわ', 'もこもこ'],
    reactionPose: 'shy',
    forgiveBoost: false,
    replies: [
      'えへへっ…そ、そんなストレートに言われたらほっぺが真っ赤になっちゃうよぉ♡',
      'わわっ、てれちゃうなぁ〜！ひつじフードの奥にかくれてもいい？',
      'ほんと〜！？きょうの毛並み、いつもよりふわふわに整えてよかったぁ♡',
      'きみに「かわいい」って言われるのが、世界でいちばん嬉しいのっ♪',
    ],
  },
  {
    id: 'love',
    keywords: ['だいすき', '大好き', 'ダイスキ', 'すき', '好き', 'あいしてる', '愛してる', 'らぶ', 'ラブ'],
    reactionPose: 'shy',
    forgiveBoost: false,
    replies: [
      'ぼくもっ！きみのこと、ほっぺがはちきれそうなくらいだーいすきっ♡',
      'きゃーっ♡ うれしすぎてくるくる回っちゃうよ〜！ずっといっしょだよっ♪',
      'えへへ…なんだか胸がぽかぽかあったかいなぁ♡ ぼくも大好きだよ！',
      '世界いちの宝物みたいな言葉ありがとうっ♡ ぎゅーってしよ〜♪',
    ],
  },
  {
    id: 'tired',
    keywords: ['つかれ', '疲れ', 'しんど', 'だるい', 'つらい', '辛い', 'へろへろ', 'くたくた', 'バテ', 'ばて'],
    reactionPose: 'comfort',
    forgiveBoost: false,
    replies: [
      'きょうも本当におつかれさま…♡ ほら、もこもこ毛布といっしょにぎゅーってしよ？',
      'がんばりすぎちゃったんだね…ここでは何もしなくていいんだよ。ゆっくり深呼吸しよっ♪',
      'よしよしっ…きみの疲れ、ぼくのふわふわほっぺでぜんぶ吸い取ってあげるからね♡',
      '無理しないでね？あったかいミルクでも飲んで、いっしょにゴロゴロしよ〜☕',
    ],
  },
  {
    id: 'sleepy',
    keywords: ['ねむい', '眠い', 'ねむたい', 'おやすみ', 'お休み', 'ねる', '寝る', 'ねんね', 'すやすや'],
    reactionPose: 'comfort',
    forgiveBoost: false,
    replies: [
      'ふわぁ…ぼくもつられて眠くなっちゃったかも💤 あったかいお布団でおやすみね♡',
      'きょうも一日おつかれさま🌙 いい夢みられるように、そばでそっと見守ってるよ♪',
      'おやすみなさいっ♡ 夢の中でもいっしょにケーキ食べようね〜💤',
      'まぶたが重たいときは、ひつじハムを1ぴき…2ひき…数えてすやすやだよ🐑💤',
    ],
  },
  {
    id: 'morning',
    keywords: ['おはよう', 'おはよ', 'オハヨ', 'あさだよ', '朝だよ', 'おきた', '起きた'],
    reactionPose: 'happy',
    forgiveBoost: false,
    replies: [
      'おはよーっ☀️ きょうもきみの元気な顔が見られて、すっごくいい朝だよ♪',
      'おはようっ！おひさまみたいにぽかぽかな一日にしようね〜✨',
      'もこもこおはようっ♪ 朝ごはんは何にしよっか？わくわくするね！',
      'おはよ〜！よく眠れた？きょうもいっしょに楽しいこといっぱいしよっ🌸',
    ],
  },
  {
    id: 'praise',
    keywords: [
      'がんばっ',
      '頑張っ',
      'がんばる',
      '頑張る',
      'がんばろ',
      'えらい',
      '偉い',
      'すごい',
      '凄い',
      'よくできた',
      '天才',
      'てんさい',
    ],
    reactionPose: 'cheer',
    forgiveBoost: false,
    replies: [
      'わーいっ✨ きみこそ毎日すっごくえらいよ！ぼくが全力で応援してるからねっ📣',
      'えへへ、ほめられちゃった♪ ほっぺをぷくっとさせて、きみにも元気パワー送るよーっ🌟',
      'フレーッ！フレーッ！きみなら絶対だいじょうぶ！終わったらおやつでお祝いしよっ🎉',
      'やったぁ！うれしいな♪ いっしょにコツコツがんばる仲間だねっ✨',
    ],
  },
  {
    id: 'lonely',
    keywords: ['さみしい', '寂しい', 'さびしい', 'ひとり', '一人', 'ぽつん', 'あいたい', '会いたい'],
    reactionPose: 'comfort',
    forgiveBoost: false,
    replies: [
      'だいじょうぶだよ…！ぼくがずっとここにいるからね。ぎゅっ♡',
      'さみしいときはいつでも話しかけてね？きみはひとりじゃないよ、ほら、てのひらにぴとっ♡',
      'ぼくもきみに会えてホッとしたよ…あったかいお部屋で、もう少しだけくっついていよ？',
      'うぅん、きみのこと絶対ひとりぼっちにしないからね！もこもこガード発動っ🐑♡',
    ],
  },
  {
    id: 'thanks',
    keywords: ['ありがとう', 'ありがと', 'アリガト', '感謝', 'かんしゃ', 'サンキュー', 'さんきゅ', 'たすかる', '助かる'],
    reactionPose: 'happy',
    forgiveBoost: false,
    replies: [
      'どういたしましてっ♪ こっちこそ、いつも優しくしてくれてありがとうだよ〜♡',
      'えへへ、そんなふうに言ってもらえると、お耳がぴょこぴょこ踊っちゃうよ♪',
      'ありがとうって言葉、魔法みたいに心がぽかぽかするね✨ これからもよろしくね♡',
      'ううん、きみの笑顔が見られるだけでぼくはいちばん嬉しいんだよ〜♪',
    ],
  },
  {
    id: 'food',
    keywords: [
      'ケーキ',
      'けーき',
      'ごはん',
      'ご飯',
      'おなか',
      'お腹',
      'はらぺこ',
      '腹ペコ',
      'おやつ',
      'たべ',
      '食べ',
      '料理',
      'りょうり',
      'キッチン',
      'スイーツ',
      'プリン',
      'クッキー',
      'いちご',
    ],
    reactionPose: 'happy',
    forgiveBoost: false,
    replies: [
      'わあっ、おいしいお話だーっ🍰 ほっぺポケット、いつでも準備まんたんだよ♪',
      'きゅるる〜…ちょうどおなかが鳴っちゃった！いっしょにキッチンでお料理しよっか🍳',
      'あま〜いケーキもほかほかごはんも大好きっ！つぎはどんなレシピに挑戦する？✨',
      'もぐもぐタイムの予感っ♪ 大好物が出てきたら、うれしくてジャンプしちゃうかも♡',
    ],
  },
  {
    id: 'play',
    keywords: [
      'あそぼ',
      '遊ぼ',
      'あそぶ',
      '遊ぶ',
      'ダンス',
      'だんす',
      'おどろ',
      '踊ろ',
      '回し車',
      'まわしぐるま',
      'さんぽ',
      '散歩',
      'ジャンプ',
      'じゃんぷ',
    ],
    reactionPose: 'cheer',
    forgiveBoost: false,
    replies: [
      'わーい、あそぼあそぼっ🎡 回し車もダンスもおさんぽも、ぜんぶ大かんげいだよーっ♪',
      'やったぁ！それじゃ音楽に合わせてステップ踏んじゃうよ〜♪ らんららんっ✨',
      '元気いっぱいスイッチON！きょうはどんな楽しい遊びからスタートする？🎶',
      'ぴょーんっ！きみと遊ぶ時間がいちばんキラキラしてるんだ〜☆ さあ行こうっ！',
    ],
  },
];

/**
 * キーワード未一致時に使う、性格気質ごとのあたたかい返答＆ポーズ設定。
 * @type {Record<string, { reactionPose: ChatReactionPose, replies: string[] }>}
 */
const PERSONALITY_FALLBACK_CHAT = {
  amabou: {
    reactionPose: 'shy',
    replies: [
      'うんうんっ、きみとお話ししてる時間がいちばんぽかぽかするよ♡ もっとそばにいてね？',
      'えへへ、きみの声ってどうしてこんなに落ち着くんだろう♡ ずーっと聞いていたいな♪',
      'そうなんだねっ！話しかけてくれてうれしくて、ほっぺがとろけちゃいそう♡',
    ],
  },
  gourmet: {
    reactionPose: 'happy',
    replies: [
      'ふむふむっ！お話しながらおいしいおやつも食べたら、きっと幸せ2倍だね🍰',
      'わぁ、おもしろいお話♪ おしゃべりしてたらなんだかほっぺがもぐもぐしてきたよ〜♡',
      'うんうんっ！きみのお話、あま〜いケーキみたいに心が満たされるなぁ♪',
    ],
  },
  active: {
    reactionPose: 'cheer',
    replies: [
      'おおっ、いいねいいねーっ🎡 なんだか元気わいてきたよ！つぎは何して遊ぼっか？',
      'ぴょこぴょこっ！お耳ピンッと立ててしっかり聞いたよ☆ きょうも全力で楽しもっ♪',
      'わくわくするお話ありがとうっ！回し車10周できるくらいパワー出たよーっ✨',
    ],
  },
  chef: {
    reactionPose: 'cheer',
    replies: [
      'ふむふむっ👨‍🍳 きみのお話から、すてきな新作スイーツのアイデアがひらめきそう☆',
      'わぁ、すてきだねっ！おしゃべりしながらキッチンでまぜまぜタイムも楽しそう♪',
      'なるほどなるほどっ✨ パティシエメモにきみの言葉もしっかり書き留めちゃお♪',
    ],
  },
  challenger: {
    reactionPose: 'cheer',
    replies: [
      'おおっ、なにそれおもしろそうっ🎲 きみと一緒ならどんな冒険もどんとこいだよ！',
      'ふふっ、予想外のお話ってワクワクするね☆ 珍味もハプニングも笑い飛ばしちゃお♪',
      'なるほどねっ！未知の世界を探検してるみたいで、ほっぺがうずうずしてきたよ〜✨',
    ],
  },
};

/** 性格気質が未設定・未解決のときに使う汎用あたたかい返答候補 */
const DEFAULT_FALLBACK_REPLIES = [
  'うんうんっ、きみとお話しするのすっごく楽しいよ♪ もっといろいろ聞かせて〜♡',
  'ふむふむっ！お耳ぴょこぴょこさせて聞いてたよ♪ きょうもいっしょで幸せだなぁ♡',
  'わぁ、そうなんだねっ！きみの声をきくと、ほっぺがぽかぽかするよ〜♪',
  'えへへ、話しかけてくれてありがとう♡ つぎはどんなことして過ごそうか？',
];

/**
 * 配列からランダムに1要素を取り出す内部ヘルパー。
 *
 * @template T
 * @param {T[]} list 候補配列
 * @param {T} fallback 空配列時のフォールバック値
 * @returns {T} 選択された要素
 */
function pickRandomItem(list, fallback) {
  if (!Array.isArray(list) || list.length === 0) {
    return fallback;
  }
  const index = Math.floor(Math.random() * list.length);
  return list[index];
}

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
 * 指定IDの性格気質定義を取得します。見つからない場合は `null` を返します。
 *
 * @param {string | null | undefined} id 性格気質ID（例: 'amabou', 'gourmet'）
 * @returns {PersonalityDef | null} 性格気質定義オブジェクト、または `null`
 */
export function getPersonality(id) {
  if (typeof id === 'string' && Object.prototype.hasOwnProperty.call(PERSONALITIES, id)) {
    return PERSONALITIES[id];
  }
  return null;
}

/**
 * キャラクターのセリフ辞書から、指定カテゴリのセリフをランダムに1件返します。
 * 不正な引数や未定義カテゴリが渡されても例外を出さず安全にフォールバックします。
 *
 * @param {CharacterProfile | string | null | undefined} character キャラクター定義オブジェクト（またはキャラクターID）
 * @param {string} category セリフカテゴリ名（例: 'happy', 'sulking', 'eatFavorite', 'eatBad', 'eatSpicy', 'eatSour'）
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

/**
 * プレイヤーの入力メッセージからキーワードと現在の性格気質・機嫌状態を判定し、
 * あたたかい返答テキスト・3Dリアクションポーズ・仲直りブーストフラグを返します。
 *
 * 【判定ロジック】
 * 1. `CHAT_REPLIES` の各ルールを先頭からチェック（謝罪「ごめん／悪かった」が最優先で `forgiveBoost: true`）
 * 2. 該当キーワードがない場合は、`state` に含まれる性格気質（`state.personality` / `state.personalityId`）を
 *    参照して、その気質ならではのあたたかい会話返答を返します
 * 3. 性格気質も未設定なら、ひつじハムらしい優しい汎用返答を返します
 *
 * @param {string} userText プレイヤーが入力したメッセージ文字列
 * @param {CharacterProfile | string | null | undefined} [character] 対象キャラクター定義（またはID）
 * @param {{
 *   personality?: string | { id?: string },
 *   personalityId?: string,
 *   sulkLevel?: number,
 *   moodState?: string,
 *   emotion?: string
 * } | null | undefined} [state] 現在の育成状態（性格気質・拗ね段階など）
 * @returns {{ replyText: string, reactionPose: ChatReactionPose, forgiveBoost: boolean }} 返答オブジェクト
 */
export function matchChatReply(userText, character, state) {
  // 将来のキャラ個別カスタマイズに備えてキャラクター定義を安全に解決しておく
  const profile =
    character && typeof character === 'object' && character.dialogues
      ? character
      : getCharacter(typeof character === 'string' ? character : DEFAULT_CHARACTER_ID);

  const normalizedText = String(userText ?? '').trim().toLowerCase();

  // 拗ね・怒り状態かどうかを複数フィールド形式で柔軟に判定
  const isSulkingOrAngry = Boolean(
    (typeof state?.sulkLevel === 'number' && state.sulkLevel > 0) ||
      state?.moodState === 'sulking' ||
      state?.moodState === 'angry' ||
      state?.emotion === 'sulking' ||
      state?.emotion === 'angry'
  );

  // 1. キーワードルールテーブルから一致するトピックを検索
  if (normalizedText.length > 0) {
    for (const rule of CHAT_REPLIES) {
      const matched = rule.keywords.some((kw) => normalizedText.includes(kw.toLowerCase()));
      if (matched) {
        const pool =
          isSulkingOrAngry && Array.isArray(rule.sulkingReplies) && rule.sulkingReplies.length > 0
            ? rule.sulkingReplies
            : rule.replies;
        return {
          replyText: pickRandomItem(pool, 'えへへ、ありがとうっ♪'),
          reactionPose: rule.reactionPose,
          forgiveBoost: Boolean(rule.forgiveBoost),
        };
      }
    }
  }

  // 2. キーワード未一致時は性格気質（PERSONALITIES）に応じたあたたかい返答を生成
  const rawPersonalityId =
    typeof state?.personality === 'string'
      ? state.personality
      : typeof state?.personality?.id === 'string'
        ? state.personality.id
        : typeof state?.personalityId === 'string'
          ? state.personalityId
          : null;

  const personality = getPersonality(rawPersonalityId);
  if (personality) {
    const fallbackConfig = PERSONALITY_FALLBACK_CHAT[personality.id];
    const combinedPool = [
      ...(fallbackConfig?.replies || []),
      ...(Array.isArray(personality.lines) ? personality.lines : []),
    ];
    return {
      replyText: pickRandomItem(combinedPool, DEFAULT_FALLBACK_REPLIES[0]),
      reactionPose: fallbackConfig?.reactionPose || 'happy',
      forgiveBoost: false,
    };
  }

  // 3. 性格未設定時はキャラクターのあたたかい汎用フォールバック返答
  const generalPool = [
    ...DEFAULT_FALLBACK_REPLIES,
    `${profile.shortName || 'ひつじハム'}はいつでもきみの味方だよっ♡ またいっぱいお話ししようね♪`,
  ];
  return {
    replyText: pickRandomItem(generalPool, DEFAULT_FALLBACK_REPLIES[0]),
    reactionPose: 'happy',
    forgiveBoost: false,
  };
}
