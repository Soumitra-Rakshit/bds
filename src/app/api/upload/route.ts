import { NextRequest, NextResponse } from "next/server";
import { compressLossless } from "@/lib/serverCompression";
import path from "path";
import fs from "fs";

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const folder = (formData.get("folder") as string) || "general";

    if (!file) {
      return NextResponse.json(
        { success: false, error: "No file uploaded" },
        { status: 400 }
      );
    }

    // Safety checks: max 25MB for documents/images
    if (file.size > 25 * 1024 * 1024) {
      return NextResponse.json(
        { success: false, error: "File exceeds 25MB limit" },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // Apply lossless compression (works for images, SVGs, PDFs, documents)
    const compression = await compressLossless(buffer, file.type, file.name);

    // Generate safe filename
    const ext = path.extname(file.name) || `.${compression.format}`;
    const baseName = path
      .basename(file.name, ext)
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, "-")
      .slice(0, 40);
    const uniqueId = `${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;
    const finalFileName = `${baseName}-${uniqueId}${ext}`;

    // Target upload directory in public/uploads/<folder>
    const uploadsDir = path.join(process.cwd(), "public", "uploads", folder);
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
    }

    const targetFilePath = path.join(uploadsDir, finalFileName);
    fs.writeFileSync(targetFilePath, compression.buffer);

    const publicUrl = `/uploads/${folder}/${finalFileName}`;

    return NextResponse.json({
      success: true,
      url: publicUrl,
      fileName: finalFileName,
      originalName: file.name,
      mimeType: compression.mimeType,
      originalSize: compression.originalSize,
      compressedSize: compression.compressedSize,
      bytesSaved: compression.bytesSaved,
      savingsPercent: compression.savingsPercent,
      lossless: true,
    });
  } catch (error: any) {
    console.error("Upload & compression error:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to process upload" },
      { status: 500 }
    );
  }
}
