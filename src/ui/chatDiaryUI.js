/**
 * @fileoverview モバイルファースト「自由におしゃべり＆ひとこと交換日記」UIモジュール
 *
 * 【このファイルの役割】
 * 3Dひつじハムスター生活ゲームにおいて、パートナーとの自由な会話体験と、
 * 1日ひとことの温かい交換日記を提供する自己完結型のESモジュールです。
 *
 * 【主な実装機能】
 * 1. タブ1「💬 おしゃべりする」
 *    - 温かいパステル調のチャット履歴表示（最大40件を `state.chatLog` で保持）
 *      ・プレイヤー発言：右側・アクセントパステルの吹き出し
 *      ・ハムスター返答：左側・`🐹` アバター＆キャラクター表示名（カスタム名対応）付き吹き出し
 *    - 6種のワンタップ会話チップ
 *      （「かわいいね💖」「きょう疲れたよ…」「だいすき！」「がんばったよ！」「ごめんね」「ケーキ食べよ！」）
 *    - 自由入力フォーム（最大80文字・日本語IME変換中Enterを誤送信しない安全設計・最新吹き出しへ自動スクロール）
 *    - 外部キーワード応答エンジン `deps.matchReply(text)` と疎結合に連携（未指定時の温かいフォールバック内蔵）
 *    - 返答時に `deps.onHamsterReply({ userText, replyText, reactionPose, forgiveBoost })` を発火し、
 *      3D吹き出し・モーション・謝罪による仲直り進捗・ミッション達成・セーブを連動
 * 2. タブ2「📝 ひとこと交換日記」
 *    - 5種類の気分スタンプピッカー（😊 うれしい / 🍰 おいしい / 💪 がんばった / 🌧️ つかれた / ✨ わくわく）
 *    - 1行メモ入力（最大100文字）＋「📔 交換日記に書く」ボタン
 *    - 選んだ気分スタンプに合わせたハムスターからの温かい1行お返事（`🐹「...」`）を自動生成し、
 *      `deps.onSaveMemo({ moodEmoji, memoText, hamsterReply })` で記録＆最近の交換日記を一覧表示
 *
 * 【設計・セキュリティ方針】
 * - 依存ライブラリゼロ・他モジュールへの静的importゼロの純粋ESモジュール（並行開発でも循環・競合なし）
 * - ユーザー入力テキスト・履歴・キャラ表示名はすべて `textContent` で描画（未エスケープ `innerHTML` 不使用・XSS対策徹底）
 * - ネイティブ `<dialog>`（`showModal()` / `closedby="any"` / Safari向け座標ライトディスミスフォールバック /
 *   `overscroll-behavior: contain` による背面スクロール防止）を `z-index: 37` で採用
 * - `game.html` の昼／夜テーマ（`body.night-ui`・各種CSS変数）・44px以上のタップ領域・
 *   `env(safe-area-inset-bottom)` に完全準拠した `<style id="chat-diary-styles">` を自動注入
 */

// ============================================================================
// 定数定義（入力上限・会話チップ・気分スタンプ・フォールバック応答）
// ============================================================================

/** 自動注入する `<style>` 要素のID（二重注入防止用） */
const STYLE_ELEMENT_ID = 'chat-diary-styles';

/** `state.chatLog` に保存する会話履歴の最大件数 */
const CHAT_LOG_MAX = 40;

/** 自由おしゃべり入力の最大文字数 */
const CHAT_INPUT_MAX = 80;

/** ひとこと交換日記メモの最大文字数 */
const MEMO_INPUT_MAX = 100;

/** 交換日記タブに表示する最近の記録の最大件数 */
const RECENT_DIARY_DISPLAY_LIMIT = 24;

/** フォールバック時に `state.diary` へ保持する最大件数（`storage.js` と整合） */
const FALLBACK_DIARY_MAX = 400;

/**
 * タブ1：ワンタップで気軽に話しかけられる6つの会話チップ定義。
 * `label` はチップ表示文言、`sendText` は実際の送信テキストです。
 */
const QUICK_CHAT_CHIPS = Object.freeze([
  { id: 'cute', label: '「かわいいね💖」', sendText: 'かわいいね💖' },
  { id: 'tired', label: '「きょう疲れたよ…」', sendText: 'きょう疲れたよ…' },
  { id: 'love', label: '「だいすき！」', sendText: 'だいすき！' },
  { id: 'effort', label: '「がんばったよ！」', sendText: 'がんばったよ！' },
  { id: 'sorry', label: '「ごめんね」', sendText: 'ごめんね' },
  { id: 'cake', label: '「ケーキ食べよ！」', sendText: 'ケーキ食べよ！' },
]);

/**
 * タブ2：交換日記の5種類の気分スタンプ定義。
 */
const MOOD_STAMPS = Object.freeze([
  { id: 'happy', emoji: '😊', label: 'うれしい' },
  { id: 'yummy', emoji: '🍰', label: 'おいしい' },
  { id: 'worked', emoji: '💪', label: 'がんばった' },
  { id: 'tired', emoji: '🌧️', label: 'つかれた' },
  { id: 'excited', emoji: '✨', label: 'わくわく' },
]);

/**
 * 気分スタンプごとのハムスター1行お返事テンプレート集。
 * 連続で同じ文面が出ないよう、前回インデックスを避けて選択します。
 */
const DIARY_REPLIES_BY_MOOD = Object.freeze({
  happy: [
    'わぁ〜っ！きみのうれしい気持ち、ぼくのほっぺまでぽかぽかになったよ♡',
    'えへへ♪ いいことあったんだね！ぼくまでふわふわ幸せきぶんだよ✨',
    'すてきな一日だねっ！そのニコニコ、ずっと覚えておくね📔💖',
    'きみが笑ってると、お部屋じゅうが春みたいにあったかくなるよ🌸',
    'やったねっ♪ うれしい思い出、ぼくの宝物ノートにも書いちゃお〜！',
  ],
  yummy: [
    'うわぁ〜おいしそうっ！！話きいてるだけでほっぺがもぐもぐしちゃう🍰',
    'いいなぁ〜♪ こんどキッチンでぼくとも一緒につくって食べよっ！',
    'おいしいものは正義だよねっ✨ 幸せのおすそわけ、ごちそうさま♡',
    'もぐもぐメモ、しっかり読んだよ！おなかがぐぅ〜って鳴っちゃった♪',
    'すてきなグルメ日記だね🌟 つぎのおやつタイムがますます楽しみっ！',
  ],
  worked: [
    'きょうも本当におつかれさま！ぼくから100点満点のはなまるあげるね💮',
    'すごーいっ✨ がんばり屋さんのきみ、せかいでいっちばんカッコいいよ！',
    'よくやりきったねっ！今夜はぼくのもこもこで思いっきり甘えていいんだよ♡',
    'がんばった記録、しっかり受け取ったよ！えらいえらいっ、なでなで〜🌟',
    'コツコツがんばるきみのこと、ぼくはいつでも一番近くで応援してるよ📣',
  ],
  tired: [
    'きょうもよく乗りきったね…ぎゅーっ。ここは安全だから、ゆっくり休んでね☁️',
    'しんどい日も書けてえらいよ…！あったかい毛布とぼくのもこもこ、貸してあげるね🫖',
    'むりしなくていいんだよ？ ほっぺをぷにぷにして、深呼吸しよっ🌙',
    'おつかれさまぁ…🌧️ 雨の日があっても、ぼくはずっときみの味方だからね♡',
    'つかれたときは何もしなくて満点だよ！きょうは早めにごろごろしようね💤',
  ],
  excited: [
    'わぁ〜っ！きみのわくわくが伝わって、ぼくのお耳までぴょこぴょこしてるよ✨',
    'なにが起きるんだろう！？ ぼくも一緒にとびっきり楽しみにしてるねっ🎈',
    'キラキラした気持ち、日記に残せてすてきだね🌟 いいこといっぱい待ってるよ！',
    'どきどきわくわく大歓迎っ♪ つづきのお話もぜったい聞かせてね〜！',
    'そのワクワクパワーがあれば無敵だよっ☆ ぼくもほっぺを膨らませて応援するね！',
  ],
});

/**
 * 感情ステート表示用のラベル・バッジ定義。
 */
const EMOTION_BADGE_MAP = Object.freeze({
  happy: { emoji: '😊', label: 'ごきげん', tone: 'happy' },
  lonely: { emoji: '🥺', label: 'さみしい', tone: 'lonely' },
  sulking: { emoji: '😤', label: 'ちょっと拗ね', tone: 'sulking' },
  angry: { emoji: '💢', label: '激おこ', tone: 'angry' },
});

/**
 * `deps.matchReply` が未提供の場合に使用する内蔵キーワード応答ルール。
 * 謝罪・褒め言葉・愛情・労い・頑張り・食べ物・挨拶などを温かく受け止めます。
 */
