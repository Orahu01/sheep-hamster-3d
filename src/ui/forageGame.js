/**
 * @fileoverview 食材さがしミニゲーム UI モジュール（モバイル最適化・3×3採集フィールド）
 *
 * 【このファイルの役割】
 * 3Dひつじハムスター生活ゲームの「🧺 食材さがし → 無制限の食材倉庫へストック → 🍳 料理へ！」
 * という気持ちよい循環を支える、15秒間のスマホ向け高速タップ採集ミニゲームを提供します。
 *
 * 【3ステップのゲームフロー】
 * 1. エリア選択（`pick`）:
 *    3つの採集スポット（ひだまり畑／はちみつの森／街角マルシェ）を1タップするだけですぐ出発！
 * 2. 15秒採集フィールド（`play`）:
 *    3×3（全9マス）の茂み・ピクニックかご・木箱から食材がポンポン飛び出します。
 *    約16%の確率で黄金に輝く「✨ キラキラレア食材（×2個）」が出現し、
 *    タップすると軽快な演出＆フロートテキストとともに新しい波がすぐ湧きます。
 * 3. 収穫まとめカード（`result`）:
 *    集めた食材一覧と「📦 無制限の食材倉庫にしまったよ！（倉庫合計: XXXコ）」バッジを表示し、
 *    ワンタップで料理画面（`deps.onGoCook()`）または再挑戦・おへや復帰へ進めます。
 *
 * 【設計・保守のポイント】
 * - 外部ライブラリ・ビルド不要の標準 ES モジュールとして動作します。
 * - CSS は `<style id="forage-game-styles">` として1度だけ自動注入し、
 *   ライトテーマ・ナイトテーマ（`body.night-ui`）・セーフエリア（`env(safe-area-inset-*)`）に対応します。
 * - モーダル本体はネイティブ `<dialog>`（`showModal()`）を使用し、フォーカストラップ・
 *   Esc/戻るジェスチャー・背面スクロール抑止（`overscroll-behavior: contain`）を標準機能で担保します。
 * - 採集バランスやスポットの排出傾向を変えたい場合は、ファイル先頭の
 *   `GAME_CONFIG` と `FORAGE_ZONES` を編集するだけで全体に反映されます。
 */

import { INGREDIENTS, getIngredientById } from '../data/recipes.js';

// ============================================================================
// 1. ゲームバランス定数・スポット定義
// ============================================================================

/** 自動注入するスタイルタグの一意ID（重複注入を防止） */
const STYLE_ID = 'forage-game-styles';

/** ネイティブ `<dialog>` 要素のID */
const DIALOG_ID = 'forage-game-dialog';

/**
 * 15秒採集ミニゲームのテンポ・確率バランス設定。
 * プレイ感（出現速度・滞在時間・レア率・同時出現数）の調整はここで行います。
 */
const GAME_CONFIG = Object.freeze({
  /** 1ラウンドの制限時間（ミリ秒） */
  durationMs: 15000,
  /** 3×3 フィールドのマス数 */
  gridSize: 9,
  /** 次の食材が出現するまでの最小間隔（ミリ秒） */
  spawnMinMs: 480,
  /** 次の食材が出現するまでの最大間隔（ミリ秒） */
  spawnMaxMs: 700,
  /** 出現した食材が隠れるまでの最小滞在時間（ミリ秒） */
  stayMinMs: 1250,
  /** 出現した食材が隠れるまでの最大滞在時間（ミリ秒） */
  stayMaxMs: 1600,
  /** 同時にフィールドへ出現できる食材の上限数（見やすさと爽快感の両立） */
  maxConcurrentSpots: 4,
  /** キラキラレア食材（×2個）になる確率（約16%） */
  rareChance: 0.16,
  /** レア食材1タップあたりの獲得数 */
  rareAmount: 2,
  /** 通常食材1タップあたりの獲得数 */
  normalAmount: 1,
  /** 残り時間が少なくなった警告表示に切り替える閾値（ミリ秒） */
  urgentThresholdMs: 3500,
});

/**
 * キラキラレア食材（×2）として優先的に選出される代表食材ID。
 * 各スポットの `rareWeights` が未定義または解決不能な場合のフォールバックにも使います。
 */
const DEFAULT_RARE_IDS = Object.freeze(['honey', 'strawberry', 'cream', 'cheese']);

/**
 * 3×3マスの小さなラベル枠でも折り返さず一目で判別できる短縮表示名マップ。
 * 収穫まとめカードや `aria-label` では常に `recipes.js` 側の正式名称を使用します。
 * @type {Record<string, string>}
 */
const SHORT_INGREDIENT_LABELS = Object.freeze({
  flour: 'こむぎこ',
  milk: 'みるく',
  egg: 'たまご',
  sugar: 'おさとう',
  rice: 'ごはん',
  sunflower_seed: 'タネ',
  strawberry: 'いちご',
  cream: '生クリーム',
  honey: 'はちみつ',
  cheese: 'チーズ',
  cocoa: 'ココア',
  chili: 'とうがらし',
});

/**
 * @typedef {Object} WeightedDrop
 * @property {string} id `recipes.js` の `INGREDIENTS` に存在する食材ID
 * @property {number} weight 重み（値が大きいほどそのスポットで出やすい）
 */

/**
 * @typedef {Object} ForageZoneDef
 * @property {string} id スポットを一意に識別するID（`onComplete` へそのまま渡される）
 * @property {string} name 表示名（絵文字付き）
 * @property {string} emoji アイコン絵文字
 * @property {string} shortTitle フィールド上部の短い表示名
 * @property {string} desc エリア選択カードの説明文
 * @property {string[]} previewIds 選択カードに並べる代表食材ID
 * @property {string} spotCoverEmoji マスに描く茂み・かご・木箱のモチーフ絵文字
 * @property {string} spotThemeClass スポット別の配色・質感クラス名
 * @property {WeightedDrop[]} normalWeights 通常出現時の食材抽選テーブル
 * @property {WeightedDrop[]} rareWeights キラキラレア（×2）出現時の抽選テーブル
 */

/**
 * 採集できる3つのほっこりスポット定義。
 * `recipes.js` の全12食材がいずれかのスポットで無理なく集まるよう重み付けしています。
 * @type {ForageZoneDef[]}
 */
const FORAGE_ZONES = [
  {
    id: 'garden',
    name: '🌻 ひだまり畑',
    emoji: '🌻',
    shortTitle: 'ひだまり畑',
    desc: 'こむぎ・たまご・ひまわりのタネ・いちごが豊富！',
    previewIds: ['flour', 'egg', 'sunflower_seed', 'strawberry'],
    spotCoverEmoji: '🌿',
    spotThemeClass: 'fg-zone-garden',
    normalWeights: [
      { id: 'flour', weight: 24 },
      { id: 'egg', weight: 22 },
      { id: 'sunflower_seed', weight: 24 },
      { id: 'strawberry', weight: 16 },
      { id: 'sugar', weight: 8 },
      { id: 'rice', weight: 4 },
      { id: 'chili', weight: 6 },
    ],
    rareWeights: [
      { id: 'strawberry', weight: 42 },
      { id: 'honey', weight: 28 },
      { id: 'cream', weight: 15 },
      { id: 'cheese', weight: 15 },
    ],
  },
  {
    id: 'forest',
    name: '🌲 はちみつの森',
    emoji: '🌲',
    shortTitle: 'はちみつの森',
    desc: '黄金はちみつ・いちご・ほろにがココアが見つかる！',
    previewIds: ['honey', 'strawberry', 'cocoa', 'sunflower_seed'],
    spotCoverEmoji: '🧺',
    spotThemeClass: 'fg-zone-forest',
    normalWeights: [
      { id: 'honey', weight: 22 },
      { id: 'strawberry', weight: 24 },
      { id: 'cocoa', weight: 24 },
      { id: 'sunflower_seed', weight: 14 },
      { id: 'sugar', weight: 10 },
      { id: 'flour', weight: 6 },
      { id: 'chili', weight: 6 },
    ],
    rareWeights: [
      { id: 'honey', weight: 46 },
      { id: 'strawberry', weight: 30 },
      { id: 'cream', weight: 12 },
      { id: 'cheese', weight: 12 },
    ],
  },
  {
    id: 'market',
    name: '🛒 街角マルシェ',
    emoji: '🛒',
    shortTitle: '街角マルシェ',
    desc: 'みるく・生クリーム・チーズ・ほかほかごはんが豊富！',
    previewIds: ['milk', 'cream', 'cheese', 'rice'],
    spotCoverEmoji: '📦',
    spotThemeClass: 'fg-zone-market',
    normalWeights: [
      { id: 'milk', weight: 24 },
      { id: 'cream', weight: 20 },
      { id: 'cheese', weight: 20 },
      { id: 'rice', weight: 20 },
      { id: 'egg', weight: 8 },
      { id: 'sugar', weight: 8 },
      { id: 'flour', weight: 5 },
      { id: 'cocoa', weight: 5 },
    ],
    rareWeights: [
      { id: 'cream', weight: 38 },
      { id: 'cheese', weight: 34 },
      { id: 'honey', weight: 14 },
      { id: 'strawberry', weight: 14 },
    ],
  },
];

/**
 * 現在の居場所（`state.location`）に応じて「おすすめ！」バッジを付ける対応表。
 * プレイヤーの今のお出かけ先と採集先がゆるやかに繋がる演出として機能します。
 * @type {Record<string, { zoneId: string, badge: string }>}
 */
const LOCATION_ZONE_HINT = Object.freeze({
  room: { zoneId: 'garden', badge: 'おへやのすぐ近く！' },
  meadow: { zoneId: 'forest', badge: 'お花畑から歩いてすぐ！' },
  cafe: { zoneId: 'market', badge: 'カフェのとなり！' },
});

