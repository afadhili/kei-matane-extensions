// Original compatibility module, based on public Keiyoushi Madara/MangaThemesia source behavior.
// Uses Matane's official CMS templates for details and reading, not community ports.
import { madara, mangaThemesia } from '@matane/extension-templates';
import type { Source, MangaPage, MangaSummary, Chapter } from '@matane/extension-sdk';
type Config = {kind:'Madara'|'MadaraNoAjax'|'MangaThemesia',baseUrl:string,listPath?:string,chapterMode?:'MangaPage'|'MangaAjax'|'AdminAjax',filterNonMangaItems?:boolean};
const trim=(s?:string)=>s?.trim()??'';
export function directTheme(c:Config):Source {
 const archive=c.listPath??'/manga/';
 const base=c.baseUrl;
 const absolute=(p:string)=>/^https?:\/\//i.test(p)?p:base+'/'+p.replace(/^\/+/, '');
 const path=(u:string)=>u.startsWith(base+'/')?u.slice(base.length):u;
 const img=(e:ReturnType<typeof html.load>|null)=>e?.absUrl('data-src')??e?.absUrl('data-lazy-src')??e?.absUrl('src');
 const isMT=c.kind==='MangaThemesia';
 const headers={Referer:base+'/', 'X-Requested-With':'XMLHttpRequest'};
 const template=isMT?mangaThemesia({baseUrl:base,listPath:archive}):madara({baseUrl:base,listPath:archive,chaptersAjax:c.chapterMode==='MangaAjax'?'always':'never',selectors:{item:'.page-item-detail, .manga__item, .c-tabs-item__content'}});
 function parse(doc:ReturnType<typeof html.load>,ajax=false):MangaPage{
  const items:MangaSummary[]=[];
  const selector=isMT?'.utao .uta .imgu, .listupd .bs .bsx, .listo .bs .bsx':'.page-item-detail, .manga__item, .c-tabs-item__content';
  for(const card of doc.select(selector)){
   const link=card.selectFirst(isMT?'a':'.post-title a');
   const href=link?.absUrl('href');const title=trim(isMT?link?.attr('title')||card.selectFirst('.tt')?.text():link?.text());
   if(href&&title&&!items.some(x=>x.url===path(href)))items.push({url:path(href),title,thumbnailUrl:img(card.selectFirst('img'))});
  }
  return {items,hasNextPage:ajax?items.length>=25:!!doc.selectFirst(isMT?'div.pagination .next, div.hpage .r':'a.nextpostslink, a.next.page-numbers, .nav-previous a')};
 }
 async function mt(page:number,query:string,order:string){const url=absolute(archive)+'?page='+page+(query?'&title='+encodeURIComponent(query):'')+(order?'&order='+order:'');return parse(html.load((await http.get(url)).body,{baseUrl:url}));}
 async function ajax(page:number,mode:string,query='',alt=false){
  const fields:Record<string,string>={action:'madara_load_more',page:String(page-1),template:'madara-core/content/content-archive','vars[paged]':'1','vars[template]':'archive','vars[posts_per_page]':'25','vars[post_type]':'wp-manga','vars[post_status]':'publish','vars[manga_archives_item_layout]':'big_thumbnail'};
  if(c.filterNonMangaItems!==false){fields['vars[meta_query][0][key]']='_wp_manga_chapter_type';fields['vars[meta_query][0][value]']='manga';}
  if(mode!=='search'){fields['vars[orderby]']='meta_value_num';fields['vars[meta_key]']=mode==='popular'?'_wp_manga_views':'_latest_update';fields['vars[order]']='DESC';}
  if(query){if(alt){fields['vars[meta_query][alternative][key]']='_wp_manga_alternative';fields['vars[meta_query][alternative][value]']=query;fields['vars[meta_query][alternative][compare]']='LIKE';}else fields['vars[s]']=query;}
  const r=await http.post(base+'/wp-admin/admin-ajax.php',{form:fields},{headers});
  return parse(html.load(r.body,{baseUrl:base}),true);
 }
 async function noAjax(page:number,query:string,order:string){
  const u=query?base+(page>1?'/page/'+page+'/':'/')+'?s='+encodeURIComponent(query)+'&post_type=wp-manga':absolute(archive)+(page>1?'page/'+page+'/':'')+'?m_orderby='+order;
  return parse(html.load((await http.get(u)).body,{baseUrl:u}));
 }
 const getPopular=(p:number)=>isMT?mt(p,'','popular'):c.kind==='Madara'?ajax(p,'popular'):noAjax(p,'','views');
 const getLatest=(p:number)=>isMT?mt(p,'','update'):c.kind==='Madara'?ajax(p,'latest'):noAjax(p,'','latest');
 async function search(query:string,p:number){if(isMT)return mt(p,query,'');if(c.kind==='MadaraNoAjax')return noAjax(p,query,'');const a=await ajax(p,'search',query);if(!query)return a;const b=await ajax(p,'search',query,true);return {items:[...a.items,...b.items.filter(x=>!a.items.some(y=>x.url===y.url))],hasNextPage:a.hasNextPage||b.hasNextPage};}
 async function getChapters(m:MangaSummary):Promise<Chapter[]>{
  if(c.chapterMode!=='AdminAjax')return template.getChapters(m);
  const u=absolute(m.url),doc=html.load((await http.get(u)).body,{baseUrl:u});
  const id=doc.selectFirst('#manga-chapters-holder')?.attr('data-id')??doc.selectFirst('[data-manga-id]')?.attr('data-manga-id');
  if(!id)throw Error('Missing manga ID for AdminAjax');
  const r=await http.post(base+'/wp-admin/admin-ajax.php',{form:{action:'manga_get_chapters',manga:id}},{headers:{...headers,Referer:u}});
  return html.load(r.body,{baseUrl:u}).select('li.wp-manga-chapter').flatMap(el=>{const a=el.selectFirst('a'),href=a?.absUrl('href'),name=trim(a?.text());return href&&name?[{url:path(href),name}]:[]});
 }
 return {...template,getPopular,getLatest,search,getChapters};
}
