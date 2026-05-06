import { DownloadPage } from "@/pages/download/ui/DownloadPage";
import { Toaster } from "@/shared/ui/sonner";

export const App = () => (
  <>
    <DownloadPage />
    <Toaster richColors position="top-right" />
  </>
);
