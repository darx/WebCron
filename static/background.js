const STORAGE_KEYS = {
  schedules: 'schedules',
  groups: 'groups',
  history: 'history',
  capturedData: 'capturedData',
  rssSeen: 'rssSeen'
};

const ALARM_PREFIX = 'schedule:';
const MAX_HISTORY = 200;
const MAX_CAPTURED_DATASETS = 500;

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function uid() {
  return crypto.randomUUID();
}

function nowIso() {
  return new Date().toISOString();
}

function toDate(value) {
  return value ? new Date(value) : null;
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function toBoolean(value, defaultValue = true) {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    if (normalized === 'true') return true;
    if (normalized === 'false') return false;
  }
  if (typeof value === 'number') {
    if (value === 1) return true;
    if (value === 0) return false;
  }
  return defaultValue;
}

function getByPath(source, path) {
  if (!path) return undefined;
  const segments = String(path)
    .split('.')
    .map((segment) => segment.trim())
    .filter(Boolean);
  let current = source;
  for (const segment of segments) {
    if (current === null || current === undefined) return undefined;
    const key = /^\d+$/.test(segment) ? Number(segment) : segment;
    current = current[key];
  }
  return current;
}

function applyTransform(result, transform) {
  if (!transform || !toBoolean(transform.enabled, false)) {
    return { applied: false, output: undefined, mode: null };
  }

  const mode = transform.mode === 'template' ? 'template' : 'pick';
  const base = result?.extracted && typeof result.extracted === 'object' ? result.extracted : (result || {});

  if (mode === 'pick') {
    const paths = Array.isArray(transform.pickPaths) ? transform.pickPaths : [];
    const output = {};
    for (const path of paths) {
      const fromBase = getByPath(base, path);
      const fromResult = fromBase === undefined ? getByPath(result, path) : fromBase;
      output[path] = fromResult;
    }
    return { applied: true, output, mode };
  }

  const template = String(transform.template || '');
  const output = template.replace(/\{\{\s*([^}]+?)\s*\}\}/g, (_match, pathRaw) => {
    const path = String(pathRaw || '').trim();
    const fromBase = getByPath(base, path);
    const fromResult = fromBase === undefined ? getByPath(result, path) : fromBase;
    if (fromResult === undefined || fromResult === null) return '';
    return typeof fromResult === 'object' ? JSON.stringify(fromResult) : String(fromResult);
  });
  return { applied: true, output, mode };
}

async function getActiveTabInCurrentWindow() {
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  return tabs[0] || null;
}

async function restoreActiveTab(tab) {
  if (!tab?.id) return;
  try {
    await chrome.tabs.update(tab.id, { active: true });
  } catch {
    // ignore if tab/window no longer exists
  }
}

function parseCronPart(part, min, max) {
  const out = new Set();

  const addRange = (start, end, step = 1) => {
    for (let i = start; i <= end; i += step) {
      if (i >= min && i <= max) out.add(i);
    }
  };

  for (const token of part.split(',')) {
    const clean = token.trim();
    if (!clean) continue;

    if (clean === '*') {
      addRange(min, max);
      continue;
    }

    if (clean.includes('/')) {
      const [left, stepRaw] = clean.split('/');
      const step = Number(stepRaw);
      if (!Number.isFinite(step) || step <= 0) return null;

      if (left === '*') {
        addRange(min, max, step);
      } else if (left.includes('-')) {
        const [start, end] = left.split('-').map(Number);
        if (!Number.isFinite(start) || !Number.isFinite(end)) return null;
        addRange(start, end, step);
      } else {
        const start = Number(left);
        if (!Number.isFinite(start)) return null;
        addRange(start, max, step);
      }
      continue;
    }

    if (clean.includes('-')) {
      const [start, end] = clean.split('-').map(Number);
      if (!Number.isFinite(start) || !Number.isFinite(end)) return null;
      addRange(start, end);
      continue;
    }

    const single = Number(clean);
    if (!Number.isFinite(single)) return null;
    if (single >= min && single <= max) out.add(single);
  }

  return out;
}

function parseCronExpression(expr) {
  const parts = (expr || '').trim().split(/\s+/);
  if (parts.length !== 5) return null;

  const minute = parseCronPart(parts[0], 0, 59);
  const hour = parseCronPart(parts[1], 0, 23);
  const dayOfMonth = parseCronPart(parts[2], 1, 31);
  const month = parseCronPart(parts[3], 1, 12);
  const dowRaw = parseCronPart(parts[4], 0, 7);

  if (!minute || !hour || !dayOfMonth || !month || !dowRaw) return null;

  const dayOfWeek = new Set();
  for (const value of dowRaw) {
    dayOfWeek.add(value === 7 ? 0 : value);
  }

  return { minute, hour, dayOfMonth, month, dayOfWeek };
}

function matchesCron(date, cron) {
  return (
    cron.minute.has(date.getMinutes()) &&
    cron.hour.has(date.getHours()) &&
    cron.dayOfMonth.has(date.getDate()) &&
    cron.month.has(date.getMonth() + 1) &&
    cron.dayOfWeek.has(date.getDay())
  );
}

function nextFromCron(expression, from) {
  const cron = parseCronExpression(expression);
  if (!cron) return null;

  const cursor = new Date(from);
  cursor.setSeconds(0, 0);
  cursor.setMinutes(cursor.getMinutes() + 1);

  for (let i = 0; i < 525600; i += 1) {
    if (matchesCron(cursor, cron)) {
      return new Date(cursor);
    }
    cursor.setMinutes(cursor.getMinutes() + 1);
  }

  return null;
}

