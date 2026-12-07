import { createSampleData } from './sampleData.js';
import { formatDateInputValue } from './utils.js';

const STORAGE_KEY = 'madolog_data_v1';

export function loadData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const sample = createSampleData();
      saveData(sample);
      return { data: sample, isFirstLaunch: true };
    }
    const parsed = JSON.parse(raw);
    if (!isValidAppData(parsed)) {
      const sample = createSampleData();
      saveData(sample);
      return { data: sample, isFirstLaunch: true };
    }
    return { data: parsed, isFirstLaunch: false };
  } catch (err) {
    console.warn('Failed to load from localStorage, falling back to sample:', err);
    const sample = createSampleData();
    return { data: sample, isFirstLaunch: true };
  }
}

export function saveData(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch (err) {
    console.error('Failed to save to localStorage:', err);
    return false;
  }
}

export function isValidAppData(obj) {
  if (!obj || typeof obj !== 'object') return false;
  if (!obj.gridConfig || typeof obj.gridConfig.cols !== 'number' || typeof obj.gridConfig.rows !== 'number') {
    return false;
  }
  if (!Array.isArray(obj.rooms) || !Array.isArray(obj.items) || !Array.isArray(obj.tasks)) {
    return false;
  }
  return true;
}

export function exportDataAsJson(data) {
  const json = JSON.stringify(data, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const dateStr = formatDateInputValue(new Date());
  a.href = url;
  a.download = `madolog-backup-${dateStr}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
