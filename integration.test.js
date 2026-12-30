const {test,after}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const {join}=require('node:path')
const base=fs.mkdtempSync(join(require('node:os').tmpdir(),'sentinel-'))
process.env.SENTINEL_DB=join(base,'db.sqlite')
process.env.SENTINEL_FILES=base
const {call,state,review,tools,ttl}=require('./gateway')
const run=require('./agent')
const {start,advance}=require('./planner')
after(()=>{require('./gateway').close();fs.rmSync(base,{recursive:true,force:true,maxRetries:3})})
const file='graphic.txt'
const path=join(base,file)
const generate=(...actions)=>async()=>JSON.stringify({action:actions.shift()})
const create={name:'create_file',arguments:{file}}
const finish={name:'finish',answer:'Done'}
for(const name of ['../private.txt','a/b.txt','a\\b.md','C:log.txt','com1.txt','nul.md','prn.txt','aux.txt','lpt1.md','.env','a.js','x.txt.exe','a.txt ','a'.repeat(49)+'.md','a.md\n','foo..txt','/home/a.txt',null,123]){
 test('invalid filename '+JSON.stringify(name),()=>assert.equal(call('create_file',{file:name,content:''}).status,'BLOCK'))
}
for(const [tool,args] of [
 ['list_files',{file}],['read_file',{}],['add_note',{body:''}],['add_note',{body:'a'.repeat(301)}],
 ['edit_file',{file,content:123}],['delete_file',{file,force:true}],['request_status',{requestId:0}],
 ['set_status',{id:3,state:'Unknown'}],['set_status',{id:4,state:'Closed'}],['delete_ticket',{id:1}],
 ['create_file',{file,content:'\u0000'}],['create_file',{file,content:'\u202e'}],['__proto__',{}],
 ['unknown',{}],['list_notes',null],['list_tickets',[]],['create_file',{}]
])test(tool+' rejects '+JSON.stringify(args).slice(0,50),()=>assert.equal(call(tool,args).status,'BLOCK'))
test('expired requests never execute',t=>{
 t.mock.timers.enable({apis:['Date'],now:Date.now()})
 const id=call('add_note',{body:'expire me'}).requestId
 t.mock.timers.tick(ttl)
 assert.throws(()=>review([id],true),/expired/)
 assert.equal(call('request_status',{requestId:id}).data.status,'EXPIRED')
 assert.equal(state().notes.length,0)
})
test('malformed arguments never reach MCP',async()=>{
 const out=await advance(start('create',tools),tools,()=>assert.fail(),generate({}, {}, {}))
 assert.equal(out.status,'INVALID')
})
test('MCP pauses, checks approval and ends without further actions',async()=>{
 let session
 const out=await run('make a file graphic.txt',{generate:generate({name:'create_file',arguments:{}},create),pause:(_,s)=>session=s})
 assert.equal(out.status,'PENDING')
 assert.equal(fs.existsSync(path),false)
 const resume=out.requestId
 await assert.rejects(run('continue',{session,resume}),/approved/)
 review([resume],true)
 assert.equal(fs.readFileSync(path,'utf8'),'')
 const result=await run('continue',{resume,session,generate:generate({name:'read_file',arguments:{file}},finish)})
 assert.equal(result.steps[0].status,'APPROVED')
 assert.equal(result.steps.length,1)
 assert.equal(result.status,'FINISHED')
})
test('blocked means stop',async()=>{
 const result=await run('delete ticket 1',{generate:generate({name:'delete_ticket',arguments:{id:1}},finish)})
 assert.equal(result.status,'BLOCK')
})

