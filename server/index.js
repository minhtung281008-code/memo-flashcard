import dotenv from "dotenv";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createApp } from "./app.js";
import { createGeminiService } from "./gemini.js";

dotenv.config({ override: true });

const here = path.dirname(fileURLToPath(import.meta.url));
const builtFrontend = path.resolve(here, "../dist");
const staticDirectory = existsSync(path.join(builtFrontend, "index.html")) ? builtFrontend : undefined;
const port = Number(process.env.PORT || 3001);
const host = process.env.HOST || "127.0.0.1";

const app = createApp({
  ...createGeminiService(),
  staticDirectory,
});

app.listen(port, host, () => {
  console.log(`Memo API listening at http://${host}:${port}`);
});
