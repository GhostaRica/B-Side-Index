<script lang="ts">
  import { browser } from "wxt/browser";
  import ChevronRight from "@lucide/svelte/icons/chevron-right";
  import Info from "@lucide/svelte/icons/info";
  import Scale from "@lucide/svelte/icons/scale";
  import Card from "@/lib/components/Card.svelte";
  import doublearrayLicence from "@/assets/licences/doublearray.txt?raw";
  import kuromojiLicence from "@/assets/licences/kuromoji.txt?raw";
  import lucideLicence from "@/assets/licences/lucide.txt?raw";
  import svelteLicence from "@/assets/licences/svelte.txt?raw";

  const manifest = browser.runtime.getManifest();

  /** Third-party code bundled into the extension. Their licences ask for the text to ship with it. */
  const LIBRARIES = [
    {
      name: "Lucide",
      url: "https://lucide.dev",
      licence: "ISC",
      note: "Icons. Some are derived from Feather (MIT, © Cole Bemis).",
      text: lucideLicence,
    },
    { name: "Svelte", url: "https://svelte.dev", licence: "MIT", note: "UI framework.", text: svelteLicence },
    {
      name: "kuromoji.js",
      url: "https://github.com/takuyaa/kuromoji.js",
      licence: "Apache-2.0",
      note: "Reads kanji with the optional Japanese dictionary.",
      text: kuromojiLicence,
    },
  ];
</script>

<Card title="B-Side Index" icon={Info}>
  <p>{manifest.description}</p>
  <p class="muted">Version {manifest.version}</p>
</Card>

<Card title="Licences" icon={Scale}>
  <p>B-Side Index includes the following open-source software:</p>
  <ul>
    {#each LIBRARIES as lib (lib.name)}
      <li>
        <details>
          <summary>
            <span class="chevron"><ChevronRight size={14} /></span>
            <a href={lib.url} target="_blank" rel="noopener">{lib.name}</a>
            <span class="licence">{lib.licence}</span>
            <span class="muted">{lib.note}</span>
          </summary>
          <pre>{lib.text}</pre>
        </details>
      </li>
    {/each}
  </ul>
</Card>

<style lang="scss">
  @use "@/styles/mixins" as *;

  .muted {
    @include muted(inherit);
  }

  ul {
    display: flex;
    flex-direction: column;
    gap: 8px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  details {
    &[open] .chevron {
      transform: rotate(90deg);
    }
  }

  summary {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
    cursor: pointer;
    list-style: none;

    &::-webkit-details-marker {
      display: none;
    }
  }

  .chevron {
    display: inline-flex;
    color: var(--muted);
    transition: transform 0.15s;
  }

  .licence {
    padding: 1px 6px;
    border-radius: 4px;
    background: var(--surface-hover);
    font-size: 11px;
  }

  pre {
    @include box(var(--sidebar));
    max-height: 280px;
    overflow: auto;
    margin: 8px 0 0 22px;
    padding: 12px;
    font-size: 12px;
    white-space: pre-wrap;
  }
</style>
