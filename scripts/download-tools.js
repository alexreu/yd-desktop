const { createWriteStream, existsSync, readFileSync } = require("fs");
const { chmod, copyFile, mkdir, mkdtemp, rm, writeFile } = require("fs/promises");
const { get } = require("https");
const { tmpdir } = require("os");
const { basename, join } = require("path");
const { execFileSync } = require("child_process");

const currentPlatformKey = () => `${process.platform}-${process.arch === "arm64" ? "arm64" : "x64"}`;
const executableName = (name, targetKey) => (targetKey.startsWith("win32") ? `${name}.exe` : name);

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

const downloadFile = async (url, outputPath) => {
  await mkdir(join(outputPath, ".."), { recursive: true });
  const stream = await request(url);
  await new Promise((resolve, reject) => {
    const file = createWriteStream(outputPath);
    stream.pipe(file);
    file.on("finish", () => file.close(resolve));
    file.on("error", reject);
  });
};

const findAsset = (release, predicates) => {
  const asset = release.assets.find((candidate) => predicates.every((predicate) => predicate(candidate)));
  if (!asset) throw new Error(`No matching asset found in ${release.tag_name}`);
  return asset;
};

const getYtDlpDownload = async (targetKey) => {
  const release = await getJson("https://api.github.com/repos/yt-dlp/yt-dlp/releases/latest");
  const assetName = targetKey.startsWith("win32") ? "yt-dlp.exe" : targetKey.startsWith("darwin") ? "yt-dlp_macos" : "yt-dlp_linux";
  const asset = findAsset(release, [(candidate) => candidate.name === assetName]);
  return { name: "yt-dlp", version: release.tag_name, url: asset.browser_download_url, archive: false, executable: executableName("yt-dlp", targetKey) };
};

// Generic python zipapp launcher, run through the bundled standalone Python.
// Starts in ~1s versus ~25s for the PyInstaller standalone binary on macOS.
const getYtDlpZipappUrl = async () => {
  const release = await getJson("https://api.github.com/repos/yt-dlp/yt-dlp/releases/latest");
  const asset = release.assets.find((candidate) => candidate.name === "yt-dlp");
  return asset ? asset.browser_download_url : null;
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

const getFfmpegDownload = async (targetKey) => {
  if (targetKey.startsWith("darwin")) {
    return { name: "ffmpeg", version: "evermeet-stable", url: "https://evermeet.cx/ffmpeg/getrelease/zip", archive: true, executable: executableName("ffmpeg", targetKey), hint: "ffmpeg" };
  }
  const release = await getJson("https://api.github.com/repos/BtbN/FFmpeg-Builds/releases/latest");
  const asset = targetKey.startsWith("win32")
    ? findAsset(release, [(candidate) => candidate.name.includes("win64"), (candidate) => candidate.name.includes("gpl"), (candidate) => candidate.name.endsWith(".zip")])
    : findAsset(release, [(candidate) => candidate.name.includes("linux64"), (candidate) => candidate.name.includes("gpl"), (candidate) => candidate.name.endsWith(".tar.xz")]);
  return { name: "ffmpeg", version: release.tag_name, url: asset.browser_download_url, archive: true, executable: executableName("ffmpeg", targetKey), hint: executableName("ffmpeg", targetKey) };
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
  const downloadedFileName = download.archive
    ? `${download.name}.${download.url.includes("zip") ? "zip" : "tar.xz"}`
    : basename(download.url.split("?")[0]) || download.executable;
  const downloadedPath = join(tempDirectory, downloadedFileName);

  try {
    console.log(`Downloading ${download.name} ${download.version}...`);
    await downloadFile(download.url, downloadedPath);
    const sourcePath = download.archive
      ? (() => {
          const extractDirectory = join(tempDirectory, "extract");
          extractArchive(downloadedPath, extractDirectory);
          return findExecutable(extractDirectory, download.hint);
        })()
      : downloadedPath;

    await copyFile(sourcePath, destinationPath);
    if (process.platform !== "win32") await chmod(destinationPath, 0o755);
    manifest.tools[download.name] = { version: download.version, executable: download.executable };
  } finally {
    await rm(tempDirectory, { recursive: true, force: true });
  }
};

const main = async () => {
  const targetKeys = process.argv.slice(2).filter((value) => value !== "--");
  const targets = targetKeys.length > 0 ? targetKeys : [currentPlatformKey()];

  for (const targetKey of targets) {
    const targetDirectory = join(__dirname, "..", "resources", "tools", targetKey);
    const manifest = { tools: {} };
    await installTool(await getYtDlpDownload(targetKey), targetDirectory, manifest);
    await installTool(await getFfmpegDownload(targetKey), targetDirectory, manifest);

    const zipappUrl = await getYtDlpZipappUrl();
    if (zipappUrl) {
      console.log("Downloading yt-dlp zipapp (fast python launcher)...");
      await downloadFile(zipappUrl, join(targetDirectory, "yt-dlp.pyz"));
    }

    const pythonDownload = await getPythonDownload(targetKey);
    if (pythonDownload) {
      await installPython(pythonDownload, targetDirectory);
    }

    await writeFile(join(targetDirectory, "manifest.json"), JSON.stringify(manifest, null, 2));
    console.log(`Tools installed in ${targetDirectory}`);
  }
};

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
