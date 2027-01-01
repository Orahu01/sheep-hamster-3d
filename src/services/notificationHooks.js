/**
 * ============================================================================
 * ローカル通知フック・サービス (src/services/notificationHooks.js)
 * ============================================================================
 *
 * 【このモジュールの役割】
 * お世話リマインド通知（+6時間後のおなか空き通知、+24時間後の拗ね通知）の
 * スケジューリングおよび夜間おやすみ時間帯（23:00〜07:00）制御を提供します。
 *
 * 【Web版とAndroid APK（Capacitor）版の切り替え設計】
 * - Web版（既定）:
 *   `WebConsoleNotificationAdapter` を使用します。ブラウザの煩わしい通知許可
 *   ポップアップを一切出さず、メモリ上のキュー管理と `console.info` への
 *   構造化ログ出力のみで安全に動作確認ができます。
 *
 * - Android APK版（@capacitor/local-notifications 連携手順）:
 *   1. Capacitor プロジェクトへプラグインを追加します:
 *        npm install @capacitor/local-notifications
 *        npx cap sync android
 *   2. AndroidManifest.xml（Android 13+）に POST_NOTIFICATIONS 権限を追加し、
 *      起動時に `await LocalNotifications.requestPermissions()` を実行します。
 *   3. 任意で通知チャンネル（例: 'care_reminders'）を作成します:
 *        await LocalNotifications.createChannel({
 *          id: 'care_reminders',
 *          name: 'お世話リマインド',
 *          description: 'ひつじハムスターからのおなか・ごきげんお知らせ',
 *          importance: 3,
 *        });
 *   4. 下記のような薄いアダプターを用意し、`notificationService.setAdapter(...)`
 *      へ渡すだけでゲーム本体側のコードを一切変更せずに実機通知へ切り替えられます:
 *
 *      ```js
 *      import { LocalNotifications } from '@capacitor/local-notifications';
 *
 *      class CapacitorLocalNotificationAdapter {
 *        constructor() {
 *          this._cache = [];
 *        }
 *        async schedule(notifications) {
 *          this._cache = [...notifications];
 *          await LocalNotifications.schedule({
 *            notifications: notifications.map((n) => ({
 *              id: n.id,
 *              title: n.title,
 *              body: n.body,
 *              schedule: { at: n.schedule.at },
 *              channelId: 'care_reminders',
 *              extra: n.extra,
 *            })),
 *          });
 *        }
 *        async cancel(ids) {
 *          this._cache = this._cache.filter((n) => !ids.includes(n.id));
 *          await LocalNotifications.cancel({
 *            notifications: ids.map((id) => ({ id })),
 *          });
 *        }
 *        async cancelAll() {
 *          const { notifications } = await LocalNotifications.getPending();
 *          this._cache = [];
 *          if (notifications.length > 0) {
 *            await LocalNotifications.cancel({ notifications });
 *          }
 *        }
 *        getPending() {
 *          return this._cache.map((n) => ({
 *            ...n,
 *            schedule: { at: new Date(n.schedule.at.getTime()) },
 *          }));
 *        }
 *      }
 *
 *      // 起動時の差し替え例:
 *      notificationService.setAdapter(new CapacitorLocalNotificationAdapter());
 *      ```
 */

// ============================================================================
// 定数定義
// ============================================================================

/**
 * 夜間おやすみ時間帯（通知を控えるローカル時刻範囲）。
 * 23:00 以上、または 07:00 未満（23:00〜06:59:59.999）をサイレント帯とします。
 */
export const QUIET_HOURS = Object.freeze({
  startHour: 23,
  endHour: 7,
});

/** お世話リマインド通知の固定ID（再予約時に上書き・キャンセルしやすくするため固定） */
export const CARE_NOTIFICATION_IDS = Object.freeze({
  HUNGRY_6H: 1001,
  SULK_24H: 1002,
});

/** 既定の通知文言（キャラクター定義に notificationMessages がない場合のフォールバック） */
export const DEFAULT_NOTIFICATION_MESSAGES = Object.freeze({
  title: 'ひつじハムスター',
  hungry6h: 'おなかすいたよ〜',
  sulk24h: '最近かまってくれないじゃん…（拗ね）',
});

