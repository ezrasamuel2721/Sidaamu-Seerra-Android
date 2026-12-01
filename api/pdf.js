const ALLOWED_HOSTS = new Set(["www.fjli.gov.et","www.sidamacouncil.gov.et","cof.org","www.cof.org"]);
export default async function handler(req, res) {
  try {
    if (req.method === "OPTIONS") { res.setHeader("Access-Control-Allow-Origin","*"); res.setHeader("Access-Control-Allow-Methods","GET,OPTIONS"); return res.status(204).end(); }
    const raw = req.query?.url;
    if (!raw) return res.status(400).send("Missing url");
    const u = new URL(raw);
    if (u.protocol !== "https:" || !ALLOWED_HOSTS.has(u.hostname)) return res.status(403).send("Source not allowed");
    const r = await fetch(u.toString(), {redirect:"follow"});
    if (!r.ok) return res.status(r.status).send("Source unavailable");
    const ct = r.headers.get("content-type") || "application/pdf";
    if (!ct.includes("pdf") && !u.pathname.toLowerCase().endsWith(".pdf")) return res.status(415).send("Source is not a PDF");
    const buf = Buffer.from(await r.arrayBuffer());
    res.setHeader("Access-Control-Allow-Origin","*");
    res.setHeader("Access-Control-Allow-Methods","GET,OPTIONS");
    res.setHeader("Content-Type","application/pdf");
    res.setHeader("Content-Length",String(buf.length));
    res.setHeader("Cache-Control","public, max-age=86400, s-maxage=86400");
    res.setHeader("Content-Disposition","inline");
    return res.status(200).send(buf);
  } catch (e) { return res.status(500).send("PDF proxy error"); }
}