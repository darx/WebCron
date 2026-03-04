<script>
  export let id = '';
  export let type = 'text';
  export let value = '';
  export let min = undefined;
  export let max = undefined;
  export let step = undefined;
  export let placeholder = '';
  export let required = false;
  export let disabled = false;
</script>

<input
  {id}
  class="w-full rounded-md border-border bg-background px-3 py-2 text-sm text-foreground focus:border-primary focus:ring-primary"
  {type}
  bind:value
  {min}
  {max}
  {step}
  {placeholder}
  {required}
  {disabled}
  on:input
  on:change
/>
