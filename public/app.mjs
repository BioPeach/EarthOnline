import {date,types,stats,events,preset,policies,clamp,tasks,earned,summary,portrait,profileFields,plan,examples,trend} from './core.mjs'
import {example,formatHint,promptText,promptList} from './intake.mjs'
// One live connection per window. Closing or crashing a tab releases it,
 // even if the page never gets a chance to run a final callback.
let windowLink,reconnect
async function linkWindow(){
 const controller=new AbortController()
 windowLink=controller
 try{
  const r=await fetch('/window-session',{method:'POST',headers:{'x-earth':'1','Content-Type':'application/json'},body:'{}',signal:controller.signal})
  if(!r.ok)return
  await r.text()
 }catch{
  if(!controller.signal.aborted)reconnect=setTimeout(linkWindow,500)
 }
}
window.addEventListener('pagehide',()=>{clearTimeout(reconnect);windowLink?.abort()})
window.addEventListener('pageshow',event=>{if(event.persisted)linkWindow()})
linkWindow()
const $=q=>document.querySelector(q),all=q=>[...document.querySelectorAll(q)]
const app=$('#app'),dialog=$('dialog'),toast=$('#toast')
const e=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const icon=x=>x?'<svg class="ico" aria-hidden="true"><use href="/icons.svg#'+x+'"/></svg>':''
const btn=(act,label,ic='',cls='btn',tip='')=>'<button type="button" class="'+cls+'" data-act="'+e(act)+'" '+(tip?'title="'+e(tip)+'" aria-label="'+e(tip)+'"':'')+'>'+icon(ic)+label+'</button>'
const mini=(act,ic,title)=>btn(act,'',ic,'icon',title)
const head=(title,ic,right='')=>'<div class="head"><h2>'+icon(ic)+title+'</h2>'+right+'</div>'
const box=(x,cls='')=>'<section class="card '+cls+'">'+x+'</section>'
const bar=(p,color='')=>'<div class="track"><i style="width:'+clamp(p)+'%;'+(color?'background:'+color:'')+'"></i></div>'
const tag=(v,k=3)=>'<span class="tag t'+k+'">'+e(v)+'</span>'
const field=(label,name,value='',type='text',attr='')=>'<label class="field">'+e(label)+'<input type="'+type+'" name="'+name+'" value="'+e(value)+'" '+attr+'></label>'
const area=(label,name,value='',ph='')=>'<label class="field">'+e(label)+'<textarea name="'+name+'" placeholder="'+e(ph)+'">'+e(value)+'</textarea></label>'
const select=(label,name,a,value)=>'<label class="field">'+e(label)+'<select name="'+name+'">'+a.map((v,i)=>'<option value="'+e(Array.isArray(v)?v[0]:i)+'" '+(String(value)===String(Array.isArray(v)?v[0]:i)?'selected':'')+'>'+e(Array.isArray(v)?v[1]:v)+'</option>').join('')+'</select></label>'
const check=(name,v,label)=>'<label class="row"><input type="checkbox" name="'+name+'" '+(v?'checked':'')+'>'+e(label)+'</label>'
const two=(...fields)=>'<div class="two">'+fields.join('')+'</div>'
const hint=t=>'<p class="hint">'+e(t)+'</p>'
const empty=t=>'<div class="blank">'+e(t)+'</div>'
const inset=t=>'<p class="inset">'+e(t)+'</p>'
const labels=['今日冒险','任务地图','冒险日志','成长轨迹','成就图鉴','角色档案','模板工坊','系统设置']
const glyphs=['Compass','Map','BookOpen','ChartNoAxesCombined','Trophy','UserRound','LayoutTemplate','Settings']
let history=[],span=7
let s,settings,page=0,filter=-1,scope=0,series='精力',logFilter='',timer,currentDay=date(),draft,report,submitting=false
const xp=()=>Math.max(0,earned(s)),lv=()=>1+Math.floor(xp()/s.config.level),name=()=>s.profile.name||'旅行者'
const rank=()=>lv()<3?'初级冒险家':lv()<8?'原野探索者':lv()<20?'山海旅行家':'星辰领航者'
function say(t){
 clearTimeout(timer);(dialog.open?dialog:document.body).append(toast)
 toast.textContent=t;toast.classList.add('show')
 timer=setTimeout(()=>toast.classList.remove('show'),3400)
}
async function api(url,a={}){
 const r=await fetch('/'+url,{method:'POST',headers:{'content-type':'application/json','x-earth':'1'},body:JSON.stringify(a)})
 const out=await r.json()
 if(out.error)throw Error(out.error)
 return out
}
async function load(){
 const data=await api('state')
 s=data.s;settings=data.settings;currentDay=date()
 render()
}
function close(){document.body.append(toast);dialog.close()}
function modal(title,body,save='',id='',other='',ic=''){
 close()
 dialog.innerHTML='<form id="edit">'+head(e(title),ic,mini('close','X','关闭'))+'<div class="body">'+body+'</div>'+(save?'<div class="foot">'+other+btn('close','取消')+'<button class="btn primary" type="submit">'+save+'</button></div>':'')+'</form>'
 $('#edit').dataset.id=id;dialog.showModal();dialog.scrollTop=0
}
function confirm(title,text,act){
 modal(title,inset(text)+'<div class="row">'+btn('close','取消')+btn(act,'确认','','btn primary')+'</div>')
}
async function write(actions,msg='已保存',rev=s.rev){
 s=await api('write',{actions:Array.isArray(actions)?actions:[actions],rev})
 close();render();if(msg)say(msg)
}
const colors=['#f66a77','#ffb633','#4dc79c','#579df5','#a688f0']
const shapes=[
 ['011110011110','122221122221','123222222221','132222222221','122222222221','012222222210','001222222100','000122221000','000012210000','000001100000'],
 ['00000111000','00001221000','00012210000','00123210000','01233211110','12222222210','11112222100','00012221000','00012210000','00122100000','00121000000','00110000000'],
 ['00011111000','00122222100','01233222210','12222222221','12212221221','12212221221','12222222221','01213331210','01221112210','00122222100','00011111000'],
 ['00111111100','01223232210','12223332221','11111111111','01223232210','01223232210','00122322100','00012221000','00001210000','00000100000'],
 ['00000110000','00001221000','00012222100','00123222210','01232222221','12322222221','12222222221','12222222221','01222222210','00111111100']
]
function pix(i){
 if(!shapes[i])return icon('Sprout')
 return '<svg class="pix" shape-rendering="crispEdges" viewBox="0 0 12 12">'+shapes[i].map((r,y)=>[...r].map((v,x)=>v==='0'?'':'<rect width="1" height="1" x="'+x+'" y="'+y+'" fill="'+[null,['#c63e55','#d68c0c','#158a69','#3278ce','#7950c4'][i],colors[i],'#fff8d3'][v]+'"/>').join('')).join('')+'</svg>'
}
function sidebar(){
 const curr=xp()%s.config.level
 return '<aside><button class="brand" data-act="page:0"><img src="/pixel.svg" alt=""><span>地球<span>online</span></span></button>'+
 '<button class="player" data-act="page:5"><div class="row"><img src="/avatar.svg" alt=""><div class="grow"><div class="name"><b>'+e(name())+'</b></div><small><span class="lv">Lv.'+lv()+'</span> '+rank()+'</small></div></div><div class="between"><span>EXP</span><span>'+curr+' / '+s.config.level+'</span></div>'+bar(curr/s.config.level*100)+'</button><nav>'+
 labels.map((t,i)=>(i===5?'<hr>':'')+btn('page:'+i,t,glyphs[i],'nav '+(page===i?'selected':''))).join('')+'</nav><div class="local"><button data-act="page:7">'+icon('ShieldCheck')+'数据保存在本地</button><img src="/forest.svg" alt=""></div></aside>'
}
function render(){
 document.title=labels[page]+' · 地球online'
 const when=new Date().toLocaleDateString('zh-CN',{month:'long',day:'numeric',year:'numeric',weekday:'long'})
 app.innerHTML=sidebar()+'<main><div class="shell"><header><div class="row">'+mini('menu','Menu','导航').replace('class="icon"','class="icon mobile"')+'<h1>'+labels[page]+'</h1><div class="row date">'+icon('CalendarDays')+when+'</div></div><div class="row">'+btn('event','记录事件','Plus')+btn('chat','AI 助手','Sparkles','btn primary')+'</div></header>'+[home,map,logs,growth,awards,profile,templates,setup][page]()+'</div></main>'
}
function panel(){
 return box(head('角色状态','HeartPulse',mini('panel','SlidersHorizontal','调整属性'))+s.config.visible.map(key=>{
 const i=stats.indexOf(key)
 return btn('panel',pix(i)+'<span class="label '+(key.length>2?'long':'')+'">'+e(key)+'</span>'+bar(s.values[key],colors[i]||'#46b796')+'<b>'+s.values[key]+'</b>','','stat',key+' '+s.values[key]+' / 100')
 }).join('')+'<div class="statusfoot"><small>'+(!Object.values(s.days).some(d=>d.values)?'初始值 · 可调整':s.days[date()]?.values?'今日已更新':'沿用上次状态')+'</small>'+btn('page:3','查看趋势','ChartSpline','text')+'</div>')
}
function taskRows(list,dates=false){
 return list.map(t=>{
 const details=[!t.done&&t.day&&t.day<date()?'待续':null,dates?(t.day||'日期待定'):null,t.reminder?(t.at||'全天'):null,s.projects.find(p=>p.id===t.project)?.title,t.line?t.line+' 线':null].filter(Boolean).map(e).join(' · ')
 const status=t.active&&!t.done?tag('进行中',3)+' ':''
 return '<div class="task '+(t.done?'done':'')+'">'+btn('toggle:'+t.id,t.done?icon('Check'):'','','check',(t.done?'撤销完成 ':'完成 ')+t.title)+tag(t.reminder?'提醒':types[t.k],t.k)+'<div class="grow">'+status+btn((t.link&&!t.done?t.link:'task:'+t.id),e(t.title),'','taskname')+(details?'<div class="small">'+details+'</div>':'')+'</div>'+(t.min?'<span class="time">'+icon('Clock3')+t.min+' 分钟</span>':'')+'<span class="xp">'+icon('Star')+'+'+t.xp+' XP</span>'+mini('task:'+t.id,'Ellipsis','编辑 '+t.title)+'</div>'
 }).join('')||empty('这里暂时没有任务')
}
function reminders(){
 const list=s.tasks.filter(t=>t.reminder&&!t.done&&t.day>=date()).sort((a,b)=>(a.day+a.at).localeCompare(b.day+b.at))
 return list.length?box(head('近期提醒','CalendarClock')+list.map(t=>btn('task:'+t.id,'<div class="grow">'+e(t.title)+'</div>'+tag(t.day+' '+(t.at||'全天'),1),'','item wide')).join('')+hint('本地服务运行时按电脑时间弹窗，全天事项在当天首次运行时提醒。')):''
}
function home(){
 const list=tasks(s),hour=new Date().getHours(),day=s.days[date()]||{}
 const greeting=hour<6?'夜深了':hour<11?'早上好':hour<14?'中午好':hour<18?'下午好':'晚上好'
 const hero='<section class="hero"><h1>'+greeting+'，'+e(name())+'！</h1><p>'+(day.review?'今天的冒险已存档，好好休息吧。':s.values.精力<45?'放慢脚步，恢复精力也是今天的任务。':'今天，也是向目标迈进的一天。')+'</p><div class="row">'+btn('morning',day.morning?'调整今日计划':'晨间规划','Sun','btn primary')+btn('evening',day.review?'查看晚间复盘':'晚间复盘','Moon')+'</div></section>'
 const tabs='<div class="tabs">'+['全部',...types].map((v,i)=>btn('filter:'+(i-1),v,'','tab '+(i-1===filter?'active':''))).join('')+'</div>'
 const todo=box(head('今日任务 <span class="count">'+list.filter(t=>t.done).length+' / '+list.length+'</span>','Swords',btn('task','添加任务','Plus','text'))+tabs+taskRows(list.filter(t=>filter<0||t.k===filter)),'taskcard')
 const adv=box(head('行动建议','Sparkles',btn('advice','调整计划','ArrowRight','text'))+hint(plan(s).answer),'tip')
 const recent=box(head('今日动态','History',btn('page:2','全部记录','ChevronRight','text'))+timeline(s.logs.filter(x=>x.day===date()).slice(0,4),true))
 const quick='<div class="quick">'+btn('intake','自然语言录入<small>粘贴日志和待办，或读取 Word 文件</small>','NotebookPen','wide')+btn('prompts','助手提示词','Copy','text')+'</div>'
 return hero+quick+'<div class="grid"><div class="stack">'+todo+recent+'</div><div class="stack">'+panel()+reminders()+adv+'</div></div>'
}
function timeline(entries,today=false){
 return entries.map(l=>'<div class="item"><small>'+(today?'':l.day.slice(5)+'<br>')+e(l.time||'—')+'</small><div class="grow"><b>'+e(l.label)+'</b> <small style="display:inline">'+e(l.source)+'</small>'+hint(l.text)+(l.delta?'<small>'+e(l.delta)+'</small>':'')+'</div></div>').join('')||empty('还没有记录，随时记下第一件小事。')
}
const workDuration=n=>n==null?'未记录':(Math.floor(n/60)?Math.floor(n/60)+' 小时 ':'')+(n%60)+' 分'
function workJournal(){
 const rows=Object.entries(s.days).filter(([,r])=>r.work).sort(([a],[b])=>b.localeCompare(a))
 if(!rows.length)return empty('还没有工作日志')
 const items=s.logs.filter(l=>l.kind==='work')
 const logged=rows.filter(([,r])=>r.work.minutes!=null)
 const total=logged.reduce((n,[,r])=>n+r.work.minutes,0)
 const sum=logged.reduce((n,[,r])=>n+r.work.itemMinutes,0)
 const durations=logged.map(([,r])=>r.work.minutes)
 const info='<div class="inset"><div class="between wrap"><h3>'+e(rows.at(-1)[0])+' 至 '+e(rows[0][0])+'</h3>'+tag('合计约 '+workDuration(total))+'</div>'+hint(logged.length+' 天有工时 · '+items.length+' 条记录 · 按原文日合计统计，周报不重复计时。')+(sum!==total?hint('分项合计为 '+workDuration(sum)+'，与日合计相差 '+Math.abs(sum-total)+' 分钟。展开日期可核对原值。'):'')+'</div>'
 return info+rows.map(([d,r],i)=>{
  const w=r.work,entries=items.filter(l=>l.day===d).sort((a,b)=>a.block-b.block)
  const lines=entries.map(l=>'<div class="item">'+tag(l.label,l.ongoing?0:3)+'<div class="grow">'+hint(l.text)+'</div></div>').join('')
  return '<details class="workday" '+(i===0?'open':'')+'><summary><b>'+e(d)+'</b> <span class="grow">'+bar(100*w.minutes/Math.max(1,...durations),'#4cbb97')+'</span> '+(w.minutes!==w.itemMinutes?tag('差 '+Math.abs(w.minutes-w.itemMinutes)+' 分',0):'')+'<b>'+workDuration(w.minutes)+'</b>'+icon('ChevronDown')+'</summary>'+hint(w.heading)+lines+(w.week?inset(w.week):'')+(w.audit.length?'<div class="inset"><b>工时核对</b>'+hint(w.audit.join('\n'))+'</div>':'')+'</details>'
 }).join('')
}
function logs(){
 const tabs=[['','全部'],['work','工作日志'],['event','状态事件'],['task','完成记录'],['morning','晨间'],['evening','复盘'],['stat','属性']]
 return box(head('活动与状态事件','BookOpen',btn('event','记录事件','Plus','text'))+'<div class="tabs">'+tabs.map(([k,n])=>btn('logs:'+k,n,'','tab '+(logFilter===k?'active':''))).join('')+'</div>'+(logFilter==='work'?workJournal():timeline(s.logs.filter(l=>!logFilter||l.kind===logFilter))))
}
function map(){
 const list=s.tasks.filter(t=>[!t.done,!t.done&&!!t.day&&t.day<date(),!t.done&&t.day>=date()&&t.day<=date(6),t.done,!t.done&&!t.day,!t.done&&t.reminder][scope]).sort((a,b)=>(a.day||'9999').localeCompare(b.day||'9999'))
 const projects=s.projects.map(p=>{
 const t=s.tasks.filter(t=>t.project===p.id),n=t.filter(t=>t.done).length
 return box('<div class="between">'+tag(p.main?'主线项目':'支线项目',p.main?0:2)+mini('project:'+p.id,'Pencil','编辑与拆分')+'</div><h3>'+e(p.title)+'</h3>'+hint(p.note||'')+hint(p.until?'截止日期 '+p.until:'截止日期未定')+bar(n/(t.length||1)*100)+'<div class="between"><small>'+n+'/'+t.length+' 项完成 '+e(p.until)+'</small>'+btn('addTo:'+p.id,'添加步骤','Plus','text')+'</div>')
 }).join('')
 return '<div class="stack">'+box(head('主线与支线','Route',btn('project','新建项目','Plus','text'))+(projects?'<div class="tiles">'+projects+'</div>':hint('将一个长期目标拆成几个可执行的步骤，安排到不同日期。')))+box(head('短期计划','CalendarClock',btn('task','添加任务','Plus','text'))+'<div class="tabs">'+['待完成','待继承','未来 7 天','已完成','日期待定','提醒'].map((t,i)=>btn('scope:'+i,t,'','tab '+(i===scope?'active':''))).join('')+'</div>'+taskRows(list,true))+'</div>'
}
function growth(){
 if(!s.config.visible.includes(series))series=s.config.visible[0]
 const days=Array.from({length:span},(_,i)=>date(i-span+1)),values=days.map(d=>s.days[d]?.values?.[series])
 return '<div class="stack">'+box(head('近 '+span+' 天状态','ChartSpline',btn('span',span===7?'查看 30 天':'查看 7 天','CalendarRange','text'))+'<div class="tabs">'+s.config.visible.map((k,i)=>btn('series:'+i,e(k),'','tab '+(k===series?'active':''))).join('')+'</div><div style="overflow-x:auto"><div class="chart" style="min-width:'+span*43+'px">'+days.map((d,i)=>'<div class="col"><b>'+(values[i]??'–')+'</b><i style="height:'+(values[i]||0)+'%;background:'+(values[i]==null?'#e4eaea':colors[stats.indexOf(series)]||'#4abb91')+'"></i><small>'+d.slice(5)+'</small></div>').join('')+'</div></div><br>'+hint('按每天最后一次确认的状态展示。横线表示当天没有记录。'))+box(head('经验记录 · '+xp()+' XP','Star',btn('xp','修正经验','Pencil','text'))+timeline(s.logs.filter(l=>['xp','task'].includes(l.kind))))+'</div>'
}
function awards(){
 const done=s.tasks.filter(t=>t.done)
 const items=[['初次启程','Flag',done.length,1,'完成任意任务'],['主线先锋','Swords',done.filter(t=>!t.k).length,5,'完成主线任务'],['恢复大师','Leaf',done.filter(t=>t.k===3).length,5,'完成恢复任务'],['观察者','BookOpen',s.logs.filter(l=>l.kind==='event').length,10,'记录日常事件'],['暮色旅人','Moon',Object.values(s.days).filter(d=>d.review).length,7,'进行晚间复盘'],['登高望远','Mountain',lv(),5,'角色升级']]
 return '<div class="tiles">'+items.map(([t,ic,n,max,txt])=>box('<div class="row"><div class="badge '+(n<max?'locked':'')+'">'+icon(ic)+'</div><h3 class="grow">'+t+'</h3>'+tag(n>=max?'已解锁':'进行中',n>=max?3:1)+'</div>'+bar(100*n/max)+'<div class="between">'+txt+'<small>'+n+' / '+max+'</small></div>')).join('')+'</div>'
}
function profile(){
 return '<div class="grid"><div class="stack">'+box(head('我的角色','UserRound',btn('profile','编辑档案','Pencil','text'))+inset(s.insight||portrait(s))+'<br>'+btn('portrait','更新画像','Sparkles','text')+'<br>'+Object.entries(profileFields).map(([k,l])=>'<div class="item"><span class="muted">'+l+'</span><div class="grow">'+e(s.profile[k]||'未填写')+'</div></div>').join(''))+'</div>'+panel()+'</div>'
}
function templates(){
 return '<div class="stack">'+box(head('当前配置 · '+e(s.config.mode),'LayoutTemplate',btn('config','自定义','Settings2','text'))+'<div class="row wrap">'+btn('import','导入模板','Upload')+btn('share','分享模板','Download')+'<input type="file" id="file" accept=".json" hidden></div>')+'<div class="tiles">'+Object.entries(policies).map(([mode,p],i)=>box('<div class="row"><div class="badge">'+icon(['Compass','BookOpen','Leaf','Target','CalendarDays','Database'][i])+'</div><h3>'+mode+'</h3></div>'+hint(p.join(' · '))+'<div class="row">'+btn('preset:'+i,'查看并应用','ArrowRight','text')+'</div>')).join('')+'</div></div>'
}

