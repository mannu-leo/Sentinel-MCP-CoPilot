const {state,review,call,page}=require('./gateway')
const run=require('./agent')
const key=require('node:crypto').randomBytes(32).toString('hex')
let hostname='127.0.0.1:'+(process.env.PORT||4387)
let url='http://'+hostname
const gmailModule=require('./gmail.cjs')
const gmail=gmailModule.createGmail()
const html=gmailModule.render(require('node:fs').readFileSync(__dirname+'/index.html','utf8').replace(/\r\n/g,'\n'))
const {health}=require('./planner')
const paused=new Map()
function pause(id,session){
  paused.set(id,session)
  if(paused.size>32)paused.delete(paused.keys().next().value)
  setTimeout(()=>paused.delete(id),30*60*1000).unref()
}
async function json(req){
  const chunks=[]
  let length=0
  for await(const chunk of req){
    length+=chunk.length
    if(length>80000)throw Error('Too large')
    chunks.push(chunk)
  }
  return JSON.parse(Buffer.concat(chunks).toString())
}
let busy=false
const server=require('node:http').createServer(async(req,res)=>{
  function send(code,payload){
    res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store'})
    res.end(JSON.stringify(payload))
  }
  if(req.headers.host!==hostname)return send(403,'Invalid host')
  if(req.url==='/'&&req.method==='GET'){
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer',
      'Content-Security-Policy':"default-src 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'"})
    return res.end(html)
  }
  if(req.headers.authorization!=='Bearer '+key)return send(403,'Open the link printed in the terminal.')
  if(req.method==='GET'&&req.url==='/state')return send(200,state())
  if(req.method==='GET'&&req.url==='/health')return send(200,await health())
  if(req.method!=='POST'||req.headers.origin!==url)return send(403,'Forbidden')
  try{
    if(req.url.startsWith('/gmail/'))return send(200,await gmail.route(req.url,await json(req)))
    if(req.url==='/classify')return send(200,await call('classify_email',await json(req),'Operator'))
    if(req.url==='/page'){
      const {id}=await json(req)
      if(!Number.isSafeInteger(id))throw Error('Invalid page')
      return send(200,page(id))
    }
    if(req.url==='/agent'){
      const {task,resume,context=[]}=await json(req)
      if(busy)return send(409,'Agent already running')
      const session=paused.get(resume)
      if(resume!==undefined){
        if(!session)throw Error('Session ended. Check Activity for the outcome.')
        if(state().calls.find(r=>r.id===resume)?.status!=='APPROVED')throw Error('Approval required')
        paused.delete(resume)
      }else if(typeof task!=='string'||!task.trim()||task.length>2000)throw Error('Provide a task up to 2000 characters.')
      if(!Array.isArray(context)||context.length>4||context.some(x=>typeof x!=='string'||x.length>800))throw Error('Invalid context')
      busy=true
      try{
        const t=Date.now()
        const output=await run(session?'continue':task,{interactive:true,context,session,resume,pause})
        return send(200,{...output,ms:Date.now()-t})
      }finally{busy=false}
    }
    if(req.url==='/run'||req.url==='/files'){
      if(busy)return send(409,'Agent already running')
      busy=true
      try{const result=await run(req.url==='/files'?'--file-demo':undefined);return send(200,result||{ok:true})}finally{busy=false}
    }
    if(req.url==='/review'){
      const {ids,approve}=await json(req)
      return send(200,await review(ids,approve))
    }
    send(404,'Missing route')
  }catch(e){send(409,e.message)}
})
server.on('error',e=>{
  console.error(e.code==='EADDRINUSE'?'Port busy. Close the previous Sentinel terminal or set PORT to another number.':e.message)
  process.exitCode=1
})
server.listen(Number(hostname.split(':')[1]),'127.0.0.1',()=>{
  hostname='127.0.0.1:'+server.address().port; url='http://'+hostname
  const link=url+'/#'+key
  console.log('Private dashboard link (keep local): '+link)
  if(process.argv.includes('--open')&&process.platform==='win32')
    require('child_process').spawn('explorer.exe',[link],{detached:true,stdio:'ignore'}).unref()
})
