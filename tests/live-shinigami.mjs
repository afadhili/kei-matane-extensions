import { buildExtension } from '@matane/extension-cli';
import { ExtensionRuntime } from '@matane/extension-runtime';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import assert from 'node:assert/strict';
const run=promisify(execFile),built=await buildExtension('generated/ports/kei-id-shinigami',{write:false});
const requests=[];
const host={async http(req){
 const args=['-fsS','--max-time','20'];
 for(const [k,v] of Object.entries(req.headers??{}))args.push('-H',k+': '+v);
 args.push(req.url);
 const {stdout}=await run('curl',args,{maxBuffer:12*1024*1024});
 requests.push(req.url);
 return {status:200,url:req.url,headers:{'content-type':'application/json'},body:JSON.parse(stdout)};
},storage:{async get(){},async set(){},async remove(){}},log(){}};
const rt=await ExtensionRuntime.create({code:built.code,manifest:built.manifest,host,hostInfo:{appName:'Matane',appVersion:'1.0.0-test',apiVersion:1},limits:{callTimeoutMs:60000,methodTimeoutMs:{getChapters:180000}}});
try{
 const call=(m,a)=>rt.call('id',m,a);
 const popular=await call('getPopular',[1]);assert.ok(popular.items.length>0);
 const latest=await call('getLatest',[2]);assert.ok(latest.items.length>0);
 const search=await call('search',['player hides',1,{}]);assert.ok(search.items.length>0);
 const m={url:'6a76b7b6-43e6-4a2c-b62a-b8871f27e3d0',title:'Test'};
 const d=await call('getMangaDetails',[m]);assert.ok(d.title&&d.title!=='Test');
 const ch=await call('getChapters',[m]);assert.ok(ch.length>0);assert.equal(new Set(ch.map(x=>x.url)).size,ch.length);
 const pg=await call('getPages',[ch[0]]);assert.ok(pg.length>0);assert.ok(pg.every(x=>/^https:\/\//.test(x.imageUrl)));
 console.log(JSON.stringify({status:'PASS',popular:popular.items.length,latest:latest.items.length,search:search.items.length,chapters:ch.length,pageUrls:pg.length,requests:requests.length}));
}finally{rt.dispose();}
