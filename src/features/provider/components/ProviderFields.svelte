<!-- The inputs a provider class declares in its static `fields`. -->
<script lang="ts">
  import Field from "@/shared/components/Field.svelte";
  import PasswordInput from "@/shared/components/PasswordInput.svelte";
  import Toggle from "@/shared/components/Toggle.svelte";
  import type { FullAutoFill } from "svelte/elements";
  import type { ConfigKey, ConfigValues } from "@/core/config";
  import type { ProviderType } from "../services/provider";
  import type { InputField } from "../types/provider.types";

  interface Props {
    providerType: ProviderType;
    config: ConfigValues;
    /** Changes a value; the page saves them all with Save. */
    update: (key: ConfigKey, value: string | boolean) => void;
  }

  let { providerType, config, update }: Props = $props();

  /** Looked up by the setting's own name ("username" in "server.subsonic.username") first, then by input type. */
  const AUTOCOMPLETE: Record<string, FullAutoFill> = {
    username: "username",
    password: "current-password",
    url: "url",
  };

  function autocompleteFor(field: InputField): FullAutoFill {
    const name = field.key.split(".").at(-1) ?? "";
    return AUTOCOMPLETE[name] ?? AUTOCOMPLETE[field.type] ?? "off";
  }

  function textOf(key: ConfigKey) {
    return String(config[key]);
  }

  function isOn(key: ConfigKey) {
    return config[key] === true;
  }
</script>

{#each providerType.visibleFields(config) as field (`${providerType.id}:${field.key}`)}
  {#if field.type === "toggle"}
    <Toggle
      bind:checked={() => isOn(field.key), (checked) => update(field.key, checked)}
      label={field.label}
      description={field.help}
    />
  {:else}
    <Field label={field.label} help={field.help}>
      {#if field.type === "select"}
        <select bind:value={() => textOf(field.key), (value) => update(field.key, value)}>
          {#each field.options as option (option.value)}
            <option value={option.value}>{option.label}</option>
          {/each}
        </select>
      {:else if field.type === "password"}
        <PasswordInput
          bind:value={() => textOf(field.key), (value) => update(field.key, value)}
          placeholder={field.placeholder}
          required={field.required}
          autocomplete={autocompleteFor(field)}
        />
      {:else}
        <input
          type={field.type}
          bind:value={() => textOf(field.key), (value) => update(field.key, value)}
          placeholder={field.placeholder}
          required={field.required}
          autocomplete={autocompleteFor(field)}
          spellcheck="false"
        />
      {/if}
    </Field>
  {/if}
{/each}
