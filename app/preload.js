const os = require("os");
const { exec, spawn } = require("node:child_process");

window.addEventListener('DOMContentLoaded', () => {
    const replaceText = (selector, text) => {
      const element = document.getElementById(selector)
      if (element) element.innerText = text
    }
  
    for (const dependency of ['chrome', 'node', 'electron']) {
      replaceText(`${dependency}-version`, process.versions[dependency])
    }

     document.getElementById("downloadButton").addEventListener("click", () => {
        const downloadUrl = document.getElementById("downloadUrl").value;
        const user = os.userInfo().username;

        console.log(user);

        spawn("cmd.exe")
     })
})