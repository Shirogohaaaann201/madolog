import { createSampleData } from './sampleData.js';
import { isValidAppData, loadData, migrateAppData, saveData } from './storage.js';
import { generateId, ROOM_COLORS } from './utils.js';

const listeners = new Set();

const initial = loadData();
const initialFloorId = initial.data.floors[0]?.id || 'floor_1';

export const state = {
  data: initial.data,
  isFirstLaunch: initial.isFirstLaunch,
  mode: 'view', // 'view' | 'edit'
  editTool: 'paint', // 'paint' | 'erase' | 'furniture'
  activeFloorId: initialFloorId,
  guideFloorId: null, // 編集モード時に下絵として表示するフロアID
  activeRoomId:
    initial.data.rooms.find((r) => r.floorId === initialFloorId)?.id || null,
  furnitureDraft: {
    name: '新しい家具',
    icon: 'sparkles'
  },
  selectedTarget: null, // { targetType: 'room' | 'item', targetId: string }
  settingsOpen: false,
  pendingImportData: null,
  toast: null
};

let toastTimer = null;

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function notify(persist = false) {
  if (persist) {
    saveData(state.data);
  }
  for (const fn of listeners) {
    fn(state);
  }
}

export function showToast(message) {
  state.toast = message;
  if (toastTimer) clearTimeout(toastTimer);
  notify(false);
  toastTimer = setTimeout(() => {
    state.toast = null;
    notify(false);
  }, 2400);
}

export function setMode(mode) {
  state.mode = mode;
  if (mode === 'edit') {
    state.selectedTarget = null;
    const floorRooms = getRoomsForFloor(state.activeFloorId);
    if (!floorRooms.some((r) => r.id === state.activeRoomId)) {
      state.activeRoomId = floorRooms[0]?.id || null;
    }
  }
  notify(false);
}

export function getRoomsForFloor(floorId = state.activeFloorId) {
  return state.data.rooms.filter((r) => (r.floorId || 'floor_1') === floorId);
}

export function getFurnitureForFloor(floorId = state.activeFloorId) {
  return state.data.items.filter(
    (i) => i.type === 'furniture' && (i.floorId || 'floor_1') === floorId
  );
}

export function setActiveFloorId(floorId) {
  if (!state.data.floors.some((f) => f.id === floorId)) return;
  state.activeFloorId = floorId;
  state.selectedTarget = null;
  if (state.guideFloorId === floorId) {
    state.guideFloorId = null;
  }
  const floorRooms = getRoomsForFloor(floorId);
  state.activeRoomId = floorRooms[0]?.id || null;
  notify(false);
}

export function setGuideFloorId(floorId) {
  state.guideFloorId = floorId || null;
  notify(false);
}

export function addFloor(customName) {
  const floors = state.data.floors;
  const nextNum = floors.length + 1;
  const name = (customName || `${nextNum}階`).trim();
  const maxOrder = floors.reduce((m, f) => Math.max(m, f.order || 0), 0);
  const prevFloorId = state.activeFloorId;
  const newFloor = {
    id: generateId('floor'),
    name,
    order: maxOrder + 1
  };
  floors.push(newFloor);
  state.activeFloorId = newFloor.id;
  state.guideFloorId = prevFloorId || floors[0]?.id || null;
  state.activeRoomId = null;
  state.selectedTarget = null;
  notify(true);
  showToast(`「${name}」を追加しました`);
  return newFloor;
}

/**
 * 他フロアの間取りを現在のフロアへコピーする
 * @param {string} sourceFloorId コピー元フロアID
 * @param {'outline' | 'rooms'} copyMode 'outline': 外枠だけ1つの部屋としてコピー / 'rooms': 部屋割り・設定（タスク雛形）もコピー
 */
