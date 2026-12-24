import {verify} from 'node:crypto'
import {gunzipSync} from 'node:zlib'
import {readFileSync,writeFileSync,mkdirSync,renameSync,lstatSync} from 'node:fs'
import path from 'node:path'
export const version='1.1.0'
export const repository='BioPeach/EarthOnline'
export const managed=['server.mjs','store.mjs','reminders.mjs','bridge.mjs','intake.mjs','webdav.mjs','updates.mjs','install.mjs','services.mjs','public/app.mjs','public/core.mjs','public/intake.mjs','public/styles.css','public/index.html','public/avatar.svg','public/pixel.svg','public/forest.svg','public/camp.png','public/icons.svg','runtime/Reminder.exe','连接助手.cmd','使用说明.md','Lucide-LICENSE.txt']
const root=import.meta.dirname
export function newer(next,current=version){
 if(!/^\d{1,5}\.\d{1,5}\.\d{1,5}$/.test(next))return false
 const a=next.split('.').map(Number),b=current.split('.').map(Number)
 for(let i=0;i<3;i++)if(a[i]!==b[i])return a[i]>b[i]
 return false
}
export function unpack(bytes,signature,key=readFileSync(path.join(root,'release.pub'))){
 if(!verify(null,bytes,key,signature))throw Error('更新签名不匹配，下载已拒绝')
 const obj=JSON.parse(gunzipSync(bytes,{maxOutputLength:64000000}))
 if(!newer(obj.version)||!Array.isArray(obj.files)||obj.files.length!==managed.length)throw Error('版本或文件数量不匹配')
 const entries=new Map(obj.files.map(([name,value])=>[name,Buffer.from(value,'base64')]))
 if(!managed.every(k=>entries.get(k)?.length>0))throw Error('更新包不完整')
 return {version:obj.version,entries}
}
async function fetchGithub(url,token,binary=false){
 const res=await fetch(url,{headers:{Accept:binary?'application/octet-stream':'application/vnd.github+json',...(token?{Authorization:'Bearer '+token}:{})},redirect:'manual',signal:AbortSignal.timeout(45000)})
 if(binary&&res.status===302){
 const target=new URL(res.headers.get('location'))
 if(target.protocol!=='https:'||!target.hostname.endsWith('.githubusercontent.com'))throw Error('下载地址无效')
 const dl=await fetch(target,{redirect:'error',signal:AbortSignal.timeout(90000)})
 if(!dl.ok)throw Error('下载失败 HTTP '+dl.status)
 return Buffer.from(await dl.arrayBuffer())
 }
 if(!res.ok)throw Error('GitHub HTTP '+res.status+'，私有仓库需要读取 Contents 的权限')
 return binary?Buffer.from(await res.arrayBuffer()):res.json()
}
export async function checkRelease(token,valid=()=>true){
 const api='https://api.github.com/repos/'+repository+'/releases'
 const latest=await fetchGithub(api+'/latest',token)
 const next=latest.tag_name.replace(/^v/,'')
 if(!newer(next))return '当前已是最新稳定版 v'+version
 const asset=async name=>{
 const match=latest.assets.find(x=>x.name===name)
 if(!match||match.size>32000000||!Number.isSafeInteger(match.id))throw Error('缺少合法的更新附件')
 return fetchGithub(api+'/assets/'+match.id,token,true)
 }
 const bytes=await asset('EarthOnline.bundle.gz'),sig=await asset('EarthOnline.bundle.sig')
 const verified=unpack(bytes,sig)
 if(verified.version!==next)throw Error('版本标签与签名不一致')
 if(!valid())throw Error('更新设置已变更')
 const pending=path.join(root,'data','update')
 mkdirSync(pending,{recursive:true})
 writeFileSync(path.join(pending,'next'),bytes)
 writeFileSync(path.join(pending,'signature'),sig)
 renameSync(path.join(pending,'next'),path.join(pending,'payload'))
 return '已验证 v'+next+'，将在下一次启动时自动安装'
}
export function replaceFiles(base,bundle,backup){
 const done=[]
 const restore=()=>{
 for(const name of [...done].reverse()){
 const dest=path.join(base,name)
 writeFileSync(dest+'.restore',readFileSync(path.join(backup,name)),{flag:'wx'})
 renameSync(dest+'.restore',dest)
 }
 }
 try{
 for(const name of managed){
 const dest=path.join(base,name),prev=path.join(backup,name)
 if(lstatSync(dest).isSymbolicLink()||lstatSync(path.dirname(dest)).isSymbolicLink())throw Error('更新目标不可为链接')
 const data=readFileSync(dest),next=bundle.entries.get(name)
 if(data.equals(next))continue
 mkdirSync(path.dirname(prev),{recursive:true})
 writeFileSync(prev,data,{flag:'wx'})
 writeFileSync(dest+'.upgrade',next,{flag:'wx'})
 renameSync(dest+'.upgrade',dest)
 done.push(name)
 }
 return restore
 }catch(e){restore();throw e}
}
