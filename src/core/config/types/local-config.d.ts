// Filled in by wxt.config.ts
interface ImportMetaEnv {
  /** The contents of config.local.json during `npm run dev`; null in builds, undefined in tests. */
  readonly LOCAL_CONFIG?: Record<string, unknown> | null;
}
