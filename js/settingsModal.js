import { renderIconSvg, STANDALONE_ICON_KEYS } from './icons.js';
import { buildShareUrl, encodeDataToShareHash } from './share.js';
import {
  addStandaloneItem,
  importAppData,
  resetToSampleData,
  setPendingImportData,
  setSettingsOpen,
  showToast,
  state
} from './state.js';
import { exportDataAsJson } from './storage.js';
import { escapeHtml } from './utils.js';

let standaloneModalOpen = false;
let standaloneIcon = 'scissors';
let shareState = {
  includeHistory: true,
  url: '',
  qrDataUrl: '',
  qrError: '',
  loading: false
};

export function openAddStandaloneModal() {
  standaloneModalOpen = true;
  setSettingsOpen(true);
}

async function generateSharePreview(modalEl, backdropEl) {
  shareState.loading = true;
  shareState.qrError = '';
  renderSettingsModal(modalEl, backdropEl);

  try {
    const hashToken = await encodeDataToShareHash(state.data, {
      includeHistory: shareState.includeHistory
    });
    const url = buildShareUrl(hashToken);
    shareState.url = url;

    try {
      const mod = await import('https://cdn.jsdelivr.net/npm/qrcode@1.5.4/+esm');
      const QRCode = mod.default || mod;
      shareState.qrDataUrl = await QRCode.toDataURL(url, {
        width: 240,
        margin: 2,
        errorCorrectionLevel: 'L'
      });
    } catch (qrErr) {
      console.warn('QR generation failed:', qrErr);
      shareState.qrDataUrl = '';
      shareState.qrError =
        url.length > 2600
          ? 'データ量が大きいためQRコードを生成できません。「実施履歴を含めない」にチェックを入れるか、下の共有URL／JSONエクスポートをご利用ください。'
          : 'QRコードの生成に失敗しました。下の共有URLをコピーしてご利用ください。';
    }
  } catch (err) {
    console.error('Share URL encoding failed:', err);
    shareState.qrError = '共有URLの作成に失敗しました。';
  } finally {
    shareState.loading = false;
    if (state.settingsOpen) {
      renderSettingsModal(modalEl, backdropEl);
    }
  }
}

export function renderSettingsModal(modalEl, backdropEl) {
  if (!state.settingsOpen) {
    modalEl.classList.add('hidden');
    backdropEl.classList.add('hidden');
    standaloneModalOpen = false;
    return;
  }

  if (state.pendingImportData) {
    const d = state.pendingImportData;
    const floorCount = (d.floors || []).length || 1;
    const roomCount = (d.rooms || []).length;
    const taskCount = (d.tasks || []).length;

    modalEl.innerHTML = `
      <div class="modal-header">
        <h2 id="settings-title" class="modal-title">共有された間取りを受信</h2>
        <button type="button" class="icon-btn" data-action="cancel-pending-import" aria-label="閉じる">✕</button>
      </div>
      <div class="modal-body">
        <div class="setting-card">
          <h3>この端末に間取りデータを読み込みますか？</h3>
          <p>フロア数: ${floorCount} ／ 部屋数: ${roomCount} ／ 項目数: ${taskCount}</p>
          <p style="margin-top:4px;">「読み込む」を押すと、現在この端末に保存されているデータは上書きされます。</p>
        </div>
        <div style="display:flex; gap:8px;">
          <button type="button" class="btn-secondary" style="flex:1;" data-action="cancel-pending-import">キャンセル</button>
          <button type="button" class="btn-primary" style="flex:1;" data-action="confirm-pending-import">読み込む</button>
        </div>
      </div>
    `;
  } else if (standaloneModalOpen) {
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
    const qrSectionHtml = shareState.loading
      ? '<p style="text-align:center; padding:12px;">QRコードを作成中...</p>'
      : shareState.url
        ? `
          <div class="qr-preview-box">
            ${
              shareState.qrDataUrl
                ? `<img src="${shareState.qrDataUrl}" alt="間取り共有QRコード" class="qr-image" />`
                : `<p style="color:#92400e; text-align:center;">${escapeHtml(shareState.qrError)}</p>`
            }
            <div class="share-url-row">
              <input type="text" id="share-url-input" class="share-url-input" value="${escapeHtml(shareState.url)}" readonly />
              <button type="button" class="btn-secondary-sm" data-action="copy-share-url">コピー</button>
            </div>
            <p style="font-size:0.72rem; text-align:center;">スマホのカメラでQRコードを読み取って開くと、そのまま取り込めます（URL長: ${shareState.url.length}文字）</p>
          </div>
        `
        : '';

    modalEl.innerHTML = `
      <div class="modal-header">
        <h2 id="settings-title" class="modal-title">設定・バックアップ</h2>
        <button type="button" class="icon-btn" data-action="close-modal" aria-label="閉じる">✕</button>
      </div>
      <div class="modal-body">
        <div class="setting-card">
          <h3>スマホへ送る（QRコード / 共有URL）</h3>
          <p>PCで作った間取りや項目を、ファイル保存なしでスマホへ直接転送します。</p>
          <label class="checkbox-label">
            <input type="checkbox" id="share-include-history" ${shareState.includeHistory ? 'checked' : ''} />
            <span>これまでの実施履歴も含める</span>
          </label>
          <button type="button" class="btn-primary" data-action="generate-share">QRコード・共有URLを作成</button>
          ${qrSectionHtml}
        </div>

        <div class="setting-card">
          <h3>データのバックアップ（JSON出力）</h3>
          <p>現在の間取り・家具・メンテナンス履歴をJSONファイルとして保存します。</p>
          <button type="button" class="btn-secondary" data-action="export-json">JSONをエクスポート</button>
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
  const closeAll = () => {
    if (state.pendingImportData) {
      setPendingImportData(null);
    }
    setSettingsOpen(false);
  };

  backdropEl.addEventListener('click', closeAll);

  modalEl.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const action = btn.dataset.action;

    if (action === 'close-modal') {
      setSettingsOpen(false);
    } else if (action === 'cancel-pending-import') {
      setPendingImportData(null);
      setSettingsOpen(false);
    } else if (action === 'confirm-pending-import') {
      const pending = state.pendingImportData;
      setPendingImportData(null);
      if (pending) {
        importAppData(pending);
      }
      setSettingsOpen(false);
    } else if (action === 'generate-share') {
      await generateSharePreview(modalEl, backdropEl);
    } else if (action === 'copy-share-url') {
      if (!shareState.url) return;
      try {
        await navigator.clipboard.writeText(shareState.url);
        showToast('共有URLをコピーしました');
      } catch {
        const input = document.getElementById('share-url-input');
        input?.select?.();
        showToast('URLを選択しました（Ctrl+Cでコピー）');
      }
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
    if (e.target.id === 'share-include-history') {
      shareState.includeHistory = e.target.checked;
      if (shareState.url) {
        await generateSharePreview(modalEl, backdropEl);
      }
      return;
    }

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
