import { zodResolver } from "@hookform/resolvers/zod";
import { Download, ExternalLink, FolderOpen, Info, Loader2, Music2, Octagon, StopCircle } from "lucide-react";
import { useEffect, useMemo, useState, type DragEvent } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import type { UrlAnalysis } from "../../../../electron/shared/types";
import { analyzeUrl, cancelDownload, downloadAudio, getPreferences, openPath, selectOutputDirectory } from "@/shared/api/electron/electron-api";
import { Alert, AlertDescription, AlertTitle } from "@/shared/ui/alert";
import { Button } from "@/shared/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/shared/ui/form";
import { Input } from "@/shared/ui/input";
import { Progress } from "@/shared/ui/progress";
import { RadioGroup, RadioGroupItem } from "@/shared/ui/radio-group";
import { downloadAudioSchema, isPlaylistUrl, type DownloadAudioFormValues } from "../model/schema";

type DownloadAudioFormProps = {
  onHistoryChanged?: () => void;
};

const formatOptions = [
  { value: "m4a", label: "M4A", description: "Équilibre qualité / poids" },
  { value: "mp3", label: "MP3", description: "Compatible partout" },
  { value: "wav", label: "WAV", description: "Qualité max, plus lourd" },
] as const;

const formatDuration = (seconds: number | null) => {
  if (!seconds) return null;
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = Math.round(seconds % 60);
  return `${minutes}:${String(remainingSeconds).padStart(2, "0")}`;
};

type YoutubeIds = { videoId: string | null; playlistId: string | null; isPlaylist: boolean };

