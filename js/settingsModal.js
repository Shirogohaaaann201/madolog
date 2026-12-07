import {
  addStandaloneItem,
  importAppData,
  resetToSampleData,
  setSettingsOpen,
  showToast,
  state
} from './state.js';
import { exportDataAsJson } from './storage.js';
import { renderIconSvg, STANDALONE_ICON_KEYS } from './icons.js';

let standaloneModalOpen = false;
let standaloneIcon = 'scissors';

export function openAddStandaloneModal() {
  standaloneModalOpen = true;
  setSettingsOpen(true);
}

export function renderSettingsModal(modalEl, backdropEl) {
  if (!state.settingsOpen) {
    modalEl.classList.add('hidden');
    backdropEl.classList.add('hidden');
    standaloneModalOpen = false;
    return;
  }

  if (standaloneModalOpen) {
    const iconBtns = STANDALONE_ICON_KEYS.map((key) => {
      const active = standaloneIcon === key ? 'is-active' : '';
      return `<button type="button" class="icon-pick-btn ${active}" data-action="pick-standalone-icon" data-icon="${key}">${renderIconSvg(key, 16)}</button>`;
    }).join('');

    modalEl.innerHTML = `
      <div class="modal-header">
        <h2 id="settings-title" class="modal-title">空間外のメンテナンスを追加</h2>
        <button type="button" class="icon-btn" data-action="close-modal" aria-label="閉じる">✕</button>
      </div>
      <form id="add-standalone-form" class="modal-body">
        <div class="setting-card">
          <label for="standalone-name-input" style="font-size:0.84rem; font-weight:600;">項目名</label>
          <input id="standalone-name-input" name="name" type="text" class="form-input" placeholder="例：サブスク見直し、コンタクト購入" required />
          <label style="font-size:0.84rem; font-weight:600; margin-top:4px;">アイコン</label>
          <div class="icon-picker-row">${iconBtns}</div>
        </div>
        <button type="submit" class="btn-primary">追加する</button>
      </form>
    `;
  } else {
    modalEl.innerHTML = `
      <div class="modal-header">
        <h2 id="settings-title" class="modal-title">設定・バックアップ</h2>
        <button type="button" class="icon-btn" data-action="close-modal" aria-label="閉じる">✕</button>
      </div>
      <div class="modal-body">
        <div class="setting-card">
          <h3>データのバックアップ（JSON出力）</h3>
          <p>現在の間取り・家具・メンテナンス履歴をJSONファイルとして保存します。</p>
          <button type="button" class="btn-primary" data-action="export-json">JSONをエクスポート</button>
        </div>

        <div class="setting-card">
          <h3>データの復元（JSON読込）</h3>
          <p>保存したバックアップファイルからデータを復元します。</p>
          <input type="file" id="import-json-input" accept="application/json,.json" style="font-size:0.8rem;" />
        </div>

        <div class="setting-card">
          <h3>1LDKサンプル間取りを再読込</h3>
          <p>初回起動時のサンプル間取りデータに戻します（現在のデータは上書きされます）。</p>
          <button type="button" class="btn-secondary" data-action="load-sample">1LDKサンプルを読み込む</button>
        </div>
      </div>
    `;
  }

  modalEl.classList.remove('hidden');
  backdropEl.classList.remove('hidden');
}

export function bindSettingsModalEvents(modalEl, backdropEl) {
  backdropEl.addEventListener('click', () => setSettingsOpen(false));

  modalEl.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const action = btn.dataset.action;

    if (action === 'close-modal') {
      setSettingsOpen(false);
    } else if (action === 'export-json') {
      exportDataAsJson(state.data);
      showToast('JSONファイルを書き出しました');
    } else if (action === 'load-sample') {
      resetToSampleData();
      setSettingsOpen(false);
    } else if (action === 'pick-standalone-icon') {
      standaloneIcon = btn.dataset.icon;
      renderSettingsModal(modalEl, backdropEl);
    }
  });

  modalEl.addEventListener('change', async (e) => {
    if (e.target.id !== 'import-json-input') return;
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const ok = importAppData(parsed);
      if (ok) {
        setSettingsOpen(false);
      } else {
        showToast('無効なバックアップファイルです');
      }
    } catch {
      showToast('JSONの読み込みに失敗しました');
    }
  });

  modalEl.addEventListener('submit', (e) => {
    if (e.target.id === 'add-standalone-form') {
      e.preventDefault();
      const name = e.target.elements.name.value;
      addStandaloneItem(name, standaloneIcon);
      setSettingsOpen(false);
    }
  });
}
