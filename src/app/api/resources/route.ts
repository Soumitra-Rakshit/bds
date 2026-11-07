import { NextRequest, NextResponse } from "next/server";
import { siteContent, ResourceItem } from "@/content/siteContent";
import { supabase } from "@/lib/supabase";

export async function GET() {
  try {
    if (supabase) {
      const { data, error } = await supabase
        .from("resources")
        .select("*")
        .order("created_at", { ascending: true });

      if (!error && data && data.length > 0) {
        return NextResponse.json({ success: true, resources: data }, { status: 200 });
      }
    }

    return NextResponse.json(
      { success: true, resources: siteContent.resources },
      { status: 200 }
    );
  } catch (error) {
    console.error("Resources GET API error:", error);
    return NextResponse.json(
      { success: true, resources: siteContent.resources },
      { status: 200 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { title, category, format = "PDF", fileUrl = "", fileName = "", description = "", updatedAt = "" } = body;

    if (!title || typeof title !== "string" || !title.trim()) {
      return NextResponse.json(
        { success: false, error: "Resource title is required." },
        { status: 400 }
      );
    }

    if (!category || typeof category !== "string" || !category.trim()) {
      return NextResponse.json(
        { success: false, error: "Resource category is required." },
        { status: 400 }
      );
    }

    const newResource: ResourceItem = {
      id: `res-${Date.now()}`,
      title: title.trim(),
      category: category.trim(),
      format,
      fileUrl,
      fileName,
      description,
      updatedAt: updatedAt || new Date().toLocaleDateString("en-US", { month: "short", year: "numeric" }),
    };

    if (supabase) {
      const { data, error } = await supabase.from("resources").insert({
        title: newResource.title,
        category: newResource.category,
        format: newResource.format,
        file_url: newResource.fileUrl,
        file_name: newResource.fileName,
        description: newResource.description,
        updated_at: newResource.updatedAt,
      }).select().single();

      if (!error && data) {
        return NextResponse.json({ success: true, resource: data }, { status: 201 });
      }
    }

    return NextResponse.json({ success: true, resource: newResource }, { status: 201 });
  } catch (error) {
    console.error("Resources POST API error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to create resource." },
      { status: 500 }
    );
  }
}
