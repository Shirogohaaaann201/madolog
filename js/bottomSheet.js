import { renderIconSvg } from './icons.js';
import {
  addTask,
  closeTargetSheet,
  completeTask,
  deleteItem,
  deleteTask,
  getTasksForTarget,
  state
} from './state.js';
import {
  escapeHtml,
  formatDateInputValue,
  formatDateJp,
  getNextDueText,
  getTaskStatus
} from './utils.js';

let expandedPastFormTaskId = null;

export function renderBottomSheet(sheetEl, backdropEl) {
  const sel = state.selectedTarget;
  if (!sel) {
    sheetEl.classList.add('hidden');
    backdropEl.classList.add('hidden');
    expandedPastFormTaskId = null;
    return;
  }

  let targetName = '';
  let targetSubtitle = '';
  let iconHtml = '';
  let iconBg = '#f1f5f9';
  let isItem = false;

  if (sel.targetType === 'room') {
    const room = state.data.rooms.find((r) => r.id === sel.targetId);
    if (!room) {
      closeTargetSheet();
      return;
    }
    targetName = room.name;
    targetSubtitle = '部屋・エリアのメンテナンス';
    iconBg = room.color;
    iconHtml = renderIconSvg('home', 18);
  } else {
    const item = state.data.items.find((i) => i.id === sel.targetId);
    if (!item) {
      closeTargetSheet();
      return;
    }
    isItem = true;
    targetName = item.name;
    const parentRoom = item.roomId
      ? state.data.rooms.find((r) => r.id === item.roomId)
      : null;
    targetSubtitle =
      item.type === 'standalone'
        ? '空間外のメンテナンス'
        : parentRoom
          ? `${parentRoom.name} の家具・設備`
          : '家具・設備';
    iconBg = parentRoom ? parentRoom.color : '#f1f5f9';
    iconHtml = renderIconSvg(item.icon, 18);
  }

  const tasks = getTasksForTarget(sel.targetType, sel.targetId);

  const tasksHtml =
    tasks.length === 0
      ? '<p class="legend-hint">まだメンテナンス項目がありません。下のフォームから追加できます。</p>'
      : tasks
          .map((task) => {
            const info = getTaskStatus(task);
            const dueText = getNextDueText(task);
            const recentHistory = (task.history || []).slice(0, 4);
            const showPastForm = expandedPastFormTaskId === task.id;

            const historyHtml =
              recentHistory.length > 0
                ? `<ul class="history-list">
                    ${recentHistory
                      .map(
                        (h) =>
                          `<li class="history-item"><span class="history-date">${escapeHtml(formatDateJp(h.doneAt))}</span><span>${escapeHtml(h.note || '実施')}</span></li>`
                      )
                      .join('')}
                  </ul>`
                : '<p class="legend-hint" style="margin:0">まだ実施履歴がありません</p>';

            const pastFormHtml = showPastForm
              ? `
                <form class="past-date-form" data-task-id="${escapeHtml(task.id)}">
                  <input type="date" name="doneDate" value="${formatDateInputValue()}" max="${formatDateInputValue()}" required />
                  <input type="text" name="note" placeholder="メモ（任意）" style="flex:1; min-width:110px;" />
                  <button type="submit" class="btn-secondary-sm">この日で記録</button>
                </form>
              `
              : '';

            return `
              <div class="task-card task-status-${info.status}">
                <div class="task-top">
                  <div>
                    <h3 class="task-title">${escapeHtml(task.title)}</h3>
                    <div class="task-meta">
                      <span class="legend-pill status-${info.status}">前回: ${escapeHtml(info.elapsedText)}</span>
                      <span>${escapeHtml(dueText)}</span>
                    </div>
                  </div>
                  <button type="button" class="task-done-btn" data-action="done-today" data-task-id="${escapeHtml(task.id)}">
                    今日やった！
                  </button>
                </div>

                ${historyHtml}
                ${pastFormHtml}

                <div class="task-actions-row">
                  <button type="button" class="btn-secondary-sm" data-action="toggle-past" data-task-id="${escapeHtml(task.id)}">
                    ${showPastForm ? '閉じる' : '過去の日付・メモで記録'}
                  </button>
                  <button type="button" class="btn-danger-ghost" data-action="delete-task" data-task-id="${escapeHtml(task.id)}">
                    削除
                  </button>
                </div>
              </div>
            `;
          })
          .join('');

  sheetEl.innerHTML = `
    <div class="sheet-handle" aria-hidden="true"></div>
    <div class="sheet-header">
      <div class="sheet-title-wrap">
        <div class="sheet-icon-badge" style="background:${iconBg}">${iconHtml}</div>
        <div>
          <h2 id="sheet-title" class="sheet-title">${escapeHtml(targetName)}</h2>
          <p class="sheet-subtitle">${escapeHtml(targetSubtitle)}</p>
        </div>
      </div>
      <div style="display:flex; align-items:center; gap:6px;">
        ${isItem ? `<button type="button" class="btn-danger-ghost" data-action="delete-item" data-item-id="${escapeHtml(sel.targetId)}">アイテム削除</button>` : ''}
        <button type="button" class="icon-btn" data-action="close-sheet" aria-label="閉じる">✕</button>
      </div>
    </div>
    <div class="sheet-body">
      ${tasksHtml}

      <form id="add-task-form" class="add-task-box">
        <strong style="font-size:0.84rem;">+ 新しいメンテナンス項目を追加</strong>
        <div class="form-row">
          <input type="text" name="title" class="form-input" placeholder="例：フィルター掃除、水拭き" required />
          <select name="spanDays" class="form-input" style="flex:0 0 auto; min-width:125px;">
            <option value="7">7日ごと</option>
            <option value="14">14日ごと</option>
            <option value="30">30日ごと</option>
            <option value="90">90日ごと</option>
            <option value="">スパン設定なし</option>
          </select>
        </div>
        <button type="submit" class="btn-primary">項目を追加する</button>
      </form>
    </div>
  `;

  sheetEl.classList.remove('hidden');
  backdropEl.classList.remove('hidden');
}