export function copyFloorLayout(sourceFloorId, copyMode = 'outline') {
  const targetFloorId = state.activeFloorId;
  if (!sourceFloorId || sourceFloorId === targetFloorId) return;

  const sourceRooms = getRoomsForFloor(sourceFloorId);
  const allCells = [];
  const seen = new Set();
  for (const r of sourceRooms) {
    for (const c of r.cells || []) {
      const key = `${c.x},${c.y}`;
      if (!seen.has(key)) {
        seen.add(key);
        allCells.push({ x: c.x, y: c.y });
      }
    }
  }

  if (allCells.length === 0) {
    showToast('コピー元のフロアに間取りがありません');
    return;
  }

  // コピー先フロアの既存部屋・部屋タスクを置き換え（家具は残す）
  const oldRoomIds = new Set(getRoomsForFloor(targetFloorId).map((r) => r.id));
  state.data.rooms = state.data.rooms.filter((r) => r.floorId !== targetFloorId);
  state.data.tasks = state.data.tasks.filter(
    (t) => !(t.targetType === 'room' && oldRoomIds.has(t.targetId))
  );

  if (copyMode === 'outline') {
    const targetFloor = state.data.floors.find((f) => f.id === targetFloorId);
    const newRoom = {
      id: generateId('room'),
      floorId: targetFloorId,
      name: `${targetFloor?.name || 'フロア'}エリア`,
      color: ROOM_COLORS[0].value,
      cells: allCells
    };
    state.data.rooms.push(newRoom);
    state.activeRoomId = newRoom.id;
    // 既存家具のroomId紐付けを更新
    for (const item of getFurnitureForFloor(targetFloorId)) {
      if (item.position && seen.has(`${item.position.x},${item.position.y}`)) {
        item.roomId = newRoom.id;
      }
    }
    notify(true);
    showToast('外枠の形をコピーしました');
    return;
  }

  // 'rooms' モード: 部屋ごとの名前・色・セル・部屋タスク雛形をコピー
  const newRoomByCell = new Map();
  let firstNewRoomId = null;

  for (const srcRoom of sourceRooms) {
    if (!srcRoom.cells || srcRoom.cells.length === 0) continue;
    const newRoomId = generateId('room');
    if (!firstNewRoomId) firstNewRoomId = newRoomId;

    const clonedCells = srcRoom.cells.map((c) => {
      newRoomByCell.set(`${c.x},${c.y}`, newRoomId);
      return { x: c.x, y: c.y };
    });

    state.data.rooms.push({
      id: newRoomId,
      floorId: targetFloorId,
      name: srcRoom.name,
      color: srcRoom.color,
      cells: clonedCells
    });

    const srcTasks = getTasksForTarget('room', srcRoom.id);
    for (const t of srcTasks) {
      state.data.tasks.push({
        id: generateId('task'),
        targetType: 'room',
        targetId: newRoomId,
        title: t.title,
        recommendedSpanDays: t.recommendedSpanDays ?? null,
        lastDoneAt: null,
        history: []
      });
    }
  }

  for (const item of getFurnitureForFloor(targetFloorId)) {
    if (item.position) {
      item.roomId = newRoomByCell.get(`${item.position.x},${item.position.y}`) || null;
    }
  }

  state.activeRoomId = firstNewRoomId;
  notify(true);
  showToast('部屋構成とメンテナンス項目をコピーしました');
}

export function updateFloor(floorId, patch) {
  const floor = state.data.floors.find((f) => f.id === floorId);
  if (!floor) return;
  if (typeof patch.name === 'string' && patch.name.trim()) {
    floor.name = patch.name.trim();
  }
  notify(true);
}

export function deleteFloor(floorId) {
  if (state.data.floors.length <= 1) {
    showToast('最後のフロアは削除できません');
    return;
  }
  const removedRoomIds = new Set(
    state.data.rooms.filter((r) => r.floorId === floorId).map((r) => r.id)
  );
  const removedItemIds = new Set(
    state.data.items
      .filter((i) => i.type === 'furniture' && i.floorId === floorId)
      .map((i) => i.id)
  );

  state.data.floors = state.data.floors.filter((f) => f.id !== floorId);
  state.data.rooms = state.data.rooms.filter((r) => r.floorId !== floorId);
  state.data.items = state.data.items.filter(
    (i) => !(i.type === 'furniture' && i.floorId === floorId)
  );
  state.data.tasks = state.data.tasks.filter(
    (t) =>
      !(t.targetType === 'room' && removedRoomIds.has(t.targetId)) &&
      !(t.targetType === 'item' && removedItemIds.has(t.targetId))
  );

  if (state.activeFloorId === floorId) {
    state.activeFloorId = state.data.floors[0]?.id || null;
    const floorRooms = getRoomsForFloor(state.activeFloorId);
    state.activeRoomId = floorRooms[0]?.id || null;
  }
  state.selectedTarget = null;
  notify(true);
  showToast('フロアを削除しました');
}

export function setEditTool(tool) {
  state.editTool = tool;
  notify(false);
}

export function setActiveRoomId(roomId) {
  state.activeRoomId = roomId;
  state.editTool = 'paint';
  notify(false);
}

export function setFurnitureDraft(patch) {
  state.furnitureDraft = { ...state.furnitureDraft, ...patch };
  notify(false);
}

