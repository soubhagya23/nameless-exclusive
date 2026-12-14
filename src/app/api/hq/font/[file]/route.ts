import { NextResponse } from "next/server";

const ORIGIN = "https://thenameless.studio/wp-content/themes/adon/assets/fonts/";
const FILES: Record<string, string> = {
  "BDOGrotesk-Regular.ttf": "font/ttf",
  "BDOGrotesk-Medium.ttf": "font/ttf",
  "PPEditorialNew-Italic.otf": "font/otf",
};

/** The house fonts, served from our own origin so the carousel export can embed them. */
export async function GET(_req: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  const type = FILES[file];
  if (!type) return NextResponse.json({ error: "not found" }, { status: 404 });
  const r = await fetch(ORIGIN + file, { next: { revalidate: 60 * 60 * 24 * 30 } });
  if (!r.ok) return NextResponse.json({ error: `font ${r.status}` }, { status: 502 });
  return new NextResponse(await r.arrayBuffer(), { headers: { "Content-Type": type, "Cache-Control": "public, max-age=31536000, immutable", "Access-Control-Allow-Origin": "*" } });
}