let intakeDraft='',intakeMode='local',preview,clientChoice='Codex',promptChoice=0
function enterText(){
 modal('自然语言录入',area('日志、项目待办或提醒','raw',intakeDraft,'粘贴一整段记录，或导入 Word、TXT、Markdown 文件。')+
 '<div class="between wrap">'+btn('pickFile','读取文件','Upload')+'<input hidden type="file" id="intakeFile" accept=".docx,.txt,.md">'+btn('demo','试用虚构示例','BookOpen','text')+btn('prompts','查看提示词','Copy','text')+'</div>'+
 select('解析方式','engine',[['local','本地解析 · 不联网'],...(settings.on?[['api','API · '+settings.model]]:[])],intakeMode)+
 hint(formatHint)+hint(settings.on?'选择 API 后会发送本次文字和今天日期，不附带原文件、历史日志或个人档案。':'可在系统设置中配置模型 API。默认只在本机解析。'),
 '生成预览','intake',btn('api','配置 API','Settings2','text'),'NotebookPen')
 const raw=$('#edit textarea')
 raw.rows=9;raw.maxLength=40000
 raw.oninput=()=>{intakeDraft=raw.value}
 $('#intakeFile').onchange=async ev=>{
 try{
 const f=ev.target.files[0];if(!f)return
 if(f.size>12000000)throw Error('文件超过 12 MB')
 const input=/\.docx$/i.test(f.name)?await wordText(await f.arrayBuffer()):await f.text()
 if(input.length>40000)throw Error('文字超过 40000 字符，请分段导入')
 raw.value=intakeDraft=input;$('#edit').elements.engine.value='local'
 }catch(err){say('读取失败，请复制正文粘贴。'+err.message)}
 }
}
async function wordText(buffer){
 const d=new DataView(buffer),u16=p=>d.getUint16(p,true),u32=p=>d.getUint32(p,true)
 let end=d.byteLength-22
 while(end>=0&&u32(end)!==0x06054b50)end--
 if(end<0)throw Error('无效的 Word 文件')
 let p=u32(end+16)
 for(let i=0;i<u16(end+10);i++){
  if(u32(p)!==0x02014b50)throw Error('无效的目录')
  const size=u32(p+20),len=u16(p+28),offset=u32(p+42),method=u16(p+10)
  const name=new TextDecoder().decode(new Uint8Array(buffer,p+46,len))
  if(name==='word/document.xml'){
   if(u32(p+24)>8000000||![0,8].includes(method))throw Error('正文过大或压缩方式不支持')
   const start=offset+30+u16(offset+26)+u16(offset+28)
   let stream=new Blob([buffer.slice(start,start+size)]).stream()
   if(method===8)stream=stream.pipeThrough(new DecompressionStream('deflate-raw'))
   let bytes=0
   const source=await new Response(stream.pipeThrough(new TransformStream({transform(chunk,controller){
    bytes+=chunk.length;if(bytes>8000000)throw Error('正文过大');controller.enqueue(chunk)
   }}))).text()
   if(/<!DOCTYPE/i.test(source))throw Error('不支持外部实体')
   const doc=new DOMParser().parseFromString(source,'application/xml')
   if(doc.querySelector('parsererror'))throw Error('正文解析失败')
   return [...doc.getElementsByTagNameNS('*','p')].map(n=>[...n.getElementsByTagNameNS('*','*')].map(x=>x.localName==='t'?x.textContent:x.localName==='br'?'\n':x.localName==='tab'?' ':'').join('')).join('\n')
  }
  p+=46+len+u16(p+30)+u16(p+32)
 }
 throw Error('没有找到正文')
}
function prompts(){
 modal('助手提示词','<div class="tabs">'+['Codex','ChatGPT Work','DeepSeek Harness'].map((c,i)=>btn('client:'+i,c,'','tab '+(clientChoice===c?'active':''))).join('')+'</div>'+
 '<div class="row wrap">'+promptList.map(([t],i)=>btn('prompt:'+i,t,'','chip '+(i===promptChoice?'primary':''))).join('')+'</div>'+
 area('可直接复制到 '+clientChoice,'prompt',promptText(promptChoice,clientChoice))+
 hint('客户端须支持本机 MCP。开启新会话后查看 earth_import 工具。工具不可用时，可把助手整理的文字粘回本机预览。')+
 '<div class="between wrap">'+btn('bridge','连接方法','Plug','text')+btn('intake','返回录入','NotebookPen','text')+btn('copyPrompt','复制提示词','Copy','btn primary')+'</div>','','','','Sparkles')
 $('#edit textarea').rows=12
}
function showPreview(p){
 preview=p
 const c=p.counts
 const summary='新增 '+c.projects+' 个项目、'+c.tasks+' 项任务、'+c.reminders+' 条提醒、'+c.workEntries+' 条日志，涵盖 '+c.workDays+' 个日志日。已排除 '+p.skipped.length+' 条重复记录。'
 const list=p.rows.map((r,i)=>{
 const skipped=p.skipped.includes(i)
 const type=({work:'工作日志',total:'每日合计',task:'任务',reminder:'提醒'})[r.kind]
 return '<details class="intake-row"><summary><input aria-label="选择第 '+(i+1)+' 项" type="checkbox" name="pick'+i+'" '+(skipped?'':'checked')+'>'+tag(skipped?'已存在':type,skipped?2:r.kind==='reminder'?0:3)+'<span class="grow">'+e(r.text)+'<small>'+e([r.day||'待定',r.at,r.project,r.line&&r.line+' 线',r.active&&'进行中',r.minutes!=null?r.minutes+' 分':''].filter(Boolean).join(' · '))+'</small></span>'+icon('ChevronDown')+'</summary>'+
 area('正文','text'+i,r.text)+two(select('类型','kind'+i,[['work','工作日志'],['total','每日合计'],['task','任务'],['reminder','提醒']],r.kind),field('日期','day'+i,r.day,'date'))+
 two(field('时间','at'+i,r.at,'time'),field('分钟','minutes'+i,r.minutes,'number','min="0" max="1440"'))+
 two(field('项目 / 类别','project'+i,r.project),field('分线','line'+i,r.line))+
 two(field('分线说明','note'+i,r.note),field('项目截止','until'+i,r.until,'date'))+check('active'+i,r.active,'进行中')+'</details>'
 }).join('')
 modal('确认导入',inset(summary)+hint((p.source||'本地校验')+' · 展开修改，取消勾选即可跳过。未排期任务进入任务地图。')+(p.warnings.length?'<div class="warning">'+e(p.warnings.join('\n'))+'</div>':'')+'<div>'+list+'</div>','确认写入','intakeSave',btn('intake','返回原文','ChevronLeft','text'),'ListChecks')
}
async function savePreview(f){
 const rows=[]
 for(const [i,r] of preview.rows.entries()){
 if(!f['pick'+i])continue
 const x={...r,active:!!f['active'+i]}
 for(const k of ['day','at','text','kind','line','minutes','project','note','until'])x[k]=f[k+i]
 rows.push(x)
 }
 if(!rows.length)throw Error('没有选中可写入的记录')
 const p=await api('preview',{rows})
 if(p.rev!==preview.rev||p.previewId!==preview.previewId||p.skipped.length){
 showPreview(p);say('内容已变化，请核对更新后的预览');return
 }
 const r=await api('intake',{rows,rev:p.rev,previewId:p.previewId})
 intakeDraft='';intakeMode='local';preview=null;close();await load()
 say(r.saved?'已写入，可在冒险日志和任务地图查看':'未新增记录')
}
function connectionForm(k){
 const c=settings[k]||{},dav=k==='dav'
 const fields=dav?field('WebDAV 已有文件夹地址','url',c.url,'url','placeholder="https://example.org/dav/folder/"')+field('用户名','user',c.user)+field('应用密码','password','','password')+field('独立同步口令 · 所有设备一致，至少 12 位','phrase','','password')+hint('连接后每两分钟合并一次。口令请自行妥善保管。更换地址或用户名要重填密码和口令。冲突时采用远端值，保留本机副本。'):
 hint('每 6 小时从 BioPeach/EarthOnline 获取公开稳定版。下载后校验签名，下次启动时自动安装，无需令牌。')
 modal(dav?'WebDAV 多设备同步':'GitHub 自动更新',fields+(dav?hint(c.protected?'已保存凭据，留空沿用。':'凭据使用 Windows 当前账户加密。'):'')+check('on',c.on,dav?'启用并同步业务数据':'启用自动下载和安装')+hint(c.report||''),'保存设置','service',c.on?btn('runService:'+k,dav?'立即同步':'检查更新','RefreshCw','text'):'','Cloud')
 $('#edit').dataset.key=k
}
function serviceBoxes(){
 return box(head('WebDAV 多设备同步','Cloud',btn('service:dav','配置同步','Settings2','text'))+hint(settings.dav?.report||'默认关闭 · 合并任务、日志、档案与配置，不同步本机凭据或原始附件。')+
 (settings.dav?.on?btn('runService:dav','立即同步','RefreshCw','text'):'')+btn('restoreCopy','导出合并前副本','Download','text')+(settings.conflict?btn('lastConflict','导出最近冲突副本','Download','text'):''))+
 box(head('版本与更新 · v'+e(settings.version),'Download',btn('service:github','配置更新','Settings2','text'))+hint(settings.github?.report||'默认关闭 · 只安装签名验证通过的程序文件。')+hint(settings.installed||'')+(settings.github?.on?btn('runService:github','检查更新','RefreshCw','text'):''))
}

