const ALLOWED_ORIGINS = ["https://hacksore-erik.github.io"];
const MODEL = "openai/gpt-oss-20b";
function cors(origin) {
  const allowed = ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];
  return {
    "Access-Control-Allow-Origin": allowed,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Vary": "Origin"
  };
}
function json(data, status, origin) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...cors(origin) }
  });
}
export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
    if (!ALLOWED_ORIGINS.includes(origin)) return json({ error: "Origin is not allowed" }, 403, origin);
    const url = new URL(request.url);
    if (request.method === "GET" && url.pathname === "/health") {
      return json({ ok: true, mode: "test", model: MODEL }, 200, origin);
    }
    if (request.method === "GET" && url.pathname === "/rss") {
      const source = url.searchParams.get("source");
      const feeds = { finam: "https://www.finam.ru/analysis/conews/rsspoint/", smartlab: "https://smart-lab.ru/allnews/rss/" };
      if (!feeds[source]) return json({ error: "Unknown RSS source" }, 400, origin);
      const cacheKey = new Request("https://rss-cache.local/" + source);
      const cached = await caches.default.match(cacheKey);
      if (cached) return new Response(cached.body, { status: 200, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=120", ...cors(origin) } });
      try {
        const upstream = await fetch(feeds[source], { headers: {
          "User-Agent": "Mozilla/5.0 (compatible; YuanTerminalNews/1.0; +https://hacksore-erik.github.io)",
          "Accept": "application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9, */*;q=0.8",
          "Accept-Language": "ru-RU,ru;q=0.9,en;q=0.7"
        }, cf: { cacheTtl: 120, cacheEverything: true } });
        if (!upstream.ok) return json({ error: "Upstream RSS returned HTTP " + upstream.status, source }, 502, origin);
        const xml = await upstream.text();
        if (!xml || !/<(?:rss|feed|rdf:RDF)\b/i.test(xml)) return json({ error: "Upstream response is not RSS/Atom XML", source }, 502, origin);
        const decode = value => String(value || "").replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&#x([\da-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/\s+/g, " ").trim();
        const blocks = [...xml.matchAll(/<(item|entry)\b[^>]*>([\s\S]*?)<\/\1>/gi)].map(match => match[2]);
        const field = (block, names) => { for (const name of names) { const re = new RegExp("<" + name + "\\b[^>]*>([\\s\\S]*?)<\\/" + name + ">", "i"); const m = block.match(re); if (m) return decode(m[1]); } return ""; };
        const items = blocks.map(block => {
          const title = field(block, ["title"]);
          const description = field(block, ["description", "summary", "content:encoded", "content"]);
          const linkTag = block.match(/<link\b([^>]*)\/?\s*>/i);
          const href = linkTag && (linkTag[1].match(/href=["']([^"']+)/i) || [])[1];
          return { title, description, link: href || field(block, ["link", "guid", "id"]), pubDate: field(block, ["pubDate", "published", "updated", "dc:date", "date"]) };
        }).filter(item => item.title);
        if (!items.length) return json({ error: "RSS contains no readable items", source }, 502, origin);
        const response = new Response(JSON.stringify({ ok: true, source, items }), { headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=120", ...cors(origin) } });
        await caches.default.put(cacheKey, response.clone());
        return response;
      } catch (error) { return json({ error: error.message || "RSS fetch failed", source }, 502, origin); }
    }
    if (request.method !== "POST" || url.pathname !== "/analyze") return json({ error: "Not found" }, 404, origin);
    if (!env.TEST_ACCESS_TOKEN || request.headers.get("Authorization") !== "Bearer " + env.TEST_ACCESS_TOKEN) return json({ error: "Test access token is missing or invalid" }, 401, origin);
    if (!env.GROQ_API_KEY) return json({ error: "GROQ_API_KEY secret is not configured" }, 503, origin);
    let input;
    try { input = await request.json(); } catch { return json({ error: "Invalid JSON" }, 400, origin); }
    const title = String(input.title || "").slice(0, 500);
    const description = String(input.description || "").slice(0, 2500);
    const companies = Array.isArray(input.companies) ? input.companies.slice(0, 12) : [];
    if (!title) return json({ error: "title is required" }, 400, origin);
    const prompt = [
      "Ты аналитик новостей российского фондового рынка. Анализируй только факты из переданного текста. Не выдумывай котировки, события и причинно-следственные связи. Это информационный разбор, не индивидуальная инвестиционная рекомендация.",
      "Верни только JSON с полями: sentiment (positive|negative|neutral|mixed), importance (1-5), horizon (intraday|1-5d|1-4w|long_term|unclear), tickers (array of strings), summary (до 280 символов), impact (до 400 символов), risks (array до 3 строк), confidence (low|medium|high). Если влияние на цену неочевидно — укажи это явно.",
      "Заголовок: " + title,
      "Описание: " + description,
      "Предполагаемые эмитенты: " + JSON.stringify(companies)
    ].join("\n\n");
    try {
      const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: { "Authorization": "Bearer " + env.GROQ_API_KEY, "Content-Type": "application/json" },
        body: JSON.stringify({
          model: MODEL,
          messages: [
            { role: "system", content: "Отвечай на русском языке. Возвращай корректный JSON без Markdown." },
            { role: "user", content: prompt }
          ],
          temperature: 0.2,
          max_completion_tokens: 700,
          response_format: { type: "json_object" }
        })
      });
      const payload = await response.json();
      if (!response.ok) return json({ error: payload.error?.message || "Groq API error", provider_status: response.status }, response.status, origin);
      const raw = payload.choices?.[0]?.message?.content || "{}";
      let analysis;
      try { analysis = JSON.parse(raw); } catch { return json({ error: "Groq returned invalid JSON" }, 502, origin); }
      return json({ ok: true, mode: "test", model: MODEL, analysis }, 200, origin);
    } catch (error) {
      return json({ error: error.message || "AI request failed" }, 502, origin);
    }
  }
};
