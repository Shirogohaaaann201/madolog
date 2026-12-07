import { FURNITURE_ICON_KEYS, ICON_DEFINITIONS, renderIconSvg } from './icons.js';
import {
  addRoom,
  copyFloorLayout,
  deleteFloor,
  deleteRoom,
  getRoomsForFloor,
  setActiveRoomId,
  setEditTool,
  setFurnitureDraft,
  setGuideFloorId,
  state,
  updateFloor,
  updateRoom
} from './state.js';
import { escapeHtml, ROOM_COLORS } from './utils.js';

let showNewRoomForm = false;

export function renderEditorPanel(panelEl) {
  if (state.mode !== 'edit') {
    panelEl.classList.add('hidden');
    return;
  }

  panelEl.classList.remove('hidden');

  const activeFloor =
    (state.data.floors || []).find((f) => f.id === state.activeFloorId) || null;
  const floorRooms = getRoomsForFloor(state.activeFloorId);
  const activeRoom =
    floorRooms.find((r) => r.id === state.activeRoomId) || null;

  const roomChipsHtml = floorRooms
    .map((r) => {
      const isActive = r.id === state.activeRoomId && state.editTool === 'paint';
      return `
        <button type="button" class="room-chip ${isActive ? 'is-active' : ''}" data-action="select-room" data-room-id="${escapeHtml(r.id)}">
          <span class="room-color-dot" style="background:${escapeHtml(r.color)}"></span>
          <span>${escapeHtml(r.name)}</span>
        </button>
      `;
    })
    .join('');

  let subPanelHtml = '';

  if (state.editTool === 'paint') {
    const activeRoomEditor = activeRoom
      ? `
        <div class="editor-subform">
          <span style="font-weight:600;">選択中の部屋:</span>
          <input type="text" id="edit-room-name" value="${escapeHtml(activeRoom.name)}" aria-label="部屋名" style="width:120px;" />
          <div class="color-swatches">
            ${ROOM_COLORS.map(
              (c) =>
                `<button type="button" class="color-swatch ${activeRoom.color === c.value ? 'is-active' : ''}" style="background:${c.value}" data-action="set-room-color" data-color="${c.value}" title="${c.name}"></button>`
            ).join('')}
          </div>
          <button type="button" class="btn-danger-ghost" data-action="delete-active-room">この部屋を削除</button>
        </div>
      `
      : '<p class="legend-hint" style="margin:0">「+ 新しい部屋」を作成してマス目を塗ってください</p>';

    const newRoomFormHtml = showNewRoomForm
      ? `
        <form id="new-room-form" class="editor-subform">
          <input type="text" name="roomName" placeholder="例：書斎、ベランダ" required style="width:150px;" />
          <button type="submit" class="btn-primary" style="padding:5px 10px; font-size:0.78rem;">作成</button>
          <button type="button" class="btn-secondary-sm" data-action="cancel-new-room">キャンセル</button>
        </form>
      `
      : '';

    subPanelHtml = `
      <div class="room-chips-row">
        ${roomChipsHtml}
        <button type="button" class="btn-secondary-sm" data-action="toggle-new-room">+ 新しい部屋</button>
      </div>
      ${newRoomFormHtml}
      ${activeRoomEditor}
      <p class="legend-hint" style="margin:0">マス目をタップまたはドラッグして部屋を塗れます</p>
    `;
  } else if (state.editTool === 'erase') {
    subPanelHtml =
      '<p class="legend-hint" style="margin:0">マス目をタップ／ドラッグで部屋の塗りを消去。家具をタップすると家具を削除します。</p>';
  } else if (state.editTool === 'furniture') {
    const iconBtns = FURNITURE_ICON_KEYS.map((key) => {
      const def = ICON_DEFINITIONS[key];
      const active = state.furnitureDraft.icon === key ? 'is-active' : '';
      return `
        <button type="button" class="icon-pick-btn ${active}" data-action="pick-furniture-icon" data-icon="${key}" title="${def?.label || key}">
          ${renderIconSvg(key, 16)}
        </button>
      `;
    }).join('');

    subPanelHtml = `
      <div class="editor-subform" style="flex-direction:column; align-items:stretch;">
        <div style="display:flex; flex-wrap:wrap; align-items:center; gap:8px;">
          <label style="font-weight:600;">家具名:</label>
          <input type="text" id="furniture-draft-name" value="${escapeHtml(state.furnitureDraft.name)}" placeholder="例：エアコン、観葉植物" style="flex:1; min-width:140px;" />
        </div>
        <div class="icon-picker-row">${iconBtns}</div>
        <p class="legend-hint" style="margin:0">アイコンと名前を決めて、マップ上のマスをタップして配置します</p>
      </div>
    `;
  }

  const otherFloors = (state.data.floors || []).filter(
    (f) => f.id !== state.activeFloorId
  );

  const floorAssistHtml =
    otherFloors.length > 0
      ? `
        <div class="editor-subform" style="justify-content:space-between;">
          <div style="display:flex; flex-wrap:wrap; align-items:center; gap:6px;">
            <span style="font-weight:600;">下絵ガイド:</span>
            <select id="guide-floor-select" aria-label="下絵ガイドフロア">
              <option value="">なし</option>
              ${otherFloors
                .map(
                  (f) =>
                    `<option value="${escapeHtml(f.id)}" ${state.guideFloorId === f.id ? 'selected' : ''}>${escapeHtml(f.name)}を薄く表示</option>`
                )
                .join('')}
            </select>
          </div>
          <div style="display:flex; flex-wrap:wrap; align-items:center; gap:5px;">
            <select id="copy-source-floor" aria-label="コピー元フロア">
              ${otherFloors
                .map((f) => `<option value="${escapeHtml(f.id)}">${escapeHtml(f.name)}から</option>`)
                .join('')}
            </select>
            <button type="button" class="btn-secondary-sm" data-action="copy-floor-outline" title="敷地の外枠の形だけ1つの部屋としてコピー">外枠だけコピー</button>
            <button type="button" class="btn-secondary-sm" data-action="copy-floor-rooms" title="部屋割り・名前・色・掃除項目もまとめてコピー">部屋・項目ごとコピー</button>
          </div>
        </div>
      `
      : '';

  const floorControlsHtml = activeFloor
    ? `
      <div class="editor-subform" style="justify-content:space-between;">
        <div style="display:flex; align-items:center; gap:6px;">
          <span style="font-weight:600;">編集中のフロア:</span>
          <input type="text" id="edit-floor-name" value="${escapeHtml(activeFloor.name)}" aria-label="フロア名" style="width:96px;" />
        </div>
        ${state.data.floors.length > 1 ? `<button type="button" class="btn-danger-ghost" data-action="delete-active-floor">このフロアを削除</button>` : ''}
      </div>
      ${floorAssistHtml}
    `
    : '';

  panelEl.innerHTML = `
    ${floorControlsHtml}
    <div class="editor-tools-row">
      <button type="button" class="tool-btn ${state.editTool === 'paint' ? 'is-active' : ''}" data-action="tool-paint">
        部屋を塗る
      </button>
      <button type="button" class="tool-btn ${state.editTool === 'furniture' ? 'is-active' : ''}" data-action="tool-furniture">
        家具を置く
      </button>
      <button type="button" class="tool-btn ${state.editTool === 'erase' ? 'is-active' : ''}" data-action="tool-erase">
        消しゴム
      </button>
    </div>
    ${subPanelHtml}
  `;
}

