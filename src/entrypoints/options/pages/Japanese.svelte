<script lang="ts">
  import Download from "@lucide/svelte/icons/download";
  import Languages from "@lucide/svelte/icons/languages";
  import Trash2 from "@lucide/svelte/icons/trash-2";
  import Card from "@/lib/components/Card.svelte";
  import Note from "@/lib/components/Note.svelte";
  import {
    dictionaryInfo,
    DICTIONARY_BYTES,
    downloadDictionary,
    removeDictionary,
    type DictionaryInfo,
  } from "@/lib/kanji/store";
  import { errorMessage, sendToBackground } from "@/lib/messages";

  let installed = $state<DictionaryInfo | null>(null);
  /** 0 to 1 while downloading, otherwise null. */
  let progress = $state<number | null>(null);
  let error = $state("");

  function megabytes(bytes: number) {
    return `${(bytes / 1e6).toFixed(1)} MB`;
  }

  async function refresh() {
    try {
      installed = await dictionaryInfo();
    } catch {
      installed = null;
    }
  }
  void refresh();

  async function download() {
    progress = 0;
    error = "";
    try {
      await downloadDictionary((loaded, total) => {
        progress = loaded / total;
      });
      await sendToBackground({ type: "dictionaryChanged" });
      await refresh();
    } catch (failure) {
      error = `Download failed: ${errorMessage(failure)}`;
    } finally {
      progress = null;
    }
  }

  async function remove() {
    error = "";
    try {
      await removeDictionary();
      await sendToBackground({ type: "dictionaryChanged" });
    } catch (failure) {
      error = `Couldn't remove the dictionary: ${errorMessage(failure)}`;
    }
    await refresh();
  }
</script>

<Card title="Kanji dictionary" icon={Languages}>
  <p>
    Lets matching read kanji, so a video by <b>東京真中</b> can match <b>Tokyo Manaka</b> in your library. Uses the
    IPADIC dictionary from
    <a href="https://github.com/takuyaa/kuromoji.js" target="_blank" rel="noopener">kuromoji.js</a>, downloaded once from
    cdn.jsdelivr.net, checked against known checksums and stored in the extension.
  </p>
  <Note>Readings are a best guess, especially for names, so they're tried next to the original text.</Note>

  <div class="row">
    {#if progress !== null}
      <progress max="1" value={progress}></progress>
      <span class="muted">{Math.round(progress * 100)}% of {megabytes(DICTIONARY_BYTES)}</span>
    {:else if installed}
      <button onclick={remove}><Trash2 size={16} />Remove dictionary</button>
      <span class="ok">
        Installed: {megabytes(installed.bytes)}, on {new Date(installed.installedAt).toLocaleDateString()}
      </span>
    {:else}
      <button class="primary" onclick={download}><Download size={16} />Download dictionary</button>
      <span class="muted">{megabytes(DICTIONARY_BYTES)}</span>
    {/if}
  </div>
  {#if error}
    <p class="error">{error}</p>
  {/if}
</Card>

<style lang="scss">
  @use "@/styles/mixins" as *;

  .row {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  button {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }

  progress {
    width: 240px;
    accent-color: var(--brand);
  }

  .muted {
    @include muted;
  }

  .ok {
    color: var(--ok);
  }

  .error {
    color: var(--error);
  }
</style>