function nextFromRate(recurrence, from, createdAt) {
  const value = Number(recurrence?.rate?.value || 1);
  const unit = recurrence?.rate?.unit || 'days';
  const startAt = recurrence?.startAt || createdAt || nowIso();

  const factor = {
    minutes: 60 * 1000,
    hours: 60 * 60 * 1000,
    days: 24 * 60 * 60 * 1000,
    weeks: 7 * 24 * 60 * 60 * 1000
  }[unit] || (24 * 60 * 60 * 1000);

  const intervalMs = Math.max(1, value) * factor;
  const anchor = new Date(startAt);
  const fromMs = from.getTime();
  const anchorMs = anchor.getTime();

  if (fromMs <= anchorMs) return anchor;

  const steps = Math.ceil((fromMs - anchorMs) / intervalMs);
  return new Date(anchorMs + steps * intervalMs);
}

function computeNextRun(schedule, fromDate = new Date()) {
  if (!schedule.enabled) return null;

  if (schedule.pattern?.kind === 'one-off') {
    const at = toDate(schedule.pattern.oneOffAt);
    if (!at) return null;
    if (schedule.lastRunAt) return null;
    return at > fromDate ? at : null;
  }

  const recurrence = schedule.pattern?.recurrence;
  if (!recurrence) return null;

  const endAt = toDate(recurrence.endAt);
  if (endAt && fromDate > endAt) return null;

  let next = null;
  if (recurrence.mode === 'cron') {
    next = nextFromCron(recurrence.cron?.expression || '* * * * *', fromDate);
  } else {
    next = nextFromRate(recurrence, fromDate, schedule.createdAt);
  }

  if (!next) return null;
  if (endAt && next > endAt) return null;

  return next;
}

function withFlexWindow(scheduledAt, flexMinutes = 0) {
  const safeFlex = clamp(Number(flexMinutes) || 0, 0, 1440);
  const shift = safeFlex > 0 ? randomInt(0, safeFlex) : 0;
  const result = new Date(scheduledAt);
  result.setMinutes(result.getMinutes() + shift);
  return result;
}

async function getState() {
  const raw = await chrome.storage.local.get({
    [STORAGE_KEYS.schedules]: [],
    [STORAGE_KEYS.groups]: [],
    [STORAGE_KEYS.history]: [],
    [STORAGE_KEYS.capturedData]: [],
    [STORAGE_KEYS.rssSeen]: {}
  });

  return {
    schedules: raw[STORAGE_KEYS.schedules],
    groups: raw[STORAGE_KEYS.groups],
    history: raw[STORAGE_KEYS.history],
    capturedData: raw[STORAGE_KEYS.capturedData],
    rssSeen: raw[STORAGE_KEYS.rssSeen]
  };
}

async function saveState(next) {
  await chrome.storage.local.set({
    [STORAGE_KEYS.schedules]: next.schedules,
    [STORAGE_KEYS.groups]: next.groups,
    [STORAGE_KEYS.history]: next.history,
    [STORAGE_KEYS.capturedData]: next.capturedData,
    [STORAGE_KEYS.rssSeen]: next.rssSeen
  });
}

async function writeHistory(entry) {
  const state = await getState();
  const merged = [entry, ...state.history].slice(0, MAX_HISTORY);
  state.history = merged;
  await saveState(state);
}

function hasExtractedData(extracted) {
  if (!extracted || typeof extracted !== 'object') return false;
  return Object.keys(extracted).length > 0;
}

async function writeCapturedData(schedule, source, extracted) {
  const actionCount = Array.isArray(schedule?.target?.actions) ? schedule.target.actions.length : 0;
  let payload = extracted;
  if (!hasExtractedData(payload)) {
    if (actionCount === 0) return;
    payload = {
      _meta: {
        note: 'No values extracted. Check selectors/rowSelector and add wait steps for dynamic pages.',
        actionCount
      }
    };
  }

  const state = await getState();
  const entry = {
    id: uid(),
    scheduleId: schedule.id,
    scheduleName: schedule.name,
    groupId: schedule.groupId || null,
    source,
    capturedAt: nowIso(),
    data: payload
  };

  state.capturedData = [entry, ...state.capturedData].slice(0, MAX_CAPTURED_DATASETS);
  await saveState(state);
}

function sanitizeFilenamePart(input) {
  return String(input || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '') || 'dataset';
}

function toDataUrlJson(value) {
  return `data:application/json;charset=utf-8,${encodeURIComponent(JSON.stringify(value, null, 2))}`;
}

async function exportJson(payload, filename) {
  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const objectUrl = URL.createObjectURL(blob);

  try {
    await chrome.downloads.download({
      url: objectUrl,
      filename,
      saveAs: true,
      conflictAction: 'uniquify'
    });
  } catch (error) {
    // Firefox can reject data/object URLs in some extension contexts.
    // Keep a secondary path for broader compatibility.
    await chrome.downloads.download({
      url: toDataUrlJson(payload),
      filename,
      saveAs: true,
      conflictAction: 'uniquify'
    });
    if (error) {
      console.warn('Primary blob export path failed, used data URL fallback:', serializeError(error));
    }
  } finally {
    setTimeout(() => {
      try {
        URL.revokeObjectURL(objectUrl);
      } catch {
        // ignore
      }
    }, 10000);
  }
}

function alarmName(scheduleId) {
  return `${ALARM_PREFIX}${scheduleId}`;
}

async function scheduleAlarm(schedule, fromDate = new Date()) {
  const nextRun = computeNextRun(schedule, fromDate);
  if (!nextRun) {
    return null;
  }

  const alarmAt = withFlexWindow(nextRun, schedule.flexWindowMinutes);

  await chrome.alarms.create(alarmName(schedule.id), { when: alarmAt.getTime() });

  return {
    nextRunAt: nextRun.toISOString(),
    triggerAt: alarmAt.toISOString()
  };
}

function serializeError(error) {
  if (!error) return 'Unknown error';
  if (typeof error === 'string') return error;
  return error.message || JSON.stringify(error);
}

