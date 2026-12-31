// Direct adaptation of Keiyoushi Shinigami.kt and Dto.kt (Apache-2.0).
// Source revision: de7742e161c23445efffa8891caeefe93f9a9784
import { defineExtension } from '@matane/extension-sdk';
import type { MangaSummary, MangaDetails, MangaPage, Chapter, Page, FilterState, Filter, FilterOption } from '@matane/extension-sdk';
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
async function list(p:number,query='',sort?:string,filters:FilterState={}):Promise<MangaPage>{
 const params:Record<string,string|number>={offset:(p-1)*30,limit:30};
 if(query)params.q=query;if(sort)params.sort=sort;
 const sorting=filters.sort;
 if(typeof sorting==='object'&&sorting!==null&&'value' in sorting&&['latest','new_manga','popularity','rating','title'].includes(sorting.value)){params.sort=sorting.value;params.sort_order=sorting.value==='title'||sorting.ascending?'asc':'desc';}
 for(const key of ['status','min_chapters']){const value=filters[key];if(typeof value==='string'&&value)params[key]=value;}
 for(const key of ['format','type','genre','theme','subformat']){const vals=Object.entries(filters).filter(([k,v])=>k.startsWith(key+':')&&v===true).map(([k])=>k.slice(key.length+1));if(vals.length)params[key]=vals.join(',');}
 const r=await get<{data:Entry[],meta:Meta}>('/v1/manga/list?'+q(params));
 return {items:r.data.map(x=>({url:x.manga_id,title:x.title,thumbnailUrl:thumbnail(x)})),hasNextPage:r.meta.has_next};
}
export default defineExtension({createSource:()=>({
 baseUrl:base,
 getPopular:p=>list(p,'','popularity'),getLatest:p=>list(p,'','latest'),
 search:(query,p,filters:FilterState)=>list(p,query,undefined,filters),
 async getFilters():Promise<Filter[]>{
  const options=(pairs:[string,string][]):FilterOption[]=>pairs.map(([label,value])=>({label,value}));
  const group=(key:string,label:string,values:FilterOption[]):Filter=>({type:'group',label,filters:values.map(v=>({type:'checkbox',id:key+':'+v.value,label:v.label,default:false}))});
  const tax=async(type:string)=>{try{const r=await get<{data:Tax[]}>('/v1/taxonomy/list?'+q({type,limit:100,offset:0}));return r.data.flatMap(v=>v.slug?[{label:v.name,value:v.slug}]:[]);}catch(e){log.warn('Unable to load '+type+' filters',String(e));return [];}};
  const [genre,theme]=await Promise.all([tax('genre'),tax('theme')]);
  return [
   {type:'sort',id:'sort',label:'Sort',options:options([['Latest Updates','latest'],['New Series','new_manga'],['Popularity','popularity'],['Rating','rating'],['A-Z','title']]),default:{value:'latest',ascending:false}},
   {type:'select',id:'status',label:'Status',options:options([['All',''],['Ongoing','ongoing'],['Completed','completed'],['Hiatus','hiatus']]),default:''},
   group('format','Format',options([['Manga','manga'],['Manhwa','manhwa'],['Manhua','manhua']])),
   group('type','Type',options([['Project','project'],['Mirror','mirror']])),
   group('genre','Genre',genre),group('theme','Theme',theme),
   group('subformat','Sub-format',options([['Long Strip','long-strip'],['Web Comic','web-comic'],['Adaptation','adaptation-2'],['Full Color','full-color']])),
   {type:'select',id:'min_chapters',label:'Chapters',options:options([['All',''],['10+','10'],['50+','50'],['100+','100'],['200+','200']]),default:''}
  ];
 },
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
   const r=await get<{data:Ch[],meta:Meta}>('/v1/chapter/'+encodeURIComponent(id(m.url))+'/list?'+q(cursor?{cursor,limit:100}:{limit:100}));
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
