/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly NODE_ENV: string;
  // Add other env variables here
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
