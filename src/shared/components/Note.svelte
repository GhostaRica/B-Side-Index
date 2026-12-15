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

<style lang="scss">
  @use "@/shared/styles/mixins" as *;

  .note {
    @include box(var(--sidebar));
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 12px 16px;
  }
</style>