export function bindEditorPanelEvents(panelEl) {
  panelEl.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const action = btn.dataset.action;

    if (action === 'tool-paint') {
      setEditTool('paint');
    } else if (action === 'tool-erase') {
      setEditTool('erase');
    } else if (action === 'tool-furniture') {
      setEditTool('furniture');
    } else if (action === 'select-room') {
      setActiveRoomId(btn.dataset.roomId);
    } else if (action === 'toggle-new-room') {
      showNewRoomForm = !showNewRoomForm;
      renderEditorPanel(panelEl);
    } else if (action === 'cancel-new-room') {
      showNewRoomForm = false;
      renderEditorPanel(panelEl);
    } else if (action === 'set-room-color' && state.activeRoomId) {
      updateRoom(state.activeRoomId, { color: btn.dataset.color });
    } else if (action === 'delete-active-room' && state.activeRoomId) {
      deleteRoom(state.activeRoomId);
    } else if (action === 'delete-active-floor' && state.activeFloorId) {
      deleteFloor(state.activeFloorId);
    } else if (action === 'copy-floor-outline' || action === 'copy-floor-rooms') {
      const selectEl = panelEl.querySelector('#copy-source-floor');
      const sourceId = selectEl?.value;
      if (sourceId) {
        copyFloorLayout(sourceId, action === 'copy-floor-outline' ? 'outline' : 'rooms');
      }
    } else if (action === 'pick-furniture-icon') {
      const iconKey = btn.dataset.icon;
      const label = ICON_DEFINITIONS[iconKey]?.label || state.furnitureDraft.name;
      setFurnitureDraft({ icon: iconKey, name: label });
    }
  });

  panelEl.addEventListener('change', (e) => {
    if (e.target.id === 'edit-room-name' && state.activeRoomId) {
      updateRoom(state.activeRoomId, { name: e.target.value });
    } else if (e.target.id === 'edit-floor-name' && state.activeFloorId) {
      updateFloor(state.activeFloorId, { name: e.target.value });
    } else if (e.target.id === 'guide-floor-select') {
      setGuideFloorId(e.target.value || null);
    }
  });

  panelEl.addEventListener('input', (e) => {
    if (e.target.id === 'furniture-draft-name') {
      state.furnitureDraft.name = e.target.value;
    }
  });

  panelEl.addEventListener('submit', (e) => {
    if (e.target.id === 'new-room-form') {
      e.preventDefault();
      const name = e.target.elements.roomName.value;
      showNewRoomForm = false;
      addRoom(name);
    }
  });
}
