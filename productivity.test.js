const {test,after}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path')
const dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'tools-'))
process.env.SENTINEL_DB=path.join(dir,'tools.sqlite')
process.env.SENTINEL_FILES=dir
const web=require('./web-reader')
const fetched=[]
web.read=async url=>{fetched.push(url);return {url,text:'Verified fixture'}}
const api=require('./gateway')
const run=require('./agent')
after(()=>{api.close();fs.rmSync(dir,{recursive:true,force:true,maxRetries:4})})
test('discovery exposes all tools',()=>assert.equal(api.tools.length,17))
test('trusted names use exact label boundaries',()=>{
 for(const h of ['github.com','wikipedia.org','en.wikipedia.org'])assert.ok(web.inspect('https://'+h).trusted)
 for(const h of ['github.com.example.org','notwikipedia.org','unlisted.github.com'])assert.equal(web.inspect('https://'+h).trusted,false)
})
for(const url of ['http://github.com','https://localhost','https://127.0.0.1','https://192.168.1.4','https://[::1]','https://user@example.org','https://example.org:444','https://example.org/?key=hidden','file:///private','https://demo.local']){
 test('URL policy rejects '+url,async()=>{
  const n=fetched.length
  assert.equal((await api.call('fetch_web',{url})).status,'BLOCK')
  assert.equal(fetched.length,n)
 })
}
test('automatic fixture read and saved excerpt',async()=>{
 const r=await api.call('fetch_web',{url:'https://github.com'})
 assert.equal(r.status,'ALLOW')
 assert.equal(api.page(r.requestId).text,'Verified fixture')
})
test('unapproved domains do not trigger a request',async()=>{
 const before=fetched.length
 const r=api.call('fetch_web',{url:'https://example.org/'})
 assert.equal(r.status,'PENDING')
 api.review([r.requestId],false)
 assert.equal(fetched.length,before)
 assert.throws(()=>api.review([r.requestId],true))
})
test('MCP and approval share one URL, a single fetch and the same excerpt',async()=>{
 let session
 const before=fetched.length
 const r=await run('Fetch https://example.org/demo',{pause:(_,s)=>session=s})
 assert.equal(r.status,'PENDING')
 const resume=r.requestId
 assert.equal(fetched.length,before)
 const pending=api.review([resume],true)
 assert.throws(()=>api.review([resume],true))
 await pending
 const finished=await run('continue',{resume,session})
 assert.equal(finished.steps[0].data.text,'Verified fixture')
 assert.deepEqual(fetched.slice(before),['https://example.org/demo'])
 assert.equal(api.call('fetch_web',{url:'https://example.org/demo'}).status,'PENDING')
})
test('daily schedule, completion, next day reset and removal',async()=>{
 let session
 const r=await run('Schedule Study daily at 7:15 pm',{pause:(_,s)=>session=s})
 assert.equal(r.status,'PENDING')
 assert.equal(api.state().daily.length,0)
 api.review([r.requestId],true)
 const task=api.state().daily[0]
 assert.equal(task.time,'19:15')
 assert.equal(api.call('schedule_daily',{time:'19:15',title:'Study'}).status,'BLOCK')
 const done=await run('Complete task '+task.id)
 api.review([done.requestId],true)
 assert.equal(api.state().daily[0].status,'Done')
 const db=new (require('node:sqlite').DatabaseSync)(process.env.SENTINEL_DB)
 db.exec("UPDATE daily SET done='2000-01-01'");db.close()
 assert.notEqual(api.state().daily[0].status,'Done')
 const remove=api.call('remove_task',{id:task.id})
 api.review([remove.requestId],true)
 assert.equal(api.state().daily.length,0)
})
test('invalid local times and duplicate decisions',()=>{
 assert.equal(api.call('schedule_daily',{title:'Practice',time:'25:00'}).status,'BLOCK')
 const r=api.call('schedule_daily',{title:'Practice',time:'00:00'})
 api.review([r.requestId],true)
 assert.equal(api.state().daily[0].status,'Due')
 assert.throws(()=>api.review([r.requestId],true))
})
test('email priority is local and does not log content',()=>{
 for(const [subject,body,priority] of [['Internship news','zzPrivateBody','Important'],['News','An internship zzPrivateBody','Relevant'],['News','Travel zzPrivateBody','Other'],['Deadline','An internship zzPrivateBody','Important']]){
  const r=api.call('classify_email',{subject,body,interests:'internship,AI'})
  assert.equal(r.data.priority,priority)
 }
 assert.ok(!JSON.stringify(api.state()).includes('zzPrivateBody'))
})
