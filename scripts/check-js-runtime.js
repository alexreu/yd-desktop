// yt-dlp runs YouTube's JavaScript with the app's own Electron binary acting as Node.
// Check, with the bundled tools, that yt-dlp accepts it on this platform.
const { spawnSync } = require("child_process");
const { join } = require("path");
const electron = require("electron");

const directory = join(__dirname, "..", "resources", "tools", `${process.platform}-${process.arch}`);
const python = join(directory, "python", ...(process.platform === "win32" ? ["python.exe"] : ["bin", "python3"]));

const { stdout, stderr } = spawnSync(
  python,
  ["-B", join(directory, "yt-dlp.pyz"), "--verbose", "--js-runtimes", `node:${electron}`],
  { encoding: "utf8", timeout: 120000, env: { ...process.env, ELECTRON_RUN_AS_NODE: "1" } },
);

const runtimes = `${stdout}${stderr}`.match(/JS runtimes: .*/)?.[0] ?? "JS runtimes: not reported";
console.log(`[verify] ${runtimes}`);
if (!/node-\d+\.\d+\.\d+/.test(runtimes) || /unsupported/i.test(runtimes)) process.exitCode = 1;