function extractRangeEndpoints(startUrl, endUrl) {
  if (!startUrl || !endUrl) return null;

  const startMatch = startUrl.match(/(\d+)(?!.*\d)/);
  const endMatch = endUrl.match(/(\d+)(?!.*\d)/);
  if (!startMatch || !endMatch) return null;

  if (startMatch.index === undefined || endMatch.index === undefined) return null;

  const startNum = Number(startMatch[1]);
  const endNum = Number(endMatch[1]);
  if (!Number.isFinite(startNum) || !Number.isFinite(endNum)) return null;

  const startPrefix = startUrl.slice(0, startMatch.index);
  const endPrefix = endUrl.slice(0, endMatch.index);
  const startSuffix = startUrl.slice(startMatch.index + startMatch[1].length);
  const endSuffix = endUrl.slice(endMatch.index + endMatch[1].length);

  if (startPrefix !== endPrefix || startSuffix !== endSuffix) return null;

  return {
    prefix: startPrefix,
    suffix: startSuffix,
    startNum,
    endNum,
    width: startMatch[1].length
  };
}

function buildUrlRange(startUrl, endUrl, maxPages = 50) {
  const parsed = extractRangeEndpoints(startUrl, endUrl);
  if (!parsed) return [startUrl];

  const low = Math.min(parsed.startNum, parsed.endNum);
  const high = Math.max(parsed.startNum, parsed.endNum);
  const boundedHigh = Math.min(high, low + Math.max(1, Number(maxPages) || 50) - 1);

  const urls = [];
  for (let i = low; i <= boundedHigh; i += 1) {
    const id = String(i).padStart(parsed.width, '0');
    urls.push(`${parsed.prefix}${id}${parsed.suffix}`);
  }

  return urls;
}

function waitForTabComplete(tabId, timeoutMs = 30000) {
  return new Promise((resolve, reject) => {
    let done = false;
    let pollTimer = null;

    const cleanup = () => {
      chrome.tabs.onUpdated.removeListener(listener);
      if (pollTimer) clearTimeout(pollTimer);
    };

    const finish = (fn, value) => {
      if (done) return;
      done = true;
      cleanup();
      fn(value);
    };

    const listener = (updatedTabId, info) => {
      if (updatedTabId !== tabId || info.status !== 'complete') return;
      finish(resolve);
    };

    const startedAt = Date.now();
    const poll = async () => {
      if (done) return;
      const elapsed = Date.now() - startedAt;
      if (elapsed >= timeoutMs) {
        finish(reject, new Error('Timed out waiting for page load'));
        return;
      }

      try {
        const tab = await chrome.tabs.get(tabId);
        if (tab?.status === 'complete') {
          finish(resolve);
          return;
        }
      } catch {
        // Tab may be transient while navigating; keep polling until timeout.
      }

      pollTimer = setTimeout(poll, 250);
    };

    chrome.tabs.onUpdated.addListener(listener);
    poll();
  });
}

async function runActionsOnTab(tabId, actions) {
  if (!Array.isArray(actions) || !actions.length) return {};

  const [{ result }] = await chrome.scripting.executeScript({
    target: { tabId },
    func: async (steps) => {
      const extracted = {};

      const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
      const getElement = (selector) => (selector ? document.querySelector(selector) : null);
      const valueIsEmpty = (value) => value === null || value === undefined || value === '' || value === false;
      const applyTransform = (value, transform) => {
        if (!transform || typeof transform !== 'object') return value;

        if (transform.type === 'href_segment_number') {
          const parts = String(value || '').split('/');
          const segment = parts[Number(transform.index) || 0];
          const num = Number(segment);
          return Number.isFinite(num) ? num : null;
        }

        if (transform.type === 'title_year') {
          const match = String(value || '').match(/^\s*(.+?)\s*[(.]?(\d{4})/);
          if (!match) return false;
          return {
            title: String(match[1] || '').replace(/\./g, ' ').trim(),
            year: Number(match[2])
          };
        }

        if (transform.type === 'trim') {
          return String(value || '').trim();
        }

        if (transform.type === 'age_with_ms') {
          const parts = String(value || '').trim().split(/\s+/);
          const num = Number(parts[0]);
          const period = String(parts[1] || '').toLowerCase();
          const units = {
            second: 1000,
            seconds: 1000,
            minute: 60000,
            minutes: 60000,
            hour: 3600000,
            hours: 3600000,
            day: 86400000,
            days: 86400000,
            week: 604800000,
            weeks: 604800000,
            month: 2629800000,
            months: 2629800000,
            year: 31557600000,
            years: 31557600000
          };
          const ms = Number.isFinite(num) && units[period] ? num * units[period] : undefined;
          return { age: String(value || '').trim(), ms };
        }

        if (transform.type === 'number_sanitize') {
          return Number(String(value || '').replace(/[, ]+/g, '')) || 0;
        }

        return value;
      };
      const extractFieldValue = (context, field) => {
        const target = context.querySelector(field.selector);
        if (!target) return '';

        let raw = '';
        if (field.attribute) {
          raw = target.getAttribute(field.attribute) || '';
        } else if (field.property && field.property in target) {
          raw = target[field.property];
        } else if (field.property) {
          raw = target.getAttribute(field.property) || '';
        } else {
          raw = target.textContent || '';
        }

        return applyTransform(raw, field.transform);
      };

      for (const step of steps) {
        if (!step || typeof step !== 'object') continue;

        if (step.type === 'wait') {
          await wait(Math.max(0, Number(step.ms) || 0));
          continue;
        }

        if (step.type === 'click') {
          const element = getElement(step.selector);
          if (!element) throw new Error(`click: selector not found (${step.selector})`);
          element.click();
          continue;
        }

        if (step.type === 'input') {
          const element = getElement(step.selector);
          if (!element) throw new Error(`input: selector not found (${step.selector})`);
          if (!('value' in element)) throw new Error(`input: selector is not an input (${step.selector})`);

          element.value = String(step.value || '');
          const dispatch = step.dispatch || 'both';
          if (dispatch === 'input' || dispatch === 'both') {
            element.dispatchEvent(new Event('input', { bubbles: true }));
          }
          if (dispatch === 'change' || dispatch === 'both') {
            element.dispatchEvent(new Event('change', { bubbles: true }));
          }
          continue;
        }

        if (step.type === 'scroll') {
          if (step.selector) {
            const element = getElement(step.selector);
            if (!element) throw new Error(`scroll: selector not found (${step.selector})`);
            element.scrollIntoView({ behavior: step.behavior || 'smooth', block: 'center' });
          } else {
            window.scrollTo({ top: document.body.scrollHeight, behavior: step.behavior || 'smooth' });
          }
          continue;
        }

        if (step.type === 'extract') {
          const element = getElement(step.selector);
          if (!element) throw new Error(`extract: selector not found (${step.selector})`);
          const key = step.saveAs || step.selector;
          extracted[key] = step.attribute ? element.getAttribute(step.attribute) : element.textContent?.trim() || '';
          continue;
        }

        if (step.type === 'extract_list') {
          const rowSelector = String(step.rowSelector || '').trim();
          const fields = Array.isArray(step.fields) ? step.fields : [];
          const key = step.saveAs || 'list';

          if (!rowSelector) throw new Error('extract_list: rowSelector is required');
          if (!fields.length) throw new Error('extract_list: fields must not be empty');

          const rows = [];
          for (const row of document.querySelectorAll(rowSelector)) {
            const out = {};
            let valid = true;

            for (const field of fields) {
              if (!field || typeof field !== 'object' || !field.selector || !field.name) continue;
              const value = extractFieldValue(row, field);
              if (field.required && valueIsEmpty(value)) {
                valid = false;
                break;
              }

              if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
                Object.assign(out, value);
              } else {
                out[field.name] = value;
              }
            }

            if (valid) rows.push(out);
          }

          extracted[key] = rows;
          continue;
        }

        if (!step.type && step.name && step.selector) {
          throw new Error(
            'Invalid Actions JSON: this looks like extract_list field items. Wrap them in an action: { "type":"extract_list", "rowSelector":"...", "fields":[...], "saveAs":"..." }'
          );
        }

        if (!step.type) {
          throw new Error('Invalid Actions JSON: each action must include a "type" property');
        }

        throw new Error(`Unsupported action type: ${step.type}`);
      }

      return extracted;
    },
    args: [actions]
  });

  return result || {};
}

