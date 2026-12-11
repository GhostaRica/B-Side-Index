<script lang="ts">
  import Monitor from "@lucide/svelte/icons/monitor";
  import Music from "@lucide/svelte/icons/music";
  import Card from "@/lib/components/Card.svelte";
  import Field from "@/lib/components/Field.svelte";
  import Note from "@/lib/components/Note.svelte";
  import Toggle from "@/lib/components/Toggle.svelte";

  // Local only for now: not saved yet
  let theme = $state("system");
  let youtubeMusic = $state(true);
  let youtube = $state(true);
  let bandcamp = $state(true);
  let hideWhenNotFound = $state(false);
</script>

<Card title="Sites" icon={Music}>
  <Toggle bind:checked={youtubeMusic} label="YouTube Music" description="Check the song that's playing on music.youtube.com." />
  <Toggle bind:checked={youtube} label="YouTube" description="Check music videos on youtube.com." />
  <Toggle
    bind:checked={bandcamp}
    label="Bandcamp"
    description="Check track and album pages, and the player on bandcamp.com."
  />
  <Note>Artist sites on their own custom domain aren't supported.</Note>
</Card>

<Card title="User interface" icon={Monitor}>
  <Field label="Color theme">
    <select bind:value={theme}>
      <option value="system">System</option>
      <option value="dark">Dark</option>
      <option value="light">Light</option>
    </select>
  </Field>
  <Toggle
    bind:checked={hideWhenNotFound}
    label="Hide the badge for songs that aren't in your library"
    description="The toolbar icon still shows the result."
  />
</Card>