// ============================================================================
// 2. スコープ付きモバイルファースト CSS（<style id="forage-game-styles">）
// ============================================================================

/**
 * 食材さがしミニゲーム専用スタイル定義。
 * - `game.html` の CSS 変数（`--surface-solid`, `--fg`, `--border`, `--accent` 等）を継承し、
 *   昼モード・夜モード（`body.night-ui`）のどちらでも自然なコントラストを保ちます。
 * - すべての主要タップ領域は 60px 以上（3×3マスは約 86〜112px 正方形）を確保しています。
 */
const FORAGE_GAME_CSS = `
/* ==========================================================================
   🧺 食材さがしミニゲーム モーダル（z-index: 42 / ネイティブ <dialog>）
   ========================================================================== */
.fg-dialog {
  --fg-card-bg: var(--surface-solid, #fffdf9);
  --fg-card-soft: rgba(255, 248, 236, 0.92);
  --fg-chip-bg: rgba(74, 56, 40, 0.06);
  --fg-text: var(--fg, #2c241d);
  --fg-muted: var(--muted, #76685b);
  --fg-border: var(--border, rgba(74, 56, 40, 0.14));
  --fg-accent: var(--accent, #2f7048);
  --fg-accent-soft: var(--accent-soft, #e3f2e8);
  --fg-accent-fg: var(--accent-fg, #ffffff);
  --fg-gold: #e29b24;
  --fg-gold-soft: rgba(246, 184, 59, 0.20);
  --fg-coral: var(--pink, #e25d76);

  z-index: 42;
  margin: auto;
  padding: 0;
  border: none;
  background: transparent;
  color: var(--fg-text);
  width: min(440px, calc(100vw - max(20px, env(safe-area-inset-left) + env(safe-area-inset-right))));
  max-width: 100%;
  max-height: calc(100dvh - max(18px, env(safe-area-inset-top)) - max(18px, env(safe-area-inset-bottom)));
  overflow: visible;
  font-family: -apple-system, BlinkMacSystemFont, "Hiragino Maru Gothic ProN", "Hiragino Sans", "Noto Sans JP", sans-serif;
}

/* 背面ページのスクロール連鎖を純CSSで抑止（Modern Web Guidance 準拠） */
.fg-dialog:modal {
  overscroll-behavior: contain;
}
.fg-dialog::backdrop {
  background: rgba(24, 18, 13, 0.62);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  overflow: hidden;
  overscroll-behavior: contain;
}

/* display は [open] 状態のみに限定（閉じた状態の非表示仕様を壊さない） */
.fg-dialog[open] {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}
@media (prefers-reduced-motion: no-preference) {
  .fg-dialog[open] {
    animation: fgModalEnter 220ms cubic-bezier(0.22, 1, 0.36, 1);
  }
}

/* ナイトモード（game.html の body.night-ui）用の安全なダーク配色 */
body.night-ui .fg-dialog {
  --fg-card-bg: var(--surface-solid, #1e2336);
  --fg-card-soft: rgba(38, 45, 68, 0.94);
  --fg-chip-bg: rgba(255, 255, 255, 0.08);
  --fg-text: var(--fg, #f4f1ea);
  --fg-muted: var(--muted, #b5bdd4);
  --fg-border: var(--border, rgba(255, 255, 255, 0.15));
  --fg-accent: var(--accent, #5bbf83);
  --fg-accent-soft: var(--accent-soft, rgba(91, 191, 131, 0.22));
  --fg-accent-fg: var(--accent-fg, #0e1e14);
  --fg-gold: #f7c454;
  --fg-gold-soft: rgba(247, 196, 84, 0.22);
}

/* 本体カードコンテナ */
.fg-card {
  position: relative;
  width: 100%;
  max-height: calc(100dvh - max(20px, env(safe-area-inset-top)) - max(20px, env(safe-area-inset-bottom)));
  overflow-y: auto;
  overscroll-behavior: contain;
  background: var(--fg-card-bg);
  border: 1.5px solid var(--fg-border);
  border-radius: 26px;
  padding:
    16px
    max(14px, env(safe-area-inset-right, 0px))
    calc(16px + env(safe-area-inset-bottom, 0px) * 0.35)
    max(14px, env(safe-area-inset-left, 0px));
  box-shadow: 0 22px 54px rgba(24, 16, 8, 0.34);
  display: flex;
  flex-direction: column;
  gap: 12px;
  -webkit-tap-highlight-color: transparent;
  user-select: none;
  -webkit-user-select: none;
}

/* ヘッダー行 */
.fg-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.fg-title {
  margin: 0;
  font-size: 18px;
  font-weight: 800;
  letter-spacing: -0.01em;
  color: var(--fg-text);
  display: inline-flex;
  align-items: center;
  gap: 6px;
  line-height: 1.2;
}
.fg-close-btn {
  flex: 0 0 auto;
  width: 44px;
  height: 44px;
  border-radius: 999px;
  border: 1px solid var(--fg-border);
  background: var(--fg-chip-bg);
  color: var(--fg-text);
  font: inherit;
  font-size: 17px;
  font-weight: 800;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  touch-action: manipulation;
  transition: transform 110ms ease, background-color 140ms ease;
}
.fg-close-btn:active {
  transform: scale(0.92);
}

/* キャラ吹き出し＆現在の倉庫ストック表示 */
.fg-speech-box {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 10px 12px;
  border-radius: 16px;
  background: var(--fg-card-soft);
  border: 1px solid var(--fg-border);
}
.fg-speech-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
.fg-char-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 11.5px;
  font-weight: 800;
  color: var(--fg-accent);
  background: var(--fg-accent-soft);
  padding: 3px 9px;
  border-radius: 999px;
}
.fg-stock-pill {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  font-weight: 800;
  color: var(--fg-muted);
  background: var(--fg-chip-bg);
  padding: 3px 9px;
  border-radius: 999px;
}
.fg-speech-text {
  margin: 0;
  font-size: 12.5px;
  font-weight: 700;
  line-height: 1.45;
  color: var(--fg-text);
}

/* ==========================================================================
   画面1: 採集スポット選択（1タップですぐ開始！）
   ========================================================================== */
.fg-pick-hint {
  margin: 0;
  font-size: 12px;
  font-weight: 700;
  color: var(--fg-muted);
  text-align: center;
}
.fg-zone-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.fg-zone-card {
  position: relative;
  width: 100%;
  min-height: 78px;
  padding: 12px 14px;
  border-radius: 20px;
  border: 1.5px solid var(--fg-border);
  background: var(--fg-card-soft);
  color: var(--fg-text);
  font: inherit;
  text-align: left;
  cursor: pointer;
  display: grid;
  grid-template-columns: 52px 1fr auto;
  align-items: center;
  gap: 11px;
  touch-action: manipulation;
  box-shadow: 0 5px 14px rgba(45, 32, 18, 0.08);
  transition: transform 110ms ease, border-color 150ms ease, box-shadow 150ms ease;
}
.fg-zone-card:active {
  transform: scale(0.97);
}
.fg-zone-card:focus-visible,
.fg-spot:focus-visible,
.fg-btn-primary:focus-visible,
.fg-btn-secondary:focus-visible,
.fg-close-btn:focus-visible {
  outline: 3px solid var(--fg-accent);
  outline-offset: 2px;
}

/* スポット別のほっこりグラデーション（ライト／ナイト両対応） */
.fg-zone-card.fg-zone-garden {
  background: linear-gradient(135deg, rgba(244, 250, 232, 0.96), rgba(255, 248, 224, 0.96));
  border-color: rgba(114, 168, 76, 0.34);
}
.fg-zone-card.fg-zone-forest {
  background: linear-gradient(135deg, rgba(232, 247, 239, 0.96), rgba(255, 245, 214, 0.96));
  border-color: rgba(47, 134, 89, 0.34);
}
.fg-zone-card.fg-zone-market {
  background: linear-gradient(135deg, rgba(255, 242, 232, 0.96), rgba(255, 249, 238, 0.96));
  border-color: rgba(224, 128, 72, 0.34);
}
body.night-ui .fg-zone-card.fg-zone-garden {
  background: linear-gradient(135deg, rgba(46, 66, 44, 0.92), rgba(68, 60, 36, 0.92));
  border-color: rgba(140, 206, 108, 0.34);
}
body.night-ui .fg-zone-card.fg-zone-forest {
  background: linear-gradient(135deg, rgba(32, 62, 52, 0.92), rgba(64, 54, 34, 0.92));
  border-color: rgba(91, 191, 131, 0.36);
}
body.night-ui .fg-zone-card.fg-zone-market {
  background: linear-gradient(135deg, rgba(72, 46, 42, 0.92), rgba(62, 52, 44, 0.92));
  border-color: rgba(242, 154, 106, 0.36);
}

.fg-zone-icon {
  width: 52px;
  height: 52px;
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.72);
  border: 1px solid rgba(74, 56, 40, 0.10);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 28px;
  line-height: 1;
  box-shadow: inset 0 2px 4px rgba(255, 255, 255, 0.65);
}
body.night-ui .fg-zone-icon {
  background: rgba(255, 255, 255, 0.10);
  border-color: rgba(255, 255, 255, 0.14);
  box-shadow: none;
}

.fg-zone-body {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.fg-zone-name-row {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.fg-zone-name {
  font-size: 15px;
  font-weight: 800;
  color: var(--fg-text);
  line-height: 1.25;
}
.fg-zone-tag {
  font-size: 10px;
  font-weight: 800;
  padding: 2px 7px;
  border-radius: 999px;
  background: var(--fg-accent);
  color: var(--fg-accent-fg);
  white-space: nowrap;
}
.fg-zone-desc {
  font-size: 11.5px;
  font-weight: 700;
  color: var(--fg-muted);
  line-height: 1.35;
}
.fg-zone-preview {
  display: flex;
  align-items: center;
  gap: 5px;
  margin-top: 2px;
  font-size: 15px;
  line-height: 1;
}
.fg-zone-go {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 7px 11px;
  border-radius: 999px;
  background: var(--fg-accent);
  color: var(--fg-accent-fg);
  font-size: 12px;
  font-weight: 800;
  white-space: nowrap;
  box-shadow: 0 3px 10px rgba(47, 112, 72, 0.24);
}

/* ==========================================================================
   画面2: 15秒 3×3 タップ採集フィールド
   ========================================================================== */
.fg-play-stats {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
.fg-harvest-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 6px 12px;
  border-radius: 999px;
  background: var(--fg-accent-soft);
  color: var(--fg-accent);
  border: 1px solid rgba(47, 112, 72, 0.22);
  font-size: 13.5px;
  font-weight: 800;
  transition: transform 110ms ease;
}
.fg-harvest-pill.bump {
  transform: scale(1.1);
}
.fg-combo-pill {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 5px 10px;
  border-radius: 999px;
  background: var(--fg-gold-soft);
  color: #9e6200;
  font-size: 12px;
  font-weight: 800;
  opacity: 0;
  transform: scale(0.88);
  transition: opacity 150ms ease, transform 150ms ease;
}
body.night-ui .fg-combo-pill {
  color: #ffd778;
}
.fg-combo-pill.show {
  opacity: 1;
  transform: scale(1);
}

/* カウントダウンバー */
.fg-timer-wrap {
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.fg-timer-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12.5px;
  font-weight: 800;
  color: var(--fg-text);
}
.fg-timer-sec {
  font-variant-numeric: tabular-nums;
  color: var(--fg-accent);
}
.fg-timer-wrap.urgent .fg-timer-sec {
  color: var(--fg-coral);
}
.fg-timer-track {
  width: 100%;
  height: 10px;
  border-radius: 999px;
  background: var(--fg-chip-bg);
  overflow: hidden;
  border: 1px solid var(--fg-border);
}
.fg-timer-fill {
  width: 100%;
  height: 100%;
  border-radius: 999px;
  transform-origin: left center;
  background: linear-gradient(90deg, #49a86d, #8bd368);
  will-change: transform;
}
.fg-timer-wrap.urgent .fg-timer-fill {
  background: linear-gradient(90deg, #e25d76, #f49b42);
}

/* 3×3 フィールド盤面（スポットごとに背景雰囲気を切り替え） */
.fg-field {
  position: relative;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
  padding: 12px;
  border-radius: 22px;
  border: 1.5px solid var(--fg-border);
  overflow: hidden;
}
.fg-field.fg-zone-garden {
  background: radial-gradient(circle at 50% 0%, #e7f6d5 0%, #d3ecc0 100%);
  border-color: rgba(98, 152, 66, 0.30);
}
.fg-field.fg-zone-forest {
  background: radial-gradient(circle at 50% 0%, #d6efe2 0%, #bedec9 100%);
  border-color: rgba(47, 134, 89, 0.30);
}
.fg-field.fg-zone-market {
  background: radial-gradient(circle at 50% 0%, #fcebd8 0%, #f3d7b8 100%);
  border-color: rgba(204, 132, 72, 0.30);
}
body.night-ui .fg-field.fg-zone-garden {
  background: radial-gradient(circle at 50% 0%, #2b3f2a 0%, #1e2d20 100%);
  border-color: rgba(134, 194, 102, 0.28);
}
body.night-ui .fg-field.fg-zone-forest {
  background: radial-gradient(circle at 50% 0%, #223c33 0%, #172b25 100%);
  border-color: rgba(91, 191, 131, 0.28);
}
body.night-ui .fg-field.fg-zone-market {
  background: radial-gradient(circle at 50% 0%, #443129 0%, #31231d 100%);
  border-color: rgba(235, 162, 110, 0.28);
}

/* 各採集マス（60px+ どころかスマホで 86〜112px の巨大押しやすさ！） */
.fg-spot {
  position: relative;
  width: 100%;
  aspect-ratio: 1 / 1;
  min-height: 76px;
  padding: 6px;
  border-radius: 20px;
  border: 2px solid rgba(74, 56, 40, 0.14);
  background: rgba(255, 253, 248, 0.64);
  box-shadow:
    inset 0 -8px 0 rgba(74, 56, 40, 0.08),
    0 4px 10px rgba(45, 32, 18, 0.08);
  color: var(--fg-text);
  font: inherit;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  overflow: visible;
  touch-action: manipulation;
  transition: transform 95ms ease, border-color 140ms ease, background-color 140ms ease, box-shadow 140ms ease;
}
body.night-ui .fg-spot {
  background: rgba(22, 27, 42, 0.68);
  border-color: rgba(255, 255, 255, 0.14);
  box-shadow:
    inset 0 -8px 0 rgba(0, 0, 0, 0.28),
    0 4px 10px rgba(0, 0, 0, 0.24);
}
.fg-spot:active {
  transform: scale(0.94);
}

/* 待機中（食材が隠れているときの茂み・かご・木箱の見た目） */
.fg-spot-cover {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  opacity: 0.78;
  transition: opacity 140ms ease, transform 160ms ease;
  pointer-events: none;
}
.fg-spot-cover-ico {
  font-size: clamp(24px, 7vw, 32px);
  line-height: 1;
  filter: drop-shadow(0 2px 3px rgba(0, 0, 0, 0.12));
}
.fg-spot-cover-mound {
  width: 44px;
  height: 10px;
  border-radius: 999px;
  background: rgba(68, 118, 52, 0.22);
}
.fg-field.fg-zone-market .fg-spot-cover-mound {
  background: rgba(154, 98, 52, 0.24);
}
body.night-ui .fg-spot-cover-mound {
  background: rgba(255, 255, 255, 0.14);
}

/* 食材が飛び出した状態 */
.fg-spot.is-active {
  background: rgba(255, 253, 248, 0.96);
  border-color: rgba(47, 112, 72, 0.48);
  box-shadow:
    0 8px 18px rgba(45, 32, 18, 0.16),
    inset 0 -4px 0 rgba(47, 112, 72, 0.14);
}
body.night-ui .fg-spot.is-active {
  background: rgba(38, 46, 70, 0.96);
  border-color: rgba(91, 191, 131, 0.60);
}
.fg-spot.is-active .fg-spot-cover {
  opacity: 0.14;
  transform: translateY(10px) scale(0.82);
}

/* ✨ キラキラレア食材（×2）用の黄金グロウリング */
.fg-spot.is-active.is-rare {
  background: radial-gradient(circle at 50% 35%, #fffef2 0%, #fff1bf 100%);
  border-color: #eab308;
  box-shadow:
    0 0 0 3px rgba(246, 184, 59, 0.48),
    0 8px 22px rgba(226, 155, 36, 0.42);
}
body.night-ui .fg-spot.is-active.is-rare {
  background: radial-gradient(circle at 50% 35%, #4f411b 0%, #342913 100%);
  border-color: #f7c454;
  box-shadow:
    0 0 0 3px rgba(247, 196, 84, 0.45),
    0 8px 24px rgba(247, 196, 84, 0.34);
}
@media (prefers-reduced-motion: no-preference) {
  .fg-spot.is-active.is-rare {
    animation: fgRarePulse 1.15s ease-in-out infinite;
  }
}

/* 飛び出す食材本体 */
.fg-spot-item {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
  padding: 4px;
  opacity: 0;
  transform: translateY(14px) scale(0.45);
  pointer-events: none;
  transition: opacity 120ms ease, transform 160ms cubic-bezier(0.22, 1, 0.36, 1);
}
.fg-spot.is-active .fg-spot-item {
  opacity: 1;
  transform: translateY(0) scale(1);
}
@media (prefers-reduced-motion: no-preference) {
  .fg-spot.is-active .fg-spot-item {
    animation: fgPopIn 240ms cubic-bezier(0.18, 1.38, 0.38, 1) forwards;
  }
}

.fg-spot-emoji {
  font-size: clamp(32px, 9.5vw, 44px);
  line-height: 1;
  filter: drop-shadow(0 3px 5px rgba(0, 0, 0, 0.14));
}
.fg-spot-label {
  max-width: calc(100% - 6px);
  padding: 1px 6px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.86);
  color: #2c241d;
  font-size: 10px;
  font-weight: 800;
  line-height: 1.35;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
}
body.night-ui .fg-spot-label {
  background: rgba(15, 20, 34, 0.82);
  color: #f6f3ec;
}

/* レア食材専用の右上「✨×2」バッジ */
.fg-rare-badge {
  position: absolute;
  top: -7px;
  right: -6px;
  padding: 2px 6px;
  border-radius: 999px;
  background: linear-gradient(135deg, #f59e0b, #fbbf24);
  color: #3a2000;
  border: 1.5px solid #fffdf5;
  font-size: 10px;
  font-weight: 900;
  line-height: 1.2;
  box-shadow: 0 3px 8px rgba(180, 108, 0, 0.34);
  opacity: 0;
  transform: scale(0.6);
  pointer-events: none;
}
.fg-spot.is-active.is-rare .fg-rare-badge {
  opacity: 1;
  transform: scale(1);
}

/* タップ成功時の軽快な波紋フラッシュ */
.fg-spot.just-caught {
  border-color: var(--fg-accent);
}
@media (prefers-reduced-motion: no-preference) {
  .fg-spot.just-caught {
    animation: fgCatchBounce 210ms ease-out;
  }
}

/* フロートテキスト（+1 / +2 ✨） */
.fg-float-text {
  position: absolute;
  left: 50%;
  top: 42%;
  transform: translate(-50%, -50%);
  z-index: 6;
  pointer-events: none;
  font-size: 16px;
  font-weight: 900;
  white-space: nowrap;
  color: #1f6b3e;
  text-shadow:
    0 2px 0 rgba(255, 255, 255, 0.95),
    0 4px 10px rgba(0, 0, 0, 0.16);
  animation: fgFloatUp 680ms cubic-bezier(0.22, 1, 0.36, 1) forwards;
}
body.night-ui .fg-float-text {
  color: #7ee8a8;
  text-shadow:
    0 2px 0 rgba(16, 22, 34, 0.95),
    0 4px 12px rgba(0, 0, 0, 0.45);
}
.fg-float-text.is-rare {
  font-size: 18px;
  color: #c27803;
}
body.night-ui .fg-float-text.is-rare {
  color: #ffe066;
}
@media (prefers-reduced-motion: reduce) {
  .fg-float-text {
    animation-duration: 380ms;
  }
}

/* 採集中のライブ収穫かごプレビュー */
.fg-live-basket {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-height: 36px;
  padding: 6px 11px;
  border-radius: 14px;
  background: var(--fg-card-soft);
  border: 1px solid var(--fg-border);
  font-size: 12px;
  font-weight: 700;
  color: var(--fg-muted);
}
.fg-live-icons {
  display: flex;
  align-items: center;
  gap: 4px;
  overflow: hidden;
  font-size: 17px;
  line-height: 1;
}

/* ==========================================================================
   画面3: 収穫まとめカード
   ========================================================================== */
.fg-result-hero {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 6px;
  padding: 4px 0 2px;
}
.fg-result-badges {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  flex-wrap: wrap;
}
.fg-total-badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 6px 14px;
  border-radius: 999px;
  background: var(--fg-accent);
  color: var(--fg-accent-fg);
  font-size: 14px;
  font-weight: 800;
}
.fg-rare-count-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 6px 12px;
  border-radius: 999px;
  background: linear-gradient(135deg, #f59e0b, #fbbf24);
  color: #3a2000;
  font-size: 13px;
  font-weight: 800;
}

/* 無制限の食材倉庫バッジ */
.fg-warehouse-banner {
  padding: 10px 12px;
  border-radius: 15px;
  background: var(--fg-accent-soft);
  border: 1.5px solid rgba(47, 112, 72, 0.28);
  color: var(--fg-accent);
  font-size: 12.5px;
  font-weight: 800;
  text-align: center;
  line-height: 1.4;
}

/* 獲得食材一覧グリッド */
.fg-loot-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  max-height: 220px;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 2px;
}
.fg-loot-chip {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding: 9px 11px;
  border-radius: 14px;
  background: var(--fg-card-soft);
  border: 1px solid var(--fg-border);
}
.fg-loot-chip.is-rare {
  border-color: rgba(234, 179, 8, 0.56);
  background: linear-gradient(135deg, rgba(255, 250, 228, 0.96), rgba(255, 241, 198, 0.92));
}
body.night-ui .fg-loot-chip.is-rare {
  background: linear-gradient(135deg, rgba(78, 64, 28, 0.90), rgba(56, 46, 22, 0.90));
  border-color: rgba(247, 196, 84, 0.50);
}
.fg-loot-left {
  display: flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
}
.fg-loot-emoji {
  font-size: 22px;
  line-height: 1;
  flex-shrink: 0;
}
.fg-loot-name {
  font-size: 12px;
  font-weight: 800;
  color: var(--fg-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.fg-loot-qty {
  flex-shrink: 0;
  font-size: 13.5px;
  font-weight: 900;
  color: var(--fg-accent);
  font-variant-numeric: tabular-nums;
}
.fg-loot-chip.is-rare .fg-loot-qty {
  color: #b46900;
}
body.night-ui .fg-loot-chip.is-rare .fg-loot-qty {
  color: #ffd778;
}

.fg-loot-empty {
  grid-column: 1 / -1;
  padding: 16px 12px;
  border-radius: 16px;
  background: var(--fg-chip-bg);
  color: var(--fg-muted);
  font-size: 12.5px;
  font-weight: 700;
  text-align: center;
  line-height: 1.5;
}

/* アクションボタン群（すべて親指で押しやすい大型ターゲット） */
.fg-actions {
  display: flex;
  flex-direction: column;
  gap: 9px;
  margin-top: 2px;
}
.fg-btn-primary {
  width: 100%;
  min-height: 56px;
  padding: 0 18px;
  border: none;
  border-radius: 17px;
  background: linear-gradient(135deg, #2f7048, #459864);
  color: #ffffff;
  font: inherit;
  font-size: 15.5px;
  font-weight: 800;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  box-shadow: 0 8px 20px rgba(47, 112, 72, 0.30);
  touch-action: manipulation;
  transition: transform 100ms ease, filter 140ms ease;
}
.fg-btn-primary:active {
  transform: scale(0.97);
}
.fg-secondary-row {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}
.fg-btn-secondary {
  width: 100%;
  min-height: 48px;
  padding: 0 12px;
  border: 1.5px solid var(--fg-border);
  border-radius: 15px;
  background: var(--fg-card-soft);
  color: var(--fg-text);
  font: inherit;
  font-size: 13px;
  font-weight: 800;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  touch-action: manipulation;
  transition: transform 100ms ease, background-color 140ms ease;
}
.fg-btn-secondary:active {
  transform: scale(0.96);
}

/* ==========================================================================
   キーフレームアニメーション（すべて compositor 友好な transform / opacity）
   ========================================================================== */
@keyframes fgModalEnter {
  from { opacity: 0; transform: translateY(14px) scale(0.96); }
  to   { opacity: 1; transform: translateY(0) scale(1); }
}
@keyframes fgPopIn {
  0%   { opacity: 0; transform: translateY(18px) scale(0.45); }
  68%  { opacity: 1; transform: translateY(-4px) scale(1.09); }
  100% { opacity: 1; transform: translateY(0) scale(1); }
}
@keyframes fgCatchBounce {
  0%   { transform: scale(0.92); }
  55%  { transform: scale(1.06); }
  100% { transform: scale(1); }
}
@keyframes fgFloatUp {
  0%   { opacity: 0; transform: translate(-50%, -20%) scale(0.75); }
  20%  { opacity: 1; transform: translate(-50%, -62%) scale(1.12); }
  100% { opacity: 0; transform: translate(-50%, -175%) scale(0.96); }
}
@keyframes fgRarePulse {
  0%, 100% { transform: scale(1); }
  50%      { transform: scale(1.035); }
}

/* 小画面・横向き端末でも3×3マスとボタンが無理なく収まる微調整 */
@media (max-height: 640px) {
  .fg-card { padding: 12px; gap: 8px; border-radius: 20px; }
  .fg-field { gap: 7px; padding: 9px; }
  .fg-spot { min-height: 64px; border-radius: 16px; }
  .fg-spot-emoji { font-size: 30px; }
  .fg-zone-card { min-height: 66px; padding: 9px 11px; }
}
`;

