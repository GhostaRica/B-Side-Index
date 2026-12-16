<!-- The on-page badge: a status pill, and when clicked a panel with the matching tracks. -->
<script lang="ts">
  import RefreshCw from "@lucide/svelte/icons/refresh-cw";
  import Settings from "@lucide/svelte/icons/settings";
  import Close from "@lucide/svelte/icons/x";
  import { backgroundMessages } from "@/core/messages";
  import type { LibraryChecker } from "../state/library-checker.svelte";
  import { STATUS_DISPLAY } from "../status";
  import Cover from "./Cover.svelte";
  import TrackRow from "./TrackRow.svelte";

  let { checker }: { checker: LibraryChecker } = $props();

  const checkState = $derived(checker.state);
  const display = $derived(checkState.status === "idle" ? null : STATUS_DISPLAY[checkState.status]);
  const bestMatch = $derived(checkState.result?.matches[0]);
  // The best match's cover in the pill, when the song is (probably) in the library
  const showCover = $derived(!!bestMatch?.coverArt && ["found", "maybe", "similar"].includes(checkState.status));

  function openSettings() {
    backgroundMessages.sendMessage("openSettings").catch(() => {
      // The background is gone, e.g. after the extension was reloaded
    });
  }

  function onPillClick() {
    // Nothing to show yet
    if (checkState.status === "checking") {
      return;
    }

    if (checkState.status === "unconfigured") {
      openSettings();
    } else {
      checker.expanded = !checker.expanded;
    }
  }

  function onPillKey(event: KeyboardEvent) {
    if (event.target !== event.currentTarget) {
      return;
    }

    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onPillClick();
    }
  }

  let badgeElement: HTMLDivElement | undefined = $state();

  /** Closes the panel on a click anywhere else on the page. */
  function onDocumentPointerDown(event: PointerEvent) {
    if (!checker.expanded || !badgeElement) {
      return;
    }

    // The badge lives in a shadow root: from the page, a click inside it looks like a click on the
    // shadow host, so contains() can't tell. The composed path still holds the real element.
    if (!event.composedPath().includes(badgeElement)) {
      checker.expanded = false;
    }
  }

  function onClose(event: MouseEvent) {
    event.stopPropagation();
    checker.dismiss();
  }
</script>

<svelte:document onpointerdown={onDocumentPointerDown} />

{#if checker.visible && display}
  <div class="badge {checker.site.badgeClass ?? ''}" bind:this={badgeElement}>
    {#if checker.expanded && checkState.status !== "checking"}
      <div class="panel">
        {#if checkState.result}
          {@const interpretation = checkState.result.interpretation}
          <p class="detected">
            Detected: <b>{interpretation.title}</b>
            {#if interpretation.artists.length}
              – {interpretation.artists.join(", ")}
            {/if}
          </p>
          {#each checkState.result.matches as track (track.id)}
            <TrackRow {track} />
          {:else}
            <p class="detected">No similar songs found. Searched: {checkState.result.queries.join(" | ")}</p>
          {/each}
        {:else}
          <p>{checkState.error}</p>
        {/if}
        <div class="actions">
          <button onclick={() => checker.recheck()}><RefreshCw size={14} />Re-check</button>
          <button onclick={openSettings}><Settings size={14} />Settings</button>
        </div>
      </div>
    {/if}

    <div
      class="pill {checkState.status}"
      title={checkState.track?.title}
      role="button"
      tabindex="0"
      aria-disabled={checkState.status === "checking"}
      onclick={onPillClick}
      onkeydown={onPillKey}
    >
      {#if showCover}
        <Cover coverArt={bestMatch?.coverArt} size={22} />
      {:else}
        <span class="icon" class:spin={checkState.status === "checking"}><display.icon size={16} /></span>
      {/if}
      <span>{display.label}</span>
      <button class="close" title="Hide for this song" aria-label="Hide for this song" onclick={onClose}>
        <Close size={14} />
      </button>
    </div>
  </div>
{/if}

<style lang="scss">
  .badge {
    position: fixed;
    right: 16px;
    bottom: 16px;
    z-index: 2147483000;
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 6px;
    max-width: 380px;
    color: var(--text);
    font:
      13px/1.4 system-ui,
      -apple-system,
      "Segoe UI",
      Roboto,
      sans-serif;

    // Clear of the YouTube Music player bar
    &.youtube-music {
      bottom: 88px;
    }

    // Clear of Bandcamp's cookie bar and the player on bandcamp.com
    &.bandcamp {
      bottom: 56px;
    }
  }

  .pill {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 6px 8px 6px 10px;
    border: 1px solid rgba(255, 255, 255, 0.12);
    border-radius: 999px;
    background: var(--card);
    box-shadow: 0 2px 10px rgba(0, 0, 0, 0.45);
    cursor: pointer;
    user-select: none;

    &:hover:not(.checking) {
      filter: brightness(1.15);
    }

    &.checking {
      cursor: progress;
    }

    &:focus-visible {
      outline: 2px solid var(--accent);
      outline-offset: 2px;
    }

    &.found {
      background: var(--found);
    }

    &.maybe {
      background: var(--maybe);
    }

    &.similar {
      background: var(--similar);
    }

    &.weak {
      background: var(--weak);
    }

    &.none {
      background: var(--none);
    }

    &.unconfigured {
      border-color: var(--brand);
    }
  }

  .icon {
    display: inline-flex;

    &.spin {
      animation: spin 1s linear infinite;
    }
  }

  @keyframes spin {
    to {
      transform: rotate(360deg);
    }
  }

  .close {
    display: inline-flex;
    padding: 2px;
    border: 0;
    border-radius: 50%;
    background: none;
    color: inherit;
    opacity: 0.6;
    cursor: pointer;

    &:hover {
      opacity: 1;
    }
  }

  .panel {
    width: 360px;
    max-height: 320px;
    overflow: auto;
    padding: 10px 12px;
    border: 1px solid var(--border);
    border-radius: 10px;
    background: var(--bg);
    box-shadow: 0 4px 18px rgba(0, 0, 0, 0.5);

    p {
      margin: 0 0 4px;
    }
  }

  .detected {
    color: var(--muted);
    font-size: 12px;

    b {
      color: var(--text);
      font-weight: 500;
    }
  }

  .actions {
    display: flex;
    gap: 12px;
    margin-top: 8px;

    button {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 0;
      border: 0;
      background: none;
      color: var(--accent);
      font: inherit;
      font-size: 12px;
      cursor: pointer;

      &:hover {
        text-decoration: underline;
      }
    }
  }
</style>
