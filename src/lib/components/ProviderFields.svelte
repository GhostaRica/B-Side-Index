<!-- The inputs a provider declares in its `fields`. -->
<script lang="ts">
  import Field from "./Field.svelte";
  import Toggle from "./Toggle.svelte";
  import type { FullAutoFill } from "svelte/elements";
  import {
    isOn,
    visibleFields,
    type InputField,
    type ProviderConfig,
    type ProviderDefinition,
  } from "@/lib/providers";

  let { definition, config = $bindable() }: { definition: ProviderDefinition; config: ProviderConfig } = $props();

  /** Looked up by field key first, then by input type. */
  const AUTOCOMPLETE: Record<string, FullAutoFill> = {
    username: "username",
    password: "current-password",
    url: "url",
  };

  function autocompleteFor(field: InputField<string>): FullAutoFill {
    return AUTOCOMPLETE[field.key] ?? AUTOCOMPLETE[field.type] ?? "off";
  }

  // Config values are text, a toggle is a boolean
  function getToggle(key: string) {
    return isOn(config[key]);
  }

  function setToggle(key: string, checked: boolean) {
    config[key] = String(checked);
  }
</script>

{#each visibleFields(definition, config) as field (`${definition.id}:${field.key}`)}
  {#if field.type === "toggle"}
    <Toggle
      bind:checked={() => getToggle(field.key), (checked) => setToggle(field.key, checked)}
      label={field.label}
      description={field.help}
    />
  {:else}
    <Field label={field.label} help={field.help}>
      {#if field.type === "select"}
        <select bind:value={config[field.key]}>
          {#each field.options as option (option.value)}
            <option value={option.value}>{option.label}</option>
          {/each}
        </select>
      {:else}
        <input
          type={field.type}
          bind:value={config[field.key]}
          placeholder={field.placeholder}
          required={field.required}
          autocomplete={autocompleteFor(field)}
          spellcheck="false"
        />
      {/if}
    </Field>
  {/if}
{/each}
