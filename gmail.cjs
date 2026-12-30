// SentinelMCP • Gmail read-only • Node.js 24 • no npm dependencies
// Save beside server.js. Stop Sentinel, run node GmailUpdate.txt then node server.js.
// Installs gmail.cjs and two small hooks in server.js. Does not modify the database.
// Keep Google's Desktop JSON outside the project. Choose it only in Tools.
'use strict'
const http=require('node:http')
const crypto=require('node:crypto')
const scope='https://www.googleapis.com/auth/gmail.readonly'
const random=()=>crypto.randomBytes(32).toString('base64url')
const base='https://gmail.googleapis.com/gmail/v1/users/me/'
const clean=x=>String(x||'').replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g,' ').slice(0,800)
function createGmail(request=fetch){
 const {classify}=require('./productivity')
 let account=null,pending=null
 function cancel(){
  if(!pending)return
  const p=pending
  pending=null
  clearTimeout(p.timer)
  p.listener.close()
  p.listener.closeAllConnections()
 }
 function status(){
  if(account&&account.expires<=Date.now())account=null
  return {connected:!!account,pending:!!pending,email:account?.email||''}
 }
 async function google(path,access){
  let r
  try{r=await request(base+path,{headers:{Authorization:'Bearer '+access},redirect:'error',signal:AbortSignal.timeout(15000)})}
  catch{throw Error('Could not reach Gmail. Check your connection and retry.')}
  if(r.status===401){
   if(account?.access===access)account=null
   throw Error('Gmail session expired. Connect again.')
  }
  if(r.status===403)throw Error('Google denied access. Check Gmail API, test users and read-only consent.')
  if(r.status===429)throw Error('Gmail request limit reached. Try again later.')
  if(!r.ok)throw Error('Gmail request failed ('+r.status+'). Retry the inbox check.')
  try{return await r.json()}catch{throw Error('Unexpected Gmail response.')}
 }
 async function connect({clientId,secret}){
  if(typeof clientId!=='string'||!/^[-a-zA-Z0-9]+\.apps\.googleusercontent\.com$/.test(clientId)||typeof secret!=='string'||!secret||secret.length>512)throw Error('Select a valid Google Desktop app JSON file.')
  if(status().connected)throw Error('Disconnect the current account first.')
  cancel()
  const state=random(),verifier=random()
  const challenge=crypto.createHash('sha256').update(verifier).digest('base64url')
  const p={used:false}
  let redirect
  const listener=p.listener=http.createServer(async(req,res)=>{
   const finish=(code,message)=>{
    res.writeHead(code,{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'",Connection:'close'})
    res.end(message)
   }
   if(req.method!=='GET'||!redirect||req.headers.host!==new URL(redirect).host||!req.url.startsWith('/?'))return finish(404,'Unknown callback.')
   const params=new URL(req.url,redirect).searchParams
   if(p!==pending||p.used||params.get('state')!==state)return finish(403,'Invalid or expired authorization. Return to Sentinel.')
   p.used=true
   let message='Authorization cancelled. Return to Sentinel and connect again.',code=400
   try{
    if(!params.has('error')&&params.get('code')){
     const exchange=await request('https://oauth2.googleapis.com/token',{method:'POST',redirect:'error',signal:AbortSignal.timeout(15000),body:new URLSearchParams({
      client_id:clientId,client_secret:secret,code:params.get('code'),redirect_uri:redirect,code_verifier:verifier,grant_type:'authorization_code'
     })})
     if(!exchange.ok)throw Error()
     const token=await exchange.json()
     if(!token.access_token||token.scope?.trim()!==scope||!(Number(token.expires_in)>30))throw Error()
     const profile=await google('profile?fields=emailAddress',token.access_token)
     if(p!==pending||!profile.emailAddress)throw Error()
     account={access:token.access_token,email:clean(profile.emailAddress),expires:Date.now()+Math.min(3600,Number(token.expires_in)-30)*1000}
     message='Gmail connected in read-only mode. Close this tab and return to Sentinel.'
     code=200
    }
   }catch{message='Connection failed. Check Gmail API, Desktop client, test user and gmail.readonly consent. Return to Sentinel and retry.'}
   if(p===pending)pending=null
   clearTimeout(p.timer)
   finish(code,message)
   listener.close()
  })
  pending=p
  await new Promise((resolve,reject)=>{
   listener.once('error',()=>{if(p===pending)pending=null;reject(Error('Could not open the local sign-in callback.'))})
   listener.listen(0,'127.0.0.1',resolve)
  })
  if(p!==pending){listener.close();throw Error('Start the connection again.')}
  redirect='http://127.0.0.1:'+listener.address().port+'/'
  p.timer=setTimeout(()=>{if(p===pending)cancel()},300000)
  p.timer.unref()
  return {url:'https://accounts.google.com/o/oauth2/v2/auth?'+new URLSearchParams({
   client_id:clientId,redirect_uri:redirect,response_type:'code',scope,state,code_challenge:challenge,code_challenge_method:'S256',access_type:'online',prompt:'select_account consent',include_granted_scopes:'false'
  })}
 }
 async function inbox({mode,interests}){
  if(!status().connected)throw Error('Open Tools → Gmail and connect your account first.')
  const owner=account
  const queries={unread:'in:inbox is:unread',important:'in:inbox is:unread',internship:'in:inbox {internship internships intern}',today:'in:inbox after:'+Math.floor(new Date().setHours(0,0,0,0)/1000)}
  if(!Object.hasOwn(queries,mode)||typeof interests!=='string'||interests.length>400)throw Error('Invalid search or interests.')
  classify({subject:'',body:'',interests})
  const query=new URLSearchParams({maxResults:'10',q:queries[mode],fields:'messages(id),nextPageToken'})
  const list=await google('messages?'+query,owner.access)
  const items=[]
  const ids=(list.messages||[]).slice(0,10)
  for(let i=0;i<ids.length;i+=4){
   if(owner!==account)throw Error('Account changed. Retry.')
   const batch=await Promise.all(ids.slice(i,i+4).map(async({id})=>{
    if(!/^[a-z0-9_-]+$/i.test(id))throw Error('Unexpected message ID.')
    const m=await google('messages/'+id+'?format=metadata&metadataHeaders=Subject&metadataHeaders=From&fields=internalDate,snippet,payload(headers)',owner.access)
    const header=name=>clean(m.payload?.headers?.find(h=>h.name.toLowerCase()===name)?.value)
    const subject=header('subject')||'(No subject)',body=clean(m.snippet)
    return {subject,from:header('from'),snippet:body,date:Number(m.internalDate)||0,...classify({subject,body,interests})}
   }))
   items.push(...batch)
  }
  if(owner!==account)throw Error('Account changed. Retry.')
  const rank={Important:0,Relevant:1,Other:2}
  items.sort((a,b)=>rank[a.priority]-rank[b.priority]||b.date-a.date)
  return {checked:items.length,more:!!list.nextPageToken,items:items.filter(m=>mode!=='important'||m.priority==='Important')}
 }
 async function route(path,body){
  switch(path){
   case '/gmail/status':return status()
   case '/gmail/connect':return connect(body)
   case '/gmail/inbox':return inbox(body)
   case '/gmail/disconnect':cancel();account=null;return status()
   default:throw Error('Unknown Gmail action.')
  }
 }
 return {route}
}
function gmailUI(){
 let email='',epoch=0,watch,loading=false
 const info=msg=>{$('#gmInfo').textContent=msg}
 const labels={unread:'Unread inbox',important:'Important unread',today:'Today’s inbox',internship:'Internship search'}
 function purge(){
  epoch++
  $('#gmResults').replaceChildren()
  historyItems=historyItems.filter(x=>!x.output.privateGmail)
  if(data&&(page===4||page===6))drawChat()
 }
 function show(s){
  if(email!==s.email)purge()
  email=s.email
  $('#gmAuth').hidden=s.connected||s.pending
  $('#gmSearch').hidden=!s.connected
  $('#gmOff').hidden=!s.connected&&!s.pending
  $('#gmOff').textContent=s.pending?'Cancel sign-in':'Disconnect'
  $('#gmWho').textContent=email|| (s.pending?'Waiting for Google…':'Disconnected')
  if(!s.pending){
   if(watch)clearInterval(watch)
   $('#gmLink').hidden=true
   $('#gmLink').removeAttribute?.('href')
  }
 }
 async function sync(){
  try{
   const s=await api('gmail/status',{})
   const changed=!!email&&!s.connected
   show(s)
   if(changed)info('Session ended. Connect again to read Gmail.')
   if(s.connected&&$('#gmInfo').textContent?.startsWith('Open Google'))info('Connected. Choose an inbox view below.')
   if(!s.connected&&!s.pending&&$('#gmInfo').textContent?.startsWith('Open Google'))info('Sign-in did not finish. Select your JSON and try again.')
  }catch{info('Cannot reach the local server. Reopen the dashboard link.')}
 }
 $('#gmConnect').onclick=async()=>{
  const input=$('#gmFile')
  const file=input.files[0]
  if(!file||file.size>24000)return info('Select the downloaded Desktop app JSON first.')
  $('#gmConnect').disabled=true
  try{
   let c
   try{c=JSON.parse(await file.text()).installed}catch{}
   if(!c?.client_id||!c.client_secret)throw Error('Choose the original Desktop app JSON from Google Cloud.')
   const {url}=await api('gmail/connect',{clientId:c.client_id,secret:c.client_secret})
   const link=$('#gmLink')
   link.href=url;link.hidden=false
   show({connected:false,pending:true,email:''})
   info('Open Google sign-in below, approve read-only access and return here within five minutes.')
   if(watch)clearInterval(watch);watch=setInterval(sync,2000)
  }catch(e){info(e.message)}
  finally{input.value='';$('#gmConnect').disabled=false}
 }
 $('#gmOff').onclick=async()=>{
  purge()
  try{
   show(await api('gmail/disconnect',{}))
   info('Disconnected locally. Remove Google account access separately to revoke consent.')
  }catch(e){info(e.message)}
 }
 function command(q){
  if(!/\b(?:gmail|emails?|inbox|mails?)\b/i.test(q)||!/^\s*(?:(?:please|can you)\s+)?(?:check|find|list|show|read|open|summarize|summarise|gmail)\b/i.test(q))return null
  if(/\b(send|write|reply|forward|delete|create|save|schedule|draft)\b/i.test(q))return 'unsupported'
  return /\bintern(ship)?s?\b/i.test(q)?'internship':/\btoday\b/i.test(q)?'today':/\bimportant\b/i.test(q)?'important':'unread'
 }
 const line=m=>m.priority+' · '+m.subject+'\n'+m.from+(m.date?' · '+new Date(m.date).toLocaleString():'')+
  (m.matches.length?'\nMatched '+m.matches.join(', '):'')+(m.snippet?'\n'+m.snippet:'')
 async function load(mode,task){
  if(loading)return toast('Gmail check already running.')
  loading=true
  const stamp=epoch
  if(!task)$('#gmResults').replaceChildren()
  info('Checking Gmail…')
  try{
   if(mode==='unsupported')throw Error('Read-only Gmail supports checking messages only.')
   const interests=$('#interests').value.trim()
   if(!interests)throw Error('Enter comma-separated interests under Email priority.')
   const r=await api('gmail/inbox',{mode,interests})
   if(stamp!==epoch)return
   try{localStorage.setItem('sentinelInterests',interests)}catch{}
   const summary=labels[mode]+' · '+r.items.length+' shown of '+r.checked+' checked.'+(r.more?' More messages available in Gmail.':'')
   info(summary)
   if(task){
    historyItems.push({task,output:{privateGmail:true,steps:[],ms:0,status:'FINISHED',answer:[summary,...r.items.map(line)].join('\n\n')}})
   }else{
    for(const m of r.items){
     const row=document.createElement('div')
     row.className='item'
     row.style.whiteSpace='pre-wrap'
     row.textContent=line(m)
     $('#gmResults').append(row)
    }
   }
  }catch(e){
   info(e.message)
   if(task)historyItems.push({task,output:{privateGmail:true,steps:[],ms:0,status:'ERROR',answer:e.message}})
   await sync()
  }finally{loading=false}
 }
 $('#gmCheck').onclick=()=>load($('#gmMode').value)
 $('#gmClear').onclick=purge
 globalThis.gmailShortcut=async task=>{
  const mode=command(task)
  if(!mode)return false
  busy(true,'Checking Gmail…')
  try{await load(mode,task);$('#task').value=''}
  finally{busy(false);$('#chat').scrollTop=$('#chat').scrollHeight}
  return true
 }
 sync()
 setInterval(()=>{if(email)sync()},30000)
}
function render(html){
 const box=`<section class="panel" id="gmBox" style="margin-bottom:20px">
 <div class="head line"><h2>Gmail</h2><small id="gmWho">Checking connection…</small></div>
 <div class="item"><p>Read-only · Up to 10 messages per check. Local ranking uses the interests below, subject and available snippet.</p>
 <div id="gmAuth"><label>Google Desktop app JSON<input type="file" id="gmFile" accept=".json,application/json"></label>
 <button type="button" id="gmConnect" class="dark">Connect Gmail</button></div>
 <p id="gmInfo" role="status">Choose the JSON from Google Cloud. Never enter your Google password here.</p>
 <a id="gmLink" hidden target="_blank" rel="noopener noreferrer" class="link">Open Google sign-in ↗</a>
 <div id="gmSearch" hidden><select id="gmMode" aria-label="Gmail view">
 <option value="unread">Unread inbox</option><option value="important">Important unread</option>
 <option value="internship">Internships</option><option value="today">Today</option></select>
 <button type="button" id="gmCheck" class="dark">Check Gmail</button>
 <button type="button" id="gmClear">Clear results</button></div>
 <button type="button" hidden id="gmOff">Disconnect</button>
 <p>Access ends when the local server stops or the session expires. Anyone with this dashboard link could read your connected inbox. Keep it private.</p></div>
 <div id="gmResults"></div></section>`
 function swap(a,b){
  if(!html.includes(a))throw Error('Incompatible Sentinel dashboard. Install the daily tools update first.')
  html=html.replace(a,()=>b)
 }
 swap('<div class="panel">\n <div class="head line"><h2>Email priority</h2>',box+'\n<div class="panel">\n <div class="head line"><h2>Email priority</h2>')
 swap('Local keyword matching · No Gmail connection','Shared interests · Manual classifier')
 swap(' const context=historyItems.slice(-2)',' const context=historyItems.filter(x=>!x.output.privateGmail).slice(-2)')
 swap(' if(!resume&&!task)return',' if(!resume&&!task)return\n if(!resume&&await globalThis.gmailShortcut(task))return')
 swap('refresh();checkModel();setInterval','('+gmailUI.toString()+')();\nrefresh();checkModel();setInterval')
 return html
}
module.exports={createGmail,render}
if(require.main===module){
 const fs=require('node:fs'),path=require('node:path')
 const file=name=>path.join(__dirname,name)
 const read=name=>fs.readFileSync(file(name),'utf8').replace(/\r\n/g,'\n')
 const src=fs.readFileSync(__filename,'utf8')
 if(!src.trimEnd().endsWith('// END GMAIL UPDATE'))throw Error('Copy the complete file first.')
 const html=render(read('index.html'))
 new (require('node:vm').Script)(html.split('<script>')[1].split('</script>')[0])
 const old=read('server.js')
 if(old.includes("require('./gmail.cjs')")){console.log('Gmail already installed. Run node server.js');process.exit(0)}
 const marker="const html=require('node:fs').readFileSync(__dirname+'/index.html')"
 const route="    if(req.url==='/classify')"
 if(!old.includes(marker)||!old.includes(route)||!old.includes("req.headers.origin!==url")||!old.includes('req.headers.authorization')||!fs.existsSync(file('productivity.js')))throw Error('Expected the Daily Tools version of SentinelMCP.')
 const updated=old.replace(marker,"const gmailModule=require('./gmail.cjs')\nconst gmail=gmailModule.createGmail()\nconst html=gmailModule.render(require('node:fs').readFileSync(__dirname+'/index.html','utf8').replace(/\\r\\n/g,'\\n'))")
  .replace(route,"    if(req.url.startsWith('/gmail/'))return send(200,await gmail.route(req.url,await json(req)))\n"+route)
 new (require('node:vm').Script)(updated)
 const backup='server.before-gmail-'+Date.now()+'.bak'
 fs.copyFileSync(file('server.js'),file(backup),fs.constants.COPYFILE_EXCL)
 if(path.resolve(__filename)!==file('gmail.cjs'))fs.writeFileSync(file('gmail.cjs'),src,{flag:'wx'})
 const tmp=file('server.'+random()+'.tmp')
 fs.writeFileSync(tmp,updated,{flag:'wx'})
 fs.renameSync(tmp,file('server.js'))
 console.log('Gmail installed. Backup:',backup,'\nRun node server.js and open Tools → Gmail.')
}
// END GMAIL UPDATE
