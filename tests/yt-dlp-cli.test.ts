import assert from "node:assert/strict";
import { test } from "node:test";
import { buildYtDlpArgs, describeError, emptySummary, readLine, readPercent } from "../electron/main/services/yt-dlp-cli.ts";
import type { DownloadAudioInput } from "../electron/shared/types.ts";

const input: DownloadAudioInput = {
  url: "https://www.youtube.com/watch?v=abc",
  format: "m4a",
  outputDirectory: "/music",
  playlistMode: "video",
  forceRedownload: false,
};
const paths = { ffmpeg: "/tools/ffmpeg", temporary: "/music/tmp", jsRuntime: "/Apps/My App" };

const argsFor = (overrides: Partial<DownloadAudioInput>) => buildYtDlpArgs({ ...input, ...overrides }, paths);
const valueOf = (args: string[], option: string) => args[args.indexOf(option) + 1];

test("takes the native M4A track, and the best track for formats that need a conversion", () => {
  const best = "bestaudio[audio_channels<=?2]/bestaudio/best";
  assert.equal(valueOf(argsFor({ format: "m4a" }), "-f"), `bestaudio[audio_channels<=?2][ext=m4a]/${best}`);
  assert.equal(valueOf(argsFor({ format: "mp3" }), "-f"), best);
  assert.equal(valueOf(argsFor({ format: "wav" }), "-f"), best);
});

test("works outside the output folder, where a conversion could delete existing tracks", () => {
  const args = argsFor({});
  assert.ok(args.includes("home:/music"));
  assert.ok(args.includes("temp:/music/tmp"));
});

test("gives yt-dlp its JavaScript runtime", () => {
  assert.equal(valueOf(argsFor({}), "--js-runtimes"), "node:/Apps/My App");
});

test("uses the archive, except when forcing a new download", () => {
  assert.ok(argsFor({}).includes("--download-archive"));
  assert.ok(!argsFor({ forceRedownload: true }).includes("--download-archive"));
  assert.ok(argsFor({ forceRedownload: true }).includes("--force-overwrites"));
});

test("counts tracks of a partly failed playlist, converted or not", () => {
  const summary = [
    "[download] Downloading item 1 of 4",
    "[ExtractAudio] Destination: /music/a.mp3",
    "[yd-done] a",
    "[download] Downloading item 2 of 4",
    "[ExtractAudio] Not converting audio /music/b.m4a; file is already in target format m4a",
    "[yd-done] b",
    "[download] Downloading item 3 of 4",
    "[download] c: has already been recorded in the archive",
    "[download] Downloading item 4 of 4",
    "ERROR: [youtube] d: Private video. Sign in if you've been granted access to this video",
  ].reduce(readLine, emptySummary);

  assert.equal(summary.downloadedCount, 2);
  assert.equal(summary.skippedCount, 1);
  assert.equal(summary.errors.length, 1);
  assert.deepEqual([summary.playlistIndex, summary.playlistCount], [4, 4]);
});

test("reads the progress of a track", () => {
  assert.equal(readPercent("[download]  42.5% of   10.00MiB at    1.00MiB/s ETA 00:05"), 42.5);
  assert.equal(readPercent("[download] Destination: /music/100%.webm"), null);
});

test("explains the usual failures in plain French", () => {
  const cases: Array<[string, RegExp]> = [
    ["ERROR: [youtube] a: This video is unavailable", /n'est pas disponible\.$/],
    ["ERROR: [youtube] a: Video unavailable. The uploader has not made this video available in your country", /ton pays/],
    ["ERROR: [youtube] a: Video unavailable. This video contains content from X, who has blocked it on copyright grounds", /droits d'auteur/],
    ["ERROR: [youtube] a: Private video. Sign in if you've been granted access to this video", /privée/],
    ["ERROR: [youtube] a: Sign in to confirm your age. This video may be inappropriate for some users.", /adultes/],
    ["ERROR: [youtube] a: Sign in to confirm you’re not a bot. Use --cookies", /robot/],
    ["ERROR: unable to download video data: HTTP Error 403: Forbidden", /refusé/],
    ["ERROR: [youtube] a: Unable to download webpage: [Errno 8] nodename nor servname provided (Failed to resolve 'www.youtube.com')", /connexion/i],
    ["ERROR: Postprocessing: audio conversion failed", /conversion/],
  ];
  for (const [error, expected] of cases) assert.match(describeError(error), expected);
});

test("keeps the original text of an unknown failure, without its prefix", () => {
  assert.equal(describeError("ERROR: [youtube] dQw4w9WgXcQ: Something new happened"), "Something new happened");
});
