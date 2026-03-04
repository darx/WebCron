<script>
  let className = '';
  export { className as class };
</script>

<div {...$$restProps} class={`rounded-lg border border-border bg-card p-4 ${className}`}>
  <slot />
</div>
