/**
 * @fileoverview モバイルファースト料理＆レシピ図鑑UIモジュール
 *
 * 【このファイルの役割】
 * 3Dひつじハムスター生活ゲームの「ごはん」体験と「レシピ図鑑」コレクションを
 * ひとまとめに提供する自己完結型のUIコンポーネントです。
 *
 * 【主な実装機能】
 * 1. 「ごはん」の2段構えモーダル（z-index: 36）
 *    - 「すぐあげる」タブ：忙しい日でもワンタップで食べられる即おやつ＋食べ方切替（ハム食い／フォーク食べ）
 *    - 「いっしょにつくる」タブ：
 *        ・無制限の食材倉庫（在庫上限なし：×5, ×128 等そのまま表示）＋「食材をさがしにいく」導線
 *        ・3スロット料理ボウル（2〜3個選択・同じ食材の重複投入可・スロットタップで外せる）
 *        ・超短い「にぎる・まぜる」ミニアクション（6〜7回の連打 or ボウル上スワイプで0%→100%）
 * 2. 可愛い2D SVG完成品カードポップアップ（z-index: 38）
 *    - `renderDishCardSVG` による豪華な2D料理カード表示
 *    - NEW図鑑登録・大好物・激おこ一発仲直り・ユニーク珍料理バッジと回復量表示
 *    - 「たべさせる！」（3Dハムスター実食へ）＋「もう一品つくる」導線
 * 3. 「📖 レシピ図鑑」モーダル（z-index: 36）
 *    - 発見済み X / Y 種・達成率プログレスバー
 *    - 発見済みは2D SVGミニカード＋つくった回数＋大好物スター、未発見は「？？？」シルエット＋ヒント表示
 *
 * 【設計方針】
 * - ブラウザ標準ESモジュール（外部ライブラリ不要）
 * - ネイティブ `<dialog>` 要素（`showModal()` / `closedby="any"` / Safari向けフォールバック）を採用し、
 *   アクセシビリティ・フォーカス管理・Esc閉じ・背面スクロール防止を標準機能で実現
 * - 既存の昼／夜テーマ（`body.night-ui` と CSS変数 `--surface-solid`, `--fg` 等）に完全調和
 * - スタイルは `<style id="cooking-ui-styles">` として自動注入（二重注入防止）
 */

import {
  INGREDIENTS,
  RECIPES,
  evaluateCooking,
  renderDishCardSVG,
  getIngredientById,
} from '../data/recipes.js';

// ============================================================================
// 定数定義（バランス・UI設定）
// ============================================================================

/** 自動注入する `<style>` タグのID（二重注入防止用） */
const STYLE_ELEMENT_ID = 'cooking-ui-styles';

/** 料理ボウルに入れられる食材の最小・最大個数 */
const MIN_BOWL_SLOTS = 2;
const MAX_BOWL_SLOTS = 3;

/** 「にぎる・まぜる」ミニアクションの必要ステップ数（6〜7回のテンポ設計） */
const MIX_TARGET_STEPS = 7;

/** ボウル上をスワイプした際、1ステップ分とみなす移動距離（px） */
const SWIPE_STEP_DISTANCE_PX = 34;

/** スワイプ連打が1フレームで完了してしまわないようにする最小間隔（ms） */
const SWIPE_STEP_COOLDOWN_MS = 105;

/** 100%到達後に完成カードを開くまでの余韻時間（ms） */
const MIX_COMPLETE_DELAY_MS = 280;

/** まぜまぜ進行中に切り替わるリズム掛け声 */
const MIX_CHEER_MESSAGES = [
  'ボウルを連打 or なぞって まぜよう！',
  'トントン・まぜまぜ！いい調子♪',
  'ぎゅっぎゅっ！おいしくな〜れ！',
  'ふわっと幸せな香りしてきた〜✨',
  'いい感じ！もうちょっとまぜて！',
  'あとすこしっ！キラキラしてきた🌟',
  'さいごのひと仕上げっ！🍳',
  '✨ かんせいーーっ！！ 🎉',
];

/** まぜまぜ時に舞い上がる基本キラキラ絵文字 */
const MIX_SPARKLE_EMOJIS = ['✨', '🌟', '💫', '🫧', '💛'];

// ============================================================================
// スコープ付きCSS定義（昼・夜グラスモーフィズム＆モバイル最適化）
// ============================================================================

