<script>
  import { onMount } from 'svelte';
  import Button from '$lib/components/ui/Button.svelte';
  import Card from '$lib/components/ui/Card.svelte';
  import Badge from '$lib/components/ui/Badge.svelte';
  import Alert from '$lib/components/ui/Alert.svelte';
  import Select from '$lib/components/ui/Select.svelte';
  import Input from '$lib/components/ui/Input.svelte';
  import { readState } from '$lib/chrome';
  import { clearCapturedData, exportAllCapturedData, exportCapturedDataset, listCapturedData } from '$lib/chrome';

  let datasets = [];
  let selectedId = '';
  let message = '';
  let previewExpanded = false;
  let sourceFilter = 'all';
  let search = '';

  const PREVIEW_LIMIT = 120000;

  $: filteredDatasets = datasets.filter((item) => {
    if (sourceFilter !== 'all' && item.source !== sourceFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      item.scheduleName.toLowerCase().includes(q) ||
      item.scheduleId.toLowerCase().includes(q)
    );
  });
  $: selected = filteredDatasets.find((item) => item.id === selectedId) || null;
  $: previewExpanded = false;
  $: previewJson = selected ? safeStringify(selected.data) : '';
  $: previewTruncated = previewJson.length > PREVIEW_LIMIT;
  $: previewDisplay = previewTruncated && !previewExpanded ? `${previewJson.slice(0, PREVIEW_LIMIT)}\n\n...truncated` : previewJson;

  function safeStringify(value) {
    try {
      return JSON.stringify(value, null, 2);
    } catch {
      return '{"error":"Unable to render JSON preview"}';
    }
  }

  async function reload() {
    try {
      const state = await readState();
      datasets = state.capturedData || [];
      message = '';
    } catch {
      const result = await listCapturedData();
      if (!result.ok) {
        message = `Failed to load captured data: ${result.error || 'Unknown error'}`;
        return;
      }
      datasets = result.datasets || [];
    }

    if (!selectedId && filteredDatasets.length) selectedId = filteredDatasets[0].id;
    if (selectedId && !filteredDatasets.some((item) => item.id === selectedId)) {
      selectedId = filteredDatasets[0]?.id || '';
    }
  }

  async function exportOne(id) {
    const result = await exportCapturedDataset(id);
    message = result.ok ? 'Export started.' : `Export failed: ${result.error || 'Unknown error'}`;
  }

  async function exportAll() {
    const result = await exportAllCapturedData();
    message = result.ok ? 'Export started.' : `Export failed: ${result.error || 'Unknown error'}`;
  }

  async function clearAll() {
    const result = await clearCapturedData();
    message = result.ok
      ? `Cleared ${result.count || 0} dataset(s).`
      : `Clear failed: ${result.error || 'Unknown error'}`;
    await reload();
  }

  async function copyPreview() {
    if (!previewJson) return;
    try {
      await navigator.clipboard.writeText(previewJson);
      message = 'Copied dataset JSON to clipboard.';
    } catch {
      message = 'Failed to copy preview JSON.';
    }
  }

  onMount(reload);
</script>

