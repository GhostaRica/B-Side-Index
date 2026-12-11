<!-- A labelled form control: put an <input> or <select> inside. -->
<script lang="ts">
  import type { Snippet } from "svelte";

  let { label, help, children }: { label: string; help?: string; children: Snippet } = $props();
</script>

<label class="field">
  <span>{label}</span>
  {@render children()}
  {#if help}<span class="help">{help}</span>{/if}
</label>

<style>
  .field {
    display: flex;
    flex-direction: column;
    gap: 6px;
    max-width: 420px;
  }
  .help {
    color: var(--muted);
    font-size: 12px;
  }
</style>
