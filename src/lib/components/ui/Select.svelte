<script>
  export let id = '';
  export let value = '';
  export let disabled = false;
</script>

<select
  {id}
  bind:value
  {disabled}
  on:change
  class="w-full rounded-md border-border bg-background px-3 py-2 text-sm text-foreground focus:border-primary focus:ring-primary"
>
  <slot />
</select>
