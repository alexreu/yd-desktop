import { RefreshCw, ShieldCheck } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import type { ToolStatus } from "../../../../electron/shared/types";
import { checkToolsStatus, updateTools } from "@/shared/api/electron/electron-api";
import { Alert, AlertDescription, AlertTitle } from "@/shared/ui/alert";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/ui/dialog";

export const ToolsUpdatePrompt = () => {
  const [tools, setTools] = useState<ToolStatus[]>([]);
  const [isChecking, setIsChecking] = useState(true);
  const [isUpdating, setIsUpdating] = useState(false);
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  const outdatedTools = useMemo(() => tools.filter((tool) => tool.needsUpdate), [tools]);

  const refreshStatus = async () => {
    setIsChecking(true);
    try {
      const status = await checkToolsStatus();
      setTools(status.tools);
    } catch (error) {
      toast.error("Impossible de vérifier les outils", {
        description: error instanceof Error ? error.message : "Vérifie ta connexion internet.",
      });
    } finally {
      setIsChecking(false);
    }
  };

  useEffect(() => {
    void refreshStatus();
  }, []);

  const handleUpdate = async () => {
    setIsUpdating(true);
    try {
      const result = await updateTools();
      setTools(result.updated);
      setIsDialogOpen(false);
      toast.success("Outils mis à jour", { description: "yt-dlp et FFmpeg sont prêts." });
    } catch (error) {
      toast.error("Mise à jour impossible", {
        description: error instanceof Error ? error.message : "Réessaie plus tard.",
      });
      // One tool may have been updated even though another failed.
      await refreshStatus();
    } finally {
      setIsUpdating(false);
    }
  };

  if (isChecking) {
    return (
      <Alert>
        <RefreshCw className="mr-2 inline h-4 w-4 animate-spin" />
        Vérification des versions stables de yt-dlp et FFmpeg...
      </Alert>
    );
  }

  if (outdatedTools.length === 0) {
    return (
      <Alert>
        <AlertTitle className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-primary" />
          Outils à jour
        </AlertTitle>
        <AlertDescription>
          {tools.map((tool) => `${tool.name} ${tool.activeVersion ?? "non installé"}`).join(" · ")}
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <>
      <Alert className="border-primary/40 bg-primary/10">
        <AlertTitle>Nouvelle version stable disponible</AlertTitle>
        <AlertDescription className="mt-2 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <span>
            {outdatedTools.map((tool) => `${tool.name}: ${tool.activeVersion ?? "absent"} → ${tool.latestVersion}`).join(" · ")}
          </span>
          <Button type="button" onClick={() => setIsDialogOpen(true)} disabled={isUpdating} className="shrink-0">
            <RefreshCw className="mr-2 h-4 w-4" />
            Voir la mise à jour
          </Button>
        </AlertDescription>
      </Alert>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Mettre à jour les outils audio ?</DialogTitle>
            <DialogDescription>
              L'application va télécharger les dernières versions stables disponibles et les installer dans ton dossier utilisateur. Les versions embarquées restent disponibles en secours.
            </DialogDescription>
          </DialogHeader>
          <div className="rounded-lg border border-border bg-secondary/30 p-3 text-sm text-muted-foreground">
            {outdatedTools.map((tool) => (
              <div key={tool.name} className="flex justify-between gap-4 py-1">
                <span>{tool.name}</span>
                <span>{tool.activeVersion ?? "absent"} → {tool.latestVersion}</span>
              </div>
            ))}
          </div>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => setIsDialogOpen(false)} disabled={isUpdating}>
              Annuler
            </Button>
            <Button type="button" onClick={handleUpdate} disabled={isUpdating}>
              <RefreshCw className={`mr-2 h-4 w-4 ${isUpdating ? "animate-spin" : ""}`} />
              {isUpdating ? "Mise à jour..." : "Confirmer"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};
