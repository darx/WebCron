<script>
  export let tone = 'default';

  const toneClass = {
    default: 'bg-muted text-foreground',
    success: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200',
    warning: 'bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200',
    error: 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-200'
  };
</script>

<span class={`inline-flex items-center rounded-full px-2 py-1 text-xs font-medium ${toneClass[tone]}`}>
  <slot />
</span>
