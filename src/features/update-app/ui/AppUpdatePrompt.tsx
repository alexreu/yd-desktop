import { DownloadCloud, RefreshCw, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import type { AppUpdateState } from "../../../../electron/shared/types";
import { checkForUpdates, installUpdate, onUpdateStatus } from "@/shared/api/electron/electron-api";
import { Alert, AlertDescription, AlertTitle } from "@/shared/ui/alert";
import { Button } from "@/shared/ui/button";
import { Progress } from "@/shared/ui/progress";

export const AppUpdatePrompt = () => {
  const [state, setState] = useState<AppUpdateState>({ status: "idle" });

  useEffect(() => {
    const unsubscribe = onUpdateStatus(setState);
    void checkForUpdates();
    return unsubscribe;
  }, []);

  if (state.status === "available") {
    return (
      <Alert className="border-primary/40 bg-primary/10">
        <AlertTitle className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-primary" />
          Mise à jour {state.version} disponible
        </AlertTitle>
        <AlertDescription>Téléchargement en cours en arrière-plan…</AlertDescription>
      </Alert>
    );
  }

  if (state.status === "downloading") {
    return (
      <Alert className="border-primary/40 bg-primary/10">
        <AlertTitle className="flex items-center gap-2">
          <DownloadCloud className="h-4 w-4 text-primary" />
          Téléchargement de la mise à jour {state.version || ""}
        </AlertTitle>
        <AlertDescription className="mt-2 space-y-2">
          <Progress value={state.percent} />
          <span className="text-xs text-muted-foreground">{state.percent}%</span>
        </AlertDescription>
      </Alert>
    );
  }

  if (state.status === "downloaded") {
    return (
      <Alert className="border-primary/40 bg-primary/10">
        <AlertTitle>Mise à jour {state.version} prête</AlertTitle>
        <AlertDescription className="mt-2 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <span>Redémarre l'application pour l'installer.</span>
          <Button type="button" onClick={() => void installUpdate()} className="shrink-0">
            <RefreshCw className="mr-2 h-4 w-4" />
            Redémarrer et installer
          </Button>
        </AlertDescription>
      </Alert>
    );
  }

  return null;
};
