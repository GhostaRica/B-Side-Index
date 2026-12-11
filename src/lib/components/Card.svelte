<!-- A titled settings group. -->
<script lang="ts">
  import type { Component, Snippet } from "svelte";
  import type { LucideProps } from "@lucide/svelte";

  let {
    title,
    icon: Icon,
    children,
  }: { title: string; icon?: Component<LucideProps>; children: Snippet } = $props();
</script>

<section class="card">
  <h2>
    {#if Icon}<Icon size={18} />{/if}
    {title}
  </h2>
  <div class="body">{@render children()}</div>
</section>

<style lang="scss">
  @use "@/styles/mixins" as *;

  .card {
    @include box(var(--card));
    margin-bottom: 24px;

    h2 {
      display: flex;
      align-items: center;
      gap: 8px;
      margin: 0;
      padding: 12px 16px;
      font-size: 16px;
      font-weight: 500;
      border-bottom: 1px solid var(--border);
    }

    .body {
      display: flex;
      flex-direction: column;
      gap: 16px;
      padding: 16px;
    }
  }
</style>