const COOKING_UI_CSS = `
/* --------------------------------------------------------------------------
 * 料理＆レシピ図鑑 共通ネイティブ <dialog> ベース
 * ※ display は [open] 時のみ指定し、閉状態のネイティブ非表示を壊さない
 * -------------------------------------------------------------------------- */
dialog.ck-dialog {
  margin: auto;
  padding: 0;
  border: none;
  background: transparent;
  color: var(--fg, #2c241d);
  width: min(448px, calc(100vw - 20px));
  max-width: min(448px, calc(100vw - 20px));
  max-height: calc(100dvh - max(18px, env(safe-area-inset-top)) - max(18px, env(safe-area-inset-bottom)));
  overflow: visible;
  font-family: -apple-system, BlinkMacSystemFont, "Hiragino Maru Gothic ProN", "Hiragino Sans", "Noto Sans JP", sans-serif;
}

/* モーダル階層指定：通常モーダル z-index: 36 / 完成品カード z-index: 38 */
dialog.ck-food-dialog,
dialog.ck-book-dialog {
  z-index: 36;
}
dialog.ck-result-dialog {
  z-index: 38;
  width: min(404px, calc(100vw - 24px));
  max-width: min(404px, calc(100vw - 24px));
}

/* モーダル表示中の背面ページスクロール防止（dialog + ::backdrop 両方必須） */
dialog.ck-dialog:modal {
  overscroll-behavior: contain;
}
dialog.ck-dialog::backdrop {
  background: rgba(24, 18, 14, 0.56);
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
  overflow: hidden;
  overscroll-behavior: contain;
}
dialog.ck-result-dialog::backdrop {
  background: rgba(18, 13, 10, 0.68);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
}

dialog.ck-dialog[open] {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  justify-content: center;
  animation: ckDialogIn 220ms cubic-bezier(0.22, 1, 0.36, 1);
}
dialog.ck-result-dialog[open] {
  animation: ckResultPop 300ms cubic-bezier(0.18, 1.24, 0.32, 1);
}

@keyframes ckDialogIn {
  from { opacity: 0; transform: translateY(16px) scale(0.96); }
  to   { opacity: 1; transform: translateY(0) scale(1); }
}
@keyframes ckResultPop {
  0%   { opacity: 0; transform: translateY(22px) scale(0.86); }
  65%  { opacity: 1; transform: translateY(-3px) scale(1.02); }
  100% { opacity: 1; transform: translateY(0) scale(1); }
}

/* フォーカスリング（キーボード操作時の視認性を担保） */
dialog.ck-dialog :where(button, [tabindex]):focus-visible {
  outline: 3px solid var(--accent, #2f7048);
  outline-offset: 2px;
}

/* --------------------------------------------------------------------------
 * メインモーダルカード外枠（角丸グラスモーフィズム）
 * -------------------------------------------------------------------------- */
.ck-card {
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
body.night-ui .ck-card {
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.62);
}

/* ヘッダー */
.ck-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 12px 14px 10px 16px;
  border-bottom: 1px solid var(--border, rgba(74, 56, 40, 0.12));
  background: var(--surface, rgba(255, 252, 246, 0.88));
  flex-shrink: 0;
}
.ck-title-group {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.ck-title {
  margin: 0;
  font-size: 16px;
  font-weight: 800;
  line-height: 1.25;
  color: var(--fg, #2c241d);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.ck-coin-chip {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 3px 9px;
  border-radius: 999px;
  background: var(--accent-soft, #e3f2e8);
  color: var(--accent, #2f7048);
  font-size: 11.5px;
  font-weight: 800;
  white-space: nowrap;
  flex-shrink: 0;
}
.ck-close-btn {
  min-width: 44px;
  min-height: 44px;
  padding: 0 12px;
  border: 1px solid var(--border, rgba(74, 56, 40, 0.14));
  border-radius: 999px;
  background: rgba(128, 110, 92, 0.08);
  color: var(--fg, #2c241d);
  font: inherit;
  font-size: 13px;
  font-weight: 800;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  touch-action: manipulation;
  transition: transform 100ms ease, background-color 140ms ease;
}
body.night-ui .ck-close-btn {
  background: rgba(255, 255, 255, 0.09);
}
.ck-close-btn:active {
  transform: scale(0.93);
}

/* --------------------------------------------------------------------------
 * 2段構えモード切替タブバー（すぐあげる ／ いっしょにつくる）
 * -------------------------------------------------------------------------- */
.ck-tabs {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
  padding: 10px 14px 8px;
  background: var(--surface-solid, #fffdf9);
  flex-shrink: 0;
}
.ck-tab-btn {
  min-height: 44px;
  padding: 6px 10px;
  border-radius: 14px;
  border: 1px solid var(--border, rgba(74, 56, 40, 0.14));
  background: rgba(128, 110, 92, 0.06);
  color: var(--muted, #76685b);
  font: inherit;
  font-size: 13px;
  font-weight: 800;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  touch-action: manipulation;
  transition: background-color 150ms ease, color 150ms ease, transform 100ms ease, border-color 150ms ease;
}
body.night-ui .ck-tab-btn {
  background: rgba(255, 255, 255, 0.06);
}
.ck-tab-btn:active:not(:disabled) {
  transform: scale(0.96);
}
.ck-tab-btn[aria-selected="true"] {
  background: var(--accent, #2f7048);
  color: var(--accent-fg, #ffffff);
  border-color: transparent;
  box-shadow: 0 4px 12px rgba(47, 112, 72, 0.24);
}
.ck-tab-btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

/* モーダル本文スクロール領域 */
.ck-body {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
  padding: 6px 14px calc(14px + env(safe-area-inset-bottom, 0px) * 0.45);
  display: flex;
  flex-direction: column;
  gap: 11px;
}

/* モーダルフッター（セーフエリア対応） */
.ck-footer {
  flex-shrink: 0;
  padding: 10px 14px calc(12px + env(safe-area-inset-bottom, 0px) * 0.55);
  border-top: 1px solid var(--border, rgba(74, 56, 40, 0.12));
  background: var(--surface, rgba(255, 252, 246, 0.90));
  display: flex;
  align-items: center;
  gap: 8px;
}

/* インライン状態フィードバック（エラーや案内用ライブリージョン） */
.ck-notice {
  min-height: 0;
  padding: 8px 12px;
  border-radius: 12px;
  font-size: 12px;
  font-weight: 700;
  line-height: 1.4;
  background: rgba(226, 155, 36, 0.14);
  color: var(--fg, #2c241d);
  border: 1px solid rgba(226, 155, 36, 0.36);
  display: flex;
  align-items: center;
  gap: 6px;
}
.ck-notice.is-hidden {
  display: none;
}

/* --------------------------------------------------------------------------
 * タブ1：すぐあげる（食べ方切替・おやつ2列グリッド・フッターショートカット）
 * -------------------------------------------------------------------------- */
.ck-section-label {
  margin: 0;
  font-size: 11.5px;
  font-weight: 800;
  color: var(--muted, #76685b);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.ck-eat-style-group {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 7px;
}
.ck-seg-btn {
  min-height: 44px;
  padding: 8px 10px;
  border-radius: 13px;
  border: 1.5px solid var(--border, rgba(74, 56, 40, 0.14));
  background: transparent;
  color: var(--fg, #2c241d);
  font: inherit;
  font-size: 12.5px;
  font-weight: 800;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  touch-action: manipulation;
  transition: transform 100ms ease, background-color 140ms ease, border-color 140ms ease, color 140ms ease;
}
.ck-seg-btn:active {
  transform: scale(0.96);
}
.ck-seg-btn.active {
  background: var(--accent-soft, #e3f2e8);
  border-color: var(--accent, #2f7048);
  color: var(--accent, #2f7048);
}

.ck-treat-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 8px;
}
.ck-treat-card {
  min-height: 74px;
  padding: 10px 10px;
  border-radius: 16px;
  border: 1px solid var(--border, rgba(74, 56, 40, 0.14));
  background: rgba(255, 255, 255, 0.56);
  color: var(--fg, #2c241d);
  font: inherit;
  text-align: left;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 9px;
  touch-action: manipulation;
  transition: transform 100ms ease, border-color 140ms ease, background-color 140ms ease, box-shadow 140ms ease;
}
body.night-ui .ck-treat-card {
  background: rgba(255, 255, 255, 0.06);
}
.ck-treat-card:active {
  transform: scale(0.96);
}
.ck-treat-card:hover {
  border-color: var(--accent, #2f7048);
}
.ck-treat-card.is-unaffordable {
  opacity: 0.66;
}
.ck-treat-emoji {
  font-size: 28px;
  line-height: 1;
  flex-shrink: 0;
}
.ck-treat-info {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.ck-treat-name {
  font-size: 13px;
  font-weight: 800;
  line-height: 1.25;
  color: var(--fg, #2c241d);
}
.ck-treat-desc {
  font-size: 10.5px;
  font-weight: 600;
  line-height: 1.3;
  color: var(--muted, #76685b);
}
.ck-treat-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  margin-top: 2px;
  font-size: 10px;
  font-weight: 800;
  color: var(--accent, #2f7048);
}
.ck-treat-cost-warn {
  color: var(--pink, #e25d76);
}

.ck-pill-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  width: 100%;
}
.ck-shortcut-pill {
  min-height: 44px;
  padding: 8px 12px;
  border-radius: 999px;
  border: 1px solid var(--border, rgba(74, 56, 40, 0.14));
  background: var(--accent-soft, #e3f2e8);
  color: var(--fg, #2c241d);
  font: inherit;
  font-size: 12.5px;
  font-weight: 800;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  touch-action: manipulation;
  transition: transform 100ms ease, filter 140ms ease;
}
.ck-shortcut-pill.is-warm {
  background: linear-gradient(135deg, rgba(244, 179, 68, 0.24), rgba(226, 93, 118, 0.16));
  border-color: rgba(226, 155, 36, 0.36);
}
.ck-shortcut-pill:active {
  transform: scale(0.96);
}

/* --------------------------------------------------------------------------
 * タブ2：いっしょにつくる（無制限食材倉庫・3スロットボウル・まぜまぜ）
 * -------------------------------------------------------------------------- */
.ck-pantry-topbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 9px 11px;
  border-radius: 16px;
  background: var(--accent-soft, #e3f2e8);
  border: 1px solid var(--border, rgba(74, 56, 40, 0.10));
}
.ck-pantry-summary {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}
.ck-pantry-heading {
  font-size: 12.5px;
  font-weight: 800;
  color: var(--fg, #2c241d);
  line-height: 1.3;
}
.ck-pantry-sub {
  font-size: 10.5px;
  font-weight: 700;
  color: var(--muted, #76685b);
}
.ck-forage-btn {
  min-height: 44px;
  padding: 8px 13px;
  border: none;
  border-radius: 999px;
  background: linear-gradient(135deg, #e79d2d, #e25d76);
  color: #ffffff;
  font: inherit;
  font-size: 12.5px;
  font-weight: 800;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  box-shadow: 0 4px 14px rgba(226, 93, 118, 0.28);
  white-space: nowrap;
  touch-action: manipulation;
  transition: transform 100ms ease, filter 120ms ease;
}
.ck-forage-btn:active {
  transform: scale(0.95);
}
.ck-forage-btn.ck-pulse {
  animation: ckForagePulse 520ms ease;
}
@keyframes ckForagePulse {
  0%, 100% { transform: scale(1); }
  40%      { transform: scale(1.07); }
  70%      { transform: scale(0.98); }
}

/* 3スロット料理ボウルカード */
.ck-bowl-box {
  padding: 11px 12px;
  border-radius: 18px;
  background: rgba(255, 249, 238, 0.84);
  border: 1.5px solid var(--border, rgba(74, 56, 40, 0.14));
  display: flex;
  flex-direction: column;
  gap: 9px;
}
body.night-ui .ck-bowl-box {
  background: rgba(255, 255, 255, 0.05);
}
.ck-bowl-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.ck-bowl-title {
  font-size: 12px;
  font-weight: 800;
  color: var(--fg, #2c241d);
}
.ck-clear-btn {
  min-height: 32px;
  padding: 4px 10px;
  border-radius: 999px;
  border: 1px solid var(--border, rgba(74, 56, 40, 0.16));
  background: transparent;
  color: var(--muted, #76685b);
  font: inherit;
  font-size: 11px;
  font-weight: 800;
  cursor: pointer;
  touch-action: manipulation;
}
.ck-clear-btn:active {
  transform: scale(0.94);
}

.ck-slots-row {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
}
.ck-slot-plus {
  font-size: 16px;
  font-weight: 900;
  color: var(--muted, #76685b);
  opacity: 0.65;
  flex-shrink: 0;
}
.ck-slot-btn {
  position: relative;
  flex: 1 1 0;
  max-width: 108px;
  min-height: 68px;
  padding: 6px 4px;
  border-radius: 16px;
  border: 2px dashed var(--border, rgba(74, 56, 40, 0.24));
  background: rgba(255, 255, 255, 0.56);
  color: var(--muted, #76685b);
  font: inherit;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  touch-action: manipulation;
  transition: transform 110ms ease, border-color 140ms ease, background-color 140ms ease;
}
body.night-ui .ck-slot-btn {
  background: rgba(255, 255, 255, 0.05);
}
.ck-slot-btn.is-filled {
  border-style: solid;
  border-color: var(--accent, #2f7048);
  background: var(--surface-solid, #fffdf9);
  color: var(--fg, #2c241d);
  box-shadow: 0 4px 12px rgba(47, 112, 72, 0.14);
}
.ck-slot-btn.is-filled:active {
  transform: scale(0.93);
}
.ck-slot-q {
  font-size: 20px;
  font-weight: 900;
  opacity: 0.55;
}
.ck-slot-emoji {
  font-size: 26px;
  line-height: 1.05;
}
.ck-slot-name {
  font-size: 10px;
  font-weight: 800;
  line-height: 1.15;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ck-slot-remove {
  position: absolute;
  top: -6px;
  right: -6px;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: var(--pink, #e25d76);
  color: #ffffff;
  font-size: 11px;
  font-weight: 900;
  line-height: 20px;
  text-align: center;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.22);
}
.ck-bowl-hint {
  margin: 0;
  text-align: center;
  font-size: 11px;
  font-weight: 700;
  color: var(--muted, #76685b);
}

/* 「にぎってつくる！」アクションボタン */
.ck-cook-cta {
  width: 100%;
  min-height: 48px;
  padding: 10px 14px;
  border: none;
  border-radius: 15px;
  background: linear-gradient(135deg, #2f7048, #4ca36d);
  color: #ffffff;
  font: inherit;
  font-size: 14px;
  font-weight: 800;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  box-shadow: 0 6px 18px rgba(47, 112, 72, 0.28);
  touch-action: manipulation;
  transition: transform 110ms ease, opacity 140ms ease, filter 140ms ease;
}
.ck-cook-cta:active:not(:disabled) {
  transform: scale(0.97);
}
.ck-cook-cta:disabled {
  background: rgba(128, 110, 92, 0.24);
  color: var(--muted, #76685b);
  box-shadow: none;
  cursor: not-allowed;
}
body.night-ui .ck-cook-cta:disabled {
  background: rgba(255, 255, 255, 0.12);
}

/* 12食材グリッド（スクロール可能・無制限在庫バッジ） */
.ck-pantry-scroll {
  max-height: min(30dvh, 232px);
  overflow-y: auto;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
  padding: 2px 1px 4px;
}
.ck-ing-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 7px;
}
.ck-ing-tile {
  position: relative;
  min-height: 76px;
  padding: 16px 5px 7px;
  border-radius: 14px;
  border: 1.5px solid var(--border, rgba(74, 56, 40, 0.14));
  background: rgba(255, 255, 255, 0.62);
  color: var(--fg, #2c241d);
  font: inherit;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
  touch-action: manipulation;
  transition: transform 100ms ease, border-color 130ms ease, background-color 130ms ease, opacity 130ms ease;
}
body.night-ui .ck-ing-tile {
  background: rgba(255, 255, 255, 0.06);
}
.ck-ing-tile:active {
  transform: scale(0.95);
}
.ck-ing-tile.is-picked {
  border-color: var(--accent, #2f7048);
  background: var(--accent-soft, #e3f2e8);
}
.ck-ing-tile.is-empty {
  opacity: 0.44;
  filter: grayscale(0.35);
}
.ck-ing-tile.is-maxed {
  opacity: 0.72;
}
.ck-ing-stock {
  position: absolute;
  top: 5px;
  right: 5px;
  padding: 1px 6px;
  border-radius: 999px;
  background: rgba(44, 36, 29, 0.09);
  color: var(--fg, #2c241d);
  font-size: 10px;
  font-weight: 800;
  line-height: 1.35;
}
body.night-ui .ck-ing-stock {
  background: rgba(255, 255, 255, 0.15);
}
.ck-ing-tile.is-empty .ck-ing-stock {
  background: rgba(226, 93, 118, 0.16);
  color: var(--pink, #e25d76);
}
.ck-ing-used {
  position: absolute;
  top: 5px;
  left: 5px;
  padding: 1px 5px;
  border-radius: 999px;
  background: var(--accent, #2f7048);
  color: var(--accent-fg, #ffffff);
  font-size: 9.5px;
  font-weight: 800;
  line-height: 1.35;
}
.ck-ing-emoji {
  font-size: 26px;
  line-height: 1.05;
}
.ck-ing-name {
  font-size: 10.5px;
  font-weight: 800;
  line-height: 1.2;
  text-align: center;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* --------------------------------------------------------------------------
 * 超短い「にぎる・まぜる」ミニアクションステージ
 * -------------------------------------------------------------------------- */
.ck-mix-card {
  position: relative;
  padding: 14px 12px 16px;
  border-radius: 20px;
  background: linear-gradient(180deg, rgba(255, 245, 224, 0.86), rgba(255, 252, 245, 0.94));
  border: 1.5px solid rgba(226, 155, 36, 0.34);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  overflow: hidden;
}
body.night-ui .ck-mix-card {
  background: linear-gradient(180deg, rgba(64, 52, 34, 0.50), rgba(34, 40, 62, 0.65));
  border-color: rgba(242, 189, 86, 0.34);
}
.ck-mix-ing-pills {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 6px;
}
.ck-mini-pill {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 4px 9px;
  border-radius: 999px;
  background: var(--surface-solid, #fffdf9);
  border: 1px solid var(--border, rgba(74, 56, 40, 0.14));
  font-size: 11px;
  font-weight: 800;
  color: var(--fg, #2c241d);
}

/* タップ＆スワイプ専用のインタラクティブボウル領域（ここだけ touch-action: none） */
.ck-mix-stage {
  position: relative;
  width: 100%;
  min-height: 176px;
  border-radius: 20px;
  background: radial-gradient(circle at 50% 56%, rgba(255, 229, 174, 0.45), rgba(255, 255, 255, 0.12) 70%);
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  touch-action: none;
  cursor: pointer;
}
body.night-ui .ck-mix-stage {
  background: radial-gradient(circle at 50% 56%, rgba(244, 193, 94, 0.22), rgba(255, 255, 255, 0.03) 70%);
}
.ck-mix-bowl-btn {
  position: relative;
  width: 144px;
  height: 144px;
  border-radius: 50%;
  border: 3px solid rgba(226, 155, 36, 0.55);
  background: radial-gradient(circle at 35% 28%, #ffffff 0%, #fff6e1 72%, #f5dfb0 100%);
  box-shadow: 0 12px 28px rgba(176, 118, 28, 0.24), inset 0 3px 8px rgba(255, 255, 255, 0.9);
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 0;
  touch-action: none;
  transition: transform 90ms ease;
}
body.night-ui .ck-mix-bowl-btn {
  background: radial-gradient(circle at 35% 28%, #3c4362 0%, #2b314b 75%, #20253a 100%);
  box-shadow: 0 12px 30px rgba(0, 0, 0, 0.42), inset 0 2px 6px rgba(255, 255, 255, 0.12);
}
.ck-mix-bowl-btn.is-squishing {
  animation: ckBowlSquish 230ms cubic-bezier(0.22, 1.32, 0.36, 1);
}
@keyframes ckBowlSquish {
  0%   { transform: scale(1, 1) rotate(0deg); }
  30%  { transform: scale(1.16, 0.84) rotate(var(--ck-tilt, -7deg)); }
  65%  { transform: scale(0.94, 1.09) rotate(calc(var(--ck-tilt, -7deg) * -0.5)); }
  100% { transform: scale(1, 1) rotate(0deg); }
}
.ck-mix-floating-ings {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 2px;
  font-size: 22px;
  line-height: 1;
  margin-bottom: -6px;
  animation: ckIngBob 900ms ease-in-out infinite alternate;
  pointer-events: none;
}
@keyframes ckIngBob {
  from { transform: translateY(0); }
  to   { transform: translateY(-5px); }
}
.ck-mix-bowl-ico {
  font-size: 56px;
  line-height: 1;
  filter: drop-shadow(0 4px 8px rgba(80, 48, 12, 0.22));
  pointer-events: none;
}

/* まぜまぜ飛び出しパーティクル層 */
.ck-mix-fx-layer {
  position: absolute;
  inset: 0;
  pointer-events: none;
  overflow: hidden;
}
.ck-mix-spark {
  position: absolute;
  font-size: 22px;
  line-height: 1;
  pointer-events: none;
  animation: ckSparkFloat 660ms cubic-bezier(0.16, 1, 0.3, 1) forwards;
}
@keyframes ckSparkFloat {
  0%   { opacity: 0; transform: translate(-50%, -50%) scale(0.45); }
  20%  { opacity: 1; transform: translate(calc(-50% + var(--ck-dx, 0px) * 0.35), calc(-50% - 16px)) scale(1.18); }
  100% { opacity: 0; transform: translate(calc(-50% + var(--ck-dx, 0px)), calc(-50% - 76px)) scale(0.82); }
}

.ck-mix-progress-wrap {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.ck-mix-progress-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12.5px;
  font-weight: 800;
  color: var(--fg, #2c241d);
}
.ck-progress-track {
  width: 100%;
  height: 12px;
  border-radius: 999px;
  background: var(--border, rgba(74, 56, 40, 0.14));
  overflow: hidden;
}
.ck-progress-fill {
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, #f2aa36, #e25d76, #5bbf83);
  transition: width 160ms cubic-bezier(0.22, 1, 0.36, 1);
}
.ck-mix-sub {
  margin: 0;
  font-size: 11.5px;
  font-weight: 700;
  color: var(--muted, #76685b);
  text-align: center;
}

/* --------------------------------------------------------------------------
 * 完成品2D SVGカードポップアップ（z-index: 38）
 * -------------------------------------------------------------------------- */
.ck-result-card {
  position: relative;
  display: flex;
  flex-direction: column;
  width: 100%;
  max-height: calc(100dvh - max(22px, env(safe-area-inset-top)) - max(22px, env(safe-area-inset-bottom)));
  overflow-y: auto;
  overscroll-behavior: contain;
  border-radius: 26px;
  background: var(--surface-solid, #fffdf9);
  border: 2px solid rgba(235, 180, 68, 0.50);
  box-shadow: 0 24px 64px rgba(20, 12, 6, 0.44);
  padding: 14px 16px calc(16px + env(safe-area-inset-bottom, 0px) * 0.45);
  gap: 11px;
  text-align: center;
}
.ck-result-banner {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  align-self: center;
  padding: 5px 14px;
  border-radius: 999px;
  background: linear-gradient(135deg, rgba(242, 178, 56, 0.24), rgba(226, 93, 118, 0.20));
  color: var(--fg, #2c241d);
  font-size: 12.5px;
  font-weight: 900;
  letter-spacing: 0.02em;
}
.ck-result-svg-frame {
  width: 100%;
  max-width: 268px;
  margin: 0 auto;
  border-radius: 20px;
  overflow: visible;
  filter: drop-shadow(0 10px 22px rgba(64, 42, 18, 0.18));
}
.ck-result-svg-frame svg {
  display: block;
  width: 100%;
  height: auto;
}
.ck-badge-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 6px;
}
.ck-badge {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 900;
  line-height: 1.25;
}
.ck-badge-new {
  background: linear-gradient(135deg, #2f7048, #50aa74);
  color: #ffffff;
}
.ck-badge-fav {
  background: linear-gradient(135deg, #e25d76, #f28aa0);
  color: #ffffff;
}
.ck-badge-reconcile {
  background: linear-gradient(135deg, #e79d2d, #f0c04a);
  color: #2f200a;
}
.ck-badge-mystery {
  background: linear-gradient(135deg, #7f59c9, #b27be8);
  color: #ffffff;
}
.ck-result-title {
  margin: 0;
  font-size: 19px;
  font-weight: 900;
  line-height: 1.25;
  color: var(--fg, #2c241d);
}
.ck-result-desc {
  margin: 0;
  font-size: 12.5px;
  font-weight: 600;
  line-height: 1.5;
  color: var(--muted, #76685b);
}
.ck-stats-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 7px;
}
.ck-stat-pill {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 5px 11px;
  border-radius: 999px;
  background: var(--accent-soft, #e3f2e8);
  color: var(--fg, #2c241d);
  font-size: 12px;
  font-weight: 800;
}
.ck-reconcile-note {
  margin: 0;
  padding: 7px 11px;
  border-radius: 12px;
  background: rgba(231, 157, 45, 0.16);
  border: 1px solid rgba(231, 157, 45, 0.36);
  font-size: 11.5px;
  font-weight: 800;
  color: var(--fg, #2c241d);
}
.ck-result-actions {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 2px;
}
.ck-btn-feed-now {
  width: 100%;
  min-height: 50px;
  padding: 10px 16px;
  border: none;
  border-radius: 16px;
  background: linear-gradient(135deg, #e25d76, #ef8b4b);
  color: #ffffff;
  font: inherit;
  font-size: 15.5px;
  font-weight: 900;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  box-shadow: 0 7px 20px rgba(226, 93, 118, 0.34);
  touch-action: manipulation;
  transition: transform 100ms ease, filter 120ms ease;
}
.ck-btn-feed-now:active {
  transform: scale(0.97);
}
.ck-btn-cook-more {
  width: 100%;
  min-height: 44px;
  padding: 8px 14px;
  border-radius: 14px;
  border: 1px solid var(--border, rgba(74, 56, 40, 0.16));
  background: transparent;
  color: var(--fg, #2c241d);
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
.ck-btn-cook-more:active {
  transform: scale(0.97);
}

/* --------------------------------------------------------------------------
 * 📖 レシピ図鑑モーダル（z-index: 36）
 * -------------------------------------------------------------------------- */
.ck-book-progress {
  padding: 10px 12px;
  border-radius: 16px;
  background: var(--accent-soft, #e3f2e8);
  border: 1px solid var(--border, rgba(74, 56, 40, 0.10));
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.ck-book-progress-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 13px;
  font-weight: 800;
  color: var(--fg, #2c241d);
}
.ck-book-pct {
  padding: 2px 9px;
  border-radius: 999px;
  background: var(--accent, #2f7048);
  color: var(--accent-fg, #ffffff);
  font-size: 11px;
  font-weight: 900;
}
.ck-book-legend {
  font-size: 10.5px;
  font-weight: 700;
  color: var(--muted, #76685b);
}

.ck-book-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 9px;
}
.ck-recipe-card {
  position: relative;
  border-radius: 16px;
  border: 1px solid var(--border, rgba(74, 56, 40, 0.14));
  background: rgba(255, 255, 255, 0.66);
  padding: 9px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  overflow: hidden;
}
body.night-ui .ck-recipe-card {
  background: rgba(255, 255, 255, 0.06);
}
.ck-recipe-card.is-favorite {
  border-color: rgba(226, 93, 118, 0.42);
}
.ck-recipe-card.is-locked {
  background: rgba(128, 112, 96, 0.07);
  border-style: dashed;
}
body.night-ui .ck-recipe-card.is-locked {
  background: rgba(255, 255, 255, 0.03);
}

.ck-recipe-svg-wrap {
  position: relative;
  width: 100%;
  border-radius: 12px;
  overflow: hidden;
  background: transparent;
}
.ck-recipe-svg-wrap svg {
  display: block;
  width: 100%;
  height: auto;
}
.ck-recipe-fav-star {
  position: absolute;
  top: 8px;
  right: 8px;
  z-index: 2;
  padding: 2px 7px;
  border-radius: 999px;
  background: linear-gradient(135deg, #e25d76, #f29457);
  color: #ffffff;
  font-size: 9.5px;
  font-weight: 900;
  box-shadow: 0 2px 8px rgba(226, 93, 118, 0.34);
}
.ck-recipe-silhouette {
  width: 100%;
  aspect-ratio: 220 / 150;
  border-radius: 12px;
  background: repeating-linear-gradient(
    -45deg,
    rgba(128, 110, 92, 0.08),
    rgba(128, 110, 92, 0.08) 8px,
    rgba(128, 110, 92, 0.14) 8px,
    rgba(128, 110, 92, 0.14) 16px
  );
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
  color: var(--muted, #76685b);
}
.ck-silhouette-q {
  font-size: 28px;
  line-height: 1;
}
.ck-silhouette-lbl {
  font-size: 11px;
  font-weight: 900;
  letter-spacing: 0.08em;
}
.ck-recipe-name {
  margin: 0;
  font-size: 12.5px;
  font-weight: 800;
  line-height: 1.3;
  color: var(--fg, #2c241d);
}
.ck-recipe-count {
  font-size: 10.5px;
  font-weight: 700;
  color: var(--muted, #76685b);
}
.ck-recipe-stats {
  font-size: 10.5px;
  font-weight: 800;
  color: var(--accent, #2f7048);
}
.ck-recipe-ings {
  display: flex;
  flex-wrap: wrap;
  gap: 3px;
  font-size: 12px;
  line-height: 1;
}
.ck-recipe-hint {
  margin: 0;
  padding: 6px 7px;
  border-radius: 9px;
  background: var(--surface-solid, #fffdf9);
  border: 1px solid var(--border, rgba(74, 56, 40, 0.10));
  font-size: 10.5px;
  font-weight: 700;
  line-height: 1.4;
  color: var(--muted, #76685b);
}
.ck-book-cta {
  width: 100%;
  min-height: 46px;
  padding: 9px 14px;
  border: none;
  border-radius: 14px;
  background: var(--accent, #2f7048);
  color: var(--accent-fg, #ffffff);
  font: inherit;
  font-size: 13.5px;
  font-weight: 800;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  touch-action: manipulation;
  transition: transform 100ms ease;
}
.ck-book-cta:active {
  transform: scale(0.97);
}

/* モーション軽減設定（prefers-reduced-motion）への配慮 */
@media (prefers-reduced-motion: reduce) {
  dialog.ck-dialog[open],
  dialog.ck-result-dialog[open],
  .ck-mix-bowl-btn.is-squishing,
  .ck-mix-floating-ings,
  .ck-mix-spark,
  .ck-forage-btn.ck-pulse {
    animation: none !important;
    transition: none !important;
  }
}
`;