<div class="space-y-6 overflow-x-hidden">
  <header class="flex flex-wrap items-center justify-between gap-3">
    <div>
      <h2 class="text-3xl font-semibold tracking-tight">Captured Data</h2>
      <p class="mt-1 text-sm text-muted-foreground">Datasets captured by `extract` and `extract_list` actions.</p>
    </div>
    <div class="flex flex-wrap gap-2">
      <Button variant="outline" on:click={reload}>Refresh</Button>
      <Button variant="outline" on:click={exportAll} disabled={datasets.length === 0}>Export All JSON</Button>
      <Button variant="danger" on:click={clearAll} disabled={datasets.length === 0}>Clear All</Button>
    </div>
  </header>

  {#if message}
    <Alert>{message}</Alert>
  {/if}

  <section class="grid gap-4 md:grid-cols-4">
    <Card><p class="text-xs uppercase tracking-wide text-muted-foreground">Datasets</p><p class="mt-1 text-2xl font-semibold">{datasets.length}</p></Card>
    <Card><p class="text-xs uppercase tracking-wide text-muted-foreground">Alarm</p><p class="mt-1 text-2xl font-semibold">{datasets.filter((item) => item.source === 'ALARM').length}</p></Card>
    <Card><p class="text-xs uppercase tracking-wide text-muted-foreground">Manual</p><p class="mt-1 text-2xl font-semibold">{datasets.filter((item) => item.source === 'MANUAL').length}</p></Card>
    <Card><p class="text-xs uppercase tracking-wide text-muted-foreground">Group Manual</p><p class="mt-1 text-2xl font-semibold">{datasets.filter((item) => item.source === 'GROUP_MANUAL').length}</p></Card>
  </section>

  <section class="grid min-h-0 min-w-0 gap-4 xl:grid-cols-[380px_1fr] 2xl:grid-cols-[430px_1fr]">
    <Card class="flex min-h-0 min-w-0 flex-col rounded-xl border border-border/70 bg-background/70 p-5">
      <div class="flex items-center justify-between">
        <h3 class="text-lg font-semibold">Datasets</h3>
        <Badge>{filteredDatasets.length}</Badge>
      </div>
      <div class="mt-3 grid gap-2">
        <Input bind:value={search} placeholder="Search schedule or ID..." />
        <Select bind:value={sourceFilter}>
          <option value="all">All Sources</option>
          <option value="ALARM">ALARM</option>
          <option value="MANUAL">MANUAL</option>
          <option value="GROUP_MANUAL">GROUP_MANUAL</option>
        </Select>
      </div>

      <div class="mt-3 min-h-0 flex-1 overflow-auto">
        <div class="space-y-2 pr-1">
          {#each filteredDatasets as item}
            <button
              type="button"
              class={`w-full rounded-md border p-3 text-left transition ${selectedId === item.id ? 'border-primary bg-muted' : 'border-border hover:bg-muted/70'}`}
              on:click={() => (selectedId = item.id)}
            >
              <p class="truncate text-sm font-medium">{item.scheduleName}</p>
              <p class="mt-1 text-xs text-muted-foreground">{new Date(item.capturedAt).toLocaleString()}</p>
              <p class="mt-1 text-xs text-muted-foreground">{item.source}</p>
            </button>
          {:else}
            <p class="px-1 py-2 text-sm text-muted-foreground">No captured datasets yet.</p>
          {/each}
        </div>
      </div>
    </Card>

    <Card class="flex min-h-0 min-w-0 flex-col rounded-xl border border-border/70 bg-background/70 p-5">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h3 class="text-lg font-semibold">Dataset Preview</h3>
        {#if selected}
          <div class="flex flex-wrap gap-2">
            <Button variant="outline" on:click={copyPreview}>Copy JSON</Button>
            <Button variant="outline" on:click={() => exportOne(selected.id)}>Export JSON</Button>
            {#if previewTruncated}
              <Button variant="outline" on:click={() => (previewExpanded = !previewExpanded)}>
                {previewExpanded ? 'Collapse Preview' : 'Expand Preview'}
              </Button>
            {/if}
          </div>
        {/if}
      </div>

      {#if selected}
        <div class="mt-3 grid gap-1 text-sm text-muted-foreground">
          <p>Schedule: <span class="text-foreground">{selected.scheduleName}</span></p>
          <p>Captured: <span class="text-foreground">{new Date(selected.capturedAt).toLocaleString()}</span></p>
          <p>Source: <span class="text-foreground">{selected.source}</span></p>
          <p>Schedule ID: <span class="font-mono text-xs text-foreground">{selected.scheduleId}</span></p>
        </div>
        <div class="mt-3 min-h-0 min-w-0 max-h-100vh flex-1 overflow-auto rounded-lg border border-border bg-muted">
          <pre class="p-3 text-xs leading-relaxed">{previewDisplay}</pre>
        </div>
      {:else}
        <p class="mt-3 text-sm text-muted-foreground">Select a dataset to preview it.</p>
      {/if}
    </Card>
  </section>
</div>
