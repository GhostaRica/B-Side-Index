<script lang="ts">
  import Monitor from "@lucide/svelte/icons/monitor";
  import Music from "@lucide/svelte/icons/music";
  import Card from "@/lib/components/Card.svelte";
  import Field from "@/lib/components/Field.svelte";
  import Note from "@/lib/components/Note.svelte";
  import Toggle from "@/lib/components/Toggle.svelte";
  import {
    DEFAULT_GENERAL_SETTINGS,
    generalSettings,
    getGeneralSettings,
    type GeneralSettings,
    type Theme,
  } from "@/lib/settings";

  let settings = $state<GeneralSettings>({ ...DEFAULT_GENERAL_SETTINGS });

  async function load() {
    settings = await getGeneralSettings();
  }
  void load();

  /** Toggles save straight away: this page has no Save button. */
  function update<Key extends keyof GeneralSettings>(key: Key, value: GeneralSettings[Key]) {
    settings[key] = value;
    void generalSettings.setValue($state.snapshot(settings));
  }
</script>

<Card title="Sites" icon={Music}>
  <Toggle
    bind:checked={() => settings.showOnYouTubeMusic, (checked) => update("showOnYouTubeMusic", checked)}
    label="YouTube Music"
    description="Check the song that's playing on music.youtube.com."
  />
  <Toggle
    bind:checked={() => settings.showOnYouTube, (checked) => update("showOnYouTube", checked)}
    label="YouTube"
    description="Check music videos on youtube.com."
  />
  <Toggle
    bind:checked={() => settings.showOnBandcamp, (checked) => update("showOnBandcamp", checked)}
    label="Bandcamp"
    description="Check track and album pages, and the player on bandcamp.com."
  />
  <Note>Artist sites on their own custom domain aren't supported.</Note>
</Card>

<Card title="User interface" icon={Monitor}>
  <Field label="Color theme">
    <select bind:value={() => settings.theme, (theme: Theme) => update("theme", theme)}>
      <option value="system">System</option>
      <option value="dark">Dark</option>
      <option value="light">Light</option>
    </select>
  </Field>
  <Toggle
    bind:checked={() => settings.hideWhenNotFound, (checked) => update("hideWhenNotFound", checked)}
    label="Hide the badge for songs that aren't in your library"
    description="The toolbar icon still shows the result."
  />
</Card>
