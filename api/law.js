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

    function cleanDocument(body) {
      let text = body.replace(/\r/g, "").trim();

      // Jina's Scribd extraction contains a large amount of website chrome.
      // Start at the actual proclamation heading so only the legal document remains.
      if (source.hostname === "www.scribd.com") {
        const m = text.match(/(?:LALLAWU|Lallawu)\s+Kiiro\s+\d+\s*\/\s*\d+/i);
        if (m && m.index != null) text = text.slice(m.index);\n        else if (source.pathname.includes("818031933")) {\n          const idx = text.indexOf("Seejjote Mini Lallawa");\n          if (idx >= 0) {\n            const start = Math.max(0, text.lastIndexOf("\\n", Math.max(0, idx - 220)));\n            text = text.slice(start + 1);\n          }\n        }
      } else {
        const m = text.match(/Markdown Content:\s*/i);
        if (m && m.index != null) text = text.slice(m.index + m[0].length);
      }

      const lines = text.split("\n");
      const out = [];
      for (const line of lines) {
        const s = line.trim();
        if (!s) {
          if (out.length && out[out.length - 1] !== "") out.push("");
          continue;
        }
        if (/^!\[[^\]]*\]\([^)]*\)\s*$/i.test(s)) continue;
        if (/^\[[^\]]+\]\([^)]*\)\s*$/i.test(s)) continue;
        if (/^https?:\/\/\S+$/i.test(s)) continue;
        if (/^Opens in a new window/i.test(s)) continue;
        if (/^This website utilizes technologies such as cookies/i.test(s)) continue;
        if (/^Your Privacy Choices/i.test(s)) continue;
        if (/^(Open navigation menu|Close suggestions|Search Search|Upload|Sign in|Download free for 30 days)$/i.test(s)) continue;
        if (/^Download to read ad-free/i.test(s)) continue;
        if (/^AI-enhanced title$/i.test(s)) continue;
        if (/^Document Information$/i.test(s)) continue;
        if (/^## Uploaded by$/i.test(s)) continue;
        if (/^You are on page \d+$/i.test(s)) continue;
        if (/^\d+ ratings?\b/i.test(s)) continue;
        if (/^\d+ views? \d+ pages?$/i.test(s)) continue;
        if (/^Title:\s*/i.test(s) || /^URL Source:/i.test(s) || /^Final URL:/i.test(s) || /^Published Time:/i.test(s) || /^Number of Pages:/i.test(s)) continue;
        out.push(line);
      }
      return out.join("\n").replace(/\n{3,}/g, "\n\n").trim();
    }

    for (const target of targets) {
      try {
        const response = await fetch(target, {
          headers: {"User-Agent":"Mozilla/5.0 Sidaamu-Seerra/1.0","Accept":"text/plain,text/html;q=0.9,*/*;q=0.8"},
          signal: AbortSignal.timeout(20000)
        });
        if (response.ok) {
          const body = await response.text();
          const cleaned = cleanDocument(body);
          if (cleaned.length > 500) {
            res.setHeader("Content-Type","text/plain; charset=utf-8");
            res.setHeader("Cache-Control","public, max-age=3600, s-maxage=86400");
            return res.status(200).send(cleaned);
          }
        }
      } catch (_) {}
    }
    return res.status(502).send("Legal document source unavailable");
  } catch (_) {
    return res.status(500).send("Legal document could not be loaded");
  }
};
