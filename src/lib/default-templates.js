import { nowIso } from '$lib/model';

/** @typedef {import('$lib/model').Schedule} Schedule */

/**
 * @param {Schedule} schedule
 * @param {Partial<Schedule['target']>} target
 * @returns {Schedule}
 */
function withTarget(schedule, target) {
  return {
    ...schedule,
    target: {
      ...schedule.target,
      ...target
    }
  };
}

export const DEFAULT_SCHEDULE_TEMPLATES = [
  {
    id: 'weekday-engineering-news',
    name: 'Weekday Engineering News',
    description: 'Open Hacker News every weekday morning.',
    category: 'Productivity',
    apply: (schedule) => {
      let next = { ...schedule };
      next.name = 'Weekday Engineering News';
      next.description = 'Weekday news check-in.';
      next.pattern.kind = 'recurring';
      next.pattern.recurrence.mode = 'cron';
      next.pattern.recurrence.cron.expression = '0 8 * * 1-5';
      next.pattern.recurrence.startAt = '';
      next.pattern.recurrence.endAt = '';
      next.flexWindowMinutes = 5;
      next = withTarget(next, {
        type: 'open_url',
        url: 'https://news.ycombinator.com',
        openInForeground: true,
        actions: []
      });
      return next;
    }
  },
  {
    id: 'weekday-tech-headlines',
    name: 'Weekday Tech Headlines',
    description: 'Open a major tech news homepage every weekday.',
    category: 'Productivity',
    apply: (schedule) => {
      let next = { ...schedule };
      next.name = 'Weekday Tech Headlines';
      next.description = 'Read daily tech headlines.';
      next.pattern.kind = 'recurring';
      next.pattern.recurrence.mode = 'cron';
      next.pattern.recurrence.cron.expression = '30 8 * * 1-5';
      next.flexWindowMinutes = 0;
      next = withTarget(next, {
        type: 'open_url',
        url: 'https://www.theverge.com/tech',
        openInForeground: true,
        actions: []
      });
      return next;
    }
  },
  {
    id: 'daily-weather-check',
    name: 'Daily Weather Check',
    description: 'Open local weather once each morning.',
    category: 'Personal',
    apply: (schedule) => {
      let next = { ...schedule };
      next.name = 'Daily Weather Check';
      next.description = 'Morning weather glance.';
      next.pattern.kind = 'recurring';
      next.pattern.recurrence.mode = 'cron';
      next.pattern.recurrence.cron.expression = '0 7 * * *';
      next.flexWindowMinutes = 15;
      next = withTarget(next, {
        type: 'open_url',
        url: 'https://weather.com/',
        openInForeground: true,
        actions: []
      });
      return next;
    }
  },
  {
    id: 'github-notifications-morning',
    name: 'GitHub Notifications Morning',
    description: 'Open GitHub notifications each workday.',
    category: 'Developer',
    apply: (schedule) => {
      let next = { ...schedule };
      next.name = 'GitHub Notifications Morning';
      next.description = 'Daily review of assigned PR/issue notifications.';
      next.pattern.kind = 'recurring';
      next.pattern.recurrence.mode = 'cron';
      next.pattern.recurrence.cron.expression = '45 8 * * 1-5';
      next.flexWindowMinutes = 0;
      next = withTarget(next, {
        type: 'open_url',
        url: 'https://github.com/notifications',
        openInForeground: true,
        actions: []
      });
      return next;
    }
  },
  {
    id: 'daily-stackoverflow-tag-watch',
    name: 'StackOverflow Tag Watch',
    description: 'Open newest questions for a chosen tag each morning.',
    category: 'Developer',
    apply: (schedule) => {
      let next = { ...schedule };
      next.name = 'StackOverflow Tag Watch';
      next.description = 'Check new questions for your stack.';
      next.pattern.kind = 'recurring';
      next.pattern.recurrence.mode = 'cron';
      next.pattern.recurrence.cron.expression = '15 9 * * 1-5';
      next.flexWindowMinutes = 0;
      next = withTarget(next, {
        type: 'open_url',
        url: 'https://stackoverflow.com/questions/tagged/svelte?sort=Newest',
        openInForeground: true,
        actions: []
      });
      return next;
    }
  },
  {
    id: 'openai-status-monitor-webhook',
    name: 'OpenAI Status Monitor (Webhook)',
    description: 'Poll status page hourly and forward summary to webhook.',
    category: 'Integrations',
    apply: (schedule) => {
      let next = { ...schedule };
      next.name = 'OpenAI Status Monitor (Webhook)';
      next.description = 'Poll status page and send result to automations.';
      next.pattern.kind = 'recurring';
      next.pattern.recurrence.mode = 'rate';
      next.pattern.recurrence.rate.value = 1;
      next.pattern.recurrence.rate.unit = 'hours';
      next.flexWindowMinutes = 0;
      next = withTarget(next, {
        type: 'open_url',
        url: 'https://status.openai.com',
        openInForeground: true,
        actions: [{ type: 'extract', selector: 'title', saveAs: 'page_title' }]
      });
      next.destination.type = 'webhook';
      next.destination.enabled = true;
      next.destination.request.url = 'https://hooks.zapier.com/hooks/catch/your-hook-id';
      next.destination.request.method = 'POST';
      next.transform.enabled = true;
      next.transform.mode = 'pick';
      next.transform.pickPaths = ['page_title'];
      next.transform.outputKey = 'status_payload';
      return next;
    }
  },
  {
    id: 'github-release-check-webhook',
    name: 'GitHub Release Check (Webhook)',
    description: 'Track latest release page and send title/url to webhook.',
    category: 'Integrations',
    apply: (schedule) => {
      let next = { ...schedule };
      next.name = 'GitHub Release Check (Webhook)';
      next.description = 'Monitor releases for a repo.';
      next.pattern.kind = 'recurring';
      next.pattern.recurrence.mode = 'cron';
      next.pattern.recurrence.cron.expression = '0 10 * * 1-5';
      next.flexWindowMinutes = 10;
      next = withTarget(next, {
        type: 'open_url',
        url: 'https://github.com/sveltejs/svelte/releases/latest',
        openInForeground: true,
        actions: [
          { type: 'extract', selector: 'h1', saveAs: 'release_title' },
          { type: 'extract', selector: 'link[rel="canonical"]', attribute: 'href', saveAs: 'release_url' }
        ]
      });
      next.transform.enabled = true;
      next.transform.mode = 'pick';
      next.transform.pickPaths = ['release_title', 'release_url'];
      next.transform.outputKey = 'release';
      next.destination.type = 'webhook';
      next.destination.enabled = true;
      next.destination.request.url = 'https://hooks.zapier.com/hooks/catch/your-hook-id';
      return next;
    }
  },
  {
    id: 'weekly-hn-crawl',
    name: 'Weekly HN Crawl (Pages 1-5)',
    description: 'Crawl multiple Hacker News pages in one tab and extract headlines.',
    category: 'Crawling',
    apply: (schedule) => {
      let next = { ...schedule };
      next.name = 'Weekly HN Crawl (Pages 1-5)';
      next.description = 'Collect top HN headlines once a week.';
      next.pattern.kind = 'recurring';
      next.pattern.recurrence.mode = 'cron';
      next.pattern.recurrence.cron.expression = '0 9 * * 1';
      next.flexWindowMinutes = 0;
      next = withTarget(next, {
        type: 'crawl_range',
        startUrl: 'https://news.ycombinator.com/news?p=1',
        endUrl: 'https://news.ycombinator.com/news?p=5',
        maxPages: 5,
        delayMs: 1200,
        singleTabForCrawl: true,
        openInForeground: true,
        actions: [
          {
            type: 'extract_list',
            rowSelector: 'tr.athing',
            saveAs: 'headlines',
            fields: [
              { name: 'title', selector: '.titleline > a', property: 'innerText', required: true },
              { name: 'url', selector: '.titleline > a', property: 'href', required: true }
            ]
          }
        ]
      });
      next.transform.enabled = true;
      next.transform.mode = 'pick';
      next.transform.pickPaths = ['pages'];
      next.transform.outputKey = 'hn_weekly';
      return next;
    }
  },
  {
    id: 'daily-market-open',
    name: 'Daily Market Open Check',
    description: 'Open market overview at US market open weekdays.',
    category: 'Finance',
    apply: (schedule) => {
      let next = { ...schedule };
      next.name = 'Daily Market Open Check';
      next.description = 'Quick market snapshot at open.';
      next.pattern.kind = 'recurring';
      next.pattern.recurrence.mode = 'cron';
      next.pattern.recurrence.cron.expression = '30 9 * * 1-5';
      next.flexWindowMinutes = 0;
      next = withTarget(next, {
        type: 'open_url',
        url: 'https://www.cnbc.com/markets/',
        openInForeground: true,
        actions: []
      });
      return next;
    }
  },
  {
    id: 'weekly-docs-drift-check',
    name: 'Weekly Docs Drift Check',
    description: 'Open key docs pages to review upstream changes.',
    category: 'Developer',
    apply: (schedule) => {
      let next = { ...schedule };
      next.name = 'Weekly Docs Drift Check';
      next.description = 'Review core docs that impact your project.';
      next.pattern.kind = 'recurring';
      next.pattern.recurrence.mode = 'cron';
      next.pattern.recurrence.cron.expression = '0 11 * * 5';
      next.flexWindowMinutes = 15;
      next = withTarget(next, {
        type: 'open_url',
        url: 'https://kit.svelte.dev/docs',
        openInForeground: true,
        actions: [{ type: 'extract', selector: 'title', saveAs: 'page_title' }]
      });
      return next;
    }
  },
  {
    id: 'weekday-bbc-homepage',
    name: 'Weekday BBC Homepage',
    description: 'Open BBC.com each weekday morning.',
    category: 'News',
    apply: (schedule) => {
      let next = { ...schedule };
      next.name = 'Weekday BBC Homepage';
      next.description = 'Daily BBC homepage check.';
      next.pattern.kind = 'recurring';
      next.pattern.recurrence.mode = 'cron';
      next.pattern.recurrence.cron.expression = '0 8 * * 1-5';
      next.flexWindowMinutes = 5;
      next = withTarget(next, {
        type: 'open_url',
        url: 'https://www.bbc.com',
        openInForeground: true,
        actions: []
      });
      return next;
    }
  },
  {
    id: 'bbc-top-stories-rss',
    name: 'BBC Top Stories RSS',
    description: 'Fetch BBC top stories RSS and keep newest entries only.',
    category: 'News',
    apply: (schedule) => {
      let next = { ...schedule };
      next.name = 'BBC Top Stories RSS';
      next.description = 'Monitor new BBC top stories from RSS feed.';
      next.pattern.kind = 'recurring';
      next.pattern.recurrence.mode = 'rate';
      next.pattern.recurrence.rate.value = 2;
      next.pattern.recurrence.rate.unit = 'hours';
      next.flexWindowMinutes = 0;
      next = withTarget(next, {
        type: 'rss_feed',
        feedUrl: 'https://feeds.bbci.co.uk/news/rss.xml',
        maxItems: 20,
        onlyNewItems: true
      });
      return next;
    }
  },
  {
    id: 'friday-rickroll',
    name: 'Friday Rickroll',
    description: 'Open the classic Rick Astley video every Friday afternoon.',
    category: 'Fun',
    apply: (schedule) => {
      let next = { ...schedule };
      next.name = 'Friday Rickroll';
      next.description = 'Never gonna give you up.';
      next.pattern.kind = 'recurring';
      next.pattern.recurrence.mode = 'cron';
      next.pattern.recurrence.cron.expression = '0 16 * * 5';
      next.flexWindowMinutes = 0;
      next = withTarget(next, {
        type: 'open_url',
        url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
        openInForeground: true,
        actions: []
      });
      return next;
    }
  },
  {
    id: 'weekday-ops-tab-pack',
    name: 'Weekday Ops Tab Pack',
    description: 'Open a curated operations tab set at the start of each workday.',
    category: 'Operations',
    apply: (schedule) => {
      let next = { ...schedule };
      next.name = 'Weekday Ops Tab Pack';
      next.description = 'Launch daily ops tabs in one run.';
      next.pattern.kind = 'recurring';
      next.pattern.recurrence.mode = 'cron';
      next.pattern.recurrence.cron.expression = '0 8 * * 1-5';
      next.flexWindowMinutes = 0;
      next = withTarget(next, {
        type: 'multi_open',
        urls: [
          'https://calendar.google.com',
          'https://mail.google.com',
          'https://github.com/notifications',
          'https://status.openai.com'
        ],
        maxPages: 4,
        delayMs: 500,
        openInForeground: true,
        actions: []
      });
      return next;
    }
  },
  {
    id: 'active-tab-quick-extract',
    name: 'Active Tab Quick Extract',
    description: 'Manual utility template to extract key metadata from the active tab.',
    category: 'Developer',
    apply: (schedule) => {
      let next = { ...schedule };
      next.name = 'Active Tab Quick Extract';
      next.description = 'Extract title, canonical URL, and first heading from current tab.';
      next.pattern.kind = 'one-off';
      next.flexWindowMinutes = 0;
      next = withTarget(next, {
        type: 'active_tab_actions',
        actions: [
          { type: 'extract', selector: 'title', saveAs: 'page_title' },
          { type: 'extract', selector: 'link[rel="canonical"]', attribute: 'href', saveAs: 'canonical_url' },
          { type: 'extract', selector: 'h1', saveAs: 'h1' }
        ]
      });
      return next;
    }
  },
  {
    id: 'bookmark-folder-reading-sprint',
    name: 'Bookmark Folder Reading Sprint',
    description: 'Open a bookmark folder and extract page titles for each item.',
    category: 'Personal',
    apply: (schedule) => {
      let next = { ...schedule };
      next.name = 'Bookmark Folder Reading Sprint';
      next.description = 'Run through your reading-list bookmark folder.';
      next.pattern.kind = 'recurring';
      next.pattern.recurrence.mode = 'cron';
      next.pattern.recurrence.cron.expression = '0 18 * * 1-5';
      next.flexWindowMinutes = 10;
      next = withTarget(next, {
        type: 'bookmark_folder',
        bookmarkFolderId: '1',
        maxPages: 10,
        openInForeground: true,
        actions: [{ type: 'extract', selector: 'title', saveAs: 'page_title' }]
      });
      next.transform.enabled = true;
      next.transform.mode = 'pick';
      next.transform.pickPaths = ['pages'];
      next.transform.outputKey = 'reading_sprint';
      return next;
    }
  },
  {
    id: 'weekly-sitemap-health-crawl',
    name: 'Weekly Sitemap Health Crawl',
    description: 'Crawl sitemap URLs for a section and extract page titles.',
    category: 'SEO',
    apply: (schedule) => {
      let next = { ...schedule };
      next.name = 'Weekly Sitemap Health Crawl';
      next.description = 'Sample sitemap pages and check title coverage.';
      next.pattern.kind = 'recurring';
      next.pattern.recurrence.mode = 'cron';
      next.pattern.recurrence.cron.expression = '0 7 * * 1';
      next.flexWindowMinutes = 0;
      next = withTarget(next, {
        type: 'sitemap_crawl',
        sitemapUrl: 'https://www.bbc.com/sitemaps/https-sitemap-com-news-1.xml',
        urlPattern: '/news/',
        maxPages: 15,
        openInForeground: true,
        actions: [{ type: 'extract', selector: 'title', saveAs: 'page_title' }]
      });
      return next;
    }
  },
  {
    id: 'github-api-repo-pulse',
    name: 'GitHub API Repo Pulse',
    description: 'Poll GitHub public repo API and store latest stats.',
    category: 'Integrations',
    apply: (schedule) => {
      let next = { ...schedule };
      next.name = 'GitHub API Repo Pulse';
      next.description = 'Track stars/forks/open issues for a repo.';
      next.pattern.kind = 'recurring';
      next.pattern.recurrence.mode = 'rate';
      next.pattern.recurrence.rate.value = 6;
      next.pattern.recurrence.rate.unit = 'hours';
      next.flexWindowMinutes = 0;
      next = withTarget(next, {
        type: 'api_fetch',
        apiUrl: 'https://api.github.com/repos/sveltejs/kit',
        apiRequest: {
          method: 'GET',
          headers: {
            accept: 'application/vnd.github+json'
          },
          body: ''
        }
      });
      next.transform.enabled = true;
      next.transform.mode = 'pick';
      next.transform.pickPaths = ['api.stargazers_count', 'api.forks_count', 'api.open_issues_count', 'api.pushed_at'];
      next.transform.outputKey = 'repo_pulse';
      return next;
    }
  },
  {
    id: 'weekly-reference-download',
    name: 'Weekly Reference Download',
    description: 'Download a stable reference file each week.',
    category: 'Operations',
    apply: (schedule) => {
      let next = { ...schedule };
      next.name = 'Weekly Reference Download';
      next.description = 'Keep a local copy of a public spec text.';
      next.pattern.kind = 'recurring';
      next.pattern.recurrence.mode = 'cron';
      next.pattern.recurrence.cron.expression = '0 6 * * 1';
      next.flexWindowMinutes = 0;
      next = withTarget(next, {
        type: 'file_download',
        downloadUrl: 'https://www.rfc-editor.org/rfc/rfc9110.txt',
        downloadFilename: 'webcron/references/rfc9110.txt'
      });
      return next;
    }
  },
  {
    id: 'weekly-competitor-search-pulse',
    name: 'Weekly Competitor Search Pulse',
    description: 'Open search tabs for predefined market/competitor queries.',
    category: 'Research',
    apply: (schedule) => {
      let next = { ...schedule };
      next.name = 'Weekly Competitor Search Pulse';
      next.description = 'Run recurring web search checks for key terms.';
      next.pattern.kind = 'recurring';
      next.pattern.recurrence.mode = 'cron';
      next.pattern.recurrence.cron.expression = '0 9 * * 1';
      next.flexWindowMinutes = 5;
      next = withTarget(next, {
        type: 'search_query',
        searchEngine: 'https://www.google.com/search?q={query}',
        searchQuery: 'sveltekit chrome extension\nweb scraping automation tool\neventbridge schedules alternative',
        searchOpenTopN: 3,
        openInForeground: true
      });
      return next;
    }
  },
  {
    id: 'wikipedia-form-submit-smoke',
    name: 'Wikipedia Form Submit Smoke Test',
    description: 'Open Wikipedia and submit a search query automatically.',
    category: 'QA',
    apply: (schedule) => {
      let next = { ...schedule };
      next.name = 'Wikipedia Form Submit Smoke Test';
      next.description = 'Simple form automation test template.';
      next.pattern.kind = 'one-off';
      next.flexWindowMinutes = 0;
      next = withTarget(next, {
        type: 'form_submit',
        formUrl: 'https://en.wikipedia.org/wiki/Main_Page',
        submitSelector: '#searchButton',
        openInForeground: true,
        actions: [
          { type: 'wait', ms: 800 },
          { type: 'input', selector: '#searchInput', value: 'SvelteKit', dispatch: 'both' }
        ]
      });
      return next;
    }
  },
  {
    id: 'hourly-tab-audit-snapshot',
    name: 'Hourly Tab Audit Snapshot',
    description: 'Capture browser tab inventory for the current window.',
    category: 'Productivity',
    apply: (schedule) => {
      let next = { ...schedule };
      next.name = 'Hourly Tab Audit Snapshot';
      next.description = 'Track open tabs and context switching patterns.';
      next.pattern.kind = 'recurring';
      next.pattern.recurrence.mode = 'rate';
      next.pattern.recurrence.rate.value = 1;
      next.pattern.recurrence.rate.unit = 'hours';
      next.flexWindowMinutes = 0;
      next = withTarget(next, {
        type: 'tab_audit',
        tabAuditCurrentWindowOnly: true
      });
      next.transform.enabled = true;
      next.transform.mode = 'pick';
      next.transform.pickPaths = ['tabs'];
      next.transform.outputKey = 'tab_snapshot';
      return next;
    }
  },
  {
    id: 'status-page-dom-watch',
    name: 'Status Page DOM Watch',
    description: 'Watch for specific text on a status page.',
    category: 'Monitoring',
    apply: (schedule) => {
      let next = { ...schedule };
      next.name = 'Status Page DOM Watch';
      next.description = 'Detect when a key status message is present.';
      next.pattern.kind = 'recurring';
      next.pattern.recurrence.mode = 'rate';
      next.pattern.recurrence.rate.value = 30;
      next.pattern.recurrence.rate.unit = 'minutes';
      next.flexWindowMinutes = 0;
      next = withTarget(next, {
        type: 'dom_watch',
        watchUrl: 'https://status.openai.com',
        watchSelector: 'body',
        watchContains: 'All Systems Operational',
        openInForeground: true
      });
      return next;
    }
  },
  {
    id: 'daily-status-screenshot',
    name: 'Daily Status Screenshot',
    description: 'Capture and download a screenshot of a status/dashboard page.',
    category: 'Monitoring',
    apply: (schedule) => {
      let next = { ...schedule };
      next.name = 'Daily Status Screenshot';
      next.description = 'Visual snapshot for daily status reporting.';
      next.pattern.kind = 'recurring';
      next.pattern.recurrence.mode = 'cron';
      next.pattern.recurrence.cron.expression = '0 9 * * 1-5';
      next.flexWindowMinutes = 0;
      next = withTarget(next, {
        type: 'screenshot_capture',
        screenshotUrl: 'https://status.openai.com',
        screenshotFormat: 'png',
        openInForeground: true,
        actions: [{ type: 'wait', ms: 1200 }]
      });
      return next;
    }
  },
  {
    id: 'zapier-webhook-heartbeat',
    name: 'Zapier Webhook Heartbeat',
    description: 'Send a recurring heartbeat payload to a webhook endpoint.',
    category: 'Integrations',
    apply: (schedule) => {
      let next = { ...schedule };
      next.name = 'Zapier Webhook Heartbeat';
      next.description = 'Basic webhook target template for third-party workflows.';
      next.pattern.kind = 'recurring';
      next.pattern.recurrence.mode = 'rate';
      next.pattern.recurrence.rate.value = 12;
      next.pattern.recurrence.rate.unit = 'hours';
      next.flexWindowMinutes = 0;
      next = withTarget(next, {
        type: 'webhook',
        url: 'https://hooks.zapier.com/hooks/catch/your-hook-id',
        request: {
          method: 'POST',
          headers: {
            'content-type': 'application/json'
          },
          body: JSON.stringify(
            {
              source: 'open-web-scheduler',
              event: 'heartbeat',
              note: 'replace with your own payload'
            },
            null,
            2
          )
        }
      });
      return next;
    }
  },
  {
    id: 'monthly-billing-reminder',
    name: 'Monthly Billing Reminder',
    description: 'Open billing dashboard on first day of each month.',
    category: 'Operations',
    apply: (schedule) => {
      let next = { ...schedule };
      next.name = 'Monthly Billing Reminder';
      next.description = 'Monthly billing reconciliation reminder.';
      next.pattern.kind = 'recurring';
      next.pattern.recurrence.mode = 'cron';
      next.pattern.recurrence.cron.expression = '0 10 1 * *';
      next.flexWindowMinutes = 30;
      next = withTarget(next, {
        type: 'open_url',
        url: 'https://dashboard.stripe.com/billing',
        openInForeground: true,
        actions: []
      });
      return next;
    }
  },
  {
    id: 'one-off-release-day-runbook',
    name: 'One-off Release Day Runbook',
    description: 'Template for a one-time release checklist run.',
    category: 'Operations',
    apply: (schedule) => {
      let next = { ...schedule };
      next.name = 'One-off Release Day Runbook';
      next.description = 'Use this for a one-time release day checklist.';
      next.pattern.kind = 'one-off';
      next.flexWindowMinutes = 0;
      next = withTarget(next, {
        type: 'open_url',
        url: 'https://github.com/pulls',
        openInForeground: false,
        actions: []
      });
      return next;
    }
  }
];

export function createScheduleFromTemplate(base, template, enabled) {
  const now = nowIso();
  const next = template.apply({
    ...base,
    templateId: template.id,
    createdAt: now,
    updatedAt: now,
    enabled
  });
  return {
    ...next,
    templateId: template.id,
    createdAt: now,
    updatedAt: now,
    enabled
  };
}
