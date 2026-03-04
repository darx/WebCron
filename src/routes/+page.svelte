<script>
  import Card from '$lib/components/ui/Card.svelte';
  import Badge from '$lib/components/ui/Badge.svelte';
  import Alert from '$lib/components/ui/Alert.svelte';
  import { onMount } from 'svelte';
  import { loadStateEnsured } from '$lib/state';
  let state = { schedules: [], groups: [], history: [], capturedData: [] };

  $: enabledCount = state.schedules.filter((s) => s.enabled).length;
  $: upcomingCount = state.schedules.filter((s) => s.nextRunAt).length;
  $: successCount = state.history.filter((entry) => entry.status === 'SUCCESS').length;
  $: errorCount = state.history.filter((entry) => entry.status === 'ERROR').length;
  $: successRate = state.history.length ? Math.round((successCount / state.history.length) * 100) : 0;

  onMount(async () => {
    state = await loadStateEnsured();
  });
</script>

<div class="space-y-6">
  <header>
    <h2 class="text-3xl font-semibold tracking-tight">Dashboard</h2>
    <p class="mt-1 text-sm text-muted-foreground">Operational overview for schedules, runs, and captured datasets.</p>
  </header>

  <Alert tone="default">
    <div class="flex flex-wrap items-center gap-2 text-xs">
      <Badge tone="success">{successRate}% success rate</Badge>
      <span>Runs: {state.history.length}</span>
      <span>Captured datasets: {state.capturedData.length}</span>
    </div>
  </Alert>

  <section class="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
    <Card class="bg-gradient-to-br from-background to-muted/40">
      <p class="text-xs uppercase tracking-wide text-muted-foreground">Total Schedules</p>
      <p class="mt-1 text-3xl font-semibold">{state.schedules.length}</p>
    </Card>
    <Card class="bg-gradient-to-br from-background to-muted/40">
      <p class="text-xs uppercase tracking-wide text-muted-foreground">Enabled</p>
      <p class="mt-1 text-3xl font-semibold">{enabledCount}</p>
    </Card>
    <Card class="bg-gradient-to-br from-background to-muted/40">
      <p class="text-xs uppercase tracking-wide text-muted-foreground">Upcoming</p>
      <p class="mt-1 text-3xl font-semibold">{upcomingCount}</p>
    </Card>
    <Card class="bg-gradient-to-br from-background to-muted/40">
      <p class="text-xs uppercase tracking-wide text-muted-foreground">Success</p>
      <p class="mt-1 text-3xl font-semibold">{successCount}</p>
    </Card>
    <Card class="bg-gradient-to-br from-background to-muted/40">
      <p class="text-xs uppercase tracking-wide text-muted-foreground">Errors</p>
      <p class="mt-1 text-3xl font-semibold">{errorCount}</p>
    </Card>
  </section>

  <section class="grid gap-4 xl:grid-cols-2">
    <Card class="p-5">
      <div class="flex items-center justify-between">
        <h3 class="text-lg font-semibold">Next Runs</h3>
        <a href="/schedules.html" class="text-sm text-primary hover:underline">Open schedules</a>
      </div>
      <div class="mt-3 space-y-2">
        {#each [...state.schedules].filter((s) => s.nextRunAt).sort((a, b) => new Date(a.nextRunAt || 0).getTime() - new Date(b.nextRunAt || 0).getTime()).slice(0, 8) as item}
          <div class="flex items-center justify-between rounded-md border border-border p-2">
            <p class="text-sm font-medium">{item.name}</p>
            <p class="text-xs text-muted-foreground">{new Date(item.nextRunAt || '').toLocaleString()}</p>
          </div>
        {:else}
          <p class="text-sm text-muted-foreground">No upcoming runs.</p>
        {/each}
      </div>
    </Card>

    <Card class="p-5">
      <div class="flex items-center justify-between">
        <h3 class="text-lg font-semibold">Recent Executions</h3>
        <a href="/history.html" class="text-sm text-primary hover:underline">Open history</a>
      </div>
      <div class="mt-3 space-y-2">
        {#each state.history.slice(0, 8) as entry}
          <div class="rounded-md border border-border p-2">
            <div class="flex items-center justify-between">
              <p class="text-sm font-medium">{entry.scheduleName}</p>
              <Badge tone={entry.status === 'SUCCESS' ? 'success' : 'error'}>{entry.status}</Badge>
            </div>
            <p class="mt-1 text-xs text-muted-foreground">{entry.source} • {new Date(entry.startedAt).toLocaleString()}</p>
          </div>
        {:else}
          <p class="text-sm text-muted-foreground">No executions yet.</p>
        {/each}
      </div>
    </Card>
  </section>
</div>
