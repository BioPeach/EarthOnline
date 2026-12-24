import {spawn} from 'node:child_process'
import path from 'node:path'
import {get,set,read} from './store.mjs'
import {date} from './public/core.mjs'

export function due(tasks, now, seen) {
 const today=date(0,now), time=now.toTimeString().slice(0,5)
 return tasks.filter(t=>!t.done&&t.reminder&&t.day===today&&(!t.at||time>=t.at)&&seen[t.id]!==today+'@'+(t.at||''))
}
export function startReminderClock(){
 const busy=new Set()
 function check(){
  const seen=get('shown-reminders')||{}
  for(const t of due(read().tasks,new Date(),seen)){
   if(busy.has(t.id))continue
   busy.add(t.id)
   const child=spawn(path.join(import.meta.dirname,'runtime','Reminder.exe'),[t.day,t.at||'全天',t.title],{stdio:['ignore','pipe','ignore']})
   child.stdout.once('data',()=>{
    const shown=get('shown-reminders')||{}
    shown[t.id]=t.day+'@'+(t.at||'')
    set('shown-reminders',shown)
   })
   child.on('error',()=>busy.delete(t.id))
   child.on('exit',()=>busy.delete(t.id))
  }
 }
 check()
 setInterval(check,10000).unref()
}
