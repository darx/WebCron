<script>
  import { page } from '$app/stores';
  import { goto } from '$app/navigation';
  import { onMount } from 'svelte';
  import Card from '$lib/components/ui/Card.svelte';
  import ScheduleForm from '$lib/components/ScheduleForm.svelte';
  import { loadStateEnsured, saveSchedule } from '$lib/state';

  let groups = [];
  let schedule = null;
  let notFound = false;

  onMount(async () => {
    const state = await loadStateEnsured();
    groups = state.groups;

    const id = $page.url.searchParams.get('id') || '';
    const found = state.schedules.find((s) => s.id === id);
    if (!found) {
      notFound = true;
      return;
    }
    schedule = structuredClone(found);
  });

  async function handleSave(event) {
    await saveSchedule(event.detail);
    await goto('/schedules.html');
  }
</script>

<div class="space-y-6">
  <header>
    <h2 class="text-3xl font-semibold tracking-tight">Edit Schedule</h2>
    <p class="mt-1 text-sm text-muted-foreground">Update pattern, target, and request parameters.</p>
  </header>

  <Card>
    {#if notFound}
      <p class="text-sm text-rose-600">Schedule not found.</p>
    {:else if !schedule}
      <p class="text-sm text-muted-foreground">Loading schedule...</p>
    {:else}
      <ScheduleForm bind:schedule {groups} submitLabel="Save Changes" on:save={handleSave} on:cancel={() => goto('/schedules.html')} />
    {/if}
  </Card>
</div>
