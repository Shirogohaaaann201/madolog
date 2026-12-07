import { renderIconSvg } from './icons.js';
import {
  addFloor,
  deleteItem,
  eraseCell,
  getFurnitureForFloor,
  getRoomAt,
  getRoomsForFloor,
  getTasksForTarget,
  openTargetSheet,
  paintCell,
  placeFurnitureAt,
  setActiveFloorId,
  state
} from './state.js';
import { escapeHtml, getTargetSummary } from './utils.js';

let isPointerDown = false;
let lastPaintedKey = null;

function hasFloorDueTask(floorId) {
  const rooms = getRoomsForFloor(floorId);
  const furns = getFurnitureForFloor(floorId);
  for (const r of rooms) {
    const sum = getTargetSummary(getTasksForTarget('room', r.id));
    if (sum.status === 'due') return true;
  }
  for (const f of furns) {
    const sum = getTargetSummary(getTasksForTarget('item', f.id));
    if (sum.status === 'due') return true;
  }
  return false;
}

export function renderFloorTabs(tabsEl) {
  const floors = [...(state.data.floors || [])].sort(
    (a, b) => (a.order || 0) - (b.order || 0)
  );
  const nextLabel = `${floors.length + 1}階`;

  const tabsHtml = floors
    .map((f) => {
      const isActive = f.id === state.activeFloorId;
      const hasDue = hasFloorDueTask(f.id);
      return `
        <button type="button" class="floor-tab-btn ${isActive ? 'is-active' : ''}" role="tab" aria-selected="${isActive}" data-floor-id="${escapeHtml(f.id)}">
          <span>${escapeHtml(f.name)}</span>
          ${hasDue ? '<span class="floor-due-dot" title="そろそろかも"></span>' : ''}
        </button>
      `;
    })
    .join('');

  tabsEl.innerHTML = `
    ${tabsHtml}
    <button type="button" class="floor-add-btn" data-action="add-floor">+ ${escapeHtml(nextLabel)}を追加</button>
  `;
}

export function bindFloorTabsEvents(tabsEl) {
  tabsEl.addEventListener('click', (e) => {
    const addBtn = e.target.closest('[data-action="add-floor"]');
    if (addBtn) {
      addFloor();
      return;
    }
    const tabBtn = e.target.closest('.floor-tab-btn');
    if (tabBtn && tabBtn.dataset.floorId) {
      setActiveFloorId(tabBtn.dataset.floorId);
    }
  });
}

function buildCellLookups(floorId) {
  const floorRooms = getRoomsForFloor(floorId);
  const floorItems = getFurnitureForFloor(floorId);

  const roomByKey = new Map();
  for (const room of floorRooms) {
    for (const c of room.cells) {
      roomByKey.set(`${c.x},${c.y}`, room);
    }
  }

  const furnitureByKey = new Map();
  for (const item of floorItems) {
    if (item.position) {
      furnitureByKey.set(`${item.position.x},${item.position.y}`, item);
    }
  }

  return { floorRooms, floorItems, roomByKey, furnitureByKey };
}

function getRoomLabelAnchors(rooms, furnitureByKey) {
  const anchors = new Map();
  for (const room of rooms) {
    if (!room.cells || room.cells.length === 0) continue;
    const sumX = room.cells.reduce((acc, c) => acc + c.x, 0);
    const sumY = room.cells.reduce((acc, c) => acc + c.y, 0);
    const cx = sumX / room.cells.length;
    const cy = sumY / room.cells.length;

    // 家具が置かれていないセルを優先し、重心に最も近いセルをラベル位置にする
    const emptyCells = room.cells.filter(
      (c) => !furnitureByKey.has(`${c.x},${c.y}`)
    );
    const candidates = emptyCells.length > 0 ? emptyCells : room.cells;

    let best = candidates[0];
    let bestDist = Infinity;
    for (const c of candidates) {
      const dist = (c.x - cx) ** 2 + (c.y - cy) ** 2;
      if (dist < bestDist) {
        bestDist = dist;
        best = c;
      }
    }
    anchors.set(`${best.x},${best.y}`, room);
  }
  return anchors;
}

