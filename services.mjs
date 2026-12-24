import {get,set} from './store.mjs'
import {endpoint,syncDav} from './webdav.mjs'
import {checkRelease,version} from './updates.mjs'
import {readFileSync} from 'node:fs'
import path from 'node:path'
const busy=new Set()
const service=(k)=>get('service:'+k)||{on:false}
function status(k){
 const {password,phrase,token,...info}=service(k)
 return {...info,protected:!!(password||phrase||token),report:get('report:'+k)||''}
}
export function serviceInfo(){
 let installed=''
 try{installed=readFileSync(path.join(import.meta.dirname,'data','update','status.txt'),'utf8')}catch{}
 return {dav:status('dav'),github:status('github'),installed,version,conflict:!!get('lastConflict')}
}
export function connections(protect){
 function save(a){
 const k=a.kind
 if(!['dav','github'].includes(k))throw Error('未知服务')
 if(busy.has(k))throw Error('服务工作中，请稍候')
 const old=service(k),next={on:!!a.on}
 if(k==='dav'){
 next.url=a.url.trim();next.user=a.user.trim()
 if(next.url)endpoint(next.url)
 const same=old.url===next.url&&old.user===next.user
 next.password=a.password?protect(a.password):same?old.password:''
 next.phrase=a.phrase?protect(a.phrase):same?old.phrase:''
 if(next.on&&(!next.url||!next.phrase||protect(next.phrase,true).length<12))throw Error('需要有效目录和至少 12 位同步口令')
 }else next.token=a.clear?'':a.token?protect(a.token.trim()):old.token
 set('service:'+k,next)
 set('report:'+k,next.on?'已启用，等待首次连接':'已关闭')
 return serviceInfo()
 }
 async function run(k){
 if(!['dav','github'].includes(k)||!service(k).on)throw Error('请先启用对应服务')
 if(busy.has(k))throw Error('正在执行，请稍候')
 const c=service(k),valid=()=>JSON.stringify(c)===JSON.stringify(service(k))
 busy.add(k)
 let report
 try{
 report=k==='dav'?await syncDav({...c,password:protect(c.password,true),phrase:protect(c.phrase,true)},valid):await checkRelease(protect(c.token,true),valid)
 }catch(e){report='未完成 · '+(/^(WebDAV |GitHub |请使用|无法解密|远端|此服务器|更新|缺少合法|版本|同步文件|数据正在)/.test(e.message)?e.message:'请检查网络、地址、权限和保存的凭据')}
 finally{busy.delete(k)}
 set('report:'+k,new Date().toLocaleString('zh-CN')+' · '+report)
 return serviceInfo()
 }
 function start(){
 for(const [k,interval] of [['dav',120000],['github',21600000]]){
 const tick=()=>{if(service(k).on&&!busy.has(k))run(k).catch(()=>{})}
 setTimeout(tick,7000).unref();setInterval(tick,interval).unref()
 }
 }
 return {run,save,start}
}
