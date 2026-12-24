export const types=['主线','必要','可选','恢复']
export const stats=['生命','精力','心情','专注','压力','睡眠','清醒','执行力','自律','抗压','财务安全感','社交电量']
export const events=['日常活动','临时会议','情绪波动','身体不适','突发机会','人际冲突','精力下降','重要进展','放松休息']
export const policies={
 '平衡探索':['推进今天最重要的事','处理一件必要事项','给明天留一条提示','离开屏幕，走动一下'],
 '博士论文冲刺模式':['写出一个段落的论点','核对一条关键引用','整理下一节提纲','起身远眺，活动肩颈'],
 '高压职场恢复模式':['只交付最小可用版本','确认今天的截止时间','整理非紧急消息','安排一段不被打扰的休息'],
 '低负担专注模式':['专心做一件小事','关闭非必要通知','写下下一步','安静坐一会儿'],
 '自由职业者工作流':['推进最优先的交付','确认客户反馈','整理作品集','到户外散步'],
 '财务重整计划':['梳理本周必要支出','核对到期账单','归类一笔消费','享受一次免费休闲活动']
}
export function date(n=0,base=new Date()){
 const d=typeof base==='string'?new Date(base+'T12:00:00'):new Date(base)
 d.setDate(d.getDate()+n)
 return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')
}
export const clamp=(v,max=100,min=0)=>Math.max(min,Math.min(max,Math.round(Number(v)||0)))
export const clock=()=>new Date().toTimeString().slice(0,5)
export function preset(mode='平衡探索'){
 return {mode,visible:stats.slice(0,5),weights:[50,30,15,20],minutes:[25,15,10,10],level:300,questions:[],enabled:[true,true,true,true],strategy:'量力而行，优先保证休息。',carry:true}
}
export function initial(){
 const day=date()
 return {profile:{},config:preset(),start:day,values:Object.fromEntries(stats.map((s,i)=>[s,[90,75,80,65,30,75][i]??50])),tasks:[
 ['建立我的角色档案',0,5,'profile'],['制定今天的行动计划',1,5,'morning'],['探索成长模板',2,5,'templates'],['散步 10 分钟，放松身心',3,10,'']
 ].map(([title,k,min,link],i)=>({title,k,min,link,day,id:'intro'+i,xp:[50,30,15,20][k],project:''})),projects:[],logs:[],days:{},adjust:0,rev:0}
}
export const earned=s=>s.adjust+s.tasks.reduce((n,t)=>n+(t.done?t.xp:0),0)
export const tasks=(s,d=date())=>s.tasks.filter(t=>t.done?t.done===d:t.day===d||(s.config.carry&&!!t.day&&t.day<d))
export const profileFields={name:'旅行者昵称',identity:'当前身份',goal:'长期目标',work:'学习或工作方向',time:'可用时间',resources:'可用资源',health:'健康与休息',limits:'现实限制与困扰',likes:'偏好与习惯'}
export function portrait(s){
 const p=s.profile
 return [p.identity||'自由探索者',p.work,p.likes].filter(Boolean).join(' · ')+'。阶段重点是'+(p.goal||'找到适合自己的节奏')+'。'+(p.resources?'可利用'+p.resources+'。':'')+(p.time?'可用时间为'+p.time+'。':'')+'留意'+([p.limits,p.health].filter(Boolean).join('、')||'连续忙碌带来的精力消耗')+'。建议关注'+(p.health?'睡眠、精力和压力':p.limits?'压力、心情和专注':'精力、心情和专注')+'。'
}
export const examples=['今天专注写作 25 分钟','明天提醒我整理笔记','记录：刚开完会，精力下降了','今天怎么安排？']
export function trend(s,key='精力',n=7){
 const a=Array.from({length:n},(_,i)=>s.days[date(i-n)]?.values?.[key]).filter(Number.isFinite)
 return a.length?Math.round(a.reduce((x,y)=>x+y,0)/a.length):null
}
export function plan(s,m=s.days[date()]?.morning||{}){
 const c=s.config,v=s.values,t=tasks(s),avg=trend(s),prior=t.filter(x=>!x.done&&x.day<date())
 const last=s.logs.find(l=>l.day===date()&&l.kind==='event')
 const low=v.精力<45||v.压力>=70||v.心情<35||(m.sleep!=null&&m.sleep<6)||(avg!==null&&v.精力<avg-15)||['身体不适','精力下降','人际冲突'].includes(last?.label)||/恢复|低负担/.test(c.mode)
 const base=policies[c.mode]||policies.平衡探索
 const focus=(m.goal&&!t.some(x=>x.done&&x.title===m.goal)?m.goal:'')||prior.find(x=>x.k===0)?.title||t.find(x=>!x.done&&x.k===0&&!x.link)?.title||s.projects.find(x=>x.main)?.title||s.profile.goal||base[0]
 const min=low?Math.min(10,c.minutes[0]):c.minutes[0]
 const note=[last?'最近记录了「'+last.label+'」':'',avg!==null?'近一周平均精力 '+avg:'',prior.length?prior.length+' 项待续':''].filter(Boolean).join('，')
 const advice=(!low&&!s.profile.name&&!m.goal&&!last&&!prior.length&&!s.rev?'从角色档案开始，写下最近想完成的一件事，再据此安排今天的行动。':(note?note+'。':'')+(low?'先给自己一点恢复时间，再用 '+min+' 分钟试着开始「':'建议先用 '+min+' 分钟专注「')+focus+'」。'+(m.block||s.profile.limits?'遇到「'+(m.block||s.profile.limits)+'」时，把目标缩小到能立刻开始的一步。':'')+(m.schedule?'为「'+m.schedule+'」留出时间。':'')+c.strategy)
 const picks=[focus,m.schedule||base[1],base[2],base[3]]
 const actions=(low?[3,0,1]:[0,1,2,3]).filter(k=>c.enabled[k]&&!t.some(x=>x.title===picks[k])).map(k=>({op:'task',title:picks[k],k,min:k?c.minutes[k]:min,day:date()}))
 if(low)for(const x of t.filter(x=>!x.done&&x.k===2))actions.push({op:'move',id:x.id,title:x.title,day:date(1)})
 return {answer:advice,actions}
}
export function summary(s,v=s.values){
 const a=tasks(s),done=a.filter(x=>x.done),next=a.find(x=>!x.done&&!x.link),m=s.days[date()]?.morning
 const ev=s.logs.filter(l=>l.day===date()&&l.kind==='event')
 const changes=['精力','心情','压力'].map(k=>k+' '+(m?.values?.[k]!=null?m.values[k]+' → ':'')+v[k]).join('，')
 return '今天完成 '+done.length+'/'+a.length+' 项，获得 '+done.reduce((n,t)=>n+t.xp,0)+' XP。'+(done.length?'推进了「'+done.map(x=>x.title).join('」「')+'」。':'')+changes+'。'+(ev.length?'今天记录了「'+ev.slice(0,3).map(e=>e.text).join('」「')+'」，可以留意这些经历和状态变化的关系。':'')+(trend(s)!==null?'近一周平均精力为 '+trend(s)+'。':'')+'明天先'+(v.精力<40||v.压力>70?'留几分钟休息，再':'')+'花 5 分钟开始「'+(next?.title||s.profile.goal||'确定当天最重要的一件事')+'」。'
}
export function interpret(s,raw){
 let a=raw.trim(),actions=[]
 if(/怎么|建议|如何|计划一下|[?？]$/.test(a))return plan(s)
 if(/复盘|总结/.test(a))return {answer:summary(s),actions}
 for(let part of a.split(/[；;\n]|[，,](?=\s*(?:今天|明天|后天|记录|添加|新建|精力\s*\d|心情\s*\d|压力\s*\d))/).map(x=>x.trim()).filter(Boolean)){
 const day=part.match(/\d{4}-\d\d-\d\d/)?.[0]||date(/后天/.test(part)?2:/明天|明早/.test(part)?1:0)
 const key=Object.keys(s.values).find(x=>part.includes(x)&&/^(?:值|是|为|到|改成|调到|设为|[:：\s])*[0-9]+/.test(part.slice(part.indexOf(x)+x.length)))
 if(key){actions.push({op:'stat',key,value:Number(part.slice(part.indexOf(key)+key.length).match(/\d+/)[0])});continue}
 if(!/明天|后天|明早/.test(part)&&/完成了?|做完|打卡/.test(part)&&!/(未完成|没完成|要完成|计划完成)/.test(part)){
 let q=part.replace(/今天|任务|已|完成了?|做完了?|打卡|把|[：:，。\s]/g,'')
 let found=tasks(s).filter(t=>!t.done&&q&&(t.title.includes(q)||q.includes(t.title)))
 if(found.length===1){actions.push({op:'complete',id:found[0].id,title:found[0].title});continue}
 if(found.length===0&&!/完成了|已完成/.test(part))return {answer:'找不到匹配的待办，请检查任务名称。',actions:[]}
 if(found.length>1)return {answer:'有多项任务匹配，请写出完整任务名。',actions:[]}
 }
 if(/^(记录|记一下|刚|我刚|我感觉|今天感觉|已完成)|不舒服|低落|心情|精力下降|好累|冲突|完成了/.test(part)){
 actions.push({op:'event',text:part.replace(/^(记录|记一下)[：: ]?/,''),label:events.slice(1).find(x=>part.includes(x))||(/开会|开完会/.test(part)?'临时会议':/好累/.test(part)?'精力下降':'日常活动')});continue}
 let title=part.replace(/\d{4}-\d\d-\d\d|今天|明天|明早|后天|帮我|请|提醒我|添加|新建|任务|主线|必要|可选|恢复|[：:]\s*|\d+\s*分钟/g,'').trim()
 if(title)actions.push({op:'task',title,k:Math.max(0,types.findIndex(x=>part.includes(x))),min:Number(part.match(/(\d+)\s*分钟/)?.[1]||25),day})
 }
 return {answer:actions.length?'我整理了这些变动，可以确认后写入。':'可以告诉我一件想做的事，或记录现在的感受。',actions}
}
