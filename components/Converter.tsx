
"use client";

import { useState } from "react";
import JSZip from "jszip";

import FileUploader from "./FileUploader";
import ConversionQueue, {
  QueueItem,
} from "./ConversionQueue";

import { convertAviToMp4 } from "@/lib/ffmpeg";

import {
  getOutputName,
  isAviFile,
} from "@/lib/file-utils";

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.href = url;
  link.download = filename;

  document.body.appendChild(link);
  link.click();
  link.remove();

  // Release browser object URL after download starts.
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 60_000);
}

export default function Converter() {
  const [items, setItems] = useState<QueueItem[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);

  // Enable automatic H.264/AAC fallback.
  const [allowReencode, setAllowReencode] = useState(true);

  const [message, setMessage] = useState("");

  // Add multiple AVI files.
  function addFiles(files: File[]) {
    const validFiles = files.filter(isAviFile);
    const invalidCount = files.length - validFiles.length;

    const newItems: QueueItem[] = validFiles.map((file) => ({
      id: crypto.randomUUID(),
      file,
      status: "waiting",
      progress: 0,
    }));

    setItems((previous) => [...previous, ...newItems]);

    if (invalidCount > 0) {
      setMessage(
        `${invalidCount} non-AVI file(s) were ignored.`
      );
    } else {
      setMessage("");
    }
  }

  // Remove a file from queue.
  function removeFile(id: string) {
    if (isProcessing) return;

    setItems((previous) =>
      previous.filter((item) => item.id !== id)
    );
  }

  // Clear entire queue.
  function clearQueue() {
    if (isProcessing) return;

    setItems([]);
    setMessage("");
  }

  // Convert all waiting and failed files sequentially.
  async function startConversion() {
    if (isProcessing) return;

    const pending = items.filter(
      (item) =>
        item.status === "waiting" ||
        item.status === "error"
    );

    if (pending.length === 0) return;

    setIsProcessing(true);
    setMessage("");

    try {
      for (const item of pending) {
        setItems((previous) =>
          previous.map((current) =>
            current.id === item.id
              ? {
                  ...current,
                  status: "converting",
                  progress: 0,
                  error: undefined,
                }
              : current
          )
        );

        try {
          const output = await convertAviToMp4(
            item.file,

            // Individual progress update.
            (progress) => {
              setItems((previous) =>
                previous.map((current) =>
                  current.id === item.id
                    ? {
                        ...current,
                        progress,
                      }
                    : current
                )
              );
            },

            // H.264/AAC fallback setting.
            allowReencode
          );

          setItems((previous) =>
            previous.map((current) =>
              current.id === item.id
                ? {
                    ...current,
                    status: "completed",
                    progress: 100,
                    output,
                    downloaded: false,
                    error: undefined,
                  }
                : current
            )
          );
        } catch (error) {
          const errorMessage =
            error instanceof Error
              ? error.message
              : "Unknown conversion error.";

          setItems((previous) =>
            previous.map((current) =>
              current.id === item.id
                ? {
                    ...current,
                    status: "error",
                    progress: 0,
                    error: errorMessage,
                  }
                : current
            )
          );
        }
      }
    } finally {
      setIsProcessing(false);
    }
  }

  // Download one MP4 and release its output reference.
  function downloadSingle(item: QueueItem) {
    if (!item.output) return;

    downloadBlob(
      item.output,
      getOutputName(item.file.name)
    );

    setItems((previous) =>
      previous.map((current) =>
        current.id === item.id
          ? {
              ...current,
              output: undefined,
              downloaded: true,
            }
          : current
      )
    );
  }

  // Package available MP4 files into one ZIP.
  async function downloadAll() {
    if (isProcessing) return;

    const completed = items.filter(
      (item) =>
        item.status === "completed" &&
        item.output
    );

    if (completed.length === 0) return;

    try {
      const zip = new JSZip();

      completed.forEach((item, index) => {
        const filename =
          `${String(index + 1).padStart(3, "0")}_` +
          getOutputName(item.file.name);

        zip.file(filename, item.output!);
      });

      const archive = await zip.generateAsync({
        type: "blob",
        compression: "STORE",
      });

      downloadBlob(
        archive,
        "converted-videos.zip"
      );

      // Release individual output references.
      setItems((previous) =>
        previous.map((item) =>
          item.output
            ? {
                ...item,
                output: undefined,
                downloaded: true,
              }
            : item
        )
      );
    } catch (error) {
      console.error("ZIP generation failed:", error);

      setMessage(
        "Could not create ZIP file. Try downloading the videos individually."
      );
    }
  }

  return (
    <main className="mx-auto max-w-3xl px-5 py-12">

      {/* Page heading */}
      <div className="mb-8 text-center">
        <h1 className="text-3xl font-bold">
          AVI to MP4 Converter
        </h1>

        <p className="mt-2 text-gray-500">
          Convert multiple AVI videos directly in your browser.
        </p>
      </div>

      {/* Bulk uploader */}
      <FileUploader
        onFiles={addFiles}
        disabled={isProcessing}
      />

      {/* Validation and ZIP error messages */}
      {message && (
        <p className="mt-3 text-sm text-orange-600">
          {message}
        </p>
      )}

      {/* Re-encoding option */}
      <div className="mt-5 rounded-xl border p-4">
        <label className="flex cursor-pointer items-start gap-3">
          <input
            type="checkbox"
            checked={allowReencode}
            disabled={isProcessing}
            onChange={(event) =>
              setAllowReencode(event.target.checked)
            }
            className="mt-1 h-4 w-4"
          />

          <div>
            <p className="text-sm font-medium">
              Automatically re-encode incompatible AVI files
            </p>

            <p className="mt-1 text-xs text-gray-500">
              Uses H.264 video and AAC audio if lossless
              stream copying fails. Re-encoding can take
              longer and may change quality.
            </p>
          </div>
        </label>
      </div>

      {/* Conversion queue */}
      <ConversionQueue
        items={items}
        isProcessing={isProcessing}
        onRemove={removeFile}
        onClear={clearQueue}
        onStart={startConversion}
        onDownload={downloadSingle}
        onDownloadAll={downloadAll}
      />

      {/* Privacy information */}
      <p className="mt-8 text-center text-xs text-gray-400">
        Videos are processed locally in your browser.
        They are not uploaded to a conversion server.
      </p>
    </main>
  );
}
