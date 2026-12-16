<!-- A password input with an eye button that shows or hides what was typed. -->
<script lang="ts">
  import Eye from "@lucide/svelte/icons/eye";
  import EyeOff from "@lucide/svelte/icons/eye-off";
  import type { FullAutoFill } from "svelte/elements";

  let {
    value = $bindable(""),
    placeholder,
    required,
    autocomplete,
  }: { value?: string; placeholder?: string; required?: boolean; autocomplete?: FullAutoFill } = $props();

  let visible = $state(false);
  let label = $derived(visible ? "Hide password" : "Show password");
</script>

<span class="password">
  <input type={visible ? "text" : "password"} bind:value {placeholder} {required} {autocomplete} spellcheck="false" />
  <button type="button" title={label} aria-label={label} aria-pressed={visible} onclick={() => (visible = !visible)}>
    {#if visible}<EyeOff size={16} />{:else}<Eye size={16} />{/if}
  </button>
</span>

<style lang="scss">
  .password {
    position: relative;
    display: flex;
  }

  input {
    flex: 1;
    padding-right: 36px;
  }

  // Sits inside the input's right edge
  button {
    position: absolute;
    top: 50%;
    right: 4px;
    display: flex;
    padding: 4px;
    border: none;
    background: none;
    color: var(--muted);
    transform: translateY(-50%);

    &:hover {
      background: none;
      color: var(--text);
    }
  }
</style>
