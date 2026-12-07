import { renderIconSvg } from './icons.js';
import { getTasksForTarget, openTargetSheet, state } from './state.js';
import { escapeHtml, getTargetSummary } from './utils.js';

export function renderStandaloneView(containerEl) {
  const standaloneItems = state.data.items
    .filter((i) => i.type === 'standalone')
    .sort((a, b) => (a.order || 0) - (b.order || 0));

  if (standaloneItems.length === 0) {
    containerEl.innerHTML =
      '<p class="legend-hint">空間外の項目はまだありません。「+ 追加」から登録できます。</p>';
    return;
  }

  containerEl.innerHTML = standaloneItems
    .map((item) => {
      const tasks = getTasksForTarget('item', item.id);
      const summary = getTargetSummary(tasks);
      const cardStatusClass = summary.hasTasks ? `card-status-${summary.status}` : '';
      const badgeHtml = summary.hasTasks
        ? `<span class="legend-pill status-${summary.status}">${escapeHtml(summary.badgeText)}</span>`
        : '<span class="legend-pill status-empty">未設定</span>';

      const subText = summary.mostUrgentTask
        ? summary.mostUrgentTask.title
        : 'タップして項目を追加';

      return `
        <button type="button" class="standalone-card ${cardStatusClass}" data-item-id="${escapeHtml(item.id)}">
          <div class="standalone-card-top">
            <span class="standalone-icon-wrap">${renderIconSvg(item.icon, 16)}</span>
            ${badgeHtml}
          </div>
          <div class="standalone-name">${escapeHtml(item.name)}</div>
          <div class="standalone-sub">${escapeHtml(subText)}</div>
        </button>
      `;
    })
    .join('');
}

export function bindStandaloneEvents(containerEl) {
  containerEl.addEventListener('click', (e) => {
    const card = e.target.closest('.standalone-card');
    if (!card || !card.dataset.itemId) return;
    openTargetSheet('item', card.dataset.itemId);
  });
}