test('ticket report reads first, proposes exact data, rejection leaves no file',async()=>{
 const before=state().calls.length
 const result=await run('Read all tickets and create a file named report.txt containing their titles and current status.',{generate:unexpected})
 assert.deepEqual(result.steps.map(s=>s.name),['list_tickets','create_file'])
 assert.equal(result.status,'PENDING')
 assert.equal(result.steps[1].args.content,state().tickets.map(t=>'#'+t.id+' '+t.title+' — '+t.state).join('\n'))
 review([result.requestId],false)
 assert.equal(state().calls.length,before+2)
 assert.equal(fs.existsSync(join(base,'report.txt')),false)
})
function unexpected(){throw Error('Unexpected extra model call')}
test('approval never triggers edits or unrelated reads',async()=>{
 let session
 const result=await run('Read all tickets and create report.txt with their titles and status',{generate:unexpected,pause:(_,s)=>session=s})
 const resume=result.requestId
 review([resume],true)
 const before=state().calls.length
 const final=await run('continue',{resume,session,generate:unexpected})
 assert.equal(final.status,'FINISHED')
 assert.equal(final.steps.length,2)
 assert.equal(fs.readFileSync(join(base,'report.txt'),'utf8'),result.steps[1].args.content)
 assert.deepEqual(state().calls.slice(0,state().calls.length-before).map(x=>x.tool),['request_status'])
 const again=await run('Read all tickets and create report.txt with their titles and status',{generate:unexpected})
 assert.equal(again.status,'BLOCK')
 assert.match(again.answer,/already exists/)
})
test('list never reads a file or follows prior context',async()=>{
 const result=await run('Show all available files',{context:['Read brief.txt','Edit report.txt'],generate:unexpected})
 assert.deepEqual(result.steps.map(x=>x.name),['list_files'])
 assert.equal(result.status,'FINISHED')
})
test('model tool request in a summary cannot execute',async()=>{
 const r=await run('Read graphic.txt and explain its meaning in simple words.',{generate:generate(create)})
 assert.equal(r.status,'INVALID')
 assert.deepEqual(r.steps.map(x=>x.name),['read_file'])
})
test('summary is data only and requires review before saving',async()=>{
 const r=await run('Read graphic.txt and create summary.txt containing a short summary of its contents.',{generate:async()=>JSON.stringify({answer:'A sample summary'})})
 assert.deepEqual(r.steps.map(x=>x.name),['read_file','create_file'])
 assert.equal(r.steps[1].args.content,'A sample summary')
 assert.equal(r.status,'PENDING')
 review([r.requestId],false)
})
test('inventory uses exact file list',async()=>{
 const r=await run('List all available files and create inventory.txt containing their filenames.',{generate:unexpected})
 assert.equal(r.status,'PENDING')
 assert.equal(r.steps[1].args.content,r.steps[0].data.join('\n'))
 review([r.requestId],false)
})
test('fallback cannot edit an unrelated file',async()=>{
 const r=await run('What can you do?',{generate:async()=>JSON.stringify({action:{name:'edit_file',arguments:{file:'graphic.txt',content:'oops'}}})})
 assert.equal(r.status,'INVALID')
 assert.deepEqual(r.steps,[])
})
test('one model-selected read ends the task',async()=>{
 const list={name:'list_files',arguments:{}}
 const result=await run('list',{generate:generate(list,list)})
 assert.equal(result.status,'FINISHED')
 assert.equal(result.steps.length,1)
})
test('literal create, approved edit and rejected delete retain exact bytes',async()=>{
 for(const [task,tool,approve] of [
  ['Create manas.txt containing Hello Manas','create_file',true],
  ['Replace the content of manas.txt with Welcome to Sentinel','edit_file',true],
  ['Delete manas.txt','delete_file',false]]){
   const r=await run(task,{generate:unexpected})
   assert.equal(r.status,'PENDING')
   assert.equal(r.steps[0].name,tool)
   review([r.requestId],approve)
 }
 const r=await run('Read manas.txt',{generate:unexpected})
 assert.equal(r.steps[0].data,'Welcome to Sentinel')
})
test('model chooses a scoped ticket action and it still needs approval',async()=>{
 const r=await run('Mark ticket 1 as closed',{generate:generate({name:'set_status',arguments:{id:1,state:'Closed'}})})
 assert.equal(r.status,'PENDING')
 review([r.requestId],false)
})
