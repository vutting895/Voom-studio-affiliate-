/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_OAUTH_CALLBACK_ORIGIN?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
