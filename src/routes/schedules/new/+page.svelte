<script>
  import { goto } from '$app/navigation';
  import { onMount } from 'svelte';
  import Card from '$lib/components/ui/Card.svelte';
  import ScheduleForm from '$lib/components/ScheduleForm.svelte';
  import { newSchedule, nowIso } from '$lib/model';
  import { loadStateEnsured, saveSchedule } from '$lib/state';

  let groups = [];
  let schedule = newSchedule('');
  let message = '';

  onMount(async () => {
    const state = await loadStateEnsured();
    groups = state.groups;
    schedule = newSchedule(groups[0]?.id || '');
  });

  async function handleSave(event) {
    const next = { ...event.detail, createdAt: nowIso(), updatedAt: nowIso() };
    await saveSchedule(next);
    message = 'Schedule created.';
    await goto('/schedules.html');
  }
</script>

<div class="space-y-6">
  <header>
    <h2 class="text-3xl font-semibold tracking-tight">Create Schedule</h2>
    <p class="mt-1 text-sm text-muted-foreground">Use full schedule controls and save as a reusable schedule.</p>
  </header>

  <Card>
    {#if message}<p class="mb-3 text-sm text-muted-foreground">{message}</p>{/if}
    <ScheduleForm bind:schedule {groups} submitLabel="Create Schedule" on:save={handleSave} on:cancel={() => goto('/schedules.html')} />
  </Card>
</div>
