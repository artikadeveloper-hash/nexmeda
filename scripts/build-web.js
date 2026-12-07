const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const webDirectory = path.join(root, "www");
const webFiles = [
    "index.html",
    "style.css",
    "script.js",
    "supabase-config.js",
    "manifest.json",
    "sw.js",
    "icon.svg",
    "logo-nexmeda.png"
];

fs.rmSync(webDirectory, { recursive: true, force: true });
fs.mkdirSync(webDirectory, { recursive: true });

for (const file of webFiles) {
    fs.copyFileSync(path.join(root, file), path.join(webDirectory, file));
}

console.info(`Built ${webFiles.length} web assets in www/.`);
