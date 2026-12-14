import { request } from 'node:http';
import { pipeline } from 'node:stream';

// HyperFrames serves cross-site embeds with `CSP: sandbox`, an opaque origin that blocks the lyric font; relaying keeps the player same-origin.
const RELAYED=/^\/api\/(projects\/arranged-song\/preview(\/|$)|runtime\.js$|vendor\/)/;
const FORWARDED=['accept','accept-encoding','range','if-range','if-none-match','if-modified-since'];
const HOP=['connection','keep-alive','transfer-encoding'];

export function relayPreview(port){
  return (req,res)=>{
    if(!['GET','HEAD'].includes(req.method)||!RELAYED.test(new URL(req.url,'http://relay').pathname))return false;
    // Without this, any site could frame the unsandboxed preview inside the workbench origin.
    if(['cross-site','same-site'].includes(req.headers['sec-fetch-site'])){res.writeHead(403,{'Content-Type':'text/plain; charset=utf-8'});res.end('只允许工作台内预览');return true;}
    const headers=Object.fromEntries(FORWARDED.filter(k=>req.headers[k]).map(k=>[k,req.headers[k]]));
    const upstream=request({host:'127.0.0.1',port,path:req.url,method:req.method,headers},answer=>{
      for(const k of HOP)delete answer.headers[k];
      res.writeHead(answer.statusCode,answer.headers);pipeline(answer,res,()=>{});
    });
    res.on('close',()=>upstream.destroy());
    upstream.on('error',()=>{if(res.headersSent)return res.destroy();res.writeHead(502,{'Content-Type':'text/plain; charset=utf-8'});res.end('预览服务未启动');});
    upstream.end();
    return true;
  };
}
