<script>
  import { createEventDispatcher } from 'svelte';
  import Button from '$lib/components/ui/Button.svelte';
  import ButtonGroup from '$lib/components/ui/ButtonGroup.svelte';
  import Checkbox from '$lib/components/ui/Checkbox.svelte';
  import Badge from '$lib/components/ui/Badge.svelte';
  import Alert from '$lib/components/ui/Alert.svelte';
  import Input from '$lib/components/ui/Input.svelte';
  import Select from '$lib/components/ui/Select.svelte';
  import Separator from '$lib/components/ui/Separator.svelte';
  import Switch from '$lib/components/ui/Switch.svelte';
  import Textarea from '$lib/components/ui/Textarea.svelte';
  import { newSchedule } from '$lib/model';
  
  /** @type {import('$lib/model').Schedule} */
  export let schedule;
  /** @type {import('$lib/model').Group[]} */
  export let groups = [];
  export let submitLabel = 'Save';

  const dispatch = createEventDispatcher();

  let actionsMode = 'builder';
  let editorMode = 'form';
  let scheduleJson = '{}';
  let scheduleJsonError = '';
  let actionsJson = '[]';
  let actionsError = '';
  let actionsNotice = '';
  let headersJson = '{}';
  let apiHeadersJson = '{}';
  let destinationHeadersJson = '{}';
  let actionsDraft = [];
  let hydratedScheduleId = '';
  let listFieldsJsonByIndex = {};
  let listFieldsErrorByIndex = {};
  let saveError = '';
  $: blockingErrors =
    Boolean(actionsError) ||
    Boolean(scheduleJsonError) ||
    Object.values(listFieldsErrorByIndex).some(Boolean);
  $: targetLabel = schedule?.target?.type ? schedule.target.type.replaceAll('_', ' ') : 'target';
  $: modeLabel = editorMode === 'form' ? 'Builder Mode' : 'JSON Mode';
  $: hasExtractListAction = Array.isArray(schedule?.target?.actions)
    && schedule.target.actions.some((action) => action?.type === 'extract_list');

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function defaultAction(type) {
    if (type === 'wait') return { type: 'wait', ms: 500 };
    if (type === 'click') return { type: 'click', selector: 'button' };
    if (type === 'input') return { type: 'input', selector: 'input', value: '', dispatch: 'both' };
    if (type === 'scroll') return { type: 'scroll', behavior: 'smooth' };
    if (type === 'extract') return { type: 'extract', selector: 'h1', saveAs: 'value' };
    return {
      type: 'extract_list',
      rowSelector: '#content > div.fill-table > table > tbody > tr',
      saveAs: 'list',
      fields: [{ name: 'name', selector: 'a', property: 'innerText' }]
    };
  }

  function actionLabel(action) {
    if (action.type === 'wait') return `Wait ${action.ms}ms`;
    if (action.type === 'click') return `Click ${action.selector}`;
    if (action.type === 'input') return `Input ${action.selector}`;
    if (action.type === 'scroll') return action.selector ? `Scroll to ${action.selector}` : 'Scroll page';
    if (action.type === 'extract') return `Extract ${action.selector}`;
    return `Extract list ${action.rowSelector}`;
  }

  function toLocalInput(iso) {
    if (!iso) return '';
    const date = new Date(iso);
    const offset = date.getTimezoneOffset();
    const adjusted = new Date(date.getTime() - offset * 60000);
    return adjusted.toISOString().slice(0, 16);
  }

  function fromLocalInput(localValue) {
    return localValue ? new Date(localValue).toISOString() : '';
  }

  function parseHeaders(raw) {
    try {
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return {};
      return Object.entries(parsed).reduce((acc, [key, value]) => {
        acc[key] = String(value);
        return acc;
      }, {});
    } catch {
      return {};
    }
  }

  function hydrateActionState() {
    actionsDraft = clone(Array.isArray(schedule.target.actions) ? schedule.target.actions : []);
    actionsJson = JSON.stringify(actionsDraft, null, 2);
    headersJson = JSON.stringify(schedule.target.request.headers || { 'content-type': 'application/json' }, null, 2);
    apiHeadersJson = JSON.stringify(
      schedule.target.apiRequest?.headers || { 'content-type': 'application/json' },
      null,
      2
    );
    destinationHeadersJson = JSON.stringify(
      schedule.destination?.request?.headers || { 'content-type': 'application/json' },
      null,
      2
    );
    actionsError = '';
    actionsNotice = '';
    scheduleJson = JSON.stringify(schedule, null, 2);
    scheduleJsonError = '';
    listFieldsJsonByIndex = {};
    listFieldsErrorByIndex = {};
  }

  function normalizeWholeSchedule(parsed) {
    const base = newSchedule(parsed?.groupId || '');
    return {
      ...base,
      ...parsed,
      pattern: {
        ...base.pattern,
        ...(parsed.pattern || {}),
        recurrence: {
          ...base.pattern.recurrence,
          ...(parsed.pattern?.recurrence || {}),
          rate: {
            ...base.pattern.recurrence.rate,
            ...(parsed.pattern?.recurrence?.rate || {})
          },
          cron: {
            ...base.pattern.recurrence.cron,
            ...(parsed.pattern?.recurrence?.cron || {})
          }
        }
      },
      target: {
        ...base.target,
        ...(parsed.target || {}),
        actions: Array.isArray(parsed.target?.actions) ? parsed.target.actions : base.target.actions,
        request: {
          ...base.target.request,
          ...(parsed.target?.request || {}),
          headers:
            parsed.target?.request?.headers && typeof parsed.target.request.headers === 'object'
              ? parsed.target.request.headers
              : base.target.request.headers
        },
        apiRequest: {
          ...base.target.apiRequest,
          ...(parsed.target?.apiRequest || {}),
          headers:
            parsed.target?.apiRequest?.headers && typeof parsed.target.apiRequest.headers === 'object'
              ? parsed.target.apiRequest.headers
              : base.target.apiRequest.headers
        }
      },
      transform: {
        ...base.transform,
        ...(parsed.transform || {}),
        pickPaths: Array.isArray(parsed.transform?.pickPaths)
          ? parsed.transform.pickPaths.map((item) => String(item))
          : base.transform.pickPaths
      },
      destination: {
        ...base.destination,
        ...(parsed.destination || {}),
        request: {
          ...base.destination.request,
          ...(parsed.destination?.request || {}),
          headers:
            parsed.destination?.request?.headers && typeof parsed.destination.request.headers === 'object'
              ? parsed.destination.request.headers
              : base.destination.request.headers
        }
      }
    };
  }

  function syncScheduleJsonFromForm() {
    scheduleJson = JSON.stringify(schedule, null, 2);
    scheduleJsonError = '';
  }

  function switchEditorMode(mode) {
    if (mode === 'json') {
      syncScheduleJsonFromForm();
    } else if (!scheduleJsonError) {
      hydrateActionState();
    }
    editorMode = mode;
  }

  function updateScheduleJson(raw) {
    scheduleJson = raw;
    try {
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        scheduleJsonError = 'Schedule JSON must be an object.';
        return;
      }
      schedule = normalizeWholeSchedule(parsed);
      scheduleJsonError = '';
    } catch {
      scheduleJsonError = 'Invalid schedule JSON.';
    }
  }

  function syncActionsFromBuilder() {
    schedule.target.actions = clone(actionsDraft);
    actionsJson = JSON.stringify(actionsDraft, null, 2);
    actionsError = '';
    actionsNotice = '';
  }

  function addAction(type) {
    actionsDraft = [...actionsDraft, defaultAction(type)];
    syncActionsFromBuilder();
  }

  function removeAction(index) {
    actionsDraft = actionsDraft.filter((_, i) => i !== index);
    delete listFieldsJsonByIndex[index];
    delete listFieldsErrorByIndex[index];
    syncActionsFromBuilder();
  }

  function moveAction(index, direction) {
    const next = index + direction;
    if (next < 0 || next >= actionsDraft.length) return;
    const arr = [...actionsDraft];
    const [item] = arr.splice(index, 1);
    arr.splice(next, 0, item);
    actionsDraft = arr;
    syncActionsFromBuilder();
  }

  function replaceActionType(index, type) {
    actionsDraft[index] = defaultAction(type);
    actionsDraft = [...actionsDraft];
    syncActionsFromBuilder();
  }

  function patchAction(index, patch) {
    actionsDraft[index] = { ...(actionsDraft[index]), ...(patch) };
    actionsDraft = [...actionsDraft];
    syncActionsFromBuilder();
  }

  function getListFieldsJson(index, fields) {
    if (listFieldsJsonByIndex[index] !== undefined) return listFieldsJsonByIndex[index];
    const value = JSON.stringify(Array.isArray(fields) ? fields : [], null, 2);
    listFieldsJsonByIndex[index] = value;
    return value;
  }

  function updateListFields(index, raw) {
    listFieldsJsonByIndex[index] = raw;
    try {
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        listFieldsErrorByIndex[index] = 'Fields JSON must be an array.';
        return;
      }
      patchAction(index, { fields: parsed } );
      listFieldsErrorByIndex[index] = '';
    } catch {
      listFieldsErrorByIndex[index] = 'Invalid fields JSON.';
    }
  }

  function updateActions(raw) {
    actionsJson = raw;
    try {
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        actionsError = 'Actions JSON must be an array.';
        actionsNotice = '';
        return;
      }

      const looksLikeExtractListFields =
        parsed.length > 0 &&
        parsed.every(
          (item) =>
            item &&
            typeof item === 'object' &&
            !('type' in item) &&
            typeof item.name === 'string' &&
            typeof item.selector === 'string'
        );

      const normalized = looksLikeExtractListFields
        ? [
            {
              type: 'extract_list',
              rowSelector: '#content > div.fill-table > table > tbody > tr',
              saveAs: 'list',
              fields: parsed
            }
          ]
        : parsed;

      actionsDraft = clone(normalized);
      schedule.target.actions = clone(normalized);
      actionsError = '';
      actionsNotice = looksLikeExtractListFields
        ? 'Detected fields-only JSON and wrapped it as extract_list automatically.'
        : '';
    } catch {
      actionsError = 'Invalid actions JSON.';
      actionsNotice = '';
    }
  }

  function updateHeaders(raw) {
    headersJson = raw;
    schedule.target.request.headers = parseHeaders(raw);
  }

  function updateDestinationHeaders(raw) {
    destinationHeadersJson = raw;
    schedule.destination.request.headers = parseHeaders(raw);
  }

  function updateApiHeaders(raw) {
    apiHeadersJson = raw;
    schedule.target.apiRequest.headers = parseHeaders(raw);
  }

  function switchTarget(type) {
    schedule.target.type = type;
    const defaults = {
      open_url: 'https://example.com',
      crawl_range: 'https://example.com/list/page/1',
      webhook: 'https://example.com/webhook',
      multi_open: 'https://example.com',
      bookmark_folder: '',
      rss_feed: 'https://example.com/feed.xml',
      sitemap_crawl: 'https://example.com/sitemap.xml',
      api_fetch: 'https://example.com/api',
      file_download: 'https://example.com/file.pdf',
      search_query: 'https://www.google.com/search?q={query}',
      form_submit: 'https://example.com/form',
      tab_audit: '',
      dom_watch: 'https://example.com/status',
      screenshot_capture: 'https://example.com'
    };
    if (!schedule.target.url && defaults[type]) {
      schedule.target.url = defaults[type];
    }
  }

  function switchDestination(type) {
    schedule.destination.type = type;
  }

  function getPickPathsInput() {
    return (schedule.transform.pickPaths || []).join(', ');
  }

  function updatePickPathsInput(raw) {
    schedule.transform.pickPaths = raw
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
  }

  function setOutputPreset(preset) {
    if (preset === 'raw') {
      schedule.transform.enabled = false;
      return;
    }

    schedule.transform.enabled = true;

    if (preset === 'pick') {
      schedule.transform.mode = 'pick';
      if (!Array.isArray(schedule.transform.pickPaths) || schedule.transform.pickPaths.length === 0) {
        schedule.transform.pickPaths = ['list'];
      }
      if (!schedule.transform.outputKey) {
        schedule.transform.outputKey = 'selected';
      }
      return;
    }

    schedule.transform.mode = 'template';
    if (!schedule.transform.template) {
      schedule.transform.template = 'First item: {{list.0.title}}';
    }
    if (!schedule.transform.outputKey) {
      schedule.transform.outputKey = 'message';
    }
  }

  function getUrlsText() {
    return (schedule.target.urls || []).join('\n');
  }

  function updateUrlsText(raw) {
    schedule.target.urls = raw
      .split('\n')
      .map((item) => item.trim())
      .filter(Boolean);
  }

  function save() {
    saveError = '';
    if (actionsError) {
      saveError = actionsError;
      return;
    }
    if (scheduleJsonError) {
      saveError = scheduleJsonError;
      return;
    }
    const hasCurrentListFieldError = actionsDraft.some(
      (action, index) => action.type === 'extract_list' && Boolean(listFieldsErrorByIndex[index])
    );
    if (hasCurrentListFieldError) {
      saveError = 'Fix invalid Fields JSON before saving.';
      return;
    }
    dispatch('save', schedule);
  }

  $: if (schedule?.id && hydratedScheduleId !== schedule.id) {
    hydrateActionState();
    editorMode = 'form';
    hydratedScheduleId = schedule.id;
  }