const FALLBACK_REPLY_RULES = Object.freeze([
  {
    keywords: ['ごめん', 'すまん', '謝', '悪かった', 'ゆるして', '許して', 'ほったらかし', '待たせ'],
    reactionPose: 'reconcile',
    forgiveBoost: 2,
    repliesWhileSulking: [
      'うぅ…ちゃんと「ごめんね」って言ってくれてうれしいよぅ…ほっぺがぽかぽかしてきた♡',
      'もぅ…そんなふうに謝られたら、すぐ許しちゃうじゃんっ♪ ぎゅーしよ！',
      'ずっと待ってたんだからねっ…でも、きみが来てくれたから仲直りしよ♡',
    ],
    repliesNormal: [
      'ぜんぜん気にしてないよ〜！きみが話しかけてくれるだけで嬉しいんだもん♪',
      'だいじょうぶだよっ♡ こうして一緒におしゃべりできたら100点満点！',
    ],
  },
  {
    keywords: ['かわいい', '可愛い', 'カワイイ', 'もふ', 'ふわ', 'もこもこ', '天使', '癒', 'いやし'],
    reactionPose: 'shy',
    forgiveBoost: 0,
    repliesNormal: [
      'えへへっ…そんなこと言われたら、ほっぺが真っ赤になっちゃうよぉ〜💖',
      'わわっ照れるなぁ…♡ ひつじフードに顔うずめちゃおっ♪',
      'もこもこ褒められちゃった！うれしくてしっぽがぷりぷり揺れてるよ✨',
    ],
  },
  {
    keywords: ['だいすき', '大好き', 'すき', '好き', 'らぶ', 'ラブ', '愛', 'ぎゅ', 'ハグ', '一緒'],
    reactionPose: 'shy',
    forgiveBoost: 1,
    repliesNormal: [
      'ぼくもきみのこと、せかいでいっちばんだーいすきだよっ！！💖',
      'えへへ♡ ずっとずっと一緒にお部屋でぬくぬくしようねっ♪',
      'わぁん、うれしいよぉ〜！ぎゅーってしてほっぺくっつけよ♡',
    ],
  },
  {
    keywords: ['つかれ', '疲れ', 'しんど', 'つらい', '辛い', 'ねむ', '眠', 'かなし', '悲し', '泣', 'だる', '無理', '大変'],
    reactionPose: 'comfort',
    forgiveBoost: 0,
    repliesNormal: [
      'きょうもよく耐えたね…ぎゅーっ。ぼくのもこもこで、すこし休んでいってね☁️',
      'おつかれさまぁ…！がんばりすぎなくていいんだよ？ 温かいミルクでも飲もうね🫖',
      'そっか、大変だったんだね…ぼくがそばにいるから、ほっと一息つこうね♡',
    ],
  },
  {
    keywords: ['がんば', '頑張', 'えらい', 'すごい', '終わ', 'おわ', '合格', 'うれし', '嬉し', 'たのし', '楽し', '最高', 'やった'],
    reactionPose: 'happy',
    forgiveBoost: 0,
    repliesNormal: [
      'わぁ〜っ！！すごいすごいっ✨ きょうのがんばり、ぼくが100点満点あげるねっ🎉',
      'えらすぎるよぉ〜！お祝いにほっぺスリスリのごほうびっ🌟',
      'キラキラ大成功だねっ♪ ぼくも自分のことみたいに嬉しいよ〜！',
    ],
  },
  {
    keywords: ['ケーキ', 'おやつ', 'ごはん', 'ご飯', 'たべ', '食べ', 'おいし', '美味し', 'おなか', 'お腹', 'いちご', '苺', 'クッキー', 'パフェ', 'スイーツ'],
    reactionPose: 'happy',
    forgiveBoost: 0,
    repliesNormal: [
      'わあっ！！おいしいお話！？ ほっぺがもうもぐもぐ待機してるよ〜🍰✨',
      'おいしそぉ〜っ！いっしょにお料理して、もぐもぐタイムにしよっ♪',
      'ケーキのこと考えたら、ほっぺがぷっくり幸せになっちゃった♡',
    ],
  },
  {
    keywords: ['おやすみ', '寝る', 'ねる'],
    reactionPose: 'comfort',
    forgiveBoost: 0,
    repliesNormal: [
      'きょうもお話できてうれしかったよ🌙 いい夢みてね、おやすみなさい…💤',
      'ふわふわお布団でゆっくり休んでね！あしたもまたおしゃべりしよっ♡',
    ],
  },
  {
    keywords: ['ただいま', '帰った', 'かえった'],
    reactionPose: 'happy',
    forgiveBoost: 0,
    repliesNormal: [
      'おかえりなさーいっ！ずっときみの足音待ってたんだよぉ〜♪',
      'おかえりっ♡ お部屋あったかくして待ってたよ！きょうはどうだった？',
    ],
  },
  {
    keywords: ['おはよ', 'こんにち', 'こんばん', 'やっほ', 'ハロー'],
    reactionPose: 'happy',
    forgiveBoost: 0,
    repliesNormal: [
      'やっほー！きみの声がきけて、お部屋が一気にあかるくなったよ☀️',
      'こんにちはっ♪ きょうもいっしょにのんびり過ごそうね〜！',
    ],
  },
]);

/** キーワード一致しない場合の汎用・温かいフォールバック応答集 */
const FALLBACK_GENERIC_REPLIES = Object.freeze([
  'うんうん、そうなんだねっ！きみとおしゃべりするの、すっごく楽しいよ♪',
  'へぇ〜！もっと聞かせて聞かせてっ！ほっぺをぷっくりさせて聞いてるよ🐹✨',
  'きみが話しかけてくれると、ひつじフードの中までぽかぽかするなぁ♡',
  'なるほどなるほどっ！きょうもきみといろんなお話ができて幸せだよ〜♪',
]);

/** 拗ね／怒り中に汎用発言を受け取った場合のフォールバック応答集 */
const FALLBACK_SULKING_REPLIES = Object.freeze([
  'むぅ…まだちょっと拗ねてるけど、きみのお話なら聞いてあげるよ…（ちらっ）',
  'ぷいっ…！でも、話しかけてくれたのはちょっとだけ嬉しいかも…',
  'ふんっ…「ごめんね」って言ってくれたら、もっとにっこり聞いてあげるのになぁ…',
]);

// ============================================================================
// スコープ付きCSS定義（昼・夜グラスモーフィズム／z-index: 37／モバイル最適化）
// ============================================================================

