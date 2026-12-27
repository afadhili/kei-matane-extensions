import { buildExtension } from '@matane/extension-cli';
import { ExtensionRuntime } from '@matane/extension-runtime';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
const run=promisify(execFile);
const ids=['kei-id-kanzenin','kei-id-kuromanga','kei-id-manhwalandbaby','kei-id-manhwalistid'];
await Promise.all(ids.map(async id=>{
 const b=await buildExtension('generated/ports/'+id,{write:false});
 const host={async http(req){
  const args=['-sSL','--max-time','15','-w','\n%{http_code}\n%{url_effective}'];
  for(const [k,v] of Object.entries(req.headers??{}))args.push('-H',k+': '+v);
  if(req.body?.form)for(const [k,v] of Object.entries(req.body.form))args.push('--data-urlencode',k+'='+v);
  args.push(req.url);const {stdout}=await run('curl',args,{maxBuffer:15*1024*1024});const lines=stdout.split('\n'),url=lines.pop(),status=Number(lines.pop());return {status,url,headers:{'content-type':'text/html'},body:lines.join('\n')};
 },storage:{async get(){},async set(){},async remove(){}},log(){}};
 let rt;try{
  rt=await ExtensionRuntime.create({code:b.code,manifest:b.manifest,host,hostInfo:{appName:'Matane',appVersion:'1.0.0-test',apiVersion:1}});
  const r=await rt.call(b.manifest.sources[0].key,'getPopular',[1]);if(!r.items.length)throw Error('Empty popular');
  const d=await rt.call(b.manifest.sources[0].key,'getMangaDetails',[r.items[0]]);
  const ch=await rt.call(b.manifest.sources[0].key,'getChapters',[r.items[0]]);
  console.log(JSON.stringify({id,status:'PASS',popular:r.items.length,details:!!d.title,chapters:ch.length}));
 }catch(e){console.log(JSON.stringify({id,status:'FAIL',error:String(e).slice(0,400)}))}finally{rt?.dispose()}
}));
