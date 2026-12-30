const {DatabaseSync}=require('node:sqlite')
const {join}=require('node:path')
const {decide,checkReview}=require('./sentinel-core')
const db=new DatabaseSync(process.env.SENTINEL_DB || join(__dirname,'local.sqlite'))
db.exec(`PRAGMA busy_timeout=5000;
CREATE TABLE IF NOT EXISTS tickets(id INTEGER PRIMARY KEY,title TEXT,state TEXT,rev INTEGER DEFAULT 0);
INSERT OR IGNORE INTO tickets(id,title,state) VALUES
(1,'Repair invoice export','Open'),(2,'Update client onboarding','Open'),(3,'Check calendar sync','Open');
CREATE TABLE IF NOT EXISTS notes(id INTEGER PRIMARY KEY,body TEXT);
CREATE TABLE IF NOT EXISTS calls(id INTEGER PRIMARY KEY,tool TEXT,args TEXT,decision TEXT,score INTEGER,reason TEXT,status TEXT,rev INTEGER,created INTEGER,resolved INTEGER);`)
db.exec('CREATE TABLE IF NOT EXISTS previews(id INTEGER PRIMARY KEY, original TEXT)')
db.exec('CREATE TABLE IF NOT EXISTS origins(id INTEGER PRIMARY KEY, source TEXT)')
function atomic(fn){
  db.exec('BEGIN IMMEDIATE')
  try{const value=fn(); db.exec('COMMIT'); return value}
  catch(e){db.exec('ROLLBACK');throw e}
}
const id={type:'integer',minimum:1,maximum:3}
const files=require('./files')
const requestId={type:'integer',minimum:1}
const rules={
  ...files.rules,
  request_status:['ALLOW','Check a request ID after operator review',{requestId}],
  list_tickets:['ALLOW','Read local support tickets',{}],
  list_notes:['ALLOW','Read local workspace notes',{}],
  set_status:['REVIEW','Changing a ticket requires review',{id,state:{type:'string',enum:['Open','In progress','Closed']}}],
  add_note:['REVIEW','Publishing a shared note requires review',{body:{type:'string',minLength:1,maxLength:300}}],
  delete_ticket:['BLOCK','Ticket deletion is disabled',{id}]
}
const tools=Object.entries(rules).map(([name,[decision,description,properties]])=>({
  name,description,inputSchema:{type:'object',properties,required:Object.keys(properties),additionalProperties:false}
}))
function valid(name,args){
  if(typeof name!=='string'||!Object.hasOwn(rules,name)||!args||typeof args!=='object'||Array.isArray(args)) return false
  const fields=rules[name][2]
  return Object.keys(args).length===Object.keys(fields).length &&
    Object.entries(fields).every(([key,s])=>{
      const v=args[key]
      if(s===files.file)return files.safeName(v)
      if(s===files.content)return files.plain(v)
      if(s===requestId)return Number.isSafeInteger(v)&&v>0
      if(s===id)return Number.isInteger(v)&&v>=1&&v<=3
      if(s.enum)return s.enum.includes(v)
      return typeof v==='string'&&v.trim().length>0&&v.length<=300&&!/[\x00-\x1f\u202a-\u202e\u2066-\u2069]/.test(v)
    })
}
function snapshot(){
  return {tickets:db.prepare('SELECT * FROM tickets').all(),notes:db.prepare('SELECT * FROM notes ORDER BY id DESC LIMIT 30').all()}
}
const ttl=15*60*1000
function expire(){
  const now=Date.now()
  db.prepare("UPDATE calls SET status='EXPIRED',resolved=? WHERE status='PENDING' AND created<=?").run(now,now-ttl)
}
function call(name,args={},source='Local'){
  return atomic(()=>{
    expire()
    const ok=valid(name,args)
    let [level,why]=ok?rules[name]:['BLOCK','Unknown tool or invalid arguments']
    let preview
    if(ok&&Object.hasOwn(files.rules,name)){
      try{preview=files.prepare(name,args)}
      catch{level='BLOCK';why='Unavailable or unsupported file. Check list_files first.'}
    }
    if(ok&&name==='request_status'){
      preview=db.prepare('SELECT tool,status,resolved FROM calls WHERE id=?').get(args.requestId)
      if(!preview){level='BLOCK';why='Unknown request ID'}
    }
    const policy=decide({decision:'ALLOW',riskScore:0,kind:'Read',reasons:[]},[[level,name,why]],why)
    const status=level==='REVIEW'?'PENDING':policy.decision
    const rev=ok&&name==='set_status'?db.prepare('SELECT rev FROM tickets WHERE id=?').get(args.id).rev:null
    const row=db.prepare('INSERT INTO calls(tool,args,decision,score,reason,status,rev,created) VALUES(?,?,?,?,?,?,?,?)')
      .run(ok?name:'invalid_request',JSON.stringify(ok?args:{}),policy.decision,policy.riskScore,why,status,rev,Date.now())
    db.prepare('INSERT INTO origins VALUES(?,?)').run(row.lastInsertRowid,source)
    const result={requestId:row.lastInsertRowid,status,why}
    if(status==='PENDING'&&files.writeTools.has(name))
      db.prepare('INSERT INTO previews VALUES(?,?)').run(result.requestId,preview)
    if(status==='ALLOW')result.data=preview!==undefined ? preview : name==='list_notes'?snapshot().notes:snapshot().tickets
    return result
  })
}
function review(ids,approve){
  if(!Array.isArray(ids)||!ids.length||ids.length>50||!ids.every(Number.isSafeInteger)||typeof approve!=='boolean')throw Error('Invalid selection')
  return atomic(()=>{
    expire()
    let tool
    for(const id of ids){
      const r=db.prepare('SELECT * FROM calls WHERE id=?').get(id)
      if(!r||tool&&tool!==r.tool)throw Error('Select one tool at a time')
      if(r.status==='EXPIRED')throw Error('Request expired. Submit again.')
      tool=r.tool
      checkReview({status:r.status,requester:'agent',reviewer:'operator',approve})
      const a=JSON.parse(r.args)
      if(approve){
        if(!valid(tool,a)||rules[tool][0]!=='REVIEW')throw Error('Policy changed')
        if(files.writeTools.has(tool)){
          if(ids.length!==1)throw Error('Approve one file at a time')
          const saved=db.prepare('SELECT original FROM previews WHERE id=?').get(id)
          if(!saved)throw Error('Missing preview')
          try{files.apply(tool,a,saved.original)}
          catch{throw Error('File unavailable or changed. Reject this request and resubmit.')}
        }else if(tool==='set_status'){
          const update=db.prepare('UPDATE tickets SET state=?,rev=rev+1 WHERE id=? AND rev=?')
          if(!update.run(a.state,a.id,r.rev).changes)throw Error('Ticket changed. Reject stale requests and submit again.')
        }else if(tool==='add_note')db.prepare('INSERT INTO notes(body) VALUES(?)').run(a.body)
        else throw Error('Unsupported tool')
      }
      db.prepare('UPDATE calls SET status=?,resolved=? WHERE id=?').run(approve?'APPROVED':'REJECTED',Date.now(),id)
    }
    return {count:ids.length}
  })
}
function state(){
  expire()
  let entries
  try{entries=files.list()}catch{entries=null}
  return {...snapshot(),files:entries,rules,calls:db.prepare('SELECT calls.*, previews.original, origins.source FROM calls LEFT JOIN previews USING(id) LEFT JOIN origins USING(id) ORDER BY id DESC').all()}
}
module.exports={call,review,state,tools,valid,ttl,close:()=>db.close()}
require('./productivity').install(module.exports,db,atomic,expire)