// ============================================================================
// 3. 汎用ヘルパー関数
// ============================================================================

/**
 * ミニゲーム専用スタイルシートを `document.head` へ1度だけ注入します。
 */
function injectStylesOnce() {
  if (typeof document === 'undefined' || !document.head) return;
  if (document.getElementById(STYLE_ID)) return;
  const styleEl = document.createElement('style');
  styleEl.id = STYLE_ID;
  styleEl.textContent = FORAGE_GAME_CSS;
  document.head.appendChild(styleEl);
}

/**
 * `[min, max]` の範囲でランダムな浮動小数点数を返します。
 * @param {number} min
 * @param {number} max
 * @returns {number}
 */
function randRange(min, max) {
  return min + Math.random() * (max - min);
}

/**
 * 重み付きテーブルから1件を抽選し、対応する食材定義を返します。
 * 万が一データ不整合で該当食材が見つからない場合でも `INGREDIENTS` から安全にフォールバックします。
 *
 * @param {WeightedDrop[]} table 抽選テーブル
 * @param {boolean} isRare レア枠のフォールバックを優先するか
 * @returns {import('../data/recipes.js').IngredientDef}
 */
function pickWeightedIngredient(table, isRare) {
  // recipes.js に実在する食材のみを有効候補として抽出
  const validEntries = [];
  let totalWeight = 0;

  if (Array.isArray(table)) {
    for (const entry of table) {
      const def = entry && typeof entry.id === 'string' ? getIngredientById(entry.id) : null;
      const weight = Number(entry?.weight);
      if (def && Number.isFinite(weight) && weight > 0) {
        validEntries.push({ def, weight });
        totalWeight += weight;
      }
    }
  }

  if (validEntries.length > 0 && totalWeight > 0) {
    let cursor = Math.random() * totalWeight;
    for (const item of validEntries) {
      cursor -= item.weight;
      if (cursor <= 0) {
        return item.def;
      }
    }
    return validEntries[validEntries.length - 1].def;
  }

  // 安全フォールバック（将来の食材ID変更時にもクラッシュさせない）
  if (isRare) {
    for (const rareId of DEFAULT_RARE_IDS) {
      const found = getIngredientById(rareId);
      if (found) return found;
    }
  }
  return INGREDIENTS[Math.floor(Math.random() * INGREDIENTS.length)];
}

