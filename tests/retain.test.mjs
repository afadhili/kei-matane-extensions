import test from 'node:test';
import assert from 'node:assert/strict';
import {generateRepoKey,signIndex} from '@matane/extension-runtime/repo';
import {plan,restore,signedIndex} from '../scripts/retain.mjs';
const entry={id:'kei-en-demo',name:'Demo',version:'2.1.1',nsfw:false,langs:['en'],apiVersion:1,
 file:'extensions/kei-en-demo-2.1.1.zip',icon:null,sha256:'0'.repeat(64),size:5};
const index={formatVersion:1,name:'Kei Matane Direct',extensions:[entry]};
const old={id:entry.id,version:entry.version,kind:'Madara',path:'en/demo',sourceId:'42'};
const coverage={revision:'original',ported:[old]};
const pending={path:old.path,sourceId:'42',name:'Demo',lang:'en',nsfw:false,reason:'pending review'};
const report={ported:[],unsupported:[pending]};
test('pin signing key and reject altered index bytes',()=>{
 const {publicKey,privateKeyPem}=generateRepoKey();
 const raw=Buffer.from(JSON.stringify({...index,publicKey}));
 const sig=signIndex(raw,privateKeyPem);
 assert.equal(signedIndex(raw,sig,publicKey).publicKey,publicKey);
 assert.throws(()=>signedIndex(Buffer.concat([raw,Buffer.from(' ')]),sig,publicKey));
 assert.throws(()=>signedIndex(raw,sig,generateRepoKey().publicKey));
});
test('retain a previous release across multiple upstream revisions',()=>{
 const [{item}]=plan(report,index,coverage);
 assert.equal(item.version,entry.version);
 assert.equal(item.retained,true);
 assert.equal(plan(report,index,{revision:'second',ported:[item]})[0].item.lastBuiltRevision,'original');
 assert.equal(plan({...report,ported:[old]},index,coverage).length,0);
});
test('fail closed for removals, identity changes and stricter content flags',()=>{
 for(const changes of [{sourceId:'99'},{name:'New'},{lang:'fr'},{nsfw:true}])
   assert.throws(()=>plan({ported:[],unsupported:[{...pending,...changes}]},index,coverage));
 assert.throws(()=>plan({ported:[],unsupported:[]},index,coverage));
});
test('never restore an archive that fails its signed hash',async()=>{
 await assert.rejects(restore(entry,Buffer.from('wrong'),'missing'),/sha256|hash|checksum/i);
});
