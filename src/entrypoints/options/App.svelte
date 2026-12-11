<!-- Options page: sidebar with sections, the selected section on the right. -->
<script lang="ts">
  import type { Component } from "svelte";
  import type { LucideProps } from "@lucide/svelte";
  import logo from "@/assets/icon/icon.svg";
  import Info from "@lucide/svelte/icons/info";
  import ScanSearch from "@lucide/svelte/icons/scan-search";
  import Server from "@lucide/svelte/icons/server";
  import Settings from "@lucide/svelte/icons/settings";
  import About from "./pages/About.svelte";
  import General from "./pages/General.svelte";
  import Matching from "./pages/Matching.svelte";
  import ServerPage from "./pages/Server.svelte";

  const PAGES: { id: string; label: string; title: string; icon: Component<LucideProps>; page: Component }[] = [
    { id: "general", label: "General", title: "General settings", icon: Settings, page: General },
    { id: "server", label: "Music server", title: "Music server", icon: Server, page: ServerPage },
    { id: "matching", label: "Matching", title: "Matching", icon: ScanSearch, page: Matching },
    { id: "about", label: "About", title: "About", icon: Info, page: About },
  ];

  // The section lives in the URL hash, so reloads and links keep it
  const fromHash = () => PAGES.find((page) => `#${page.id}` === location.hash) ?? PAGES[0]!;
  let current = $state.raw(fromHash());
</script>

<svelte:window onhashchange={() => (current = fromHash())} />

<div class="layout">
  <nav>
    <div class="brand"><img src={logo} alt="" width="28" height="28" />B-Side Index</div>
    {#each PAGES as page (page.id)}
      <a
        href="#{page.id}"
        class:active={page.id === current.id}
        aria-current={page.id === current.id ? "page" : undefined}
      >
        <page.icon size={16} />
        {page.label}
      </a>
    {/each}
  </nav>

  <main>
    <h1>{current.title}</h1>
    <current.page />
  </main>
</div>

<style lang="scss">
  .layout {
    display: grid;
    grid-template-columns: 220px 1fr;
    min-height: 100vh;
  }

  nav {
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: 20px 8px;
    background: var(--sidebar);
    border-right: 1px solid var(--border);

    a {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 9px 12px;
      border: 1px solid transparent;
      border-radius: var(--radius);
      color: var(--text);
      font-size: 12px;
      letter-spacing: 0.03em;
      text-transform: uppercase;
      text-decoration: none;

      &:hover {
        background: var(--surface);
      }

      &.active {
        border-color: var(--brand);
        background: color-mix(in srgb, var(--brand) 12%, transparent);
      }
    }
  }

  .brand {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 0 12px 20px;
    font-size: 12px;
    font-weight: 600;
    letter-spacing: 0.05em;
    text-transform: uppercase;
  }

  main {
    max-width: 880px;
    padding: 24px 32px;
  }

  h1 {
    margin: 0 0 32px;
    font-size: 32px;
    font-weight: 400;
  }
</style>