export function renderMapView(gridEl) {
  const { cols, rows } = state.data.gridConfig;
  const isEdit = state.mode === 'edit';

  gridEl.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
  gridEl.classList.toggle('is-edit-mode', isEdit);

  const { floorRooms, floorItems, roomByKey, furnitureByKey } = buildCellLookups(state.activeFloorId);
  const labelAnchors = getRoomLabelAnchors(floorRooms, furnitureByKey);

  // 編集モード時の下絵（ガイドフロア）セルセット
  const guideCellSet = new Set();
  if (isEdit && state.guideFloorId && state.guideFloorId !== state.activeFloorId) {
    for (const gr of getRoomsForFloor(state.guideFloorId)) {
      for (const c of gr.cells || []) {
        guideCellSet.add(`${c.x},${c.y}`);
      }
    }
  }

  // 各部屋・家具のサマリーを事前計算
  const roomSummaries = new Map();
  for (const room of floorRooms) {
    const tasks = getTasksForTarget('room', room.id);
    roomSummaries.set(room.id, getTargetSummary(tasks));
  }

  const itemSummaries = new Map();
  for (const item of floorItems) {
    const tasks = getTasksForTarget('item', item.id);
    itemSummaries.set(item.id, getTargetSummary(tasks));
  }

  const wallColor = 'rgba(51, 65, 85, 0.28)';
  const fragments = [];

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const key = `${x},${y}`;
      const room = roomByKey.get(key) || null;
      const furniture = furnitureByKey.get(key) || null;
      const anchorRoom = labelAnchors.get(key) || null;

      const classes = ['grid-cell'];
      const styles = [];

      if (room) {
        classes.push('has-room');
        styles.push(`background-color:${room.color}`);

        const summary = roomSummaries.get(room.id);
        if (!isEdit && summary && (summary.status === 'aging' || summary.status === 'due')) {
          classes.push(`room-status-${summary.status}`);
        }

        // 隣接セルが別の部屋または空白なら壁線を描画
        const topSame = roomByKey.get(`${x},${y - 1}`)?.id === room.id;
        const rightSame = roomByKey.get(`${x + 1},${y}`)?.id === room.id;
        const bottomSame = roomByKey.get(`${x},${y + 1}`)?.id === room.id;
        const leftSame = roomByKey.get(`${x - 1},${y}`)?.id === room.id;

        if (!topSame) styles.push(`border-top:1.5px solid ${wallColor}`);
        if (!rightSame) styles.push(`border-right:1.5px solid ${wallColor}`);
        if (!bottomSame) styles.push(`border-bottom:1.5px solid ${wallColor}`);
        if (!leftSame) styles.push(`border-left:1.5px solid ${wallColor}`);
      } else if (guideCellSet.has(key)) {
        classes.push('is-guide-cell');
        const guideWall = 'rgba(100, 116, 139, 0.45)';
        if (!guideCellSet.has(`${x},${y - 1}`)) styles.push(`border-top:1.5px dashed ${guideWall}`);
        if (!guideCellSet.has(`${x + 1},${y}`)) styles.push(`border-right:1.5px dashed ${guideWall}`);
        if (!guideCellSet.has(`${x},${y + 1}`)) styles.push(`border-bottom:1.5px dashed ${guideWall}`);
        if (!guideCellSet.has(`${x - 1},${y}`)) styles.push(`border-left:1.5px dashed ${guideWall}`);
      }

      let innerHtml = '';

      if (anchorRoom) {
        const summary = roomSummaries.get(anchorRoom.id);
        const badgeHtml =
          summary && summary.hasTasks
            ? `<span class="room-label-badge status-${summary.status}">${escapeHtml(summary.badgeText)}</span>`
            : '';
        innerHtml += `
          <div class="room-label-anchor">
            <div class="room-label-box">
              <span class="room-label-name">${escapeHtml(anchorRoom.name)}</span>
              ${badgeHtml}
            </div>
          </div>
        `;
      }

      if (furniture) {
        const fSum = itemSummaries.get(furniture.id);
        const statusCls = fSum && fSum.hasTasks ? `item-status-${fSum.status}` : '';
        const dotHtml =
          fSum && fSum.hasTasks
            ? `<span class="furniture-badge-dot status-${fSum.status}">${escapeHtml(fSum.badgeText)}</span>`
            : '';
        innerHtml += `
          <div class="furniture-pin ${statusCls}" data-item-id="${escapeHtml(furniture.id)}" title="${escapeHtml(furniture.name)}">
            ${renderIconSvg(furniture.icon, 16)}
            ${dotHtml}
          </div>
        `;
      }

      fragments.push(
        `<div class="${classes.join(' ')}" data-x="${x}" data-y="${y}" style="${styles.join(';')}">${innerHtml}</div>`
      );
    }
  }

  gridEl.innerHTML = fragments.join('');
}

export function bindMapEvents(gridEl) {
  const applyEditAtCell = (cellEl, isDragMove = false) => {
    if (!cellEl) return;
    const x = Number(cellEl.dataset.x);
    const y = Number(cellEl.dataset.y);
    const key = `${x},${y}`;
    if (isDragMove && key === lastPaintedKey) return;
    lastPaintedKey = key;

    if (state.editTool === 'paint') {
      paintCell(x, y);
    } else if (state.editTool === 'erase') {
      if (!isDragMove) {
        const pin = cellEl.querySelector('.furniture-pin');
        if (pin && pin.dataset.itemId) {
          deleteItem(pin.dataset.itemId);
          return;
        }
      }
      eraseCell(x, y);
    } else if (state.editTool === 'furniture' && !isDragMove) {
      placeFurnitureAt(x, y, state.furnitureDraft.name, state.furnitureDraft.icon);
    }
  };

  gridEl.addEventListener('pointerdown', (e) => {
    const cellEl = e.target.closest('.grid-cell');
    if (!cellEl) return;

    if (state.mode === 'edit') {
      isPointerDown = true;
      lastPaintedKey = null;
      if (state.editTool === 'paint' || state.editTool === 'erase') {
        gridEl.setPointerCapture?.(e.pointerId);
      }
      applyEditAtCell(cellEl, false);
    }
  });

  gridEl.addEventListener('pointermove', (e) => {
    if (!isPointerDown || state.mode !== 'edit') return;
    if (state.editTool !== 'paint' && state.editTool !== 'erase') return;

    const target = document.elementFromPoint(e.clientX, e.clientY);
    const cellEl = target?.closest?.('.grid-cell');
    if (cellEl && gridEl.contains(cellEl)) {
      applyEditAtCell(cellEl, true);
    }
  });

  const endDrag = () => {
    isPointerDown = false;
    lastPaintedKey = null;
  };
  gridEl.addEventListener('pointerup', endDrag);
  gridEl.addEventListener('pointercancel', endDrag);

  gridEl.addEventListener('click', (e) => {
    if (state.mode !== 'view') return;
    const pinEl = e.target.closest('.furniture-pin');
    if (pinEl && pinEl.dataset.itemId) {
      openTargetSheet('item', pinEl.dataset.itemId);
      return;
    }

    const cellEl = e.target.closest('.grid-cell');
    if (!cellEl) return;
    const x = Number(cellEl.dataset.x);
    const y = Number(cellEl.dataset.y);
    const room = getRoomAt(x, y, state.activeFloorId);
    if (room) {
      openTargetSheet('room', room.id);
    }
  });
}
