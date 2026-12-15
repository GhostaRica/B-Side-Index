<!-- The form comes from the selected provider's fields. -->
<script lang="ts">
  import Server from "@lucide/svelte/icons/server";
  import Card from "@/shared/components/Card.svelte";
  import Field from "@/shared/components/Field.svelte";
  import { CONFIG, type ConfigKey, type ConfigValues } from "@/core/config";
  import { ProviderFields, Providers } from "@/features/provider";
  import { requestServerAccess } from "../services/permissions";
  import type { SettingsPageProps, StatusMessage } from "../types/settings.types";

  let { config }: SettingsPageProps = $props();

  /** A copy to edit: the page's changes only reach the config with Save. */
  function copyOfConfig(): ConfigValues {
    return $state.snapshot(config.values);
  }

  /** The config as edited on this page. Switching type keeps unsaved input. */
  const draft = $state<ConfigValues>(copyOfConfig());
  let status = $state<StatusMessage>({ text: "", kind: "" });
  let busy = $state(false);

  const providerType = $derived(Providers.find(draft["server.connection.provider"]));

  function update(key: ConfigKey, value: string | boolean) {
    Object.assign(draft, { [key]: value });
  }

  function errorText(error: unknown) {
    if (error instanceof Error) {
      return error.message;
    }

    return String(error);
  }

  function clearStatus() {
    status = { text: "", kind: "" };
  }

  /** The selected server type's values as they're saved: trimmed, hidden fields back to their default. */
  function changesToSave(values: ConfigValues): Partial<ConfigValues> {
    const changes: Record<string, unknown> = { "server.connection.provider": providerType.id };
    const visible = providerType.visibleFields(values);

    for (const field of providerType.fields) {
      const value = values[field.key];
      if (!visible.includes(field)) {
        changes[field.key] = CONFIG[field.key].default;
      } else if (typeof value === "string") {
        changes[field.key] = value.trim();
      } else {
        changes[field.key] = value;
      }
    }

    return changes as Partial<ConfigValues>;
  }

  /** Validates and starts the permission prompt. Must run synchronously in the click handler. */
  function prepare() {
    const changes = changesToSave($state.snapshot(draft));
    const values: ConfigValues = { ...$state.snapshot(draft), ...changes };
    const missing = providerType.missingFields(values);
    if (missing.length) {
      status = { text: `Please fill in: ${missing.join(", ")}.`, kind: "error" };
      return null;
    }

    const urlField = providerType.fields.find((field) => field.type === "url");
    const serverUrl = urlField ? String(values[urlField.key]) : "";
    try {
      return { changes, values, granted: requestServerAccess(serverUrl) };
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
    await config.save(job.changes);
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

      const provider = Providers.create(job.values);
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
  <Field label="Server type" help={providerType.description}>
    <select bind:value={draft["server.connection.provider"]} onchange={clearStatus}>
      {#each Providers.all as provider (provider.id)}
        <option value={provider.id}>{provider.label}</option>
      {/each}
    </select>
  </Field>
  <ProviderFields {providerType} config={draft} {update} />
  <div class="row">
    <button class="primary" onclick={save}>Save</button>
    <button onclick={test} disabled={busy}>Test connection</button>
    <span class="status {status.kind}" role="status">{status.text}</span>
  </div>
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
