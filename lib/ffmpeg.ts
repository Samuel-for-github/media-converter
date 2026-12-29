
import { FFmpeg } from "@ffmpeg/ffmpeg";
import { fetchFile } from "@ffmpeg/util";

let ffmpeg: FFmpeg | null = null;
let loading: Promise<FFmpeg> | null = null;

export async function getFFmpeg(): Promise<FFmpeg> {
  if (ffmpeg) return ffmpeg;

  if (!loading) {
    loading = (async () => {
      const instance = new FFmpeg();

      await instance.load({
        coreURL: "/ffmpeg/ffmpeg-core.js",
        wasmURL: "/ffmpeg/ffmpeg-core.wasm",
      });

      ffmpeg = instance;
      return instance;
    })();
  }

  try {
    return await loading;
  } catch (error) {
    loading = null;
    throw error;
  }
}

function timestampToSeconds(value: string): number {
  const match = value.match(
    /(\d+):(\d+):(\d+(?:\.\d+)?)/
  );

  if (!match) return 0;

  return (
    Number(match[1]) * 3600 +
    Number(match[2]) * 60 +
    Number(match[3])
  );
}

export async function convertAviToMp4(
  file: File,
  onProgress?: (progress: number) => void,
  allowReencode = true
): Promise<Blob> {
  const engine = await getFFmpeg();

  const id = crypto.randomUUID();
  const input = `input-${id}.avi`;
  const output = `output-${id}.mp4`;

  let duration = 0;
  let fallbackProgress = 0;

  const logHandler = ({ message }: { message: string }) => {
    const durationMatch = message.match(
      /Duration:\s*(\d+:\d+:\d+(?:\.\d+)?)/
    );

    if (durationMatch) {
      duration = timestampToSeconds(durationMatch[1]);
    }

    const timeMatch = message.match(
      /time=(\d+:\d+:\d+(?:\.\d+)?)/
    );

    if (timeMatch && duration > 0) {
      const currentTime = timestampToSeconds(timeMatch[1]);

      const percentage = Math.min(
        99,
        Math.max(0, Math.round((currentTime / duration) * 100))
      );

      fallbackProgress = Math.max(fallbackProgress, percentage);
      onProgress?.(fallbackProgress);
    }
  };

  const progressHandler = ({
    progress,
  }: {
    progress: number;
  }) => {
    if (Number.isFinite(progress)) {
      const percentage = Math.min(
        99,
        Math.max(0, Math.round(progress * 100))
      );

      fallbackProgress = Math.max(
        fallbackProgress,
        percentage
      );

      onProgress?.(fallbackProgress);
    }
  };

  engine.on("log", logHandler);
  engine.on("progress", progressHandler);

  try {
    await engine.writeFile(input, await fetchFile(file));

    let exitCode = await engine.exec([
      "-i", input,
      "-map", "0:v:0",
      "-map", "0:a?",
      "-c", "copy",
      "-movflags", "+faststart",
      "-y",
      output,
    ]);

    if (exitCode !== 0) {
      await engine.deleteFile(output).catch(() => {});

      if (!allowReencode) {
        throw new Error(
          "Stream copy failed. Enable H.264/AAC re-encoding to try again."
        );
      }

      fallbackProgress = 0;
      onProgress?.(0);

      exitCode = await engine.exec([
        "-i", input,
        "-map", "0:v:0",
        "-map", "0:a?",
        "-c:v", "libx264",
        "-preset", "veryfast",
        "-crf", "18",
        "-pix_fmt", "yuv420p",
        "-c:a", "aac",
        "-b:a", "192k",
        "-movflags", "+faststart",
        "-y",
        output,
      ]);

      if (exitCode !== 0) {
        throw new Error(
          "Both stream copy and H.264/AAC conversion failed."
        );
      }
    }

    const data = await engine.readFile(output);

    if (typeof data === "string") {
      throw new Error("Could not read converted MP4 file.");
    }

    onProgress?.(100);

    return new Blob(
      [new Uint8Array(data)],
      { type: "video/mp4" }
    );
  } finally {
    engine.off("log", logHandler);
    engine.off("progress", progressHandler);

    await engine.deleteFile(input).catch(() => {});
    await engine.deleteFile(output).catch(() => {});
  }
}
