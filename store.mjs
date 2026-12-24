import {DatabaseSync} from 'node:sqlite'
import {randomUUID} from 'node:crypto'
import {mkdirSync} from 'node:fs'
import path from 'node:path'
import {date,clock,initial,types,stats,events,clamp,profileFields,preset,policies,summary,plan,interpret} from './public/core.mjs'
const dir=process.env.EARTH_HOME||path.join(import.meta.dirname,'data')
mkdirSync(dir,{recursive:true})
const db=new DatabaseSync(path.join(dir,'earth.sqlite'))
db.exec('PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS kv(k TEXT PRIMARY KEY,v TEXT NOT NULL)')
export const get=k=>JSON.parse(db.prepare('SELECT v FROM kv WHERE k=?').get(k)?.v||'null')
export const set=(k,v)=>db.prepare('INSERT OR REPLACE INTO kv VALUES(?,?)').run(k,JSON.stringify(v))
db.prepare("INSERT OR IGNORE INTO kv VALUES('state',?)").run(JSON.stringify(initial()))
export const read=()=>get('state')
const need=(v,msg='请检查输入内容')=>{if(!v)throw Error(msg);return v}
const str=(v,n=200)=>typeof v==='string'?v.trim().slice(0,n):''
const title=v=>need(str(v),'请填写名称或内容')
const day=v=>!v?date():need(/^\d{4}-\d\d-\d\d$/.test(v)&&date(0,v)===v,'日期格式有误')&&v
const strings=(a,n=12)=>[...new Set((Array.isArray(a)?a:[]).map(x=>str(x,50)).filter(x=>x&&!Object.hasOwn(Object.prototype,x)&&x!=='prototype'))].slice(0,n)
export function config(x){
 const c=preset(Object.hasOwn(policies,x.mode)?x.mode:'平衡探索')
 for(const k of ['weights','minutes','enabled'])if(Array.isArray(x[k])&&x[k].length===4)c[k]=x[k].map(v=>k==='enabled'?!!v:clamp(v,999,1))
 c.level=clamp(x.level||300,9999,10)
 c.carry=x.carry!==false
 c.questions=strings(x.questions,6)
 c.strategy=str(x.strategy,240)
 c.visible=strings(x.visible,24)
 need(c.visible.length,'至少展示一个属性')
 return c
}
function mutate(s,a,source){
 const now=date(),time=clock(),id=randomUUID()
 const log=(kind,label,text,extra={})=>s.logs.unshift({id,kind,label,text,source,day:now,time,...extra})
 const daily=()=>s.days[now]??={}
 const update=vals=>{
 const delta=[]
 for(const [k,v] of Object.entries(vals||{})){
 need(Object.hasOwn(s.values,k)&&Number.isFinite(+v),'属性或数值无效')
 if(s.values[k]!==clamp(v))delta.push(k+' '+s.values[k]+' → '+clamp(v))
 s.values[k]=clamp(v)
 }
 daily().values={...s.values}
 return delta.join('，')
 }
 const task=()=>need(s.tasks.find(t=>t.id===a.id),'找不到任务，请刷新')
 function finish(t,on=true){
 if(!!t.done===on)return
 t.done=on?now:null
 log('task',on?'完成任务':'撤销完成',t.title+'  '+(on?'+':'−')+t.xp+' XP',{task:t.id})
 }
 const intro=link=>{const t=s.tasks.find(t=>t.link===link);if(t&&!t.done)finish(t)}
 switch(a.op){
 case 'addWork':{
 const key=day(a.day)
 need(key<=now&&Array.isArray(a.entries),'工作记录不能晚于今天，请核对日期')
 const record=s.days[key]??={}
 const w=record.work??={heading:str(a.heading,1800)||key+' 工作日志',minutes:a.minutes??null,itemMinutes:null,audit:[],declared:!!a.heading}
 const prior=s.logs.filter(l=>l.day===key&&l.kind==='work')
 for(const x of a.entries){
  need(!x.time||/^([01]\d|2[0-3]):[0-5]\d$/.test(x.time))
  const entry={id:randomUUID(),source,kind:'work',day:key,time:x.time||'',label:title(x.label),text:need(str(x.text,1800)),minutes:x.minutes,ongoing:!!x.ongoing,block:1+Math.max(0,...prior.map(l=>l.block||0))}
  prior.push(entry);s.logs.push(entry)
  if(x.warning)w.audit.push(str(x.warning))
 }
 w.itemMinutes=prior.some(x=>x.minutes!=null)?prior.reduce((n,x)=>n+(x.minutes||0),0):null
 if(w.declared===false)w.minutes=w.itemMinutes
 if(w.itemMinutes!=null&&w.minutes!=null&&w.itemMinutes!==w.minutes)w.audit.push('原文合计 '+w.minutes+' 分，分项 '+w.itemMinutes+' 分。')
 s.logs.sort((a,b)=>b.day.localeCompare(a.day)||b.time.localeCompare(a.time))
 break}

 case 'workday':{
 const {entries,day:rawDay,heading,minutes,itemMinutes,audit,block,week}=a.row
 const key=day(rawDay)
 need(key<=now&&Array.isArray(entries)&&Array.isArray(audit))
 const record=s.days[key]??={}
 need(!record.work||record.work.digest===a.digest,'已有其他版本的工作日志')
 record.work={heading,minutes,itemMinutes,audit,block,week,digest:a.digest,sourceFile:a.sourceFile}
 for(const x of entries){
  need((x.time===''||/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(x.time))&&typeof x.text==='string'&&x.text.length<2000)
  need(!s.logs.some(l=>l.digest===a.digest&&l.block===x.block),'工作日志已存在')
  s.logs.push({id:randomUUID(),day:key,source,kind:'work',time:x.time,label:title(x.label),text:x.text,block:x.block,minutes:x.minutes,elapsed:x.elapsed,ongoing:!!x.ongoing,digest:a.digest})
 }
 s.logs.sort((a,b)=>b.day.localeCompare(a.day)||b.time.localeCompare(a.time))
 break}

 case 'portrait':s.insight=str(a.text,1500);log('profile','更新画像',s.insight);break
 case 'profile':
 s.insight=''
 s.profile=Object.fromEntries(Object.keys(profileFields).map(k=>[k,str(a[k],k==='name'?18:240)]))
 need(s.profile.name,'请填写昵称')
 intro('profile');log('profile','角色档案','更新了个人画像与阶段重点');break
 case 'project':{
 const p=a.id?need(s.projects.find(x=>x.id===a.id)):{id}
 Object.assign(p,{title:title(a.title),main:!!a.main,until:a.until?day(a.until):'',note:str(a.note)})
 if(!a.id)s.projects.push(p)
 const steps=Array.isArray(a.steps)?a.steps:[]
 for(const x of strings(steps,25))mutate(s,{op:'task',k:p.main?0:2,title:x,project:p.id,day:a.day},source)
 for(const x of steps.filter(x=>x&&typeof x==='object').slice(0,40)){
 mutate(s,{op:'task',k:p.main?0:2,title:x.title,project:p.id,day:x.day??a.day,line:x.line,active:x.active},source)
 }
 log('project','项目更新',p.title);break}
 case 'task':{
 const t=a.id?task():{id}
 const k=clamp(a.k,3)
 const project=s.projects.find(p=>p.id===a.project||(a.projectName&&p.title===a.projectName))?.id||''
 const planned=a.day===''?'':day(a.day)
 const at=str(a.at,5)
 need(!at||/^([01]\d|2[0-3]):[0-5]\d$/.test(at),'时间格式应为 HH:mm')
 const reminder=!!(a.reminder||at)
 need(!reminder||planned,'提醒需要选择日期')
 Object.assign(t,{title:title(a.title),k,day:planned,at,reminder,active:!!a.active,line:str(a.line??t.line,24),min:(a.min===null||a.min===''||((!planned||reminder)&&a.min===undefined))?null:clamp(a.min??s.config.minutes[k],1440,1),xp:clamp(a.xp??s.config.weights[k],999),project})
 if(!a.id)s.tasks.push(t)
 else t.link=''
 log('edit',a.id?'修改任务':'新增任务',t.title+' · '+(t.day||'日期待定')+(t.at?' '+t.at:''),{task:t.id});break}
 case 'move':{const t=task();need(!t.done);t.day=day(a.day);log('edit','调整日期',t.title+' · '+t.day);break}
 case 'complete':finish(task());break
 case 'undo':finish(task(),false);break
 case 'remove':{let t=task();need(!t.done,'请先撤销完成');s.tasks=s.tasks.filter(x=>x!==t);log('edit','删除任务',t.title);break}
 case 'event':{
 const label=events.includes(a.label)?a.label:events[0]
 const text=title(a.text||label)
 const delta=update(a.values)
 log('event',label,text,{delta});break}
 case 'stat':case 'panel':{
 if(a.op==='panel'){
 const keys=strings(a.visible,24)
 need(keys.length,'至少保留一个属性')
 for(const k of keys)if(!Object.hasOwn(s.values,k))s.values[k]=50
 s.config.visible=keys
 }
 const delta=update(a.op==='stat'?{[a.key]:a.value}:a.values)
 log('stat','状态调整',delta||'更新了面板显示');break}
 case 'morning':{
 const values=a.values||{}
 const sleep=Math.max(0,Math.min(24,Number(a.sleep)||0))
 const delta=update({...values,睡眠:clamp(sleep*12.5)})
 daily().morning={sleep,values:{...s.values},goal:str(a.goal),schedule:str(a.schedule),block:str(a.block),answers:s.config.questions.map((q,i)=>[q,str(a.answers?.[i])])}
 intro('morning');log('morning','晨间规划',str(a.goal)||'确认今日状态',{delta});break}
 case 'evening':{
 const delta=update(a.values)
 const txt=str(a.summary,2000)||summary(s)
 daily().review=txt
 log('evening','晚间复盘',txt,{delta});break}
 case 'config':
 s.config=config(a.config)
 for(const k of s.config.visible)if(!Object.hasOwn(s.values,k))s.values[k]=50
 intro('templates');log('config','应用模板',s.config.mode);break
 case 'xp':{
 const change=clamp(a.amount,9999,-9999)
 need(change);need(s.adjust+s.tasks.reduce((n,t)=>n+(t.done?t.xp:0),0)+change>=0,'修正后总经验不能小于 0');s.adjust+=change
 log('xp','经验修正',(change>0?'+':'')+change+' XP · '+title(a.text));break}
 default:throw Error('不支持的操作')
 }
}
export function apply(actions,source='本机',rev){
 db.exec('BEGIN IMMEDIATE')
 try{
 const s=read()
 if(rev!=null)need(rev===s.rev,'其他助手刚更新了记录，请刷新后重试')
 need(Array.isArray(actions)&&actions.length&&actions.length<=500)
 for(const a of actions)mutate(s,a,source)
 s.rev++
 set('state',s);db.exec('COMMIT')
 return s
 }catch(e){db.exec('ROLLBACK');throw e}
}
export function saveMerge(rev,out,key,conflicts,changed){
 db.exec('BEGIN IMMEDIATE')
 try{
 const current=read()
 if(current.rev!==rev){db.exec('ROLLBACK');return false}
 if(changed){
 const backups=get('syncBackups')||[]
 backups.unshift({time:new Date().toISOString(),conflicts,state:current})
 set('syncBackups',backups.slice(0,6))
 if(conflicts.length)set('lastConflict',backups[0])
 set('state',{...out,rev:rev+1})
 }
 set('davBase',{key,base:out})
 db.exec('COMMIT')
 return true
 }catch(e){db.exec('ROLLBACK');throw e}
}
export function context(s=read()){
 const recent=s.logs.filter(l=>l.day>=date(-29))
 const observations=Object.values(s.days).filter(d=>d.values).slice(-30)
 const month={
  daysReported:observations.length,
  averages:observations.length?Object.fromEntries(stats.slice(0,6).map(k=>[k,Math.round(observations.reduce((sum,d)=>sum+d.values[k],0)/observations.length)])):{},
  events:Object.fromEntries(events.map(k=>[k,recent.filter(l=>l.kind==='event'&&l.label===k).length])),
  completed:types.map((label,i)=>[label,s.tasks.filter(t=>t.done&&t.done>=date(-29)&&t.k===i).length])
 }
 return {today:date(),rev:s.rev,month,insight:s.insight,profile:s.profile,config:s.config,values:s.values,projects:s.projects,tasks:s.tasks.filter(t=>!t.done||t.done===date()).slice(-80),recent:Object.entries(s.days).slice(-7),logs:s.logs.slice(0,20),strategy:plan(s).answer}
}
export function assistant(input,source='MCP'){
 const s=read()
 if(input.op==='context')return context(s)
 if(input.op==='plan')return plan(s)
 const actions=input.op==='text'?interpret(s,title(input.text)).actions:input.actions||[input]
 for(const a of actions)need(['task','event','complete','stat','move','morning','evening','project'].includes(a.op)&&!(a.op==='task'&&a.id),'助手无权执行此操作')
 if(input.preview||!actions.length)return {actions,advice:plan(s).answer,rev:s.rev}
 const updated=apply(actions,source,input.rev??s.rev)
 return {saved:true,rev:updated.rev,changes:updated.logs.slice(0,updated.logs.length-s.logs.length),strategy:plan(updated).answer}
}

