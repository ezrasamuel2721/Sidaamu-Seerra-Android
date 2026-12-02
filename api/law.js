async function handler(req,res){

  try{
    const raw=req.query?.url;
    if(!raw)return res.status(400).send("Missing url");
    const u=new URL(raw);
    const allowed=new Set(["www.fjli.gov.et","www.sidamacouncil.gov.et","cof.org","www.cof.org","www.scribd.com"]);
    if(u.protocol!=="https:"||!allowed.has(u.hostname))return res.status(403).send("Source not allowed");
    const candidates=[
      "https://r.jina.ai/http://"+u.host+u.pathname+(u.search||""),
      "https://r.jina.ai/https://"+u.host+u.pathname+(u.search||"")
    ];
    let text="";
    for(const target of candidates){
      try{
        const ctl=new AbortController(); const timer=setTimeout(()=>ctl.abort(),12000);
        const r=await fetch(target,{headers:{"User-Agent":"Mozilla/5.0 Sidaamu-Seerra/1.0","Accept":"text/plain,text/html;q=0.9,*/*;q=0.8"},signal:ctl.signal});
        clearTimeout(timer);
        if(r.ok){const t=await r.text();if(t.trim())text=t;}
      }catch(e){}
      if(text.trim())break;
    }
    if(!text.trim()&&u.hostname==="www.scribd.com"){
      try{
        const ctl=new AbortController();const timer=setTimeout(()=>ctl.abort(),10000);
        const r=await fetch(u.toString(),{headers:{"User-Agent":"Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131 Safari/537.36"},signal:ctl.signal});
        clearTimeout(timer);
        if(r.ok){const html=await r.text();text=html.replace(/<script[\\s\\S]*?<\\/script>/gi," ").replace(/<style[\\s\\S]*?<\\/style>/gi," ").replace(/<[^>]+>/g," ").replace(/&nbsp;/gi," ").replace(/&amp;/gi,"&").replace(/&quot;/gi,'\"').replace(/\\s{2,}/g," ").trim();}
      }catch(e){}
    }
    if(!text.trim())return res.status(502).send("Legal document source unavailable");
    res.setHeader("Content-Type","text/plain; charset=utf-8");
    res.setHeader("Cache-Control","public,max-age=3600,s-maxage=86400");
    return res.status(200).send(text);
  }catch(e){return res.status(500).send("Legal document could not be loaded");}
}

module.exports = handler;
