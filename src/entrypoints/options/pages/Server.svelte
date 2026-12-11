<script lang="ts">
  import Server from "@lucide/svelte/icons/server";
  import Card from "@/lib/components/Card.svelte";
  import Field from "@/lib/components/Field.svelte";

  // Local only for now: not saved or tested yet
  let type = $state("subsonic");
  let url = $state("");
  let username = $state("");
  let password = $state("");
</script>

<Card title="Connection" icon={Server}>
  <Field label="Server type">
    <select bind:value={type}>
      <option value="subsonic">Subsonic (Navidrome, Nextcloud Music, Airsonic, Gonic, …)</option>
      <option value="ampache">Ampache</option>
    </select>
  </Field>
  <Field label="Server URL">
    <input type="url" bind:value={url} placeholder="https://music.example.com" />
  </Field>
  <Field label="Username">
    <input type="text" bind:value={username} autocomplete="username" />
  </Field>
  <Field label="Password">
    <input type="password" bind:value={password} autocomplete="current-password" />
  </Field>
  <div class="row">
    <button class="primary">Save</button>
    <button>Test connection</button>
  </div>
</Card>

<style lang="scss">
  .row {
    display: flex;
    align-items: center;
    gap: 8px;
  }
</style>
