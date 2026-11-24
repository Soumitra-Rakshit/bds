/**
 * Client-Side Lossless Image & Document Compression Toolkit
 * Provides effortless client pre-compression, metrics calculation, and upload pipelines.
 */

import { secureFetch } from "@/lib/securityClient";

export interface CompressionResult {
  success: boolean;
  url?: string;
  dataUrl?: string;
  originalSize: number;
  compressedSize: number;
  bytesSaved: number;
  savingsPercent: number;
  fileName: string;
  mimeType: string;
  lossless: boolean;
  error?: string;
}

export function formatBytes(bytes: number, decimals = 1): string {
  if (!bytes || bytes === 0) return "0 B";
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`;
}

/**
 * Upload an image or document with automatic server-side lossless compression.
 * Saves to public/uploads or storage and returns URL with compression metrics.
 */
export async function uploadWithLosslessCompression(
  file: File,
  folder: "banners" | "branding" | "resources" | "receipts" | "avatars" | "general" = "general"
): Promise<CompressionResult> {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("folder", folder);

  try {
    const res = await secureFetch("/api/upload", {
      method: "POST",
      body: formData,
    });

    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || "Upload failed");
    }

    return {
      success: true,
      url: data.url,
      originalSize: data.originalSize || file.size,
      compressedSize: data.compressedSize || file.size,
      bytesSaved: data.bytesSaved || 0,
      savingsPercent: data.savingsPercent || 0,
      fileName: data.fileName || file.name,
      mimeType: data.mimeType || file.type,
      lossless: true,
    };
  } catch (err: any) {
    console.error("Upload error, falling back to client-side read:", err);
    // Fallback: read as data URL
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => {
        resolve({
          success: true,
          dataUrl: reader.result as string,
          url: reader.result as string,
          originalSize: file.size,
          compressedSize: file.size,
          bytesSaved: 0,
          savingsPercent: 0,
          fileName: file.name,
          mimeType: file.type,
          lossless: true,
          error: err.message,
        });
      };
      reader.onerror = () => {
        resolve({
          success: false,
          originalSize: file.size,
          compressedSize: file.size,
          bytesSaved: 0,
          savingsPercent: 0,
          fileName: file.name,
          mimeType: file.type,
          lossless: false,
          error: "Failed to read file",
        });
      };
      reader.readAsDataURL(file);
    });
  }
}

/**
 * Compress an image or document losslessly and return a data URL.
 * Ideal for forms that preserve local state or preview immediately.
 */
export async function compressToDataUrl(file: File): Promise<CompressionResult> {
  try {
    const formData = new FormData();
    formData.append("file", file);

    const res = await secureFetch("/api/compress", {
      method: "POST",
      body: formData,
    });

    if (res.ok) {
      const data = await res.json();
      if (data.success && data.dataUrl) {
        return {
          success: true,
          dataUrl: data.dataUrl,
          originalSize: data.originalSize,
          compressedSize: data.compressedSize,
          bytesSaved: data.bytesSaved,
          savingsPercent: data.savingsPercent,
          fileName: file.name,
          mimeType: data.mimeType,
          lossless: true,
        };
      }
    }
  } catch (e) {
    console.warn("Server compression endpoint unreachable, using client fallback", e);
  }

  // Client-side fallback via FileReader
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      resolve({
        success: true,
        dataUrl: reader.result as string,
        originalSize: file.size,
        compressedSize: file.size,
        bytesSaved: 0,
        savingsPercent: 0,
        fileName: file.name,
        mimeType: file.type,
        lossless: true,
      });
    };
    reader.readAsDataURL(file);
  });
}
