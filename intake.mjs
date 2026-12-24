import {createHash} from 'node:crypto'
import {date} from './public/core.mjs'
import {read,apply} from './store.mjs'
import {parseText,cleanRows,norm,duplicateKey} from './public/intake.mjs'
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
export function prepare(input,state=read()){
 const parsed=input.rows?{rows:input.rows,warnings:[]}:parseText(String(input.text||''))
 const rows=cleanRows(parsed.rows),warnings=[...parsed.warnings],tasks=[],work=new Map(),projects=new Map(),skipped=[]
 const keys=new Map()
 for(const t of state.tasks){
  const project=state.projects.find(p=>p.id===t.project)?.title||''
  keys.set(duplicateKey({kind:t.reminder?'reminder':'task',text:t.title,day:t.day,at:t.at||'',line:t.line||'',project}),t)
 }
 for(const l of state.logs.filter(l=>l.kind==='work'))keys.set(duplicateKey({kind:'work',text:l.text,day:l.day,at:l.time}),l)
 for(const [index,r] of rows.entries()){
  if(['work','total'].includes(r.kind)&&r.day>date())warnings.push('第 '+(index+1)+' 条日志晚于今天，请展开修改日期后再写入。')
  if(r.warning)warnings.push('第 '+(index+1)+' 条 · '+r.warning)
  const key=duplicateKey(r)
  if(keys.has(key)){
   const old=keys.get(key)
   if(old.minutes!=null&&r.minutes!=null&&r.minutes!==old.minutes)warnings.push('已有同名记录，时长不同，保留原记录：'+r.text)
   skipped.push(index);continue
  }
  keys.set(key,r)
  if(['task','reminder'].includes(r.kind)){
   if(r.project&&!projects.has(norm(r.project)))projects.set(norm(r.project),{title:r.project,until:r.until,lines:new Set()})
   if(r.project&&r.line)projects.get(norm(r.project)).lines.add(r.line+' 线'+(r.note?'｜'+r.note:''))
   tasks.push({op:'task',title:r.text,projectName:r.project,line:r.line,active:r.active,k:r.kind==='reminder'?1:0,reminder:r.kind==='reminder',at:r.at,day:r.day,min:r.minutes})
  }else{
   if(!work.has(r.day))work.set(r.day,{day:r.day,entries:[]})
   const w=work.get(r.day)
   if(r.kind==='total'){
    const old=state.days[r.day]?.work
    if(old){
     if(old.minutes!==r.minutes)warnings.push(r.day+' 日合计不一致，保留现有合计。')
     skipped.push(index)
    }else{w.heading=r.text;w.minutes=r.minutes}
   }else w.entries.push({text:r.text,minutes:r.minutes,label:r.project||'工作',time:r.at,ongoing:r.active,warning:r.warning})
  }
 }
 const actions=[]
 for(const [key,p] of projects){
  const existing=state.projects.find(x=>norm(x.title)===key)
  if(!existing)actions.push({op:'project',title:p.title,until:p.until,main:true,note:[...p.lines].join('\n')})
  else if(p.until&&existing.until!==p.until)warnings.push(p.title+' 已存在，不修改原截止日期。')
  for(const t of tasks)if(norm(t.projectName)===key)t.projectName=existing?.title||p.title
 }
 actions.push(...tasks)
 for(const w of work.values()){
  if(!w.entries.length&&!w.heading)continue
  const old=state.days[w.day]?.work
  const total=old?.minutes??w.minutes
  const parts=(old?.itemMinutes||0)+w.entries.reduce((n,x)=>n+(x.minutes||0),0)
  if(total!=null&&total!==parts)warnings.push(w.day+' 日合计 '+total+' 分，分项 '+parts+' 分，保留原值。')
  actions.push({op:'addWork',...w})
 }
 const previewId=digest([state.rev,actions])
 return {rev:state.rev,previewId,rows,skipped,warnings,actions,counts:{projects:actions.filter(x=>x.op==='project').length,tasks:tasks.filter(x=>!x.reminder).length,reminders:tasks.filter(x=>x.reminder).length,workEntries:actions.reduce((n,a)=>n+(a.entries?.length||0),0),workDays:actions.filter(a=>a.op==='addWork').length}}
}
export function intake(input,source='自然语言'){
 const {actions,...p}=prepare(input)
 if(input.dry_run!==false)return p
 if(input.rev!==p.rev||p.previewId!==input.previewId)throw Error('内容或数据版本发生变化，请重新预览')
 if(!actions.length)return {saved:false,rev:p.rev,counts:p.counts,skipped:p.skipped}
 const s=apply(actions,source,p.rev)
 return {saved:true,rev:s.rev,counts:p.counts,skipped:p.skipped}
}