// ============================================================================
// 汎用ヘルパー関数
// ============================================================================

/**
 * HTMLテンプレートへ安全に文字列を埋め込むためのエスケープ処理。
 *
 * @param {unknown} value エスケープ対象の値
 * @returns {string} エスケープ済み文字列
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
 * スコープ付きCSSを `<head>` へ一度だけ注入します。
 */
function ensureStylesInjected() {
  if (typeof document === 'undefined') return;
  if (document.getElementById(STYLE_ELEMENT_ID)) return;
  const styleEl = document.createElement('style');
  styleEl.id = STYLE_ELEMENT_ID;
  styleEl.textContent = COOKING_UI_CSS;
  document.head.appendChild(styleEl);
}

/**
 * 状態オブジェクトから無制限食材倉庫のマップを安全に取り出します。
 *
 * @param {Record<string, any>} st ゲーム状態
 * @returns {Record<string, number>} 食材ID -> 在庫数マップ
 */
function getPantryMap(st) {
  return st && st.pantry && typeof st.pantry === 'object' ? st.pantry : {};
}

/**
 * 指定食材の在庫数を非負整数として取得します（上限カットなし）。
 *
 * @param {Record<string, number>} pantry 食材倉庫マップ
 * @param {string} ingredientId 食材ID
 * @returns {number} 正確な在庫数
 */
function getIngredientStock(pantry, ingredientId) {
  const raw = Number(pantry[ingredientId]);
  if (!Number.isFinite(raw) || raw <= 0) return 0;
  return Math.floor(raw);
}

/**
 * 食材倉庫内の合計個数を算出します。
 *
 * @param {Record<string, number>} pantry 食材倉庫マップ
 * @returns {number} 倉庫内の全食材合計数
 */
function getTotalPantryCount(pantry) {
  let total = 0;
  for (const key of Object.keys(pantry)) {
    total += getIngredientStock(pantry, key);
  }
  return total;
}

/**
 * 発見済みレシピIDを `Set` に正規化します（配列・Set両対応）。
 *
 * @param {Record<string, any>} st ゲーム状態
 * @returns {Set<string>} 発見済みレシピIDの集合
 */
function getDiscoveredSet(st) {
  const src = st?.discoveredRecipes;
  if (src instanceof Set) return new Set(src);
  if (Array.isArray(src)) return new Set(src);
  return new Set();
}

/**
 * レシピの調理回数を非負整数で取得します。
 *
 * @param {Record<string, any>} st ゲーム状態
 * @param {string} recipeId レシピID
 * @returns {number} つくった回数
 */
function getRecipeMadeCount(st, recipeId) {
  const raw = Number(st?.recipeCounts?.[recipeId]);
  if (!Number.isFinite(raw) || raw <= 0) return 0;
  return Math.floor(raw);
}

/**
 * `renderDishCardSVG` の返却値（SVG文字列またはDOMノード）を安全にコンテナへ描画します。
 *
 * @param {HTMLElement | null} container 描画先コンテナ
 * @param {string | Node | null | undefined} svgResult `renderDishCardSVG` の戻り値
 */
