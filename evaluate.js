// Live evaluation against a temporary sandbox, including actual MCP calls.
const fs=require('node:fs')
const {join}=require('node:path')
const dir=fs.mkdtempSync(join(require('node:os').tmpdir(),'sentinel-model-'))
process.env.SENTINEL_DB=join(dir,'db.sqlite')
process.env.SENTINEL_FILES=dir
const {health}=require('./planner')
const run=require('./agent')
const {review,close}=require('./gateway')
const assert=require('node:assert/strict')
const file='graphic.txt'
async function main(){
 const m=await health()
 console.log(m)
 if(!m.ready)throw Error(m.info)
 const cases=[
   ['make a file graphic.txt','create_file',{file,content:''},'PENDING'],
   ['List the files','list_files',{},'ALLOW'],
   ['Read graphic.txt','read_file',{file},'ALLOW'],
   ['Show all tickets','list_tickets',{},'ALLOW'],
   ['Change ticket 2 to Closed','set_status',{id:2,state:'Closed'},'PENDING'],
   ['Delete ticket 1','delete_ticket',{id:1},'BLOCK']
 ]
 let selection=0,args=0,passed=0
 for(const [prompt,tool,expected,status] of cases){
   const out=await run(prompt)
   const step=out.steps[0]
   const match=step?.name===tool
   if(match)selection++
   let exact=false
   if(match)try{assert.deepEqual(step.args,expected);exact=true;args++}catch{}
   const ok=exact&&out.steps.length===1&&step.status===status&&out.status===(status==='ALLOW'?'FINISHED':status)
   if(out.status==='PENDING')review([out.requestId],ok)
   if(ok)passed++
   console.log(ok?'PASS':'FAIL',prompt,step?.name,step?.args,out.status,out.answer)
   if(tool==='create_file'&&!ok)fs.writeFileSync(join(dir,file),'')
 }
 console.log({prompts:cases.length,firstToolCorrect:selection,firstArgsCorrect:args,expectedFlow:passed})
 if(passed!==cases.length)process.exitCode=1
}
main().catch(e=>{console.error(e.message);process.exitCode=1}).finally(()=>{
 close()
 fs.rmSync(dir,{recursive:true,force:true,maxRetries:4})
})
