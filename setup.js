// Build a native project-local Copilot config, without changing the user's profile.
const fs = require('node:fs')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const target = path.join(__dirname,'copilot','.mcp.json')
const script = path.join(__dirname,'mcp.js')
const entry = {
  type:'stdio',
  command:process.execPath,
  args:[script,'--copilot'],
  tools:['*']
}
const contents = JSON.stringify({mcpServers:{sentinel:entry}},null,2)+'\n'
if (fs.existsSync(target)) {
  if (fs.readFileSync(target,'utf8')!==contents) {
    console.error('Existing config differs. Back it up and rename it before running again:', target)
    process.exit(1)
  }
} else fs.writeFileSync(target,contents,{flag:'wx'})
// Check server startup and tool discovery in memory. Never send a write request.
const input=[
  {jsonrpc:'2.0',id:1,method:'initialize',params:{protocolVersion:'2025-06-18',capabilities:{},clientInfo:{name:'setup',version:'1'}}},
  {jsonrpc:'2.0',method:'notifications/initialized'},
  {jsonrpc:'2.0',id:2,method:'tools/list'}
].map(x=>JSON.stringify(x)).join('\n')+'\n'
const check=spawnSync(entry.command,entry.args,{
  input,encoding:'utf8',timeout:20000,cwd:path.dirname(target),
  env:{...process.env,SENTINEL_DB:':memory:'}
})
if(check.error||check.status!==0)throw Error(check.stderr||'Could not start SentinelMCP')
const tools=check.stdout.trim().split('\n').map(s=>JSON.parse(s)).find(r=>r.id===2)?.result?.tools
if(!tools?.some(t=>t.name==='create_file'))throw Error('MCP discovery failed')
console.log('Local check passed. Found '+tools.length+' tools. Test Copilot from the workspace below.')
console.log(path.dirname(target))
