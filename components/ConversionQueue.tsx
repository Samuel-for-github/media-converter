
"use client";

import { formatFileSize } from "@/lib/file-utils";

export type QueueStatus =
  | "waiting"
  | "converting"
  | "completed"
  | "error";

export interface QueueItem {
  id: string;
  file: File;
  status: QueueStatus;
  progress: number;
  error?: string;
  output?: Blob;
  downloaded?: boolean;
}

interface ConversionQueueProps {
  items: QueueItem[];
  isProcessing: boolean;
  onRemove: (id: string) => void;
  onClear: () => void;
  onStart: () => void;
  onDownload: (item: QueueItem) => void;
  onDownloadAll: () => void;
}

export default function ConversionQueue({
  items,
  isProcessing,
  onRemove,
  onClear,
  onStart,
  onDownload,
  onDownloadAll,
}: ConversionQueueProps) {
  const total = items.length;

  const completed = items.filter(
    (item) => item.status === "completed"
  ).length;

  const failed = items.filter(
    (item) => item.status === "error"
  ).length;

  const waiting = items.filter(
    (item) => item.status === "waiting"
  ).length;

  const availableDownloads = items.filter(
    (item) => item.status === "completed" && item.output
  ).length;

  const overallProgress =
    total === 0
      ? 0
      : Math.round(
          items.reduce((sum, item) => {
            if (item.status === "completed") return sum + 100;
            if (item.status === "converting") {
              return sum + item.progress;
            }
            return sum;
          }, 0) / total
        );

  function statusLabel(item: QueueItem) {
    if (item.status === "completed" && item.downloaded) {
      return "Downloaded";
    }

    switch (item.status) {
      case "waiting":
        return "Waiting";
      case "converting":
        return "Converting";
      case "completed":
        return "Completed";
      case "error":
        return "Failed";
    }
  }

  if (total === 0) {
    return (
      <div className="mt-6 rounded-xl border p-8 text-center text-gray-500">
        No videos added yet.
      </div>
    );
  }

  return (
    <section className="mt-8">
      {/* Queue header */}
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold">
          Conversion queue ({total})
        </h2>

        <button
          onClick={onClear}
          disabled={isProcessing}
          className="text-sm text-red-600 disabled:opacity-40"
        >
          Clear queue
        </button>
      </div>

      {/* File list */}
      <div className="mt-4 space-y-3">
        {items.map((item) => (
          <div
            key={item.id}
            className="rounded-xl border p-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">
                  {item.file.name}
                </p>

                <p className="text-xs text-gray-500">
                  {formatFileSize(item.file.size)}
                </p>
              </div>

              <span
                className={`shrink-0 text-sm ${
                  item.status === "error"
                    ? "text-red-600"
                    : item.status === "completed"
                      ? "text-green-600"
                      : item.status === "converting"
                        ? "text-blue-600"
                        : "text-gray-500"
                }`}
              >
                {statusLabel(item)}
              </span>
            </div>

            {/* Individual progress */}
            {item.status === "converting" && (
              <div className="mt-3">
                <div className="h-2 overflow-hidden rounded bg-gray-200">
                  <div
                    className="h-full bg-blue-600 transition-all duration-300"
                    style={{
                      width: `${Math.min(
                        100,
                        Math.max(0, item.progress)
                      )}%`,
                    }}
                  />
                </div>

                <p className="mt-1 text-xs text-gray-500">
                  {item.progress}% completed
                </p>
              </div>
            )}

            {/* Error message */}
            {item.status === "error" && (
              <p className="mt-2 break-words text-sm text-red-600">
                {item.error || "Conversion failed."}
              </p>
            )}

            {/* Download and remove actions */}
            <div className="mt-3 flex justify-end gap-3">
              {item.status === "completed" && item.output && (
                <button
                  onClick={() => onDownload(item)}
                  className="text-sm font-medium text-blue-600 hover:text-blue-800"
                >
                  Download MP4
                </button>
              )}

              {item.status === "completed" &&
                !item.output && (
                  <span className="text-xs text-gray-500">
                    Output released from memory
                  </span>
                )}

              {item.status !== "converting" && (
                <button
                  onClick={() => onRemove(item.id)}
                  disabled={isProcessing}
                  className="text-sm text-red-500 disabled:opacity-40"
                >
                  Remove
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Overall progress */}
      <div className="mt-5 rounded-xl bg-gray-50 p-4">
        <div className="flex justify-between text-sm">
          <span>Overall progress</span>
          <span className="font-medium">
            {overallProgress}%
          </span>
        </div>

        <div className="mt-2 h-2 overflow-hidden rounded bg-gray-200">
          <div
            className="h-full bg-blue-600 transition-all duration-300"
            style={{ width: `${overallProgress}%` }}
          />
        </div>

        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-500">
          <span>{completed} completed</span>
          <span>{failed} failed</span>
          <span>{waiting} waiting</span>
        </div>
      </div>

      {/* Queue actions */}
      <div className="mt-5 flex flex-wrap gap-3">
        <button
          onClick={onStart}
          disabled={
            isProcessing ||
            !items.some(
              (item) =>
                item.status === "waiting" ||
                item.status === "error"
            )
          }
          className="rounded-lg bg-blue-600 px-5 py-2 text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {isProcessing ? "Converting..." : "Convert all"}
        </button>

        {availableDownloads > 0 && (
          <button
            onClick={onDownloadAll}
            disabled={isProcessing}
            className="rounded-lg border border-gray-300 px-5 py-2 hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Download {availableDownloads} as ZIP
          </button>
        )}
      </div>
    </section>
  );
}
