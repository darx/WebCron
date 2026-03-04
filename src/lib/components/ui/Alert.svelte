<script>
  export let tone = 'default';

  const toneClass = {
    default: 'border-border bg-muted text-foreground',
    success: 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200',
    warning: 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200',
    error: 'border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200'
  };
</script>

<div class={`rounded-md border px-3 py-2 text-sm ${toneClass[tone]}`}>
  <slot />
</div>
