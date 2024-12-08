/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly NODE_ENV: string;
  // Add other env variables here
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

declare const process: {
  env: {
    NODE_ENV: string;
    [key: string]: string | undefined;
  };
  platform: string;
  cwd(): string;
};
