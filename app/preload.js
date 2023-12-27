const os = require("os");
const fs = require("fs");

const { exec, spawn } = require("node:child_process");
const { ipcRenderer } = require("electron");

const initDownloadDirectory = async (
  downloadDirectoryPath,
  configDirectoryPath,
  archiveFilePath,
  executableFilePath,
  executableDownloadUrl,
  checkDownloadDirectory
) => {
  if (!fs.existsSync(downloadDirectoryPath)) {
    fs.mkdirSync(downloadDirectoryPath);
  }

  if (!fs.existsSync(configDirectoryPath)) {
    fs.mkdirSync(configDirectoryPath);
  }

  await fs.stat(archiveFilePath, (err, stat) => {
    if (err) {
      fs.openSync(archiveFilePath, "w");
    }
  });

  await fs.stat(executableFilePath, (err, stat) => {
    if (err) {
      ipcRenderer.send("download", {
        url: executableDownloadUrl,
        properties: {
          directory: configDirectoryPath,
        },
      });
    }
  });

  ipcRenderer.on("download complete", (e, file) => {
    checkDownloadDirectory(archiveFilePath, executableFilePath);
  });
};

const checkDownloadDirectory = (archivePath, executablePath) => {
  const hasArchive = fs.existsSync(archivePath);
  const hasDownloaderExecutable = fs.existsSync(executablePath);

  if (hasArchive) {
    const element = document.getElementById("archiveFileStatus");
    element.classList.remove("text-red-600");
    element.classList.add("text-green-600");
    element.innerText = "Ok";
  }

  if (hasDownloaderExecutable) {
    const element = document.getElementById("executableFileStatus");
    element.classList.remove("text-red-600");
    element.classList.add("text-green-600");
    element.innerText = "Ok";
  }

  if (!hasArchive && !hasDownloaderExecutable) {
    document.getElementById("downloadButton").classList.add("hidden");
  }

  if (hasArchive && hasDownloaderExecutable) {
    document.getElementById("initDirectoryButton").classList.add("hidden");
    document.getElementById("downloadButton").classList.remove("hidden");
  }
};

window.addEventListener("DOMContentLoaded", () => {
  const username = os.userInfo().username;
  const downloadDirectoryPath = `C:\\users\\${username}\\Music\\download`;
  const configDirectoryPath = `C:\\users\\${username}\\Music\\download\\config`;
  const archiveFile = "archive.txt";
  const downloaderExecutable = "yt-dlp.exe";
  const archiveFilePath = `${configDirectoryPath}/${archiveFile}`;
  const executableFilePath = `${configDirectoryPath}/${downloaderExecutable}`;
  const ydDownloadUrl =
    "https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp.exe";

  checkDownloadDirectory(archiveFilePath, executableFilePath);

  document
    .getElementById("initDirectoryButton")
    .addEventListener("click", (e) => {
      const loader = document.getElementById("initButtonLoader");

      e.target.setAttribute("disabled", "");
      loader.classList.remove("hidden");

      initDownloadDirectory(
        downloadDirectoryPath,
        configDirectoryPath,
        archiveFilePath,
        executableFilePath,
        ydDownloadUrl,
        checkDownloadDirectory
      );
    });

  document.getElementById("downloadButton").addEventListener("click", (e) => {
    const downloadUrl = document.getElementById("downloadUrl").value;
    const audioFormat = document.querySelector(
      "input[name=format]:checked"
    ).value;
    const downloadCommand = `config\\yt-dlp.exe --verbose --download-archive config/archive.txt --mark-watched --ignore-error -x --audio-quality 0 --ffmpeg-location C:/Users/${username}/AppData/Local/Microsoft/WinGet/Packages/Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe/ffmpeg-6.1-full_build/bin --audio-format ${audioFormat} "${downloadUrl}"`;
    const outputElement = document.getElementById("terminalOutputContent");
    const downloadButtonLoader = document.getElementById(
      "downloadButtonLoader"
    );

    outputElement.innerHTML = "";
    e.target.setAttribute("disabled", "");
    downloadButtonLoader.classList.remove("hidden");

    const dl = exec(`cd ${downloadDirectoryPath} & ${downloadCommand}`);

    dl.stderr.on("data", (data) => {
      outputElement.innerHTML += `${data.toString()} <br />`;
    });

    dl.stdout.on("data", (data) => {
      outputElement.scrollIntoView(false);
      outputElement.innerHTML += `${data.toString()} <br />`;
    });

    dl.on("exit", (code) => {
      outputElement.innerHTML += `Process exited with code : ${code.toString()} <br />`;
      downloadButtonLoader.classList.add("hidden");
      e.target.removeAttribute("disabled");
    });
  });
});
