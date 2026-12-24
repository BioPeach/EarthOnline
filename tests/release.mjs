import assert from 'node:assert/strict'
import {mkdtempSync,readFileSync,mkdirSync,writeFileSync,existsSync} from 'node:fs'
import {createServer} from 'node:http'
import {spawnSync} from 'node:child_process'
import {tmpdir} from 'node:os'
import path from 'node:path'
import {generateKeyPairSync,sign} from 'node:crypto'
import {gzipSync} from 'node:zlib'
import {date,initial} from '../public/core.mjs'
import {example,parseText} from '../public/intake.mjs'
import {managed,unpack,replaceFiles,newer} from '../updates.mjs'
process.env.EARTH_HOME=mkdtempSync(path.join(process.env.TEST_ROOT||tmpdir(),'earth-test-'))
const {intake}=await import('../intake.mjs')
const {read,get}=await import('../store.mjs')
const {seal,unseal,merge,syncDav}=await import('../webdav.mjs')
const text=example.replace('2032年5月12日',date(-1))
const preview=intake({text})
assert.equal(read().rev,0)
assert.deepEqual(preview.counts,{projects:1,tasks:3,reminders:2,workEntries:2,workDays:1})
assert.equal(preview.skipped.length,0)
const results=intake({...preview,dry_run:false})
assert.ok(results.saved)
assert.equal(read().days[date(-1)].work.minutes,150)
assert.equal(read().tasks.filter(t=>t.line==='A').length,2)
assert.equal(read().tasks.filter(t=>t.active).length,1)
assert.equal(intake({text}).skipped.length,8)
assert.throws(()=>intake({...preview,dry_run:false}))
const cross=parseText('其他提醒\n01/04 周一 20:25：检查打印机','2026-12-31')
assert.equal(cross.rows[0].day,'2027-01-04')
const journal='5 月 1 日工作日志｜约 55 分钟\n23:09–次日 00:05｜杂志，约 55 分钟：本日计约 50 分钟。\n本周工作日志｜汇总\n5/1｜校对杂志'
assert.equal(parseText(journal,'2030-05-07').rows[1].minutes,50)
const recap=parseText('5 月 1 日工作日志｜1 小时\n12:30–13:30｜绘画，1 小时：起稿；上色。\n本周工作日志｜汇总\n5/1｜1 小时：绘画，周一交付。\n5/2｜1 小时：复核。\n5/3 周一｜暂无工时记录','2030-05-07')
assert.equal(recap.rows.length,3)
assert.ok(recap.rows[1].text.includes('；上色'))
const tool=(a)=>JSON.stringify({id:1,method:'tools/call',params:{name:'earth_import',arguments:a}})
function send(a){
 const child=spawnSync(process.execPath,['--no-warnings',path.resolve(import.meta.dirname,'../bridge.mjs')],{input:tool(a)+'\n',encoding:'utf8',windowsHide:true})
 return JSON.parse(JSON.parse(child.stdout).result.content[0].text)
}
const m=send({text:'明天 10:30：浇花'})
assert.equal(m.counts.reminders,1)
assert.ok(send({text:'明天 10:30：浇花',dry_run:false,rev:m.rev,previewId:m.previewId}).saved)
console.log('PASS intake, preview, dedup, cross-year, overnight, MCP')
const pass='only-for-local-testing'
let remote=null,etag=0,forceConflict=false
const dav=createServer(async(req,res)=>{
 if(req.method==='GET'){
 if(!remote){res.writeHead(404);res.end();return}
 res.setHeader('ETag','"'+etag+'"');res.end(remote);return
 }
 if(req.method==='PUT'){
 if(forceConflict){forceConflict=false;res.writeHead(412);res.end();return}
 if(remote?req.headers['if-match']!=='"'+etag+'"':req.headers['if-none-match']!=='*'){res.writeHead(412);res.end();return}
 let raw='';for await(const chunk of req)raw+=chunk
 remote=raw;etag++;res.writeHead(201);res.end()
 }
})
await new Promise(resolve=>dav.listen(0,'127.0.0.1',resolve))
try{
 const config={url:'http://127.0.0.1:'+dav.address().port+'/',user:'demo',password:'',phrase:pass}
 await syncDav(config)
 assert.ok(!remote.includes('浇花'))
 const b=unseal(remote,pass)
 b.profile.identity='插画师';b.tasks[0].title='远端修改'
 remote=seal(b,pass);etag++
 const {apply}=await import('../store.mjs')
 apply([{op:'task',id:'intro0',title:'本机修改'},{op:'task',title:'带上颜料'}])
 forceConflict=true
 await syncDav(config)
 assert.equal(read().profile.identity,'插画师')
 assert.equal(read().tasks[0].title,'远端修改')
 assert.ok(get('lastConflict').state.tasks.some(t=>t.title==='本机修改'))
 assert.ok(unseal(remote,pass).tasks.some(t=>t.title==='带上颜料'))
 await assert.rejects(syncDav({...config,phrase:pass+'oops'}))
 const before=read().rev
 await syncDav(config);assert.equal(read().rev,before)
 const base=initial(),left=structuredClone(base),right=structuredClone(base)
 left.tasks.pop();right.tasks[0].done=date()
 const out=merge(base,left,right).out
 assert.equal(out.tasks.length,3);assert.equal(out.tasks[0].done,date())
}finally{dav.close()}
console.log('PASS loopback WebDAV, encryption, ETag retry, two-side edits, delete, conflict copy')
const {publicKey,privateKey}=generateKeyPairSync('ed25519')
const files=managed.map(k=>[k,Buffer.from('new:'+k).toString('base64')])
const bytes=gzipSync(JSON.stringify({version:'9.9.9',files}))
const signature=sign(null,bytes,privateKey)
assert.throws(()=>unpack(bytes,Buffer.alloc(64),publicKey))
const bundle=unpack(bytes,signature,publicKey)
assert.equal(bundle.entries.size,files.length)
assert.ok(!newer('0.1.0'))
const root=path.join(process.env.EARTH_HOME,'program')
for(const [name] of files){
 const target=path.join(root,name)
 mkdirSync(path.dirname(target),{recursive:true});writeFileSync(target,'old')
}
const restore=replaceFiles(root,bundle,path.join(root,'backup'))
assert.equal(readFileSync(path.join(root,'server.mjs'),'utf8'),'new:server.mjs')
restore()
assert.equal(readFileSync(path.join(root,'server.mjs'),'utf8'),'old')
assert.ok(!existsSync(path.join(root,'data')))
console.log('PASS signature rejection, version comparison, program swap and rollback')