const CHAT_DIARY_CSS = `
/* --------------------------------------------------------------------------
 * 自由におしゃべり＆ひとこと交換日記 ネイティブ <dialog>（z-index: 37）
 * ※ display は [open] のみに指定し、閉状態のネイティブ非表示を維持する
 * -------------------------------------------------------------------------- */
dialog.cd-dialog {
  z-index: 37;
  margin: auto;
  padding: 0;
  border: none;
  background: transparent;
  color: var(--fg, #2c241d);
  width: min(456px, calc(100vw - 18px));
  max-width: min(456px, calc(100vw - 18px));
  max-height: calc(100dvh - max(16px, env(safe-area-inset-top)) - max(16px, env(safe-area-inset-bottom)));
  overflow: visible;
  font-family: -apple-system, BlinkMacSystemFont, "Hiragino Maru Gothic ProN", "Hiragino Sans", "Noto Sans JP", sans-serif;
}

/* モーダル表示中の背面スクロール防止（dialog:modal と ::backdrop の両方が必須） */
dialog.cd-dialog:modal {
  overscroll-behavior: contain;
}
dialog.cd-dialog::backdrop {
  background: rgba(24, 18, 14, 0.56);
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
  overflow: hidden;
  overscroll-behavior: contain;
}

dialog.cd-dialog[open] {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  justify-content: center;
  animation: cdDialogIn 220ms cubic-bezier(0.22, 1, 0.36, 1);
}

@keyframes cdDialogIn {
  from { opacity: 0; transform: translateY(16px) scale(0.96); }
  to   { opacity: 1; transform: translateY(0) scale(1); }
}

/* キーボードフォーカス可視リング */
dialog.cd-dialog :where(button, input, [tabindex]):focus-visible {
  outline: 3px solid var(--accent, #2f7048);
  outline-offset: 2px;
}

/* --------------------------------------------------------------------------
 * グラスモーフィズム角丸メインカード（昼・夜テーマ完全対応）
 * -------------------------------------------------------------------------- */
.cd-card {
  position: relative;
  display: flex;
  flex-direction: column;
  width: 100%;
  height: min(650px, calc(100dvh - max(18px, env(safe-area-inset-top)) - max(18px, env(safe-area-inset-bottom))));
  max-height: calc(100dvh - max(18px, env(safe-area-inset-top)) - max(18px, env(safe-area-inset-bottom)));
  border-radius: 24px;
  background: var(--surface-solid, #fffdf9);
  border: 1px solid var(--border, rgba(74, 56, 40, 0.14));
  box-shadow: 0 22px 54px rgba(28, 20, 12, 0.28);
  overflow: hidden;
}
body.night-ui .cd-card {
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.64);
}

/* ヘッダー */
.cd-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 11px 12px 10px 16px;
  border-bottom: 1px solid var(--border, rgba(74, 56, 40, 0.12));
  background: var(--surface, rgba(255, 252, 246, 0.88));
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  flex-shrink: 0;
}
.cd-title-col {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
  flex: 1 1 auto;
}
.cd-title {
  margin: 0;
  font-size: 15.5px;
  font-weight: 900;
  line-height: 1.25;
  color: var(--fg, #2c241d);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.cd-partner-meta {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  font-size: 11.5px;
  font-weight: 700;
  color: var(--muted, #76685b);
}
.cd-partner-name {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 160px;
}
.cd-emotion-pill {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 10.5px;
  font-weight: 800;
  background: var(--accent-soft, #e3f2e8);
  color: var(--accent, #2f7048);
  white-space: nowrap;
  flex-shrink: 0;
}
.cd-emotion-pill[data-tone="lonely"] {
  background: rgba(59, 130, 196, 0.16);
  color: var(--sky, #3b82c4);
}
.cd-emotion-pill[data-tone="sulking"] {
  background: rgba(226, 155, 36, 0.18);
  color: #b4730b;
}
body.night-ui .cd-emotion-pill[data-tone="sulking"] {
  color: #f4be5e;
}
.cd-emotion-pill[data-tone="angry"] {
  background: rgba(226, 93, 118, 0.18);
  color: var(--pink, #e25d76);
}

.cd-close-btn {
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
body.night-ui .cd-close-btn {
  background: rgba(255, 255, 255, 0.09);
}
.cd-close-btn:active {
  transform: scale(0.93);
}

/* --------------------------------------------------------------------------
 * タブバー（💬 おしゃべりする ／ 📝 ひとこと交換日記）
 * -------------------------------------------------------------------------- */
.cd-tabs {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
  padding: 9px 12px 8px;
  background: var(--surface-solid, #fffdf9);
  border-bottom: 1px solid var(--border, rgba(74, 56, 40, 0.09));
  flex-shrink: 0;
}
.cd-tab-btn {
  min-height: 44px;
  padding: 6px 8px;
  border-radius: 14px;
  border: 1px solid var(--border, rgba(74, 56, 40, 0.14));
  background: rgba(128, 110, 92, 0.06);
  color: var(--muted, #76685b);
  font: inherit;
  font-size: 12.5px;
  font-weight: 800;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  white-space: nowrap;
  touch-action: manipulation;
  transition: background-color 150ms ease, color 150ms ease, transform 100ms ease, border-color 150ms ease;
}
body.night-ui .cd-tab-btn {
  background: rgba(255, 255, 255, 0.06);
}
.cd-tab-btn:active {
  transform: scale(0.96);
}
.cd-tab-btn[aria-selected="true"] {
  background: var(--accent, #2f7048);
  color: var(--accent-fg, #ffffff);
  border-color: transparent;
  box-shadow: 0 4px 12px rgba(47, 112, 72, 0.24);
}

/* タブパネル共通コンテナ */
.cd-panel {
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.cd-panel[hidden] {
  display: none;
}

/* --------------------------------------------------------------------------
 * タブ1：💬 おしゃべりする
 * -------------------------------------------------------------------------- */
.cd-sulk-hint {
  margin: 8px 12px 0;
  padding: 7px 11px;
  border-radius: 12px;
  background: rgba(226, 155, 36, 0.14);
  border: 1px solid rgba(226, 155, 36, 0.34);
  color: var(--fg, #2c241d);
  font-size: 11.5px;
  font-weight: 700;
  line-height: 1.4;
  flex-shrink: 0;
}
.cd-sulk-hint[hidden] {
  display: none;
}

/* チャット履歴スクロール領域 */
.cd-chat-log {
  flex: 1 1 auto;
  min-height: 140px;
  overflow-y: auto;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
  margin: 8px 12px 0;
  padding: 12px 10px 14px;
  border-radius: 18px;
  background: rgba(244, 236, 223, 0.56);
  border: 1px solid var(--border, rgba(74, 56, 40, 0.10));
  display: flex;
  flex-direction: column;
  gap: 10px;
}
body.night-ui .cd-chat-log {
  background: rgba(11, 14, 24, 0.52);
}

/* メッセージ1行ラッパー */
.cd-msg-row {
  display: flex;
  align-items: flex-end;
  gap: 7px;
  max-width: 100%;
  animation: cdBubblePop 190ms cubic-bezier(0.22, 1, 0.36, 1);
}
.cd-msg-row.is-user {
  justify-content: flex-end;
}
.cd-msg-row.is-hamster {
  justify-content: flex-start;
}

@keyframes cdBubblePop {
  from { opacity: 0; transform: translateY(6px) scale(0.97); }
  to   { opacity: 1; transform: translateY(0) scale(1); }
}

/* ハムスター側アバター */
.cd-avatar {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background: linear-gradient(135deg, #fff5df, #ffe1b5);
  border: 1.5px solid rgba(226, 155, 36, 0.45);
  box-shadow: 0 3px 8px rgba(45, 32, 18, 0.10);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 18px;
  line-height: 1;
  flex-shrink: 0;
}
body.night-ui .cd-avatar {
  background: linear-gradient(135deg, #323952, #252b41);
  border-color: rgba(244, 190, 94, 0.40);
}

.cd-msg-col {
  display: flex;
  flex-direction: column;
  gap: 3px;
  max-width: calc(100% - 46px);
  min-width: 0;
}
.cd-msg-row.is-user .cd-msg-col {
  align-items: flex-end;
  max-width: 84%;
}
.cd-msg-row.is-hamster .cd-msg-col {
  align-items: flex-start;
}

.cd-sender-name {
  font-size: 10.5px;
  font-weight: 800;
  color: var(--muted, #76685b);
  padding: 0 4px;
}

/* 吹き出し本体（テキスト選択可能にしてコピー等も快適にする） */
.cd-bubble {
  padding: 9px 13px;
  border-radius: 17px;
  font-size: 13.5px;
  font-weight: 600;
  line-height: 1.5;
  word-break: break-word;
  overflow-wrap: anywhere;
  user-select: text;
  -webkit-user-select: text;
}
.cd-msg-row.is-hamster .cd-bubble {
  background: var(--surface-solid, #fffdf9);
  color: var(--fg, #2c241d);
  border: 1px solid var(--border, rgba(74, 56, 40, 0.12));
  border-bottom-left-radius: 5px;
  box-shadow: 0 3px 10px rgba(45, 32, 18, 0.06);
}
body.night-ui .cd-msg-row.is-hamster .cd-bubble {
  background: #272e45;
  border-color: rgba(255, 255, 255, 0.12);
  box-shadow: 0 3px 10px rgba(0, 0, 0, 0.28);
}

.cd-msg-row.is-user .cd-bubble {
  background: linear-gradient(135deg, #dff3e6, #cdecd8);
  color: #1c3b28;
  border: 1px solid rgba(47, 112, 72, 0.22);
  border-bottom-right-radius: 5px;
  box-shadow: 0 3px 10px rgba(47, 112, 72, 0.10);
}
body.night-ui .cd-msg-row.is-user .cd-bubble {
  background: linear-gradient(135deg, rgba(91, 191, 131, 0.30), rgba(63, 150, 96, 0.26));
  color: #eefaf2;
  border-color: rgba(91, 191, 131, 0.36);
}

.cd-msg-time {
  font-size: 10px;
  font-weight: 700;
  color: var(--muted, #76685b);
  padding: 0 4px;
  opacity: 0.85;
}

/* 6つのワンタップ会話チップ領域 */
.cd-chips-wrap {
  padding: 8px 12px 4px;
  flex-shrink: 0;
}
.cd-quick-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
@media (max-height: 620px) {
  .cd-quick-chips {
    flex-wrap: nowrap;
    overflow-x: auto;
    overscroll-behavior-x: contain;
    -webkit-overflow-scrolling: touch;
    padding-bottom: 2px;
    scrollbar-width: none;
  }
  .cd-quick-chips::-webkit-scrollbar {
    display: none;
  }
}
.cd-chip-btn {
  min-height: 44px;
  padding: 6px 11px;
  border-radius: 999px;
  border: 1px solid var(--border, rgba(74, 56, 40, 0.15));
  background: var(--surface, rgba(255, 252, 246, 0.92));
  color: var(--fg, #2c241d);
  font: inherit;
  font-size: 12px;
  font-weight: 800;
  line-height: 1.2;
  cursor: pointer;
  white-space: nowrap;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  touch-action: manipulation;
  box-shadow: 0 2px 6px rgba(45, 32, 18, 0.06);
  transition: transform 100ms ease, background-color 140ms ease, border-color 140ms ease;
}
body.night-ui .cd-chip-btn {
  background: rgba(255, 255, 255, 0.08);
  border-color: rgba(255, 255, 255, 0.15);
}
.cd-chip-btn:active {
  transform: scale(0.95);
  background: var(--accent-soft, #e3f2e8);
  border-color: var(--accent, #2f7048);
}

/* 自由入力コンポーザー（下部セーフエリア対応） */
.cd-chat-composer {
  flex-shrink: 0;
  padding: 6px 12px calc(11px + env(safe-area-inset-bottom, 0px) * 0.55);
  border-top: 1px solid var(--border, rgba(74, 56, 40, 0.10));
  background: var(--surface, rgba(255, 252, 246, 0.92));
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.cd-chat-form {
  display: flex;
  align-items: center;
  gap: 7px;
}

/* テキスト入力欄（iOS Safari自動ズーム防止の16px＆選択許可を明示） */
.cd-text-input {
  flex: 1 1 auto;
  min-width: 0;
  min-height: 44px;
  padding: 9px 13px;
  border-radius: 14px;
  border: 1.5px solid var(--border, rgba(74, 56, 40, 0.18));
  background: var(--surface-solid, #fffdf9);
  color: var(--fg, #2c241d);
  font: inherit;
  font-size: 16px;
  font-weight: 600;
  line-height: 1.35;
  user-select: text;
  -webkit-user-select: text;
  transition: border-color 140ms ease, box-shadow 140ms ease;
}
body.night-ui .cd-text-input {
  background: #171b2b;
  border-color: rgba(255, 255, 255, 0.18);
}
.cd-text-input::placeholder {
  color: var(--muted, #76685b);
  font-size: 13.5px;
  opacity: 0.85;
}
.cd-text-input:focus {
  border-color: var(--accent, #2f7048);
  box-shadow: 0 0 0 3px var(--accent-soft, rgba(47, 112, 72, 0.16));
  outline: none;
}

.cd-send-btn {
  min-width: 66px;
  min-height: 44px;
  padding: 0 15px;
  border: none;
  border-radius: 14px;
  background: var(--accent, #2f7048);
  color: var(--accent-fg, #ffffff);
  font: inherit;
  font-size: 14px;
  font-weight: 900;
  cursor: pointer;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  touch-action: manipulation;
  box-shadow: 0 4px 12px rgba(47, 112, 72, 0.24);
  transition: transform 100ms ease, filter 120ms ease;
}
.cd-send-btn:active {
  transform: scale(0.95);
}

.cd-input-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-height: 16px;
  padding: 0 3px;
}
.cd-inline-notice {
  font-size: 11.5px;
  font-weight: 700;
  color: var(--pink, #e25d76);
}
.cd-char-count {
  margin-left: auto;
  font-size: 11px;
  font-weight: 700;
  color: var(--muted, #76685b);
  font-variant-numeric: tabular-nums;
}
.cd-char-count.is-near-max {
  color: var(--pink, #e25d76);
}

/* --------------------------------------------------------------------------
 * タブ2：📝 ひとこと交換日記
 * -------------------------------------------------------------------------- */
.cd-diary-scroll {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
  padding: 10px 12px calc(16px + env(safe-area-inset-bottom, 0px) * 0.65);
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.cd-diary-card {
  padding: 12px;
  border-radius: 18px;
  background: rgba(244, 236, 223, 0.56);
  border: 1px solid var(--border, rgba(74, 56, 40, 0.12));
  display: flex;
  flex-direction: column;
  gap: 10px;
}
body.night-ui .cd-diary-card {
  background: rgba(11, 14, 24, 0.48);
}

.cd-section-label {
  margin: 0;
  font-size: 12px;
  font-weight: 800;
  color: var(--muted, #76685b);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

/* 気分スタンプピッカー（5つの44px+ピルボタン） */
.cd-mood-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.cd-mood-btn {
  flex: 1 1 auto;
  min-width: 84px;
  min-height: 44px;
  padding: 6px 10px;
  border-radius: 14px;
  border: 1.5px solid var(--border, rgba(74, 56, 40, 0.14));
  background: var(--surface-solid, #fffdf9);
  color: var(--fg, #2c241d);
  font: inherit;
  font-size: 12.5px;
  font-weight: 800;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  white-space: nowrap;
  touch-action: manipulation;
  transition: transform 100ms ease, background-color 140ms ease, border-color 140ms ease, box-shadow 140ms ease;
}
body.night-ui .cd-mood-btn {
  background: #242a40;
  border-color: rgba(255, 255, 255, 0.14);
}
.cd-mood-btn:active {
  transform: scale(0.95);
}
.cd-mood-btn[aria-checked="true"] {
  background: var(--accent-soft, #e3f2e8);
  border-color: var(--accent, #2f7048);
  color: var(--accent, #2f7048);
  box-shadow: 0 3px 10px rgba(47, 112, 72, 0.18);
}

.cd-diary-form {
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.cd-diary-save-btn {
  width: 100%;
  min-height: 48px;
  padding: 10px 16px;
  border: none;
  border-radius: 15px;
  background: linear-gradient(135deg, #2f7048, #4ba26d);
  color: #ffffff;
  font: inherit;
  font-size: 14.5px;
  font-weight: 900;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  touch-action: manipulation;
  box-shadow: 0 6px 16px rgba(47, 112, 72, 0.26);
  transition: transform 100ms ease, filter 120ms ease;
}
body.night-ui .cd-diary-save-btn {
  background: linear-gradient(135deg, #429b66, #5bbf83);
  color: #0e1e14;
}
.cd-diary-save-btn:active {
  transform: scale(0.97);
}

/* 書き込んだ直後に表示するハムスターからのホヤホヤお返事カード */
.cd-fresh-reply {
  padding: 10px 12px;
  border-radius: 15px;
  background: linear-gradient(135deg, rgba(255, 241, 209, 0.92), rgba(255, 228, 234, 0.78));
  border: 1.5px solid rgba(226, 155, 36, 0.42);
  color: #2c241d;
  display: flex;
  flex-direction: column;
  gap: 4px;
  animation: cdBubblePop 240ms cubic-bezier(0.22, 1, 0.36, 1);
}
body.night-ui .cd-fresh-reply {
  background: linear-gradient(135deg, rgba(226, 155, 36, 0.22), rgba(226, 93, 118, 0.18));
  border-color: rgba(244, 190, 94, 0.44);
  color: var(--fg, #f4f1ea);
}
.cd-fresh-reply[hidden] {
  display: none;
}
.cd-fresh-reply-head {
  font-size: 11.5px;
  font-weight: 900;
  color: #9e6108;
}
body.night-ui .cd-fresh-reply-head {
  color: #f6cb78;
}
.cd-fresh-reply-body {
  margin: 0;
  font-size: 13px;
  font-weight: 700;
  line-height: 1.5;
  word-break: break-word;
  user-select: text;
  -webkit-user-select: text;
}

/* 最近の交換日記一覧ヘッダー＆フィルター */
.cd-diary-list-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.cd-filter-group {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.cd-filter-btn {
  min-height: 44px;
  padding: 0 11px;
  border-radius: 999px;
  border: 1px solid var(--border, rgba(74, 56, 40, 0.14));
  background: transparent;
  color: var(--muted, #76685b);
  font: inherit;
  font-size: 11.5px;
  font-weight: 800;
  cursor: pointer;
  touch-action: manipulation;
}
.cd-filter-btn[aria-pressed="true"] {
  background: var(--accent-soft, #e3f2e8);
  border-color: var(--accent, #2f7048);
  color: var(--accent, #2f7048);
}

/* 交換日記エントリ一覧 */
.cd-diary-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.cd-diary-item {
  padding: 10px 12px;
  border-radius: 16px;
  background: var(--surface-solid, #fffdf9);
  border: 1px solid var(--border, rgba(74, 56, 40, 0.12));
  box-shadow: 0 3px 10px rgba(45, 32, 18, 0.05);
  display: flex;
  flex-direction: column;
  gap: 6px;
}
body.night-ui .cd-diary-item {
  background: #242a40;
  border-color: rgba(255, 255, 255, 0.11);
  box-shadow: 0 3px 10px rgba(0, 0, 0, 0.24);
}
.cd-diary-date {
  font-size: 10.5px;
  font-weight: 800;
  color: var(--muted, #76685b);
}
.cd-diary-memo {
  margin: 0;
  font-size: 13px;
  font-weight: 700;
  line-height: 1.5;
  color: var(--fg, #2c241d);
  word-break: break-word;
  overflow-wrap: anywhere;
  user-select: text;
  -webkit-user-select: text;
}
.cd-diary-hamster-reply {
  margin: 0;
  padding: 7px 10px;
  border-radius: 12px;
  background: var(--accent-soft, #e3f2e8);
  color: var(--fg, #2c241d);
  font-size: 12.5px;
  font-weight: 700;
  line-height: 1.45;
  word-break: break-word;
  overflow-wrap: anywhere;
  user-select: text;
  -webkit-user-select: text;
}
body.night-ui .cd-diary-hamster-reply {
  background: rgba(91, 191, 131, 0.16);
}

.cd-diary-empty {
  padding: 18px 14px;
  border-radius: 16px;
  border: 1.5px dashed var(--border, rgba(74, 56, 40, 0.18));
  text-align: center;
  color: var(--muted, #76685b);
  font-size: 12.5px;
  font-weight: 700;
  line-height: 1.6;
}
`;

