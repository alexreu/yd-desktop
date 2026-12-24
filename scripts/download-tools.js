const { createHash } = require("crypto");
const { createWriteStream, existsSync, readFileSync } = require("fs");
const { chmod, copyFile, mkdir, mkdtemp, rm, writeFile } = require("fs/promises");
const { get } = require("https");
const { tmpdir } = require("os");
const { join } = require("path");
const { execFileSync } = require("child_process");
// TypeScript loaded as is: needs Node 22.18+ (built-in type stripping).
const {
  YT_DLP_ZIPAPP_NAME,
  latestReleaseUrl,
  resolveToolDownload,
  resolveYtDlpZipapp,
} = require("../electron/shared/tool-releases.ts");

const currentPlatformKey = () => `${process.platform}-${process.arch === "arm64" ? "arm64" : "x64"}`;

const githubToken = process.env.GH_TOKEN || process.env.GITHUB_TOKEN;

const getJson = (url) =>
  new Promise((resolve, reject) => {
    const headers = {
      Accept: "application/vnd.github+json",
      "User-Agent": "YD-Desktop-App",
    };
    // Authenticate when a token is available (CI) to lift the 60 req/h
    // unauthenticated rate limit that makes release builds flaky.
    if (githubToken) headers.Authorization = `Bearer ${githubToken}`;

    get(url, { headers }, (response) => {
      let data = "";
      response.on("data", (chunk) => {
        data += chunk;
      });
      response.on("end", () => {
        try {
          const parsed = JSON.parse(data);
          if ((response.statusCode || 500) >= 400) {
            reject(new Error(`GitHub API ${response.statusCode} for ${url}: ${parsed.message || data}`));
            return;
          }
          resolve(parsed);
        } catch (error) {
          reject(error);
        }
      });
    }).on("error", reject);
  });

const request = (url, redirects = 0) =>
  new Promise((resolve, reject) => {
    get(url, { headers: { "User-Agent": "YD-Desktop-App" } }, (response) => {
      const location = response.headers.location;
      if (location && [301, 302, 303, 307, 308].includes(response.statusCode || 0)) {
        if (redirects > 5) reject(new Error("Too many redirects"));
        else resolve(request(new URL(location, url).toString(), redirects + 1));
        return;
      }
      if ((response.statusCode || 500) >= 400) {
        reject(new Error(`HTTP ${response.statusCode} while downloading ${url}`));
        return;
      }
      resolve(response);
    }).on("error", reject);
  });

const downloadFile = async (url, outputPath, sha256 = null) => {
  await mkdir(join(outputPath, ".."), { recursive: true });
  const stream = await request(url);
  await new Promise((resolve, reject) => {
    const file = createWriteStream(outputPath);
    stream.pipe(file);
    file.on("finish", () => file.close(resolve));
    file.on("error", reject);
  });
  if (sha256 && createHash("sha256").update(readFileSync(outputPath)).digest("hex") !== sha256) {
    throw new Error(`Checksum mismatch for ${url}`);
  }
};

// Standalone CPython (python-build-standalone) so the app runs yt-dlp without
// requiring Python on the user's machine (Windows or macOS).
const PYTHON_TRIPLES = {
  "darwin-arm64": "aarch64-apple-darwin",
  "darwin-x64": "x86_64-apple-darwin",
  "win32-x64": "x86_64-pc-windows-msvc",
  "linux-x64": "x86_64-unknown-linux-gnu",
};

const getPythonDownload = async (targetKey) => {
  const triple = PYTHON_TRIPLES[targetKey];
  if (!triple) return null;
  const release = await getJson("https://api.github.com/repos/astral-sh/python-build-standalone/releases/latest");
  const asset = release.assets.find(
    (candidate) => candidate.name.includes(`-${triple}-install_only.tar.gz`) && candidate.name.startsWith("cpython-3.12."),
  );
  if (!asset) throw new Error(`No standalone Python found for ${targetKey}`);
  return { version: `${release.tag_name}-${asset.name}`, url: asset.browser_download_url };
};

const installPython = async (download, targetDirectory) => {
  const pythonDirectory = join(targetDirectory, "python");
  const versionFile = join(pythonDirectory, ".pbs-version");
  if (existsSync(versionFile) && readFileSync(versionFile, "utf8") === download.version) {
    return;
  }

  await rm(pythonDirectory, { recursive: true, force: true });
  const tempDirectory = await mkdtemp(join(tmpdir(), "yd-python-"));
  const archivePath = join(tempDirectory, "python.tar.gz");

  try {
    console.log(`Downloading standalone Python (${download.version})...`);
    await downloadFile(download.url, archivePath);
    await mkdir(targetDirectory, { recursive: true });
    // install_only archives extract to a top-level "python/" directory.
    execFileSync("tar", ["-xzf", archivePath, "-C", targetDirectory], { stdio: "ignore" });
    await writeFile(versionFile, download.version);
  } finally {
    await rm(tempDirectory, { recursive: true, force: true });
  }
};