</script>

<div class="space-y-6">
  <section class="rounded-xl border border-border/70 bg-background/70 p-4">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <p class="text-sm font-semibold">{modeLabel}</p>
        <p class="text-xs text-muted-foreground">Configure trigger, target, output, and destination.</p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <Badge>{schedule.pattern.kind}</Badge>
        <Badge>{targetLabel}</Badge>
        <Badge>{schedule.destination.type}</Badge>
        {#if blockingErrors}
          <Badge tone="error">Validation Issues</Badge>
        {/if}
      </div>
    </div>
  </section>

  <section class="rounded-xl border border-border/70 bg-background/70 p-4">
    <div class="flex items-center justify-between gap-3">
      <div>
        <p class="text-sm font-semibold">Schedule Editor</p>
        <p class="text-xs text-muted-foreground">Switch between guided form and full JSON record editor.</p>
      </div>
      <ButtonGroup>
        <Button variant={editorMode === 'form' ? 'default' : 'ghost'} on:click={() => switchEditorMode('form')}>Form</Button>
        <Button variant={editorMode === 'json' ? 'default' : 'ghost'} on:click={() => switchEditorMode('json')}>JSON</Button>
      </ButtonGroup>
    </div>
  </section>

  {#if editorMode === 'form'}
  <section class="rounded-xl border border-border/70 bg-background/70 p-4">
    <h3 class="text-sm font-semibold">Core Settings</h3>
    <div class="mt-3 grid gap-4 lg:grid-cols-2">
    <div>
      <!-- svelte-ignore a11y_label_has_associated_control -->
      <label class="mb-1 block text-xs font-medium">Name</label>
      <Input bind:value={schedule.name} />
    </div>
    <div>
      <!-- svelte-ignore a11y_label_has_associated_control -->
      <label class="mb-1 block text-xs font-medium">Group</label>
      <Select bind:value={schedule.groupId}>
        <option value="">Unassigned</option>
        {#each groups as group}
          <option value={group.id}>{group.name}</option>
        {/each}
      </Select>
    </div>
    <div class="lg:col-span-2">
      <!-- svelte-ignore a11y_label_has_associated_control -->
      <label class="mb-1 block text-xs font-medium">Description</label>
      <Textarea bind:value={schedule.description} rows={3} />
    </div>
    <div>
      <!-- svelte-ignore a11y_label_has_associated_control -->
      <label class="mb-1 block text-xs font-medium">Occurrence</label>
      <Select bind:value={schedule.pattern.kind}>
        <option value="one-off">One-off</option>
        <option value="recurring">Recurring</option>
      </Select>
    </div>
    <div>
      <!-- svelte-ignore a11y_label_has_associated_control -->
      <label class="mb-1 block text-xs font-medium">Flexible Window (minutes)</label>
      <Input type="number" min={0} max={1440} bind:value={schedule.flexWindowMinutes} />
    </div>
    </div>
  </section>

  {#if schedule.pattern.kind === 'one-off'}
    <section class="rounded-xl border border-border/70 bg-background/70 p-4">
      <h3 class="text-sm font-semibold">One-off Trigger</h3>
      <!-- svelte-ignore a11y_label_has_associated_control -->
      <label class="mb-1 block text-xs font-medium">Run at (local)</label>
      <Input
        type="datetime-local"
        value={toLocalInput(schedule.pattern.oneOffAt)}
        on:input={(event) => {
          const target = event.currentTarget;
          schedule.pattern.oneOffAt = fromLocalInput(target.value);
        }}
      />
    </section>
  {:else}
    <section class="rounded-xl border border-border/70 bg-background/70 p-4">
      <h3 class="text-sm font-semibold">Recurring Trigger</h3>
      <div class="mt-3 grid gap-4 lg:grid-cols-2">
      <div>
        <!-- svelte-ignore a11y_label_has_associated_control -->
        <label class="mb-1 block text-xs font-medium">Recurrence Mode</label>
        <Select bind:value={schedule.pattern.recurrence.mode}>
          <option value="rate">Rate</option>
          <option value="cron">Cron</option>
        </Select>
      </div>
      <div>
        <!-- svelte-ignore a11y_label_has_associated_control -->
        <label class="mb-1 block text-xs font-medium">Start at (optional)</label>
        <Input
          type="datetime-local"
          value={toLocalInput(schedule.pattern.recurrence.startAt)}
          on:input={(event) => {
            const target = event.currentTarget;
            schedule.pattern.recurrence.startAt = fromLocalInput(target.value);
          }}
        />
      </div>

      {#if schedule.pattern.recurrence.mode === 'rate'}
        <div>
          <!-- svelte-ignore a11y_label_has_associated_control -->
          <label class="mb-1 block text-xs font-medium">Every</label>
          <Input type="number" min={1} bind:value={schedule.pattern.recurrence.rate.value} />
        </div>
        <div>
          <!-- svelte-ignore a11y_label_has_associated_control -->
          <label class="mb-1 block text-xs font-medium">Unit</label>
          <Select bind:value={schedule.pattern.recurrence.rate.unit}>
            <option value="minutes">Minutes</option>
            <option value="hours">Hours</option>
            <option value="days">Days</option>
            <option value="weeks">Weeks</option>
          </Select>
        </div>
      {:else}
        <div class="lg:col-span-2">
          <!-- svelte-ignore a11y_label_has_associated_control -->
          <label class="mb-1 block text-xs font-medium">Cron Expression</label>
          <Input bind:value={schedule.pattern.recurrence.cron.expression} placeholder="0 9 * * 1-5" />
        </div>
      {/if}
      </div>
    </section>
  {/if}

  <section class="rounded-xl border border-border/70 bg-background/70 p-4">
    <h3 class="text-sm font-semibold">Target</h3>
    <div class="mt-3 grid gap-4 lg:grid-cols-2">
      <div>
        <!-- svelte-ignore a11y_label_has_associated_control -->
        <label class="mb-1 block text-xs font-medium">Type</label>
        <Select value={schedule.target.type} on:change={(e) => switchTarget(e.currentTarget.value)}>
          <option value="open_url">Open web page</option>
          <option value="crawl_range">Crawl range</option>
          <option value="webhook">Webhook</option>
          <option value="multi_open">Multi open</option>
          <option value="active_tab_actions">Active tab actions</option>
          <option value="bookmark_folder">Bookmark folder</option>
          <option value="rss_feed">RSS feed</option>
          <option value="sitemap_crawl">Sitemap crawl</option>
          <option value="api_fetch">API fetch</option>
          <option value="file_download">File download</option>
          <option value="search_query">Search query</option>
          <option value="form_submit">Form submit</option>
          <option value="tab_audit">Tab audit</option>
          <option value="dom_watch">DOM watch</option>
          <option value="screenshot_capture">Screenshot capture</option>
        </Select>
      </div>

      {#if schedule.target.type === 'open_url'}
        <div>
          <!-- svelte-ignore a11y_label_has_associated_control -->
          <label class="mb-1 block text-xs font-medium">URL</label>
          <Input type="url" bind:value={schedule.target.url} />
        </div>
        <div class="flex items-center gap-2 pt-7 text-sm">
          <Checkbox id="openForeground" bind:checked={schedule.target.openInForeground} />
          <!-- svelte-ignore a11y_label_has_associated_control -->
          <label for="openForeground">Open in foreground</label>
        </div>
      {/if}

      {#if schedule.target.type === 'crawl_range'}
        <div>
          <!-- svelte-ignore a11y_label_has_associated_control -->
          <label class="mb-1 block text-xs font-medium">Start URL</label>
          <Input type="url" bind:value={schedule.target.startUrl} />
        </div>
        <div>
          <!-- svelte-ignore a11y_label_has_associated_control -->
          <label class="mb-1 block text-xs font-medium">End URL</label>
          <Input type="url" bind:value={schedule.target.endUrl} />
        </div>
        <div>
          <!-- svelte-ignore a11y_label_has_associated_control -->
          <label class="mb-1 block text-xs font-medium">Max pages</label>
          <Input type="number" min={1} max={200} bind:value={schedule.target.maxPages} />
        </div>
        <div>
          <!-- svelte-ignore a11y_label_has_associated_control -->
          <label class="mb-1 block text-xs font-medium">Delay ms between pages</label>
          <Input type="number" min={0} max={120000} bind:value={schedule.target.delayMs} />
        </div>
        <div class="lg:col-span-2 flex items-center gap-2 text-sm">
          <Checkbox id="crawlForeground" bind:checked={schedule.target.openInForeground} />
          <!-- svelte-ignore a11y_label_has_associated_control -->
          <label for="crawlForeground">Open crawl tab in foreground</label>
        </div>
        <div class="lg:col-span-2 flex items-center gap-2 text-sm">
          <Switch id="singleTabForCrawl" bind:checked={schedule.target.singleTabForCrawl} />
          <!-- svelte-ignore a11y_label_has_associated_control -->
          <label for="singleTabForCrawl">Use one tab for the whole crawl (reuse tab)</label>
        </div>
      {/if}

      {#if schedule.target.type === 'webhook'}
        <div class="lg:col-span-2">
          <!-- svelte-ignore a11y_label_has_associated_control -->
          <label class="mb-1 block text-xs font-medium">Webhook URL</label>
          <Input type="url" bind:value={schedule.target.url} />
        </div>
        <div>
          <!-- svelte-ignore a11y_label_has_associated_control -->
          <label class="mb-1 block text-xs font-medium">Method</label>
          <Select bind:value={schedule.target.request.method}>
            <option value="GET">GET</option>
            <option value="POST">POST</option>
            <option value="PUT">PUT</option>
            <option value="PATCH">PATCH</option>
            <option value="DELETE">DELETE</option>
          </Select>
        </div>
        <div class="lg:col-span-2">
          <!-- svelte-ignore a11y_label_has_associated_control -->
          <label class="mb-1 block text-xs font-medium">Headers JSON</label>
          <Textarea value={headersJson} rows={4} on:input={(e) => updateHeaders(e.currentTarget.value)} />
        </div>
        <div class="lg:col-span-2">
          <!-- svelte-ignore a11y_label_has_associated_control -->
          <label class="mb-1 block text-xs font-medium">Body</label>
          <Textarea bind:value={schedule.target.request.body} rows={6} />
        </div>
      {/if}

      {#if schedule.target.type === 'multi_open'}
        <div class="lg:col-span-2">
          <!-- svelte-ignore a11y_label_has_associated_control -->
          <label class="mb-1 block text-xs font-medium">URLs (one per line)</label>
          <Textarea value={getUrlsText()} rows={6} on:input={(e) => updateUrlsText(e.currentTarget.value)} />
        </div>
      {/if}

      {#if schedule.target.type === 'bookmark_folder'}
        <div>
          <!-- svelte-ignore a11y_label_has_associated_control -->
          <label class="mb-1 block text-xs font-medium">Bookmark Folder ID</label>
          <Input bind:value={schedule.target.bookmarkFolderId} />
        </div>
      {/if}

      {#if schedule.target.type === 'rss_feed'}
        <div>
          <!-- svelte-ignore a11y_label_has_associated_control -->
          <label class="mb-1 block text-xs font-medium">Feed URL</label>
          <Input type="url" bind:value={schedule.target.feedUrl} />
        </div>
        <div>
          <!-- svelte-ignore a11y_label_has_associated_control -->
          <label class="mb-1 block text-xs font-medium">Max items</label>
          <Input type="number" min={1} max={200} bind:value={schedule.target.maxItems} />
        </div>
        <div class="lg:col-span-2 flex items-center gap-2 text-sm">
          <Checkbox id="onlyNewItems" bind:checked={schedule.target.onlyNewItems} />
          <!-- svelte-ignore a11y_label_has_associated_control -->
          <label for="onlyNewItems">Only process new items</label>
        </div>
      {/if}

      {#if schedule.target.type === 'sitemap_crawl'}
        <div>
          <!-- svelte-ignore a11y_label_has_associated_control -->
          <label class="mb-1 block text-xs font-medium">Sitemap URL</label>
          <Input type="url" bind:value={schedule.target.sitemapUrl} />
        </div>
        <div>
          <!-- svelte-ignore a11y_label_has_associated_control -->
          <label class="mb-1 block text-xs font-medium">URL Pattern (regex optional)</label>
          <Input bind:value={schedule.target.urlPattern} placeholder="/blog/" />
        </div>
      {/if}

      {#if schedule.target.type === 'api_fetch'}
        <div class="lg:col-span-2">
          <!-- svelte-ignore a11y_label_has_associated_control -->
          <label class="mb-1 block text-xs font-medium">API URL</label>
          <Input type="url" bind:value={schedule.target.apiUrl} />
        </div>
        <div>
          <!-- svelte-ignore a11y_label_has_associated_control -->
          <label class="mb-1 block text-xs font-medium">Method</label>
          <Select bind:value={schedule.target.apiRequest.method}>
            <option value="GET">GET</option>
            <option value="POST">POST</option>
            <option value="PUT">PUT</option>
            <option value="PATCH">PATCH</option>
            <option value="DELETE">DELETE</option>
          </Select>
        </div>
        <div class="lg:col-span-2">
          <!-- svelte-ignore a11y_label_has_associated_control -->
          <label class="mb-1 block text-xs font-medium">Headers JSON</label>
          <Textarea value={apiHeadersJson} rows={4} on:input={(e) => updateApiHeaders(e.currentTarget.value)} />
        </div>
        <div class="lg:col-span-2">
          <!-- svelte-ignore a11y_label_has_associated_control -->
          <label class="mb-1 block text-xs font-medium">Body</label>
          <Textarea bind:value={schedule.target.apiRequest.body} rows={4} />
        </div>
      {/if}

      {#if schedule.target.type === 'file_download'}
        <div>
          <!-- svelte-ignore a11y_label_has_associated_control -->
          <label class="mb-1 block text-xs font-medium">Download URL</label>
          <Input type="url" bind:value={schedule.target.downloadUrl} />
        </div>
        <div>
          <!-- svelte-ignore a11y_label_has_associated_control -->
          <label class="mb-1 block text-xs font-medium">Filename</label>
          <Input bind:value={schedule.target.downloadFilename} />
        </div>
      {/if}

      {#if schedule.target.type === 'search_query'}
        <div>
          <!-- svelte-ignore a11y_label_has_associated_control -->
          <label class="mb-1 block text-xs font-medium">Search Engine URL Template</label>
          <Input bind:value={schedule.target.searchEngine} placeholder="https://www.google.com/search?q={query}" />
        </div>
        <div>
          <!-- svelte-ignore a11y_label_has_associated_control -->
          <label class="mb-1 block text-xs font-medium">Open Top N</label>
          <Input type="number" min={1} max={50} bind:value={schedule.target.searchOpenTopN} />
        </div>
        <div class="lg:col-span-2">
          <!-- svelte-ignore a11y_label_has_associated_control -->
          <label class="mb-1 block text-xs font-medium">Queries (one per line)</label>
          <Textarea bind:value={schedule.target.searchQuery} rows={5} />
        </div>
      {/if}

      {#if schedule.target.type === 'form_submit'}
        <div>
          <!-- svelte-ignore a11y_label_has_associated_control -->
          <label class="mb-1 block text-xs font-medium">Form URL</label>
          <Input type="url" bind:value={schedule.target.formUrl} />
        </div>
        <div>
          <!-- svelte-ignore a11y_label_has_associated_control -->
          <label class="mb-1 block text-xs font-medium">Submit Selector</label>
          <Input bind:value={schedule.target.submitSelector} />
        </div>
      {/if}

      {#if schedule.target.type === 'tab_audit'}
        <div class="lg:col-span-2 flex items-center gap-2 text-sm">
          <Checkbox id="tabAuditCurrentWindowOnly" bind:checked={schedule.target.tabAuditCurrentWindowOnly} />
          <!-- svelte-ignore a11y_label_has_associated_control -->
          <label for="tabAuditCurrentWindowOnly">Current window only</label>
        </div>
      {/if}

      {#if schedule.target.type === 'dom_watch'}
        <div>
          <!-- svelte-ignore a11y_label_has_associated_control -->
          <label class="mb-1 block text-xs font-medium">Watch URL</label>
          <Input type="url" bind:value={schedule.target.watchUrl} />
        </div>
        <div>
          <!-- svelte-ignore a11y_label_has_associated_control -->
          <label class="mb-1 block text-xs font-medium">Selector</label>
          <Input bind:value={schedule.target.watchSelector} />
        </div>
        <div class="lg:col-span-2">
          <!-- svelte-ignore a11y_label_has_associated_control -->
          <label class="mb-1 block text-xs font-medium">Contains text (optional)</label>
          <Input bind:value={schedule.target.watchContains} />
        </div>
      {/if}

      {#if schedule.target.type === 'screenshot_capture'}
        <div>
          <!-- svelte-ignore a11y_label_has_associated_control -->
          <label class="mb-1 block text-xs font-medium">Screenshot URL</label>
          <Input type="url" bind:value={schedule.target.screenshotUrl} />
        </div>
        <div>
          <!-- svelte-ignore a11y_label_has_associated_control -->
          <label class="mb-1 block text-xs font-medium">Format</label>
          <Select bind:value={schedule.target.screenshotFormat}>
            <option value="png">PNG</option>
            <option value="jpeg">JPEG</option>
          </Select>
        </div>
      {/if}

      {#if schedule.target.type !== 'webhook'}
        <div class="lg:col-span-2 space-y-3 rounded-md border border-border bg-background p-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <!-- svelte-ignore a11y_label_has_associated_control -->
            <label class="text-xs font-medium">Request Parameters: Actions</label>
            <ButtonGroup>
              <Button variant={actionsMode === 'builder' ? 'default' : 'ghost'} on:click={() => (actionsMode = 'builder')}>Builder</Button>
              <Button variant={actionsMode === 'json' ? 'default' : 'ghost'} on:click={() => (actionsMode = 'json')}>JSON</Button>
            </ButtonGroup>
          </div>

          {#if actionsMode === 'builder'}
            <div class="flex flex-wrap gap-2">
              <Button variant="outline" on:click={() => addAction('wait')}>+ Wait</Button>
              <Button variant="outline" on:click={() => addAction('click')}>+ Click</Button>
              <Button variant="outline" on:click={() => addAction('input')}>+ Input</Button>
              <Button variant="outline" on:click={() => addAction('scroll')}>+ Scroll</Button>
              <Button variant="outline" on:click={() => addAction('extract')}>+ Extract</Button>
              <Button variant="outline" on:click={() => addAction('extract_list')}>+ Extract List</Button>
            </div>

            <div class="space-y-2">
              {#each actionsDraft as action, index}
                <div class="rounded-md border border-border p-3">
                  <div class="mb-2 flex items-center justify-between gap-2">
                    <p class="text-xs font-medium">{index + 1}. {actionLabel(action)}</p>
                    <div class="flex gap-1">
                      <Button variant="outline" on:click={() => moveAction(index, -1)}>Up</Button>
                      <Button variant="outline" on:click={() => moveAction(index, 1)}>Down</Button>
                      <Button variant="danger" on:click={() => removeAction(index)}>Remove</Button>
                    </div>
                  </div>

                  <div class="grid gap-2 md:grid-cols-2">
                    <div>
                      <!-- svelte-ignore a11y_label_has_associated_control -->
                      <label class="mb-1 block text-xs font-medium">Action Type</label>
                      <Select value={action.type} on:change={(e) => replaceActionType(index, e.currentTarget.value)}>
                        <option value="wait">wait</option>
                        <option value="click">click</option>
                        <option value="input">input</option>
                        <option value="scroll">scroll</option>
                        <option value="extract">extract</option>
                        <option value="extract_list">extract_list</option>
                      </Select>
                    </div>

                    {#if action.type === 'wait'}
                      <div>
                        <!-- svelte-ignore a11y_label_has_associated_control -->
                        <label class="mb-1 block text-xs font-medium">Milliseconds</label>
                        <Input type="number" min={0} value={action.ms} on:input={(e) => patchAction(index, { ms: Number(e.currentTarget.value || 0) } )} />
                      </div>
                    {/if}

                    {#if action.type === 'click'}
                      <div class="md:col-span-2">
                        <!-- svelte-ignore a11y_label_has_associated_control -->
                        <label class="mb-1 block text-xs font-medium">Selector</label>
                        <Input value={action.selector} on:input={(e) => patchAction(index, { selector: e.currentTarget.value } )} />
                      </div>
                    {/if}

                    {#if action.type === 'input'}
                      <div>
                        <!-- svelte-ignore a11y_label_has_associated_control -->
                        <label class="mb-1 block text-xs font-medium">Selector</label>
                        <Input value={action.selector} on:input={(e) => patchAction(index, { selector: e.currentTarget.value } )} />
                      </div>
                      <div>
                        <!-- svelte-ignore a11y_label_has_associated_control -->
                        <label class="mb-1 block text-xs font-medium">Value</label>
                        <Input value={action.value} on:input={(e) => patchAction(index, { value: e.currentTarget.value } )} />
                      </div>
                      <div>
                        <!-- svelte-ignore a11y_label_has_associated_control -->
                        <label class="mb-1 block text-xs font-medium">Dispatch</label>
                        <Select value={action.dispatch || 'both'} on:change={(e) => patchAction(index, { dispatch: e.currentTarget.value } )}>
                          <option value="both">both</option>
                          <option value="input">input</option>
                          <option value="change">change</option>
                        </Select>
                      </div>
                    {/if}

                    {#if action.type === 'scroll'}
                      <div>
                        <!-- svelte-ignore a11y_label_has_associated_control -->
                        <label class="mb-1 block text-xs font-medium">Selector (optional)</label>
                        <Input value={action.selector || ''} on:input={(e) => patchAction(index, { selector: e.currentTarget.value || undefined } )} />
                      </div>
                      <div>
                        <!-- svelte-ignore a11y_label_has_associated_control -->
                        <label class="mb-1 block text-xs font-medium">Behaviour</label>
                        <Select value={action.behavior || 'smooth'} on:change={(e) => patchAction(index, { behavior: e.currentTarget.value } )}>
                          <option value="smooth">smooth</option>
                          <option value="auto">auto</option>
                        </Select>
                      </div>
                    {/if}

                    {#if action.type === 'extract'}
                      <div>
                        <!-- svelte-ignore a11y_label_has_associated_control -->
                        <label class="mb-1 block text-xs font-medium">Selector</label>
                        <Input value={action.selector} on:input={(e) => patchAction(index, { selector: e.currentTarget.value } )} />
                      </div>
                      <div>
                        <!-- svelte-ignore a11y_label_has_associated_control -->
                        <label class="mb-1 block text-xs font-medium">Save as key</label>
                        <Input value={action.saveAs} on:input={(e) => patchAction(index, { saveAs: e.currentTarget.value } )} />
                      </div>
                      <div class="md:col-span-2">
                        <!-- svelte-ignore a11y_label_has_associated_control -->
                        <label class="mb-1 block text-xs font-medium">Attribute (optional)</label>
                        <Input value={action.attribute || ''} on:input={(e) => patchAction(index, { attribute: e.currentTarget.value || undefined } )} />
                      </div>
                    {/if}

                    {#if action.type === 'extract_list'}
                      <div>
                        <!-- svelte-ignore a11y_label_has_associated_control -->
                        <label class="mb-1 block text-xs font-medium">Row selector</label>
                        <Input value={action.rowSelector} on:input={(e) => patchAction(index, { rowSelector: e.currentTarget.value } )} />
                      </div>
                      <div>
                        <!-- svelte-ignore a11y_label_has_associated_control -->
                        <label class="mb-1 block text-xs font-medium">Save as key</label>
                        <Input value={action.saveAs} on:input={(e) => patchAction(index, { saveAs: e.currentTarget.value } )} />
                      </div>
                      <div class="md:col-span-2">
                        <!-- svelte-ignore a11y_label_has_associated_control -->
                        <label class="mb-1 block text-xs font-medium">Fields JSON</label>
                        <Textarea
                          value={getListFieldsJson(index, action.fields)}
                          rows={8}
                          on:input={(e) => updateListFields(index, e.currentTarget.value)}
                        />
                        {#if listFieldsErrorByIndex[index]}
                          <p class="mt-1 text-xs text-rose-600">{listFieldsErrorByIndex[index]}</p>
                        {/if}
                      </div>
                    {/if}
                  </div>
                </div>
              {:else}
                <p class="text-xs text-muted-foreground">No actions yet. Add one above.</p>
              {/each}
            </div>
          {:else}
            <div>
              <Textarea value={actionsJson} rows={10} on:input={(e) => updateActions(e.currentTarget.value)} />
              {#if actionsError}
                <p class="mt-1 text-xs text-rose-600">{actionsError}</p>
              {:else if actionsNotice}
                <p class="mt-1 text-xs text-muted-foreground">{actionsNotice}</p>
              {/if}
            </div>
          {/if}

          <p class="text-xs text-muted-foreground">Action types: wait, click, input, scroll, extract, extract_list.</p>
        </div>
      {/if}
    </div>
  </section>

  <section class="rounded-xl border border-border/70 bg-background/70 p-4">
    <h3 class="text-sm font-semibold">Output</h3>
    <p class="mt-1 text-xs text-muted-foreground">Shape run output before destination delivery.</p>
    <div class="mt-3 rounded-md border border-border/70 bg-background/70 p-3 text-xs text-muted-foreground">
      {#if hasExtractListAction}
        `extract_list` already returns structured data. Use output shaping only if you need a smaller payload or custom text.
      {:else}
        Use output shaping when you want to send selected fields or custom text to a destination webhook.
      {/if}
    </div>

    <div class="mt-3">
      <p class="mb-1 text-xs font-medium">Output format</p>
      <ButtonGroup>
        <Button variant={!schedule.transform.enabled ? 'default' : 'ghost'} on:click={() => setOutputPreset('raw')}>Raw result</Button>
        <Button variant={schedule.transform.enabled && schedule.transform.mode === 'pick' ? 'default' : 'ghost'} on:click={() => setOutputPreset('pick')}>Pick fields</Button>
        <Button variant={schedule.transform.enabled && schedule.transform.mode === 'template' ? 'default' : 'ghost'} on:click={() => setOutputPreset('template')}>Template text</Button>
      </ButtonGroup>
    </div>

    <div class="mt-3 grid gap-4 lg:grid-cols-2">
      <div class="flex items-center gap-2 pt-1 text-sm">
        <Switch id="transformEnabled" bind:checked={schedule.transform.enabled} />
        <!-- svelte-ignore a11y_label_has_associated_control -->
        <label for="transformEnabled">Enable output shaping</label>
      </div>

      <div>
        <!-- svelte-ignore a11y_label_has_associated_control -->
        <label class="mb-1 block text-xs font-medium">Mode</label>
        <Select bind:value={schedule.transform.mode} disabled={!schedule.transform.enabled}>
          <option value="pick">Pick Paths</option>
          <option value="template">Template</option>
        </Select>
      </div>

      <div>
        <!-- svelte-ignore a11y_label_has_associated_control -->
        <label class="mb-1 block text-xs font-medium">Output Key</label>
        <Input bind:value={schedule.transform.outputKey} disabled={!schedule.transform.enabled} />
        <p class="mt-1 text-xs text-muted-foreground">Stored in destination payload under `transformed.{schedule.transform.outputKey || 'transformed'}`.</p>
      </div>

      {#if schedule.transform.mode === 'pick'}
        <div class="lg:col-span-2">
          <!-- svelte-ignore a11y_label_has_associated_control -->
          <label class="mb-1 block text-xs font-medium">Pick Paths (comma separated)</label>
          <Input
            value={getPickPathsInput()}
            disabled={!schedule.transform.enabled}
            placeholder="list, pages.0.url, pages.0.extracted"
            on:input={(e) => updatePickPathsInput(e.currentTarget.value)}
          />
          <p class="mt-1 text-xs text-muted-foreground">Paths are resolved from extracted data first, then full result.</p>
        </div>
      {:else}
        <div class="lg:col-span-2">
          <!-- svelte-ignore a11y_label_has_associated_control -->
          <label class="mb-1 block text-xs font-medium">Template</label>
          <Textarea
            bind:value={schedule.transform.template}
            rows={6}
            disabled={!schedule.transform.enabled}
            placeholder={"Movie {{list.0.title}} ({{list.0.year}})"}
          />
          <p class="mt-1 text-xs text-muted-foreground">Use placeholders like {'{{path.to.value}}'}.</p>
        </div>
      {/if}
    </div>
  </section>

  <section class="rounded-xl border border-border/70 bg-background/70 p-4">
    <h3 class="text-sm font-semibold">Destination</h3>
    <p class="mt-1 text-xs text-muted-foreground">Where run results are delivered after execution.</p>
    <div class="mt-3 grid gap-4 lg:grid-cols-2">
      <div>
        <!-- svelte-ignore a11y_label_has_associated_control -->
        <label class="mb-1 block text-xs font-medium">Type</label>
        <Select value={schedule.destination.type} on:change={(e) => switchDestination(e.currentTarget.value)}>
          <option value="local_store">Local Store</option>
          <option value="webhook">Webhook (Zapier/Make/n8n)</option>
        </Select>
      </div>
      <div class="flex items-center gap-2 pt-7 text-sm">
        <Switch id="destinationEnabled" bind:checked={schedule.destination.enabled} />
        <!-- svelte-ignore a11y_label_has_associated_control -->
        <label for="destinationEnabled">Enable destination delivery</label>
      </div>
      <div class="lg:col-span-2 flex items-center gap-2 text-sm">
        <Checkbox id="includeCapturedData" bind:checked={schedule.destination.includeCapturedData} />
        <!-- svelte-ignore a11y_label_has_associated_control -->
        <label for="includeCapturedData">Include extracted data in payload</label>
      </div>

      {#if schedule.destination.type === 'webhook'}
        <div class="lg:col-span-2">
          <!-- svelte-ignore a11y_label_has_associated_control -->
          <label class="mb-1 block text-xs font-medium">Webhook URL</label>
          <Input type="url" bind:value={schedule.destination.request.url} />
        </div>
        <div>
          <!-- svelte-ignore a11y_label_has_associated_control -->
          <label class="mb-1 block text-xs font-medium">Method</label>
          <Select bind:value={schedule.destination.request.method}>
            <option value="POST">POST</option>
            <option value="PUT">PUT</option>
            <option value="PATCH">PATCH</option>
          </Select>
        </div>
        <div class="lg:col-span-2">
          <!-- svelte-ignore a11y_label_has_associated_control -->
          <label class="mb-1 block text-xs font-medium">Headers JSON</label>
          <Textarea value={destinationHeadersJson} rows={4} on:input={(e) => updateDestinationHeaders(e.currentTarget.value)} />
        </div>
      {/if}
    </div>
  </section>
  {:else}
    <section class="space-y-2 rounded-xl border border-border/70 bg-background/70 p-4">
      <!-- svelte-ignore a11y_label_has_associated_control -->
      <label class="block text-xs font-medium">Schedule JSON</label>
      <Textarea
        value={scheduleJson}
        rows={24}
        on:input={(e) => updateScheduleJson(e.currentTarget.value)}
      />
      {#if scheduleJsonError}
        <p class="text-xs text-rose-600">{scheduleJsonError}</p>
      {:else}
        <p class="text-xs text-muted-foreground">Valid JSON. Saving will persist this full schedule object.</p>
      {/if}
    </section>
  {/if}

  <Separator />
  {#if saveError}
    <Alert tone="error">{saveError}</Alert>
  {/if}

  <div class="flex flex-wrap gap-2">
    <Button on:click={save}>{submitLabel}</Button>
    <Button variant="outline" on:click={() => dispatch('cancel')}>Cancel</Button>
  </div>
</div>