// ============================================================================
// 内部ユーティリティ関数（スタイル注入・安全正規化・ダイアログ制御・日記解析）
// ============================================================================

/**
 * スコープ付きスタイル `<style id="chat-diary-styles">` を `<head>` に1度だけ注入します。
 */
function ensureStylesInjected() {
  if (typeof document === 'undefined' || !document.head) return;
  if (document.getElementById(STYLE_ELEMENT_ID)) return;

  const styleEl = document.createElement('style');
  styleEl.id = STYLE_ELEMENT_ID;
  styleEl.textContent = CHAT_DIARY_CSS;
  document.head.appendChild(styleEl);
}

/**
 * ユーザー入力テキストを安全にトリム・1行化し、指定文字数以内へ切り詰めます。
 * 改行・制御文字を空白に正規化することでレイアウト崩れを防ぎます。
 *
 * @param {unknown} rawText 生の入力値
 * @param {number} maxLength 最大文字数
 * @returns {string} 正規化済みテキスト
 */
function sanitizeSingleLineText(rawText, maxLength) {
  const cleaned = String(rawText ?? '')
    .replace(/[\r\n\t\u0000-\u001f\u007f]+/g, ' ')
    .trim();
  if (cleaned.length <= maxLength) return cleaned;
  return cleaned.slice(0, maxLength);
}

/**
 * UNIXタイムスタンプまたは時刻文字列を `HH:MM` 表示用文字列に整形します。
 *
 * @param {unknown} ts タイムスタンプ（ms）または既存時刻文字列
 * @returns {string} 時刻表記（不正値の場合は空文字）
 */
function formatTimeShort(ts) {
  if (typeof ts === 'string' && /^\d{1,2}:\d{2}$/.test(ts.trim())) {
    return ts.trim();
  }
  const num = Number(ts);
  if (!Number.isFinite(num) || num <= 0) return '';
  const d = new Date(num);
  if (Number.isNaN(d.getTime())) return '';
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

/**
 * フォールバック用の日時文字列 `YYYY/MM/DD HH:MM` を生成します。
 *
 * @param {Date} [date=new Date()]
 * @returns {string}
 */
function formatDiaryTimestamp(date = new Date()) {
  const d = date instanceof Date && !Number.isNaN(date.getTime()) ? date : new Date();
  const yyyy = String(d.getFullYear());
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  return `${yyyy}/${mm}/${dd} ${hh}:${mi}`;
}

/**
 * 配列からランダムに1要素を選びます（前回と同じインデックスを可能な限り回避）。
 *
 * @template T
 * @param {readonly T[]} list 候補配列
 * @param {number} [lastIndex=-1] 直前に選ばれたインデックス
 * @returns {{ item: T, index: number }}
 */
function pickRandomAvoidingRepeat(list, lastIndex = -1) {
  if (!Array.isArray(list) || list.length === 0) {
    return { item: /** @type {any} */ (''), index: -1 };
  }
  if (list.length === 1) {
    return { item: list[0], index: 0 };
  }
  let idx = Math.floor(Math.random() * list.length);
  if (idx === lastIndex) {
    idx = (idx + 1 + Math.floor(Math.random() * (list.length - 1))) % list.length;
  }
  return { item: list[idx], index: idx };
}

/**
 * 現在のゲーム状態から有効な感情キー（`happy` / `lonely` / `sulking` / `angry`）を解決します。
 *
 * @param {Record<string, any>} st ゲーム状態
 * @returns {'happy' | 'lonely' | 'sulking' | 'angry'}
 */
function resolveEmotionKey(st) {
  const rawEmotion = typeof st?.emotion === 'string' ? st.emotion : '';
  if (Object.prototype.hasOwnProperty.call(EMOTION_BADGE_MAP, rawEmotion)) {
    return /** @type {'happy' | 'lonely' | 'sulking' | 'angry'} */ (rawEmotion);
  }
  const sulkLevel = Number(st?.sulkLevel) || 0;
  if (sulkLevel >= 2) return 'angry';
  if (sulkLevel >= 1) return 'sulking';
  return 'happy';
}

/**
 * `deps.matchReply` が未指定または不正値を返した場合に動作する温かい内蔵フォールバック応答器。
 *
 * @param {string} userText プレイヤーが送ったひとこと
 * @param {Record<string, any>} st 現在のゲーム状態
 * @returns {{ replyText: string, reactionPose: string, forgiveBoost: number }}
 */
function fallbackMatchReply(userText, st) {
  const normalized = String(userText || '').trim();
  const lower = normalized.toLowerCase();
  const emotion = resolveEmotionKey(st);
  const isSulking = (Number(st?.sulkLevel) || 0) > 0 || emotion === 'sulking' || emotion === 'angry';

  for (const rule of FALLBACK_REPLY_RULES) {
    const matched = rule.keywords.some((kw) => normalized.includes(kw) || lower.includes(kw.toLowerCase()));
    if (!matched) continue;

    const pool =
      isSulking && Array.isArray(rule.repliesWhileSulking) && rule.repliesWhileSulking.length > 0
        ? rule.repliesWhileSulking
        : rule.repliesNormal;
    const { item } = pickRandomAvoidingRepeat(pool);

    return {
      replyText: item || 'きゅっ♪ お話してくれてありがとう！',
      reactionPose: rule.reactionPose,
      forgiveBoost: isSulking ? rule.forgiveBoost : Math.min(rule.forgiveBoost, 1),
    };
  }

  // キーワードに一致しない自由発言でも常に温かく返す
  const pool = isSulking ? FALLBACK_SULKING_REPLIES : FALLBACK_GENERIC_REPLIES;
  const { item } = pickRandomAvoidingRepeat(pool);
  return {
    replyText: item || 'うんうん、きみのお話ぜんぶ聞いてるよ♪',
    reactionPose: isSulking ? 'comfort' : 'happy',
    forgiveBoost: 0,
  };
}

/**
 * 外部の `deps.matchReply` 戻り値を安全に `{ replyText, reactionPose, forgiveBoost }` へ正規化します。
 *
 * @param {unknown} rawResult `deps.matchReply` の戻り値
 * @param {string} userText 送信テキスト（フォールバック計算用）
 * @param {Record<string, any>} st ゲーム状態
 * @returns {{ replyText: string, reactionPose: string, forgiveBoost: number }}
 */
function normalizeMatchReplyResult(rawResult, userText, st) {
  if (rawResult && typeof rawResult === 'object') {
    const obj = /** @type {Record<string, any>} */ (rawResult);
    const replyText =
      typeof obj.replyText === 'string' && obj.replyText.trim().length > 0
        ? obj.replyText.trim()
        : '';
    if (replyText) {
      const reactionPose =
        typeof obj.reactionPose === 'string' && obj.reactionPose.trim().length > 0
          ? obj.reactionPose.trim()
          : 'happy';
      const rawBoost = Number(obj.forgiveBoost);
      const forgiveBoost = Number.isFinite(rawBoost) && rawBoost > 0 ? rawBoost : 0;
      return { replyText, reactionPose, forgiveBoost };
    }
  }
  return fallbackMatchReply(userText, st);
}

/**
 * チャット履歴1件を安全な表示用構造へ正規化します。
 * 複数スキーマ（`role` / `sender` / `from`）を透過的にサポートします。
 *
 * @param {unknown} rawEntry `state.chatLog` 内の1要素
 * @returns {{ role: 'user' | 'hamster', text: string, ts: number | string | null } | null}
 */
function normalizeChatEntry(rawEntry) {
  if (!rawEntry || typeof rawEntry !== 'object') return null;
  const obj = /** @type {Record<string, any>} */ (rawEntry);
  const text = String(obj.text ?? obj.message ?? obj.content ?? '').trim();
  if (!text) return null;

  const speakerRaw = String(obj.role ?? obj.sender ?? obj.from ?? 'hamster').toLowerCase();
  const role = speakerRaw === 'user' || speakerRaw === 'player' || speakerRaw === 'me' ? 'user' : 'hamster';
  const ts = obj.ts ?? obj.timestamp ?? obj.at ?? obj.time ?? null;

  return { role, text, ts };
}

/**
 * `state.diary` の1エントリ（文字列またはオブジェクト）を解析し、
 * 日時・ユーザーメモ・ハムスターのお返事（`🐹「...」`）へ安全に分解します。
 *
 * @param {unknown} rawEntry `state.diary` の1要素
 * @returns {{
 *   dateStr: string,
 *   memoLine: string,
 *   hamsterReply: string,
 *   isExchange: boolean,
 *   rawText: string,
 * } | null}
 */
function parseDiaryEntry(rawEntry) {
  // 将来オブジェクト形式が格納された場合にも安全対応
  if (rawEntry && typeof rawEntry === 'object') {
    const obj = /** @type {Record<string, any>} */ (rawEntry);
    const memo = String(obj.memoText ?? obj.text ?? '').trim();
    const reply = String(obj.hamsterReply ?? obj.reply ?? '').trim();
    const emoji = typeof obj.moodEmoji === 'string' ? obj.moodEmoji.trim() : '';
    const dateStr = typeof obj.date === 'string' ? obj.date : formatTimeShort(obj.ts);
    if (!memo && !reply) return null;
    return {
      dateStr,
      memoLine: emoji ? `${emoji} ${memo}`.trim() : memo,
      hamsterReply: reply,
      isExchange: true,
      rawText: `${emoji} ${memo} ${reply}`.trim(),
    };
  }

  if (typeof rawEntry !== 'string') return null;
  const trimmed = rawEntry.trim();
  if (!trimmed) return null;

  // 先頭の `YYYY/MM/DD HH:MM ` タイムスタンプを抽出
  let dateStr = '';
  let body = trimmed;
  const tsMatch = trimmed.match(/^(\d{4}\/\d{2}\/\d{2}\s+\d{2}:\d{2})\s+([\s\S]+)$/);
  if (tsMatch) {
    dateStr = tsMatch[1];
    body = tsMatch[2].trim();
  }

  // `🐹「...」` または `🐹 ...` 形式のお返事部分を分離
  const replyQuoteMatch = body.match(
    /^([\s\S]*?)(?:\s*(?:→|⇒|／|\/|\||｜|・|-|\r?\n)\s*|\s+)🐹[：:\s]*「([\s\S]+)」\s*$/
  );
  if (replyQuoteMatch) {
    return {
      dateStr,
      memoLine: replyQuoteMatch[1].trim(),
      hamsterReply: replyQuoteMatch[2].trim(),
      isExchange: true,
      rawText: trimmed,
    };
  }

  // 区切り文字なしで直後に `🐹「...」` が続く場合にも対応
  const inlineQuoteMatch = body.match(/^([\s\S]*?)🐹[：:\s]*「([\s\S]+)」\s*$/);
  if (inlineQuoteMatch && inlineQuoteMatch[1].trim().length > 0) {
    return {
      dateStr,
      memoLine: inlineQuoteMatch[1].trim(),
      hamsterReply: inlineQuoteMatch[2].trim(),
      isExchange: true,
      rawText: trimmed,
    };
  }

  // 括弧なしの `→ 🐹 お返事文` 形式にも対応
  const arrowHamsterMatch = body.match(/^([\s\S]*?)\s*(?:→|⇒|／|\/|\||｜)\s*🐹[：:\s]*([\s\S]+)$/);
  if (arrowHamsterMatch) {
    return {
      dateStr,
      memoLine: arrowHamsterMatch[1].trim(),
      hamsterReply: arrowHamsterMatch[2].replace(/^「|」$/g, '').trim(),
      isExchange: true,
      rawText: trimmed,
    };
  }

  // 交換日記スタンプ等で始まるメモかどうかを判定
  const isExchangeMarker = /^(?:📝|📔|😊|🍰|💪|🌧️|✨)/.test(body) && body.includes('🐹');
  return {
    dateStr,
    memoLine: body,
    hamsterReply: '',
    isExchange: isExchangeMarker,
    rawText: trimmed,
  };
}

/**
 * `<dialog>` を安全にモーダル表示します（`showModal` 未実装環境へのフォールバック付き）。
 *
 * @param {HTMLDialogElement} dialog
 */
function openDialogModal(dialog) {
  if (!dialog) return;
  const alreadyOpen = Boolean(dialog.open || dialog.hasAttribute('open'));
  if (alreadyOpen) return;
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
  if (!dialog) return;
  const isCurrentlyOpen = Boolean(dialog.open || dialog.hasAttribute('open'));
  if (!isCurrentlyOpen) return;
  if (typeof dialog.close === 'function') {
    dialog.close();
  } else {
    dialog.removeAttribute('open');
  }
}

/**
 * `<dialog closedby="any">` 未対応ブラウザ（Safari等）向けに、
 * 背景クリックによるライトディスミスフォールバックを付与します。
 * テキスト選択ドラッグの誤終了を防ぐため、`pointerdown` と `pointerup` の両方が
 * カード外側にある場合のみ閉じます。
 *
 * @param {HTMLDialogElement} dialog 対象ダイアログ
 * @param {HTMLElement} cardEl 内側カード要素
 * @param {() => void} onDismiss 閉じる実行コールバック
 */
function attachLightDismissSupport(dialog, cardEl, onDismiss) {
  // 標準の close イベントで returnValue を毎回リセット（前回値の漏れ防止）
  dialog.addEventListener('close', () => {
    try {
      dialog.returnValue = '';
    } catch {
      // モック環境等で読み取り専用の場合は無視
    }
  });

  if (typeof HTMLDialogElement !== 'undefined' && !('closedBy' in HTMLDialogElement.prototype)) {
    const isOutsideCard = (event) => {
      if (!cardEl || typeof cardEl.getBoundingClientRect !== 'function') return false;
      const rect = cardEl.getBoundingClientRect();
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
      const currentlyOpen = Boolean(dialog.open || dialog.hasAttribute('open'));
      if (pressedOutside && isOutsideCard(event) && currentlyOpen) {
        onDismiss();
      }
      pressedOutside = false;
    });
  }
}

