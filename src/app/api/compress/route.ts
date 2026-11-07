import { NextRequest, NextResponse } from "next/server";
import { compressLossless } from "@/lib/serverCompression";

export async function POST(req: NextRequest) {
  try {
    const contentType = req.headers.get("content-type") || "";

    let buffer: Buffer;
    let mimeType = "image/png";
    let fileName = "file";

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const file = formData.get("file") as File | null;
      if (!file) {
        return NextResponse.json({ success: false, error: "Missing file" }, { status: 400 });
      }
      buffer = Buffer.from(await file.arrayBuffer());
      mimeType = file.type || "application/octet-stream";
      fileName = file.name;
    } else {
      // JSON payload containing dataUrl or base64
      const body = await req.json();
      if (!body.data && !body.dataUrl) {
        return NextResponse.json({ success: false, error: "Missing data" }, { status: 400 });
      }

      fileName = body.fileName || "upload";
      const rawData: string = body.dataUrl || body.data;

      // Extract base64 and mime
      const match = rawData.match(/^data:([^;]+);base64,(.+)$/);
      if (match) {
        mimeType = match[1];
        buffer = Buffer.from(match[2], "base64");
      } else {
        buffer = Buffer.from(rawData, "base64");
        mimeType = body.mimeType || "image/png";
      }
    }

    const compression = await compressLossless(buffer, mimeType, fileName);

    return NextResponse.json({
      success: compression.success,
      originalSize: compression.originalSize,
      compressedSize: compression.compressedSize,
      bytesSaved: compression.bytesSaved,
      savingsPercent: compression.savingsPercent,
      mimeType: compression.mimeType,
      dataUrl: compression.dataUrl,
      lossless: true,
      error: compression.error,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || "Failed to compress asset" },
      { status: 500 }
    );
  }
}