const getYoutubeIds = (urlValue: string): YoutubeIds | null => {
  try {
    const url = new URL(urlValue);
    const playlistId = url.searchParams.get("list");
    const videoId = url.hostname === "youtu.be" ? url.pathname.replace(/^\//, "") : url.searchParams.get("v");
    const isPlaylist = url.pathname.includes("/playlist") || (Boolean(playlistId) && !videoId);

    if (!isPlaylist && !videoId) return null;
    return { videoId: videoId || null, playlistId, isPlaylist };
  } catch {
    return null;
  }
};

const getEmbedUrl = (ids: YoutubeIds | null): string | null => {
  if (!ids) return null;
  if (ids.videoId) {
    const listParam = ids.playlistId ? `?list=${ids.playlistId}` : "";
    return `https://www.youtube-nocookie.com/embed/${ids.videoId}${listParam}`;
  }
  if (ids.playlistId) return `https://www.youtube-nocookie.com/embed/videoseries?list=${ids.playlistId}`;
  return null;
};

const getQuickAnalysis = (urlValue: string): UrlAnalysis | null => {
  const ids = getYoutubeIds(urlValue);
  if (!ids) return null;
  return {
    url: urlValue,
    type: ids.isPlaylist ? "playlist" : "video",
    title: null,
    itemCount: null,
    durationSeconds: null,
    thumbnail: null,
  };
};

export const DownloadAudioForm = ({ onHistoryChanged }: DownloadAudioFormProps) => {
  const [progress, setProgress] = useState(0);
  const [playlistIndex, setPlaylistIndex] = useState<number | null>(null);
  const [playlistCount, setPlaylistCount] = useState<number | null>(null);
  const [isDownloading, setIsDownloading] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);
  const [analysis, setAnalysis] = useState<UrlAnalysis | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [lastOutputDirectory, setLastOutputDirectory] = useState<string | null>(null);

  const form = useForm<DownloadAudioFormValues>({
    resolver: zodResolver(downloadAudioSchema),
    defaultValues: {
      url: "",
      format: "m4a",
      playlistMode: "video",
      outputDirectory: "",
      forceRedownload: false,
    },
  });

  const watchedUrl = form.watch("url");
  const watchedOutputDirectory = form.watch("outputDirectory");
  const quickAnalysis = useMemo(() => getQuickAnalysis(watchedUrl), [watchedUrl]);
  const youtubeIds = useMemo(() => getYoutubeIds(watchedUrl), [watchedUrl]);
  const embedUrl = useMemo(() => getEmbedUrl(youtubeIds), [youtubeIds]);
  const displayedAnalysis = analysis ?? quickAnalysis;
  const hasPlaylist = isPlaylistUrl(watchedUrl) || displayedAnalysis?.type === "playlist";
  const globalProgress =
    playlistCount && playlistCount > 1
      ? Math.min(100, ((Math.max(playlistIndex ?? 1, 1) - 1) * 100 + progress) / playlistCount)
      : progress;

  useEffect(() => {
    void getPreferences().then((preferences) => {
      form.reset({
        url: "",
        format: preferences.format,
        playlistMode: preferences.playlistMode,
        outputDirectory: preferences.outputDirectory,
        forceRedownload: false,
      });
    });

    const removeProgress = window.electronAPI.onDownloadProgress(({ percent, playlistIndex: index, playlistCount: count }) => {
      // Also restores the running state when the window was closed and reopened mid-download.
      setIsDownloading(true);
      setProgress(percent);
      setPlaylistIndex(index ?? null);
      setPlaylistCount(count ?? null);
    });
    const removeComplete = window.electronAPI.onDownloadComplete(({ outputDirectory, downloadedCount, skippedCount, failedCount, failureReason }) => {
      setIsDownloading(false);
      setIsCancelling(false);
      setProgress(100);
      setLastOutputDirectory(outputDirectory);
      setAnalysis(null);
      form.setValue("url", "", { shouldDirty: false, shouldValidate: false });
      onHistoryChanged?.();

      if (failedCount > 0) {
        toast.warning(`${downloadedCount} téléchargée${downloadedCount > 1 ? "s" : ""}, ${failedCount} en échec`, {
          description: failureReason,
        });
        return;
      }

      if (downloadedCount === 0 && skippedCount > 0) {
        toast.info("Rien de nouveau", {
          description: "Tout est déjà présent dans l'archive de ce dossier. Active « Re-télécharger » pour forcer.",
        });
        return;
      }

      const downloadedLabel = downloadedCount > 1 ? `${downloadedCount} pistes téléchargées` : "Téléchargement terminé";
      toast.success(downloadedLabel, { description: outputDirectory });
    });
    const removeError = window.electronAPI.onDownloadError((message) => {
      setIsDownloading(false);
      setIsCancelling(false);
      onHistoryChanged?.();
      if (message === "Download cancelled by user") {
        toast.info("Téléchargement stoppé");
        return;
      }
      toast.error("Téléchargement impossible", { description: message });
    });

    return () => {
      removeProgress();
      removeComplete();
      removeError();
    };
  }, [form, onHistoryChanged]);

  useEffect(() => {
    setAnalysis(null);

    if (quickAnalysis?.type === "playlist") {
      form.setValue("playlistMode", "playlist", { shouldDirty: true });
    }

    if (!youtubeIds || !downloadAudioSchema.shape.url.safeParse(watchedUrl).success) {
      setIsAnalyzing(false);
      return;
    }

    setIsAnalyzing(true);
    const timer = window.setTimeout(() => {
      void analyzeUrl(watchedUrl)
        .then((nextAnalysis) => {
          setAnalysis(nextAnalysis);
          if (nextAnalysis.type === "playlist") {
            form.setValue("playlistMode", "playlist", { shouldDirty: true });
          }
        })
        .catch(() => {
          // Best-effort: the instant client-side detection stays as fallback.
        })
        .finally(() => setIsAnalyzing(false));
    }, 500);

    return () => window.clearTimeout(timer);
  }, [form, quickAnalysis, watchedUrl, youtubeIds]);

  const handleChooseDirectory = async () => {
    const selectedDirectory = await selectOutputDirectory(form.getValues("outputDirectory"));
    if (selectedDirectory) {
      form.setValue("outputDirectory", selectedDirectory, { shouldDirty: true, shouldValidate: true });
    }
  };

  const onSubmit = async (values: DownloadAudioFormValues) => {
    setIsDownloading(true);
    setIsCancelling(false);
    setProgress(0);
    setPlaylistIndex(null);
    setPlaylistCount(null);
    try {
      await downloadAudio({ ...values, title: displayedAnalysis?.title ?? null });
    } catch {
      // Outcome toasts and history refresh are driven by the download lifecycle
      // events (onDownloadComplete / onDownloadError) to avoid duplicates.
    }
  };

  const handleOpenOutputDirectory = async () => {
    const directory = lastOutputDirectory ?? watchedOutputDirectory;
    const error = await openPath(directory);
    if (error) toast.error("Impossible d'ouvrir le dossier", { description: error });
  };

  const handleDrop = (event: DragEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = event.dataTransfer.getData("text/uri-list") || event.dataTransfer.getData("text/plain");
    if (value) {
      form.setValue("url", value.trim(), { shouldDirty: true, shouldValidate: true });
    }
  };

  const handleCancel = async () => {
    setIsCancelling(true);
    try {
      const result = await cancelDownload();
      if (!result.cancelled) {
        setIsDownloading(false);
        setIsCancelling(false);
        toast.info("Aucun téléchargement en cours");
      }
    } catch (error) {
      setIsCancelling(false);
      toast.error("Impossible de stopper le téléchargement", {
        description: error instanceof Error ? error.message : "Réessaie dans quelques secondes.",
      });
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} onDragOver={(event) => event.preventDefault()} onDrop={handleDrop} className="space-y-7">
        <FormField
          control={form.control}
          name="url"
          render={({ field }) => (
            <FormItem>
              <FormLabel>URL YouTube</FormLabel>
              <FormControl>
                <Input placeholder="https://www.youtube.com/watch?v=..." disabled={isDownloading} {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        {embedUrl && (
          <div className="overflow-hidden rounded-xl border border-border bg-black">
            <div className="relative w-full" style={{ aspectRatio: "16 / 9" }}>
              <iframe
                key={embedUrl}
                src={embedUrl}
                title="Aperçu YouTube"
                className="absolute inset-0 h-full w-full"
                allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          </div>
        )}

        {(isAnalyzing || displayedAnalysis) && (
          <Alert>
            <Info className="h-4 w-4" />
            <AlertTitle>{isAnalyzing ? "Analyse détaillée de l'URL..." : displayedAnalysis?.title ?? "URL analysée"}</AlertTitle>
            {displayedAnalysis && (
              <AlertDescription>
                {displayedAnalysis.type === "playlist" ? `Playlist${displayedAnalysis.itemCount ? ` · ${displayedAnalysis.itemCount} éléments` : ""}` : "Vidéo"}
                {formatDuration(displayedAnalysis.durationSeconds) ? ` · ${formatDuration(displayedAnalysis.durationSeconds)}` : ""}
              </AlertDescription>
            )}
          </Alert>
        )}

        {hasPlaylist && (
          <Alert className="border-primary/40 bg-primary/10">
            <Octagon className="h-4 w-4" />
            <AlertTitle>Playlist détectée</AlertTitle>
            <AlertDescription>
              Cette URL contient une playlist. Le téléchargement peut récupérer plusieurs pistes. Tu peux l'arrêter à tout moment avec le bouton Stopper.
            </AlertDescription>
          </Alert>
        )}

        {hasPlaylist && (
          <FormField
            control={form.control}
            name="playlistMode"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Comportement playlist</FormLabel>
                <FormControl>
                  <RadioGroup onValueChange={field.onChange} value={field.value} className="grid gap-3 md:grid-cols-2">
                    <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-secondary/35 p-4 transition-colors hover:bg-secondary/70">
                      <RadioGroupItem value="video" className="mt-1" />
                      <span>
                        <span className="block font-semibold">Vidéo seule</span>
                        <span className="text-xs text-muted-foreground">Ignore la playlist et limite le téléchargement à l'élément courant.</span>
                      </span>
                    </label>
                    <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-secondary/35 p-4 transition-colors hover:bg-secondary/70">
                      <RadioGroupItem value="playlist" className="mt-1" />
                      <span>
                        <span className="block font-semibold">Playlist entière</span>
                        <span className="text-xs text-muted-foreground">Télécharge tous les éléments disponibles dans la playlist.</span>
                      </span>
                    </label>
                  </RadioGroup>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        )}

        <FormField
          control={form.control}
          name="format"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Format audio</FormLabel>
              <FormControl>
                <RadioGroup onValueChange={field.onChange} value={field.value} className="grid gap-3 md:grid-cols-3">
                  {formatOptions.map((option) => (
                    <label key={option.value} className="flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-secondary/35 p-4 transition-colors hover:bg-secondary/70">
                      <RadioGroupItem value={option.value} className="mt-1" />
                      <span>
                        <span className="block font-semibold">{option.label}</span>
                        <span className="text-xs text-muted-foreground">{option.description}</span>
                      </span>
                    </label>
                  ))}
                </RadioGroup>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="outputDirectory"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Dossier de sortie</FormLabel>
              <div className="flex gap-3">
                <FormControl>
                  <Input readOnly disabled={isDownloading} {...field} />
                </FormControl>
                <Button type="button" variant="secondary" onClick={handleChooseDirectory} disabled={isDownloading}>
                  <FolderOpen className="mr-2 h-4 w-4" />
                  Choisir
                </Button>
              </div>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="forceRedownload"
          render={({ field }) => (
            <FormItem>
              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-secondary/35 p-4 transition-colors hover:bg-secondary/70">
                <input
                  type="checkbox"
                  checked={field.value}
                  onChange={(event) => field.onChange(event.target.checked)}
                  disabled={isDownloading}
                  className="mt-1 h-4 w-4 accent-primary"
                />
                <span>
                  <span className="block font-semibold">Re-télécharger même si déjà pris</span>
                  <span className="text-xs text-muted-foreground">
                    Ignore l'archive du dossier (qui mémorise les vidéos déjà téléchargées) et écrase les fichiers existants.
                  </span>
                </span>
              </label>
            </FormItem>
          )}
        />

        {isDownloading && (
          <div className="space-y-2 rounded-xl border border-border bg-secondary/25 p-4">
            <div className="flex items-center justify-between text-sm text-muted-foreground">
              <span>{playlistCount && playlistCount > 1 ? `Playlist · piste ${playlistIndex ?? 1}/${playlistCount}` : "Conversion audio en cours"}</span>
              <span>{Math.round(globalProgress)}%</span>
            </div>
            <Progress value={globalProgress} />
            {playlistCount && playlistCount > 1 && (
              <p className="text-xs text-muted-foreground">Piste en cours : {Math.round(progress)}%</p>
            )}
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
          <Button type="submit" size="lg" disabled={isDownloading} className="w-full gap-2">
            {isDownloading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            {isDownloading ? "Téléchargement..." : hasPlaylist ? "Télécharger la playlist" : "Télécharger l'audio"}
          </Button>

          {isDownloading && (
            <Button type="button" size="lg" variant="destructive" onClick={handleCancel} disabled={isCancelling} className="gap-2">
              {isCancelling ? <Loader2 className="h-4 w-4 animate-spin" /> : <StopCircle className="h-4 w-4" />}
              {isCancelling ? "Arrêt..." : "Stopper"}
            </Button>
          )}
        </div>

        <p className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
          <Music2 className="h-3.5 w-3.5" />
          Dépose une URL dans la fenêtre ou colle-la directement. Les doublons sont évités via l'archive locale du dossier choisi.
        </p>

        {lastOutputDirectory && (
          <Button type="button" variant="outline" className="w-full" onClick={handleOpenOutputDirectory}>
            <ExternalLink className="mr-2 h-4 w-4" />
            Ouvrir le dossier de sortie
          </Button>
        )}
      </form>
    </Form>
  );
};
