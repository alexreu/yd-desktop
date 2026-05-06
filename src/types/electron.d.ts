import type { ElectronApi } from "../../electron/shared/types";

declare global {
  interface Window {
    electronAPI: ElectronApi;
  }
}

export {};
