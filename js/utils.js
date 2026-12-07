// 日付・経過時間・ステータス計算ユーティリティ

export const ROOM_COLORS = [
  { name: 'スカイブルー', value: '#E0F2FE' },
  { name: 'ミントグリーン', value: '#DCFCE7' },
  { name: 'ペールイエロー', value: '#FEF9C3' },
  { name: 'ピーチピンク', value: '#FFE4E6' },
  { name: 'ラベンダー', value: '#F3E8FF' },
  { name: 'ウォームグレー', value: '#F1F5F9' },
  { name: 'クリーム', value: '#FEF3C7' },
  { name: 'アクア', value: '#CCFBF1' }
];

export function generateId(prefix = 'id') {
  const rand = Math.random().toString(36).slice(2, 7);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function getLocalDayStart(date) {
  const d = new Date(date);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function getElapsedDays(isoString, now = new Date()) {
  if (!isoString) return null;
  const doneDate = new Date(isoString);
  if (Number.isNaN(doneDate.getTime())) return null;
  const todayStart = getLocalDayStart(now);
  const doneStart = getLocalDayStart(doneDate);
  const diffMs = todayStart.getTime() - doneStart.getTime();
  return Math.max(0, Math.round(diffMs / (1000 * 60 * 60 * 24)));
}

export function formatElapsedText(diffDays) {
  if (diffDays === null || diffDays === undefined) return '未記録';
  if (diffDays === 0) return '今日';
  if (diffDays === 1) return '昨日';
  if (diffDays < 14) return `${diffDays}日前`;
  if (diffDays < 60) return `${Math.floor(diffDays / 7)}週間前`;
  return `${Math.floor(diffDays / 30)}ヶ月前`;
}

export function formatDateJp(isoString) {
  if (!isoString) return '未記録';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return '未記録';
  const y = d.getFullYear();
  const m = d.getMonth() + 1;
  const day = d.getDate();
  return `${y}/${m}/${day}`;
}

export function formatDateInputValue(date = new Date()) {
  const d = new Date(date);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getNextDueText(task, now = new Date()) {
  if (!task.recommendedSpanDays) return '目安スパン設定なし';
  if (!task.lastDoneAt) return `目安: ${task.recommendedSpanDays}日ごと`;
  const elapsed = getElapsedDays(task.lastDoneAt, now);
  const remaining = task.recommendedSpanDays - elapsed;
  if (remaining > 0) return `次の目安まで あと${remaining}日`;
  if (remaining === 0) return '今日あたりが目安';
  return `目安から ${Math.abs(remaining)}日経過（そろそろかも）`;
}

/**
 * 単一タスクの鮮度ステータスを計算する
 * - fresh: 目安の50%未満
 * - aging: 目安の50%〜100%
 * - due: 目安超過（ペナルティなしの優しいハイライト）
 * - neutral: スパン未設定（色変化なし）
 * - unrecorded: 未記録
 */
export function getTaskStatus(task, now = new Date()) {
  const diffDays = getElapsedDays(task.lastDoneAt, now);
  const elapsedText = formatElapsedText(diffDays);

  if (diffDays === null) {
    return {
      status: 'unrecorded',
      diffDays: null,
      elapsedText: '未記録',
      ratio: task.recommendedSpanDays ? 0.99 : -1
    };
  }

  if (!task.recommendedSpanDays) {
    return {
      status: 'neutral',
      diffDays,
      elapsedText,
      ratio: -1
    };
  }

  const ratio = diffDays / task.recommendedSpanDays;
  let status = 'fresh';
  if (ratio > 1.0) {
    status = 'due';
  } else if (ratio >= 0.5) {
    status = 'aging';
  }

  return {
    status,
    diffDays,
    elapsedText,
    ratio
  };
}

/**
 * 部屋・家具に紐づく複数タスクから代表ステータスを算出する
 */
export function getTargetSummary(tasks, now = new Date()) {
  if (!tasks || tasks.length === 0) {
    return {
      hasTasks: false,
      status: 'empty',
      badgeText: '',
      mostUrgentTask: null,
      taskCount: 0
    };
  }

  let bestTask = null;
  let bestInfo = null;
  let bestScore = -999;

  for (const task of tasks) {
    const info = getTaskStatus(task, now);
    // スパンありはratioを優先、スパンなしは経過日数で控えめに比較
    const score =
      info.ratio >= 0
        ? 1000 + info.ratio * 100
        : info.diffDays !== null
          ? info.diffDays
          : -1;

    if (score > bestScore) {
      bestScore = score;
      bestTask = task;
      bestInfo = info;
    }
  }

  return {
    hasTasks: true,
    status: bestInfo.status,
    badgeText: bestInfo.elapsedText,
    mostUrgentTask: bestTask,
    taskCount: tasks.length
  };
}

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
