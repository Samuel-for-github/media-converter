
"use client";

import { useRef, useState } from "react";

interface FileUploaderProps {
  onFiles: (files: File[]) => void;
  disabled?: boolean;
}

export default function FileUploader({
  onFiles,
  disabled = false,
}: FileUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  function addFiles(files: FileList | File[]) {
    const selected = Array.from(files);
    onFiles(selected);

    if (inputRef.current) {
      inputRef.current.value = "";
    }
  }

  return (
    <div
      onDragOver={(event) => {
        event.preventDefault();
        if (!disabled) setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(event) => {
        event.preventDefault();
        setDragging(false);

        if (!disabled) {
          addFiles(event.dataTransfer.files);
        }
      }}
      className={`rounded-xl border-2 border-dashed p-10 text-center transition ${
        dragging
          ? "border-blue-500 bg-blue-50"
          : "border-gray-300 bg-gray-50"
      }`}
    >
      <input
        ref={inputRef}
        type="file"
        accept=".avi,video/x-msvideo"
        multiple
        hidden
        disabled={disabled}
        onChange={(event) => {
          if (event.target.files) {
            addFiles(event.target.files);
          }
        }}
      />

      <div className="text-4xl">📁</div>

      <h2 className="mt-3 text-lg text-black font-semibold">
        Drag and drop AVI videos here
      </h2>

      <p className="mt-1 text-sm text-gray-500">
        Select multiple AVI files at once
      </p>

      <button
        type="button"
        disabled={disabled}
        onClick={() => inputRef.current?.click()}
        className="mt-5 rounded-lg bg-blue-600 px-5 py-2 text-white hover:bg-blue-700 disabled:opacity-50"
      >
        Choose AVI files
      </button>

      <p className="mt-3 text-xs text-gray-400">
        Only AVI input files are supported.
      </p>
    </div>
  );
}