/**
 * `state.pantry`（無制限の食材倉庫）に入っている全食材の合計個数を計算します。
 *
 * @param {object | null | undefined} state ゲーム状態オブジェクト
 * @returns {number}
 */
function calcTotalPantryStock(state) {
  const pantry = state && typeof state === 'object' ? state.pantry : null;
  if (!pantry || typeof pantry !== 'object') return 0;
  let sum = 0;
  for (const val of Object.values(pantry)) {
    const n = Number(val);
    if (Number.isFinite(n) && n > 0) {
      sum += Math.floor(n);
    }
  }
  return sum;
}

/**
 * キャラクター定義から表示用の愛称と指定カテゴリのセリフ1件を安全に取り出します。
 *
 * @param {object | null | undefined} character `deps.getCharacter()` の戻り値
 * @param {'forageStart' | 'forageDone'} category セリフカテゴリ
 * @param {string} fallbackLine セリフ未定義時のフォールバック文
 * @returns {{ name: string, line: string }}
 */
function getCharacterVoice(character, category, fallbackLine) {
  const name =
    (character && typeof character.shortName === 'string' && character.shortName) ||
    (character && typeof character.name === 'string' && character.name) ||
    'ひつじハム';

  const lines = character?.dialogues?.[category];
  if (Array.isArray(lines) && lines.length > 0) {
    const line = lines[Math.floor(Math.random() * lines.length)];
    if (typeof line === 'string' && line.length > 0) {
      return { name, line };
    }
  }
  return { name, line: fallbackLine };
}

