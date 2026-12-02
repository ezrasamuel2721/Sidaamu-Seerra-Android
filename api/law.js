module.exports = async function handler(req,res){
  try {
    const requestUrl = new URL(req.url || "/", "https://sidaamu-seerra.vercel.app");
    const raw = requestUrl.searchParams.get("url");
    if (!raw) return res.status(400).send("Missing url");
    const source = new URL(raw);
    const allowed = ["www.fjli.gov.et","www.sidamacouncil.gov.et","cof.org","www.cof.org","www.scribd.com"];
    if (source.protocol !== "https:" || !allowed.includes(source.hostname)) return res.status(403).send("Source not allowed");

    const targets = [
      "https://r.jina.ai/http://" + source.host + source.pathname + source.search,
      "https://r.jina.ai/https://" + source.host + source.pathname + source.search
    ];

    for (const target of targets) {
      try {
        const response = await fetch(target, {
          headers: {"User-Agent":"Mozilla/5.0 Sidaamu-Seerra/1.0","Accept":"text/plain,text/html;q=0.9,*/*;q=0.8"},
          signal: AbortSignal.timeout(15000)
        });
        if (response.ok) {
          const body = await response.text();
          if (body.trim()) {
            res.setHeader("Content-Type","text/plain; charset=utf-8");
            res.setHeader("Cache-Control","public, max-age=3600, s-maxage=86400");
            return res.status(200).send(body);
          }
        }
      } catch (_) {}
    }
    return res.status(502).send("Legal document source unavailable");
  } catch (_) {
    return res.status(500).send("Legal document could not be loaded");
  }
};
