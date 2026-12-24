import {randomBytes,scryptSync,createCipheriv,createDecipheriv,createHash} from 'node:crypto'
import {isDeepStrictEqual as equal} from 'node:util'
import {initial} from './public/core.mjs'
import {get,read,saveMerge} from './store.mjs'
const hash=x=>createHash('sha256').update(x).digest('hex')
const text=b=>b.toString('base64'),buf=s=>Buffer.from(s,'base64')
const secret=(pass,salt)=>scryptSync(pass,salt,32,{N:32768,r:8,p:1,maxmem:64*1024*1024})
export function seal(value,pass){
 const salt=randomBytes(16),iv=randomBytes(12)
 const c=createCipheriv('aes-256-gcm',secret(pass,salt),iv)
 const data=Buffer.concat([c.update(JSON.stringify(value),'utf8'),c.final()])
 return JSON.stringify({v:1,salt:text(salt),iv:text(iv),tag:text(c.getAuthTag()),data:text(data)})
}
export function unseal(body,pass){
 try{
 const b=JSON.parse(body)
 if(b.v!==1)throw Error()
 const c=createDecipheriv('aes-256-gcm',secret(pass,buf(b.salt)),buf(b.iv))
 c.setAuthTag(buf(b.tag))
 const s=JSON.parse(Buffer.concat([c.update(buf(b.data)),c.final()]).toString())
 if(!Array.isArray(s.tasks)||!Array.isArray(s.logs)||!Array.isArray(s.projects)||!s.days||!s.config||!s.values)throw Error()
 return s
 }catch{throw Error('无法解密远端数据，请核对同步口令。已停止写入。')}
}
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)
const index=list=>Object.fromEntries(list.map(item=>[item.id,item]))
const safe=k=>!['__proto__','constructor','prototype'].includes(k)
export function merge(base,local,remote){
 const conflicts=[]
 function join(b,l,r,k){
  if(equal(l,r)||equal(r,b))return l
  if(equal(l,b))return r
  if(object(l)&&object(r)&&(b===undefined||object(b))){
   const out={}
   for(const field of new Set([...Object.keys(l),...Object.keys(r)])){
    if(!safe(field))continue
    const x=join(b?.[field],l[field],r[field],k+'.'+field)
    if(x!==undefined)out[field]=x
   }
   return out
  }
  conflicts.push(k)
  return r
 }
 const out={start:[local.start,remote.start].sort()[0]}
 for(const k of ['profile','values','config','days','adjust','insight']){
 const x=join(base[k],local[k],remote[k],k)
 if(x!==undefined)out[k]=x
 }
 for(const k of ['tasks','projects','logs']){
 const rows=join(index(base[k]),index(local[k]),index(remote[k]),k)
 out[k]=Object.values(rows)
 }
 out.logs.sort((a,b)=>b.day.localeCompare(a.day)||b.time.localeCompare(a.time)||a.id.localeCompare(b.id))
 // A fresh device's starter tasks must not resurrect deleted tasks.
 return {out,conflicts}
}
function business(s){
 const {tasks,projects,logs,days,config,profile,values,adjust,insight,start}=s
 return JSON.parse(JSON.stringify({tasks,projects,logs,days,config,profile,values,adjust,insight,start}))
}
export function endpoint(url){
 const u=new URL(url)
 if((u.protocol!=='https:'&&!(u.protocol==='http:'&&['localhost','127.0.0.1','[::1]'].includes(u.hostname)))||u.username||u.password||u.search||u.hash)throw Error('请使用 HTTPS 的 WebDAV 文件夹地址')
 u.pathname=u.pathname.replace(/\/?$/,'/')+'earth-online-v1.enc'
 return u.href
}
export async function syncDav({url,user,password,phrase},stillValid=()=>true){
 if(!phrase||phrase.length<12)throw Error('请使用至少 12 位的独立同步口令')
 const address=endpoint(url),key=hash(address+'|'+user)
 const headers=user?{Authorization:'Basic '+text(Buffer.from(user+':'+password))}:{}
 const request=opts=>fetch(address,{...opts,headers:{...headers,...opts.headers},redirect:'error',signal:AbortSignal.timeout(25000)})
 for(let round=0;round<3;round++){
 const res=await request({method:'GET'})
 const prior=get('davBase'),cached=prior?.key===key?prior:null
 if(!res.ok&&res.status!==404)throw Error('WebDAV 读取失败 HTTP '+res.status)
 if(res.status===404&&cached)throw Error('远端同步文件消失，已暂停覆盖。请检查目录或还原远端文件。')
 const tag=res.headers.get('etag')
 if(res.ok&&(!tag||!/^"[^"]+"$/.test(tag)))throw Error('此服务器未提供强 ETag，已停止自动合并')
 if(Number(res.headers.get('content-length'))>32000000)throw Error('远端文件超过大小限制')
 const remote=res.ok?unseal(await res.text(),phrase):null
 const snap=read(),local=business(snap),base=cached?.base||business(initial())
 if(!cached)for(const t of base.tasks)t.day=local.tasks.find(x=>x.id===t.id)?.day||t.day
 const {out,conflicts}=!remote?{out:local,conflicts:[]}:!snap.rev&&!cached?{out:remote,conflicts:[]}:merge(base,local,remote)
 if(!stillValid())throw Error('设置已变化，请重新同步')
 if(!equal(remote,out)){
 const data=seal(out,phrase)
 if(data.length>32000000)throw Error('同步文件超过大小限制')
 const put=await request({method:'PUT',headers:{'Content-Type':'application/octet-stream',...(tag?{'If-Match':tag}:{'If-None-Match':'*'})},body:data})
 if([409,412].includes(put.status))continue
 if(!put.ok)throw Error('WebDAV 写入失败 HTTP '+put.status)
 }
 if(!stillValid())throw Error('设置已变化，请重新同步')
 if(!saveMerge(snap.rev,out,key,conflicts,!equal(local,out)))continue
 return '已同步 '+out.tasks.length+' 项任务、'+out.logs.length+' 条记录'+(conflicts.length?'，'+conflicts.length+' 处冲突已保留本机副本':'')
 }
 throw Error('数据正在被其他设备修改，请稍后重试')
}
