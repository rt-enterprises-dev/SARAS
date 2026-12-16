import { searchAll } from "@/lib/queries";

export const dynamic = "force-dynamic";

// GET /api/search?q=term — powers the header search overlay.
export async function GET(request: Request) {
  const q = new URL(request.url).searchParams.get("q") ?? "";
  if (q.length > 100) return Response.json({ error: "Query too long" }, { status: 400 });
  try {
    const results = await searchAll(q);
    return Response.json(results);
  } catch (err) {
    console.error("search failed", err);
    return Response.json({ error: "Search unavailable" }, { status: 500 });
  }
}