/**
 * 指定の親要素へ安全に要素を生成・追加する軽量DOMヘルパー（`textContent` 専用）。
 *
 * @param {string} tag タグ名
 * @param {Record<string, any>} [props={}] クラス・属性・textContent設定
 * @returns {HTMLElement}
 */
function createEl(tag, props = {}) {
  const el = document.createElement(tag);
  if (props.className) el.className = props.className;
  if (props.id) el.id = props.id;
  if (props.type && 'type' in el) /** @type {any} */ (el).type = props.type;
  if (props.textContent !== undefined) el.textContent = String(props.textContent);
  if (props.attrs && typeof props.attrs === 'object') {
    for (const [k, v] of Object.entries(props.attrs)) {
      if (v === undefined || v === null || v === false) continue;
      el.setAttribute(k, v === true ? '' : String(v));
    }
  }
  return el;
}

// ============================================================================
// メインエクスポート：自由におしゃべり＆ひとこと交換日記UIファクトリ
// ============================================================================

/**
 * 「🗣️ 自由におしゃべり＆ひとこと交換日記」モーダルUIを生成・マウントします。
 *
 * @param {Object} [deps={}] ゲーム本体から注入される依存コールバック群
 * @param {() => Record<string, any>} [deps.getState] 現在のゲーム状態を取得（`chatLog` / `diary` / `emotion` / `sulkLevel` / `customName` を参照・更新）
 * @param {() => Record<string, any>} [deps.getCharacter] アクティブなキャラクター定義を取得
 * @param {() => string} [deps.getDisplayName] カスタム名またはデフォルトのキャラクター表示名を取得
 * @param {(userText: string) => { replyText: string, reactionPose?: string, forgiveBoost?: number }} [deps.matchReply] キーワード応答マッチャー（省略時は内蔵の温かいフォールバックを使用）
 * @param {(payload: { userText: string, replyText: string, reactionPose: string, forgiveBoost: number }) => void} [deps.onHamsterReply] ハムスター返答時の3D吹き出し・モーション・仲直り・ミッション・保存ハンドラ
 * @param {(payload: { moodEmoji: string, memoText: string, hamsterReply: string }) => void} [deps.onSaveMemo] 1行交換日記の記録・ごほうび付与・保存ハンドラ
 * @param {(kind: 'tap' | 'done' | 'fanfare') => void} [deps.playSfx] 効果音再生ハンドラ
 * @returns {{
 *   open: (initialTab?: 'chat' | 'diary') => void,
 *   close: () => void,
 *   isOpen: () => boolean,
 *   refresh: () => void,
 * }}
 */
