// Standard input and output carry newline-delimited JSON-RPC only.
const {tools,call}=require('./gateway')
let clientName='Unknown'
const route=process.argv.includes('--copilot')?'Copilot config':'Direct MCP'
async function dispatch({id,method,params={}}){
  if(id===undefined)return
  const reply={jsonrpc:'2.0',id}
  const error=(code,message)=>({...reply,error:{code,message}})
  if(method==='initialize'){
    clientName=String(params.clientInfo?.name||'Unknown').replace(/[^a-zA-Z0-9_. -]/g,'').slice(0,60)
    const versions=['2025-11-25','2025-06-18','2025-03-26','2024-11-05']
    reply.result={protocolVersion:versions.includes(params.protocolVersion)?params.protocolVersion:versions[0],
      capabilities:{tools:{listChanged:false}},serverInfo:{name:'SentinelMCP',version:'1.0.0'}}
  }else if(method==='ping')reply.result={}
  else if(method==='tools/list')reply.result={tools}
  else if(method==='tools/call'){
    const result=await call(params.name,params.arguments,route+" / "+clientName)
    if(result.status==='PENDING') result.next='Wait for the operator. Do not retry or use other tools to bypass review. Check request_status later.'
    reply.result={content:[{type:'text',text:JSON.stringify(result)}],isError:result.status==='BLOCK'}
  }else return error(-32601,'Unknown method')
  return reply
}
let chain=Promise.resolve()
require('node:readline').createInterface({input:process.stdin}).on('line',line=>{chain=chain.then(async()=>{
  try{const reply=await dispatch(JSON.parse(line));if(reply)console.log(JSON.stringify(reply))}
  catch(e){console.log(JSON.stringify({jsonrpc:'2.0',id:null,error:{code:-32603,message:'Request failed'}}))}
})})