function mountSvgContent(container, svgResult) {
  if (!container) return;
  container.textContent = '';
  if (typeof svgResult === 'string') {
    container.innerHTML = svgResult;
  } else if (typeof Node !== 'undefined' && svgResult instanceof Node) {
    container.appendChild(svgResult);
  }
}

/**
 * `<dialog>` を安全にモーダル表示します（`showModal` 未実装環境へのフォールバック込み）。
 *
 * @param {HTMLDialogElement} dialog 対象のダイアログ要素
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
 * @param {HTMLDialogElement} dialog 対象のダイアログ要素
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
 * `<dialog closedby="any">` に対応していないブラウザ（Safari等）向けに、
 * 背景クリックによるライトディスミスのフォールバックを付与します。
 * ※ テキスト選択ドラッグ等で誤閉じしないよう pointerdown & pointerup の両方が外側の場合のみ閉じます。
 *
 * @param {HTMLDialogElement} dialog 対象ダイアログ
 * @param {string} cardSelector 内側カードのCSSセレクタ
 * @param {() => boolean} canDismiss 現在ライトディスミスを許可するか判定するコールバック
 * @param {() => void} onDismiss 閉じる実行コールバック
 */
function attachLightDismissSupport(dialog, cardSelector, canDismiss, onDismiss) {
  // 標準の閉イベント時に returnValue をリセットし、次回への値漏れを防止
  dialog.addEventListener('close', () => {
    dialog.returnValue = '';
  });

  // まぜまぜ中など閉じを禁止したい局面では Esc / 戻るジェスチャによる cancel をガード
  dialog.addEventListener('cancel', (event) => {
    if (!canDismiss()) {
      event.preventDefault();
    }
  });

  // Safari 等で `closedBy` 未サポートの場合のみ座標ベースの背景タップ検知を追加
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
      if (pressedOutside && isOutsideCard(event) && dialog.open && canDismiss()) {
        onDismiss();
      }
      pressedOutside = false;
    });
  }
}

/**
 * `evaluateCooking` の戻り値を、`onDishCompleted` 契約に完全準拠した構造へ正規化します。
 *
 * @param {any} rawResult `evaluateCooking` の戻り値
 * @param {string[]} ingredientIds 使用した食材ID配列
 * @param {Record<string, any> | null} character アクティブキャラクター定義
 * @param {Record<string, any>} st ゲーム状態
 * @returns {{
 *   recipe: Record<string, any>,
 *   ingredientIds: string[],
 *   isFavorite: boolean,
 *   isMystery: boolean,
 *   isNewDiscovery: boolean,
 *   canInstantReconcile: boolean,
 * }}
 */
function normalizeCookingResult(rawResult, ingredientIds, character, st) {
  const recipe =
    rawResult && typeof rawResult === 'object' && rawResult.recipe
      ? rawResult.recipe
      : (rawResult && typeof rawResult === 'object' ? rawResult : {
          id: 'mystery_dish',
          name: 'ふしぎアレンジ料理',
          emoji: '🍽️',
          desc: 'きみだけのオリジナル風味！どんな味がするかな？',
          hunger: 22,
          mood: 16,
          isMystery: true,
        });

  const recipeId = recipe.id ?? '';
  const favIds = Array.isArray(character?.favoriteRecipeIds) ? character.favoriteRecipeIds : [];
  const knownRecipeIds = new Set(Array.isArray(RECIPES) ? RECIPES.map((r) => r.id) : []);

  // ユニーク珍料理かどうかを判定
  const isMystery =
    typeof rawResult?.isMystery === 'boolean'
      ? rawResult.isMystery
      : (typeof recipe.isMystery === 'boolean' ? recipe.isMystery : !knownRecipeIds.has(recipeId));

  // キャラクターの大好物かどうか（recipes.js側判定とキャラ定義の双方を尊重）
  const isFavorite = Boolean(
    rawResult?.isFavorite ||
    recipe.isFavorite ||
    (recipeId && favIds.includes(recipeId))
  );

  // 図鑑への新規登録対象かどうか（なぞ料理4種を含む全15レシピが図鑑登録対象）
  const discoveredSet = getDiscoveredSet(st);
  const isNewDiscovery =
    typeof rawResult?.isNewDiscovery === 'boolean'
      ? rawResult.isNewDiscovery
      : (Boolean(recipeId) && knownRecipeIds.has(recipeId) && !discoveredSet.has(recipeId));

  // 激おこも一発仲直りできるか（recipes.js の判定を優先し、フォールバックは大好物かつ通常料理）
  const canInstantReconcile =
    typeof rawResult?.canInstantReconcile === 'boolean'
      ? rawResult.canInstantReconcile
      : Boolean((recipe.canInstantReconcile || isFavorite) && !isMystery);

  // 味覚タイプ（favorite / tasty / bad / spicy / sour）とまずい系リアクション判定
  const taste = rawResult?.taste || recipe.taste || (isMystery ? 'bad' : (isFavorite ? 'favorite' : 'tasty'));
  const isBadTaste = typeof rawResult?.isBadTaste === 'boolean'
    ? rawResult.isBadTaste
    : ['bad', 'spicy', 'sour'].includes(taste);

  return {
    recipe,
    ingredientIds: [...ingredientIds],
    isFavorite,
    isMystery,
    taste,
    isBadTaste,
    isNewDiscovery,
    canInstantReconcile,
  };
}

/**
 * 料理オブジェクトから表示用の回復パラメータ（おなか・ごきげん・げんき）を安全に抽出します。
 *
 * @param {Record<string, any>} recipe レシピ／料理オブジェクト
 * @returns {{ hunger: number, mood: number, energy: number }}
 */
function extractDishStats(recipe) {
  const hunger = Math.max(0, Math.round(Number(recipe?.hunger ?? recipe?.stats?.hunger ?? 24) || 0));
  const mood = Math.max(0, Math.round(Number(recipe?.mood ?? recipe?.stats?.mood ?? 18) || 0));
  const energy = Math.max(0, Math.round(Number(recipe?.energy ?? recipe?.stats?.energy ?? 0) || 0));
  return { hunger, mood, energy };
}

// ============================================================================
// メインエクスポート：料理＆レシピ図鑑UIファクトリ
// ============================================================================

/**
 * 「ごはん」2段構えモーダル・まぜまぜミニアクション・2D SVG完成カード・レシピ図鑑UIを生成します。
 *
 * @param {Object} deps ゲーム本体から注入される依存コールバック群
 * @param {() => Record<string, any>} deps.getState 現在のゲーム状態を取得
 * @param {() => Record<string, any>} deps.getCharacter アクティブなキャラクター定義を取得
 * @param {Array<Record<string, any>>} deps.treats 「すぐあげる」用のクイックおやつ配列（`TREATS`）
 * @param {(style: 'hamster' | 'fork') => void} deps.onSelectEatStyle 食べ方切替時のコールバック
 * @param {(treat: Record<string, any>) => void} deps.onQuickFeed クイックおやつ実食コールバック
 * @param {(ingredientIds: string[]) => boolean} deps.onConsumeIngredients 倉庫から食材を消費し成否を返す
 * @param {(result: {
 *   recipe: Record<string, any>,
 *   ingredientIds: string[],
 *   isFavorite: boolean,
 *   isMystery: boolean,
 *   isNewDiscovery: boolean,
 *   canInstantReconcile: boolean,
 * }) => void} deps.onDishCompleted 「たべさせる！」タップ時に3D実食・図鑑登録・仲直りを実行
 * @param {() => void} deps.onOpenForage モーダルを閉じて食材さがしミニゲームを起動
 * @param {(kind: 'tap' | 'mix' | 'done' | 'fanfare' | 'error') => void} [deps.playSfx] 効果音再生
 * @returns {{
 *   openFoodModal: (initialTab?: 'quick' | 'cook') => void,
 *   closeFoodModal: () => void,
 *   openRecipeBook: () => void,
 *   closeRecipeBook: () => void,
 *   isOpen: () => boolean,
 *   refresh: () => void,
 * }}
 */
