
export function isAviFile(file: File): boolean {
  return (
    file.name.toLowerCase().endsWith(".avi") ||
    file.type.toLowerCase() === "video/x-msvideo"
  );
}

export function getOutputName(filename: string): string {
  return filename.replace(/\.avi$/i, ".mp4");
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
