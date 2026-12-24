import assert from "node:assert/strict";
import { test } from "node:test";
import {
  compareVersions,
  pickActiveInstall,
  resolveToolDownload,
  resolveYtDlpZipapp,
  tarCommand,
  type Release,
} from "../electron/shared/tool-releases.ts";

const sha = "a".repeat(64);

const release = (tag_name: string, names: string[]): Release => ({
  tag_name,
  assets: names.map((name) => ({ name, browser_download_url: `https://example.test/${name}`, digest: `sha256:${sha}` })),
});

const ffmpegRelease = release("v8.1.3-2", [
  "jellyfin-ffmpeg8_8.1.3-2-trixie_amd64.deb",
  "jellyfin-ffmpeg_8.1.3-2_portable_linux64-gpl-shared.tar.xz",
  "jellyfin-ffmpeg_8.1.3-2_portable_linux64-gpl.tar.xz",
  "jellyfin-ffmpeg_8.1.3-2_portable_linuxarm64-gpl.tar.xz",
  "jellyfin-ffmpeg_8.1.3-2_portable_mac64-gpl.tar.xz",
  "jellyfin-ffmpeg_8.1.3-2_portable_macarm64-gpl.tar.xz",
  "jellyfin-ffmpeg_8.1.3-2_portable_win64-clang-gpl-shared.zip",
  "jellyfin-ffmpeg_8.1.3-2_portable_win64-clang-gpl.zip",
  "jellyfin-ffmpeg_8.1.3-2_portable_winarm64-clang-gpl.zip",
]);

const ytDlpRelease = release("2026.12.12", ["SHA2-256SUMS", "yt-dlp", "yt-dlp.exe", "yt-dlp_linux", "yt-dlp_linux.zip", "yt-dlp_macos"]);

test("picks the self-contained ffmpeg build of each platform, never a shared one", () => {
  const picked = ["darwin-arm64", "darwin-x64", "win32-x64", "linux-x64"].map((key) => {
    const { url, archive, executable } = resolveToolDownload("ffmpeg", key, ffmpegRelease);
    return [url.split("_portable_")[1], archive, executable];
  });

  assert.deepEqual(picked, [
    ["macarm64-gpl.tar.xz", "tar.xz", "ffmpeg"],
    ["mac64-gpl.tar.xz", "tar.xz", "ffmpeg"],
    ["win64-clang-gpl.zip", "zip", "ffmpeg.exe"],
    ["linux64-gpl.tar.xz", "tar.xz", "ffmpeg"],
  ]);
});

test("fails loudly when only shared builds are published", () => {
  const sharedOnly = release("v9", ["jellyfin-ffmpeg_9.0-1_portable_win64-clang-gpl-shared.zip"]);
  assert.throws(() => resolveToolDownload("ffmpeg", "win32-x64", sharedOnly), /No asset matching/);
});

test("resolves the yt-dlp binary, its zipapp and their checksums", () => {
  assert.deepEqual(resolveToolDownload("yt-dlp", "win32-x64", ytDlpRelease), {
    name: "yt-dlp",
    version: "2026.12.12",
    url: "https://example.test/yt-dlp.exe",
    sha256: sha,
    archive: null,
    executable: "yt-dlp.exe",
  });
  assert.deepEqual(resolveYtDlpZipapp(ytDlpRelease), { url: "https://example.test/yt-dlp", sha256: sha });
});

test("rejects platforms without a build", () => {
  assert.throws(() => resolveToolDownload("ffmpeg", "linux-arm64", ffmpegRelease), /not available for linux-arm64/);
});

test("compares versions number by number", () => {
  assert.ok(compareVersions("2026.12.12", "2026.06.09") > 0);
  assert.ok(compareVersions("v8.1.10-1", "v8.1.3-2") > 0);
  assert.ok(compareVersions("2026.12.12", "2026.12.12.1") < 0);
  assert.equal(compareVersions("v8.1.3-2", "v8.1.3-2"), 0);
});

test("drops the unnamed ffmpeg versions installed by 1.0.3 in favour of the bundled one", () => {
  const bundled = { version: "v8.1.3-2", path: "/bundled" };
  for (const version of ["latest", "evermeet-stable", null]) {
    assert.equal(pickActiveInstall({ version, path: "/user" }, bundled), bundled);
  }
});

test("uses the user's tool only while it is newer than the bundled one", () => {
  const bundled = { version: "2026.12.12", path: "/bundled" };
  const newer = { version: "2027.01.05", path: "/user" };
  const older = { version: "2026.06.09", path: "/user" };
  assert.equal(pickActiveInstall(newer, bundled), newer);
  assert.equal(pickActiveInstall(older, bundled), bundled);
  assert.equal(pickActiveInstall(older, null), older);
  assert.equal(pickActiveInstall(null, null), null);
});

test("uses the tar shipped with Windows, whatever the PATH", () => {
  assert.equal(tarCommand("win32", "D:\\Windows"), "D:\\Windows\\System32\\tar.exe");
  assert.equal(tarCommand("win32"), "C:\\Windows\\System32\\tar.exe");
  assert.equal(tarCommand("darwin"), "tar");
});