/** 翌朝延期モード（defer_morning）時に繰り越す時刻（07:05） */
const DEFER_MORNING_MINUTE = 5;

/** 1時間あたりのミリ秒数 */
const MS_PER_HOUR = 3600000;

// ============================================================================
// 内部ユーティリティ
// ============================================================================

/**
 * Date / タイムスタンプ / ISO文字列を新しい Date インスタンスへ安全に変換します。
 * 呼び出し元の Date オブジェクトを誤って破壊しないよう常にクローンします。
 *
 * @param {Date | number | string} input
 * @returns {Date}
 */
function toSafeDate(input) {
  const d = input instanceof Date ? new Date(input.getTime()) : new Date(input);
  if (Number.isNaN(d.getTime())) {
    throw new TypeError(`無効な日時が指定されました: ${String(input)}`);
  }
  return d;
}

/**
 * ログ表示用の読みやすいローカル時刻文字列 (`YYYY/MM/DD HH:MM`) を生成します。
 *
 * @param {Date} date
 * @returns {string}
 */
function formatLocalDateTime(date) {
  const yyyy = String(date.getFullYear());
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const mi = String(date.getMinutes()).padStart(2, '0');
  return `${yyyy}/${mm}/${dd} ${hh}:${mi}`;
}

/**
 * アダプターメソッドの戻り値が Promise（Capacitor 等の非同期実装）だった場合、
 * 未処理の Promise Rejection でアプリが落ちないよう安全にエラーハンドリングします。
 *
 * @param {unknown} result
 * @param {string} actionLabel
 */
function handlePossiblePromise(result, actionLabel) {
  if (result && typeof result.then === 'function') {
    result.catch((err) => {
      console.warn(`[NotificationHook] ${actionLabel} で非同期エラーが発生しました:`, err);
    });
  }
}

// ============================================================================
// 夜間おやすみ時間帯（23:00〜07:00）判定・補正ユーティリティ
// ============================================================================

/**
 * 指定日時が夜間おやすみ時間帯（23:00〜07:00）に該当するか判定します。
 * - `22:59` -> `false`（通知OK）
 * - `23:00` -> `true`（おやすみ帯）
 * - `03:30` -> `true`（おやすみ帯）
 * - `06:59` -> `true`（おやすみ帯）
 * - `07:00` -> `false`（通知OK）
 *
 * @param {Date | number | string} date 判定する日時（ローカル時刻）
 * @returns {boolean} 夜間おやすみ時間帯なら true
 */
export function isQuietHour(date) {
  const d = toSafeDate(date);
  const hour = d.getHours();
  const { startHour, endHour } = QUIET_HOURS;

  if (startHour > endHour) {
    // 日をまたぐ設定（例: 23:00 〜 07:00）
    return hour >= startHour || hour < endHour;
  }
  // 同一日内の設定（例: 01:00 〜 06:00）
  return hour >= startHour && hour < endHour;
}

/**
 * 予定通知時刻に対して夜間おやすみ時間帯（23:00〜07:00）ルールを適用します。
 *
 * @param {Date | number | string} targetDate 元の通知予定時刻
 * @param {'skip' | 'defer_morning'} [mode='skip']
 *   - `'skip'`（既定）: 23:00〜07:00 に入る場合は `null` を返し、夜間通知を予約しません。
 *   - `'defer_morning'`: 23:00〜07:00 に入る場合は次の朝 `07:05`（ローカル時刻）へ繰り越します。
 * @returns {Date | null} 調整後の通知時刻（スキップ時は `null`）
 */
export function adjustForQuietHours(targetDate, mode = 'skip') {
  const d = toSafeDate(targetDate);

  // おやすみ時間帯でなければそのまま（クローン済み Date を）返す
  if (!isQuietHour(d)) {
    return d;
  }

  // 翌朝 07:05 へ延期するモード
  if (mode === 'defer_morning') {
    const deferred = new Date(d.getTime());
    // 23時台なら翌日、00〜06時台なら同日の 07:05:00.000 へ設定
    if (deferred.getHours() >= QUIET_HOURS.startHour) {
      deferred.setDate(deferred.getDate() + 1);
    }
    deferred.setHours(QUIET_HOURS.endHour, DEFER_MORNING_MINUTE, 0, 0);
    return deferred;
  }

  // 既定モード ('skip'): 夜間帯の通知は予約しない
  return null;
}

