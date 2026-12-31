import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildExtension } from '@matane/extension-cli';
import { ExtensionRuntime } from '@matane/extension-runtime';
const report=JSON.parse(readFileSync('generated/coverage.json'));
let calls=0;
for(const item of report.ported){
 const folder='generated/ports/'+item.id;
 const built=item.retained ? {
  code:readFileSync(folder+'/index.js','utf8'),
  manifest:JSON.parse(readFileSync(folder+'/manifest.json','utf8'))
 } : await buildExtension(folder,{write:false});
 const isMT=item.kind==='MangaThemesia';
 const isSh=item.kind==='manual';
 const sourceFile=item.retained?'':readFileSync('generated/ports/'+item.id+'/src/index.ts','utf8');
 const config=isSh||item.retained?{}:JSON.parse(sourceFile.split('directTheme(')[1].split(')});')[0]);
 const base=isSh?'https://s1.shinigami.mx':config.baseUrl;
 const path=config?.listPath??'/manga/';
 const mangaPath=path+'sample/',chapterPath='/chapter/sample/';
 let requests=[];
 const pageList=isMT?'<div class="listupd"><div class="bs"><div class="bsx"><a href="'+mangaPath+'" title="Fixture Manga"><div class="tt">Fixture Manga</div><img src="https://example.com/cover.png"></a></div></div></div>':'<div class="page-item-detail"><div class="post-title"><a href="'+mangaPath+'">Fixture Manga</a></div><img src="https://example.com/cover.png"></div>';
 const details=isMT?'<h1 class="entry-title">Fixture Manga</h1><div class="thumb"><img src="https://example.com/cover.png"></div><div id="chapterlist"><li><a href="'+chapterPath+'"><span class="chapternum">Chapter 1</span></a></li></div>':'<div class="post-title"><h1>Fixture Manga</h1></div><div class="summary_image"><img src="https://example.com/cover.png"></div><div id="manga-chapters-holder" data-id="42"></div><li class="wp-manga-chapter"><a href="'+chapterPath+'">Chapter 1</a></li>';
 const pages=isMT?'<div id="readerarea"><img src="https://example.com/page.png"></div>':'<div class="reading-content"><img src="https://example.com/page.png"></div>';
 const host={async http(req){
  requests.push(req); const u=new URL(req.url);let body;
  if(isSh){
   if(u.pathname==='/v1/manga/list'){assert.equal(u.searchParams.get('limit'),'30');body={data:[{manga_id:'abc',title:'Fixture Manga'}],meta:{has_next:false}};}
   else if(u.pathname==='/v1/taxonomy/list')body={data:[{name:'Fixture',slug:'fixture'}]};
   else if(u.pathname==='/v1/manga/detail/abc')body={data:{title:'Fixture Manga',status:1,taxonomy:{Format:[{name:'Manhwa'}]}}};
   else if(u.pathname==='/v1/chapter/abc/list')body=u.searchParams.has('cursor')?{data:[{chapter_id:'b',chapter_number:1}],meta:{has_next:false}}:{data:[{chapter_id:'a',chapter_number:2}],meta:{has_next:true,next_cursor:'next'}};
   else if(u.pathname==='/v1/chapter/detail/a')body={data:{base_url:'https://example.com/',chapter:{path:'p/',data:['one.png']}}};
   else throw Error('unexpected API '+req.url);
  }else if(u.pathname===chapterPath)body=pages;
  else if(u.pathname===mangaPath||u.pathname===mangaPath+'ajax/chapters/'||req.body?.form?.action==='manga_get_chapters')body=details;
  else body=pageList;
  return {status:200,url:req.url,headers:{'content-type':isSh?'application/json':'text/html'},body};
 },storage:{async get(){},async set(){},async remove(){}},log(){}};
 const rt=await ExtensionRuntime.create({code:built.code,manifest:built.manifest,host,hostInfo:{appName:'Matane',appVersion:'1.0.0-test',apiVersion:1}});
 try{
  const call=async(method,args)=>{calls++;return rt.call(built.manifest.sources[0].key,method,args)};
  const popular=await call('getPopular',[1]);assert.equal(popular.items[0].title,'Fixture Manga',item.id+' popular');
  assert.equal((await call('getLatest',[2])).items[0].title,'Fixture Manga');
  assert.equal((await call('search',['Fixture',1,{}])).items[0].title,'Fixture Manga');
  const m=popular.items[0];const d=await call('getMangaDetails',[m]);assert.equal(d.title,'Fixture Manga');
  const ch=await call('getChapters',[m]);assert.equal(ch.length,isSh?2:1);
  const pg=await call('getPages',[ch[0]]);assert.equal(pg.length,1);assert.match(pg[0].imageUrl,/^https:\/\/example.com\//);
  if(isSh){const filters=await call('getFilters',[]);assert.ok(filters.some(x=>x.type==='group'&&x.filters.some(y=>y.id==='genre:fixture')));await call('search',['Fixture',1,{sort:{value:'rating',ascending:false},'genre:fixture':true,status:'ongoing'}]);assert.ok(requests.some(x=>x.url.includes('genre=fixture')&&x.url.includes('sort=rating')&&x.url.includes('status=ongoing')));if(!item.retained)assert.deepEqual(requests.filter(x=>x.url.includes('/v1/chapter/abc/list')).map(x=>new URL(x.url).searchParams.get('limit')),['100','100']);assert.ok(requests.some(x=>x.url.includes('cursor=next')));assert.ok(requests.some(x=>x.url.includes('offset=30')));}
  else if(isMT){assert.ok(requests.some(x=>x.url.includes('title=Fixture')));}
  else if(item.kind==='Madara'){assert.ok(requests.some(x=>x.body?.form?.action==='madara_load_more'));}
 }finally{rt.dispose();}
}
console.log('PASS: '+report.ported.length+' extension bundles; '+calls+' sandbox method calls');
