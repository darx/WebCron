<script>
  export let checked = false;
  export let disabled = false;
  export let id = '';
</script>

<input
  {id}
  type="checkbox"
  bind:checked
  {disabled}
  class="h-4 w-4 rounded border-border bg-background text-primary focus:ring-primary disabled:cursor-not-allowed disabled:opacity-50"
  on:change
/>
