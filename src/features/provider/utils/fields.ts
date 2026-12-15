/** Settings fields that more than one provider asks for. */
import type { ConfigKey } from "@/core/config";
import type { InputField } from "../types/provider.types";

const NEXTCLOUD_PASSWORD_HELP = "For Nextcloud Music, use an API password generated in the Music app's settings.";

export function serverUrlField(key: ConfigKey, help: string): InputField {
  return {
    key,
    label: "Server URL",
    type: "url",
    required: true,
    placeholder: "https://music.example.com",
    help,
  };
}

export function usernameField(key: ConfigKey): InputField {
  return {
    key,
    label: "Username",
    type: "text",
    required: true,
  };
}

export function passwordField(key: ConfigKey): InputField {
  return {
    key,
    label: "Password",
    type: "password",
    required: true,
    help: NEXTCLOUD_PASSWORD_HELP,
  };
}
