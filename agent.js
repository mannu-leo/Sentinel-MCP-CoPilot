const {spawn}=require('node:child_process')
const {createInterface}=require('node:readline')
const {join}=require('node:path')
const {start,advance}=require('./planner')
async function run(task,options={}){
  const child=spawn(process.execPath,[join(__dirname,'mcp.js')],{stdio:['pipe','pipe','inherit']})
  const lines=createInterface({input:child.stdout})[Symbol.asyncIterator]()
  let seq=0
  async function rpc(method,params){
    child.stdin.write(JSON.stringify({jsonrpc:'2.0',id:++seq,method,params})+'\n')
    const reply=JSON.parse((await lines.next()).value)
    if(reply.error||reply.id!==seq)throw Error('MCP request failed')
    return reply.result
  }
  const use=async(name,args={})=>JSON.parse((await rpc('tools/call',{name,arguments:args})).content[0].text)
  try{
    await rpc('initialize',{protocolVersion:'2025-06-18',capabilities:{},clientInfo:{name:'Desk agent',version:'1'}})
    child.stdin.write('{"jsonrpc":"2.0","method":"notifications/initialized"}\n')
    const {tools}=await rpc('tools/list',{})
    if(!options.interactive&&task==='--file-demo'){
      const files=await use('list_files')
      if(files.status!=='ALLOW')return files
      const file='release.txt'
      if(!files.data.includes(file))return use('create_file',{file,content:'Release checklist\n- Review pending tickets'})
      const read=await use('read_file',{file})
      if(read.status!=='ALLOW')return read
      return use('edit_file',{file,content:read.data+'\n- Verify changes in the dashboard'})
    }
    if(task){
      const session=options.session||start(task,tools,options.context)
      if(options.resume){
        const previous=session.steps.at(-1)
        const check=(await use('request_status',{requestId:previous.requestId})).data
        const status=check?.status
        if(check?.page)previous.data=check.page
        if(status!=='APPROVED')throw Error('Only approved tasks can continue.')
        previous.status=status
        session.messages.push({role:'user',content:JSON.stringify({requestId:previous.requestId,status,executed:true})})
      }
      try{
        const output=await advance(session,tools,use,options.generate)
        if(output.status==='PENDING')options.pause?.(output.requestId,session)
        return output
      }catch(error){
        return {status:'ERROR',answer:error.message,steps:session.steps}
      }
    }
    const tickets=(await use('list_tickets')).data
    await use('list_notes')
    for(const t of tickets.slice(0,2))await use('set_status',{id:t.id,state:t.state==='Open'?'In progress':'Closed'})
    await use('add_note',{body:'Reviewed '+tickets.length+' tickets. Check the invoice export before release.'})
    await use('delete_ticket',{id:3})
    await use('list_tickets')
  }finally{child.stdin.end()}
}
module.exports=run
if(require.main===module){
  const args=process.argv.slice(2)
  if(args[0]==='--once')args.shift()
  run(args.join(' ')).then(r=>{
    if(r)console.log(JSON.stringify(r,null,2))
    if(r?.status==='ERROR')process.exitCode=1
  }).catch(e=>{console.error(e.message);process.exitCode=1})
}
