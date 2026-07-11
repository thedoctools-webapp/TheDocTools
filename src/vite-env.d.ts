/// <reference types="vite/client" />

// Wave 5 | Channel-aware build stamps set in .github/workflows/*.yml.
interface ImportMetaEnv {
  readonly VITE_APP_CHANNEL?: "preview" | "canary" | "stable";
  readonly VITE_APP_COMMIT?: string;
}
