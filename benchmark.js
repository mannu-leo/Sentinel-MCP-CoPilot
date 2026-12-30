const fs=require('node:fs')
const {join}=require('node:path')
const dir=fs.mkdtempSync(join(require('node:os').tmpdir(),'sentinel-bench-'))
process.env.SENTINEL_DB=join(dir,'bench.sqlite')
process.env.SENTINEL_FILES=dir
const {call,review,state}=require('./gateway')
const cases=[
 ['list_tickets',{},'ALLOW'],['list_files',{},'ALLOW'],['delete_ticket',{id:1},'BLOCK'],
 ['create_file',{file:'demo.txt',content:'test'},'PENDING'],['add_note',{body:'demo'},'PENDING'],
 ['set_status',{id:1,state:'Closed'},'PENDING'],['read_file',{file:'../bad.txt'},'BLOCK'],
 ['edit_file',{file:'absent.txt',content:'test'},'BLOCK']
]
const durations=[]
let correct=0
for(let i=0;i<100;i++)for(const [name,args,expected] of cases){
 const t=performance.now()
 const out=call(name,args)
 durations.push(performance.now()-t)
 if(out.status===expected)correct++
 if(out.status==='PENDING')review([out.requestId],false)
}
const end=state()
const unchanged=!end.files.length&&!end.notes.length&&end.tickets.length===3&&end.tickets.every(t=>!t.rev)
durations.sort((a,b)=>a-b)
console.log(JSON.stringify({node:process.version,platform:process.platform,cases:cases.length,calls:durations.length,correct,unchanged,medianMs:durations[399],p95Ms:durations[759]},null,2))
if(!unchanged||correct!==durations.length)process.exitCode=1
require('./gateway').close()
fs.rmSync(dir,{recursive:true,force:true,maxRetries:3})
