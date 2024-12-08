import React, { createContext, useContext, useEffect, useState } from "react";

interface ElectronContextType {
  downloadVideo: (url: string, format: string) => Promise<string>;
  downloadProgress: number;
  isDownloading: boolean;
  downloadedPath: string | null;
}

const ElectronContext = createContext<ElectronContextType>({
  downloadVideo: async () => "",
  downloadProgress: 0,
  isDownloading: false,
  downloadedPath: null,
});

export const useElectron = () => useContext(ElectronContext);

interface ElectronProviderProps {
  children: React.ReactNode;
}

export const ElectronProvider: React.FC<ElectronProviderProps> = ({
  children,
}) => {
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadedPath, setDownloadedPath] = useState<string | null>(null);

  const api = window.electronAPI;

  useEffect(() => {
    if (!api) return;

    const cleanup = () => {
      api.removeAllListeners("download-progress");
      api.removeAllListeners("download-complete");
    };

    api.onDownloadProgress((progress: number) => {
      setDownloadProgress(progress);
    });

    api.onDownloadComplete((path: string) => {
      setDownloadedPath(path);
      setIsDownloading(false);
      setDownloadProgress(0);
    });

    return cleanup;
  }, [api]);

  const downloadVideo = async (url: string, format: string) => {
    try {
      setIsDownloading(true);
      setDownloadedPath(null);
      const result = await api.downloadVideo(url, format);
      return result;
    } catch (error) {
      setIsDownloading(false);
      throw error;
    }
  };

  return (
    <ElectronContext.Provider
      value={{
        downloadVideo,
        downloadProgress,
        isDownloading,
        downloadedPath,
      }}
    >
      {children}
    </ElectronContext.Provider>
  );
};