function setup(){
 return '<div class="stack">'+box(head('AI 助手','Sparkles',btn('api','配置 API','Settings2','text'))+inset(settings.on?'已启用 '+settings.model+' · '+settings.url:'本地规则模式 · 无需联网。可接入 DeepSeek、OpenAI 或其他兼容接口。')+'<br>'+btn('chat','向助手提问','MessageSquareText'))+box(head('外部助手写入','Plug')+hint('Codex、ChatGPT Work 和 DeepSeek Harness 可通过本地 MCP 工具查询上下文、写入任务与状态事件。仅连接你信任的助手。')+'<pre>'+e(JSON.stringify({mcpServers:{earth_online:{command:settings.exe,args:['--no-warnings',settings.bridge]}}},null,2))+'</pre>'+hint('例如“帮我在地球online里记录刚结束的临时会议，精力调到 55，明天加一个主线任务整理纪要。”')+'<br>'+btn('bridge','查看各客户端配置','Cable'))+serviceBoxes()+box(head('本地数据','Database',btn('backup','导出数据','Download','text'))+hint('数据库位置 '+settings.path+'\\data\\earth.sqlite\n导出文件会保存到项目 exports 目录。包含私人记录，请妥善保管。')+'<br>'+hint('关闭最后一个窗口会退出服务和助手连接。需要提醒或后台同步时，请最小化窗口。')+btn('stop','停止本地服务','CircleX','text danger'))+'</div>'
}

