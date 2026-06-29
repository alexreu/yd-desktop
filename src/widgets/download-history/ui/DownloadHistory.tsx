import { ChevronDown, Clock3, ExternalLink, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import type { DownloadHistoryItem } from "../../../../electron/shared/types";
import { clearDownloadHistory, getDownloadHistory, openPath } from "@/shared/api/electron/electron-api";
import { Button } from "@/shared/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/ui/card";

type DownloadHistoryProps = {
  refreshKey: number;
};

const statusLabel = {
  completed: "Terminé",
  cancelled: "Stoppé",
  failed: "Échec",
} satisfies Record<DownloadHistoryItem["status"], string>;

export const DownloadHistory = ({ refreshKey }: DownloadHistoryProps) => {
  const [history, setHistory] = useState<DownloadHistoryItem[]>([]);
  const [isExpanded, setIsExpanded] = useState(false);

  const refresh = async () => {
    setHistory(await getDownloadHistory());
  };

  useEffect(() => {
    void refresh();
  }, [refreshKey]);

  const handleOpenPath = async (path: string) => {
    const error = await openPath(path);
    if (error) toast.error("Impossible d'ouvrir le dossier", { description: error });
  };

  const handleClear = async () => {
    setHistory(await clearDownloadHistory());
  };

  return (
    <Card className="bg-card/65">
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <button
          type="button"
          onClick={() => setIsExpanded((value) => !value)}
          className="flex flex-1 items-start gap-3 text-left"
          aria-expanded={isExpanded}
        >
          <ChevronDown className={`mt-0.5 h-4 w-4 shrink-0 text-muted-foreground transition-transform ${isExpanded ? "rotate-180" : ""}`} />
          <div>
            <CardTitle className="text-base">
              Historique récent{history.length > 0 ? ` (${history.length})` : ""}
            </CardTitle>
            <CardDescription>
              {isExpanded ? "Les derniers téléchargements restent accessibles rapidement." : "Clique pour afficher les derniers téléchargements."}
            </CardDescription>
          </div>
        </button>
        {history.length > 0 && isExpanded && (
          <Button type="button" variant="ghost" size="icon" onClick={handleClear} title="Vider l'historique">
            <Trash2 className="h-4 w-4" />
          </Button>
        )}
      </CardHeader>
      {isExpanded && (
      <CardContent>
        {history.length === 0 ? (
          <p className="text-sm text-muted-foreground">Aucun téléchargement pour le moment.</p>
        ) : (
          <div className="max-h-[24rem] space-y-3 overflow-y-auto pr-1">
            {history.map((item) => (
              <div key={item.id} className="rounded-xl border border-border bg-secondary/25 p-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <p className="truncate text-sm font-medium">{item.title ?? item.url}</p>
                    <p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      <Clock3 className="h-3 w-3" />
                      {new Date(item.createdAt).toLocaleString()} · {item.format.toUpperCase()} · {statusLabel[item.status]}
                    </p>
                  </div>
                  <Button type="button" variant="ghost" size="icon" onClick={() => handleOpenPath(item.outputDirectory)} title="Ouvrir le dossier">
                    <ExternalLink className="h-4 w-4" />
                  </Button>
                </div>
                {item.errorMessage && <p className="mt-2 text-xs text-muted-foreground">{item.errorMessage}</p>}
              </div>
            ))}
          </div>
        )}
      </CardContent>
      )}
    </Card>
  );
};
