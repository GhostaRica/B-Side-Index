/** Settings fields shared by providers, and helpers for defaults, visibility and validation. */
import {
  ProviderError,
  type Field,
  type InputField,
  type ProviderConfig,
  type ProviderDefinition,
  type ServerUrlKey,
  type ServerUrlOptions,
} from "../types";

const NEXTCLOUD_PASSWORD_HELP = "For Nextcloud Music, use an API password generated in the Music app's settings.";

export function serverUrlField(options: ServerUrlOptions): InputField<ServerUrlKey> {
  return {
    key: "serverUrl",
    label: "Server URL",
    type: "url",
    required: true,
    placeholder: options.placeholder ?? "https://music.example.com",
    help: options.help,
  };
}

export function usernameField(): InputField<"username"> {
  return {
    key: "username",
    label: "Username",
    type: "text",
    required: true,
  };
}

export function passwordField(): InputField<"password"> {
  return {
    key: "password",
    label: "Password",
    type: "password",
    required: true,
    help: NEXTCLOUD_PASSWORD_HELP,
  };
}

/** The server address, then the provider's own fields. */
export function formFields(definition: ProviderDefinition): Field[] {
  return [serverUrlField(definition.serverUrl), ...definition.fields];
}

export function isOn(value: string | undefined) {
  return value === "true";
}

function defaultValue(field: Field) {
  if (field.type === "toggle") {
    return String(field.default ?? false);
  }
  if (field.default !== undefined) {
    return field.default;
  }
  if (field.type === "select") {
    return field.options[0]?.value ?? "";
  }
  return "";
}

/** Saved values, or defaults for missing ones. Unknown keys are dropped. */
export function withDefaults(definition: ProviderDefinition, config: Partial<ProviderConfig> = {}): ProviderConfig {
  const complete: ProviderConfig = {};
  for (const field of formFields(definition)) {
    complete[field.key] = config[field.key] ?? defaultValue(field);
  }
  return complete;
}

export function isVisible(field: Field, config: ProviderConfig) {
  if (!field.visible) {
    return true;
  }
  return field.visible(config);
}

export function visibleFields(definition: ProviderDefinition, config: ProviderConfig) {
  return formFields(definition).filter((field) => isVisible(field, config));
}

/** Labels of the empty required fields. */
export function missingFields(definition: ProviderDefinition, config: ProviderConfig) {
  const missing = visibleFields(definition, config).filter((field) => field.required && !config[field.key]?.trim());
  return missing.map((field) => field.label);
}

export function requireFields(definition: ProviderDefinition, config: ProviderConfig) {
  const missing = missingFields(definition, config);
  if (missing.length) {
    const message = `${definition.name}: ${missing.join(", ")} missing – open the extension settings.`;
    throw new ProviderError(message, { unconfigured: true });
  }
}

/** The config as saved and as given to `create`: defaults applied, trimmed, hidden fields emptied. */
export function cleanConfig(definition: ProviderDefinition, config: Partial<ProviderConfig> = {}): ProviderConfig {
  const complete = withDefaults(definition, config);
  const cleaned: ProviderConfig = {};
  for (const field of formFields(definition)) {
    if (isVisible(field, complete)) {
      cleaned[field.key] = complete[field.key]!.trim();
    } else {
      cleaned[field.key] = "";
    }
  }
  return cleaned;
}
