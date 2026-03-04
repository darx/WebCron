<script>
  export let orientation = 'horizontal';
</script>

{#if orientation === 'horizontal'}
  <div class="h-px w-full bg-border" role="separator" aria-orientation="horizontal"></div>
{:else}
  <div class="h-full w-px bg-border" role="separator" aria-orientation="vertical"></div>
{/if}
