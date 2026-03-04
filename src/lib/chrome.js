import { STORAGE_KEYS } from './model';

/**
 * @typedef {import('./model').CapturedDataset} CapturedDataset
 * @typedef {import('./model').ExtensionState} ExtensionState
 */

/** @type {ExtensionState} */
const DEFAULT_STATE = {
  schedules: [],
  groups: [],
  history: [],
  capturedData: []
};

/**
 * @param {unknown} value
 * @param {boolean} [defaultValue=true]
 * @returns {boolean}
 */
function toBoolean(value, defaultValue = true) {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    const normalised = value.trim().toLowerCase();
    if (normalised === 'true') return true;
    if (normalised === 'false') return false;
  }
  if (typeof value === 'number') {
    if (value === 1) return true;
    if (value === 0) return false;
  }
  return defaultValue;
}

/**
 * @param {any} schedule
 */
function normalizeSchedule(schedule) {
  const request = schedule?.target?.request || {};
  const transform = schedule?.transform || {};
  const destination = schedule?.destination || {};
  const destinationRequest = destination?.request || {};

  return {
    ...schedule,
    groupId: schedule?.groupId || '',
    pattern: {
      kind: schedule?.pattern?.kind || 'one-off',
      oneOffAt: schedule?.pattern?.oneOffAt || '',
      recurrence: {
        mode: schedule?.pattern?.recurrence?.mode || 'rate',
        rate: {
          value: Number(schedule?.pattern?.recurrence?.rate?.value || 1),
          unit: schedule?.pattern?.recurrence?.rate?.unit || 'days'
        },
        cron: {
          expression: schedule?.pattern?.recurrence?.cron?.expression || '0 9 * * 1-5'
        },
        startAt: schedule?.pattern?.recurrence?.startAt || '',
        endAt: schedule?.pattern?.recurrence?.endAt || ''
      }
    },
    target: {
      type: schedule?.target?.type || 'open_url',
      url: schedule?.target?.url || '',
      startUrl: schedule?.target?.startUrl || '',
      endUrl: schedule?.target?.endUrl || '',
      urls: Array.isArray(schedule?.target?.urls) ? schedule.target.urls.map((item) => String(item)) : ['https://example.com'],
      maxPages: Number(schedule?.target?.maxPages || 10),
      delayMs: Number(schedule?.target?.delayMs || 500),
      singleTabForCrawl: toBoolean(schedule?.target?.singleTabForCrawl, true),
      openInForeground: toBoolean(schedule?.target?.openInForeground, true),
      bookmarkFolderId: schedule?.target?.bookmarkFolderId || '',
      feedUrl: schedule?.target?.feedUrl || 'https://example.com/feed.xml',
      sitemapUrl: schedule?.target?.sitemapUrl || 'https://example.com/sitemap.xml',
      apiUrl: schedule?.target?.apiUrl || '',
      downloadUrl: schedule?.target?.downloadUrl || '',
      downloadFilename: schedule?.target?.downloadFilename || 'downloaded-file',
      searchEngine: schedule?.target?.searchEngine || 'https://www.google.com/search?q={query}',
      searchQuery: schedule?.target?.searchQuery || '',
      formUrl: schedule?.target?.formUrl || 'https://example.com/form',
      submitSelector: schedule?.target?.submitSelector || 'form button[type="submit"]',
      watchUrl: schedule?.target?.watchUrl || 'https://example.com/status',
      watchSelector: schedule?.target?.watchSelector || 'body',
      watchContains: schedule?.target?.watchContains || '',
      screenshotUrl: schedule?.target?.screenshotUrl || 'https://example.com',
      maxItems: Number(schedule?.target?.maxItems || 20),
      onlyNewItems: toBoolean(schedule?.target?.onlyNewItems, true),
      urlPattern: schedule?.target?.urlPattern || '',
      searchOpenTopN: Number(schedule?.target?.searchOpenTopN || 5),
      tabAuditCurrentWindowOnly: toBoolean(schedule?.target?.tabAuditCurrentWindowOnly, true),
      screenshotFullPage: toBoolean(schedule?.target?.screenshotFullPage, true),
      screenshotFormat: schedule?.target?.screenshotFormat === 'jpeg' ? 'jpeg' : 'png',
      actions: Array.isArray(schedule?.target?.actions) ? schedule.target.actions : [],
      request: {
        method: request.method || 'POST',
        headers: request.headers || { 'content-type': 'application/json' },
        body: request.body || ''
      },
      apiRequest: {
        method: schedule?.target?.apiRequest?.method || 'GET',
        headers: schedule?.target?.apiRequest?.headers || { 'content-type': 'application/json' },
        body: schedule?.target?.apiRequest?.body || ''
      }
    },
    transform: {
      enabled: toBoolean(transform.enabled, false),
      mode: transform.mode === 'template' ? 'template' : 'pick',
      pickPaths: Array.isArray(transform.pickPaths) ? transform.pickPaths.map((item) => String(item)) : [],
      template: transform.template ? String(transform.template) : '',
      outputKey: transform.outputKey ? String(transform.outputKey) : 'transformed'
    },
    destination: {
      type: destination.type === 'webhook' ? 'webhook' : 'local_store',
      enabled: destination.enabled !== false,
      includeCapturedData: destination.includeCapturedData !== false,
      request: {
        url: destinationRequest.url || '',
        method: destinationRequest.method || 'POST',
        headers: destinationRequest.headers || { 'content-type': 'application/json' }
      }
    }
  };
}