export function openTargetSheet(targetType, targetId) {
  state.selectedTarget = { targetType, targetId };
  notify(false);
}

export function closeTargetSheet() {
  state.selectedTarget = null;
  notify(false);
}

export function setSettingsOpen(open) {
  state.settingsOpen = open;
  notify(false);
}

export function setPendingImportData(data) {
  state.pendingImportData = data;
  if (data) {
    state.settingsOpen = true;
  }
  notify(false);
}

export function getRoomAt(x, y, floorId = state.activeFloorId) {
  return getRoomsForFloor(floorId).find((r) =>
    r.cells.some((c) => c.x === x && c.y === y)
  ) || null;
}

export function getFurnitureAt(x, y, floorId = state.activeFloorId) {
  return getFurnitureForFloor(floorId).find(
    (item) =>
      item.position &&
      item.position.x === x &&
      item.position.y === y
  ) || null;
}

export function getTasksForTarget(targetType, targetId) {
  return state.data.tasks.filter(
    (t) => t.targetType === targetType && t.targetId === targetId
  );
}

// --- タスク操作 ---

export function completeTask(taskId, dateIso = new Date().toISOString(), note = '') {
  const task = state.data.tasks.find((t) => t.id === taskId);
  if (!task) return;

  const entry = { doneAt: dateIso, note: note.trim() };
  task.history = Array.isArray(task.history) ? [entry, ...task.history] : [entry];
  // 履歴を新しい順にソートし、最新をlastDoneAtにする
  task.history.sort((a, b) => new Date(b.doneAt) - new Date(a.doneAt));
  task.lastDoneAt = task.history[0]?.doneAt || dateIso;

  notify(true);
  showToast(`「${task.title}」を記録しました`);
}

export function addTask(targetType, targetId, title, recommendedSpanDays) {
  const cleanTitle = title.trim();
  if (!cleanTitle) return null;

  const newTask = {
    id: generateId('task'),
    targetType,
    targetId,
    title: cleanTitle,
    recommendedSpanDays:
      recommendedSpanDays && Number(recommendedSpanDays) > 0
        ? Number(recommendedSpanDays)
        : null,
    lastDoneAt: null,
    history: []
  };
  state.data.tasks.push(newTask);
  notify(true);
  showToast(`「${cleanTitle}」を追加しました`);
  return newTask;
}

export function updateTask(taskId, patch) {
  const task = state.data.tasks.find((t) => t.id === taskId);
  if (!task) return;
  if (typeof patch.title === 'string' && patch.title.trim()) {
    task.title = patch.title.trim();
  }
  if ('recommendedSpanDays' in patch) {
    task.recommendedSpanDays =
      patch.recommendedSpanDays && Number(patch.recommendedSpanDays) > 0
        ? Number(patch.recommendedSpanDays)
        : null;
  }
  notify(true);
}

export function deleteTask(taskId) {
  state.data.tasks = state.data.tasks.filter((t) => t.id !== taskId);
  notify(true);
  showToast('項目を削除しました');
}

// --- 部屋・マップ編集 ---

export function addRoom(name, color) {
  const cleanName = name.trim() || '新しい部屋';
  const floorRooms = getRoomsForFloor(state.activeFloorId);
  const room = {
    id: generateId('room'),
    floorId: state.activeFloorId,
    name: cleanName,
    color: color || ROOM_COLORS[floorRooms.length % ROOM_COLORS.length].value,
    cells: []
  };
  state.data.rooms.push(room);
  state.activeRoomId = room.id;
  state.editTool = 'paint';
  notify(true);
  return room;
}

export function updateRoom(roomId, patch) {
  const room = state.data.rooms.find((r) => r.id === roomId);
  if (!room) return;
  if (typeof patch.name === 'string' && patch.name.trim()) {
    room.name = patch.name.trim();
  }
  if (typeof patch.color === 'string') {
    room.color = patch.color;
  }
  notify(true);
}

export function deleteRoom(roomId) {
  state.data.rooms = state.data.rooms.filter((r) => r.id !== roomId);
  // 部屋に紐づくタスクを削除、家具はroomIdをnullに
  state.data.tasks = state.data.tasks.filter(
    (t) => !(t.targetType === 'room' && t.targetId === roomId)
  );
  state.data.items.forEach((item) => {
    if (item.roomId === roomId) {
      item.roomId = null;
    }
  });
  if (state.activeRoomId === roomId) {
    const floorRooms = getRoomsForFloor(state.activeFloorId);
    state.activeRoomId = floorRooms[0]?.id || null;
  }
  notify(true);
  showToast('部屋を削除しました');
}

