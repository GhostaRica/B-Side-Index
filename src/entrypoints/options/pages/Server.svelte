<!-- The form comes from the selected provider's fields. -->
<script lang="ts">
  import Server from "@lucide/svelte/icons/server";
  import Card from "@/lib/components/Card.svelte";
  import Field from "@/lib/components/Field.svelte";
  import ProviderFields from "@/lib/components/ProviderFields.svelte";
  import { requestServerAccess } from "@/lib/permissions";
  import {
    cleanConfig,
    createProvider,
    getProviderDefinition,
    missingFields,
    PROVIDERS,
    withDefaults,
    type ProviderConfig,
  } from "@/lib/providers";
  import { getServerSettings, serverSettings } from "@/lib/settings";

  type Status = { text: string; kind: "" | "ok" | "error" };

  let loaded = $state(false);
  let providerId = $state(PROVIDERS[0]!.id);
  /** Per provider, so switching type keeps unsaved input. */
  const configs = $state<Record<string, ProviderConfig>>({});
  let status = $state<Status>({ text: "", kind: "" });
  let busy = $state(false);

  const definition = $derived(getProviderDefinition(providerId));

  async function load() {
    const settings = await getServerSettings();
    providerId = getProviderDefinition(settings.provider).id;
    for (const provider of PROVIDERS) {
      configs[provider.id] = withDefaults(provider, settings.configs[provider.id]);
    }
    loaded = true;
  }
  void load();

  function errorText(error: unknown) {
    if (error instanceof Error) {
      return error.message;
    }
    return String(error);
  }

  function clearStatus() {
    status = { text: "", kind: "" };
  }

  /** Validates and starts the permission prompt. Must run synchronously in the click handler. */
  function prepare() {
    const config = cleanConfig(definition, configs[providerId]!);
    const missing = missingFields(definition, config);
    if (missing.length) {
      status = { text: `Please fill in: ${missing.join(", ")}.`, kind: "error" };
      return null;
    }
    try {
      return { config, granted: requestServerAccess(config.serverUrl ?? "") };
    } catch (error) {
      status = { text: `Invalid server URL: ${errorText(error)}`, kind: "error" };
      return null;
    }
  }

  async function save() {
    const job = prepare();
    if (!job) {
      return;
    }
    const granted = await job.granted;
    const current = await getServerSettings();
    await serverSettings.setValue({
      provider: providerId,
      configs: { ...current.configs, [providerId]: job.config },
    });
    if (granted) {
      status = { text: "Saved.", kind: "ok" };
    } else {
      status = { text: "Saved, but access to the server wasn't granted, so lookups will fail.", kind: "error" };
    }
  }

  async function test() {
    const job = prepare();
    if (!job) {
      return;
    }
    busy = true;
    status = { text: "Testing…", kind: "" };
    try {
      const granted = await job.granted;
      if (!granted) {
        throw new Error("Access to the server wasn't granted.");
      }
      const provider = createProvider(providerId, job.config);
      const info = await provider.testConnection();
      status = { text: `Connected: ${info.description}`, kind: "ok" };
    } catch (error) {
      status = { text: errorText(error), kind: "error" };
    } finally {
      busy = false;
    }
  }
</script>

<Card title="Connection" icon={Server}>
  {#if loaded}
    <Field label="Server type" help={definition.description}>
      <select bind:value={providerId} onchange={clearStatus}>
        {#each PROVIDERS as provider (provider.id)}
          <option value={provider.id}>{provider.name}</option>
        {/each}
      </select>
    </Field>
    <ProviderFields {definition} bind:config={configs[providerId]!} />
    <div class="row">
      <button class="primary" onclick={save}>Save</button>
      <button onclick={test} disabled={busy}>Test connection</button>
      <span class="status {status.kind}" role="status">{status.text}</span>
    </div>
  {/if}
</Card>

<style lang="scss">
  .row {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .status {
    &.ok {
      color: var(--ok);
    }

    &.error {
      color: var(--error);
    }
  }
</style>
