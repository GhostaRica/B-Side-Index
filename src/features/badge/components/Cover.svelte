<!-- An album cover from the background, with a placeholder until it arrives. -->
<script lang="ts" module>
  import { sendToBackground } from "@/core/messages";

  /** coverArt -> data: URL, for as long as the page is open. */
  // A plain cache, not UI state, so it does not need to be reactive.
  // eslint-disable-next-line svelte/prefer-svelte-reactivity
  const cache = new Map<string, Promise<string | null>>();

  function loadCover(coverArt: string) {
    let loading = cache.get(coverArt);
    if (!loading) {
      loading = sendToBackground({ type: "cover", coverArt }).then((reply) => (reply.ok ? reply.dataUrl : null));
      cache.set(coverArt, loading);
    }

    return loading;
  }
</script>

<script lang="ts">
  import Music from "@lucide/svelte/icons/music";

  let { coverArt, size = 44 }: { coverArt?: string; size?: number } = $props();

  let url = $state<string | null>(null);

  $effect(() => {
    url = null;
    if (!coverArt) {
      return;
    }

    let stillWanted = true;
    void loadCover(coverArt).then((loaded) => {
      if (stillWanted) {
        url = loaded;
      }
    });

    return () => {
      stillWanted = false;
    };
  });
</script>

<span class="cover" style:width="{size}px" style:height="{size}px">
  {#if url}
    <img src={url} alt="" />
  {:else}
    <Music size={size * 0.4} />
  {/if}
</span>

<style lang="scss">
  .cover {
    display: inline-flex;
    flex: none;
    align-items: center;
    justify-content: center;
    overflow: hidden;
    border-radius: 4px;
    background: var(--surface);
    color: var(--muted);
  }

  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
</style>