/**
 * 3×3マスのポップアップラベル用に食材名を短く整えます。
 * @param {{ id: string, name: string }} ingredient
 * @returns {string}
 */
function getShortIngredientLabel(ingredient) {
  return SHORT_INGREDIENT_LABELS[ingredient.id] || ingredient.name;
}

/**
 * `closedby="any"` 未対応ブラウザ（Safari 等）向けに、ダイアログ外タップでのみ閉じる
 * フォールバックリスナーを取り付けます。
 * プレイ中（`canLightDismiss()` が `false`）は誤タップ防止のため無視します。
 *
 * @param {HTMLDialogElement} dialogEl
 * @param {() => boolean} canLightDismiss
 * @param {() => void} onDismiss
 */
function attachBackdropLightDismissFallback(dialogEl, canLightDismiss, onDismiss) {
  if (typeof HTMLDialogElement !== 'undefined' && 'closedBy' in HTMLDialogElement.prototype) {
    return;
  }

  let pressedOutside = false;
  const isOutside = (e) => {
    const rect = dialogEl.getBoundingClientRect();
    return (
      e.clientX < rect.left ||
      e.clientX > rect.right ||
      e.clientY < rect.top ||
      e.clientY > rect.bottom
    );
  };

  dialogEl.addEventListener('pointerdown', (e) => {
    pressedOutside = canLightDismiss() && isOutside(e);
  });
  dialogEl.addEventListener('pointerup', (e) => {
    if (pressedOutside && canLightDismiss() && isOutside(e)) {
      onDismiss();
    }
    pressedOutside = false;
  });
}

// ============================================================================
// 4. メインファクトリー: createForageGame(deps)
// ============================================================================

/**
 * 食材さがしミニゲーム UI コントローラーを生成します。
 *
 * @param {Object} deps ゲーム本体から注入する依存コールバック群
 * @param {() => object} [deps.getState] 現在のゲーム状態（`state.location`, `state.pantry` 等）を返す関数
 * @param {() => object} [deps.getCharacter] アクティブなキャラクター定義を返す関数
 * @param {(result: {
 *   zone: string,
 *   gainedMap: Record<string, number>,
 *   totalCount: number,
 *   rareCount: number
 * }) => void} [deps.onComplete] 15秒採集完了時に呼ばれるコールバック（無制限倉庫への加算・報酬・にっき記録）
 * @param {() => void} [deps.onGoCook] 結果画面の「🍳 さっそく料理する！」押下時に料理UIを開くコールバック
 * @param {(kind: 'pop' | 'rare' | 'start' | 'done') => void} [deps.playSfx] 効果音再生コールバック
 * @returns {{ open: () => void, close: () => void, isOpen: () => boolean }}
 */