function parseJsonSafe(raw, fallback) {
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function toUrlList(value) {
  if (Array.isArray(value)) return value.map((item) => String(item).trim()).filter(Boolean);
  if (typeof value === 'string') {
    return value
      .split('\n')
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return [];
}

async function openTabAndRun(url, active, actions, previouslyActiveTab) {
  const tab = await chrome.tabs.create({ url, active });
  if (!tab?.id) return { url, extracted: {} };
  // Keep the original tab focused once at tab creation time (if needed),
  // but do not keep forcing focus during the rest of the run.
  if (!active && previouslyActiveTab?.id && tab.id !== previouslyActiveTab.id) {
    const [currentActive] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (currentActive?.id === tab.id) {
      await restoreActiveTab(previouslyActiveTab);
    }
  }
  await waitForTabComplete(tab.id);
  const extracted = await runActionsOnTab(tab.id, actions);
  return { url, tabId: tab.id, extracted };
}

function extractFeedItems(xmlText, maxItems) {
  const out = [];
  const blockRegex = /<(item|entry)\b[\s\S]*?<\/\1>/gi;
  const blocks = xmlText.match(blockRegex) || [];

  const take = blocks.slice(0, maxItems);
  for (const block of take) {
    const text = (tag) => {
      const m = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i'));
      return m ? String(m[1]).replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').trim() : '';
    };
    const linkAttr = () => {
      const m = block.match(/<link[^>]*href="([^"]+)"[^>]*>/i);
      return m ? m[1].trim() : '';
    };
    const linkText = text('link');
    out.push({
      title: text('title'),
      link: linkText || linkAttr(),
      guid: text('guid') || text('id'),
      pubDate: text('pubDate') || text('updated') || text('published')
    });
  }

  return out;
}

function extractSitemapUrls(xmlText, pattern, maxItems) {
  const urls = [];
  const locRegex = /<loc>([\s\S]*?)<\/loc>/gi;
  let match;
  while ((match = locRegex.exec(xmlText)) !== null) {
    const value = String(match[1] || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').trim();
    if (value) urls.push(value);
  }
  const filterRegex = pattern ? new RegExp(pattern) : null;
  return urls.filter((url) => (filterRegex ? filterRegex.test(url) : true)).slice(0, maxItems);
}

async function runTarget(schedule) {
  const target = schedule.target || {};
  const rawType = String(target.type || 'open_url');
  const normalizedType = rawType.trim().toLowerCase();
  const typeAliases = {
    'tab-audit': 'tab_audit',
    tabaudit: 'tab_audit',
    active_tab: 'active_tab_actions',
    'active-tab-actions': 'active_tab_actions',
    multiopen: 'multi_open',
    'multi-open': 'multi_open',
    screenshot: 'screenshot_capture',
    screenshotcapture: 'screenshot_capture',
    'sitemap-crawl': 'sitemap_crawl',
    'api-fetch': 'api_fetch',
    'file-download': 'file_download',
    search: 'search_query',
    form: 'form_submit',
    domwatch: 'dom_watch'
  };
  const type = typeAliases[normalizedType] || normalizedType || 'open_url';
  const openInForeground = toBoolean(target.openInForeground, true);
  const openInBackground = openInForeground;
  const shouldFocusNewTab = !openInBackground;
  const actions = Array.isArray(target.actions) ? target.actions : [];

  if (type === 'open_url') {
    if (!target.url) {
      throw new Error('Target URL is required for open_url');
    }
    const previouslyActive = openInBackground ? await getActiveTabInCurrentWindow() : null;
    const run = await openTabAndRun(target.url, shouldFocusNewTab, actions, previouslyActive);
    return { message: `Opened ${target.url}`, extracted: run.extracted || {} };
  }

  if (type === 'crawl_range') {
    const urls = buildUrlRange(target.startUrl, target.endUrl, target.maxPages);
    const delayMs = clamp(Number(target.delayMs) || 0, 0, 120000);
    const useSingleTabForCrawl = toBoolean(target.singleTabForCrawl, true);
    const pages = [];
    const createdTabIds = [];

    if (urls.length === 0) {
      return {
        message: 'No URLs generated for crawl range',
        extracted: { pages }
      };
    }

    if (useSingleTabForCrawl) {
      const previouslyActive = openInBackground ? await getActiveTabInCurrentWindow() : null;
      const firstTab = await chrome.tabs.create({ url: urls[0], active: shouldFocusNewTab });
      if (!firstTab?.id) {
        throw new Error('Failed to create crawl tab');
      }
      createdTabIds.push(firstTab.id);
      if (openInBackground && previouslyActive?.id && firstTab.id !== previouslyActive.id) {
        const [currentActive] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (currentActive?.id === firstTab.id) {
          await restoreActiveTab(previouslyActive);
        }
      }

      const tabId = firstTab.id;
      for (let index = 0; index < urls.length; index += 1) {
        if (index > 0) {
          if (delayMs > 0) {
            await new Promise((resolve) => setTimeout(resolve, delayMs));
          }
          await chrome.tabs.update(tabId, { url: urls[index], active: shouldFocusNewTab });
        }

        await waitForTabComplete(tabId);
        const extracted = await runActionsOnTab(tabId, actions);
        if (hasExtractedData(extracted)) {
          pages.push({ url: urls[index], extracted });
        }

      }
    } else {
      const previouslyActive = openInBackground ? await getActiveTabInCurrentWindow() : null;
      for (let index = 0; index < urls.length; index += 1) {
        if (index > 0 && delayMs > 0) {
          await new Promise((resolve) => setTimeout(resolve, delayMs));
        }

        const url = urls[index];
        const tab = await chrome.tabs.create({ url, active: shouldFocusNewTab });
        if (!tab?.id) continue;
        createdTabIds.push(tab.id);
        if (openInBackground && previouslyActive?.id && tab.id !== previouslyActive.id) {
          const [currentActive] = await chrome.tabs.query({ active: true, currentWindow: true });
          if (currentActive?.id === tab.id) {
            await restoreActiveTab(previouslyActive);
          }
        }

        await waitForTabComplete(tab.id);
        const extracted = await runActionsOnTab(tab.id, actions);
        if (hasExtractedData(extracted)) {
          pages.push({ url, extracted });
        }
      }
    }

    return {
      message: `Crawled ${urls.length} page(s)${useSingleTabForCrawl ? ' in a single tab' : ''}`,
      extracted: { pages },
      tabIdsToClose: createdTabIds
    };
  }

  if (type === 'multi_open') {
    const urls = toUrlList(target.urls).slice(0, Math.max(1, Number(target.maxPages) || 20));
    if (!urls.length) throw new Error('At least one URL is required for multi_open');
    const previouslyActive = openInBackground ? await getActiveTabInCurrentWindow() : null;
    const delayMs = clamp(Number(target.delayMs) || 0, 0, 120000);
    const pages = [];

    for (let index = 0; index < urls.length; index += 1) {
      if (index > 0 && delayMs > 0) await new Promise((resolve) => setTimeout(resolve, delayMs));
      const run = await openTabAndRun(urls[index], shouldFocusNewTab, actions, previouslyActive);
      if (hasExtractedData(run.extracted)) {
        pages.push({ url: urls[index], extracted: run.extracted });
      }
    }

    return { message: `Opened ${urls.length} URL(s)`, extracted: { pages } };
  }

  if (type === 'active_tab_actions') {
    const [activeTab] = await chrome.tabs.query({
      active: true,
      currentWindow: toBoolean(target.tabAuditCurrentWindowOnly, true)
    });
    if (!activeTab?.id) throw new Error('No active tab found for active_tab_actions');
    const extracted = await runActionsOnTab(activeTab.id, actions);
    return { message: 'Executed actions on active tab', extracted };
  }

  if (type === 'bookmark_folder') {
    if (!target.bookmarkFolderId) throw new Error('bookmarkFolderId is required');
    const children = await chrome.bookmarks.getChildren(target.bookmarkFolderId);
    const urls = children
      .map((item) => item.url || '')
      .filter(Boolean)
      .slice(0, Math.max(1, Number(target.maxPages) || 50));
    if (!urls.length) throw new Error('No bookmark URLs found in folder');
    const previouslyActive = openInBackground ? await getActiveTabInCurrentWindow() : null;
    const pages = [];
    for (const url of urls) {
      const run = await openTabAndRun(url, shouldFocusNewTab, actions, previouslyActive);
      if (hasExtractedData(run.extracted)) pages.push({ url, extracted: run.extracted });
    }
    return { message: `Opened ${urls.length} bookmark URL(s)`, extracted: { pages } };
  }

  if (type === 'rss_feed') {
    const feedUrl = target.feedUrl || target.url;
    if (!feedUrl) throw new Error('feedUrl is required');
    const maxItems = Math.max(1, Number(target.maxItems) || 20);
    const response = await fetch(feedUrl);
    if (!response.ok) throw new Error(`RSS fetch failed (${response.status})`);
    const xml = await response.text();
    const items = extractFeedItems(xml, maxItems);

    const state = await getState();
    const seen = state.rssSeen?.[schedule.id] || {};
    const onlyNew = toBoolean(target.onlyNewItems, true);
    const filtered = onlyNew
      ? items.filter((item) => {
          const key = item.guid || item.link || item.title;
          return key && !seen[key];
        })
      : items;

    const now = nowIso();
    const nextSeen = { ...seen };
    for (const item of filtered) {
      const key = item.guid || item.link || item.title;
      if (key) nextSeen[key] = now;
    }
    state.rssSeen = { ...(state.rssSeen || {}), [schedule.id]: nextSeen };
    await saveState(state);

    return { message: `Fetched RSS (${filtered.length} item(s))`, extracted: { feed: filtered } };
  }

  if (type === 'sitemap_crawl') {
    const sitemapUrl = target.sitemapUrl || target.url;
    if (!sitemapUrl) throw new Error('sitemapUrl is required');
    const response = await fetch(sitemapUrl);
    if (!response.ok) throw new Error(`Sitemap fetch failed (${response.status})`);
    const xml = await response.text();
    const maxItems = Math.max(1, Number(target.maxPages) || 20);
    const urls = extractSitemapUrls(xml, target.urlPattern || '', maxItems);
    const previouslyActive = openInBackground ? await getActiveTabInCurrentWindow() : null;
    const pages = [];
    for (const url of urls) {
      const run = await openTabAndRun(url, shouldFocusNewTab, actions, previouslyActive);
      if (hasExtractedData(run.extracted)) pages.push({ url, extracted: run.extracted });
    }
    return { message: `Crawled ${urls.length} sitemap URL(s)`, extracted: { pages, urls } };
  }

  if (type === 'api_fetch') {
    const apiUrl = target.apiUrl || target.url;
    if (!apiUrl) throw new Error('apiUrl is required');
    const request = target.apiRequest || {};
    const method = request.method || 'GET';
    const headers = request.headers || { 'content-type': 'application/json' };
    const body = method === 'GET' ? undefined : (request.body || undefined);
    const response = await fetch(apiUrl, { method, headers, body });
    const text = await response.text();
    const json = parseJsonSafe(text, null);
    return {
      message: `API fetch responded ${response.status}`,
      status: response.status,
      extracted: { api: json ?? text }
    };
  }

  if (type === 'file_download') {
    const downloadUrl = target.downloadUrl || target.url;
    if (!downloadUrl) throw new Error('downloadUrl is required');
    const filename = target.downloadFilename || 'downloaded-file';
    await chrome.downloads.download({
      url: downloadUrl,
      filename,
      saveAs: true,
      conflictAction: 'uniquify'
    });
    return { message: `Download started for ${downloadUrl}` };
  }

  if (type === 'search_query') {
    const query = String(target.searchQuery || '').trim();
    if (!query) throw new Error('searchQuery is required');
    const engine = String(target.searchEngine || 'https://www.google.com/search?q={query}');
    const queries = query.split('\n').map((item) => item.trim()).filter(Boolean);
    const topN = Math.max(1, Number(target.searchOpenTopN) || 5);
    const urls = queries
      .slice(0, topN)
      .map((q) => engine.includes('{query}') ? engine.replace('{query}', encodeURIComponent(q)) : `${engine}${encodeURIComponent(q)}`);
    const previouslyActive = openInBackground ? await getActiveTabInCurrentWindow() : null;
    for (const url of urls) {
      await openTabAndRun(url, shouldFocusNewTab, actions, previouslyActive);
    }
    return { message: `Opened ${urls.length} search result tab(s)`, extracted: { queries } };
  }

  if (type === 'form_submit') {
    const formUrl = target.formUrl || target.url;
    if (!formUrl) throw new Error('formUrl is required');
    const previouslyActive = openInBackground ? await getActiveTabInCurrentWindow() : null;
    const run = await openTabAndRun(formUrl, shouldFocusNewTab, actions, previouslyActive);
    if (run.tabId && target.submitSelector) {
      await chrome.scripting.executeScript({
        target: { tabId: run.tabId },
        func: (selector) => {
          const btn = document.querySelector(selector);
          if (!btn) throw new Error(`submit selector not found: ${selector}`);
          btn.click();
        },
        args: [target.submitSelector]
      });
    }
    return { message: 'Form workflow executed', extracted: run.extracted || {} };
  }

  if (type === 'tab_audit') {
    const tabs = await chrome.tabs.query(
      target.tabAuditCurrentWindowOnly ? { currentWindow: true } : {}
    );
    const mapped = tabs.map((tab) => ({
      id: tab.id,
      title: tab.title || '',
      url: tab.url || '',
      active: Boolean(tab.active),
      pinned: Boolean(tab.pinned)
    }));
    return { message: `Audited ${mapped.length} tab(s)`, extracted: { tabs: mapped } };
  }

  if (type === 'dom_watch') {
    const watchUrl = target.watchUrl || target.url;
    if (!watchUrl) throw new Error('watchUrl is required');
    if (!target.watchSelector) throw new Error('watchSelector is required');
    const previouslyActive = openInBackground ? await getActiveTabInCurrentWindow() : null;
    const run = await openTabAndRun(watchUrl, shouldFocusNewTab, actions, previouslyActive);
    const check = await chrome.scripting.executeScript({
      target: { tabId: run.tabId },
      func: (selector, contains) => {
        const el = document.querySelector(selector);
        const text = el?.textContent?.trim() || '';
        const matched = contains ? text.includes(contains) : Boolean(el);
        return { selector, contains, matched, text };
      },
      args: [target.watchSelector, target.watchContains || '']
    });
    return { message: 'DOM watch evaluated', extracted: { watch: check?.[0]?.result || null, actions: run.extracted || {} } };
  }

  if (type === 'screenshot_capture') {
    const screenshotUrl = target.screenshotUrl || target.url;
    if (!screenshotUrl) throw new Error('screenshotUrl is required');
    const previouslyActive = await getActiveTabInCurrentWindow();
    const tab = await chrome.tabs.create({ url: screenshotUrl, active: true });
    if (!tab?.id) throw new Error('Failed to open screenshot tab');
    await waitForTabComplete(tab.id);
    const actionExtracted = await runActionsOnTab(tab.id, actions);
    const dataUrl = await chrome.tabs.captureVisibleTab(undefined, {
      format: target.screenshotFormat === 'jpeg' ? 'jpeg' : 'png'
    });
    const filenameBase = sanitizeFilenamePart(schedule.name || 'screenshot');
    await chrome.downloads.download({
      url: dataUrl,
      filename: `webcron/${filenameBase}-${Date.now()}.${target.screenshotFormat === 'jpeg' ? 'jpg' : 'png'}`,
      saveAs: true,
      conflictAction: 'uniquify'
    });
    if (previouslyActive?.id && tab.id !== previouslyActive.id) {
      await restoreActiveTab(previouslyActive);
    }
    return { message: 'Screenshot captured and downloaded', extracted: { screenshot: true, actions: actionExtracted } };
  }

  if (type === 'webhook') {
    const request = target.request || {};
    const method = request.method || 'POST';
    const headers = request.headers || { 'content-type': 'application/json' };

    const response = await fetch(target.url, {
      method,
      headers,
      body: request.body || undefined
    });

    return {
      message: `Webhook responded ${response.status}`,
      status: response.status
    };
  }

  throw new Error(`Unsupported target type: ${rawType}`);
}

function buildDestinationPayload(schedule, source, startedAt, finishedAt, result, includeCapturedData, transformOutcome) {
  const payloadResult = { ...(result || {}) };
  if (!includeCapturedData && payloadResult && typeof payloadResult === 'object') {
    delete payloadResult.extracted;
  }

  const outputKey = String(schedule?.transform?.outputKey || 'transformed');
  const transformed =
    transformOutcome?.applied
      ? {
          [outputKey]: transformOutcome.output,
          mode: transformOutcome.mode
        }
      : undefined;

  return {
    schedule: {
      id: schedule.id,
      name: schedule.name,
      groupId: schedule.groupId || null,
      targetType: schedule?.target?.type || 'open_url'
    },
    source,
    startedAt,
    finishedAt,
    result: payloadResult,
    transformed
  };
}

async function deliverDestination(schedule, source, startedAt, finishedAt, result, transformOutcome) {
  const destination = schedule?.destination || {};
  const type = destination.type || 'local_store';
  const enabled = destination.enabled !== false;

  if (!enabled) return { delivered: false, message: 'disabled' };
  if (type === 'local_store') return { delivered: false, message: 'local_store' };

  if (type === 'webhook') {
    const request = destination.request || {};
    const url = request.url || '';
    if (!url) {
      throw new Error('Destination webhook URL is required');
    }

    const method = request.method || 'POST';
    const headers = request.headers || { 'content-type': 'application/json' };
    const payload = buildDestinationPayload(
      schedule,
      source,
      startedAt,
      finishedAt,
      result,
      destination.includeCapturedData !== false,
      transformOutcome
    );

    const response = await fetch(url, {
      method,
      headers,
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      throw new Error(`Destination webhook failed (${response.status})`);
    }

    return { delivered: true, message: `webhook ${response.status}` };
  }

  throw new Error(`Unsupported destination type: ${type}`);
}

async function runSchedule(schedule, source) {
  const startedAt = nowIso();
  let tabIdsToClose = [];

  try {
    const result = await runTarget(schedule);
    tabIdsToClose = Array.isArray(result?.tabIdsToClose) ? result.tabIdsToClose : [];
    const safeResult = { ...(result || {}) };
    delete safeResult.tabIdsToClose;

    const transformOutcome = applyTransform(safeResult, schedule?.transform);
    await writeCapturedData(schedule, source, safeResult?.extracted || {});
    const finishedAt = nowIso();
    const destination = await deliverDestination(
      schedule,
      source,
      startedAt,
      finishedAt,
      safeResult,
      transformOutcome
    );
    const extractedKeys = Object.keys(safeResult?.extracted || {}).length;
    const destinationSuffix = destination.delivered ? ` • destination: ${destination.message}` : '';
    const transformSuffix = transformOutcome.applied ? ` • transform: ${transformOutcome.mode}` : '';

    await writeHistory({
      id: uid(),
      scheduleId: schedule.id,
      scheduleName: schedule.name,
      groupId: schedule.groupId || null,
      status: 'SUCCESS',
      source,
      startedAt,
      finishedAt,
      detail: `${result.message || 'Completed'}${Array.isArray(schedule?.target?.actions) && schedule.target.actions.length ? ` • extracted keys: ${extractedKeys}` : ''}${transformSuffix}${destinationSuffix}`
    });

    return { ok: true, result: safeResult };
  } catch (error) {
    await writeHistory({
      id: uid(),
      scheduleId: schedule.id,
      scheduleName: schedule.name,
      groupId: schedule.groupId || null,
      status: 'ERROR',
      source,
      startedAt,
      finishedAt: nowIso(),
      detail: serializeError(error)
    });

    return { ok: false, error: serializeError(error) };
  } finally {
    if (tabIdsToClose.length) {
      const uniqueIds = Array.from(new Set(tabIdsToClose.filter((id) => Number.isFinite(id))));
      await Promise.all(
        uniqueIds.map(async (tabId) => {
          try {
            await chrome.tabs.remove(tabId);
          } catch {
            // ignore if tab already closed by user/session
          }
        })
      );
    }
  }
}

async function rebuildAlarms() {
  const state = await getState();
  await chrome.alarms.clearAll();

  const nextSchedules = [];
  for (const schedule of state.schedules) {
    const result = await scheduleAlarm(schedule);
    nextSchedules.push({
      ...schedule,
      nextRunAt: result?.nextRunAt || null,
      nextTriggerAt: result?.triggerAt || null
    });
  }

  state.schedules = nextSchedules;
  await saveState(state);
}

async function migrateLegacyData() {
  const state = await getState();
  const legacy = await chrome.storage.local.get({ file_chat_tasks: [] });
  const fileTasks = legacy.file_chat_tasks || [];

  if (!fileTasks.length || state.schedules.length) return;

  const groupId = uid();
  const migratedGroups = [{
    id: groupId,
    name: 'Migrated',
    description: 'Imported from legacy tasks',
    color: '#0ea5e9',
    createdAt: nowIso(),
    updatedAt: nowIso()
  }];

  const migratedSchedules = fileTasks.map((task, index) => {
    const anchor = new Date();
    anchor.setHours(Number(task.start_hour) || 0);
    anchor.setMinutes(Number(task.start_minute) || 0);
    anchor.setSeconds(0, 0);

    return {
      id: task.id || uid(),
      name: `Imported Task ${index + 1}`,
      description: '',
      enabled: true,
      groupId,
      flexWindowMinutes: 0,
      createdAt: nowIso(),
      updatedAt: nowIso(),
      pattern: {
        kind: 'recurring',
        recurrence: {
          mode: 'rate',
          rate: {
            value: 1,
            unit: 'days'
          },
          startAt: anchor.toISOString()
        }
      },
      target: {
        type: 'open_url',
        url: task.start_url || 'https://example.com',
        openInForeground: true,
        startUrl: '',
        endUrl: '',
        maxPages: 10,
        delayMs: 500,
        actions: [],
        request: {
          method: 'POST',
          headers: {
            'content-type': 'application/json'
          },
          body: ''
        }
      },
      destination: {
        type: 'local_store',
        enabled: true,
        includeCapturedData: true,
        request: {
          url: '',
          method: 'POST',
          headers: {
            'content-type': 'application/json'
          }
        }
      },
      transform: {
        enabled: false,
        mode: 'pick',
        pickPaths: [],
        template: '',
        outputKey: 'transformed'
      },
      nextRunAt: null,
      nextTriggerAt: null,
      lastRunAt: null
    };
  });

  await saveState({
    schedules: migratedSchedules,
    groups: migratedGroups,
    history: state.history,
    capturedData: state.capturedData,
    rssSeen: state.rssSeen
  });

  await chrome.storage.local.remove(['file_chat_tasks']);
}

async function initialize() {
  await migrateLegacyData();
  await rebuildAlarms();
}

chrome.runtime.onInstalled.addListener(() => {
  initialize().catch((err) => console.error('Init error (onInstalled):', err));
});

chrome.runtime.onStartup.addListener(() => {
  initialize().catch((err) => console.error('Init error (onStartup):', err));
});

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (!alarm.name.startsWith(ALARM_PREFIX)) return;

  const scheduleId = alarm.name.slice(ALARM_PREFIX.length);
  const initialState = await getState();
  const schedule = initialState.schedules.find((item) => item.id === scheduleId);
  if (!schedule || !schedule.enabled) return;

  const runResult = await runSchedule(schedule, 'ALARM');

  // Re-read state after runSchedule because it may have appended history/capturedData.
  // Using the stale pre-run snapshot here would overwrite newly captured datasets.
  const latestState = await getState();
  const nextSchedules = latestState.schedules.map((item) => {
    if (item.id !== scheduleId) return item;

    const updated = {
      ...item,
      lastRunAt: nowIso(),
      updatedAt: nowIso()
    };

    if (item.pattern?.kind === 'one-off') {
      updated.enabled = false;
      updated.nextRunAt = null;
      updated.nextTriggerAt = null;
      return updated;
    }

    return updated;
  });

  latestState.schedules = nextSchedules;
  await saveState(latestState);

  if (runResult.ok) {
    await rebuildAlarms();
  }
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  const action = message?.action;

  if (!action) return false;

  (async () => {
    if (action === 'SCHEDULES_UPDATED') {
      await rebuildAlarms();
      sendResponse({ ok: true });
      return;
    }

    if (action === 'RUN_SCHEDULE_NOW') {
      const state = await getState();
      const schedule = state.schedules.find((item) => item.id === message.scheduleId);
      if (!schedule) {
        sendResponse({ ok: false, error: 'Schedule not found' });
        return;
      }

      const result = await runSchedule(schedule, 'MANUAL');
      sendResponse(result);
      return;
    }

    if (action === 'RUN_GROUP_NOW') {
      const state = await getState();
      const groupSchedules = state.schedules.filter((item) => item.groupId === message.groupId && item.enabled);
      const results = [];

      for (const schedule of groupSchedules) {
        results.push(await runSchedule(schedule, 'GROUP_MANUAL'));
      }

      sendResponse({ ok: true, count: results.length, results });
      return;
    }

    if (action === 'TOGGLE_GROUP') {
      const state = await getState();
      const enabled = Boolean(message.enabled);

      state.schedules = state.schedules.map((schedule) => {
        if (schedule.groupId !== message.groupId) return schedule;
        return {
          ...schedule,
          enabled,
          updatedAt: nowIso()
        };
      });

      await saveState(state);
      await rebuildAlarms();
      sendResponse({ ok: true });
      return;
    }

    if (action === 'PING') {
      sendResponse({ ok: true, at: nowIso() });
      return;
    }

    if (action === 'LIST_CAPTURED_DATA') {
      const state = await getState();
      sendResponse({ ok: true, datasets: state.capturedData });
      return;
    }

    if (action === 'EXPORT_CAPTURED_DATASET') {
      const state = await getState();
      const dataset = state.capturedData.find((item) => item.id === message.datasetId);
      if (!dataset) {
        sendResponse({ ok: false, error: 'Dataset not found' });
        return;
      }

      const timestamp = dataset.capturedAt.replace(/[:.]/g, '-');
      const scheduleName = sanitizeFilenamePart(dataset.scheduleName || dataset.scheduleId);
      await exportJson(dataset, `webcron/${scheduleName}-${timestamp}.json`);
      sendResponse({ ok: true });
      return;
    }

    if (action === 'EXPORT_ALL_CAPTURED_DATA') {
      const state = await getState();
      const payload = {
        exportedAt: nowIso(),
        count: state.capturedData.length,
        datasets: state.capturedData
      };
      await exportJson(payload, `webcron/all-captured-data-${Date.now()}.json`);
      sendResponse({ ok: true });
      return;
    }

    if (action === 'CLEAR_CAPTURED_DATA') {
      const state = await getState();
      const count = state.capturedData.length;
      state.capturedData = [];
      await saveState(state);
      sendResponse({ ok: true, count });
      return;
    }

    sendResponse({ ok: false, error: `Unknown action: ${action}` });
  })().catch((error) => {
    sendResponse({ ok: false, error: serializeError(error) });
  });

  return true;
});