export function createChatDiaryUI(deps = {}) {
  ensureStylesInjected();

  // --------------------------------------------------------------------------
  // 依存コールバックの安全ラッパー
  // --------------------------------------------------------------------------
  const getState = () => {
    try {
      const st = typeof deps.getState === 'function' ? deps.getState() : null;
      return st && typeof st === 'object' ? st : {};
    } catch {
      return {};
    }
  };

  const getCharacter = () => {
    try {
      const ch = typeof deps.getCharacter === 'function' ? deps.getCharacter() : null;
      return ch && typeof ch === 'object' ? ch : {};
    } catch {
      return {};
    }
  };

  const getDisplayName = () => {
    try {
      if (typeof deps.getDisplayName === 'function') {
        const name = String(deps.getDisplayName() ?? '').trim();
        if (name) return name;
      }
    } catch {
      // フォールバックへ継続
    }
    const st = getState();
    if (typeof st.customName === 'string' && st.customName.trim()) {
      return st.customName.trim();
    }
    const ch = getCharacter();
    if (typeof ch.shortName === 'string' && ch.shortName.trim()) return ch.shortName.trim();
    if (typeof ch.name === 'string' && ch.name.trim()) return ch.name.trim();
    return 'ひつじハムスター';
  };

  const playSfx = (kind) => {
    try {
      deps.playSfx?.(kind);
    } catch {
      // 効果音再生エラーでUI操作を止めない
    }
  };

  // --------------------------------------------------------------------------
  // 内部UI状態
  // --------------------------------------------------------------------------
  /** 現在アクティブなタブ：'chat'（おしゃべりする） | 'diary'（ひとこと交換日記） */
  let activeTab = 'chat';

  /** タブ2で選択中の気分スタンプID */
  let selectedMoodId = MOOD_STAMPS[0].id;

  /** タブ2の履歴表示フィルタ：'exchange'（交換日記のみ） | 'all'（すべての記録） */
  let diaryFilter = 'exchange';

  /** 気分ごとの直近お返事インデックス（連続重複を防止） */
  /** @type {Record<string, number>} */
  const lastDiaryReplyIdx = {};

  /** このセッション中に保存された交換日記のプレビュー（独自フォーマット時の保険） */
  /** @type {Array<{ dateStr: string, memoLine: string, hamsterReply: string }>} */
  const sessionExchangeMemos = [];

  /** 日本語IME変換中フラグ（変換確定Enterで誤送信しないための二重ガード） */
  let isChatComposing = false;
  let isMemoComposing = false;

  /** インライン案内テキストの自動消去タイマー */
  let chatNoticeTimer = null;
  let memoNoticeTimer = null;

  // --------------------------------------------------------------------------
  // DOM構築（ネイティブ <dialog> + すべて createElement / textContent で安全構築）
  // --------------------------------------------------------------------------
  const dialog = /** @type {HTMLDialogElement} */ (
    createEl('dialog', {
      id: 'chat-diary-dialog',
      className: 'cd-dialog',
      attrs: {
        closedby: 'any',
        'aria-labelledby': 'cd-modal-title',
      },
    })
  );

  const cardEl = createEl('div', { className: 'cd-card' });

  // --- ヘッダー ---
  const headerEl = createEl('header', { className: 'cd-header' });
  const titleColEl = createEl('div', { className: 'cd-title-col' });
  const titleEl = createEl('h1', {
    id: 'cd-modal-title',
    className: 'cd-title',
    textContent: '🗣️ おしゃべり＆交換日記',
  });
  const partnerMetaEl = createEl('div', { className: 'cd-partner-meta' });
  const partnerNameEl = createEl('span', { className: 'cd-partner-name' });
  const emotionPillEl = createEl('span', { className: 'cd-emotion-pill' });
  partnerMetaEl.append(partnerNameEl, emotionPillEl);
  titleColEl.append(titleEl, partnerMetaEl);

  const closeBtn = createEl('button', {
    id: 'cd-close-btn',
    className: 'cd-close-btn',
    type: 'button',
    textContent: '✕',
    attrs: { 'aria-label': 'おしゃべり＆交換日記モーダルを閉じる' },
  });
  headerEl.append(titleColEl, closeBtn);

  // --- タブバー ---
  const tabListEl = createEl('div', {
    className: 'cd-tabs',
    attrs: {
      role: 'tablist',
      'aria-label': 'おしゃべりと交換日記の切替',
    },
  });

  const tabChatBtn = createEl('button', {
    id: 'cd-tab-chat',
    className: 'cd-tab-btn',
    type: 'button',
    textContent: '💬 おしゃべりする',
    attrs: {
      role: 'tab',
      'aria-selected': 'true',
      'aria-controls': 'cd-panel-chat',
      tabindex: '0',
      'data-cd-tab': 'chat',
    },
  });

  const tabDiaryBtn = createEl('button', {
    id: 'cd-tab-diary',
    className: 'cd-tab-btn',
    type: 'button',
    textContent: '📝 ひとこと交換日記',
    attrs: {
      role: 'tab',
      'aria-selected': 'false',
      'aria-controls': 'cd-panel-diary',
      tabindex: '-1',
      'data-cd-tab': 'diary',
    },
  });
  tabListEl.append(tabChatBtn, tabDiaryBtn);

  // --- タブ1パネル：💬 おしゃべりする ---
  const chatPanelEl = createEl('section', {
    id: 'cd-panel-chat',
    className: 'cd-panel',
    attrs: {
      role: 'tabpanel',
      'aria-labelledby': 'cd-tab-chat',
    },
  });

  const sulkHintEl = createEl('div', {
    id: 'cd-sulk-hint',
    className: 'cd-sulk-hint',
    attrs: { hidden: true },
  });

  const chatLogEl = createEl('div', {
    id: 'cd-chat-log',
    className: 'cd-chat-log',
    attrs: {
      role: 'log',
      'aria-live': 'polite',
      'aria-relevant': 'additions',
      'aria-label': 'おしゃべり履歴',
    },
  });

  const chipsWrapEl = createEl('div', { className: 'cd-chips-wrap' });
  const quickChipsEl = createEl('div', {
    id: 'cd-quick-chips',
    className: 'cd-quick-chips',
    attrs: { 'aria-label': 'ワンタップ会話チップ' },
  });
  for (const chip of QUICK_CHAT_CHIPS) {
    const chipBtn = createEl('button', {
      className: 'cd-chip-btn',
      type: 'button',
      textContent: chip.label,
      attrs: {
        'data-cd-chip-text': chip.sendText,
        'aria-label': `${chip.sendText} と送る`,
      },
    });
    quickChipsEl.appendChild(chipBtn);
  }
  chipsWrapEl.appendChild(quickChipsEl);

  const chatComposerEl = createEl('div', { className: 'cd-chat-composer' });
  const chatFormEl = createEl('form', {
    id: 'cd-chat-form',
    className: 'cd-chat-form',
    attrs: { novalidate: true },
  });
  const chatInputEl = /** @type {HTMLInputElement} */ (
    createEl('input', {
      id: 'cd-chat-input',
      className: 'cd-text-input',
      type: 'text',
      attrs: {
        maxlength: String(CHAT_INPUT_MAX),
        placeholder: 'ひとこと話しかけてみて…',
        enterkeyhint: 'send',
        autocomplete: 'off',
        'aria-label': 'ハムスターへ話しかけるひとこと（最大80文字）',
      },
    })
  );
  const chatSendBtn = createEl('button', {
    id: 'cd-chat-send',
    className: 'cd-send-btn',
    type: 'submit',
    textContent: '送る',
  });
  chatFormEl.append(chatInputEl, chatSendBtn);

  const chatMetaEl = createEl('div', { className: 'cd-input-meta' });
  const chatNoticeEl = createEl('span', {
    id: 'cd-chat-notice',
    className: 'cd-inline-notice',
    attrs: { role: 'status', 'aria-live': 'polite' },
  });
  const chatCountEl = createEl('span', {
    id: 'cd-chat-count',
    className: 'cd-char-count',
    textContent: `0 / ${CHAT_INPUT_MAX}`,
  });
  chatMetaEl.append(chatNoticeEl, chatCountEl);
  chatComposerEl.append(chatFormEl, chatMetaEl);

  chatPanelEl.append(sulkHintEl, chatLogEl, chipsWrapEl, chatComposerEl);

  // --- タブ2パネル：📝 ひとこと交換日記 ---
  const diaryPanelEl = createEl('section', {
    id: 'cd-panel-diary',
    className: 'cd-panel',
    attrs: {
      role: 'tabpanel',
      'aria-labelledby': 'cd-tab-diary',
      hidden: true,
    },
  });

  const diaryScrollEl = createEl('div', { className: 'cd-diary-scroll' });

  // 交換日記入力カード
  const diaryComposerCardEl = createEl('div', { className: 'cd-diary-card' });
  const moodLabelEl = createEl('p', {
    id: 'cd-mood-label',
    className: 'cd-section-label',
    textContent: 'きょうの気分スタンプをえらぼう',
  });

  const moodGridEl = createEl('div', {
    id: 'cd-mood-grid',
    className: 'cd-mood-grid',
    attrs: {
      role: 'radiogroup',
      'aria-labelledby': 'cd-mood-label',
    },
  });

  /** @type {HTMLButtonElement[]} */
  const moodButtons = [];
  for (let i = 0; i < MOOD_STAMPS.length; i += 1) {
    const stamp = MOOD_STAMPS[i];
    const isInitial = i === 0;
    const moodBtn = /** @type {HTMLButtonElement} */ (
      createEl('button', {
        className: 'cd-mood-btn',
        type: 'button',
        textContent: `${stamp.emoji} ${stamp.label}`,
        attrs: {
          role: 'radio',
          'aria-checked': isInitial ? 'true' : 'false',
          tabindex: isInitial ? '0' : '-1',
          'data-cd-mood': stamp.id,
        },
      })
    );
    moodButtons.push(moodBtn);
    moodGridEl.appendChild(moodBtn);
  }

  const diaryFormEl = createEl('form', {
    id: 'cd-diary-form',
    className: 'cd-diary-form',
    attrs: { novalidate: true },
  });
  const memoInputEl = /** @type {HTMLInputElement} */ (
    createEl('input', {
      id: 'cd-memo-input',
      className: 'cd-text-input',
      type: 'text',
      attrs: {
        maxlength: String(MEMO_INPUT_MAX),
        placeholder: 'きょうの出来事をひとこと書こう…',
        enterkeyhint: 'done',
        autocomplete: 'off',
        'aria-label': 'きょうのひとことメモ（最大100文字）',
      },
    })
  );

  const memoMetaEl = createEl('div', { className: 'cd-input-meta' });
  const memoNoticeEl = createEl('span', {
    id: 'cd-memo-notice',
    className: 'cd-inline-notice',
    attrs: { role: 'status', 'aria-live': 'polite' },
  });
  const memoCountEl = createEl('span', {
    id: 'cd-memo-count',
    className: 'cd-char-count',
    textContent: `0 / ${MEMO_INPUT_MAX}`,
  });
  memoMetaEl.append(memoNoticeEl, memoCountEl);

  const saveMemoBtn = createEl('button', {
    id: 'cd-save-memo-btn',
    className: 'cd-diary-save-btn',
    type: 'submit',
    textContent: '📔 交換日記に書く',
  });
  diaryFormEl.append(memoInputEl, memoMetaEl, saveMemoBtn);

  // 保存直後に表示するハムスターからのホヤホヤお返事カード
  const freshReplyEl = createEl('div', {
    id: 'cd-fresh-reply',
    className: 'cd-fresh-reply',
    attrs: {
      hidden: true,
      role: 'status',
      'aria-live': 'polite',
    },
  });
  const freshReplyHeadEl = createEl('div', { className: 'cd-fresh-reply-head' });
  const freshReplyBodyEl = createEl('p', { className: 'cd-fresh-reply-body' });
  freshReplyEl.append(freshReplyHeadEl, freshReplyBodyEl);

  diaryComposerCardEl.append(moodLabelEl, moodGridEl, diaryFormEl, freshReplyEl);

  // 最近の交換日記一覧セクション
  const diaryListHeadEl = createEl('div', { className: 'cd-diary-list-head' });
  const diaryListTitleEl = createEl('p', {
    id: 'cd-diary-list-title',
    className: 'cd-section-label',
    textContent: '📔 最近の交換日記',
  });
  const filterGroupEl = createEl('div', { className: 'cd-filter-group' });
  const filterExchangeBtn = createEl('button', {
    className: 'cd-filter-btn',
    type: 'button',
    textContent: '交換日記',
    attrs: { 'aria-pressed': 'true', 'data-cd-filter': 'exchange' },
  });
  const filterAllBtn = createEl('button', {
    className: 'cd-filter-btn',
    type: 'button',
    textContent: 'ぜんぶ',
    attrs: { 'aria-pressed': 'false', 'data-cd-filter': 'all' },
  });
  filterGroupEl.append(filterExchangeBtn, filterAllBtn);
  diaryListHeadEl.append(diaryListTitleEl, filterGroupEl);

  const diaryListEl = createEl('ul', {
    id: 'cd-diary-list',
    className: 'cd-diary-list',
    attrs: { 'aria-labelledby': 'cd-diary-list-title' },
  });

  diaryScrollEl.append(diaryComposerCardEl, diaryListHeadEl, diaryListEl);
  diaryPanelEl.appendChild(diaryScrollEl);

  cardEl.append(headerEl, tabListEl, chatPanelEl, diaryPanelEl);
  dialog.appendChild(cardEl);

  if (typeof document !== 'undefined' && document.body) {
    document.body.appendChild(dialog);
  }

  // --------------------------------------------------------------------------
  // 描画・更新ヘルパー（すべて textContent を使用し XSS を完全遮断）
  // --------------------------------------------------------------------------

  /**
   * インライン案内メッセージ（空入力注意など）を一定時間表示します。
   *
   * @param {'chat' | 'memo'} target 表示対象
   * @param {string} message 表示文言
   */
  function showInlineNotice(target, message) {
    if (target === 'chat') {
      clearTimeout(chatNoticeTimer);
      chatNoticeEl.textContent = message;
      if (message) {
        chatNoticeTimer = setTimeout(() => {
          chatNoticeEl.textContent = '';
        }, 2600);
      }
    } else {
      clearTimeout(memoNoticeTimer);
      memoNoticeEl.textContent = message;
      if (message) {
        memoNoticeTimer = setTimeout(() => {
          memoNoticeEl.textContent = '';
        }, 2600);
      }
    }
  }

  /**
   * 入力欄の現在文字数カウンタを更新します。
   */
  function syncCharCounters() {
    const chatLen = chatInputEl.value.length;
    chatCountEl.textContent = `${chatLen} / ${CHAT_INPUT_MAX}`;
    chatCountEl.classList.toggle('is-near-max', chatLen >= CHAT_INPUT_MAX - 8);

    const memoLen = memoInputEl.value.length;
    memoCountEl.textContent = `${memoLen} / ${MEMO_INPUT_MAX}`;
    memoCountEl.classList.toggle('is-near-max', memoLen >= MEMO_INPUT_MAX - 10);
  }

  /**
   * ヘッダーのキャラクター表示名・感情バッジ・拗ねヒントを最新状態へ同期します。
   */
  function renderHeader() {
    const st = getState();
    const displayName = getDisplayName();
    const emotionKey = resolveEmotionKey(st);
    const badge = EMOTION_BADGE_MAP[emotionKey] || EMOTION_BADGE_MAP.happy;

    partnerNameEl.textContent = `🐹 ${displayName}`;
    emotionPillEl.textContent = `${badge.emoji} ${badge.label}`;
    emotionPillEl.setAttribute('data-tone', badge.tone);

    const isSulking = (Number(st.sulkLevel) || 0) > 0 || emotionKey === 'sulking' || emotionKey === 'angry';
    if (isSulking) {
      sulkHintEl.textContent =
        emotionKey === 'angry'
          ? `💢 ${displayName}はちょっとおかんむり…「ごめんね」と優しく伝えてみよう！`
          : `💡 ${displayName}はすね中…「ごめんね」や「だいすき！」で仲直りに近づくよ♪`;
      sulkHintEl.hidden = false;
    } else {
      sulkHintEl.textContent = '';
      sulkHintEl.hidden = true;
    }
  }

  /**
   * 履歴が空のときに表示する、感情に合わせたハムスターの初期あいさつ文を返します。
   *
   * @param {Record<string, any>} st ゲーム状態
   * @param {string} displayName キャラクター表示名
   * @returns {string}
   */
  function buildWelcomeGreeting(st, displayName) {
    const emotion = resolveEmotionKey(st);
    if (emotion === 'angry') {
      return `むぅ…なにか用なの？（「ごめんね」って言ってくれたら、ちょっと聞いてあげるかも…）`;
    }
    if (emotion === 'sulking') {
      return `ぷいっ…まだちょっと拗ねてるんだけど、お話ししたいの…？（ちらっ）`;
    }
    if (emotion === 'lonely') {
      return `やっと来てくれたぁ…！きょうあったこと、いっぱい聞かせてほしいな…♡`;
    }
    return `やっほー！${displayName}だよ♪ きょうあったこと、なんでもおしゃべりしよっ！`;
  }

  /**
   * 1件分のチャット吹き出しDOMノードを安全に生成します（`textContent` のみ使用）。
   *
   * @param {{ role: 'user' | 'hamster', text: string, ts: number | string | null }} entry
   * @param {string} displayName キャラクター表示名
   * @returns {HTMLElement}
   */
  function createChatBubbleRow(entry, displayName) {
    const isUser = entry.role === 'user';
    const rowEl = createEl('div', {
      className: `cd-msg-row ${isUser ? 'is-user' : 'is-hamster'}`,
    });

    if (!isUser) {
      const avatarEl = createEl('span', {
        className: 'cd-avatar',
        textContent: '🐹',
        attrs: { 'aria-hidden': 'true' },
      });
      rowEl.appendChild(avatarEl);
    }

    const colEl = createEl('div', { className: 'cd-msg-col' });
    if (!isUser) {
      const nameEl = createEl('span', {
        className: 'cd-sender-name',
        textContent: displayName,
      });
      colEl.appendChild(nameEl);
    }

    const bubbleEl = createEl('div', {
      className: 'cd-bubble',
      textContent: entry.text,
    });
    colEl.appendChild(bubbleEl);

    const timeStr = formatTimeShort(entry.ts);
    if (timeStr) {
      const timeEl = createEl('span', {
        className: 'cd-msg-time',
        textContent: timeStr,
      });
      colEl.appendChild(timeEl);
    }

    rowEl.appendChild(colEl);
    return rowEl;
  }

  /**
   * チャット履歴エリアを最新位置までスムーズにスクロールします。
   */
  function scrollChatToLatest() {
    const applyScroll = () => {
      chatLogEl.scrollTop = chatLogEl.scrollHeight;
    };
    applyScroll();
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(applyScroll);
    }
  }

  /**
   * タブ1のチャット履歴一覧を再描画します。
   *
   * @param {boolean} [shouldScroll=true] 描画後に最新吹き出しへスクロールするか
   */
  function renderChatLog(shouldScroll = true) {
    const st = getState();
    const displayName = getDisplayName();
    const rawLog = Array.isArray(st.chatLog) ? st.chatLog : [];

    chatLogEl.textContent = '';

    /** @type {Array<{ role: 'user' | 'hamster', text: string, ts: number | string | null }>} */
    const entries = [];
    for (const raw of rawLog.slice(-CHAT_LOG_MAX)) {
      const normalized = normalizeChatEntry(raw);
      if (normalized) entries.push(normalized);
    }

    if (entries.length === 0) {
      // 履歴がまだ無い場合は、状態に合わせた温かいウェルカム吹き出しを表示
      const welcomeRow = createChatBubbleRow(
        {
          role: 'hamster',
          text: buildWelcomeGreeting(st, displayName),
          ts: null,
        },
        displayName
      );
      chatLogEl.appendChild(welcomeRow);
    } else {
      const frag = document.createDocumentFragment();
      for (const entry of entries) {
        frag.appendChild(createChatBubbleRow(entry, displayName));
      }
      chatLogEl.appendChild(frag);
    }

    if (shouldScroll) {
      scrollChatToLatest();
    }
  }

  /**
   * タブ2の気分スタンプ選択状態をボタンへ反映します。
   */
  function syncMoodPickerUI() {
    for (const btn of moodButtons) {
      const isSelected = btn.getAttribute('data-cd-mood') === selectedMoodId;
      btn.setAttribute('aria-checked', isSelected ? 'true' : 'false');
      btn.setAttribute('tabindex', isSelected ? '0' : '-1');
    }
  }

  /**
   * タブ2の最近の交換日記一覧を再描画します。
   */
  function renderDiaryList() {
    const st = getState();
    const displayName = getDisplayName();
    const rawDiary = Array.isArray(st.diary) ? st.diary : [];

    const parsedAll = [];
    for (const item of rawDiary) {
      const parsed = parseDiaryEntry(item);
      if (parsed) parsedAll.push(parsed);
    }

    // 交換日記エントリを抽出（独自フォーマットで保存されたセッション内メモも含めて救済）
    const exchangeOnly = parsedAll.filter((entry) => entry.isExchange);

    // フィルタボタンの選択状態と可視性を同期
    const hasGeneralEntries = parsedAll.length > exchangeOnly.length;
    filterGroupEl.hidden = !hasGeneralEntries;
    filterExchangeBtn.setAttribute('aria-pressed', diaryFilter === 'exchange' ? 'true' : 'false');
    filterAllBtn.setAttribute('aria-pressed', diaryFilter === 'all' ? 'true' : 'false');

    const visibleEntries =
      diaryFilter === 'exchange'
        ? (exchangeOnly.length > 0 ? exchangeOnly : sessionExchangeMemos)
        : parsedAll;

    const sliced = visibleEntries.slice(0, RECENT_DIARY_DISPLAY_LIMIT);

    diaryListTitleEl.textContent =
      diaryFilter === 'exchange'
        ? `📔 最近の交換日記（${exchangeOnly.length || sessionExchangeMemos.length}件）`
        : `📖 すべての記録（${parsedAll.length}件）`;

    diaryListEl.textContent = '';

    if (sliced.length === 0) {
      const emptyLi = createEl('li', {
        className: 'cd-diary-empty',
        textContent: `まだ交換日記がないよ！\n上の気分スタンプをえらんで、${displayName}にきょうのひとことを書いてみよう♪`,
      });
      diaryListEl.appendChild(emptyLi);
      return;
    }

    const frag = document.createDocumentFragment();
    for (const item of sliced) {
      const li = createEl('li', { className: 'cd-diary-item' });

      if (item.dateStr) {
        const dateEl = createEl('span', {
          className: 'cd-diary-date',
          textContent: item.dateStr,
        });
        li.appendChild(dateEl);
      }

      if (item.memoLine) {
        const memoEl = createEl('p', {
          className: 'cd-diary-memo',
          textContent: item.memoLine,
        });
        li.appendChild(memoEl);
      }

      if (item.hamsterReply) {
        const replyEl = createEl('p', {
          className: 'cd-diary-hamster-reply',
          textContent: `🐹「${item.hamsterReply}」`,
        });
        li.appendChild(replyEl);
      }

      frag.appendChild(li);
    }
    diaryListEl.appendChild(frag);
  }

  /**
   * タブ切替をUIへ反映します（入力欄の書きかけ文字はそのまま保持します）。
   *
   * @param {'chat' | 'diary'} nextTab 切替先タブ
   * @param {boolean} [withSfx=false] 効果音を鳴らすか
   */
  function switchTab(nextTab, withSfx = false) {
    const target = nextTab === 'diary' ? 'diary' : 'chat';
    if (withSfx && target !== activeTab) {
      playSfx('tap');
    }
    activeTab = target;

    const isChat = activeTab === 'chat';
    tabChatBtn.setAttribute('aria-selected', isChat ? 'true' : 'false');
    tabChatBtn.setAttribute('tabindex', isChat ? '0' : '-1');
    tabDiaryBtn.setAttribute('aria-selected', isChat ? 'false' : 'true');
    tabDiaryBtn.setAttribute('tabindex', isChat ? '-1' : '0');

    chatPanelEl.hidden = !isChat;
    diaryPanelEl.hidden = isChat;

    renderHeader();
    if (isChat) {
      renderChatLog(true);
    } else {
      syncMoodPickerUI();
      renderDiaryList();
    }
  }

  // --------------------------------------------------------------------------
  // アクション実行ロジック（おしゃべり送信 ／ ひとこと交換日記保存）
  // --------------------------------------------------------------------------

  /**
   * 選択中の気分スタンプに応じた温かい1行お返事を自動生成します。
   *
   * @param {string} moodId 気分スタンプID
   * @returns {string} ハムスターの1行お返事（カギカッコなし本文）
   */
  function generateDiaryReply(moodId) {
    const pool =
      DIARY_REPLIES_BY_MOOD[/** @type {keyof typeof DIARY_REPLIES_BY_MOOD} */ (moodId)] ||
      DIARY_REPLIES_BY_MOOD.happy;
    const prevIdx = typeof lastDiaryReplyIdx[moodId] === 'number' ? lastDiaryReplyIdx[moodId] : -1;
    const { item, index } = pickRandomAvoidingRepeat(pool, prevIdx);
    lastDiaryReplyIdx[moodId] = index;
    return item || 'きょうのひとこと、大事に読んだよ♡ またあしたも書こうね♪';
  }

  /**
   * プレイヤーの発言を送信し、ハムスターの返答生成・履歴保存・本体連携を行います。
   *
   * @param {string} rawText 送信テキスト
   */
  function sendChatMessage(rawText) {
    const userText = sanitizeSingleLineText(rawText, CHAT_INPUT_MAX);
    if (!userText) {
      showInlineNotice('chat', 'ひとこと入力してから送ってね♪');
      playSfx('tap');
      chatInputEl.focus();
      return;
    }

    showInlineNotice('chat', '');

    const st = getState();
    const prevSulkLevel = Number(st.sulkLevel) || 0;

    // 外部マッチャー（deps.matchReply）を優先し、未定義や例外時は内蔵フォールバックへ安全移行
    let rawMatched = null;
    if (typeof deps.matchReply === 'function') {
      try {
        rawMatched = deps.matchReply(userText);
      } catch {
        rawMatched = null;
      }
    }
    const { replyText, reactionPose, forgiveBoost } = normalizeMatchReplyResult(
      rawMatched,
      userText,
      st
    );

    // `state.chatLog` へプレイヤー発言＋ハムスター返答を追記し、最大40件へ丸める
    if (!Array.isArray(st.chatLog)) {
      st.chatLog = [];
    }
    const now = Date.now();
    st.chatLog.push(
      { role: 'user', text: userText, ts: now },
      { role: 'hamster', text: replyText, pose: reactionPose, ts: now + 1 }
    );
    if (st.chatLog.length > CHAT_LOG_MAX) {
      st.chatLog.splice(0, st.chatLog.length - CHAT_LOG_MAX);
    }

    // 入力欄クリア＆文字数リセット
    chatInputEl.value = '';
    syncCharCounters();

    // 仲直り反応時はファンファーレ、通常会話は完了音
    if (reactionPose === 'reconcile' || (forgiveBoost > 0 && prevSulkLevel > 0)) {
      playSfx('fanfare');
    } else {
      playSfx('done');
    }

    // 3Dハムスター吹き出し・モーション・仲直り進捗・ミッション進捗・永続セーブを本体へ委譲
    try {
      deps.onHamsterReply?.({ userText, replyText, reactionPose, forgiveBoost });
    } catch {
      // コールバック例外時でもモーダル描画は継続する
    }

    // 本体側での感情変化（仲直り等）も含めてヘッダー＆チャット履歴を即時反映
    renderHeader();
    renderChatLog(true);
  }

  /**
   * ひとこと交換日記を保存し、ハムスターのお返事を表示します。
   */
  function submitDiaryMemo() {
    const memoText = sanitizeSingleLineText(memoInputEl.value, MEMO_INPUT_MAX);
    if (!memoText) {
      showInlineNotice('memo', 'きょうのひとことを書いてから押してね♪');
      playSfx('tap');
      memoInputEl.focus();
      return;
    }

    showInlineNotice('memo', '');

    const stamp = MOOD_STAMPS.find((m) => m.id === selectedMoodId) || MOOD_STAMPS[0];
    const moodEmoji = stamp.emoji;
    const hamsterReply = generateDiaryReply(stamp.id);
    const displayName = getDisplayName();

    // 本体へ記録・ごほうび（EXP/コイン）・永続保存を委譲
    if (typeof deps.onSaveMemo === 'function') {
      try {
        deps.onSaveMemo({ moodEmoji, memoText, hamsterReply });
      } catch {
        // コールバック例外時もUIフィードバックを継続する
      }
    } else {
      // `onSaveMemo` 未指定時のフォールバック：直接 `state.diary` 先頭へフォーマット記録
      const st = getState();
      if (!Array.isArray(st.diary)) {
        st.diary = [];
      }
      const formatted = `${formatDiaryTimestamp(new Date())} ${moodEmoji} ${memoText} → 🐹「${hamsterReply}」`;
      st.diary.unshift(formatted);
      if (st.diary.length > FALLBACK_DIARY_MAX) {
        st.diary.length = FALLBACK_DIARY_MAX;
      }
    }

    // セッション内交換日記フォールバック配列にも先頭追加（任意フォーマット時の表示保証）
    sessionExchangeMemos.unshift({
      dateStr: formatDiaryTimestamp(new Date()),
      memoLine: `${moodEmoji} ${memoText}`,
      hamsterReply,
    });
    if (sessionExchangeMemos.length > RECENT_DIARY_DISPLAY_LIMIT) {
      sessionExchangeMemos.length = RECENT_DIARY_DISPLAY_LIMIT;
    }

    // 入力欄クリア＆ホヤホヤお返事カードを表示
    memoInputEl.value = '';
    syncCharCounters();

    freshReplyHeadEl.textContent = `✨ 交換日記にきろくしたよ！ ${displayName}からのお返事`;
    freshReplyBodyEl.textContent = `🐹「${hamsterReply}」`;
    freshReplyEl.hidden = false;

    playSfx('done');
    renderDiaryList();
  }

  // --------------------------------------------------------------------------
  // イベントリスナー登録
  // --------------------------------------------------------------------------

  // 閉じるボタン
  closeBtn.addEventListener('click', () => {
    playSfx('tap');
    close();
  });

  // ライトディスミス（Safari向けフォールバック＋closeイベント時returnValue初期化）
  attachLightDismissSupport(dialog, cardEl, () => {
    close();
  });

  // ネイティブ close 発火時の後片付け
  dialog.addEventListener('close', () => {
    clearTimeout(chatNoticeTimer);
    clearTimeout(memoNoticeTimer);
    chatNoticeEl.textContent = '';
    memoNoticeEl.textContent = '';
  });

  // タブ切替（クリック＋矢印キー対応）
  tabListEl.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const btn = target ? target.closest('[data-cd-tab]') : null;
    if (!btn) return;
    const nextTab = btn.getAttribute('data-cd-tab') === 'diary' ? 'diary' : 'chat';
    switchTab(nextTab, true);
  });

  tabListEl.addEventListener('keydown', (event) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight' && event.key !== 'Home' && event.key !== 'End') {
      return;
    }
    event.preventDefault();
    let next = activeTab;
    if (event.key === 'Home') next = 'chat';
    else if (event.key === 'End') next = 'diary';
    else next = activeTab === 'chat' ? 'diary' : 'chat';

    switchTab(next, true);
    (next === 'chat' ? tabChatBtn : tabDiaryBtn).focus();
  });

  // タブ1：6つのワンタップ会話チップ
  quickChipsEl.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const chipBtn = target ? target.closest('[data-cd-chip-text]') : null;
    if (!chipBtn) return;
    const chipText = chipBtn.getAttribute('data-cd-chip-text') || '';
    if (chipText) {
      sendChatMessage(chipText);
    }
  });

  // タブ1：自由入力欄のIME検知・文字数カウント・Enter送信
  chatInputEl.addEventListener('compositionstart', () => {
    isChatComposing = true;
  });
  chatInputEl.addEventListener('compositionend', () => {
    isChatComposing = false;
    syncCharCounters();
  });
  chatInputEl.addEventListener('input', () => {
    if (chatInputEl.value.length > CHAT_INPUT_MAX) {
      chatInputEl.value = chatInputEl.value.slice(0, CHAT_INPUT_MAX);
    }
    syncCharCounters();
  });
  chatInputEl.addEventListener('keydown', (event) => {
    // 日本語IME変換確定のEnter（isComposing / keyCode 229）では送信しない
    if (event.key === 'Enter' && !event.isComposing && !isChatComposing && event.keyCode !== 229) {
      event.preventDefault();
      sendChatMessage(chatInputEl.value);
    }
  });
  chatFormEl.addEventListener('submit', (event) => {
    event.preventDefault();
    sendChatMessage(chatInputEl.value);
  });

  // タブ2：気分スタンプ選択（クリック＋矢印キー）
  moodGridEl.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const btn = target ? target.closest('[data-cd-mood]') : null;
    if (!btn) return;
    const moodId = btn.getAttribute('data-cd-mood');
    if (moodId && moodId !== selectedMoodId) {
      selectedMoodId = moodId;
      playSfx('tap');
      syncMoodPickerUI();
    }
  });

  moodGridEl.addEventListener('keydown', (event) => {
    const currentIndex = MOOD_STAMPS.findIndex((m) => m.id === selectedMoodId);
    let nextIndex = currentIndex;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      nextIndex = (currentIndex + 1) % MOOD_STAMPS.length;
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      nextIndex = (currentIndex - 1 + MOOD_STAMPS.length) % MOOD_STAMPS.length;
    } else {
      return;
    }
    event.preventDefault();
    selectedMoodId = MOOD_STAMPS[nextIndex].id;
    playSfx('tap');
    syncMoodPickerUI();
    moodButtons[nextIndex]?.focus();
  });

  // タブ2：1行メモ入力のIME検知・文字数カウント・Enter送信
  memoInputEl.addEventListener('compositionstart', () => {
    isMemoComposing = true;
  });
  memoInputEl.addEventListener('compositionend', () => {
    isMemoComposing = false;
    syncCharCounters();
  });
  memoInputEl.addEventListener('input', () => {
    if (memoInputEl.value.length > MEMO_INPUT_MAX) {
      memoInputEl.value = memoInputEl.value.slice(0, MEMO_INPUT_MAX);
    }
    syncCharCounters();
  });
  memoInputEl.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.isComposing && !isMemoComposing && event.keyCode !== 229) {
      event.preventDefault();
      submitDiaryMemo();
    }
  });
  diaryFormEl.addEventListener('submit', (event) => {
    event.preventDefault();
    submitDiaryMemo();
  });

  // タブ2：履歴フィルタ切替（交換日記 ／ ぜんぶ）
  filterGroupEl.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const btn = target ? target.closest('[data-cd-filter]') : null;
    if (!btn) return;
    const nextFilter = btn.getAttribute('data-cd-filter') === 'all' ? 'all' : 'exchange';
    if (nextFilter !== diaryFilter) {
      diaryFilter = nextFilter;
      playSfx('tap');
      renderDiaryList();
    }
  });

  // --------------------------------------------------------------------------
  // 公開API（仕様準拠：{ open, close, isOpen, refresh }）
  // --------------------------------------------------------------------------

  /**
   * おしゃべり＆ひとこと交換日記モーダルを開きます。
   *
   * @param {'chat' | 'diary'} [initialTab='chat'] 初期表示タブ（'chat' または 'diary'）
   */
  function open(initialTab = 'chat') {
    freshReplyEl.hidden = true;
    showInlineNotice('chat', '');
    showInlineNotice('memo', '');
    syncCharCounters();
    switchTab(initialTab === 'diary' ? 'diary' : 'chat', false);
    openDialogModal(dialog);
    if (activeTab === 'chat') {
      scrollChatToLatest();
    }
  }

  /**
   * モーダルを閉じます。
   */
  function close() {
    clearTimeout(chatNoticeTimer);
    clearTimeout(memoNoticeTimer);
    chatNoticeEl.textContent = '';
    memoNoticeEl.textContent = '';
    closeDialogModal(dialog);
  }

  /**
   * モーダルが現在開いているかを返します。
   *
   * @returns {boolean} 開いていれば `true`
   */
  function isOpen() {
    return Boolean(dialog.open || dialog.hasAttribute('open'));
  }

  /**
   * 外部のゲーム状態変化（カスタム名変更・仲直り・にっき追記など）をモーダル表示へ再同期します。
   * 入力欄に書きかけのテキストがある場合は消去せずそのまま維持します。
   */
  function refresh() {
    renderHeader();
    syncCharCounters();
    if (activeTab === 'chat') {
      renderChatLog(isOpen());
    } else {
      syncMoodPickerUI();
      renderDiaryList();
    }
  }

  return {
    open,
    close,
    isOpen,
    refresh,
  };
}
