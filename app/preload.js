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
        const username = os.userInfo().username;

        console.log(username);

        exec("cd C:\/users\/"+username+"\/Music/download", (error, stdout, stderr) => {
            if (error) {
                console.log(`[ERROR] openCashDrawer: ${error.message}`);
                return;
            }
            
            if (stderr) {
                console.log(`[STDERROR] openCashDrawer: ${stderr}`);
                return;
            }
        
            console.log(`openCashDrawer: ${stdout}`); // Output response from the terminal
            });
     })
})