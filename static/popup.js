const STORAGE_KEYS = {
  schedules: 'schedules',
  history: 'history'
};
const THEME_PREFERENCE_KEY = 'openweb-theme-preference';

const MAX_SCHEDULES = 6;

const dom = {
  statTotal: document.querySelector('#stat-total'),
  statEnabled: document.querySelector('#stat-enabled'),
  statHistory: document.querySelector('#stat-history'),
  list: document.querySelector('#schedule-list'),
  status: document.querySelector('#status'),
  refresh: document.querySelector('#refresh'),
  openOptions: document.querySelector('#open-options'),
  openDashboard: document.querySelector('#open-dashboard'),
  openSchedules: document.querySelector('#open-schedules'),
  themeToggle: document.querySelector('#theme-toggle'),
  itemTemplate: document.querySelector('#schedule-item-template')
};

function getStoredThemePreference() {
  const raw = localStorage.getItem(THEME_PREFERENCE_KEY);
  if (raw === 'light' || raw === 'dark' || raw === 'system') return raw;
  return 'system';
}

function getSystemTheme() {
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function resolveTheme(preference) {
  return preference === 'system' ? getSystemTheme() : preference;
}

function applyPopupTheme(preference) {
  const resolved = resolveTheme(preference);
  const root = document.documentElement;
  root.classList.toggle('theme-dark', resolved === 'dark');
  root.classList.toggle('theme-light', resolved === 'light');
  root.style.colorScheme = resolved;
  dom.themeToggle.textContent = `Theme: ${resolved === 'dark' ? 'Dark' : 'Light'}`;
}

function toggleTheme() {
  const currentPreference = getStoredThemePreference();
  const currentResolved = resolveTheme(currentPreference);
  const next = currentResolved === 'dark' ? 'light' : 'dark';
  localStorage.setItem(THEME_PREFERENCE_KEY, next);
  applyPopupTheme(next);
}

function setStatus(message, isError = false) {
  dom.status.textContent = message || '';
  dom.status.classList.toggle('error', Boolean(isError));
}

function formatDateTime(value) {
  if (!value) return 'No next run';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'No next run';
  return date.toLocaleString();
}

function toSortedSchedules(schedules) {
  return [...schedules].sort((a, b) => {
    const aNext = a.nextRunAt ? new Date(a.nextRunAt).getTime() : Number.POSITIVE_INFINITY;
    const bNext = b.nextRunAt ? new Date(b.nextRunAt).getTime() : Number.POSITIVE_INFINITY;
    return aNext - bNext;
  });
}

function createScheduleItem(schedule) {
  const node = dom.itemTemplate.content.firstElementChild.cloneNode(true);
  const name = node.querySelector('.item-name');
  const meta = node.querySelector('.item-meta');
  const runButton = node.querySelector('.run-now');

  name.textContent = schedule.name || 'Untitled schedule';
  meta.textContent = `${schedule.enabled ? 'Enabled' : 'Disabled'} • ${formatDateTime(schedule.nextRunAt)}`;
  runButton.disabled = !schedule.enabled;
  runButton.title = schedule.enabled ? 'Run now' : 'Enable in options to run';
  runButton.addEventListener('click', () => runScheduleNow(schedule.id, runButton));

  return node;
}

async function loadPopupData() {
  const state = await chrome.storage.local.get({
    [STORAGE_KEYS.schedules]: [],
    [STORAGE_KEYS.history]: []
  });

  const schedules = Array.isArray(state[STORAGE_KEYS.schedules]) ? state[STORAGE_KEYS.schedules] : [];
  const history = Array.isArray(state[STORAGE_KEYS.history]) ? state[STORAGE_KEYS.history] : [];
  const enabled = schedules.filter((item) => item.enabled).length;

  dom.statTotal.textContent = String(schedules.length);
  dom.statEnabled.textContent = String(enabled);
  dom.statHistory.textContent = String(history.length);

  const upcoming = toSortedSchedules(schedules).slice(0, MAX_SCHEDULES);
  while (dom.list.firstChild) {
    dom.list.removeChild(dom.list.firstChild);
  }

  if (!upcoming.length) {
    const empty = document.createElement('li');
    empty.className = 'item';
    const wrapper = document.createElement('div');
    wrapper.className = 'item-main';
    const name = document.createElement('p');
    name.className = 'item-name';
    name.textContent = 'No schedules yet';
    const meta = document.createElement('p');
    meta.className = 'item-meta';
    meta.textContent = 'Create one from Options.';
    wrapper.append(name, meta);
    empty.appendChild(wrapper);
    dom.list.appendChild(empty);
    return;
  }

  for (const schedule of upcoming) {
    dom.list.appendChild(createScheduleItem(schedule));
  }
}

async function runScheduleNow(scheduleId, button) {
  const previousText = button.textContent;
  button.disabled = true;
  button.textContent = 'Running...';
  setStatus('');

  try {
    const response = await chrome.runtime.sendMessage({
      action: 'RUN_SCHEDULE_NOW',
      scheduleId
    });

    if (!response?.ok) {
      setStatus(`Run failed: ${response?.error || 'Unknown error'}`, true);
      return;
    }

    setStatus('Schedule run started.');
    await loadPopupData();
  } catch (error) {
    setStatus(`Run failed: ${error?.message || 'Unknown error'}`, true);
  } finally {
    button.textContent = previousText;
    button.disabled = false;
  }
}

function wireActions() {
  dom.refresh.addEventListener('click', async () => {
    setStatus('');
    await loadPopupData();
  });

  dom.openOptions.addEventListener('click', () => {
    chrome.runtime.openOptionsPage();
  });

  dom.openDashboard.addEventListener('click', () => {
    chrome.tabs.create({ url: chrome.runtime.getURL('index.html') });
  });

  dom.openSchedules.addEventListener('click', () => {
    chrome.tabs.create({ url: chrome.runtime.getURL('schedules.html') });
  });

  dom.themeToggle.addEventListener('click', () => {
    toggleTheme();
  });
}

async function init() {
  applyPopupTheme(getStoredThemePreference());
  const media = window.matchMedia('(prefers-color-scheme: dark)');
  media.addEventListener('change', () => {
    if (getStoredThemePreference() === 'system') {
      applyPopupTheme('system');
    }
  });
  wireActions();
  try {
    await loadPopupData();
  } catch (error) {
    setStatus(`Could not load popup data: ${error?.message || 'Unknown error'}`, true);
  }
}

init();
