import { NextResponse } from "next/server";
import { hqUser } from "@/lib/supabase-server";
import { supabaseAdmin } from "@/lib/supabase-admin";

/**
 * Streams a client photo to a signed-in HQ user. Same origin on purpose:
 * the carousel designer draws these onto a canvas, and a redirect to storage would taint it.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await hqUser();
  if (!user) return NextResponse.json({ error: "unauthorised" }, { status: 401 });
  const { id } = await params;
  const sb = supabaseAdmin();
  const { data: p } = await sb.from("photos").select("storage_path, mime").eq("id", id).maybeSingle();
  if (!p) return NextResponse.json({ error: "not found" }, { status: 404 });
  const { data, error } = await sb.storage.from("photos").download(p.storage_path);
  if (error || !data) return NextResponse.json({ error: error?.message || "download failed" }, { status: 500 });
  return new NextResponse(data.stream(), {
    headers: { "Content-Type": p.mime || data.type || "image/jpeg", "Cache-Control": "private, max-age=3600", "Content-Disposition": `inline; filename="${p.storage_path.split("/").pop()}"` },
  });
}
