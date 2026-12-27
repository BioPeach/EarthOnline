// Isolate the store and stand in for the native, always-on-top reminder dialog.
import assert from 'node:assert/strict'
import {mkdtempSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import cp from 'node:child_process'
import {syncBuiltinESMExports} from 'node:module'
import {EventEmitter} from 'node:events'
import {setTimeout as delay} from 'node:timers/promises'
import {date} from '../public/core.mjs'
process.env.EARTH_HOME=mkdtempSync(join(process.env.TEST_ROOT||tmpdir(),'earth-lifetime-'))
const original=cp.spawn
const {read,set}=await import('../store.mjs')
set('state',{...read(),tasks:[{id:'sim',title:'test',day:date(),reminder:true}]})
let shown=0,closed=0
try{
 cp.spawn=(file,args)=>{
  assert.ok(file.endsWith('Reminder.exe'))
  assert.equal(args[2],'test')
  shown++
  return Object.assign(new EventEmitter(),{pid:123,stdout:new EventEmitter(),exitCode:null,kill(){closed++;this.emit('close')}})
 }
 syncBuiltinESMExports()
 const {startReminderClock}=await import('../reminders.mjs')
 const stop=startReminderClock()
 assert.equal(shown,1)
 stop()
 assert.equal(closed,1)
 console.log('PASS pending reminder dismissed')
}finally{cp.spawn=original;syncBuiltinESMExports()}
// Exercise the window lease on a private test port.
const port=String(20000+Math.floor(Math.random()*20000))
const server=cp.spawn(process.execPath,['--no-warnings',join(import.meta.dirname,'../server.mjs')],{
 windowsHide:true,env:{...process.env,EARTH_PORT:port},stdio:['ignore','pipe','inherit']})
const open=()=>fetch('http://127.0.0.1:'+port+'/window-session',{method:'POST',headers:{'x-earth':'1','content-type':'application/json'},body:'{}',signal:AbortSignal.timeout(16000)})
try{
 await new Promise((ok,fail)=>{server.stdout.once('data',ok);server.once('exit',()=>fail(Error('Startup failed')))})
 const a=await open(),b=await open()
 assert.ok(a.ok&&b.ok)
 await a.body.cancel()
 await delay(3400)
 assert.equal(server.exitCode,null)
 await b.body.cancel()
 await delay(300)
 const afterRefresh=await open()
 await delay(3200)
 assert.equal(server.exitCode,null)
 await afterRefresh.body.cancel()
 for(let i=0;i<60&&server.exitCode===null;i++)await delay(100)
 assert.equal(server.exitCode,0)
 console.log('PASS multiple windows, reload and shutdown')
}finally{if(server.exitCode===null)server.kill()}