export function bindBottomSheetEvents(sheetEl, backdropEl) {
  backdropEl.addEventListener('click', () => closeTargetSheet());

  sheetEl.addEventListener('click', (e) => {
    const actionEl = e.target.closest('[data-action]');
    if (!actionEl) return;

    const action = actionEl.dataset.action;
    const taskId = actionEl.dataset.taskId;

    if (action === 'close-sheet') {
      closeTargetSheet();
    } else if (action === 'done-today' && taskId) {
      completeTask(taskId, new Date().toISOString(), '');
    } else if (action === 'toggle-past' && taskId) {
      expandedPastFormTaskId = expandedPastFormTaskId === taskId ? null : taskId;
      renderBottomSheet(sheetEl, backdropEl);
    } else if (action === 'delete-task' && taskId) {
      deleteTask(taskId);
    } else if (action === 'delete-item') {
      const itemId = actionEl.dataset.itemId;
      if (itemId) deleteItem(itemId);
    }
  });

  sheetEl.addEventListener('submit', (e) => {
    e.preventDefault();
    const form = e.target;

    if (form.id === 'add-task-form') {
      const sel = state.selectedTarget;
      if (!sel) return;
      const title = form.elements.title.value;
      const spanVal = form.elements.spanDays.value;
      addTask(sel.targetType, sel.targetId, title, spanVal ? Number(spanVal) : null);
      return;
    }

    if (form.classList.contains('past-date-form')) {
      const taskId = form.dataset.taskId;
      const dateStr = form.elements.doneDate.value;
      const note = form.elements.note.value;
      if (!taskId || !dateStr) return;
      const localDate = new Date(`${dateStr}T12:00:00`);
      expandedPastFormTaskId = null;
      completeTask(taskId, localDate.toISOString(), note);
    }
  });
}
