// cover-photo: finds a landscape photo for a city or country via Pexels.
// The Pexels key lives only in the PEXELS_API_KEY function secret.
const ALLOWED = ["https://yamanmalik.com", "http://localhost:5173"];

function cors(origin: string | null) {
  const o = origin && ALLOWED.includes(origin) ? origin : ALLOWED[0];
  return {
    "Access-Control-Allow-Origin": o,
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Vary": "Origin",
  };
}

Deno.serve(async (req) => {
  const h = cors(req.headers.get("origin"));
  if (req.method === "OPTIONS") return new Response(null, { headers: h });
  if (req.method !== "GET") return new Response("Method not allowed", { status: 405, headers: h });

  const q = (new URL(req.url).searchParams.get("q") ?? "").normalize("NFC").trim();
  // Place names only: letters (any script), spaces, dots, apostrophes, commas, dashes.
  if (q.length < 2 || q.length > 60 || !/^[\p{L}\p{M} .,'’-]+$/u.test(q)) {
    return Response.json({ error: "bad query" }, { status: 400, headers: h });
  }
  const key = Deno.env.get("PEXELS_API_KEY");
  if (!key) return Response.json({ error: "not configured" }, { status: 500, headers: h });

  const url = "https://api.pexels.com/v1/search?orientation=landscape&size=large&per_page=6&query=" +
    encodeURIComponent(q + " city skyline");
  const r = await fetch(url, { headers: { Authorization: key } });
  if (!r.ok) return Response.json({ error: "upstream " + r.status }, { status: 502, headers: h });
  const data = await r.json();
  const photos = (data.photos ?? []).map((p: any) => ({
    id: p.id,
    url: p.src?.large2x,
    thumb: p.src?.medium,
    color: p.avg_color,
    alt: p.alt,
    photographer: p.photographer,
    photographer_url: p.photographer_url,
    pexels_url: p.url,
  }));
  return Response.json({ photos }, {
    headers: { ...h, "Cache-Control": "public, max-age=86400" },
  });
});
