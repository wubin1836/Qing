const test=require('node:test'),assert=require('node:assert/strict')
const {credentials}=require('../app/vault.cjs')
const {session}=require('../app/session.cjs')
const {samples}=require('../app/routes.js')
function fixture(timeout){
 const calls=[]
 const settings={keys:{api:'AQID'}}
 const vault=credentials({
  decryptStringAsync:data=>new Promise((ok,fail)=>calls.push({ok,fail,data})),
  isAsyncEncryptionAvailable:async()=>false,
  encryptStringAsync:()=>assert.fail('Cannot store unencrypted data')
 },settings,{},timeout)
 return {vault,settings,calls}
}
test('Saved provider status does not open Keychain. Unlock requests are coalesced.',async()=>{
 const {vault,calls}=fixture()
 assert.equal(vault.status('api'),'saved')
 assert.equal(vault.status('mcp'),'empty')
 assert.equal(calls.length,0)
 const a=vault.unlock('api'),b=vault.unlock('api')
 assert.equal(calls.length,1)
 calls[0].ok({result:'synthetic'})
 assert.deepEqual(await Promise.all([a,b]),['synthetic','synthetic'])
 assert.equal(vault.status('api'),'ready')
 assert.equal(await vault.unlock('api'),'synthetic')
 assert.equal(calls.length,1)
})
test('Failed storage never creates a plaintext fallback or damages an existing binding',async()=>{
 const {vault,calls,settings}=fixture()
 await assert.rejects(vault.seal('synthetic'),/未保存/)
 const p=vault.unlock('api')
 calls[0].fail(Error('private details'))
 await assert.rejects(p,e=>e.message.includes('未解锁')&&!e.message.includes('private details'))
 assert.equal(settings.keys.api,'AQID')
 assert.equal(vault.status('api'),'saved')
})
test('Late Keychain response cannot revive a removed or replaced binding',async()=>{
 const {vault,calls,settings}=fixture()
 const p=vault.unlock('api')
 delete settings.keys.api;vault.forget('api')
 calls[0].ok({result:'stale'})
 await assert.rejects(p,/改变/)
 assert.equal(vault.status('api'),'empty')
})
test('Expired prompt is retryable and ignores a late answer',async()=>{
 const {vault,calls}=fixture(22)
 await assert.rejects(vault.unlock('api'),/未解锁/)
 const retry=vault.unlock('api')
 calls[0].ok({result:'stale'})
 calls[1].ok({result:'new'})
 assert.equal(await retry,'new')
 assert.equal(await vault.unlock('api'),'new')
})
test('Local plans never need a key. Cancel during unlock prevents a late model call.',async()=>{
 let requests=0
 const {vault,calls}=fixture()
 const a=session({native:()=>assert.fail('no OS events'),ask:async()=>{requests++;return {reason:'test'}},
 getConfig:need=>need?vault.unlock('api').then(key=>({provider:'api',key})):{provider:'api'}})
 assert.equal((await a.send({mode:'act',task:samples[0][4]})).action,'route')
 assert.equal(calls.length,0)
 const waiting=a.send({mode:'ask',task:'给我推荐一个菜名'})
 assert.equal(calls.length,1)
 a.abort()
 calls[0].ok({result:'synthetic'})
 await assert.rejects(waiting,/停止/)
 assert.equal(requests,0)
})
