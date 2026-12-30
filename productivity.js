'use strict'
const web=require('./web-reader')
const string=maxLength=>({type:'string',minLength:1,maxLength})
const id={type:'integer',minimum:1}
const extra={
 fetch_web:['REVIEW','GitHub and Wikipedia are automatic. Other public sites need one-time approval. Unsafe destinations are blocked.',{url:string(1500)}],
 schedule_daily:['REVIEW','Schedule a recurring local reminder',{title:string(120),time:{type:'string',pattern:'^([01][0-9]|2[0-3]):[0-5][0-9]$'}}],
 list_tasks:['ALLOW','List today’s recurring reminders',{}],
 complete_task:['REVIEW','Mark a task complete for today',{id}],
 remove_task:['REVIEW','Permanently remove a daily reminder',{id}],
 classify_email:['ALLOW','Match a pasted email against comma-separated interests locally',{interests:string(400),subject:string(300),body:string(16000)}]
}
function clock(d=new Date()){
 const pad=n=>String(n).padStart(2,'0')
 return {day:[d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-'),time:pad(d.getHours())+':'+pad(d.getMinutes())}
}
function classify({subject,body,interests}){
 const terms=[...new Set(interests.toLowerCase().split(/[,\n]/).map(s=>s.trim()).filter(Boolean))]
 if(!terms.length||terms.length>20||terms.some(t=>t.length>60))throw Error('Enter 1–20 interests of up to 60 characters each.')
 const words=s=>' '+s.toLowerCase().replace(/[^\p{L}\p{M}\p{N}+#]+/gu,' ').trim()+' '
 const title=words(subject),text=words(body)
 const matches=terms.filter(t=>words(t).trim()&&(title.includes(words(t))||text.includes(words(t))))
 const urgent=/\b(deadline|due today|interview|shortlisted|expires tomorrow|action required)\b/i.test(subject+' '+body)
 const important=matches.length&&(urgent||matches.length>1||matches.some(t=>title.includes(words(t))))
 return {priority:important?'Important':matches.length?'Relevant':'Other',matches,urgent}
}
function install(api,db,atomic,expire,download=web.read){
 const original=api.call,review=api.review,state=api.state
 db.exec(`CREATE TABLE IF NOT EXISTS daily(id INTEGER PRIMARY KEY AUTOINCREMENT,title TEXT,time TEXT,done TEXT,UNIQUE(title,time));
 CREATE TABLE IF NOT EXISTS pages(id INTEGER PRIMARY KEY,body TEXT);`)
 const tasks=(now=clock())=>db.prepare('SELECT * FROM daily ORDER BY time,id').all().map(t=>({...t,status:t.done===now.day?'Done':t.time<=now.time?'Due':'Upcoming'}))
 const page=id=>JSON.parse(db.prepare('SELECT body FROM pages WHERE id=?').get(id)?.body||'null')
 function record(name,args,source,status,why){
  const decision=status==='PENDING'?'REVIEW':status==='RUNNING'?'ALLOW':status
  const requestId=db.prepare('INSERT INTO calls(tool,args,decision,score,reason,status,created) VALUES(?,?,?,?,?,?,?)').run(name,JSON.stringify(args),decision,decision==='BLOCK'?70:decision==='REVIEW'?30:0,why,status,Date.now()).lastInsertRowid
  db.prepare('INSERT INTO origins VALUES(?,?)').run(requestId,source)
  return {requestId,status,why}
 }
 async function fetchPage(id,url,approved){
  try{
   const data=await download(url)
   const status=approved?'APPROVED':'ALLOW'
   atomic(()=>{
    db.prepare('INSERT INTO pages VALUES(?,?)').run(id,JSON.stringify(data))
    db.prepare("UPDATE calls SET status=?,reason='Fetched public page',resolved=? WHERE id=?").run(status,Date.now(),id)
   })
   return {requestId:id,status,why:'Fetched public page',data}
  }catch(e){
   const reason=e.code?'Could not reach the site or verify HTTPS.':e.message
   db.prepare("UPDATE calls SET status='BLOCK',decision='BLOCK',score=70,reason=?,resolved=? WHERE id=?").run(reason,Date.now(),id)
   return {requestId:id,status:'BLOCK',why:reason}
  }
 }
 api.call=function(name,args={},source='Local'){
  if(typeof name!=='string'||!Object.hasOwn(extra,name)){
   const result=original(name,args,source)
   if(name==='request_status'&&result.data?.tool==='fetch_web'&&result.data.status==='APPROVED')result.data.page=page(args.requestId)
   return result
  }
  const [level,reason,fields]=extra[name]
  let safe={},data
  try{
   if(!args||typeof args!=='object'||Array.isArray(args)||Object.keys(fields).length!==Object.keys(args).length)throw Error('Invalid arguments.')
   for(const [key,type] of Object.entries(fields)){
    const v=args[key]
    if(type===id?(!Number.isSafeInteger(v)||v<=0):typeof v!=='string'||!v.trim()||v.length>(type.maxLength||5)||!v.isWellFormed()||/[\u0000\u202a-\u202e\u2066-\u2069]/.test(v)||(type.pattern&&!new RegExp(type.pattern).test(v)))throw Error('Invalid '+key+'.')
   }
   if(name==='fetch_web'){
    const p=web.inspect(args.url)
    safe={url:p.url}
    if(!p.trusted)return record(name,safe,source,'PENDING','Approve this exact HTTPS page once.')
    const r=record(name,safe,source,'RUNNING','Checking public destination')
    return fetchPage(r.requestId,p.url,false)
   }
   if(name==='classify_email')data=classify(args)
   else{
    safe={...args}
    if(name==='list_tasks')data=tasks()
    if(name==='schedule_daily'){
     safe.title=args.title.trim()
     if(/[\x00-\x1f]/.test(safe.title))throw Error('Use one line for the title.')
     if(tasks().some(t=>t.title===safe.title&&t.time===args.time))throw Error('Already scheduled.')
    }
    if(args.id){
     const task=tasks().find(t=>t.id===args.id)
     if(!task)throw Error('Task not found.')
     safe.title=task.title
     if(name==='complete_task')safe.day=clock().day
    }
   }
   return {...record(name,safe,source,level==='REVIEW'?'PENDING':'ALLOW',reason),data}
  }catch(e){return record(name,{},source,'BLOCK',e.message)}
 }
 api.review=function(ids,approve){
  if(!Array.isArray(ids)||typeof approve!=='boolean'||!ids.length||ids.length>50||!ids.every(Number.isSafeInteger))throw Error('Invalid selection')
  const find=db.prepare('SELECT * FROM calls WHERE id=?')
  if(!ids.some(i=>Object.hasOwn(extra,find.get(i)?.tool)))return review(ids,approve)
  if(ids.length!==1)throw Error('Review one request at a time.')
  expire()
  const i=ids[0]
  const url=atomic(()=>{
   const r=find.get(i)
   if(r.status!=='PENDING')throw Error('Already resolved or expired.')
   const a=JSON.parse(r.args)
   const fetching=approve&&r.tool==='fetch_web'
   if(approve){
    switch(r.tool){
     case 'fetch_web':web.inspect(a.url);break
     case 'schedule_daily':
      if(!db.prepare('INSERT OR IGNORE INTO daily(title,time) VALUES(?,?)').run(a.title,a.time).changes)throw Error('Already scheduled. Reject the duplicate.')
      break
     case 'complete_task':
      if(a.day!==clock().day||!db.prepare('UPDATE daily SET done=? WHERE id=?').run(a.day,a.id).changes)throw Error('Task or date changed. Reject and retry.')
      break
     case 'remove_task':
      if(!db.prepare('DELETE FROM daily WHERE id=?').run(a.id).changes)throw Error('Already removed. Reject this request.')
      break
     default:throw Error('Invalid tool.')
    }
   }
   db.prepare('UPDATE calls SET status=?,resolved=? WHERE id=?').run(fetching?'RUNNING':approve?'APPROVED':'REJECTED',Date.now(),i)
   return fetching?a.url:null
  })
  if(url)return fetchPage(i,url,true).then(r=>{if(r.status==='BLOCK')throw Error(r.why);return {count:1}})
  return {count:1}
 }
 api.state=()=>{const s=state();return {...s,rules:{...s.rules,...extra},daily:tasks(),day:clock().day,zone:Intl.DateTimeFormat().resolvedOptions().timeZone}}
 api.page=page
 api.tools.push(...Object.entries(extra).map(([name,[,description,properties]])=>({name,description,inputSchema:{type:'object',properties,required:Object.keys(properties),additionalProperties:false}})))
 return {tasks}
}
module.exports={install,classify,clock,extra}
