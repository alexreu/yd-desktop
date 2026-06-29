import { DownloadAudioForm } from "@/features/download-audio/ui/DownloadAudioForm";
import { AppUpdatePrompt } from "@/features/update-app/ui/AppUpdatePrompt";
import { ToolsUpdatePrompt } from "@/features/update-tools/ui/ToolsUpdatePrompt";
import { getPreferences, updatePreferences } from "@/shared/api/electron/electron-api";
import { Button } from "@/shared/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/ui/card";
import { DownloadHistory } from "@/widgets/download-history/ui/DownloadHistory";
import { Bell, BellOff, Sparkles } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

export const DownloadPage = () => {
  const [historyRefreshKey, setHistoryRefreshKey] = useState(0);
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);

  useEffect(() => {
    void getPreferences().then((preferences) => setNotificationsEnabled(preferences.notificationsEnabled));
  }, []);

  const toggleNotifications = async () => {
    const next = !notificationsEnabled;
    setNotificationsEnabled(next);
    await updatePreferences({ notificationsEnabled: next });
  };

  const handleHistoryChanged = useCallback(() => setHistoryRefreshKey((value) => value + 1), []);

  return (
  <main className="relative flex min-h-screen overflow-y-auto bg-[radial-gradient(circle_at_top_left,_rgba(225,29,72,0.22),_transparent_34%),radial-gradient(circle_at_bottom_right,_rgba(244,63,94,0.14),_transparent_28%),#09090b] px-5 py-8 text-foreground md:px-10">
    <div className="pointer-events-none absolute inset-x-12 top-8 h-px bg-gradient-to-r from-transparent via-primary/60 to-transparent" />
    <section className="m-auto grid w-full max-w-5xl gap-6 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] lg:items-start">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-col gap-1">
            <div className="inline-flex w-fit items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-sm text-primary-foreground/90">
              <Sparkles className="h-4 w-4 text-primary" />
              Audio workflow
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={toggleNotifications}
            className="gap-2 rounded-full"
            title={notificationsEnabled ? "Désactiver les notifications" : "Activer les notifications"}
          >
            {notificationsEnabled ? <Bell className="h-4 w-4" /> : <BellOff className="h-4 w-4" />}
            Notifications {notificationsEnabled ? "activées" : "désactivées"}
          </Button>
        </div>

        <span className="text-xs text-muted-foreground mt-4 block">Version {__APP_VERSION__}</span>

        <AppUpdatePrompt />
        <ToolsUpdatePrompt />
        <Card>
          <CardHeader>
            <CardTitle>Téléchargement</CardTitle>
            <CardDescription>Colle une URL YouTube, choisis ton format et ton dossier de sortie.</CardDescription>
          </CardHeader>
          <CardContent>
            <DownloadAudioForm onHistoryChanged={handleHistoryChanged} />
          </CardContent>
        </Card>
      </div>

      <DownloadHistory refreshKey={historyRefreshKey} />
    </section>
  </main>
  );
};