const findExecutable = (directory, hint) => {
  const { readdirSync, statSync } = require("fs");
  for (const entry of readdirSync(directory)) {
    const fullPath = join(directory, entry);
    const stat = statSync(fullPath);
    if (stat.isDirectory()) {
      try {
        return findExecutable(fullPath, hint);
      } catch (_) {
        continue;
      }
    }
    if (entry === hint) return fullPath;
  }
  throw new Error(`Unable to find ${hint}`);
};

const extractArchive = (archivePath, outputDirectory) => {
  const { mkdirSync } = require("fs");
  mkdirSync(outputDirectory, { recursive: true });
  if (archivePath.endsWith(".zip")) {
    if (process.platform === "win32") {
      execFileSync("powershell", ["-NoProfile", "-Command", `Expand-Archive -Path '${archivePath}' -DestinationPath '${outputDirectory}' -Force`]);
      return;
    }
    execFileSync("unzip", ["-o", archivePath, "-d", outputDirectory], { stdio: "ignore" });
    return;
  }
  execFileSync("tar", ["-xf", archivePath, "-C", outputDirectory], { stdio: "ignore" });
};

const installTool = async (download, targetDirectory, manifest) => {
  await mkdir(targetDirectory, { recursive: true });
  const destinationPath = join(targetDirectory, download.executable);
  if (existsSync(destinationPath) && manifest.tools[download.name]?.version === download.version) return;

  const tempDirectory = await mkdtemp(join(tmpdir(), "yd-tools-"));
  const downloadedPath = join(tempDirectory, download.archive ? `archive.${download.archive}` : download.executable);

  try {
    console.log(`Downloading ${download.name} ${download.version}...`);
    await downloadFile(download.url, downloadedPath, download.sha256);
    const sourcePath = download.archive
      ? (() => {
          const extractDirectory = join(tempDirectory, "extract");
          extractArchive(downloadedPath, extractDirectory);
          return findExecutable(extractDirectory, download.executable);
        })()
      : downloadedPath;

    await copyFile(sourcePath, destinationPath);
    if (process.platform !== "win32") await chmod(destinationPath, 0o755);
    manifest.tools[download.name] = { version: download.version, executable: download.executable };
  } finally {
    await rm(tempDirectory, { recursive: true, force: true });
  }
};

const run = (command, args) => execFileSync(command, args, { encoding: "utf8", timeout: 120000 }).trim();

// Run what is about to be shipped: a binary with missing libraries must fail the build,
// not the user's downloads.
const verifyTools = (targetKey, targetDirectory, manifest) => {
  if (!targetKey.startsWith(process.platform)) {
    console.warn(`[verify] Skipped for ${targetKey}: cannot run it on ${process.platform}.`);
    return;
  }

  const ffmpeg = join(targetDirectory, manifest.tools.ffmpeg.executable);
  const python = join(targetDirectory, "python", ...(process.platform === "win32" ? ["python.exe"] : ["bin", "python3"]));

  try {
    for (const encoder of ["libmp3lame", "aac", "pcm_s16le"]) {
      run(ffmpeg, ["-v", "error", "-f", "lavfi", "-i", "sine=duration=1", "-c:a", encoder, "-f", "null", "-"]);
    }
    console.log(`[verify] ${run(ffmpeg, ["-hide_banner", "-version"]).split("\n")[0]}`);
    console.log(`[verify] yt-dlp ${run(python, ["-B", join(targetDirectory, YT_DLP_ZIPAPP_NAME), "--version"])}`);
  } catch (error) {
    // -86 (EBADARCH): Intel tools on an Apple Silicon machine without Rosetta.
    if (error.errno === -86) {
      console.warn(`[verify] Skipped for ${targetKey}: Rosetta is not installed.`);
      return;
    }
    throw error;
  }
};

const main = async () => {
  const targetKeys = process.argv.slice(2).filter((value) => value !== "--");
  const targets = targetKeys.length > 0 ? targetKeys : [currentPlatformKey()];

  for (const targetKey of targets) {
    const targetDirectory = join(__dirname, "..", "resources", "tools", targetKey);
    const manifest = { tools: {} };
    const ytDlpRelease = await getJson(latestReleaseUrl("yt-dlp"));
    const ffmpegRelease = await getJson(latestReleaseUrl("ffmpeg"));
    await installTool(resolveToolDownload("yt-dlp", targetKey, ytDlpRelease), targetDirectory, manifest);
    await installTool(resolveToolDownload("ffmpeg", targetKey, ffmpegRelease), targetDirectory, manifest);

    console.log("Downloading yt-dlp zipapp (fast python launcher)...");
    const zipapp = resolveYtDlpZipapp(ytDlpRelease);
    await downloadFile(zipapp.url, join(targetDirectory, YT_DLP_ZIPAPP_NAME), zipapp.sha256);

    const pythonDownload = await getPythonDownload(targetKey);
    if (pythonDownload) {
      await installPython(pythonDownload, targetDirectory);
    }

    await writeFile(join(targetDirectory, "manifest.json"), JSON.stringify(manifest, null, 2));
    verifyTools(targetKey, targetDirectory, manifest);
    console.log(`Tools installed in ${targetDirectory}`);
  }
};

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
