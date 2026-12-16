<script lang="ts">
  import { browser } from "wxt/browser";
  import Bug from "@lucide/svelte/icons/bug";
  import Check from "@lucide/svelte/icons/check";
  import ChevronRight from "@lucide/svelte/icons/chevron-right";
  import Copy from "@lucide/svelte/icons/copy";
  import ExternalLink from "@lucide/svelte/icons/external-link";
  import Info from "@lucide/svelte/icons/info";
  import Scale from "@lucide/svelte/icons/scale";
  import Card from "@/shared/components/Card.svelte";
  import kuromojiLicence from "@/assets/licences/kuromoji.txt?raw";
  import lucideLicence from "@/assets/licences/lucide.txt?raw";
  import nobleHashesLicence from "@/assets/licences/noble-hashes.txt?raw";
  import svelteLicence from "@/assets/licences/svelte.txt?raw";
  import unicodeLicence from "@/assets/licences/unicode.txt?raw";
  import webextMessagingLicence from "@/assets/licences/webext-core-messaging.txt?raw";
  import wxtLicence from "@/assets/licences/wxt.txt?raw";
  import type { BrandVersion, SettingsPageProps } from "../types/settings.types";

  // Every settings page gets the config; this one doesn't need it
  // eslint-disable-next-line no-empty-pattern
  let {}: SettingsPageProps = $props();

  const manifest = browser.runtime.getManifest();

  const ISSUES_URL = "https://github.com/GhostaRica/B-Side-Index/issues/new";

  const OPERATING_SYSTEMS: Record<string, string> = {
    win: "Windows",
    mac: "macOS",
    linux: "Linux",
    android: "Android",
    cros: "ChromeOS",
    openbsd: "OpenBSD",
    fuchsia: "Fuchsia",
  };

  /** "Firefox 135.0", "Google Chrome 133.0.6943.98", ... */
  async function browserName() {
    // Firefox and its forks say who they are
    const runtime = browser.runtime as { getBrowserInfo?: () => Promise<{ name: string; version: string }> };
    if (runtime.getBrowserInfo) {
      const info = await runtime.getBrowserInfo();
      return `${info.name} ${info.version}`;
    }

    // Chromium browsers list their brands; the made-up "Not A Brand" entries and plain Chromium go last
    const userAgentData = (
      navigator as {
        userAgentData?: { getHighEntropyValues(hints: string[]): Promise<{ fullVersionList?: BrandVersion[] }> };
      }
    ).userAgentData;

    if (userAgentData) {
      const values = await userAgentData.getHighEntropyValues(["fullVersionList"]);
      const brands = (values.fullVersionList ?? []).filter((entry) => !/not.a.brand/i.test(entry.brand));
      const named = brands.find((entry) => entry.brand !== "Chromium") ?? brands[0];
      if (named) {
        return `${named.brand} ${named.version}`;
      }
    }

    return navigator.userAgent;
  }

  async function operatingSystem() {
    const platform = await browser.runtime.getPlatformInfo();
    return `${OPERATING_SYSTEMS[platform.os] ?? platform.os} (${platform.arch})`;
  }

  let debugInfo = $state("");
  let copied = $state(false);

  async function loadDebugInfo() {
    const [browserText, systemText] = await Promise.all([
      browserName().catch(() => navigator.userAgent),
      operatingSystem().catch(() => "unknown"),
    ]);

    debugInfo = [
      `B-Side Index: ${manifest.version}`,
      `Browser: ${browserText}`,
      `Operating system: ${systemText}`,
    ].join("\n");
  }

  void loadDebugInfo();

  const issueUrl = $derived.by(() => {
    const body = [
      "**What happened?**",
      "",
      "",
      "**What did you expect?**",
      "",
      "",
      "**Page where it happened (link)**",
      "",
      "",
      "**Debug info**",
      "```",
      debugInfo,
      "```",
    ].join("\n");

    return `${ISSUES_URL}?body=${encodeURIComponent(body)}`;
  });

  function openIssue() {
    window.open(issueUrl, "_blank", "noopener");
  }

  async function copyDebugInfo() {
    await navigator.clipboard.writeText(debugInfo);
    copied = true;
    setTimeout(() => {
      copied = false;
    }, 2000);
  }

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
      name: "WXT",
      url: "https://wxt.dev",
      licence: "MIT",
      note: "Extension framework; also places the badge on the page.",
      text: wxtLicence,
    },
    {
      name: "noble-hashes",
      url: "https://github.com/paulmillr/noble-hashes",
      licence: "MIT",
      note: "MD5 and SHA-256 for signing in to Subsonic and Ampache servers.",
      text: nobleHashesLicence,
    },
    {
      name: "@webext-core/messaging",
      url: "https://webext-core.aklinker1.io/messaging/",
      licence: "MIT",
      note: "Typed messages between the pages, the popup and the background.",
      text: webextMessagingLicence,
    },
    {
      name: "kuromoji.js",
      url: "https://github.com/takuyaa/kuromoji.js",
      licence: "Apache-2.0",
      note: "Reads kanji with the optional Japanese dictionary.",
      text: kuromojiLicence,
    },
    {
      name: "Unicode Han Database (Unihan)",
      url: "https://www.unicode.org/charts/unihan.html",
      licence: "Unicode-3.0",
      note: "Simplified and traditional Chinese characters, to match titles written in either form.",
      text: unicodeLicence,
    },
  ];
</script>

<Card title="B-Side Index" icon={Info}>
  <p>{manifest.description}</p>
  <p class="muted">Version {manifest.version}</p>
  <p class="muted">
    Free software under the
    <a href="https://www.gnu.org/licenses/gpl-3.0.html" target="_blank" rel="noopener">GNU GPL, version 3 or later</a>.
    The name and icon aren't covered by the licence: published forks need their own.
  </p>
</Card>

<Card title="Report a bug" icon={Bug}>
  <p>
    Found something that doesn't work? Open an issue on GitHub. The debug info below is filled in for you; it doesn't
    include your server address or sign-in details.
  </p>
  <pre class="debug">{debugInfo || "Collecting…"}</pre>
  <div class="actions">
    <button class="primary" onclick={openIssue} disabled={!debugInfo}>
      <ExternalLink size={16} />Report on GitHub
    </button>
    <button onclick={copyDebugInfo} disabled={!debugInfo}>
      {#if copied}
        <Check size={16} />Copied
      {:else}
        <Copy size={16} />Copy debug info
      {/if}
    </button>
  </div>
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
  @use "@/shared/styles/mixins" as *;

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

  .actions {
    display: flex;
    gap: 8px;
  }

  .actions button {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }

  pre.debug {
    margin: 0;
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
