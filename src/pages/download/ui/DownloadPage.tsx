import { AudioLines, BadgeCheck, Bell, BellOff, DownloadCloud, Sparkles } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { DownloadAudioForm } from "@/features/download-audio/ui/DownloadAudioForm";
import { ToolsUpdatePrompt } from "@/features/update-tools/ui/ToolsUpdatePrompt";
import { getPreferences, updatePreferences } from "@/shared/api/electron/electron-api";
import { Button } from "@/shared/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/ui/card";
import { DownloadHistory } from "@/widgets/download-history/ui/DownloadHistory";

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
  <main className="relative min-h-screen overflow-hidden bg-[radial-gradient(circle_at_top_left,_rgba(225,29,72,0.22),_transparent_34%),radial-gradient(circle_at_bottom_right,_rgba(244,63,94,0.14),_transparent_28%),#09090b] px-5 py-8 text-foreground md:px-10">
    <div className="pointer-events-none absolute inset-x-12 top-8 h-px bg-gradient-to-r from-transparent via-primary/60 to-transparent" />
    <section className="mx-auto grid max-w-6xl gap-8 lg:grid-cols-[0.82fr_1.18fr] lg:items-center">
      <div className="space-y-7">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-sm text-primary-foreground/90">
            <Sparkles className="h-4 w-4 text-primary" />
            Audio workflow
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

        <div className="space-y-5">
          <h1 className="max-w-xl text-5xl font-extrabold tracking-tight md:text-6xl">
            Prépare tes fichiers audio sans friction.
          </h1>
          <p className="max-w-lg text-base leading-7 text-muted-foreground">
            Une app desktop sobre pour convertir, organiser et garder le contrôle sur tes téléchargements audio.
          </p>
        </div>

        <div className="grid gap-3 text-sm text-muted-foreground sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
          {[
            [BadgeCheck, "Outils à jour"],
            [AudioLines, "Formats propres"],
            [DownloadCloud, "Sortie maîtrisée"],
          ].map(([Icon, label]) => (
            <div key={String(label)} className="flex items-center gap-2 rounded-xl border border-border bg-card/50 p-3">
              <Icon className="h-4 w-4 text-primary" />
              {label as string}
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-4">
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
        <DownloadHistory refreshKey={historyRefreshKey} />
      </div>
    </section>
  </main>
  );
};
