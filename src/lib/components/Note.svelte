<!-- A highlighted hint inside a card. -->
<script lang="ts">
  import type { Snippet } from "svelte";
  import Info from "@lucide/svelte/icons/info";

  let { children }: { children: Snippet } = $props();
</script>

<div class="note">
  <Info size={16} />
  <div>{@render children()}</div>
</div>

<style>
  .note {
    display: flex;
    gap: 8px;
    align-items: center;
    padding: 12px 16px;
    border: 1px solid var(--border);
    border-radius: var(--radius);
    background: var(--sidebar);
  }
</style>