export function paintCell(x, y, roomId = state.activeRoomId) {
  if (!roomId) return false;
  const targetRoom = state.data.rooms.find((r) => r.id === roomId);
  if (!targetRoom) return false;
  const floorId = targetRoom.floorId || state.activeFloorId;

  // すでにこの部屋に塗られている場合はスキップ
  if (targetRoom.cells.some((c) => c.x === x && c.y === y)) {
    return false;
  }

  // 同じフロア内の他の部屋から該当セルを除去
  for (const r of getRoomsForFloor(floorId)) {
    if (r.id !== roomId) {
      r.cells = r.cells.filter((c) => !(c.x === x && c.y === y));
    }
  }
  targetRoom.cells.push({ x, y });

  // そのマスにある家具のroomIdを更新
  const furn = getFurnitureAt(x, y, floorId);
  if (furn) {
    furn.roomId = roomId;
  }

  notify(true);
  return true;
}

export function eraseCell(x, y) {
  let changed = false;
  for (const r of getRoomsForFloor(state.activeFloorId)) {
    const before = r.cells.length;
    r.cells = r.cells.filter((c) => !(c.x === x && c.y === y));
    if (r.cells.length !== before) changed = true;
  }
  const furn = getFurnitureAt(x, y, state.activeFloorId);
  if (furn) {
    furn.roomId = null;
    changed = true;
  }
  if (changed) notify(true);
  return changed;
}

export function placeFurnitureAt(x, y, name, icon) {
  const existing = getFurnitureAt(x, y, state.activeFloorId);
  if (existing) {
    // すでに家具がある場合は上書きではなく通知
    showToast(`このマスには「${existing.name}」があります`);
    return null;
  }
  const room = getRoomAt(x, y, state.activeFloorId);
  const newItem = {
    id: generateId('item'),
    type: 'furniture',
    floorId: state.activeFloorId,
    roomId: room ? room.id : null,
    name: (name || '家具・設備').trim(),
    icon: icon || 'sparkles',
    position: { x, y }
  };
  state.data.items.push(newItem);
  notify(true);
  showToast(`「${newItem.name}」を配置しました`);
  return newItem;
}

export function addStandaloneItem(name, icon) {
  const cleanName = (name || '').trim();
  if (!cleanName) return null;
  const maxOrder = state.data.items
    .filter((i) => i.type === 'standalone')
    .reduce((max, i) => Math.max(max, i.order || 0), 0);

  const newItem = {
    id: generateId('item'),
    type: 'standalone',
    roomId: null,
    name: cleanName,
    icon: icon || 'sparkles',
    order: maxOrder + 1
  };
  state.data.items.push(newItem);
  notify(true);
  showToast(`「${cleanName}」を追加しました`);
  return newItem;
}

export function updateItem(itemId, patch) {
  const item = state.data.items.find((i) => i.id === itemId);
  if (!item) return;
  if (typeof patch.name === 'string' && patch.name.trim()) {
    item.name = patch.name.trim();
  }
  if (typeof patch.icon === 'string') {
    item.icon = patch.icon;
  }
  notify(true);
}

export function deleteItem(itemId) {
  state.data.items = state.data.items.filter((i) => i.id !== itemId);
  state.data.tasks = state.data.tasks.filter(
    (t) => !(t.targetType === 'item' && t.targetId === itemId)
  );
  if (state.selectedTarget?.targetType === 'item' && state.selectedTarget?.targetId === itemId) {
    state.selectedTarget = null;
  }
  notify(true);
  showToast('アイテムを削除しました');
}

export function resetToSampleData() {
  state.data = migrateAppData(createSampleData());
  state.activeFloorId = state.data.floors[0]?.id || 'floor_1';
  state.activeRoomId = getRoomsForFloor(state.activeFloorId)[0]?.id || null;
  state.selectedTarget = null;
  notify(true);
  showToast('1LDKサンプル間取りを読み込みました');
}

export function importAppData(parsed) {
  if (!isValidAppData(parsed)) {
    return false;
  }
  state.data = migrateAppData(parsed);
  state.activeFloorId = state.data.floors[0]?.id || 'floor_1';
  state.activeRoomId = getRoomsForFloor(state.activeFloorId)[0]?.id || null;
  state.selectedTarget = null;
  notify(true);
  showToast('バックアップデータを復元しました');
  return true;
}
