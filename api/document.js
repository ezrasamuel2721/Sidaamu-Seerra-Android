const ALLOWED_HOSTS = new Set([
  "www.fjli.gov.et",
  "fjli.gov.et",
  "www.sidamacouncil.gov.et",
  "sidamacouncil.gov.et",
  "cof.org"
]);

export default async function handler(req, res) {
  try {
    const raw = req.query?.url;
    if (!raw || typeof raw !== "string") {
      return res.status(400).json({ error: "Missing document URL" });
    }

    const target = new URL(raw);
    if (target.protocol !== "https:" || !ALLOWED_HOSTS.has(target.hostname)) {
      return res.status(403).json({ error: "Document source is not allowed" });
    }

    const upstream = await fetch(target, {
      headers: { "User-Agent": "Sidaamu-Seerra/1.0 legal-document-reader" },
      redirect: "follow"
    });

    if (!upstream.ok) {
      return res.status(upstream.status).json({
        error: "Source document unavailable",
        status: upstream.status
      });
    }

    const contentType = upstream.headers.get("content-type") || "application/octet-stream";
    const data = Buffer.from(await upstream.arrayBuffer());

    res.setHeader("Content-Type", contentType);
    res.setHeader("Content-Length", String(data.length));
    res.setHeader("Content-Disposition", "inline");
    res.setHeader("Cache-Control", "public, max-age=3600, s-maxage=86400");
    return res.status(200).send(data);
  } catch (error) {
    return res.status(502).json({
      error: "Could not retrieve the source document",
      message: error instanceof Error ? error.message : "Unknown error"
    });
  }
}
