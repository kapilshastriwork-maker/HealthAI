import { copyFileSync, existsSync, mkdirSync, statSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const source = resolve(
  projectRoot,
  "node_modules/pdfjs-dist/build/pdf.worker.min.mjs",
);
const destination = resolve(projectRoot, "public/pdf.worker.min.mjs");

if (!existsSync(source)) {
  console.warn(
    "[pdf-worker] pdfjs-dist worker not found; run npm install before starting the app.",
  );
  process.exit(0);
}

mkdirSync(dirname(destination), { recursive: true });

const sourceSize = statSync(source).size;
const destinationMatches =
  existsSync(destination) && statSync(destination).size === sourceSize;

if (!destinationMatches) {
  copyFileSync(source, destination);
  console.log("[pdf-worker] Copied pdf.worker.min.mjs to public/");
} else {
  console.log("[pdf-worker] public/pdf.worker.min.mjs is up to date");
}
