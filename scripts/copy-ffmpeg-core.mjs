import { cp, mkdir } from "node:fs/promises";

const source = "node_modules/@ffmpeg/core/dist/esm";
const destination = "public/ffmpeg";

await mkdir(destination, { recursive: true });

for (const file of [
  "ffmpeg-core.js",
  "ffmpeg-core.wasm",
]) {
  await cp(`${source}/${file}`, `${destination}/${file}`);
}

console.log("FFmpeg core copied successfully.");