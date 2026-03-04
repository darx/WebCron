<script>
  export let checked = false;
  export let disabled = false;
  export let id = '';
</script>

<label class="relative inline-flex cursor-pointer items-center">
  <input {id} type="checkbox" class="peer sr-only" bind:checked {disabled} on:change />
  <span class="h-6 w-11 rounded-full bg-muted transition peer-checked:bg-primary peer-disabled:cursor-not-allowed peer-disabled:opacity-50"></span>
  <span class="pointer-events-none absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-background shadow-sm transition peer-checked:translate-x-5"></span>
</label>
