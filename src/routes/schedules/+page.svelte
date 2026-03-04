<script>
  import { onMount } from 'svelte';
  import Badge from '$lib/components/ui/Badge.svelte';
  import Button from '$lib/components/ui/Button.svelte';
  import Alert from '$lib/components/ui/Alert.svelte';
  import ButtonGroup from '$lib/components/ui/ButtonGroup.svelte';
  import Card from '$lib/components/ui/Card.svelte';
  import Select from '$lib/components/ui/Select.svelte';
  import { deleteSchedule, loadStateEnsured, persistState } from '$lib/state';
  import { runScheduleNow } from '$lib/chrome';
  import { nowIso } from '$lib/model';

  let state = { schedules: [], groups: [], history: [], capturedData: [] };
  let filterGroupId = 'all';
  let message = '';
  let mode = 'all';

  $: scoped = filterGroupId === 'all' ? state.schedules : state.schedules.filter((s) => s.groupId === filterGroupId);
  $: visible =
    mode === 'all' ? scoped : scoped.filter((s) => (mode === 'enabled' ? s.enabled : !s.enabled));
  $: groupMap = new Map(state.groups.map((g) => [g.id, g.name]));
  $: enabledCount = state.schedules.filter((s) => s.enabled).length;

  async function reload() {
    state = await loadStateEnsured();
  }

  async function runNow(id) {
    const result = await runScheduleNow(id);
    message = result.ok ? 'Run started.' : `Run failed: ${result.error || 'Unknown error'}`;
    await reload();
  }

  async function toggle(id) {
    state.schedules = state.schedules.map((s) => (s.id === id ? { ...s, enabled: !s.enabled, updatedAt: nowIso() } : s));
    await persistState(state);
    message = 'Schedule updated.';
    await reload();
  }

  async function remove(id) {
    await deleteSchedule(id);
    message = 'Schedule deleted.';
    await reload();
  }

  onMount(reload);
</script>

<div class="space-y-6">
  <header class="flex flex-wrap items-center justify-between gap-3">
    <div>
      <h2 class="text-3xl font-semibold tracking-tight">Schedules</h2>
      <p class="mt-1 text-sm text-muted-foreground">Run, monitor, and manage schedule lifecycle.</p>
    </div>
    <a href="/schedules/new.html"><Button>Create Schedule</Button></a>
  </header>

  <section class="grid gap-4 md:grid-cols-3">
    <Card><p class="text-xs uppercase tracking-wide text-muted-foreground">Total</p><p class="mt-1 text-2xl font-semibold">{state.schedules.length}</p></Card>
    <Card><p class="text-xs uppercase tracking-wide text-muted-foreground">Enabled</p><p class="mt-1 text-2xl font-semibold">{enabledCount}</p></Card>
    <Card><p class="text-xs uppercase tracking-wide text-muted-foreground">Groups</p><p class="mt-1 text-2xl font-semibold">{state.groups.length}</p></Card>
  </section>

  {#if message}
    <Alert tone="default">{message}</Alert>
  {/if}

  <Card>
    <div class="flex flex-wrap items-end justify-between gap-3">
      <div class="w-64">
        <label class="mb-1 block text-xs font-medium" for="schedule-group-filter">Filter by group</label>
        <Select id="schedule-group-filter" bind:value={filterGroupId}>
          <option value="all">All groups</option>
          {#each state.groups as g}
            <option value={g.id}>{g.name}</option>
          {/each}
        </Select>
      </div>
      <div class="space-y-1">
        <p class="text-xs font-medium text-muted-foreground">Mode</p>
        <ButtonGroup>
          <Button variant={mode === 'all' ? 'default' : 'ghost'} on:click={() => (mode = 'all')}>All</Button>
          <Button variant={mode === 'enabled' ? 'default' : 'ghost'} on:click={() => (mode = 'enabled')}>Enabled</Button>
          <Button variant={mode === 'disabled' ? 'default' : 'ghost'} on:click={() => (mode = 'disabled')}>Disabled</Button>
        </ButtonGroup>
      </div>
    </div>

    <div class="mt-4 grid gap-3">
      {#each visible as schedule}
        <div class="grid gap-4 rounded-xl border border-border/70 bg-background/70 p-4 lg:grid-cols-[1fr_auto] lg:items-center">
          <div>
            <div class="flex flex-wrap items-center gap-2">
              <p class="text-base font-semibold">{schedule.name}</p>
              <Badge tone={schedule.enabled ? 'success' : 'warning'}>{schedule.enabled ? 'Enabled' : 'Disabled'}</Badge>
              <Badge>{schedule.target.type}</Badge>
            </div>
            <p class="text-sm text-muted-foreground">{schedule.description || 'No description'}</p>
            <div class="mt-2 grid gap-1 text-xs text-muted-foreground md:grid-cols-3">
              <p>Group: {groupMap.get(schedule.groupId) || 'Unassigned'}</p>
              <p>Pattern: {schedule.pattern.kind}</p>
              <p>Next: {schedule.nextRunAt ? new Date(schedule.nextRunAt).toLocaleString() : 'N/A'}</p>
              <p>Last: {schedule.lastRunAt ? new Date(schedule.lastRunAt).toLocaleString() : 'Never'}</p>
              <p>Flex: {schedule.flexWindowMinutes}m</p>
            </div>
          </div>
          <div class="flex flex-wrap gap-2">
            <Button variant="outline" on:click={() => runNow(schedule.id)}>Run now</Button>
            <a href={`/schedules/edit.html?id=${encodeURIComponent(schedule.id)}`}><Button variant="outline">Edit</Button></a>
            <Button variant="outline" on:click={() => toggle(schedule.id)}>{schedule.enabled ? 'Disable' : 'Enable'}</Button>
            <Button variant="danger" on:click={() => remove(schedule.id)}>Delete</Button>
          </div>
        </div>
      {:else}
        <p class="text-sm text-muted-foreground">No schedules found.</p>
      {/each}
    </div>
  </Card>
</div>