// ============================================================================
// Web 開発・ブラウザ実行向けデフォルトアダプター
// ============================================================================

/**
 * ブラウザ環境およびテスト環境向けのデフォルト通知アダプター。
 * 通知予約をメモリ上のキューで管理し、必要に応じてコンソールへ構造化ログを出力します。
 * ブラウザの Notification API 許可ダイアログを出さないため、Webプレイ体験を阻害しません。
 */
export class WebConsoleNotificationAdapter {
  /**
   * @param {{ debug?: boolean }} [options={}]
   */
  constructor({ debug = true } = {}) {
    this._debug = Boolean(debug);
    /** @type {Map<number, object>} */
    this._queue = new Map();
  }

  /**
   * 通知一覧を予約キューへ登録します（同一 ID は最新内容で上書き）。
   *
   * @param {Array<{ id: number, title: string, body: string, schedule: { at: Date }, extra?: object }>} notifications
   */
  schedule(notifications) {
    if (!Array.isArray(notifications)) return;

    for (const item of notifications) {
      if (!item || typeof item.id !== 'number') continue;
      const cloned = {
        id: item.id,
        title: String(item.title ?? ''),
        body: String(item.body ?? ''),
        schedule: { at: toSafeDate(item.schedule?.at ?? new Date()) },
        extra: item.extra ? { ...item.extra } : {},
      };
      this._queue.set(cloned.id, cloned);

      if (this._debug) {
        console.info(
          '[NotificationHook]',
          `通知を予約しました (ID:${cloned.id} / ${formatLocalDateTime(cloned.schedule.at)})`,
          {
            id: cloned.id,
            title: cloned.title,
            body: cloned.body,
            at: cloned.schedule.at.toISOString(),
            extra: cloned.extra,
          }
        );
      }
    }
  }

  /**
   * 指定 ID 群の予約済み通知をキャンセルします。
   *
   * @param {number[]} ids
   */
  cancel(ids) {
    if (!Array.isArray(ids) || ids.length === 0) return;

    const removedIds = [];
    for (const id of ids) {
      if (this._queue.delete(id)) {
        removedIds.push(id);
      }
    }

    if (this._debug && removedIds.length > 0) {
      console.info('[NotificationHook]', `既存の通知予約をキャンセルしました: ID=${removedIds.join(', ')}`);
    }
  }

  /**
   * 予約されているすべての通知をキャンセルします。
   */
  cancelAll() {
    const count = this._queue.size;
    this._queue.clear();
    if (this._debug && count > 0) {
      console.info('[NotificationHook]', `予約中の全通知（${count}件）をキャンセルしました。`);
    }
  }

  /**
   * 現在予約中の通知一覧を発火予定時刻の昇順で返します（デバッグ・確認用）。
   *
   * @returns {Array<{ id: number, title: string, body: string, schedule: { at: Date }, extra: object }>}
   */
  getPending() {
    return Array.from(this._queue.values())
      .sort((a, b) => a.schedule.at.getTime() - b.schedule.at.getTime())
      .map((item) => ({
        id: item.id,
        title: item.title,
        body: item.body,
        schedule: { at: new Date(item.schedule.at.getTime()) },
        extra: { ...item.extra },
      }));
  }
}

// ============================================================================
// 通知サービスファクトリ
// ============================================================================

/**
 * お世話リマインド通知サービスを生成します。
 * ゲーム本体（お世話完了時・アプリ非アクティブ時・起動時など）から本サービスの
 * `scheduleCareReminders(state, character)` を呼び出すだけで、
 * Web では安全にコンソール記録、APK では Capacitor 実機通知へシームレスに連携します。
 *
 * @param {{
 *   adapter?: object,
 *   quietMode?: 'skip' | 'defer_morning',
 *   debug?: boolean
 * }} [options={}]
 * @returns {{
 *   scheduleCareReminders: (state: object, character?: object, now?: Date) => { scheduled: object[], skipped: object[] },
 *   cancelAll: () => void,
 *   getScheduled: () => object[],
 *   setAdapter: (newAdapter: object) => void
 * }}
 */
