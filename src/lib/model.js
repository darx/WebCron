/** @typedef {'one-off' | 'recurring'} OccurrenceKind */
/** @typedef {'rate' | 'cron'} RecurrenceMode */
/** @typedef {'minutes' | 'hours' | 'days' | 'weeks'} RateUnit */
/**
 * @typedef {'open_url' | 'crawl_range' | 'webhook' | 'multi_open' | 'active_tab_actions' | 'bookmark_folder' | 'rss_feed' | 'sitemap_crawl' | 'api_fetch' | 'file_download' | 'search_query' | 'form_submit' | 'tab_audit' | 'dom_watch' | 'screenshot_capture'} TargetType
 */
/** @typedef {'pick' | 'template'} TransformMode */
/** @typedef {'local_store' | 'webhook'} DestinationType */

/**
 * @typedef {Object} Group
 * @property {string} id
 * @property {string} name
 * @property {string} description
 * @property {string} color
 * @property {string} createdAt
 * @property {string} updatedAt
 */

/**
 * @typedef {{ type: 'href_segment_number', index: number } | { type: 'title_year' } | { type: 'trim' } | { type: 'age_with_ms' } | { type: 'number_sanitize' }} ExtractTransform
 */

/**
 * @typedef {Object} ExtractListField
 * @property {string} name
 * @property {string} selector
 * @property {string=} property
 * @property {string=} attribute
 * @property {boolean=} required
 * @property {ExtractTransform=} transform
 */

/**
 * @typedef {{ type: 'wait', ms: number } | { type: 'click', selector: string } | { type: 'input', selector: string, value: string, dispatch?: 'input' | 'change' | 'both' } | { type: 'scroll', selector?: string, behavior?: 'auto' | 'smooth' } | { type: 'extract', selector: string, attribute?: string, saveAs: string } | { type: 'extract_list', rowSelector: string, fields: ExtractListField[], saveAs: string }} BrowserAction
 */

/**
 * @typedef {Object} Schedule
 * @property {string} id
 * @property {string=} templateId
 * @property {string} name
 * @property {string} description
 * @property {boolean} enabled
 * @property {string} groupId
 * @property {number} flexWindowMinutes
 * @property {string} createdAt
 * @property {string} updatedAt
 * @property {string | null | undefined} lastRunAt
 * @property {string | null | undefined} nextRunAt
 * @property {string | null | undefined} nextTriggerAt
 * @property {{kind: OccurrenceKind, oneOffAt?: string, recurrence: {mode: RecurrenceMode, rate: {value: number, unit: RateUnit}, cron: {expression: string}, startAt?: string, endAt?: string}}} pattern
 * @property {{type: TargetType, url: string, startUrl: string, endUrl: string, urls: string[], maxPages: number, delayMs: number, singleTabForCrawl: boolean, openInForeground: boolean, bookmarkFolderId: string, feedUrl: string, sitemapUrl: string, apiUrl: string, downloadUrl: string, downloadFilename: string, searchEngine: string, searchQuery: string, formUrl: string, submitSelector: string, watchUrl: string, watchSelector: string, watchContains: string, screenshotUrl: string, maxItems: number, onlyNewItems: boolean, urlPattern: string, searchOpenTopN: number, tabAuditCurrentWindowOnly: boolean, screenshotFullPage: boolean, screenshotFormat: 'png' | 'jpeg', actions: BrowserAction[], request: {method: string, headers: Record<string, string>, body: string}, apiRequest: {method: string, headers: Record<string, string>, body: string}}} target
 * @property {{enabled: boolean, mode: TransformMode, pickPaths: string[], template: string, outputKey: string}} transform
 * @property {{type: DestinationType, enabled: boolean, includeCapturedData: boolean, request: {url: string, method: string, headers: Record<string, string>}}} destination
 */

/**
 * @typedef {Object} HistoryEntry
 * @property {string} id
 * @property {string} scheduleId
 * @property {string} scheduleName
 * @property {string | null | undefined} groupId
 * @property {'SUCCESS' | 'ERROR'} status
 * @property {'ALARM' | 'MANUAL' | 'GROUP_MANUAL'} source
 * @property {string} startedAt
 * @property {string} finishedAt
 * @property {string} detail
 */

/**
 * @typedef {Object} CapturedDataset
 * @property {string} id
 * @property {string} scheduleId
 * @property {string} scheduleName
 * @property {string | null | undefined} groupId
 * @property {'ALARM' | 'MANUAL' | 'GROUP_MANUAL'} source
 * @property {string} capturedAt
 * @property {Record<string, unknown>} data
 */

/**
 * @typedef {Object} ExtensionState
 * @property {Schedule[]} schedules
 * @property {Group[]} groups
 * @property {HistoryEntry[]} history
 * @property {CapturedDataset[]} capturedData
 */

export const STORAGE_KEYS = {
  schedules: 'schedules',
  groups: 'groups',
  history: 'history',
  capturedData: 'capturedData'
};

export function uid() {
  return crypto.randomUUID();
}

export function nowIso() {
  return new Date().toISOString();
}

/** @returns {Group} */
export function newGroup() {
  return {
    id: uid(),
    name: 'Default Group',
    description: 'Primary schedule group',
    color: '#0284c7',
    createdAt: nowIso(),
    updatedAt: nowIso()
  };
}

/** @param {string} [groupId=''] @returns {Schedule} */
export function newSchedule(groupId = '') {
  const now = nowIso();
  const oneHourLater = new Date(Date.now() + 60 * 60 * 1000).toISOString();

  return {
    id: uid(),
    name: 'New Schedule',
    description: '',
    enabled: true,
    groupId,
    flexWindowMinutes: 0,
    createdAt: now,
    updatedAt: now,
    lastRunAt: null,
    nextRunAt: null,
    nextTriggerAt: null,
    pattern: {
      kind: 'one-off',
      oneOffAt: oneHourLater,
      recurrence: {
        mode: 'rate',
        rate: {
          value: 1,
          unit: 'days'
        },
        cron: {
          expression: '0 9 * * 1-5'
        }
      }
    },
    target: {
      type: 'open_url',
      url: 'https://example.com',
      startUrl: '',
      endUrl: '',
      urls: ['https://example.com'],
      maxPages: 10,
      delayMs: 500,
      singleTabForCrawl: true,
      openInForeground: true,
      bookmarkFolderId: '',
      feedUrl: 'https://example.com/feed.xml',
      sitemapUrl: 'https://example.com/sitemap.xml',
      apiUrl: 'https://example.com/api',
      downloadUrl: 'https://example.com/file.pdf',
      downloadFilename: 'downloaded-file',
      searchEngine: 'https://www.google.com/search?q={query}',
      searchQuery: 'site:github.com sveltekit',
      formUrl: 'https://example.com/form',
      submitSelector: 'form button[type="submit"]',
      watchUrl: 'https://example.com/status',
      watchSelector: 'body',
      watchContains: 'Operational',
      screenshotUrl: 'https://example.com',
      maxItems: 20,
      onlyNewItems: true,
      urlPattern: '',
      searchOpenTopN: 5,
      tabAuditCurrentWindowOnly: true,
      screenshotFullPage: true,
      screenshotFormat: 'png',
      actions: [],
      request: {
        method: 'POST',
        headers: {
          'content-type': 'application/json'
        },
        body: '{"hello":"world"}'
      },
      apiRequest: {
        method: 'GET',
        headers: {
          'content-type': 'application/json'
        },
        body: ''
      }
    },
    transform: {
      enabled: false,
      mode: 'pick',
      pickPaths: [],
      template: '',
      outputKey: 'transformed'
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
    }
  };
}
