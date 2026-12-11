<script lang="ts">
  import Download from "@lucide/svelte/icons/download";
  import Languages from "@lucide/svelte/icons/languages";
  import Plus from "@lucide/svelte/icons/plus";
  import Trash2 from "@lucide/svelte/icons/trash-2";
  import Users from "@lucide/svelte/icons/users";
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
  import type { ArtistAlias } from "@/lib/matching/aliases";
  import { getMatchingSettings, matchingSettings } from "@/lib/settings";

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

  // ---- Artist aliases ----

  /** One row of the form: the aliases are edited as comma-separated text. */
  interface AliasRow {
    name: string;
    aliases: string;
  }

  let aliasRows = $state<AliasRow[]>([]);

  async function loadAliases() {
    const settings = await getMatchingSettings();
    aliasRows = settings.artistAliases.map((entry) => ({ name: entry.name, aliases: entry.aliases.join(", ") }));
  }
  void loadAliases();

  /** Saves the filled-in rows. Runs when an input loses focus or a row is removed. */
  function saveAliases() {
    const artistAliases: ArtistAlias[] = [];
    for (const row of aliasRows) {
      const name = row.name.trim();
      const aliases = row.aliases
        .split(",")
        .map((alias) => alias.trim())
        .filter(Boolean);
      if (name && aliases.length) {
        artistAliases.push({ name, aliases });
      }
    }
    void matchingSettings.setValue({ artistAliases });
  }

  function addAliasRow() {
    aliasRows.push({ name: "", aliases: "" });
  }

  function removeAliasRow(index: number) {
    aliasRows.splice(index, 1);
    saveAliases();
  }
</script>

<Card title="Kanji dictionary" icon={Languages}>
  <p>
    Lets matching read kanji, so a video by <b>東京</b> can match <b>Tokyo</b> in your library. Uses the IPADIC
    dictionary from
    <a href="https://github.com/takuyaa/kuromoji.js" target="_blank" rel="noopener">kuromoji.js</a>, downloaded once
    from its GitHub release, checked against known checksums and stored in the extension.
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

<Card title="Artist aliases" icon={Users}>
  <p>
    Other names an artist goes by, for when a site and your library spell it differently. A song by any of the names
    counts as a song by the artist.
  </p>
  {#if aliasRows.length}
    <div class="aliases">
      <span class="heading">Artist in your library</span>
      <span class="heading">Also known as (comma-separated)</span>
      <span></span>
      {#each aliasRows as row, index (index)}
        <input bind:value={row.name} onchange={saveAliases} placeholder="Tokyo" aria-label="Artist in your library" />
        <input
          bind:value={row.aliases}
          onchange={saveAliases}
          placeholder="東京, TOKYO Official"
          aria-label="Also known as"
        />
        <button class="remove" title="Remove" aria-label="Remove" onclick={() => removeAliasRow(index)}>
          <Trash2 size={16} />
        </button>
      {/each}
    </div>
  {/if}
  <div><button onclick={addAliasRow}><Plus size={16} />Add artist</button></div>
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

  .aliases {
    display: grid;
    grid-template-columns: 1fr 2fr auto;
    gap: 8px;
    align-items: center;
  }

  .heading {
    @include muted;
  }

  .remove {
    padding: 7px;
    color: var(--muted);

    &:hover {
      color: var(--error);
    }
  }
</style>
