<!-- Toolbar popup: the result for the current page. -->
<script lang="ts">
  import { browser } from "wxt/browser";
  import RefreshCw from "@lucide/svelte/icons/refresh-cw";
  import Settings from "@lucide/svelte/icons/settings";
  import logo from "@/assets/icon/icon.svg";
  import { pageMessages, type PageState } from "@/core/messages";
  import { STATUS_DISPLAY, TrackRow } from "@/features/badge";

  /** How often to ask the page again while it's still checking. */
  const CHECKING_POLL_MS = 500;
  /** A re-check takes a couple of polls on the page before it starts. */
  const RECHECK_DELAY_MS = 1600;

  let tabId: number | undefined;
  let page = $state<PageState | null>(null);

  const display = $derived(page && page.status !== "idle" ? STATUS_DISPLAY[page.status] : null);

  /** Null when there's no content script on the tab's site. */
  async function readPageState() {
    if (tabId === undefined) {
      return null;
    }

    try {
      return await pageMessages.sendMessage("getState", undefined, tabId);
    } catch {
      return null;
    }
  }

  async function showCurrentPage() {
    if (tabId === undefined) {
      const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
      tabId = tab?.id;
    }

    const state = await readPageState();
    if (state) {
      page = state;
    }

    if (page?.status === "checking") {
      setTimeout(showCurrentPage, CHECKING_POLL_MS);
    }
  }

  async function recheck() {
    if (tabId !== undefined) {
      await pageMessages.sendMessage("recheck", undefined, tabId).catch(() => {
        // No content script on this site: nothing to check again
      });
    }

    setTimeout(showCurrentPage, RECHECK_DELAY_MS);
  }

  function openSettings() {
    void browser.runtime.openOptionsPage();
    window.close();
  }

  void showCurrentPage();
</script>

<header>
  <img src={logo} alt="" width="22" height="22" />
  <span class="name">B-Side Index</span>
  <button class="icon-button" title="Settings" aria-label="Settings" onclick={openSettings}>
    <Settings size={16} />
  </button>
</header>

<section class="current">
  {#if !page}
    <p class="muted">Open a song on YouTube, YouTube Music or Bandcamp.</p>
  {:else if !page.enabled}
    <p class="muted">Checking is turned off for this site in the settings.</p>
  {:else if !page.track}
    <p class="muted">No song found on this page.</p>
  {:else}
    <p class="muted">Now playing</p>
    <p class="song"><b>{page.track.title}</b> – {page.track.artist}</p>
    {#if display}
      <p class="status {page.status}">
        <span class="status-icon" class:spin={page.status === "checking"}><display.icon size={16} /></span>
        {display.label}
        <button class="icon-button" title="Check again" aria-label="Check again" onclick={recheck}>
          <RefreshCw size={14} />
        </button>
      </p>
    {/if}
    {#if page.error}
      <p class="error">{page.error}</p>
    {/if}
    {#each page.result?.matches ?? [] as track (track.id)}
      <TrackRow {track} />
    {/each}
  {/if}
</section>

<style lang="scss">
  @use "@/shared/styles/mixins" as *;

  :global(body) {
    width: 380px;
  }

  header {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 10px 12px;
    border-bottom: 1px solid var(--border);
    background: var(--sidebar);
  }

  .name {
    flex: 1;
    font-size: 12px;
    font-weight: 600;
    letter-spacing: 0.05em;
    text-transform: uppercase;
  }

  .icon-button {
    display: inline-flex;
    padding: 5px;
    border-color: transparent;
    background: none;
    color: var(--muted);

    &:hover {
      color: var(--text);
    }
  }

  section {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 12px;
  }

  .current {
    border-bottom: 1px solid var(--border);
  }

  .muted {
    @include muted;
  }

  .song b {
    font-weight: 500;
  }

  .status {
    display: flex;
    align-items: center;
    gap: 6px;
    font-weight: 600;

    &.found {
      color: var(--ok);
    }

    &.maybe {
      color: var(--maybe-text);
    }

    &.similar {
      color: var(--similar-text);
    }

    &.weak {
      color: var(--weak-text);
    }

    &.none,
    &.error {
      color: var(--error);
    }
  }

  .status-icon {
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

  .error {
    color: var(--error);
  }
</style>
