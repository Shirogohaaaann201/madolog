import { bindBottomSheetEvents, renderBottomSheet } from './bottomSheet.js';
import { bindEditorPanelEvents, renderEditorPanel } from './editorPanel.js';
import {
  bindFloorTabsEvents,
  bindMapEvents,
  renderFloorTabs,
  renderMapView
} from './mapView.js';
import {
  bindSettingsModalEvents,
  openAddStandaloneModal,
  renderSettingsModal
} from './settingsModal.js';
import { bindStandaloneEvents, renderStandaloneView } from './standaloneView.js';
import { setMode, setSettingsOpen, state, subscribe } from './state.js';

const btnModeView = document.getElementById('btn-mode-view');
const btnModeEdit = document.getElementById('btn-mode-edit');
const btnSettings = document.getElementById('btn-settings');
const btnAddStandalone = document.getElementById('btn-add-standalone');
const legendBar = document.getElementById('legend-bar');

const editorPanel = document.getElementById('editor-panel');
const floorTabs = document.getElementById('floor-tabs');
const floorGrid = document.getElementById('floor-grid');
const standaloneGrid = document.getElementById('standalone-grid');

const bottomSheet = document.getElementById('bottom-sheet');
const sheetBackdrop = document.getElementById('sheet-backdrop');

const settingsModal = document.getElementById('settings-modal');
const modalBackdrop = document.getElementById('modal-backdrop');

const toastEl = document.getElementById('toast');

function renderAll() {
  const isEdit = state.mode === 'edit';
  btnModeView.classList.toggle('is-active', !isEdit);
  btnModeView.setAttribute('aria-selected', String(!isEdit));
  btnModeEdit.classList.toggle('is-active', isEdit);
  btnModeEdit.setAttribute('aria-selected', String(isEdit));
  legendBar.classList.toggle('hidden', isEdit);

  renderEditorPanel(editorPanel);
  renderFloorTabs(floorTabs);
  renderMapView(floorGrid);
  renderStandaloneView(standaloneGrid);
  renderBottomSheet(bottomSheet, sheetBackdrop);
  renderSettingsModal(settingsModal, modalBackdrop);

  if (state.toast) {
    toastEl.textContent = state.toast;
    toastEl.classList.remove('hidden');
  } else {
    toastEl.classList.add('hidden');
  }
}

btnModeView.addEventListener('click', () => setMode('view'));
btnModeEdit.addEventListener('click', () => setMode('edit'));
btnSettings.addEventListener('click', () => setSettingsOpen(true));
btnAddStandalone.addEventListener('click', () => openAddStandaloneModal());

bindEditorPanelEvents(editorPanel);
bindFloorTabsEvents(floorTabs);
bindMapEvents(floorGrid);
bindStandaloneEvents(standaloneGrid);
bindBottomSheetEvents(bottomSheet, sheetBackdrop);
bindSettingsModalEvents(settingsModal, modalBackdrop);

subscribe(renderAll);
renderAll();
