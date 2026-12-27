// Direct adaptation of Keiyoushi Shinigami.kt and Dto.kt (Apache-2.0).
// Source revision: b7e8d357b1ede708f592bac9c6256c49302af900
import { defineExtension } from '@matane/extension-sdk';
import type { MangaSummary, MangaDetails, MangaPage, Chapter, Page, FilterState } from '@matane/extension-sdk';
const base='https://s1.shinigami.mx', api='https://api.shinigami.io';
const headers={Accept:'application/json',Referer:base+'/',Origin:base,DNT:'1','Sec-GPC':'1'};
type Entry={manga_id:string,title:string,cover_image_url?:string,cover_portrait_url?:string};
type Meta={has_next:boolean,next_cursor?:string};
type Tax={name:string,slug?:string};
type Details=Entry&{status:number,description?:string,taxonomy?:Record<string,Tax[]>};
type Ch={chapter_id:string,chapter_number:number,chapter_title?:string,release_date?:string};
const thumbnail=(d:Entry)=>d.cover_image_url||d.cover_portrait_url||undefined;
async function get<T>(path:string):Promise<T>{return (await http.get<T>(api+path,{headers,responseType:'json'})).body;}
function q(params:Record<string,string|number>){return Object.entries(params).map(([k,v])=>encodeURIComponent(k)+'='+encodeURIComponent(String(v))).join('&');}
function id(u:string){return u.replace(/^https?:\/\/[^/]+/,'').replace(/^\/(series|chapter)\//,'').replace(/\/$/,'');}
async function list(p:number,query='',sort?:string):Promise<MangaPage>{
 const params:Record<string,string|number>={offset:(p-1)*30,limit:30};
 if(query)params.q=query;if(sort)params.sort=sort;
 const r=await get<{data:Entry[],meta:Meta}>('/v1/manga/list?'+q(params));
 return {items:r.data.map(x=>({url:x.manga_id,title:x.title,thumbnailUrl:thumbnail(x)})),hasNextPage:r.meta.has_next};
}
export default defineExtension({createSource:()=>({
 baseUrl:base,
 getPopular:p=>list(p,'','popularity'),getLatest:p=>list(p,'','latest'),
 search:(query,p,_filters:FilterState)=>list(p,query),
 async getMangaDetails(m:MangaSummary):Promise<MangaDetails>{
  const {data:d}=await get<{data:Details}>('/v1/manga/detail/'+encodeURIComponent(id(m.url)));
  const names=(key:string)=>(d.taxonomy?.[key]??[]).map(x=>x.name);
  const format=names('Format').join(' ').toLowerCase();
  const status=({1:'ongoing',2:'completed',3:'hiatus'} as const)[d.status as 1|2|3]??'unknown';
  return {...m,title:d.title||m.title,thumbnailUrl:thumbnail(d)||m.thumbnailUrl,description:d.description,author:names('Author').join(', '),artist:names('Artist').join(', '),genres:[...names('Genre'),...names('Format')],status,type:format.includes('manhwa')?'manhwa':format.includes('manhua')?'manhua':format.includes('manga')?'manga':undefined};
 },
 async getChapters(m:MangaSummary):Promise<Chapter[]>{
  let cursor:string|undefined;const seen=new Set<string>(),chapters=new Map<string,Chapter>();
  for(let page=0;page<1000;page++){
   const r=await get<{data:Ch[],meta:Meta}>('/v1/chapter/'+encodeURIComponent(id(m.url))+'/list'+(cursor?'?'+q({cursor}):''));
   for(const c of r.data){const date=Date.parse(c.release_date??'');chapters.set(c.chapter_id,{url:c.chapter_id,name:('Chapter '+c.chapter_number+' '+(c.chapter_title??'')).trim(),number:c.chapter_number,uploadedAt:Number.isFinite(date)?date:undefined});}
   if(!r.meta.has_next)return [...chapters.values()];
   cursor=r.meta.next_cursor;if(!cursor||seen.has(cursor))throw Error('Missing or repeated Shinigami chapter cursor');
   seen.add(cursor);
  }throw Error('Chapter pagination limit exceeded');
 },
 async getPages(c:Chapter):Promise<Page[]>{
  const {data:d}=await get<{data:{base_url:string,chapter:{path:string,data:string[]}}}>('/v1/chapter/detail/'+encodeURIComponent(id(c.url)));
  return d.chapter.data.map((name,index)=>({index,imageUrl:d.base_url+d.chapter.path+name}));
 },
 imageHeaders:()=>({Referer:base+'/',DNT:'1','Sec-GPC':'1'}),
 resolveUrl:u=>{const m=u.match(/^https?:\/\/(?:[\w-]+\.)?shinigami\.mx\/series\/([^/?#]+)/);return m?{url:m[1],title:m[1]}:null;},
 getWebUrl:item=>base+('number' in item?'/chapter/':'/series/')+id(item.url),
})});
