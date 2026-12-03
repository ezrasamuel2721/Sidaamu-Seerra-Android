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

      if (source.hostname === "www.scribd.com") {
        const m = text.match(/(?:LALLAWU|Lallawu)\s+Kiiro\s+\d+\s*\/\s*\d+/i);
        if (m && m.index != null) text = text.slice(m.index);
        else {
          const idx = text.indexOf("SIDAAMU DAGOOMU QOQQOWI MOOTIMMA");
          if (idx >= 0) text = text.slice(idx);
        }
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

        // Scribd/PDF extraction frequently returns the Amharic column separately.
        // Sidaamu Seerra is a Sidaamu Afoo library, so keep Latin-script legal text
        // and discard Ethiopic-only column text while preserving mixed lines.
        const latin = (s.match(/[A-Za-zÀ-ÖØ-öø-ÿ]/g) || []).length;
        const ethiopic = (s.match(/[\u1200-\u137F]/g) || []).length;
        if (ethiopic > 0 && latin === 0) continue;

        let cleaned = s
          .replace(/\b(?:Affini\s+Gaazeexa|AFFINI\s+GAAZEEXI|Web address:)\b.*$/i, "")
          .replace(/\[Download to read ad-free\][^\n]*/gi, "")
          .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
          .replace(/https?:\/\/\S+/gi, "")
          .replace(/[#*_`>]+/g, "")
          // Gazette pages place Sidaamu Afoo and Amharic in two columns.
          // Keep the Sidaamu Afoo text only so the reader is never mixed.
          .replace(/[\u1200-\u137F]/g, " ")
          // Jina/Scribd OCR sometimes inserts spaces between individual
          // Latin letters. Join those runs without changing the wording.
          .replace(/\b(?:[A-Za-zÀ-ÖØ-öø-ÿ]\s+){2,}[A-Za-zÀ-ÖØ-öø-ÿ]\b/g, m => m.replace(/\s+/g, ""))
          .replace(/\s{2,}/g, " ")
          .trim();
        if (!cleaned) continue;

        // Remove repeated Scribd page labels but keep legal article/page numbers.
        if (/^Affini Gaazeexa Kiiro \d+\b/i.test(cleaned)) continue;
        if (/^Mittu Waagi\b/i.test(cleaned)) continue;
        if (/^SIDAAMA NATIONAL REGIONAL STATE AFFINI GAZETA$/i.test(cleaned)) continue;
        if (/^Web address:/i.test(cleaned)) continue;
        if (/^\d{1,3}$/.test(cleaned)) continue;
        if (/^\/\s*\/$/.test(cleaned)) continue;
        if (/^[—-]$/.test(cleaned)) continue;

        out.push(cleaned);
      }

      // Collapse extraction artifacts without rewriting the legal wording.
      return out.join("\n").replace(/\n{3,}/g, "\n\n").trim();
    }

    for (const target of targets) {
      try {
        const response = await fetch(target, {
          headers: {
            "User-Agent":"Mozilla/5.0 Sidaamu-Seerra/1.0",
            "Accept":"text/plain,text/html;q=0.9,*/*;q=0.8"
          },
          signal: AbortSignal.timeout(20000)
        });
        if (response.ok) {
          const body = await response.text();
          const cleaned = cleanDocument(body);
          const words = cleaned.split(/\s+/).filter(Boolean);
          const latinRatio = latin / Math.max(1, latin + ethiopic);
          if (words.length >= 80 && latinRatio > 0.45 && !/^(This website|Document Information|Uploaded by|You are on page)/i.test(cleaned)) {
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
