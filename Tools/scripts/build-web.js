const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..", "..");
const frontendDirectory = path.join(root, "Website", "Frontend");
const webDirectory = path.join(root, "App Mobile", "Frontend", "www");
const webFiles = [
    "index.html",
    "style.css",
    "script.js",
    "supabase-config.js",
    "manifest.json",
    "sw.js"
];

fs.rmSync(webDirectory, { recursive: true, force: true });
fs.mkdirSync(path.join(webDirectory, "assets"), { recursive: true });

for (const file of webFiles) {
    fs.copyFileSync(path.join(frontendDirectory, file), path.join(webDirectory, file));
}

for (const file of ["icon.svg", "logo-nexmeda.png", "hospital-login-bg.png"]) {
    fs.copyFileSync(
        path.join(frontendDirectory, "assets", file),
        path.join(webDirectory, "assets", file)
    );
}

console.info(`Built ${webFiles.length + 2} web assets in App Mobile/Frontend/www/.`);
