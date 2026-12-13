import {external} from './network.js'
import {execute} from './engine.js'
import {templates} from './catalog.js'
import assert from 'node:assert/strict'
for(const index of [6,11]){
 const f=structuredClone(templates[index])
 if(index===6)f.nodes[3].c.value=0
 const logs=await execute(f,(type,c,d,s)=>type==='Inbox'?d:external(type,c,d,s,true),()=>{},AbortSignal.timeout(20000),true)
 assert.equal(logs[1].output.status,200)
 assert.ok(logs.some(l=>l.type==='Inbox'&&l.status==='done'))
 if(index===6)assert.ok(Number(logs[2].output.price)>0)
 console.log(logs[1].type,logs[1].output.at,logs[1].output.status,logs[2].output.price??'public commit')
}
