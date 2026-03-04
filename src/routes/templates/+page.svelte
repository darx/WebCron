<script>
  import { onMount } from 'svelte';
  import Badge from '$lib/components/ui/Badge.svelte';
  import Button from '$lib/components/ui/Button.svelte';
  import ButtonGroup from '$lib/components/ui/ButtonGroup.svelte';
  import Card from '$lib/components/ui/Card.svelte';
  import Alert from '$lib/components/ui/Alert.svelte';
  import { DEFAULT_SCHEDULE_TEMPLATES, createScheduleFromTemplate } from '$lib/default-templates';
  import { loadStateEnsured, persistState } from '$lib/state';
  import { newSchedule, nowIso } from '$lib/model';

  let state = { schedules: [], groups: [], history: [], capturedData: [] };
  let message = '';
  let category = 'all';

  $: categories = ['all', ...Array.from(new Set(DEFAULT_SCHEDULE_TEMPLATES.map((item) => item.category))).sort()];
  $: visibleTemplates =
    category === 'all'
      ? DEFAULT_SCHEDULE_TEMPLATES
      : DEFAULT_SCHEDULE_TEMPLATES.filter((item) => item.category === category);
  $: installedTemplateCount = new Set(state.schedules.map((item) => item.templateId).filter(Boolean)).size;

  async function reload() {
    state = await loadStateEnsured();
  }

  function installedCount(templateId) {
    return state.schedules.filter((item) => item.templateId === templateId).length;
  }

  async function install(templateId, enabled) {
    const template = DEFAULT_SCHEDULE_TEMPLATES.find((item) => item.id === templateId);
    if (!template) return;

    const groupId = state.groups[0]?.id || '';
    const base = newSchedule(groupId);
    const created = createScheduleFromTemplate(base, template, enabled);
    created.updatedAt = nowIso();
    state.schedules = [...state.schedules, created];
    await persistState(state);
    message = `Installed "${template.name}" (${enabled ? 'enabled' : 'disabled'}).`;
    await reload();
  }

  onMount(reload);
</script>

<div class="space-y-6">
  <header>
    <h2 class="text-3xl font-semibold tracking-tight">Schedule Templates</h2>
    <p class="mt-1 text-sm text-muted-foreground">Install production-ready schedule blueprints by category.</p>
  </header>

  <section class="grid gap-4 md:grid-cols-3">
    <Card><p class="text-xs uppercase tracking-wide text-muted-foreground">Available</p><p class="mt-1 text-2xl font-semibold">{DEFAULT_SCHEDULE_TEMPLATES.length}</p></Card>
    <Card><p class="text-xs uppercase tracking-wide text-muted-foreground">Installed Types</p><p class="mt-1 text-2xl font-semibold">{installedTemplateCount}</p></Card>
    <Card><p class="text-xs uppercase tracking-wide text-muted-foreground">Created from Templates</p><p class="mt-1 text-2xl font-semibold">{state.schedules.filter((item) => item.templateId).length}</p></Card>
  </section>

  <section class="space-y-2">
    <p class="text-xs font-medium text-muted-foreground">Category</p>
    <ButtonGroup>
      {#each categories as item}
        <Button variant={category === item ? 'default' : 'ghost'} on:click={() => (category = item)}>
          {item === 'all' ? 'All' : item}
        </Button>
      {/each}
    </ButtonGroup>
  </section>

  {#if message}
    <Alert tone="default">{message}</Alert>
  {/if}

  <section class="grid gap-4 xl:grid-cols-2">
    {#each visibleTemplates as template}
      <Card class="rounded-xl border border-border/70 bg-background/70 p-5">
        <div class="flex items-center justify-between gap-2">
          <h3 class="text-lg font-semibold">{template.name}</h3>
          <Badge>{template.category}</Badge>
        </div>
        <p class="mt-2 text-sm text-muted-foreground">{template.description}</p>
        <p class="mt-2 text-xs text-muted-foreground">Installed copies: {installedCount(template.id)}</p>
        <div class="mt-4 flex flex-wrap gap-2">
          <Button on:click={() => install(template.id, true)}>Add & Enable</Button>
          <Button variant="outline" on:click={() => install(template.id, false)}>Add Disabled</Button>
        </div>
      </Card>
    {/each}
  </section>
</div>
