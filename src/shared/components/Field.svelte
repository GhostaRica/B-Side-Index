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

<style lang="scss">
  @use "@/shared/styles/mixins" as *;

  .field {
    display: flex;
    flex-direction: column;
    gap: 6px;
    max-width: 420px;

    .help {
      @include muted;
    }
  }
</style>
