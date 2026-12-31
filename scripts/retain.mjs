// Keep only packages already signed by this publisher, unchanged, while a port needs review.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { pathToFileURL } from 'node:url';
import { checkArchiveHash, parseRepoIndex, readExtensionArchive, verifyIndexSignature } from '@matane/extension-runtime/repo';

const base = 'https://afadhili.github.io/kei-matane-extensions/';
export const publisher = 'ed25519:xXpIJGSDh4E6vBZrw8zZBoYTSoLWmbqXRoj2p35NdkY=';
async function download(file) {
  const {stdout} = await promisify(execFile)('curl', [
    '-fsSL','--retry','3','--max-time','60','--connect-timeout','15',base+file
  ], {encoding:'buffer',maxBuffer:21*1024*1024});
  return stdout;
}
export function signedIndex(bytes, signature, key=publisher) {
  if (!verifyIndexSignature(bytes,signature.toString().trim(),key)) throw Error('Invalid prior signature');
  const index=parseRepoIndex(bytes);
  if(index.name!=='Kei Matane Direct'||index.publicKey!==key) throw Error('Unexpected publisher or repository');
  return index;
}
export function plan(report, previous, coverage) {
  const fresh=new Set(report.ported.map(item=>item.id));
  const pending=new Map(report.unsupported.map(item=>[item.path,item]));
  const prior=new Map(coverage.ported.map(item=>[item.id,item]));
  const held=[];
  for(const entry of previous.extensions) {
    if(fresh.has(entry.id)) continue;
    const old=prior.get(entry.id);
    const candidate=pending.get(old?.path);
    // Coverage is descriptive only. Signed entries alone authorize package bytes.
    if(!candidate?.sourceId || old.sourceId!==candidate.sourceId ||
       entry.id!=='kei-'+old.path.toLowerCase().replace(/[^a-z0-9-]/g,'-') ||
       old.version!==entry.version || entry.name!==candidate.name ||
       !entry.langs.includes(candidate.lang) || (!entry.nsfw && candidate.nsfw))
      throw Error('Missing or incompatible upstream identity for '+entry.id+'; review required');
    held.push({entry, item:{
      id:entry.id, version:entry.version, path:old.path, kind:old.kind,
      sourceId:candidate.sourceId, fingerprint:old.fingerprint, retained:true,
      lastBuiltRevision:old.lastBuiltRevision ?? coverage.revision, reason:candidate.reason
    }});
  }
  return held;
}
export async function restore(entry,bytes,root) {
  checkArchiveHash(entry,bytes);
  const {files}=await readExtensionArchive(bytes,entry);
  const dir=root+'/'+entry.id;
  await mkdir(dir);
  for(const name of ['manifest.json','index.js','icon.png'])
    if(files[name]) await writeFile(dir+'/'+name,files[name],{flag:'wx'});
}
async function main() {
  const path='generated/coverage.json';
  const report=JSON.parse(await readFile(path,'utf8'));
  const [raw,sig,metadata]=await Promise.all(['index.json','index.json.sig','coverage.json'].map(download));
  const previous=signedIndex(raw,sig);
  const held=plan(report,previous,JSON.parse(metadata));
  const queue=[...held];
  await Promise.all(Array.from({length:5},async()=>{
    while(queue.length) {
      const {entry}=queue.shift();
      await restore(entry,await download(entry.file),'generated/ports');
    }
  }));
  const retainedPaths=new Set(held.map(h=>h.item.path));
  report.rebuiltCount=report.ported.length;
  report.retainedCount=held.length;
  report.unsupported=report.unsupported.filter(item=>!retainedPaths.has(item.path))
    .map(({path,reason})=>({path,reason}));
  for(const {item} of held) {
    console.log('::warning::Retained signed '+item.id+' '+item.version+' pending upstream review');
    report.ported.push(item);
  }
  if(!report.ported.length) throw Error('No extensions to publish');
  console.log('Rebuilt '+report.rebuiltCount+', retained '+held.length+', total '+report.ported.length);
  await writeFile(path,JSON.stringify(report,null,2)+'\n');
}
if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) await main();