export function createForageGame(deps = {}) {
  const {
    getState = () => ({}),
    getCharacter = () => null,
    onComplete = null,
    onGoCook = null,
    playSfx = null,
  } = deps;

  // --- UI要素参照（初回 open() 時に遅延生成して再利用） ---
  /** @type {HTMLDialogElement | null} */
  let dialogEl = null;
  /** @type {HTMLDivElement | null} */
  let cardEl = null;

  // --- ラウンド進行状態 ---
  /** @type {'closed' | 'pick' | 'play' | 'result'} */
  let phase = 'closed';
  /** @type {ForageZoneDef | null} */
  let activeZone = null;
  /** @type {string | null} 直前に遊んだスポットID（「もう1回さがす」で目印表示） */
  let lastPlayedZoneId = null;

  /** @type {Record<string, number>} 今回獲得した食材マップ `{ [ingredientId]: count }` */
  let gainedMap = {};
  /** @type {Set<string>} 今回の採集でキラキラレアとして獲得した食材ID集合 */
  let rareGatheredIds = new Set();
  /** @type {string[]} ライブ収穫かごに表示する直近の絵文字履歴 */
  let recentEmojis = [];
  let totalCount = 0;
  let rareCount = 0;
  let comboCount = 0;
  let roundStartMs = 0;
  let hasCompletedRound = false;

  // --- 3×3 各マスのライブ状態配列 ---
  /**
   * @type {Array<{
   *   index: number,
   *   active: boolean,
   *   collected: boolean,
   *   ingredient: import('../data/recipes.js').IngredientDef | null,
   *   isRare: boolean,
   *   hideTimerId: number | null,
   *   bounceTimerId: number | null,
   *   buttonEl: HTMLButtonElement | null,
   *   emojiEl: HTMLSpanElement | null,
   *   labelEl: HTMLSpanElement | null
   * }>}
   */
  let slots = [];

  // --- タイマー・アニメーション管理（close 時に確実に全解除） ---
  /** @type {number | null} */
  let countdownRafId = null;
  /** @type {number | null} */
  let spawnTimerId = null;
  /** @type {number | null} */
  let bumpTimerId = null;
  /** @type {Set<number>} タップ直後の追加湧きやフロート演出などの一時タイマー群 */
  const transientTimers = new Set();

  // --- プレイ画面中のDOM参照（毎フレーム更新用） ---
  /** @type {HTMLElement | null} */
  let harvestCountEl = null;
  /** @type {HTMLElement | null} */
  let comboPillEl = null;
  /** @type {HTMLElement | null} */
  let timerWrapEl = null;
  /** @type {HTMLElement | null} */
  let timerSecEl = null;
  /** @type {HTMLElement | null} */
  let timerFillEl = null;
  /** @type {HTMLElement | null} */
  let liveIconsEl = null;

  /**
   * 効果音を安全に再生します（コールバック未設定・例外時もゲームを止めない）。
   * @param {'pop' | 'rare' | 'start' | 'done'} kind
   */
  function safePlaySfx(kind) {
    if (typeof playSfx !== 'function') return;
    try {
      playSfx(kind);
    } catch {
      // 音声デコードや AudioContext 制限による例外は無視して進行を優先
    }
  }

  /**
   * 一時タイマーを登録し、終了時に自動削除します。
   * @param {() => void} fn
   * @param {number} delayMs
   * @returns {number}
   */
  function scheduleTransient(fn, delayMs) {
    const id = window.setTimeout(() => {
      transientTimers.delete(id);
      fn();
    }, delayMs);
    transientTimers.add(id);
    return id;
  }

  /**
   * 実行中のタイマー・rAF・スロット待機をすべて綺麗に解除します。
   * モーダルを途中で閉じた場合や再スタート時のメモリリーク・二重発火を防止します。
   */
  function clearAllTimers() {
    if (countdownRafId !== null) {
      window.cancelAnimationFrame(countdownRafId);
      countdownRafId = null;
    }
    if (spawnTimerId !== null) {
      window.clearTimeout(spawnTimerId);
      spawnTimerId = null;
    }
    if (bumpTimerId !== null) {
      window.clearTimeout(bumpTimerId);
      bumpTimerId = null;
    }
    for (const id of transientTimers) {
      window.clearTimeout(id);
    }
    transientTimers.clear();

    for (const slot of slots) {
      if (slot.hideTimerId !== null) {
        window.clearTimeout(slot.hideTimerId);
        slot.hideTimerId = null;
      }
      if (slot.bounceTimerId !== null) {
        window.clearTimeout(slot.bounceTimerId);
        slot.bounceTimerId = null;
      }
    }
  }

  /**
   * ネイティブ `<dialog>` の `closedby` 属性を現在のフェーズに応じて切り替えます。
   * - 選択・結果画面: `any`（背景タップでも気軽に閉じられる）
   * - 15秒採集中: `closerequest`（親指の端タップによる誤キャンセルを防止）
   *
   * @param {'any' | 'closerequest'} mode
   */
  function setDialogClosedBy(mode) {
    if (!dialogEl) return;
    dialogEl.setAttribute('closedby', mode);
  }

  /**
   * ダイアログDOMを1度だけ初期化して `document.body` へ追加します。
   */
  function ensureDialogMounted() {
    injectStylesOnce();
    if (dialogEl && dialogEl.isConnected) return;

    const existing = document.getElementById(DIALOG_ID);
    if (existing && existing !== dialogEl) {
      existing.remove();
    }

    dialogEl = document.createElement('dialog');
    dialogEl.id = DIALOG_ID;
    dialogEl.className = 'fg-dialog';
    dialogEl.setAttribute('aria-labelledby', 'fg-modal-title');
    dialogEl.setAttribute('closedby', 'any');

    cardEl = document.createElement('div');
    cardEl.className = 'fg-card';
    dialogEl.appendChild(cardEl);
    document.body.appendChild(dialogEl);

    // Esc キーや戻るジェスチャー、背景クリックでネイティブクローズされた際も確実に後片付け
    dialogEl.addEventListener('close', () => {
      clearAllTimers();
      phase = 'closed';
      dialogEl.returnValue = '';
    });

    // `closedby="any"` 未対応ブラウザ（Safari など）向けの背景タップ閉じフォールバック
    attachBackdropLightDismissFallback(
      dialogEl,
      () => phase === 'pick' || phase === 'result',
      () => close()
    );
  }

  // --------------------------------------------------------------------------
  // 画面1: エリア選択ビュー（1タップで15秒採集へ即出発！）
  // --------------------------------------------------------------------------

  /**
   * 3つの採集スポット選択画面を描画します。
   */
  function renderZonePicker() {
    if (!cardEl) return;
    clearAllTimers();
    phase = 'pick';
    setDialogClosedBy('any');

    const state = typeof getState === 'function' ? getState() : {};
    const character = typeof getCharacter === 'function' ? getCharacter() : null;
    const stockTotal = calcTotalPantryStock(state);
    const voice = getCharacterVoice(
      character,
      'forageStart',
      'おいしい食材、たんまり見つけてくるねっ！いってきまーす♪'
    );
    const locHint =
      state && typeof state.location === 'string' ? LOCATION_ZONE_HINT[state.location] : null;

    cardEl.replaceChildren();

    // ヘッダー
    const head = document.createElement('div');
    head.className = 'fg-head';

    const title = document.createElement('h1');
    title.id = 'fg-modal-title';
    title.className = 'fg-title';
    title.textContent = '🧺 食材さがし';

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'fg-close-btn';
    closeBtn.setAttribute('aria-label', '食材さがしをとじる');
    closeBtn.textContent = '✕';
    closeBtn.addEventListener('click', () => close());

    head.append(title, closeBtn);

    // キャラ吹き出し＆現在の無制限倉庫ストック表示
    const speechBox = document.createElement('div');
    speechBox.className = 'fg-speech-box';

    const speechMeta = document.createElement('div');
    speechMeta.className = 'fg-speech-meta';

    const charBadge = document.createElement('span');
    charBadge.className = 'fg-char-badge';
    charBadge.textContent = `🐹 ${voice.name}`;

    const stockPill = document.createElement('span');
    stockPill.className = 'fg-stock-pill';
    stockPill.textContent = `📦 倉庫ストック: ${stockTotal}コ`;

    speechMeta.append(charBadge, stockPill);

    const speechText = document.createElement('p');
    speechText.className = 'fg-speech-text';
    speechText.textContent = `「${voice.line}」`;

    speechBox.append(speechMeta, speechText);

    // ワンタップ説明
    const hint = document.createElement('p');
    hint.className = 'fg-pick-hint';
    hint.textContent = 'いきたい場所を1タップですぐ出発！（15びょう採集・倉庫は無制限📦）';

    // 3スポットカード一覧
    const list = document.createElement('div');
    list.className = 'fg-zone-list';

    FORAGE_ZONES.forEach((zone, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `fg-zone-card ${zone.spotThemeClass}`;
      if (idx === 0) {
        btn.autofocus = true;
      }

      const iconWrap = document.createElement('div');
      iconWrap.className = 'fg-zone-icon';
      iconWrap.setAttribute('aria-hidden', 'true');
      iconWrap.textContent = zone.emoji;

      const body = document.createElement('div');
      body.className = 'fg-zone-body';

      const nameRow = document.createElement('div');
      nameRow.className = 'fg-zone-name-row';

      const nameEl = document.createElement('span');
      nameEl.className = 'fg-zone-name';
      nameEl.textContent = zone.name;
      nameRow.appendChild(nameEl);

      // 現在ロケーションに基づくおすすめバッジ、または直前プレイの目印を表示
      if (locHint && locHint.zoneId === zone.id) {
        const tag = document.createElement('span');
        tag.className = 'fg-zone-tag';
        tag.textContent = `✨ ${locHint.badge}`;
        nameRow.appendChild(tag);
      } else if (lastPlayedZoneId === zone.id) {
        const tag = document.createElement('span');
        tag.className = 'fg-zone-tag';
        tag.textContent = 'さっき行った♪';
        nameRow.appendChild(tag);
      }

      const descEl = document.createElement('div');
      descEl.className = 'fg-zone-desc';
      descEl.textContent = zone.desc;

      const previewEl = document.createElement('div');
      previewEl.className = 'fg-zone-preview';
      previewEl.setAttribute('aria-hidden', 'true');
      const previewEmojis = zone.previewIds
        .map((id) => getIngredientById(id)?.emoji || '')
        .filter(Boolean)
        .join(' ');
      previewEl.textContent = `${previewEmojis} ✨`;

      body.append(nameRow, descEl, previewEl);

      const goBadge = document.createElement('span');
      goBadge.className = 'fg-zone-go';
      goBadge.textContent = '出発 →';

      btn.append(iconWrap, body, goBadge);
      btn.addEventListener('click', () => startRound(zone));

      list.appendChild(btn);
    });

    cardEl.append(head, speechBox, hint, list);
  }

  // --------------------------------------------------------------------------
  // 画面2: 15秒 3×3 タップ採集フィールド
  // --------------------------------------------------------------------------

  /**
   * 選択されたスポットで15秒採集ラウンドを開始します。
   * @param {ForageZoneDef} zone
   */
  function startRound(zone) {
    if (!cardEl) return;
    clearAllTimers();

    phase = 'play';
    activeZone = zone;
    lastPlayedZoneId = zone.id;
    gainedMap = {};
    rareGatheredIds = new Set();
    recentEmojis = [];
    totalCount = 0;
    rareCount = 0;
    comboCount = 0;
    hasCompletedRound = false;
    roundStartMs = performance.now();

    // プレイ中の誤タップによるダイアログ閉じを防止
    setDialogClosedBy('closerequest');
    safePlaySfx('start');

    renderPlayField(zone);

    // 開始直後にすぐ2マス飛び出させ、初手からテンポよくタップできるようにする
    scheduleTransient(() => {
      if (phase !== 'play') return;
      spawnIngredientInRandomSpot();
      spawnIngredientInRandomSpot();
    }, 90);

    // 480〜700ms 間隔のメイン湧きループを開始
    scheduleNextSpawn();

    // 60fps 相当の滑らかなカウントダウンループを開始
    countdownRafId = window.requestAnimationFrame(tickCountdown);
  }

  /**
   * 3×3 採集フィールド画面のDOMを構築します。
   * @param {ForageZoneDef} zone
   */
  function renderPlayField(zone) {
    if (!cardEl) return;
    cardEl.replaceChildren();
    slots = [];

    // ヘッダー（スポット名 ＋ 中断ボタン）
    const head = document.createElement('div');
    head.className = 'fg-head';

    const title = document.createElement('h1');
    title.id = 'fg-modal-title';
    title.className = 'fg-title';
    title.textContent = zone.name;

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'fg-close-btn';
    closeBtn.setAttribute('aria-label', '採集をやめてとじる');
    closeBtn.textContent = '✕';
    closeBtn.addEventListener('click', () => close());

    head.append(title, closeBtn);

    // ライブ収穫カウンター ＋ コンボ表示
    const statsRow = document.createElement('div');
    statsRow.className = 'fg-play-stats';

    harvestCountEl = document.createElement('div');
    harvestCountEl.className = 'fg-harvest-pill';
    harvestCountEl.setAttribute('aria-live', 'polite');
    harvestCountEl.textContent = '🧺 収穫: 0コ';

    comboPillEl = document.createElement('div');
    comboPillEl.className = 'fg-combo-pill';
    comboPillEl.textContent = '✨ キラキラ狙い！';

    statsRow.append(harvestCountEl, comboPillEl);

    // 15秒カウントダウンバー
    timerWrapEl = document.createElement('div');
    timerWrapEl.className = 'fg-timer-wrap';

    const timerRow = document.createElement('div');
    timerRow.className = 'fg-timer-row';

    const timerHint = document.createElement('span');
    timerHint.textContent = '飛び出したらポンポンタップ！✨は×2！';

    timerSecEl = document.createElement('span');
    timerSecEl.className = 'fg-timer-sec';
    timerSecEl.textContent = '⏱️ 15.0びょう';

    timerRow.append(timerHint, timerSecEl);

    const timerTrack = document.createElement('div');
    timerTrack.className = 'fg-timer-track';

    timerFillEl = document.createElement('div');
    timerFillEl.className = 'fg-timer-fill';
    timerFillEl.style.transform = 'scaleX(1)';

    timerTrack.appendChild(timerFillEl);
    timerWrapEl.append(timerRow, timerTrack);

    // 3×3 採集グリッド
    const fieldEl = document.createElement('div');
    fieldEl.className = `fg-field ${zone.spotThemeClass}`;
    fieldEl.setAttribute('role', 'group');
    fieldEl.setAttribute('aria-label', `${zone.shortTitle}の採集フィールド（全9マス）`);

    for (let i = 0; i < GAME_CONFIG.gridSize; i++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'fg-spot';
      btn.setAttribute('aria-label', `採集スポット ${i + 1}（待機中）`);

      // 待機時の茂み・かご・木箱カバー
      const cover = document.createElement('span');
      cover.className = 'fg-spot-cover';
      cover.setAttribute('aria-hidden', 'true');

      const coverIco = document.createElement('span');
      coverIco.className = 'fg-spot-cover-ico';
      coverIco.textContent = zone.spotCoverEmoji;

      const coverMound = document.createElement('span');
      coverMound.className = 'fg-spot-cover-mound';

      cover.append(coverIco, coverMound);

      // 飛び出す食材表示レイヤー
      const itemWrap = document.createElement('span');
      itemWrap.className = 'fg-spot-item';
      itemWrap.setAttribute('aria-hidden', 'true');

      const emojiEl = document.createElement('span');
      emojiEl.className = 'fg-spot-emoji';

      const labelEl = document.createElement('span');
      labelEl.className = 'fg-spot-label';

      itemWrap.append(emojiEl, labelEl);

      // レア食材用右上バッジ
      const rareBadge = document.createElement('span');
      rareBadge.className = 'fg-rare-badge';
      rareBadge.setAttribute('aria-hidden', 'true');
      rareBadge.textContent = '✨×2';

      btn.append(cover, itemWrap, rareBadge);

      const slotIndex = i;
      // スマホでの300ms遅延をなくすため pointerdown で即反応（マウスは左クリックのみ）
      btn.addEventListener('pointerdown', (e) => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        handleSpotTap(slotIndex);
      });
      // キーボード（Enter / Space）やスクリーンリーダーによるクリック起動にも対応
      btn.addEventListener('click', (e) => {
        if (e.detail === 0) {
          handleSpotTap(slotIndex);
        }
      });

      slots.push({
        index: slotIndex,
        active: false,
        collected: false,
        ingredient: null,
        isRare: false,
        hideTimerId: null,
        bounceTimerId: null,
        buttonEl: btn,
        emojiEl,
        labelEl,
      });

      fieldEl.appendChild(btn);
    }

    // ライブ収穫かごプレビューバー
    const liveBasket = document.createElement('div');
    liveBasket.className = 'fg-live-basket';

    const liveLabel = document.createElement('span');
    liveLabel.textContent = 'かごの中:';

    liveIconsEl = document.createElement('span');
    liveIconsEl.className = 'fg-live-icons';
    liveIconsEl.textContent = 'まだからっぽ…';

    liveBasket.append(liveLabel, liveIconsEl);

    cardEl.append(head, statsRow, timerWrapEl, fieldEl, liveBasket);
  }

  /**
   * 次の食材出現を 480〜700ms 後に予約します。
   */
  function scheduleNextSpawn() {
    if (phase !== 'play') return;
    const delay = randRange(GAME_CONFIG.spawnMinMs, GAME_CONFIG.spawnMaxMs);
    spawnTimerId = window.setTimeout(() => {
      spawnTimerId = null;
      if (phase !== 'play') return;
      spawnIngredientInRandomSpot();
      scheduleNextSpawn();
    }, delay);
  }

  /**
   * 空いているマスをランダムに1つ選び、通常またはキラキラレア食材を出現させます。
   * @param {number} [excludeIndex=-1] 直前にタップされたマスを即座に再利用しないための除外インデックス
   * @returns {boolean} 出現に成功したら true
   */
  function spawnIngredientInRandomSpot(excludeIndex = -1) {
    if (phase !== 'play' || !activeZone) return false;

    const activeCount = slots.reduce((acc, s) => acc + (s.active ? 1 : 0), 0);
    if (activeCount >= GAME_CONFIG.maxConcurrentSpots) {
      return false;
    }

    // 空きマス候補を収集（直前タップマス以外を優先）
    let candidates = slots.filter((s) => !s.active && s.index !== excludeIndex);
    if (candidates.length === 0) {
      candidates = slots.filter((s) => !s.active);
    }
    if (candidates.length === 0) return false;

    const slot = candidates[Math.floor(Math.random() * candidates.length)];
    const isRare = Math.random() < GAME_CONFIG.rareChance;
    const table = isRare ? activeZone.rareWeights : activeZone.normalWeights;
    const ingredient = pickWeightedIngredient(table, isRare);

    if (slot.hideTimerId !== null) {
      window.clearTimeout(slot.hideTimerId);
      slot.hideTimerId = null;
    }

    slot.active = true;
    slot.collected = false;
    slot.ingredient = ingredient;
    slot.isRare = isRare;

    if (slot.emojiEl) slot.emojiEl.textContent = ingredient.emoji;
    if (slot.labelEl) slot.labelEl.textContent = getShortIngredientLabel(ingredient);

    if (slot.buttonEl) {
      slot.buttonEl.classList.remove('just-caught', 'is-rare', 'is-active');
      // 同一マスへ再出現したときも毎回バウンスアニメーションを綺麗に再生する
      void slot.buttonEl.offsetWidth;
      slot.buttonEl.classList.add('is-active');
      if (isRare) {
        slot.buttonEl.classList.add('is-rare');
      }
      const rareText = isRare ? ' キラキラレア 2個' : '';
      slot.buttonEl.setAttribute('aria-label', `${ingredient.name}${rareText}をタップして収穫`);
    }

    // 1.25〜1.6秒経過してもタップされなければ自動で引っ込む
    const stayMs = randRange(GAME_CONFIG.stayMinMs, GAME_CONFIG.stayMaxMs);
    slot.hideTimerId = window.setTimeout(() => {
      slot.hideTimerId = null;
      if (slot.active && !slot.collected) {
        // 見逃したらコンボをそっとリセット
        comboCount = 0;
        updateComboBadge();
        hideSlot(slot);
      }
    }, stayMs);

    return true;
  }

  /**
   * 指定マスを待機状態（茂み／かご／木箱）へ戻します。
   * @param {(typeof slots)[number]} slot
   */
  function hideSlot(slot) {
    if (slot.hideTimerId !== null) {
      window.clearTimeout(slot.hideTimerId);
      slot.hideTimerId = null;
    }
    slot.active = false;
    slot.ingredient = null;
    slot.isRare = false;

    if (slot.buttonEl) {
      slot.buttonEl.classList.remove('is-active', 'is-rare');
      slot.buttonEl.setAttribute('aria-label', `採集スポット ${slot.index + 1}（待機中）`);
    }
  }

  /**
   * 指定マスがタップされたときの収穫処理。
   * 効果音・フロートテキスト・収穫数更新・新しい波の即時出現を一気に行います。
   * @param {number} slotIndex
   */
  function handleSpotTap(slotIndex) {
    if (phase !== 'play') return;
    const slot = slots[slotIndex];
    if (!slot || !slot.active || slot.collected || !slot.ingredient) return;

    // 二重タップ計上を防止するため最優先で収穫済みマーク
    slot.collected = true;
    const caughtIngredient = slot.ingredient;
    const wasRare = slot.isRare;
    const gainQty = wasRare ? GAME_CONFIG.rareAmount : GAME_CONFIG.normalAmount;

    hideSlot(slot);

    // 獲得数・レア数・コンボを更新
    gainedMap[caughtIngredient.id] = (gainedMap[caughtIngredient.id] || 0) + gainQty;
    totalCount += gainQty;
    comboCount += 1;
    if (wasRare) {
      rareCount += 1;
      rareGatheredIds.add(caughtIngredient.id);
    }

    // ライブかご履歴（最新10件の絵文字を右端に見やすく並べる）
    recentEmojis.push(caughtIngredient.emoji);
    if (recentEmojis.length > 10) {
      recentEmojis.shift();
    }

    // 効果音再生（レアなら 'rare'、通常なら 'pop'）
    safePlaySfx(wasRare ? 'rare' : 'pop');

    // タップしたマスのバウンス＆フロートテキスト（+1 / +2 ✨）演出
    if (slot.buttonEl) {
      slot.buttonEl.classList.remove('just-caught');
      void slot.buttonEl.offsetWidth;
      slot.buttonEl.classList.add('just-caught');
      if (slot.bounceTimerId !== null) {
        window.clearTimeout(slot.bounceTimerId);
      }
      slot.bounceTimerId = window.setTimeout(() => {
        slot.bounceTimerId = null;
        slot.buttonEl?.classList.remove('just-caught');
      }, 220);

      spawnFloatingBadge(
        slot.buttonEl,
        wasRare ? `+${gainQty} ✨` : `+${gainQty}`,
        wasRare
      );
    }

    // ライブ収穫カウンターとコンボ表示を更新
    updateLiveHud();

    // テンポのよい高ドーパミン体験のため、タップ成功後にすぐ新しい波を湧かせる！
    const remainingActive = slots.reduce((acc, s) => acc + (s.active ? 1 : 0), 0);
    scheduleTransient(() => {
      if (phase !== 'play') return;
      spawnIngredientInRandomSpot(slotIndex);
      // 盤面がすべて空になったときは一気に2つ湧かせて途切れさせない
      if (remainingActive === 0) {
        spawnIngredientInRandomSpot(slotIndex);
      }
    }, remainingActive === 0 ? 95 : 140);
  }

  /**
   * 収穫したマスの上に `+1` または `+2 ✨` のフロートテキストを生成します。
   * @param {HTMLElement} hostEl
   * @param {string} text
   * @param {boolean} isRare
   */
  function spawnFloatingBadge(hostEl, text, isRare) {
    const fx = document.createElement('span');
    fx.className = isRare ? 'fg-float-text is-rare' : 'fg-float-text';
    fx.setAttribute('aria-hidden', 'true');
    fx.textContent = text;
    hostEl.appendChild(fx);

    scheduleTransient(() => {
      fx.remove();
    }, 700);
  }

  /**
   * プレイ中のライブ収穫カウンター・コンボバッジ・かごアイコンを更新します。
   */
  function updateLiveHud() {
    if (harvestCountEl) {
      harvestCountEl.textContent = `🧺 収穫: ${totalCount}コ`;
      harvestCountEl.classList.add('bump');
      if (bumpTimerId !== null) window.clearTimeout(bumpTimerId);
      bumpTimerId = window.setTimeout(() => {
        bumpTimerId = null;
        harvestCountEl?.classList.remove('bump');
      }, 130);
    }
    updateComboBadge();
    if (liveIconsEl) {
      liveIconsEl.textContent = recentEmojis.length > 0 ? recentEmojis.join(' ') : 'まだからっぽ…';
    }
  }

  /**
   * 連続収穫コンボバッジの表示を更新します。
   */
  function updateComboBadge() {
    if (!comboPillEl) return;
    if (comboCount >= 2) {
      comboPillEl.textContent = `🔥 ${comboCount}れんぞく！`;
      comboPillEl.classList.add('show');
    } else {
      comboPillEl.classList.remove('show');
    }
  }

  /**
   * 毎フレーム実行される 15秒カウントダウン更新ループ。
   * @param {number} nowMs
   */
  function tickCountdown(nowMs) {
    if (phase !== 'play') return;

    const elapsed = nowMs - roundStartMs;
    const remaining = Math.max(0, GAME_CONFIG.durationMs - elapsed);
    const ratio = remaining / GAME_CONFIG.durationMs;

    if (timerSecEl) {
      timerSecEl.textContent = `⏱️ ${(remaining / 1000).toFixed(1)}びょう`;
    }
    if (timerFillEl) {
      timerFillEl.style.transform = `scaleX(${ratio.toFixed(4)})`;
    }
    if (timerWrapEl) {
      timerWrapEl.classList.toggle('urgent', remaining <= GAME_CONFIG.urgentThresholdMs);
    }

    if (remaining <= 0) {
      finishRound();
      return;
    }

    countdownRafId = window.requestAnimationFrame(tickCountdown);
  }

  // --------------------------------------------------------------------------
  // 画面3: 収穫まとめカード（無制限倉庫ストック反映＆料理への即時導線）
  // --------------------------------------------------------------------------

  /**
   * 15秒ラウンドを正常終了し、`deps.onComplete` へ結果を通知してまとめカードを表示します。
   */
  function finishRound() {
    if (hasCompletedRound) return;
    hasCompletedRound = true;

    clearAllTimers();
    phase = 'result';
    setDialogClosedBy('any');
    safePlaySfx('done');

    const zoneId = activeZone ? activeZone.id : FORAGE_ZONES[0].id;
    const snapshotMap = { ...gainedMap };

    // onComplete 呼び出し前の倉庫合計を記録（万が一非同期更新やモック時のフォールバック用）
    const stockBefore = calcTotalPantryStock(typeof getState === 'function' ? getState() : null);

    if (typeof onComplete === 'function') {
      try {
        onComplete({
          zone: zoneId,
          gainedMap: snapshotMap,
          totalCount,
          rareCount,
        });
      } catch (err) {
        console.error('[forageGame] onComplete callback error:', err);
      }
    }

    // onComplete が state.pantry を同期更新した場合はその最新合計を採用
    const stockAfter = calcTotalPantryStock(typeof getState === 'function' ? getState() : null);
    const displayWarehouseTotal =
      stockAfter >= stockBefore + totalCount ? stockAfter : stockBefore + totalCount;

    renderResultSummary(snapshotMap, displayWarehouseTotal);
  }

  /**
   * 収穫まとめカードを描画します。
   * @param {Record<string, number>} resultMap
   * @param {number} warehouseTotal
   */
  function renderResultSummary(resultMap, warehouseTotal) {
    if (!cardEl) return;
    cardEl.replaceChildren();

    const character = typeof getCharacter === 'function' ? getCharacter() : null;
    const voice = getCharacterVoice(
      character,
      'forageDone',
      'ただいまーっ！ほっぺいっぱいに食材あつめてきたよ♪'
    );

    // ヘッダー
    const head = document.createElement('div');
    head.className = 'fg-head';

    const title = document.createElement('h1');
    title.id = 'fg-modal-title';
    title.className = 'fg-title';
    title.textContent = totalCount > 0 ? '🎉 収穫かんりょう！' : '🧺 おさんぽ終了！';

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'fg-close-btn';
    closeBtn.setAttribute('aria-label', '収穫まとめをとじる');
    closeBtn.textContent = '✕';
    closeBtn.addEventListener('click', () => close());

    head.append(title, closeBtn);

    // 獲得合計＆レア収穫バッジ
    const hero = document.createElement('div');
    hero.className = 'fg-result-hero';

    const badgeRow = document.createElement('div');
    badgeRow.className = 'fg-result-badges';

    const totalBadge = document.createElement('span');
    totalBadge.className = 'fg-total-badge';
    totalBadge.textContent = `${activeZone?.emoji || '🧺'} ぜんぶで ${totalCount}コ ゲット！`;
    badgeRow.appendChild(totalBadge);

    if (rareCount > 0) {
      const rareBadge = document.createElement('span');
      rareBadge.className = 'fg-rare-count-badge';
      rareBadge.textContent = `✨ キラキラ ×${rareCount}`;
      badgeRow.appendChild(rareBadge);
    }
    hero.appendChild(badgeRow);

    // 無制限の食材倉庫バッジ
    const warehouseBanner = document.createElement('div');
    warehouseBanner.className = 'fg-warehouse-banner';
    warehouseBanner.textContent = `📦 無制限の食材倉庫にしまったよ！（倉庫合計: ${warehouseTotal}コ）`;

    // キャラのよろこびセリフ
    const speechBox = document.createElement('div');
    speechBox.className = 'fg-speech-box';

    const speechMeta = document.createElement('div');
    speechMeta.className = 'fg-speech-meta';

    const charBadge = document.createElement('span');
    charBadge.className = 'fg-char-badge';
    charBadge.textContent = `🐹 ${voice.name}`;
    speechMeta.appendChild(charBadge);

    const speechText = document.createElement('p');
    speechText.className = 'fg-speech-text';
    speechText.textContent =
      totalCount > 0
        ? `「${voice.line}」`
        : '「つぎはポンポン飛び出す食材をタップしてみようねっ♪」';

    speechBox.append(speechMeta, speechText);

    // 獲得した食材一覧（レア・個数順に並べ替えて見やすく表示）
    const lootGrid = document.createElement('div');
    lootGrid.className = 'fg-loot-grid';

    const entries = Object.entries(resultMap)
      .filter(([, qty]) => qty > 0)
      .map(([id, qty]) => {
        const def = getIngredientById(id);
        return {
          id,
          qty,
          emoji: def?.emoji || '🧺',
          name: def?.name || id,
          isRare: def?.rarity === 'rare' || rareGatheredIds.has(id),
        };
      })
      .sort((a, b) => {
        if (a.isRare !== b.isRare) return a.isRare ? -1 : 1;
        return b.qty - a.qty;
      });

    if (entries.length === 0) {
      const emptyEl = document.createElement('div');
      emptyEl.className = 'fg-loot-empty';
      emptyEl.textContent = '今回はまだ収穫できなかったよ！もう1回チャレンジしてね🧺';
      lootGrid.appendChild(emptyEl);
    } else {
      for (const item of entries) {
        const chip = document.createElement('div');
        chip.className = item.isRare ? 'fg-loot-chip is-rare' : 'fg-loot-chip';

        const left = document.createElement('div');
        left.className = 'fg-loot-left';

        const emoji = document.createElement('span');
        emoji.className = 'fg-loot-emoji';
        emoji.setAttribute('aria-hidden', 'true');
        emoji.textContent = item.emoji;

        const name = document.createElement('span');
        name.className = 'fg-loot-name';
        name.textContent = item.isRare ? `✨ ${item.name}` : item.name;

        left.append(emoji, name);

        const qty = document.createElement('span');
        qty.className = 'fg-loot-qty';
        qty.textContent = `×${item.qty}`;

        chip.append(left, qty);
        lootGrid.appendChild(chip);
      }
    }

    // アクションボタン（主導線: 料理へ / 副導線: もう1回・もどる）
    const actions = document.createElement('div');
    actions.className = 'fg-actions';

    const cookBtn = document.createElement('button');
    cookBtn.type = 'button';
    cookBtn.className = 'fg-btn-primary';
    cookBtn.autofocus = true;
    cookBtn.textContent = '🍳 さっそく料理する！';
    cookBtn.addEventListener('click', () => {
      close();
      if (typeof onGoCook === 'function') {
        onGoCook();
      }
    });

    const secondaryRow = document.createElement('div');
    secondaryRow.className = 'fg-secondary-row';

    const retryBtn = document.createElement('button');
    retryBtn.type = 'button';
    retryBtn.className = 'fg-btn-secondary';
    retryBtn.textContent = '🧺 もう1回さがす';
    retryBtn.addEventListener('click', () => renderZonePicker());

    const backBtn = document.createElement('button');
    backBtn.type = 'button';
    backBtn.className = 'fg-btn-secondary';
    backBtn.textContent = '🏠 もどる';
    backBtn.addEventListener('click', () => close());

    secondaryRow.append(retryBtn, backBtn);
    actions.append(cookBtn, secondaryRow);

    cardEl.append(head, hero, warehouseBanner, speechBox, lootGrid, actions);
  }

  // --------------------------------------------------------------------------
  // 公開 API（open / close / isOpen）
  // --------------------------------------------------------------------------

  /**
   * 食材さがしミニゲームモーダルを開き、1タップ採集スポット選択画面を表示します。
   */
  function open() {
    if (typeof document === 'undefined') return;
    ensureDialogMounted();
    renderZonePicker();

    if (dialogEl && !dialogEl.open) {
      dialogEl.showModal();
    }
  }

  /**
   * すべてのタイマーを安全に停止し、モーダルを閉じます。
   */
  function close() {
    clearAllTimers();
    phase = 'closed';
    if (dialogEl && dialogEl.open) {
      dialogEl.close();
    }
  }

  /**
   * 食材さがしモーダルが現在開いているかどうかを返します。
   * @returns {boolean}
   */
  function isOpen() {
    return Boolean(dialogEl && dialogEl.open);
  }

  return {
    open,
    close,
    isOpen,
  };
}
