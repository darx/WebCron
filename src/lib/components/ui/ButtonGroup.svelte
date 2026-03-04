<script>
  export let vertical = false;
</script>

<div class={`inline-flex overflow-hidden rounded-md border border-border ${vertical ? 'flex-col' : 'flex-row'}`}>
  <slot />
</div>
