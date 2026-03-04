<script>
  export let id = '';
  export let value = '';
  export let rows = 4;
  export let placeholder = '';
</script>

<textarea
  {id}
  bind:value
  {rows}
  {placeholder}
  on:input
  on:change
  class="w-full rounded-md border-border bg-background px-3 py-2 text-sm text-foreground focus:border-primary focus:ring-primary"
></textarea>
