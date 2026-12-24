import {readFileSync,existsSync,renameSync,mkdirSync,writeFileSync} from 'node:fs'
import path from 'node:path'
import {spawn} from 'node:child_process'
import {setTimeout as wait} from 'node:timers/promises'
import {unpack,replaceFiles,version} from './updates.mjs'
const root=import.meta.dirname,folder=path.join(root,'data','update'),pending=path.join(folder,'payload')
async function api(method){
 const r=await fetch('http://127.0.0.1:17863/'+method,{headers:{'Content-Type':'application/json','X-Earth':'1'},method:'POST',body:'{}',signal:AbortSignal.timeout(1500)})
 return r.json()
}
async function install(){
 if(!existsSync(pending))return
 const id=Date.now().toString(),backup=path.join(folder,'rollback-'+id)
 const sig=path.join(folder,'signature')
 const bundle=unpack(readFileSync(pending),readFileSync(sig))
 const old=await api('state').catch(()=>null)
 if(old&&old.settings.path!==root)throw Error('端口由其他目录使用')
 if(old){await api('stop');await wait(900)}
 mkdirSync(backup,{recursive:true})
 const restore=replaceFiles(root,bundle,backup)
 let child
 try{
 child=spawn(process.execPath,['--no-warnings','server.mjs'],{cwd:root,windowsHide:true,stdio:'ignore',detached:true})
 child.unref()
 for(let i=0;i<25;i++){
 await wait(300)
 const r=await api('state').catch(()=>null)
 if(r?.settings?.path===root&&r.settings.version===bundle.version){
 renameSync(pending,path.join(backup,'installed.bundle'))
 writeFileSync(path.join(folder,'status.txt'),'已从 v'+version+' 更新至 v'+bundle.version)
 return
 }
 if(child.exitCode!==null)break
 }
 throw Error('新版本未通过启动检查')
 }catch(e){if(child?.exitCode===null)child.kill();await wait(400);restore();throw e}
}
try{await install()}catch{
 if(existsSync(pending))renameSync(pending,pending+'.failed-'+Date.now())
 writeFileSync(path.join(folder,'status.txt'),'自动安装失败，已尝试还原原版本。请检查磁盘和目录权限。')
 process.exitCode=1
}
