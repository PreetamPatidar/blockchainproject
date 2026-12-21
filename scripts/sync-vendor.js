/**
 * Copies the exact pinned ethers.js v6.13.5 UMD browser bundle from node_modules
 * into frontend/vendor/ so the static web app works offline, locally, and on Vercel
 * without depending on external CDNs.
 */
const fs = require("fs");
const path = require("path");

const rootDir = path.resolve(__dirname, "..");
const src = path.join(rootDir, "node_modules", "ethers", "dist", "ethers.umd.min.js");
const destDir = path.join(rootDir, "frontend", "vendor");
const dest = path.join(destDir, "ethers.umd.min.js");

if (!fs.existsSync(src)) {
  console.error("ERROR: Could not find ethers.umd.min.js at:", src);
  console.error("Run 'npm install' first.");
  process.exit(1);
}

fs.mkdirSync(destDir, { recursive: true });
fs.copyFileSync(src, dest);

const pkg = JSON.parse(
  fs.readFileSync(path.join(rootDir, "node_modules", "ethers", "package.json"), "utf8")
);
const sizeKB = (fs.statSync(dest).size / 1024).toFixed(1);
console.log(`Synced ethers v${pkg.version} UMD bundle (${sizeKB} KB) -> frontend/vendor/ethers.umd.min.js`);