/**
 * @param {any} dataset
 * @returns {CapturedDataset}
 */
function normalizeCapturedDataset(dataset) {
  return {
    id: dataset?.id || crypto.randomUUID(),
    scheduleId: dataset?.scheduleId || '',
    scheduleName: dataset?.scheduleName || 'Unknown schedule',
    groupId: dataset?.groupId || null,
    source: dataset?.source || 'MANUAL',
    capturedAt: dataset?.capturedAt || new Date().toISOString(),
    data: dataset?.data && typeof dataset.data === 'object' ? dataset.data : {}
  };
}

/** @returns {boolean} */
export function hasChromeApi() {
  return typeof chrome !== 'undefined' && Boolean(chrome.storage?.local);
}

/** @returns {Promise<ExtensionState>} */
export async function readState() {
  if (!hasChromeApi()) return DEFAULT_STATE;

  const raw = await chrome.storage.local.get({
    [STORAGE_KEYS.schedules]: [],
    [STORAGE_KEYS.groups]: [],
    [STORAGE_KEYS.history]: [],
    [STORAGE_KEYS.capturedData]: []
  });

  return {
    schedules: (raw[STORAGE_KEYS.schedules] || []).map(normalizeSchedule),
    groups: raw[STORAGE_KEYS.groups] || [],
    history: raw[STORAGE_KEYS.history] || [],
    capturedData: (raw[STORAGE_KEYS.capturedData] || []).map(normalizeCapturedDataset)
  };
}

/** @param {ExtensionState} state */
export async function writeState(state) {
  if (!hasChromeApi()) return;

  await chrome.storage.local.set({
    [STORAGE_KEYS.schedules]: state.schedules,
    [STORAGE_KEYS.groups]: state.groups,
    [STORAGE_KEYS.history]: state.history,
    [STORAGE_KEYS.capturedData]: state.capturedData
  });
}

export async function notifyScheduleUpdate() {
  if (!hasChromeApi()) return;
  await chrome.runtime.sendMessage({ action: 'SCHEDULES_UPDATED' });
}

/**
 * @param {string} scheduleId
 * @returns {Promise<{ ok: boolean; error?: string }>}
 */
export async function runScheduleNow(scheduleId) {
  if (!hasChromeApi()) return { ok: false, error: 'Chrome API unavailable' };

  return chrome.runtime.sendMessage({
    action: 'RUN_SCHEDULE_NOW',
    scheduleId
  });
}

/**
 * @param {string} groupId
 * @returns {Promise<{ ok: boolean; count?: number; error?: string }>}
 */
export async function runGroupNow(groupId) {
  if (!hasChromeApi()) return { ok: false, error: 'Chrome API unavailable' };

  return chrome.runtime.sendMessage({
    action: 'RUN_GROUP_NOW',
    groupId
  });
}

/**
 * @param {string} groupId
 * @param {boolean} enabled
 * @returns {Promise<{ ok: boolean; error?: string }>}
 */
export async function toggleGroup(groupId, enabled) {
  if (!hasChromeApi()) return { ok: false, error: 'Chrome API unavailable' };

  return chrome.runtime.sendMessage({
    action: 'TOGGLE_GROUP',
    groupId,
    enabled
  });
}

/**
 * @returns {Promise<{ ok: boolean; datasets?: CapturedDataset[]; error?: string }>}
 */
export async function listCapturedData() {
  if (!hasChromeApi()) return { ok: false, error: 'Chrome API unavailable' };
  return chrome.runtime.sendMessage({ action: 'LIST_CAPTURED_DATA' });
}

/**
 * @param {string} datasetId
 * @returns {Promise<{ ok: boolean; error?: string }>}
 */
export async function exportCapturedDataset(datasetId) {
  if (!hasChromeApi()) return { ok: false, error: 'Chrome API unavailable' };
  return chrome.runtime.sendMessage({ action: 'EXPORT_CAPTURED_DATASET', datasetId });
}

/** @returns {Promise<{ ok: boolean; error?: string }>} */
export async function exportAllCapturedData() {
  if (!hasChromeApi()) return { ok: false, error: 'Chrome API unavailable' };
  return chrome.runtime.sendMessage({ action: 'EXPORT_ALL_CAPTURED_DATA' });
}

/** @returns {Promise<{ ok: boolean; count?: number; error?: string }>} */
export async function clearCapturedData() {
  if (!hasChromeApi()) return { ok: false, error: 'Chrome API unavailable' };
  return chrome.runtime.sendMessage({ action: 'CLEAR_CAPTURED_DATA' });
}
