/// <reference types="vite/client" />

declare const __APP_VERSION__: string;
declare const __APP_BUILD__: string;

interface ImportMetaEnv {
  /** '1' in the end-to-end test build: a fake Firebase replaces the real one */
  readonly VITE_E2E?: string;
}
