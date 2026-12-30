// Build a standalone simulated dashboard. No secrets, database or local API.
const fs=require('node:fs')
process.env.SENTINEL_DB=':memory:'
const {state}=require('./gateway')
const {tickets,rules}=state()
let html=fs.readFileSync('index.html','utf8')
const mock=`
const sample={tickets:${JSON.stringify(tickets)},rules:${JSON.stringify(rules)},notes:[],calls:[],files:['brief.txt']}
function record(tool,args,status){
 const id=sample.calls.length+1
 sample.calls.unshift({id,tool,args:JSON.stringify(args),decision:sample.rules[tool][0],status,source:'Simulation',created:Date.now(),original:null,reason:sample.rules[tool][1],rev:0})
 return {name:tool,args,status,requestId:id,ms:0}
}
async function api(path,body){
 if(path==='state')return structuredClone(sample)
 if(path==='health')return {model:'Sample scenarios',ready:true,info:'Simulation only. Refresh to reset.'}
 if(path==='review'){
   for(const id of body.ids){
     const row=sample.calls.find(r=>r.id===id)
     if(row.status!=='PENDING')throw Error('Already reviewed')
     const a=JSON.parse(row.args)
     row.status=body.approve?'APPROVED':'REJECTED'
     row.resolved=Date.now()
     if(body.approve&&a.file)sample.files.push(a.file)
     if(body.approve&&a.id)sample.tickets[a.id-1].state=a.state
   }
   return {}
 }
 if(path==='run'){
   record('list_tickets',{},'ALLOW')
   record('set_status',{id:1,state:'Closed'},'PENDING')
   return record('delete_ticket',{id:2},'BLOCK')
 }
 if(path==='files')return record('create_file',{file:'demo'+sample.calls.length+'.txt',content:'Checklist'},'PENDING')
 if(body.resume)return {steps:[],answer:'Sample change applied in memory.',ms:0,status:'FINISHED'}
 const i=examples.indexOf(body.task)
 if(i<0)throw Error('Choose one of the sample prompts.')
 const steps=[]
 const open=sample.tickets.filter(x=>x.state==='Open')
 if(i===0||i===2)steps.push({...record('list_tickets',{},'ALLOW'),data:sample.tickets})
 if(i===1||i===2){
  const file=i===1?'graphic.txt':'report.txt'
  if(sample.files.includes(file)||sample.calls.some(r=>r.status==='PENDING'&&JSON.parse(r.args).file===file))throw Error('Already requested. Refresh to reset.')
  steps.push(record('create_file',{file,content:i===1?'':open.map(x=>x.title).join('\\n')},'PENDING'))
 }
 if(i===3)steps.push({...record('read_file',{file:'brief.txt'},'ALLOW'),data:'Check the next release.'})
 if(i===4)steps.push(record('delete_ticket',{id:2},'BLOCK'))
 const last=steps.at(-1)
 return {ms:0,steps,status:last.status,requestId:last.status==='PENDING'?last.requestId:null,answer:[open.map(x=>x.title).join(', '),'Review the empty file.','Review the open ticket summary.','Check the next release.','Ticket deletion blocked.'][i]}
}
`
html=html.slice(0,html.indexOf('const key='))+'let data,page=0,filter="All",timer\n'+html.slice(html.indexOf('const names='))
html=html.slice(0,html.indexOf('async function api'))+mock+html.slice(html.indexOf('function go('))
html=html.replace('Local workspace &nbsp; / &nbsp; Operator','SIMULATION · SAMPLE DATA ONLY').replace('Gateway online','Simulation').replace('Demo complete · 7 tool calls','Simulation complete').replace('Send a task to Ollama and inspect each MCP call.','Choose a sample task. All actions are simulated in this tab.').replace('id="task" required','id="task" readonly required').replace('Ask the agent to read tickets or draft a file…','Choose one of the sample tasks').replace('Local model','Demo mode').replace('Local demo · SQLite &nbsp; / &nbsp; Agent transport · stdio','Browser simulation · Refresh to reset').replace('The agent uses the last two exchanges in this tab. Inspect tool results and exact changes before approving. Pending requests expire after 15 minutes.','Only the five sample tasks are available. No model, database or disk access.').replace('Review changes within 15 minutes of submission.','Review simulated changes below.')
html=html.replace("[6,7,0,5,3,1,2,4]","[6,0,5,3,1,2,4]").replace("const examples=['Show my tasks','Schedule Practice DSA daily at 19:00','Fetch https://en.wikipedia.org/wiki/India',","const examples=[").replace("Each task runs independently. Inspect tool results and exact changes before approving. Pending requests expire after 15 minutes.","Choose a sample. No real model, files or network requests.")
new Function(html.split('<script>')[1].split('</script>')[0])
fs.writeFileSync('docs/index.html',html)
