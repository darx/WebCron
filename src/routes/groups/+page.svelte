<script>
  import { onMount } from 'svelte';
  import Button from '$lib/components/ui/Button.svelte';
  import Alert from '$lib/components/ui/Alert.svelte';
  import Card from '$lib/components/ui/Card.svelte';
  import Input from '$lib/components/ui/Input.svelte';
  import Textarea from '$lib/components/ui/Textarea.svelte';
  import Badge from '$lib/components/ui/Badge.svelte';
  import { RefreshCw } from '@lucide/svelte';
  import { newGroup, nowIso } from '$lib/model';
  import { loadStateEnsured, persistState } from '$lib/state';
  import { runGroupNow, toggleGroup } from '$lib/chrome';

  let state = { schedules: [], groups: [], history: [], capturedData: [] };
  let draft = newGroup();
  let message = '';
  let search = '';

  function randomHexColour() {
    const value = Math.floor(Math.random() * 0xffffff);
    return `#${value.toString(16).padStart(6, '0')}`;
  }

  $: groupsVisible = state.groups.filter((group) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      group.name.toLowerCase().includes(q) ||
      (group.description || '').toLowerCase().includes(q)
    );
  });
  $: assignedCount = state.schedules.filter((item) => Boolean(item.groupId)).length;
  $: unassignedCount = state.schedules.length - assignedCount;

  async function reload() {
    state = await loadStateEnsured();
  }

  async function addGroup() {
    draft = { ...draft, id: crypto.randomUUID(), createdAt: nowIso(), updatedAt: nowIso() };
    state.groups = [...state.groups, draft];
    await persistState(state);
    message = 'Group created.';
    draft = newGroup();
    await reload();
  }

  async function removeGroup(id) {
    state.groups = state.groups.filter((g) => g.id !== id);
    state.schedules = state.schedules.map((s) => (s.groupId === id ? { ...s, groupId: '', updatedAt: nowIso() } : s));
    await persistState(state);
    message = 'Group deleted.';
    await reload();
  }

  async function runNow(id) {
    const result = await runGroupNow(id);
    message = result.ok ? `Triggered ${result.count || 0} schedule(s).` : `Run failed: ${result.error || 'Unknown error'}`;
    await reload();
  }

  async function setEnabled(id, enabled) {
    const result = await toggleGroup(id, enabled);
    message = result.ok ? `${enabled ? 'Enabled' : 'Disabled'} group schedules.` : `Toggle failed: ${result.error || 'Unknown error'}`;
    await reload();
  }

  onMount(reload);
</script>

<div class="space-y-6">
  <header>
    <h2 class="text-3xl font-semibold tracking-tight">Groups</h2>
    <p class="mt-1 text-sm text-muted-foreground">Organise schedules and run bulk actions with consistent control.</p>
  </header>

  <section class="grid gap-4 md:grid-cols-3">
    <Card><p class="text-xs uppercase tracking-wide text-muted-foreground">Groups</p><p class="mt-1 text-2xl font-semibold">{state.groups.length}</p></Card>
    <Card><p class="text-xs uppercase tracking-wide text-muted-foreground">Assigned Schedules</p><p class="mt-1 text-2xl font-semibold">{assignedCount}</p></Card>
    <Card><p class="text-xs uppercase tracking-wide text-muted-foreground">Unassigned Schedules</p><p class="mt-1 text-2xl font-semibold">{unassignedCount}</p></Card>
  </section>

  {#if message}
    <Alert>{message}</Alert>
  {/if}

  <Card class="rounded-xl border border-border/70 bg-background/70 p-5">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <h3 class="text-lg font-semibold">Create Group</h3>
      <div class="inline-flex items-center gap-2 rounded-md border border-border bg-muted/60 px-2 py-1 text-xs text-muted-foreground">
        <span class="inline-block h-2.5 w-2.5 rounded-full" style={`background:${draft.color}`}></span>
        <span>Preview</span>
      </div>
    </div>
    <div class="mt-3 grid gap-3 md:grid-cols-2">
      <div>
        <label class="mb-1 block text-xs font-medium" for="group-name">Name</label>
        <Input id="group-name" bind:value={draft.name} placeholder="Content Monitoring" />
      </div>
      <div>
        <label class="mb-1 block text-xs font-medium" for="group-colour">Colour</label>
        <div class="flex items-center gap-2">
          <span class="inline-block h-5 w-5 rounded-full border border-border" style={`background:${draft.color}`}></span>
          <Input id="group-colour" bind:value={draft.color} placeholder="#0284c7" />
          <Button
            variant="outline"
            on:click={() => (draft.color = randomHexColour())}
            aria-label="Randomise colour"
            title="Randomise colour"
          >
            <RefreshCw class="h-4 w-4" strokeWidth={2} />
          </Button>
        </div>
      </div>
      <div class="md:col-span-2">
        <label class="mb-1 block text-xs font-medium" for="group-description">Description</label>
        <Textarea
          id="group-description"
          bind:value={draft.description}
          rows={3}
          placeholder="Schedules related to market and competitor tracking"
        />
      </div>
    </div>
    <div class="mt-4 flex gap-2">
      <Button on:click={addGroup}>Add Group</Button>
    </div>
  </Card>

  <Card class="rounded-xl border border-border/70 bg-background/70 p-5">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <h3 class="text-lg font-semibold">Existing Groups</h3>
      <div class="w-64">
        <Input bind:value={search} placeholder="Search groups..." />
      </div>
    </div>
    <div class="mt-3 grid gap-3">
      {#each groupsVisible as group}
        <div class="rounded-xl border border-border/70 bg-background/70 p-4">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div class="flex items-center gap-2">
                <span class="inline-block h-2.5 w-2.5 rounded-full" style={`background:${group.color}`}></span>
                <p class="font-semibold">{group.name}</p>
                <Badge>{state.schedules.filter((s) => s.groupId === group.id).length} schedules</Badge>
              </div>
              <p class="text-sm text-muted-foreground">{group.description || 'No description'}</p>
            </div>
            <div class="flex flex-wrap gap-2">
              <Button variant="outline" on:click={() => runNow(group.id)}>Run Group</Button>
              <Button variant="outline" on:click={() => setEnabled(group.id, true)}>Enable All</Button>
              <Button variant="outline" on:click={() => setEnabled(group.id, false)}>Disable All</Button>
              <Button variant="danger" on:click={() => removeGroup(group.id)}>Delete</Button>
            </div>
          </div>
        </div>
      {:else}
        <p class="text-sm text-muted-foreground">No groups yet.</p>
      {/each}
    </div>
  </Card>
</div>