export function createNotificationService({
  adapter = null,
  quietMode = 'skip',
  debug = true,
} = {}) {
  let activeAdapter = adapter || new WebConsoleNotificationAdapter({ debug });
  const normalizedQuietMode = quietMode === 'defer_morning' ? 'defer_morning' : 'skip';

  /**
   * アダプターの必須インターフェースを検証します。
   * @param {object} candidate
   */
  function validateAdapter(candidate) {
    if (
      !candidate ||
      typeof candidate.schedule !== 'function' ||
      (typeof candidate.cancel !== 'function' && typeof candidate.cancelAll !== 'function')
    ) {
      throw new TypeError(
        '通知アダプターには schedule メソッドと cancel または cancelAll メソッドが必要です。'
      );
    }
  }

  validateAdapter(activeAdapter);

  /**
   * +6時間後（おなか空き）および +24時間後（拗ね）の2件のお世話通知を予約します。
   * - まず前回のお世話リマインド（ID: 1001, 1002）をキャンセルして重複を防ぎます。
   * - 各トリガーに対して 23:00〜07:00 夜間おやすみ時間帯チェックを行います。
   * - 既定 (`quietMode: 'skip'`) では、夜間帯に該当する通知は予約せず `skipped` に記録します。
   *
   * @param {object} state 現在のゲーム状態
   * @param {object} [character=null] キャラクター定義（`name`, `id`, `notificationMessages` 等）
   * @param {Date | number | string} [now=new Date()] 基準となる現在日時
   * @returns {{ scheduled: object[], skipped: object[] }}
   */
  function scheduleCareReminders(state, character = null, now = new Date()) {
    const baseNow = toSafeDate(now);
    const careIds = [CARE_NOTIFICATION_IDS.HUNGRY_6H, CARE_NOTIFICATION_IDS.SULK_24H];

    // 1. 既存のお世話リマインドを先にキャンセルして重複通知を防止
    if (typeof activeAdapter.cancel === 'function') {
      handlePossiblePromise(activeAdapter.cancel(careIds), '既存リマインドのキャンセル');
    } else if (typeof activeAdapter.cancelAll === 'function') {
      handlePossiblePromise(activeAdapter.cancelAll(), '全通知キャンセル');
    }

    // 2. キャラクター別の通知タイトル・文言を解決
    //    文字列形式（"おなかすいたよ〜"）とオブジェクト形式（{ title, body }）の両方に対応します。
    const fallbackTitle =
      character?.displayName ||
      character?.name ||
      DEFAULT_NOTIFICATION_MESSAGES.title;

    const resolveMessageTemplate = (entry, defaultBody) => {
      if (typeof entry === 'string' && entry.trim().length > 0) {
        return { title: fallbackTitle, body: entry };
      }
      if (entry && typeof entry === 'object') {
        return {
          title:
            typeof entry.title === 'string' && entry.title.trim().length > 0
              ? entry.title
              : fallbackTitle,
          body:
            typeof entry.body === 'string' && entry.body.trim().length > 0
              ? entry.body
              : defaultBody,
        };
      }
      return { title: fallbackTitle, body: defaultBody };
    };

    const hungry6hMsg = resolveMessageTemplate(
      character?.notificationMessages?.hungry6h,
      DEFAULT_NOTIFICATION_MESSAGES.hungry6h
    );

    const sulk24hMsg = resolveMessageTemplate(
      character?.notificationMessages?.sulk24h,
      DEFAULT_NOTIFICATION_MESSAGES.sulk24h
    );

    // 3. 2つのリマインド候補（+6時間後 / +24時間後）を構築
    const candidates = [
      {
        id: CARE_NOTIFICATION_IDS.HUNGRY_6H,
        tag: 'hungry_6h',
        offsetHours: 6,
        title: hungry6hMsg.title,
        body: hungry6hMsg.body,
        rawAt: new Date(baseNow.getTime() + 6 * MS_PER_HOUR),
      },
      {
        id: CARE_NOTIFICATION_IDS.SULK_24H,
        tag: 'sulk_24h',
        offsetHours: 24,
        title: sulk24hMsg.title,
        body: sulk24hMsg.body,
        rawAt: new Date(baseNow.getTime() + 24 * MS_PER_HOUR),
      },
    ];

    /** @type {object[]} */
    const scheduled = [];
    /** @type {object[]} */
    const skipped = [];

    // 4. 夜間おやすみ時間帯（23:00〜07:00）制御を適用して振り分け
    for (const candidate of candidates) {
      const adjustedAt = adjustForQuietHours(candidate.rawAt, normalizedQuietMode);

      if (adjustedAt === null) {
        const skipRecord = {
          id: candidate.id,
          tag: candidate.tag,
          title: candidate.title,
          body: candidate.body,
          originalAt: candidate.rawAt,
          reason: 'quiet_hours',
          message: `夜間おやすみ時間帯（${QUIET_HOURS.startHour}:00〜0${QUIET_HOURS.endHour}:00）にあたるため通知予約をスキップしました。`,
        };
        skipped.push(skipRecord);

        if (debug) {
          console.info(
            '[NotificationHook]',
            `夜間おやすみ時間帯（23:00〜07:00）のためスキップしました (ID:${candidate.id} / 予定:${formatLocalDateTime(candidate.rawAt)} / "${candidate.body}")`
          );
        }
        continue;
      }

      const deferredFromQuietHours = adjustedAt.getTime() !== candidate.rawAt.getTime();
      const notificationItem = {
        id: candidate.id,
        title: candidate.title,
        body: candidate.body,
        schedule: { at: adjustedAt },
        extra: {
          tag: candidate.tag,
          offsetHours: candidate.offsetHours,
          characterId: character?.id || state?.characterId || 'sheep_hamster',
          sulkLevelAtSchedule: Number.isFinite(state?.sulkLevel) ? state.sulkLevel : 0,
          deferredFromQuietHours,
          originalAt: candidate.rawAt.toISOString(),
        },
      };

      if (debug && deferredFromQuietHours) {
        console.info(
          '[NotificationHook]',
          `夜間おやすみ時間帯（23:00〜07:00）を回避し、翌朝へ繰り越しました (ID:${candidate.id} / ${formatLocalDateTime(candidate.rawAt)} -> ${formatLocalDateTime(adjustedAt)})`
        );
      }

      scheduled.push(notificationItem);
    }

    // 5. スキップされなかった通知のみアダプターへ一括予約
    if (scheduled.length > 0) {
      handlePossiblePromise(activeAdapter.schedule(scheduled), 'お世話リマインド予約');
    }

    return { scheduled, skipped };
  }

  /**
   * 予約済みの通知をすべてキャンセルします。
   */
  function cancelAll() {
    if (typeof activeAdapter.cancelAll === 'function') {
      handlePossiblePromise(activeAdapter.cancelAll(), '全通知キャンセル');
      return;
    }
    const pending = getScheduled();
    const ids = pending.map((item) => item.id).filter((id) => typeof id === 'number');
    if (ids.length > 0 && typeof activeAdapter.cancel === 'function') {
      handlePossiblePromise(activeAdapter.cancel(ids), '全通知キャンセル');
    }
  }

  /**
   * 現在予約中の通知一覧を返します（デバッグパネル・テストでの状態確認用）。
   *
   * @returns {object[]}
   */
  function getScheduled() {
    if (typeof activeAdapter.getPending === 'function') {
      const pending = activeAdapter.getPending();
      return Array.isArray(pending) ? pending : [];
    }
    return [];
  }

  /**
   * 通知アダプターを実行時に差し替えます。
   * 例: Capacitor 実行環境を検出した際に `CapacitorLocalNotificationAdapter` へ切り替える用途。
   *
   * @param {object} newAdapter
   */
  function setAdapter(newAdapter) {
    validateAdapter(newAdapter);
    activeAdapter = newAdapter;
    if (debug) {
      console.info('[NotificationHook]', '通知アダプターを切り替えました。');
    }
  }

  return {
    scheduleCareReminders,
    cancelAll,
    getScheduled,
    setAdapter,
  };
}