const trio=['精力','心情','压力']
function slider(k,i,v=s.values[k]){
 return '<label class="rating"><span>'+e(k)+'</span><input name="v'+i+'" type="range" min="0" max="100" value="'+v+'"><output>'+v+'</output></label>'
}
const ratings=()=>trio.map((k,i)=>slider(k,i)).join('')
const values=f=>Object.fromEntries(trio.map((k,i)=>[k,+f['v'+i]]))
const statsKeys=()=>[...new Set([...s.config.visible,...Object.keys(s.values)])]
function taskForm(id,project){
 let t=s.tasks.find(t=>t.id===id)||{k:project&&s.projects.find(x=>x.id===project&&!x.main)?2:0,day:date(),project}
 modal(id?'编辑任务':'添加任务',field('任务名称','title',t.title,'text','required maxlength="160"')+two(select('任务类型','k',types,t.k),field('计划日期 · 留空待定','day',t.day,'date'))+two(field('预计用时（分钟）','min',t.min===null?'':t.min??s.config.minutes[t.k],'number','min="1" max="1440"'),field('完成奖励（XP）','xp',t.xp??s.config.weights[t.k],'number','min="0" max="999" required'))+two(field('提醒时间 · 可选','at',t.at,'time'),field('项目分线','line',t.line,'text','maxlength="24"'))+two(check('reminder',t.reminder,'启用提醒（时间留空为全天）'),check('active',t.active,'进行中'))+select('所属项目','project',[['','独立任务'],...s.projects.map(p=>[p.id,p.title])],t.project),'保存任务','task',id&&!t.done?btn('delete:'+id,'删除','Trash2','danger'):'','Swords')
 $('#edit').dataset.key=id||''
 const fields=$('#edit').elements
 fields.k.onchange=()=>{fields.min.value=s.config.minutes[fields.k.value];fields.xp.value=s.config.weights[fields.k.value]}
}
function projectForm(id){
 const p=s.projects.find(x=>x.id===id)||{main:true}
 modal(id?'拆分项目':'新建项目',field('项目名称','title',p.title,'text','required')+two(select('类型','kind',['主线','支线'],p.main?0:1),field('目标日期','until',p.until,'date'))+area('项目说明','note',p.note)+area('新增步骤 · 每行一项','steps','','例如，列提纲、完成初稿，分行输入')+field('新增步骤的计划日期','day',date(),'date'),'保存项目','project')
 $('#edit').dataset.key=id||''
}
function profileForm(){
 modal('建立角色档案',hint('只需填写昵称，其余内容可以随时补充。')+two(...Object.entries(profileFields).map(([key,l])=>field(l,key,s.profile[key],'text',key==='name'?'maxlength="18" required':'')))+hint('档案保存在本机。启用云端模型后，请求建议时会附带档案。'),'保存画像','profile','','UserRound')
}
function eventForm(){
 modal('记录事件',select('事件类型','kind',events,0)+area('发生了什么？','text','','一句话记下活动、感受或进展')+hint('需要时可以同步调整当前状态。')+ratings(),'写入日志','event','','NotebookPen')
 const el=$('#edit').elements
 el.kind.onchange=()=>{
 let d=[[0,0,0],[-10,0,5],[-5,-10,5],[-15,-5,5],[5,10,0],[-10,-10,15],[-15,0,0],[5,12,-5],[12,6,-8]][+el.kind.value]
 trio.forEach((k,i)=>{const x=el['v'+i];x.value=clamp(s.values[k]+d[i]);x.nextElementSibling.value=x.value})
 }
}
function panelForm(){
 modal('调整角色状态',hint('勾选要显示的属性，拖动数值可直接修正。压力越高表示负担越重。')+statsKeys().map((k,i)=>'<div class="row">'+check('show'+i,s.config.visible.includes(k),'')+'<div class="grow">'+slider(k,i)+'</div></div>').join('')+field('新增属性 · 初始值 50','extra','','text','maxlength="16" placeholder="例如 创造力"'),'保存调整','panel','','SlidersHorizontal')
}
function morning(){
 const m=s.days[date()]?.morning||{}
 modal('晨间规划',field('昨晚睡眠（小时）','sleep',m.sleep??7.5,'number','required min="0" max="24" step="0.1"')+ratings()+field('今天最想推进什么？','goal',m.goal||'')+field('已有日程','schedule',m.schedule)+field('当前阻碍','block',m.block)+s.config.questions.map((q,i)=>field(q,'q'+i,m.answers?.find(a=>a[0]===q)?.[1])).join('')+hint('先记录晨间状态，再逐条选择要加入的任务。'),'生成建议','morning','','Sun')
}
function evening(){
 const t=tasks(s),old=s.days[date()]?.review
 modal('晚间复盘',head('今日进度 '+t.filter(x=>x.done).length+' / '+t.length,'ListChecks')+t.map((x,i)=>check('done'+i,x.done,x.title)).join('')+ratings()+(old?inset(old):hint('确认进度和状态后，生成可编辑的小结。')),'生成小结','evening','','Moon')
}
function configForm(c){
 draft=c
 modal('配置 · '+c.mode,hint('勾选建议包含的任务类型。默认用时和经验奖励仅影响新任务。')+
 types.map((v,i)=>'<div class="row">'+check('en'+i,c.enabled[i],v)+'<div class="grow">'+field('分钟','min'+i,c.minutes[i],'number','min="1" max="999" required')+'</div><div class="grow">'+field('XP','xp'+i,c.weights[i],'number','min="1" max="999" required')+'</div></div>').join('')+
 check('carry',c.carry,'自动将未完成任务带入今天')+field('每级所需经验','level',c.level,'number','min="10" max="9999" required')+field('展示属性 · 用逗号分隔','visible',c.visible.join('，'),'text','required')+area('每日补充问题 · 每行一个','questions',c.questions.join('\n'))+area('助手行动策略','strategy',c.strategy)+hint('自定义字段会随模板一起分享，请避免填写个人信息。'),'应用配置','config','','LayoutTemplate')
}
function apiForm(){
 modal('配置模型接口',hint('兼容 Chat Completions。密钥使用 Windows 当前用户凭据加密保存。更换地址后需要重新输入密钥。')+'<div class="row">'+btn('vendor:0','DeepSeek','','chip')+btn('vendor:1','OpenAI','','chip')+btn('vendor:2','本机模型','','chip')+'</div>'+field('Base URL','url',settings.url,'url','required')+field('模型名称','model',settings.model,'text','required')+field('API Key '+(settings.hasKey?'· 已保存，留空沿用':''),'key','','password','autocomplete="new-password"')+check('clear',false,'清除已存密钥')+check('on',settings.on,'启用模型接口')+inset('启用后，保存档案、记录事件、提问、规划和复盘时会将档案、任务、统计、近期日志与状态发送至指定接口。关闭后仅使用本地规则。'),'保存设置','api','','Plug')
}
function chat(){
 modal('AI 助手',(history.length?history.slice(-2).map(x=>inset(x)).join(''):inset('可以让我安排任务、记录状态，或一起看看今天适合做什么。'))+'<div class="row wrap">'+examples.map((x,i)=>btn('example:'+i,e(x),'','chip')).join('')+'</div>'+area('','text','','例如：明天添加主线任务写论文 30 分钟')+hint(settings.on?'使用 '+settings.model:'本地规则模式 · 支持简单指令，复杂对话请配置模型接口。'),'发送','chat',btn('api','配置 API','Settings2','text'),'Sparkles')
 $('#edit textarea').focus()
}
async function ask(mode,text='',v,changes=[]){
 modal('整理中',hint('正在结合你的任务与近期状态生成建议…'))
 const current=$('#edit')
 const r=await api('ai',{mode,text,history:mode==='chat'?history:[],values:v,changes,rev:s.rev})
 if(current!==$('#edit')||!dialog.open)return
 report=r
 if(mode==='chat')history=[...history,'我：'+text,'助手：'+r.answer].slice(-6)
 if(mode==='portrait'){
 modal('角色画像',hint(r.source)+area('确认或修正画像','text',r.answer),'保存画像','portrait','','UserRound')
 $('#edit textarea').rows=8;return
 }
 if(mode==='evening'){
 report.changes=changes
 modal('确认晚间复盘',hint(r.source)+area('今日总结与明日行动','summary',r.answer)+hint('保存后更新角色状态，已完成任务的经验不会重复发放。'),'保存复盘','review','','Moon')
 $('#edit textarea').rows=7;report.values=v;return
 }
 const rows=r.actions.map((a,i)=>{
 let h=check('pick'+i,true,({task:'添加任务',event:'记录事件',complete:'完成任务',move:'调整日期',stat:'修正属性'})[a.op])
 if(a.op==='task')h+=field('','title'+i,a.title)+'<div class="row">'+select('类别','k'+i,types,a.k)+field('分钟','min'+i,a.min??s.config.minutes[a.k],'number','min="1" max="1440"')+field('日期','day'+i,a.day,'date')+'</div>'
 if(a.op==='event')h+=field(a.label,'text'+i,a.text)
 if(a.op==='complete')h+=hint(a.title)
 if(a.op==='move')h+=field(a.title,'day'+i,a.day,'date')
 if(a.op==='stat')h+=field(a.key,'value'+i,a.value,'number','min="0" max="100"')
 return '<div class="suggestion">'+h+'</div>'
 }).join('')
 modal('行动建议',hint(r.source)+inset(r.answer)+rows+(rows?'':btn('chat','继续提问','MessageCircle')),rows?'确认写入':'','suggest',btn('close','跳过全部','','text'),'Sparkles')
}
function bridge(){
 modal('连接外部助手',hint('Codex / ChatGPT Work · 使用本地 MCP 的客户端')+'<pre>'+e('codex mcp add earth_online -- "'+settings.exe+'" --no-warnings "'+settings.bridge+'"')+'</pre>'+hint('DeepSeek Harness · MCP stdio 服务参数')+'<pre>'+e(JSON.stringify({serverName:'earth_online',transport:'stdio',command:settings.exe,args:['--no-warnings',settings.bridge],env:{},cwd:settings.path},null,2))+'</pre>'+hint('如果客户端可运行本地命令，也可直接调用')+'<pre>'+e('& "'+settings.exe+'" --no-warnings "'+settings.bridge+'" cli "明天添加主线任务写论文 30 分钟"')+'</pre>')
}
async function exportFile(template){
 const r=await api('export',{template})
 modal('已保存到本地',inset(r.file)+hint(template?'只包含模板配置，导入时会先显示预览。':'包含个人档案与活动记录，不含 API 密钥。'))
}
async function click(action){
 const [a,k]=action.split(':')
 switch(a){
 case 'intake':enterText();break
 case 'prompts':prompts();break
 case 'client':clientChoice=['Codex','ChatGPT Work','DeepSeek Harness'][k];prompts();break
 case 'prompt':promptChoice=+k;prompts();break
 case 'copyPrompt':{
 const el=$('#edit textarea');el.select()
 try{await navigator.clipboard.writeText(el.value);say('已复制提示词')}catch{say('已选中，按 Ctrl+C 复制')}
 break}
 case 'demo':$('#edit textarea').value=intakeDraft=example.replace('2032年5月12日',date(-1));break
 case 'pickFile':$('#intakeFile').click();break
 case 'service':connectionForm(k);break
 case 'restoreCopy':case 'lastConflict':{
 const r=await api('merge-copy',{conflict:a==='lastConflict'})
 modal('已导出到本地',inset(r.file)+hint('内含个人数据，请勿上传。'));break}
 case 'runService':{
 say('正在连接…');Object.assign(settings,await api('run',{kind:k}))
 close();await load();say(settings[k].report);break}

 case 'menu':$('aside').classList.toggle('open');break
 case 'page':page=+k;filter=-1;render();window.scrollTo(0,0);break
 case 'close':close();break
 case 'filter':filter=+k;render();break
 case 'span':span=span===7?30:7;render();break
 case 'scope':scope=+k;render();break
 case 'logs':logFilter=k;render();break
 case 'series':series=s.config.visible[k];render();break
 case 'task':taskForm(k);break
 case 'addTo':taskForm('',k);break
 case 'project':projectForm(k);break
 case 'toggle':{
 const t=s.tasks.find(x=>x.id===k)
 await write({op:t.done?'undo':'complete',id:k},t.done?'已撤销完成':'任务完成  +'+t.xp+' XP');break}
 case 'delete':confirm('删除任务','确认删除这项任务？','remove:'+k);break
 case 'remove':await write({op:'remove',id:k});break
 case 'profile':profileForm();break
 case 'portrait':await ask('portrait');break
 case 'stop':confirm('停止本地服务','所有窗口和助手连接将断开，提醒和同步将暂停。重新打开应用后可重新连接。','stopNow');break
 case 'stopNow':await api('stop');close();app.innerHTML='<div class="blank">本地服务已停止，可以关闭此窗口。</div>';clearInterval(poll);window.removeEventListener('focus',sync);break
 case 'panel':panelForm();break
 case 'event':eventForm();break
 case 'morning':morning();break
 case 'evening':evening();break
 case 'advice':await ask('morning');break
 case 'chat':chat();break
 case 'example':$('#edit textarea').value=examples[k];break
 case 'api':apiForm();break
 case 'bridge':bridge();break
 case 'vendor':{
 const f=$('#edit').elements
 f.url.value=['https://api.deepseek.com','https://api.openai.com/v1','http://127.0.0.1:11434/v1'][k]
 f.model.value=['deepseek-flash','gpt-4.1-mini','qwen3:8b'][k];f.on.checked=true;break}
 case 'xp':modal('修正经验',field('调整量 · 可为负数','amount',0,'number','required min="-9999" max="9999"')+field('原因','text','','text','required'),'保存修正','xp');break
 case 'templates':page=6;render();break
 case 'config':configForm(s.config);break
 case 'preset':{
 const c=preset(Object.keys(policies)[k])
 c.strategy=policies[c.mode].join('，')+'。'
 c.minutes=[[25,15,10,10],[45,20,15,10],[15,10,5,20],[10,5,5,10],[40,15,15,10],[25,10,10,15]][k]
 if(+k===2||+k===3){c.weights=[30,20,10,40];c.enabled[2]=false}
 if(+k===5)c.visible.push('财务安全感')
 if(+k===1)c.questions=['今天要解决哪个研究问题？']
 configForm(c);break}
 case 'share':modal('确认模板内容',hint('不会导出档案、任务、数值、回答、日志和密钥。请检查自定义名称、问题或策略中是否写入私人内容。')+'<pre>'+e(JSON.stringify(s.config,null,2))+'</pre>','导出模板','share');break
 case 'backup':await exportFile(false);break
 case 'import':$('#file').click();break
 }
}
async function submit(form){
 const f=Object.fromEntries(new FormData(form)),id=form.dataset.key,op=form.dataset.id
 switch(op){
 case 'service':{
 Object.assign(settings,await api('service',{...f,kind:id}));close();render()
 if(f.on)await click('runService:'+id);else say('设置已保存')
 break}
 case 'intake':{
 intakeDraft=f.raw;intakeMode=f.engine
 if(!intakeDraft.trim())throw Error('请先粘贴一段记录')
 say('正在解析，尚未写入')
 const p=await api('preview',{text:f.raw,mode:f.engine})
 if($('#edit')===form&&dialog.open)showPreview(p)
 break}
 case 'intakeSave':await savePreview(f);break

 case 'task':case 'xp':case 'profile':case 'project':
 await write({...f,id,op,main:f.kind==='0',steps:f.steps?.split('\n')})
 if(op==='profile'&&settings.on)await ask('portrait')
 else if(op==='profile')modal('我的初始画像',inset(portrait(s))+btn('panel','调整角色面板','SlidersHorizontal'))
 break
 case 'portrait':await write({op,text:f.text},'画像已保存',report.rev);break
 case 'panel':{
 const keys=statsKeys(),visible=keys.filter((k,i)=>f['show'+i])
 if(f.extra.trim())visible.push(f.extra.trim())
 await write({op,visible,values:Object.fromEntries(keys.map((k,i)=>[k,+f['v'+i]]))});break}
 case 'event':
 await write({op,label:events[f.kind],text:f.text,values:values(f)},'已记录事件，行动建议已更新');if(settings.on)await ask('morning');break
 case 'morning':
 await write({op,...f,answers:s.config.questions.map((q,i)=>f['q'+i]),values:values(f)},'')
 await ask('morning');break
 case 'evening':{
 const changed=tasks(s).flatMap((t,i)=>!!t.done!==!!f['done'+i]?[{op:t.done?'undo':'complete',id:t.id}]:[])
 await ask('evening','',values(f),changed);break}
 case 'review':await write([...report.changes,{op:'evening',summary:f.summary,values:report.values}],'今日冒险已存档',report.rev);break
 case 'suggest':{
 const a=report.actions.flatMap((t,i)=>!f['pick'+i]?[]:[{...t,...Object.fromEntries(['title','k','min','day','text','value'].filter(k=>f[k+i]!=null).map(k=>[k,f[k+i]]))}])
 if(a.length)await write(a,'已写入 '+a.length+' 项',report.rev)
 else close()
 break}
 case 'config':{
 const config={...draft,weights:types.map((_,i)=>+f['xp'+i]),enabled:types.map((_,i)=>!!f['en'+i]),minutes:types.map((_,i)=>+f['min'+i]),level:+f.level,carry:!!f.carry,questions:f.questions.split('\n'),strategy:f.strategy,visible:f.visible.split(/[,，]/)}
 await write({op,config},'已应用模板');series=s.config.visible[0];break}
 case 'api':settings=await api('settings',f);close();render();say('已保存接口设置');break
 case 'chat':if(f.text.includes('\n')){intakeDraft=f.text;enterText();break}if(!f.text.trim())throw Error('请输入一个问题');await ask('chat',f.text);break
 case 'share':await exportFile(true);break
 }
}
document.addEventListener('click',ev=>{
 const b=ev.target.closest('[data-act]')
 if($('aside.open')&&!ev.target.closest('aside')){$('aside').classList.remove('open');return}
 if(b)click(b.dataset.act).catch(err=>say(err.message))
})
dialog.addEventListener('submit',async ev=>{
 ev.preventDefault();if(submitting)return
 submitting=true
 try{await submit(ev.target)}catch(err){say(err.message)}finally{submitting=false}
})
dialog.oninput=ev=>{if(ev.target.type==='range')ev.target.nextElementSibling.value=ev.target.value}
dialog.onclick=ev=>{if(ev.target===dialog)close()}
app.onchange=async ev=>{
 if(ev.target.id!=='file')return
 try{
 const file=ev.target.files[0];if(!file)return
 if(file.size>50000)throw Error()
 const t=JSON.parse(await file.text())
 if(t.earthTemplate!==1)throw Error()
 configForm(await api('template',t))
 }catch{say('无效模板，请选择地球online导出的模板 JSON')}finally{ev.target.value=''}
}
async function sync(){
 if(document.hidden||dialog.open||submitting)return
 try{
 const data=await api('state')
 if(!dialog.open&&data.settings.version&&data.settings.version!==settings.version){location.reload();return}
 if(!dialog.open&&(data.s.rev!==s.rev||date()!==currentDay||JSON.stringify(settings)!==JSON.stringify(data.settings))){
 s=data.s;settings=data.settings;currentDay=date();render()
 }
 }catch{say('本地服务未连接，请重新启动地球online')}
}
if(location.hash==='#map')page=1
if(location.hash==='#work'){page=2;logFilter='work'}
await load()
const poll=setInterval(sync,4500)
window.addEventListener('focus',sync)

