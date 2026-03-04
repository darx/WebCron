<script>
  import { onMount } from 'svelte';
  import Card from '$lib/components/ui/Card.svelte';
  import Badge from '$lib/components/ui/Badge.svelte';
  import Select from '$lib/components/ui/Select.svelte';
  import Input from '$lib/components/ui/Input.svelte';
  import { loadStateEnsured } from '$lib/state';

  let state = { schedules: [], groups: [], history: [], capturedData: [] };
  let statusFilter = 'all';
  let sourceFilter = 'all';
  let query = '';

  $: filteredHistory = state.history.filter((entry) => {
    if (statusFilter !== 'all' && entry.status !== statusFilter) return false;
    if (sourceFilter !== 'all' && entry.source !== sourceFilter) return false;
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      entry.scheduleName.toLowerCase().includes(q) ||
      entry.detail.toLowerCase().includes(q)
    );
  });
  $: successCount = state.history.filter((entry) => entry.status === 'SUCCESS').length;
  $: errorCount = state.history.filter((entry) => entry.status === 'ERROR').length;

  onMount(async () => {
    state = await loadStateEnsured();
  });
</script>

<div class="space-y-6">
  <header>
    <h2 class="text-3xl font-semibold tracking-tight">Execution History</h2>
    <p class="mt-1 text-sm text-muted-foreground">Audit runs across all schedules.</p>
  </header>

  <section class="grid gap-4 md:grid-cols-3">
    <Card><p class="text-xs uppercase tracking-wide text-muted-foreground">Runs</p><p class="mt-1 text-2xl font-semibold">{state.history.length}</p></Card>
    <Card><p class="text-xs uppercase tracking-wide text-muted-foreground">Success</p><p class="mt-1 text-2xl font-semibold">{successCount}</p></Card>
    <Card><p class="text-xs uppercase tracking-wide text-muted-foreground">Errors</p><p class="mt-1 text-2xl font-semibold">{errorCount}</p></Card>
  </section>

  <Card class="rounded-xl border border-border/70 bg-background/70 p-5">
    <div class="grid gap-3 md:grid-cols-4">
      <div>
        <label class="mb-1 block text-xs font-medium text-muted-foreground" for="history-search">Search</label>
        <Input id="history-search" bind:value={query} placeholder="Schedule or detail..." />
      </div>
      <div>
        <label class="mb-1 block text-xs font-medium text-muted-foreground" for="history-status">Status</label>
        <Select id="history-status" bind:value={statusFilter}>
          <option value="all">All</option>
          <option value="SUCCESS">SUCCESS</option>
          <option value="ERROR">ERROR</option>
        </Select>
      </div>
      <div>
        <label class="mb-1 block text-xs font-medium text-muted-foreground" for="history-source">Source</label>
        <Select id="history-source" bind:value={sourceFilter}>
          <option value="all">All</option>
          <option value="ALARM">ALARM</option>
          <option value="MANUAL">MANUAL</option>
          <option value="GROUP_MANUAL">GROUP_MANUAL</option>
        </Select>
      </div>
      <div class="flex items-end text-xs text-muted-foreground">
        Showing {filteredHistory.length} of {state.history.length}
      </div>
    </div>

    <div class="mt-4 max-h-[66vh] space-y-2 overflow-auto pr-2">
      {#each filteredHistory as entry}
        <div class="rounded-xl border border-border/70 bg-background/70 p-3">
          <div class="flex items-center justify-between">
            <p class="font-medium">{entry.scheduleName}</p>
            <Badge tone={entry.status === 'SUCCESS' ? 'success' : 'error'}>{entry.status}</Badge>
          </div>
          <p class="mt-1 text-sm text-foreground">{entry.detail}</p>
          <p class="mt-1 text-xs text-muted-foreground">{entry.source} • {new Date(entry.startedAt).toLocaleString()}</p>
        </div>
      {:else}
        <p class="text-sm text-muted-foreground">No execution history yet.</p>
      {/each}
    </div>
  </Card>
</div>
