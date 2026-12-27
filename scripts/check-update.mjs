// Prevent accidental loss, silent version downgrades, and signing-key rotations.
import {readFileSync} from 'node:fs';
import {createPublicKey,verify} from 'node:crypto';
const next=JSON.parse(readFileSync('public/index.json'));
const base='https://afadhili.github.io/kei-matane-extensions/';
const request=async p=>{
 const r=await fetch(base+p,{signal:AbortSignal.timeout(30000)});
 if(!r.ok)throw Error('Published repository check HTTP '+r.status);
 return Buffer.from(await r.arrayBuffer());
};
const raw=await request('index.json'),old=JSON.parse(raw);
if(old.name!=='Kei Matane Direct'){
 if(old.name!=='Kei Matane Extensions')throw Error('Unexpected existing repository');
 console.log('Approved migration from community snapshot to direct port namespace');
 process.exit(0);
}
if(old.publicKey!==next.publicKey)throw Error('Refusing unexpected signing-key rotation');
const key=createPublicKey({key:Buffer.concat([Buffer.from('302a300506032b6570032100','hex'),Buffer.from(old.publicKey.slice(8),'base64')]),format:'der',type:'spki'});
if(!verify(null,raw,key,Buffer.from((await request('index.json.sig')).toString().trim(),'base64')))throw Error('Previous signature invalid');
const cmp=(a,b)=>{const x=a.split('.').map(Number),y=b.split('.').map(Number);for(let i=0;i<3;i++)if(x[i]!==y[i])return x[i]-y[i];return 0;};
const map=new Map(next.extensions.map(e=>[e.id,e]));
for(const p of old.extensions){
 const n=map.get(p.id);if(!n)throw Error('Port removed: '+p.id+' (review upstream changes)');
 const c=cmp(n.version,p.version);
 if(c<0||c===0&&n.sha256!==p.sha256)throw Error('Version regression or changed archive without version increment: '+p.id);
}
console.log('Previous signed snapshot: compatibility and version checks passed');
