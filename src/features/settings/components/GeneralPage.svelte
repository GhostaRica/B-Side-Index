<script lang="ts">
  import Monitor from "@lucide/svelte/icons/monitor";
  import Music from "@lucide/svelte/icons/music";
  import Card from "@/shared/components/Card.svelte";
  import Field from "@/shared/components/Field.svelte";
  import Note from "@/shared/components/Note.svelte";
  import Toggle from "@/shared/components/Toggle.svelte";
  import type { ConfigValues } from "@/core/config";
  import type { SettingsPageProps } from "../types/settings.types";

  let { config }: SettingsPageProps = $props();

  /** Saves straight away: this page has no Save button. */
  function update(changes: Partial<ConfigValues>) {
    void config.save(changes);
  }
</script>

<Card title="Sites" icon={Music}>
  <Toggle
    bind:checked={
      () => config.values["general.sites.youtubeMusic"], (checked) => update({ "general.sites.youtubeMusic": checked })
    }
    label="YouTube Music"
    description="Check the song that's playing on music.youtube.com."
  />
  <Toggle
    bind:checked={
      () => config.values["general.sites.youtube"], (checked) => update({ "general.sites.youtube": checked })
    }
    label="YouTube"
    description="Check music videos on youtube.com."
  />
  <Toggle
    bind:checked={
      () => config.values["general.sites.bandcamp"], (checked) => update({ "general.sites.bandcamp": checked })
    }
    label="Bandcamp"
    description="Check track and album pages, and the player on bandcamp.com."
  />
  <Note>Artist sites on their own custom domain aren't supported.</Note>
</Card>

<Card title="User interface" icon={Monitor}>
  <Field label="Color theme">
    <select
      bind:value={
        () => config.values["general.interface.theme"], (theme) => update({ "general.interface.theme": theme })
      }
    >
      <option value="system">System</option>
      <option value="dark">Dark</option>
      <option value="light">Light</option>
    </select>
  </Field>
  <Toggle
    bind:checked={
      () => config.values["general.interface.hideWhenNotFound"],
      (checked) => update({ "general.interface.hideWhenNotFound": checked })
    }
    label="Hide the badge for songs that aren't in your library"
    description="The toolbar icon still shows the result."
  />
</Card>
