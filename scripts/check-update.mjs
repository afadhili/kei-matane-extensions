// Prevent accidental loss, silent version downgrades, and signing-key rotations.
import {readFileSync} from 'node:fs';
import {signedIndex,publisher} from './retain.mjs';
const next=JSON.parse(readFileSync('public/index.json'));
const base='https://afadhili.github.io/kei-matane-extensions/';
const request=async p=>{
 const r=await fetch(base+p,{signal:AbortSignal.timeout(30000)});
 if(!r.ok)throw Error('Published repository check HTTP '+r.status);
 return Buffer.from(await r.arrayBuffer());
};
const old=signedIndex(await request('index.json'),await request('index.json.sig'));
if(next.publicKey!==publisher)throw Error('Refusing unexpected signing-key rotation');
const held=new Set(JSON.parse(readFileSync('public/coverage.json')).ported.filter(e=>e.retained).map(e=>e.id));
const cmp=(a,b)=>{const x=a.split('.').map(Number),y=b.split('.').map(Number);for(let i=0;i<3;i++)if(x[i]!==y[i])return x[i]-y[i];return 0;};
const map=new Map(next.extensions.map(e=>[e.id,e]));
for(const p of old.extensions){
 const n=map.get(p.id);if(!n)throw Error('Port removed: '+p.id+' (review upstream changes)');
 if(held.has(p.id)&&n.sha256!==p.sha256)throw Error('Retained package changed: '+p.id);
 const c=cmp(n.version,p.version);
 if(c<0||c===0&&n.sha256!==p.sha256)throw Error('Version regression or changed archive without version increment: '+p.id);
}
console.log('Previous signed snapshot: compatibility and version checks passed');
