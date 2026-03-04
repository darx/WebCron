<script>
  export let variant = 'default';
  export let type = 'button';
  export let disabled = false;

  const variantClass = {
    default: 'bg-primary text-primary-foreground hover:opacity-90',
    outline: 'border border-border bg-background text-foreground hover:bg-muted',
    ghost: 'text-foreground hover:bg-muted',
    danger: 'bg-red-600 text-white hover:bg-red-500'
  };
</script>

<button
  {type}
  {disabled}
  on:click
  class={`inline-flex items-center justify-center rounded-lg px-3 py-2 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${variantClass[variant]}`}
>
  <slot />
</button>