export function createCookingUI(deps = {}) {
  ensureStylesInjected();

  // --------------------------------------------------------------------------
  // 内部状態
  // --------------------------------------------------------------------------
  /** 現在アクティブなごはんタブ：'quick'（すぐあげる） | 'cook'（いっしょにつくる） */
  let activeTab = 'quick';

  /** 料理タブ内の進行フェーズ：'select'（食材選択） | 'mixing'（にぎる・まぜる中） */
  let cookingPhase = 'select';

  /** 料理ボウルに入っている食材ID一覧（最大3個・重複許可） */
  let selectedIngredients = [];

  /** まぜまぜ中の使用食材スナップショット（完成カード＆コールバックへ引き継ぐ） */
  let mixingIngredients = [];

  /** まぜまぜミニアクションの現在ステップ数（0 .. MIX_TARGET_STEPS） */
  let mixSteps = 0;

  /** まぜまぜ100%到達後の完成遷移待ちロック */
  let mixCompleting = false;

  /** 完成カード表示待機タイマーID */
  let mixCompleteTimer = null;

  /** スワイプ判定用の直前ポインタ状態 */
  let swipePointerId = null;
  let lastSwipeX = 0;
  let lastSwipeY = 0;
  let swipeDistAccum = 0;
  let lastSwipeStepMs = 0;

  /** まぜまぜボウルの左右揺れ方向トグル */
  let squishTiltDir = 1;

  /** 直前に完成し、「たべさせる！」待ちになっている料理結果 */
  let pendingResult = null;

  /** モーダル内インライン案内メッセージ */
  let inlineNoticeText = '';
  let inlineNoticeTimer = null;

  /** 依存コールバックの安全ラッパー */
  const getState = () => (typeof deps.getState === 'function' ? deps.getState() : null) || {};
  const getCharacter = () => (typeof deps.getCharacter === 'function' ? deps.getCharacter() : null) || {};
  const getTreats = () => (Array.isArray(deps.treats) ? deps.treats : []);
  const playSfx = (kind) => {
    try {
      deps.playSfx?.(kind);
    } catch {
      // 効果音再生失敗でもUI操作を止めない
    }
  };

  // --------------------------------------------------------------------------
  // DOM構築：3つのネイティブ <dialog>（ごはん / 完成品カード / レシピ図鑑）
  // --------------------------------------------------------------------------

  // 1) 「ごはん」2段構えモーダル（z-index: 36）
  const foodDialog = document.createElement('dialog');
  foodDialog.id = 'cooking-food-dialog';
  foodDialog.className = 'ck-dialog ck-food-dialog';
  foodDialog.setAttribute('closedby', 'any');
  foodDialog.setAttribute('aria-labelledby', 'ck-food-title');
  foodDialog.innerHTML = `
    <div class="ck-card" data-ck-card>
      <header class="ck-header">
        <div class="ck-title-group">
          <h1 id="ck-food-title" class="ck-title">🍰 ごはんタイム</h1>
          <span class="ck-coin-chip" id="ck-food-coins">🪙 0</span>
        </div>
        <button type="button" class="ck-close-btn" id="ck-food-close" aria-label="ごはんモーダルを閉じる">✕</button>
      </header>
      <div class="ck-tabs" role="tablist" aria-label="ごはんモード切替">
        <button type="button" class="ck-tab-btn" role="tab" id="ck-tab-quick" data-ck-tab="quick" aria-selected="true" aria-controls="ck-food-body">
          <span aria-hidden="true">🍰</span><span>すぐあげる</span>
        </button>
        <button type="button" class="ck-tab-btn" role="tab" id="ck-tab-cook" data-ck-tab="cook" aria-selected="false" aria-controls="ck-food-body">
          <span aria-hidden="true">🍳</span><span>いっしょにつくる</span>
        </button>
      </div>
      <div class="ck-body" id="ck-food-body" role="tabpanel" aria-labelledby="ck-tab-quick"></div>
      <footer class="ck-footer" id="ck-food-footer"></footer>
    </div>
  `;

  // 2) 可愛い2D SVG完成品カードポップアップ（z-index: 38）
  const resultDialog = document.createElement('dialog');
  resultDialog.id = 'cooking-result-dialog';
  resultDialog.className = 'ck-dialog ck-result-dialog';
  resultDialog.setAttribute('closedby', 'any');
  resultDialog.setAttribute('aria-labelledby', 'ck-result-title');
  resultDialog.innerHTML = `
    <div class="ck-result-card" data-ck-result-card>
      <div class="ck-result-banner" id="ck-result-banner">🎉 手づくり料理かんせい！</div>
      <div class="ck-result-svg-frame" id="ck-result-svg-frame"></div>
      <div class="ck-badge-row" id="ck-result-badges"></div>
      <h1 id="ck-result-title" class="ck-result-title"></h1>
      <p id="ck-result-desc" class="ck-result-desc"></p>
      <div class="ck-stats-row" id="ck-result-stats"></div>
      <div class="ck-mix-ing-pills" id="ck-result-ings"></div>
      <p class="ck-reconcile-note" id="ck-result-reconcile-note" hidden></p>
      <div class="ck-result-actions">
        <button type="button" class="ck-btn-feed-now" id="ck-btn-feed-now" autofocus>
          <span aria-hidden="true">😋</span><span>たべさせる！</span>
        </button>
        <button type="button" class="ck-btn-cook-more" id="ck-btn-cook-more">
          <span aria-hidden="true">🍳</span><span>もう一品つくる</span>
        </button>
      </div>
    </div>
  `;

  // 3) 「📖 レシピ図鑑」モーダル（z-index: 36）
  const bookDialog = document.createElement('dialog');
  bookDialog.id = 'cooking-book-dialog';
  bookDialog.className = 'ck-dialog ck-book-dialog';
  bookDialog.setAttribute('closedby', 'any');
  bookDialog.setAttribute('aria-labelledby', 'ck-book-title');
  bookDialog.innerHTML = `
    <div class="ck-card" data-ck-book-card>
      <header class="ck-header">
        <div class="ck-title-group">
          <h1 id="ck-book-title" class="ck-title">📖 レシピ図鑑</h1>
        </div>
        <button type="button" class="ck-close-btn" id="ck-book-close" aria-label="レシピ図鑑を閉じる">✕</button>
      </header>
      <div class="ck-body" id="ck-book-body"></div>
      <footer class="ck-footer" id="ck-book-footer">
        <button type="button" class="ck-book-cta" id="ck-book-to-cook">
          <span aria-hidden="true">🍳</span><span>いっしょにつくるへ</span>
        </button>
      </footer>
    </div>
  `;

  // DOM へマウント
  if (typeof document !== 'undefined' && document.body) {
    document.body.append(foodDialog, bookDialog, resultDialog);
  }

  // 主要要素参照
  const foodCoinsEl = foodDialog.querySelector('#ck-food-coins');
  const foodCloseBtn = foodDialog.querySelector('#ck-food-close');
  const tabQuickBtn = foodDialog.querySelector('#ck-tab-quick');
  const tabCookBtn = foodDialog.querySelector('#ck-tab-cook');
  const foodBodyEl = foodDialog.querySelector('#ck-food-body');
  const foodFooterEl = foodDialog.querySelector('#ck-food-footer');

  const resultBannerEl = resultDialog.querySelector('#ck-result-banner');
  const resultSvgFrameEl = resultDialog.querySelector('#ck-result-svg-frame');
  const resultBadgesEl = resultDialog.querySelector('#ck-result-badges');
  const resultTitleEl = resultDialog.querySelector('#ck-result-title');
  const resultDescEl = resultDialog.querySelector('#ck-result-desc');
  const resultStatsEl = resultDialog.querySelector('#ck-result-stats');
  const resultIngsEl = resultDialog.querySelector('#ck-result-ings');
  const resultReconcileNoteEl = resultDialog.querySelector('#ck-result-reconcile-note');
  const feedNowBtn = resultDialog.querySelector('#ck-btn-feed-now');
  const cookMoreBtn = resultDialog.querySelector('#ck-btn-cook-more');

  const bookCloseBtn = bookDialog.querySelector('#ck-book-close');
  const bookBodyEl = bookDialog.querySelector('#ck-book-body');
  const bookToCookBtn = bookDialog.querySelector('#ck-book-to-cook');

  // --------------------------------------------------------------------------
  // まぜまぜ状態クリーンアップ・インライン通知管理
  // --------------------------------------------------------------------------

  /**
   * 進行中のまぜまぜタイマーやスワイプ状態を安全にリセットします。
   */
  function resetMixingRuntime() {
    clearTimeout(mixCompleteTimer);
    mixCompleteTimer = null;
    mixSteps = 0;
    mixCompleting = false;
    swipePointerId = null;
    swipeDistAccum = 0;
    lastSwipeStepMs = 0;
  }

  /**
   * まぜまぜ中はライトディスミスによる意図しない途中キャンセルを防止します。
   */
  function syncFoodDialogDismissPolicy() {
    const locked = activeTab === 'cook' && cookingPhase === 'mixing';
    foodDialog.setAttribute('closedby', locked ? 'none' : 'any');
    if (foodCloseBtn) {
      foodCloseBtn.disabled = locked;
      foodCloseBtn.style.opacity = locked ? '0.4' : '';
    }
  }

  /**
   * モーダル内にやさしい案内メッセージを一時表示します。
   *
   * @param {string} message 表示する案内文
   * @param {number} [durationMs=2600] 自動消去までの時間（ms）
   */
  function showInlineNotice(message, durationMs = 2600) {
    inlineNoticeText = message;
    clearTimeout(inlineNoticeTimer);
    const noticeEl = foodBodyEl.querySelector('#ck-inline-notice');
    if (noticeEl) {
      noticeEl.textContent = message;
      noticeEl.classList.remove('is-hidden');
    }
    inlineNoticeTimer = setTimeout(() => {
      inlineNoticeText = '';
      const currentNoticeEl = foodBodyEl.querySelector('#ck-inline-notice');
      if (currentNoticeEl) {
        currentNoticeEl.textContent = '';
        currentNoticeEl.classList.add('is-hidden');
      }
    }, durationMs);
  }

  /**
   * 現在の倉庫在庫に収まるよう、ボウル選択済み食材を整合させます。
   * （外部更新で在庫が減った場合でも矛盾が起きないようにする防御処理）
   */
  function reconcileBowlWithPantry() {
    const pantry = getPantryMap(getState());
    const usedCounts = Object.create(null);
    const validSelection = [];
    for (const ingId of selectedIngredients) {
      const stock = getIngredientStock(pantry, ingId);
      const alreadyUsed = usedCounts[ingId] || 0;
      if (alreadyUsed < stock && validSelection.length < MAX_BOWL_SLOTS) {
        usedCounts[ingId] = alreadyUsed + 1;
        validSelection.push(ingId);
      }
    }
    selectedIngredients = validSelection;
  }

  // --------------------------------------------------------------------------
  // 描画関数：タブ1「すぐあげる」
  // --------------------------------------------------------------------------

  /**
   * 「すぐあげる」タブの中身とフッターを描画します。
   */
  function renderQuickTab() {
    const st = getState();
    const coins = Math.max(0, Math.floor(Number(st.coins) || 0));
    const eatStyle = st.eatStyle === 'fork' ? 'fork' : 'hamster';
    const treats = getTreats();

    foodBodyEl.innerHTML = `
      <div class="ck-notice ${inlineNoticeText ? '' : 'is-hidden'}" id="ck-inline-notice" role="status" aria-live="polite">
        ${escapeHtml(inlineNoticeText)}
      </div>

      <div>
        <p class="ck-section-label">
          <span>🍴 たべかたをえらぶ</span>
          <span>いつでも切替OK</span>
        </p>
        <div class="ck-eat-style-group" role="group" aria-label="食べ方スタイル" style="margin-top: 6px;">
          <button
            type="button"
            class="ck-seg-btn ${eatStyle === 'hamster' ? 'active' : ''}"
            data-ck-eat-style="hamster"
            aria-pressed="${eatStyle === 'hamster' ? 'true' : 'false'}"
          >
            <span aria-hidden="true">🐹</span><span>ハムスター食い</span>
          </button>
          <button
            type="button"
            class="ck-seg-btn ${eatStyle === 'fork' ? 'active' : ''}"
            data-ck-eat-style="fork"
            aria-pressed="${eatStyle === 'fork' ? 'true' : 'false'}"
          >
            <span aria-hidden="true">🍴</span><span>フォーク食べ</span>
          </button>
        </div>
      </div>

      <div>
        <p class="ck-section-label">
          <span>⚡ ワンタップですぐあげる</span>
          <span>忙しい日もラクラク♪</span>
        </p>
        <div class="ck-treat-grid" style="margin-top: 6px;">
          ${treats
            .map((tr) => {
              const cost = Math.max(0, Number(tr.cost) || 0);
              const unaffordable = cost > 0 && coins < cost;
              const hunger = Math.max(0, Number(tr.hunger) || 0);
              const mood = Math.max(0, Number(tr.mood) || 0);
              return `
                <button
                  type="button"
                  class="ck-treat-card ${unaffordable ? 'is-unaffordable' : ''}"
                  data-ck-treat="${escapeHtml(tr.id)}"
                >
                  <span class="ck-treat-emoji" aria-hidden="true">${escapeHtml(tr.emoji || '🍰')}</span>
                  <span class="ck-treat-info">
                    <span class="ck-treat-name">${escapeHtml(tr.name)}</span>
                    <span class="ck-treat-desc">${escapeHtml(tr.desc || '')}</span>
                    <span class="ck-treat-meta">
                      ${hunger > 0 ? `<span>🍰+${hunger}</span>` : ''}
                      ${mood > 0 ? `<span>💖+${mood}</span>` : ''}
                      ${unaffordable ? `<span class="ck-treat-cost-warn">🪙不足</span>` : ''}
                    </span>
                  </span>
                </button>
              `;
            })
            .join('')}
        </div>
      </div>
    `;

    foodFooterEl.innerHTML = `
      <div class="ck-pill-row">
        <button type="button" class="ck-shortcut-pill is-warm" id="ck-go-cook-tab">
          <span aria-hidden="true">🍳</span><span>いっしょにつくるへ</span>
        </button>
        <button type="button" class="ck-shortcut-pill" id="ck-go-book-from-quick">
          <span aria-hidden="true">📖</span><span>レシピ図鑑</span>
        </button>
      </div>
    `;
  }

  // --------------------------------------------------------------------------
  // 描画関数：タブ2「いっしょにつくる」（食材選択フェーズ）
  // --------------------------------------------------------------------------

  /**
   * 「いっしょにつくる」タブの食材選択画面を描画します。
   * 再描画時も食材グリッドのスクロール位置を維持し、スマホ操作のストレスを防ぎます。
   */
  function renderCookSelectTab() {
    // 現在の食材グリッドスクロール位置を保持
    const prevScrollEl = foodBodyEl.querySelector('.ck-pantry-scroll');
    const savedScrollTop = prevScrollEl ? prevScrollEl.scrollTop : 0;

    reconcileBowlWithPantry();

    const st = getState();
    const pantry = getPantryMap(st);
    const totalPantry = getTotalPantryCount(pantry);
    const discoveredSet = getDiscoveredSet(st);
    const recipesList = Array.isArray(RECIPES) ? RECIPES : [];
    const totalRecipes = recipesList.length;
    const discoveredCount = recipesList.reduce(
      (acc, r) => acc + (discoveredSet.has(r.id) ? 1 : 0),
      0
    );

    // 各食材がボウルに何個投入されているか集計（重複投入対応）
    const usedInBowlMap = Object.create(null);
    for (const ingId of selectedIngredients) {
      usedInBowlMap[ingId] = (usedInBowlMap[ingId] || 0) + 1;
    }

    // 3スロットボウルHTMLを生成
    const slotsHtml = [];
    for (let i = 0; i < MAX_BOWL_SLOTS; i++) {
      if (i > 0) {
        slotsHtml.push('<span class="ck-slot-plus" aria-hidden="true">+</span>');
      }
      const ingId = selectedIngredients[i];
      const ing = ingId ? getIngredientById(ingId) : null;
      if (ing) {
        slotsHtml.push(`
          <button
            type="button"
            class="ck-slot-btn is-filled"
            data-ck-bowl-slot="${i}"
            aria-label="スロット${i + 1}：${escapeHtml(ing.name)}（タップでボウルから外す）"
          >
            <span class="ck-slot-remove" aria-hidden="true">×</span>
            <span class="ck-slot-emoji" aria-hidden="true">${escapeHtml(ing.emoji)}</span>
            <span class="ck-slot-name">${escapeHtml(ing.name)}</span>
          </button>
        `);
      } else {
        slotsHtml.push(`
          <button
            type="button"
            class="ck-slot-btn"
            data-ck-bowl-slot="${i}"
            aria-label="スロット${i + 1}（空き）"
            disabled
          >
            <span class="ck-slot-q" aria-hidden="true">?</span>
            <span class="ck-slot-name">えらぶ</span>
          </button>
        `);
      }
    }

    const selCount = selectedIngredients.length;
    const canCook = selCount >= MIN_BOWL_SLOTS && selCount <= MAX_BOWL_SLOTS;
    let bowlHint = '下の食材倉庫から 2〜3個 えらんでね！（同じ食材もOK）';
    if (selCount === 1) {
      bowlHint = 'あと1〜2個えらぶとクッキングできるよ！';
    } else if (selCount === 2) {
      bowlHint = 'このまま作れるよ！もう1個たしてもOK✨';
    } else if (selCount === 3) {
      bowlHint = 'ボウルがいっぱい！さあ握ってつくろう✨';
    }

    const cookBtnLabel = canCook
      ? `🍳 にぎってつくる！（${selCount}個でクッキング！）`
      : '🍳 にぎってつくる！（2〜3個えらんでね）';

    // 全12食材の無制限倉庫グリッドを生成
    const ingredientList = Array.isArray(INGREDIENTS) ? INGREDIENTS : [];
    const pantryGridHtml = ingredientList
      .map((ing) => {
        const stock = getIngredientStock(pantry, ing.id);
        const used = usedInBowlMap[ing.id] || 0;
        const remaining = Math.max(0, stock - used);
        const classes = ['ck-ing-tile'];
        if (stock === 0) classes.push('is-empty');
        else if (remaining === 0) classes.push('is-maxed');
        if (used > 0) classes.push('is-picked');

        return `
          <button
            type="button"
            class="${classes.join(' ')}"
            data-ck-ingredient="${escapeHtml(ing.id)}"
            aria-label="${escapeHtml(ing.name)} 在庫${stock}コ${used > 0 ? ` ボウルに${used}個投入中` : ''}"
          >
            ${used > 0 ? `<span class="ck-ing-used" aria-hidden="true">+${used}</span>` : ''}
            <span class="ck-ing-stock" aria-hidden="true">×${stock}</span>
            <span class="ck-ing-emoji" aria-hidden="true">${escapeHtml(ing.emoji)}</span>
            <span class="ck-ing-name">${escapeHtml(ing.name)}</span>
          </button>
        `;
      })
      .join('');

    foodBodyEl.innerHTML = `
      <div class="ck-pantry-topbar">
        <div class="ck-pantry-summary">
          <span class="ck-pantry-heading" id="ck-pantry-total-heading">📦 無制限の食材倉庫（合計 ${totalPantry} コ）</span>
          <span class="ck-pantry-sub">上限なし！たくさん集めてストックしよう</span>
        </div>
        <button type="button" class="ck-forage-btn" id="ck-open-forage-btn">
          <span aria-hidden="true">🧺</span><span>食材をさがしにいく</span>
        </button>
      </div>

      <div class="ck-bowl-box">
        <div class="ck-bowl-head">
          <span class="ck-bowl-title">🥣 料理ボウル（${selCount} / ${MAX_BOWL_SLOTS}）</span>
          ${selCount > 0 ? '<button type="button" class="ck-clear-btn" id="ck-bowl-clear-btn">クリア</button>' : ''}
        </div>
        <div class="ck-slots-row">
          ${slotsHtml.join('')}
        </div>
        <p class="ck-bowl-hint">${bowlHint}</p>
        <button
          type="button"
          class="ck-cook-cta"
          id="ck-start-mix-btn"
          ${canCook ? '' : 'disabled'}
        >
          ${escapeHtml(cookBtnLabel)}
        </button>
      </div>

      <div class="ck-notice ${inlineNoticeText ? '' : 'is-hidden'}" id="ck-inline-notice" role="status" aria-live="polite">
        ${escapeHtml(inlineNoticeText)}
      </div>

      <div class="ck-pantry-scroll" aria-label="食材倉庫一覧">
        <div class="ck-ing-grid">
          ${pantryGridHtml}
        </div>
      </div>
    `;

    foodFooterEl.innerHTML = `
      <button type="button" class="ck-shortcut-pill" id="ck-go-book-from-cook" style="width: 100%;">
        <span aria-hidden="true">📖</span><span>レシピ図鑑を見る（発見済み ${discoveredCount} / ${totalRecipes} 種）</span>
      </button>
    `;

    // スクロール位置を復元
    const nextScrollEl = foodBodyEl.querySelector('.ck-pantry-scroll');
    if (nextScrollEl && savedScrollTop > 0) {
      nextScrollEl.scrollTop = savedScrollTop;
    }
  }

  // --------------------------------------------------------------------------
  // 描画＆インタラクション：タブ2「いっしょにつくる」（にぎる・まぜる中）
  // --------------------------------------------------------------------------

  /**
   * 超短いインタラクティブ「にぎる・まぜる」ミニアクション画面を描画します。
   */
  function renderCookMixingTab() {
    const st = getState();
    const totalPantry = getTotalPantryCount(getPantryMap(st));
    const pct = Math.min(100, Math.round((mixSteps / MIX_TARGET_STEPS) * 100));
    const cheerIdx = Math.min(MIX_CHEER_MESSAGES.length - 1, mixSteps);

    const pickedObjs = mixingIngredients.map((id) => getIngredientById(id) || { emoji: '✨', name: id });
    const pillsHtml = pickedObjs
      .map(
        (ing) => `
          <span class="ck-mini-pill">
            <span aria-hidden="true">${escapeHtml(ing.emoji)}</span>
            <span>${escapeHtml(ing.name)}</span>
          </span>
        `
      )
      .join('');

    const bowlEmojisHtml = pickedObjs
      .map((ing) => `<span aria-hidden="true">${escapeHtml(ing.emoji)}</span>`)
      .join('');

    foodBodyEl.innerHTML = `
      <div class="ck-pantry-topbar">
        <div class="ck-pantry-summary">
          <span class="ck-pantry-heading" id="ck-pantry-total-heading">📦 無制限の食材倉庫（合計 ${totalPantry} コ）</span>
          <span class="ck-pantry-sub">いまクッキング中！おいしく仕上げよう🍳</span>
        </div>
      </div>

      <div class="ck-mix-card">
        <div class="ck-mix-ing-pills">${pillsHtml}</div>

        <div class="ck-mix-stage" id="ck-mix-stage">
          <button
            type="button"
            class="ck-mix-bowl-btn"
            id="ck-mix-bowl-btn"
            aria-label="ボウルを連打またはなぞってまぜる（現在${pct}%）"
          >
            <span class="ck-mix-floating-ings">${bowlEmojisHtml}</span>
            <span class="ck-mix-bowl-ico" aria-hidden="true">🥣</span>
          </button>
          <div class="ck-mix-fx-layer" id="ck-mix-fx-layer" aria-hidden="true"></div>
        </div>

        <div class="ck-mix-progress-wrap">
          <div class="ck-mix-progress-head">
            <span id="ck-mix-cheer">${escapeHtml(MIX_CHEER_MESSAGES[cheerIdx])}</span>
            <span id="ck-mix-pct">${pct}%</span>
          </div>
          <div
            class="ck-progress-track"
            role="progressbar"
            id="ck-mix-progressbar"
            aria-label="料理の進みぐあい"
            aria-valuemin="0"
            aria-valuemax="100"
            aria-valuenow="${pct}"
          >
            <div class="ck-progress-fill" id="ck-mix-fill" style="width: ${pct}%;"></div>
          </div>
        </div>

        <p class="ck-mix-sub">👆 ボウルをテンポよく連打 or 指でなぞって まぜよう！</p>
      </div>
    `;

    foodFooterEl.innerHTML = `
      <div style="width: 100%; text-align: center; font-size: 12px; font-weight: 800; color: var(--muted, #76685b); padding: 6px 0;">
        🥣 あと <span id="ck-mix-rem">${Math.max(0, MIX_TARGET_STEPS - mixSteps)}</span> 回まぜると完成！
      </div>
    `;

    bindMixingStageEvents();
  }

  /**
   * まぜまぜステージ内にキラキラ＆投入食材の飛び出しパーティクルを生成します。
   *
   * @param {HTMLElement} fxLayer パーティクル描画層
   * @param {number} xPct 出現位置X（%）
   * @param {number} yPct 出現位置Y（%）
   * @param {number} count 出現個数
   */
  function spawnMixSparkles(fxLayer, xPct, yPct, count = 2) {
    if (!fxLayer) return;
    const ingEmojis = mixingIngredients
      .map((id) => getIngredientById(id)?.emoji)
      .filter(Boolean);
    const pool = [...MIX_SPARKLE_EMOJIS, ...ingEmojis];

    for (let i = 0; i < count; i++) {
      const el = document.createElement('span');
      el.className = 'ck-mix-spark';
      el.textContent = pool[Math.floor(Math.random() * pool.length)] || '✨';
      const jitterX = (Math.random() - 0.5) * 26;
      const jitterY = (Math.random() - 0.5) * 18;
      const driftX = (Math.random() - 0.5) * 76;
      el.style.left = `${Math.max(10, Math.min(90, xPct + jitterX))}%`;
      el.style.top = `${Math.max(18, Math.min(82, yPct + jitterY))}%`;
      el.style.setProperty('--ck-dx', `${Math.round(driftX)}px`);
      fxLayer.appendChild(el);
      el.addEventListener('animationend', () => el.remove(), { once: true });
      // Reduced-motion環境でも確実にDOM回収するためのフォールバックタイマー
      setTimeout(() => el.remove(), 760);
    }
  }

  /**
   * 「にぎる・まぜる」の1ステップを実行し、ボウルアニメ・パーティクル・ゲージを更新します。
   *
   * @param {number} [xPct=50] タップ／スワイプ位置X（%）
   * @param {number} [yPct=50] タップ／スワイプ位置Y（%）
   */
  function performMixStep(xPct = 50, yPct = 50) {
    if (cookingPhase !== 'mixing' || mixCompleting) return;

    mixSteps = Math.min(MIX_TARGET_STEPS, mixSteps + 1);
    const pct = Math.min(100, Math.round((mixSteps / MIX_TARGET_STEPS) * 100));

    playSfx('mix');

    const bowlBtn = foodBodyEl.querySelector('#ck-mix-bowl-btn');
    const fxLayer = foodBodyEl.querySelector('#ck-mix-fx-layer');
    const fillEl = foodBodyEl.querySelector('#ck-mix-fill');
    const pctEl = foodBodyEl.querySelector('#ck-mix-pct');
    const cheerEl = foodBodyEl.querySelector('#ck-mix-cheer');
    const barEl = foodBodyEl.querySelector('#ck-mix-progressbar');
    const remEl = foodFooterEl.querySelector('#ck-mix-rem');

    // ボウルをぷにっと弾ませる（毎回左右交互に少し傾けて生き生き感を演出）
    if (bowlBtn) {
      squishTiltDir *= -1;
      bowlBtn.style.setProperty('--ck-tilt', `${squishTiltDir * (6 + Math.random() * 5)}deg`);
      bowlBtn.classList.remove('is-squishing');
      void bowlBtn.offsetWidth;
      bowlBtn.classList.add('is-squishing');
      bowlBtn.setAttribute('aria-label', `ボウルを連打またはなぞってまぜる（現在${pct}%）`);
    }

    if (fillEl) fillEl.style.width = `${pct}%`;
    if (pctEl) pctEl.textContent = `${pct}%`;
    if (barEl) barEl.setAttribute('aria-valuenow', String(pct));
    if (cheerEl) {
      const cheerIdx = Math.min(MIX_CHEER_MESSAGES.length - 1, mixSteps);
      cheerEl.textContent = MIX_CHEER_MESSAGES[cheerIdx];
    }
    if (remEl) {
      remEl.textContent = String(Math.max(0, MIX_TARGET_STEPS - mixSteps));
    }

    spawnMixSparkles(fxLayer, xPct, yPct, mixSteps >= MIX_TARGET_STEPS ? 6 : 2);

    // 100%到達で料理判定＆完成品カードポップアップへ遷移
    if (mixSteps >= MIX_TARGET_STEPS) {
      mixCompleting = true;
      clearTimeout(mixCompleteTimer);
      mixCompleteTimer = setTimeout(() => {
        mixCompleteTimer = null;
        completeCookingAndShowCard();
      }, MIX_COMPLETE_DELAY_MS);
    }
  }

  /**
   * まぜまぜステージへタップ＆スワイプ＆キーボード操作のリスナーを紐付けます。
   */
  function bindMixingStageEvents() {
    const stageEl = foodBodyEl.querySelector('#ck-mix-stage');
    const bowlBtn = foodBodyEl.querySelector('#ck-mix-bowl-btn');
    if (!stageEl || !bowlBtn) return;

    const getRelPct = (clientX, clientY) => {
      const rect = stageEl.getBoundingClientRect();
      if (!rect.width || !rect.height) return { xPct: 50, yPct: 50 };
      const xPct = ((clientX - rect.left) / rect.width) * 100;
      const yPct = ((clientY - rect.top) / rect.height) * 100;
      return { xPct, yPct };
    };

    // タップ（pointerdown でモバイルの連打レイテンシを最小化）
    stageEl.addEventListener('pointerdown', (event) => {
      if (cookingPhase !== 'mixing' || mixCompleting) return;
      swipePointerId = event.pointerId;
      lastSwipeX = event.clientX;
      lastSwipeY = event.clientY;
      swipeDistAccum = 0;
      lastSwipeStepMs = performance.now();
      const { xPct, yPct } = getRelPct(event.clientX, event.clientY);
      performMixStep(xPct, yPct);
    });

    // ボウル上をなぞる（スワイプ）操作でリズムよくまぜまぜ進行
    stageEl.addEventListener('pointermove', (event) => {
      if (cookingPhase !== 'mixing' || mixCompleting) return;
      if (swipePointerId !== event.pointerId) return;
      const dx = event.clientX - lastSwipeX;
      const dy = event.clientY - lastSwipeY;
      lastSwipeX = event.clientX;
      lastSwipeY = event.clientY;
      swipeDistAccum += Math.hypot(dx, dy);

      const now = performance.now();
      if (swipeDistAccum >= SWIPE_STEP_DISTANCE_PX && now - lastSwipeStepMs >= SWIPE_STEP_COOLDOWN_MS) {
        swipeDistAccum = 0;
        lastSwipeStepMs = now;
        const { xPct, yPct } = getRelPct(event.clientX, event.clientY);
        performMixStep(xPct, yPct);
      }
    });

    const endSwipe = (event) => {
      if (swipePointerId === event.pointerId) {
        swipePointerId = null;
        swipeDistAccum = 0;
      }
    };
    stageEl.addEventListener('pointerup', endSwipe);
    stageEl.addEventListener('pointercancel', endSwipe);

    // キーボード操作（Enter / Space）でも快適にまぜられるよう対応
    bowlBtn.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        performMixStep(50, 48);
      }
    });
  }

  /**
   * `evaluateCooking` を実行して完成料理を確定し、可愛い2D SVG完成品カードを表示します。
   */
  function completeCookingAndShowCard() {
    const st = getState();
    const character = getCharacter();
    const usedIds = [...mixingIngredients];

    // recipes.js の料理評価関数を呼び出して結果を正規化
    let rawEval = null;
    try {
      rawEval = evaluateCooking(usedIds, character);
    } catch {
      rawEval = null;
    }

    const result = normalizeCookingResult(rawEval, usedIds, character, st);
    pendingResult = result;

    // 料理フェーズは完了したので選択画面へ戻せる状態に整え、ライトディスミス制限を解除
    resetMixingRuntime();
    cookingPhase = 'select';
    selectedIngredients = [];
    mixingIngredients = [];
    syncFoodDialogDismissPolicy();

    // 背面の「いっしょにつくる」画面も最新在庫へ静かに同期
    if (foodDialog.open && activeTab === 'cook') {
      renderFoodModalContent();
    }

    // 効果音：新発見・大好物・一発仲直りなら華やかなファンファーレ、通常なら完了チャイム
    playSfx(result.isNewDiscovery || result.isFavorite ? 'fanfare' : 'done');

    renderResultCard(result);
    openDialogModal(resultDialog);
  }

  // --------------------------------------------------------------------------
  // 描画関数：2D SVG完成品カードポップアップ（z-index: 38）
  // --------------------------------------------------------------------------

  /**
   * 完成した料理の2D SVGカードポップアップを描画します。
   *
   * @param {ReturnType<typeof normalizeCookingResult>} result 正規化済み調理結果
   */
  function renderResultCard(result) {
    const st = getState();
    const { recipe, ingredientIds, isFavorite, isMystery, taste, isBadTaste, isNewDiscovery, canInstantReconcile } = result;
    const stats = extractDishStats(recipe);

    // 上部の祝福バナー文言
    if (isNewDiscovery) {
      resultBannerEl.textContent = '✨ NEW レシピ発見！図鑑に登録されたよ！';
    } else if (isFavorite) {
      resultBannerEl.textContent = '💖 大好物のスペシャル料理がかんせい！';
    } else if (isBadTaste) {
      resultBannerEl.textContent = taste === 'spicy' ? '🔥 激辛オリジナル珍料理がかんせい！？' : '😖 むぅう…不思議なオリジナル料理がかんせい！？';
    } else if (isMystery) {
      resultBannerEl.textContent = '🎲 ユニーク珍料理がたんじょう！';
    } else {
      resultBannerEl.textContent = '🎉 手づくり料理がかんせい！';
    }

    // 2D SVG料理カードをレンダリング
    let svgOut = '';
    try {
      svgOut = renderDishCardSVG(recipe, { isFavorite, isNew: isNewDiscovery });
    } catch {
      svgOut = '';
    }
    mountSvgContent(resultSvgFrameEl, svgOut);

    // バッジ一覧（NEW図鑑登録 / 大好物 / 激おこも一発仲直り / むぅう…珍味）
    const badges = [];
    if (isNewDiscovery) {
      badges.push('<span class="ck-badge ck-badge-new">✨ NEW 図鑑登録！</span>');
    }
    if (isFavorite) {
      badges.push('<span class="ck-badge ck-badge-fav">💖 大好物！</span>');
    }
    if (canInstantReconcile) {
      badges.push('<span class="ck-badge ck-badge-reconcile">🌟 激おこも一発仲直り！</span>');
    }
    if (isBadTaste) {
      const tasteBadge = taste === 'spicy' ? '🔥 激辛びっくり味！' : (taste === 'sour' ? '😖 すっぱむぅう味！' : '😖 むぅう…まずいかも！？');
      badges.push(`<span class="ck-badge ck-badge-mystery">${tasteBadge}</span>`);
    } else if (isMystery) {
      badges.push('<span class="ck-badge ck-badge-mystery">🎲 ユニーク珍料理！</span>');
    }
    resultBadgesEl.innerHTML = badges.join('');
    resultBadgesEl.hidden = badges.length === 0;

    // 料理名＆説明文
    const dishEmoji = recipe.emoji ? `${recipe.emoji} ` : '';
    resultTitleEl.textContent = `${dishEmoji}${recipe.name || 'とくせい料理'}`;
    resultDescEl.textContent = recipe.desc || recipe.description || 'あったかくて美味しそうな手づくり料理だよ♪';

    // 回復ステータス（🍰+XX 💖+XX）
    const statChips = [
      `<span class="ck-stat-pill">🍰+${stats.hunger}</span>`,
      `<span class="ck-stat-pill">💖+${stats.mood}</span>`,
    ];
    if (stats.energy > 0) {
      statChips.push(`<span class="ck-stat-pill">⚡+${stats.energy}</span>`);
    }
    resultStatsEl.innerHTML = statChips.join('');

    // 使用食材のミニピル
    resultIngsEl.innerHTML = ingredientIds
      .map((id) => {
        const ing = getIngredientById(id);
        return ing
          ? `<span class="ck-mini-pill"><span aria-hidden="true">${escapeHtml(ing.emoji)}</span><span>${escapeHtml(ing.name)}</span></span>`
          : '';
      })
      .join('');

    // いま拗ね・激おこ中で一発仲直りできる場合の追加案内
    const sulkLevel = Number(st.sulkLevel) || 0;
    const isSulking =
      sulkLevel > 0 ||
      st.emotion === 'sulking' ||
      st.emotion === 'angry' ||
      st.emotion === 'lonely';
    if (canInstantReconcile && isSulking) {
      resultReconcileNoteEl.textContent = '🥹 いま「たべさせる！」をえらぶと、ごきげんが一発で仲直りするよ！';
      resultReconcileNoteEl.hidden = false;
    } else {
      resultReconcileNoteEl.textContent = '';
      resultReconcileNoteEl.hidden = true;
    }
  }

  // --------------------------------------------------------------------------
  // 描画関数：ごはんモーダル全体同期
  // --------------------------------------------------------------------------

  /**
   * ごはんモーダルのヘッダー・タブ状態・本文を一括同期します。
   */
  function renderFoodModalContent() {
    const st = getState();
    const coins = Math.max(0, Math.floor(Number(st.coins) || 0));
    const isQuick = activeTab === 'quick';
    const isMixing = !isQuick && cookingPhase === 'mixing';

    foodCoinsEl.textContent = `🪙 ${coins}`;

    tabQuickBtn.setAttribute('aria-selected', isQuick ? 'true' : 'false');
    tabCookBtn.setAttribute('aria-selected', !isQuick ? 'true' : 'false');
    tabQuickBtn.disabled = isMixing;
    tabCookBtn.disabled = false;
    foodBodyEl.setAttribute('aria-labelledby', isQuick ? 'ck-tab-quick' : 'ck-tab-cook');

    syncFoodDialogDismissPolicy();

    if (isQuick) {
      renderQuickTab();
    } else if (cookingPhase === 'mixing') {
      renderCookMixingTab();
    } else {
      renderCookSelectTab();
    }
  }

  // --------------------------------------------------------------------------
  // 描画関数：「📖 レシピ図鑑」モーダル（z-index: 36）
  // --------------------------------------------------------------------------

  /**
   * レシピ図鑑モーダルの達成率・全レシピ2列カードグリッドを描画します。
   */
  function renderRecipeBookContent() {
    const savedScrollTop = bookBodyEl.scrollTop;

    const st = getState();
    const character = getCharacter();
    const discoveredSet = getDiscoveredSet(st);
    const favIds = Array.isArray(character?.favoriteRecipeIds) ? character.favoriteRecipeIds : [];
    const charLabel = character?.shortName || character?.name || 'パートナー';

    const recipesList = Array.isArray(RECIPES) ? RECIPES : [];
    const totalCount = recipesList.length;
    const discoveredCount = recipesList.reduce(
      (acc, r) => acc + (discoveredSet.has(r.id) ? 1 : 0),
      0
    );
    const pct = totalCount > 0 ? Math.round((discoveredCount / totalCount) * 100) : 0;

    const legendText =
      discoveredCount >= totalCount && totalCount > 0
        ? '👑 全レシピコンプリート！すごいシェフだね！'
        : `⭐ は ${charLabel} の大好物（激おこも一発仲直り！）`;

    const cardsHtml = recipesList
      .map((recipe) => {
        const discovered = discoveredSet.has(recipe.id);
        const isFav = favIds.includes(recipe.id);

        if (discovered) {
          const madeCount = getRecipeMadeCount(st, recipe.id);
          const stats = extractDishStats(recipe);
          const reqList = Array.isArray(recipe.requiredIngredients)
            ? recipe.requiredIngredients
            : (Array.isArray(recipe.ingredients) ? recipe.ingredients : []);
          const reqIngs = reqList
            .map((id) => getIngredientById(id)?.emoji || '')
            .filter(Boolean)
            .join(' ');

          return `
            <article class="ck-recipe-card ${isFav ? 'is-favorite' : ''}" data-ck-recipe-id="${escapeHtml(recipe.id)}">
              ${isFav ? '<span class="ck-recipe-fav-star">⭐ 大好物</span>' : ''}
              <div class="ck-recipe-svg-wrap" data-ck-book-svg="${escapeHtml(recipe.id)}"></div>
              <h2 class="ck-recipe-name">${escapeHtml(recipe.name)}</h2>
              <div class="ck-recipe-count">つくった回数: ${madeCount}回</div>
              <div class="ck-recipe-stats">🍰+${stats.hunger} 💖+${stats.mood}</div>
              ${reqIngs ? `<div class="ck-recipe-ings" aria-label="つかう食材">${escapeHtml(reqIngs)}</div>` : ''}
            </article>
          `;
        }

        // 未発見カード：シルエット「？？？」＋楽しいヒント
        const hintText = recipe.hint || 'いろいろな食材を2〜3個まぜて見つけよう！';
        return `
          <article class="ck-recipe-card is-locked ${isFav ? 'is-favorite' : ''}">
            ${isFav ? '<span class="ck-recipe-fav-star">⭐ 大好物</span>' : ''}
            <div class="ck-recipe-silhouette" aria-hidden="true">
              <span class="ck-silhouette-q">❓</span>
              <span class="ck-silhouette-lbl">？？？</span>
            </div>
            <h2 class="ck-recipe-name">？？？</h2>
            <p class="ck-recipe-hint">💡 ${escapeHtml(hintText)}</p>
          </article>
        `;
      })
      .join('');

    bookBodyEl.innerHTML = `
      <div class="ck-book-progress">
        <div class="ck-book-progress-top">
          <span>発見済み ${discoveredCount} / ${totalCount} 種</span>
          <span class="ck-book-pct">${pct}%</span>
        </div>
        <div
          class="ck-progress-track"
          role="progressbar"
          aria-label="レシピ図鑑の達成率"
          aria-valuemin="0"
          aria-valuemax="100"
          aria-valuenow="${pct}"
        >
          <div class="ck-progress-fill" style="width: ${pct}%;"></div>
        </div>
        <div class="ck-book-legend">${escapeHtml(legendText)}</div>
      </div>

      <div class="ck-book-grid">
        ${cardsHtml}
      </div>
    `;

    // 発見済みカードへ 2D SVG ミニプレビューを差し込み
    const recipeById = new Map(recipesList.map((r) => [r.id, r]));
    bookBodyEl.querySelectorAll('[data-ck-book-svg]').forEach((svgSlot) => {
      const recipeId = svgSlot.getAttribute('data-ck-book-svg');
      const recipe = recipeId ? recipeById.get(recipeId) : null;
      if (!recipe) return;
      const isFav = favIds.includes(recipe.id);
      try {
        const svgOut = renderDishCardSVG(recipe, { isFavorite: isFav, isNew: false });
        mountSvgContent(svgSlot, svgOut);
      } catch {
        svgSlot.textContent = recipe.emoji || '🍽️';
      }
    });

    if (savedScrollTop > 0) {
      bookBodyEl.scrollTop = savedScrollTop;
    }
  }

  // --------------------------------------------------------------------------
  // イベント配線（デリゲーション中心で軽量かつメモリリークなし）
  // --------------------------------------------------------------------------

  // ごはんモーダル：閉じるボタン
  foodCloseBtn.addEventListener('click', () => {
    if (activeTab === 'cook' && cookingPhase === 'mixing') return;
    playSfx('tap');
    closeFoodModal();
  });

  // ごはんモーダル：タブ切替（クリック＆キーボード左右矢印対応）
  const switchFoodTab = (nextTab) => {
    if (activeTab === 'cook' && cookingPhase === 'mixing') return;
    const normalized = nextTab === 'cook' ? 'cook' : 'quick';
    if (activeTab === normalized) return;
    activeTab = normalized;
    inlineNoticeText = '';
    playSfx('tap');
    renderFoodModalContent();
  };

  tabQuickBtn.addEventListener('click', () => switchFoodTab('quick'));
  tabCookBtn.addEventListener('click', () => switchFoodTab('cook'));

  foodDialog.querySelector('.ck-tabs').addEventListener('keydown', (event) => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault();
      const targetTab = activeTab === 'quick' ? 'cook' : 'quick';
      switchFoodTab(targetTab);
      (targetTab === 'quick' ? tabQuickBtn : tabCookBtn).focus();
    }
  });

  // ごはんモーダル本文：イベントデリゲーション
  foodBodyEl.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;

    // 1) 食べ方切替（ハムスター食い ／ フォーク食べ）
    const styleBtn = target.closest('[data-ck-eat-style]');
    if (styleBtn) {
      const style = styleBtn.dataset.ckEatStyle === 'fork' ? 'fork' : 'hamster';
      playSfx('tap');
      deps.onSelectEatStyle?.(style);
      renderFoodModalContent();
      return;
    }

    // 2) クイックおやつ1タップ実食
    const treatBtn = target.closest('[data-ck-treat]');
    if (treatBtn) {
      const treat = getTreats().find((t) => String(t.id) === treatBtn.dataset.ckTreat);
      if (!treat) return;
      const st = getState();
      const cost = Math.max(0, Number(treat.cost) || 0);
      if (cost > 0 && typeof st.coins === 'number' && st.coins < cost) {
        playSfx('error');
        showInlineNotice(`🪙 コインがあと${cost - st.coins}たりないよ！（無料のおやつや手づくり料理もおすすめ！）`);
        return;
      }
      playSfx('tap');
      closeFoodModal();
      deps.onQuickFeed?.(treat);
      return;
    }

    // 3) 「🧺 食材をさがしにいく」ボタン
    if (target.closest('#ck-open-forage-btn')) {
      playSfx('tap');
      closeFoodModal();
      deps.onOpenForage?.();
      return;
    }

    // 4) ボウル内の投入済みスロットをタップして食材を外す
    const slotBtn = target.closest('[data-ck-bowl-slot]');
    if (slotBtn && cookingPhase === 'select') {
      const idx = Number(slotBtn.dataset.ckBowlSlot);
      if (Number.isInteger(idx) && idx >= 0 && idx < selectedIngredients.length) {
        selectedIngredients.splice(idx, 1);
        inlineNoticeText = '';
        playSfx('tap');
        renderCookSelectTab();
      }
      return;
    }

    // 5) ボウル全クリア
    if (target.closest('#ck-bowl-clear-btn') && cookingPhase === 'select') {
      selectedIngredients = [];
      inlineNoticeText = '';
      playSfx('tap');
      renderCookSelectTab();
      return;
    }

    // 6) 倉庫の食材タイルをタップしてボウルへ追加
    const ingBtn = target.closest('[data-ck-ingredient]');
    if (ingBtn && cookingPhase === 'select') {
      const ingId = ingBtn.dataset.ckIngredient;
      const ing = getIngredientById(ingId);
      if (!ing) return;

      const pantry = getPantryMap(getState());
      const stock = getIngredientStock(pantry, ingId);
      const usedCount = selectedIngredients.filter((id) => id === ingId).length;

      if (stock <= 0) {
        playSfx('error');
        showInlineNotice(`🧺 「${ing.name}」の在庫がないよ！右上の「食材をさがしにいく」で集めよう`);
        const forageBtn = foodBodyEl.querySelector('#ck-open-forage-btn');
        if (forageBtn) {
          forageBtn.classList.remove('ck-pulse');
          void forageBtn.offsetWidth;
          forageBtn.classList.add('ck-pulse');
        }
        return;
      }

      if (selectedIngredients.length >= MAX_BOWL_SLOTS) {
        playSfx('error');
        showInlineNotice('🥣 ボウルはいっぱい（最大3個）！上のスロットをタップで外せるよ');
        return;
      }

      if (usedCount >= stock) {
        playSfx('error');
        showInlineNotice(`📦 「${ing.name}」は在庫の${stock}コ全部ボウルに入っているよ！`);
        return;
      }

      selectedIngredients.push(ingId);
      inlineNoticeText = '';
      playSfx('tap');
      renderCookSelectTab();
      return;
    }

    // 7) 「🍳 にぎってつくる！」開始ボタン
    if (target.closest('#ck-start-mix-btn') && cookingPhase === 'select') {
      if (selectedIngredients.length < MIN_BOWL_SLOTS || selectedIngredients.length > MAX_BOWL_SLOTS) {
        playSfx('error');
        showInlineNotice('🥣 食材を2〜3個えらんでから作ってね！');
        return;
      }

      const toConsume = [...selectedIngredients];
      const consumed =
        typeof deps.onConsumeIngredients === 'function'
          ? Boolean(deps.onConsumeIngredients(toConsume))
          : true;

      if (!consumed) {
        playSfx('error');
        reconcileBowlWithPantry();
        showInlineNotice('📦 食材の在庫がたりなかったみたい…もう一度えらんでね！');
        renderCookSelectTab();
        return;
      }

      // 在庫消費成功 → 超短い「にぎる・まぜる」ミニアクションへ滑らかに移行
      inlineNoticeText = '';
      resetMixingRuntime();
      mixingIngredients = toConsume;
      cookingPhase = 'mixing';
      playSfx('tap');
      renderFoodModalContent();

      // キーボード利用者にも分かりやすくボウルへフォーカス移動
      foodBodyEl.querySelector('#ck-mix-bowl-btn')?.focus();
    }
  });

  // ごはんモーダルフッター：ショートカット遷移
  foodFooterEl.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;

    if (target.closest('#ck-go-cook-tab')) {
      switchFoodTab('cook');
      return;
    }
    if (target.closest('#ck-go-book-from-quick') || target.closest('#ck-go-book-from-cook')) {
      playSfx('tap');
      closeFoodModal();
      openRecipeBook();
    }
  });

  // 完成品カード：「😋 たべさせる！」（3D実食＋図鑑反映＋仲直り発動）
  feedNowBtn.addEventListener('click', () => {
    const completed = pendingResult;
    if (!completed) {
      closeDialogModal(resultDialog);
      return;
    }
    // 二重タップ防止のため先にペンディング結果を消費してからモーダルを閉じる
    pendingResult = null;
    playSfx('tap');
    closeDialogModal(resultDialog);
    closeFoodModal();
    deps.onDishCompleted?.(completed);
  });

  // 完成品カード：「🍳 もう一品つくる」（続けてクッキング画面へ戻る）
  cookMoreBtn.addEventListener('click', () => {
    pendingResult = null;
    playSfx('tap');
    closeDialogModal(resultDialog);
    activeTab = 'cook';
    cookingPhase = 'select';
    selectedIngredients = [];
    if (!foodDialog.open) {
      openDialogModal(foodDialog);
    }
    renderFoodModalContent();
  });

  // レシピ図鑑モーダル：閉じる＆料理画面へジャンプ
  bookCloseBtn.addEventListener('click', () => {
    playSfx('tap');
    closeRecipeBook();
  });

  bookToCookBtn.addEventListener('click', () => {
    playSfx('tap');
    closeRecipeBook();
    openFoodModal('cook');
  });

  // 各ダイアログへライトディスミス（背景タップ閉じ）＆閉イベント安全処理を付与
  attachLightDismissSupport(
    foodDialog,
    '[data-ck-card]',
    () => !(activeTab === 'cook' && cookingPhase === 'mixing'),
    () => closeFoodModal()
  );
  attachLightDismissSupport(
    resultDialog,
    '[data-ck-result-card]',
    () => true,
    () => {
      pendingResult = null;
      closeDialogModal(resultDialog);
    }
  );
  attachLightDismissSupport(
    bookDialog,
    '[data-ck-book-card]',
    () => true,
    () => closeRecipeBook()
  );

  // ネイティブ close（Escやclosedby="any"等）で閉じた際も内部状態をクリーンに保つ
  resultDialog.addEventListener('close', () => {
    pendingResult = null;
  });
  foodDialog.addEventListener('close', () => {
    clearTimeout(inlineNoticeTimer);
    inlineNoticeText = '';
    if (cookingPhase !== 'mixing') {
      resetMixingRuntime();
    }
  });

  // --------------------------------------------------------------------------
  // 公開API（仕様準拠）
  // --------------------------------------------------------------------------

  /**
   * 「ごはん」2段構えモーダルを開きます。
   *
   * @param {'quick' | 'cook'} [initialTab='quick'] 初期表示タブ（'quick'=すぐあげる / 'cook'=いっしょにつくる）
   */
  function openFoodModal(initialTab = 'quick') {
    if (bookDialog.open) closeDialogModal(bookDialog);
    if (resultDialog.open) {
      pendingResult = null;
      closeDialogModal(resultDialog);
    }

    activeTab = initialTab === 'cook' ? 'cook' : 'quick';
    resetMixingRuntime();
    cookingPhase = 'select';
    inlineNoticeText = '';

    renderFoodModalContent();
    openDialogModal(foodDialog);
  }

  /**
   * 「ごはん」モーダル（および上に重なる完成品カード）を閉じます。
   */
  function closeFoodModal() {
    resetMixingRuntime();
    cookingPhase = 'select';
    pendingResult = null;
    clearTimeout(inlineNoticeTimer);
    inlineNoticeText = '';
    syncFoodDialogDismissPolicy();

    if (resultDialog.open) closeDialogModal(resultDialog);
    if (foodDialog.open) closeDialogModal(foodDialog);
  }

  /**
   * 「📖 レシピ図鑑」モーダルを開きます。
   */
  function openRecipeBook() {
    if (foodDialog.open || resultDialog.open) closeFoodModal();
    renderRecipeBookContent();
    openDialogModal(bookDialog);
  }

  /**
   * 「📖 レシピ図鑑」モーダルを閉じます。
   */
  function closeRecipeBook() {
    if (bookDialog.open) closeDialogModal(bookDialog);
  }

  /**
   * ごはんモーダル・完成品カード・レシピ図鑑のいずれかが開いているかを返します。
   *
   * @returns {boolean} 開いていれば `true`
   */
  function isOpen() {
    return Boolean(foodDialog.open || resultDialog.open || bookDialog.open);
  }

  /**
   * ゲーム状態・食材倉庫・図鑑データが更新された際に、現在開いているモーダルを安全に再描画します。
   * ※ まぜまぜミニアクション中はアニメーションを途切れさせないようヘッダー在庫数のみ更新します。
   */
  function refresh() {
    if (foodDialog.open) {
      if (activeTab === 'cook' && cookingPhase === 'mixing') {
        const st = getState();
        const headingEl = foodBodyEl.querySelector('#ck-pantry-total-heading');
        if (headingEl) {
          headingEl.textContent = `📦 無制限の食材倉庫（合計 ${getTotalPantryCount(getPantryMap(st))} コ）`;
        }
        foodCoinsEl.textContent = `🪙 ${Math.max(0, Math.floor(Number(st.coins) || 0))}`;
      } else {
        renderFoodModalContent();
      }
    }
    if (bookDialog.open) {
      renderRecipeBookContent();
    }
  }

  return {
    openFoodModal,
    closeFoodModal,
    openRecipeBook,
    closeRecipeBook,
    isOpen,
    refresh,
  };
}
