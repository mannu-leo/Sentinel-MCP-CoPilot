const {test}=require('node:test')
const assert=require('node:assert/strict')
const {spawn}=require('node:child_process')
const fs=require('node:fs')
const {join}=require('node:path')
const http=require('node:http')
const events=require('node:events')
const vm=require('node:vm')
test('dashboard, MCP, inline approvals, task, website policy, email privacy and authorization',async t=>{
 const dir=fs.mkdtempSync(join(require('node:os').tmpdir(),'sentinel-http-'))
 const actions=[{name:'create_file',arguments:{}},{name:'create_file',arguments:{file:'graphic.txt',content:''}},{name:'finish',answer:'Done'}]
 const model=http.createServer(async(req,res)=>{
   if(req.url==='/api/tags')return res.end(JSON.stringify({models:[{name:'test'}]}))
   let body=''
   for await(const chunk of req)body+=chunk
   const obj=JSON.parse(body)
   assert.equal(obj.model,'test')
   assert.equal(obj.format.properties.action.anyOf.length,12)
   res.end(JSON.stringify({message:{content:JSON.stringify({action:actions.shift()})}}))
 })
 model.listen(0,'127.0.0.1')
 await events.once(model,'listening')
 const server=spawn(process.execPath,['server.js'],{env:{...process.env,PORT:'0',MODEL:'test',OLLAMA_PORT:String(model.address().port),SENTINEL_DB:join(dir,'test.sqlite'),SENTINEL_FILES:dir}})
 t.after(async()=>{
   model.close()
   server.kill()
   if(server.exitCode===null&&server.signalCode===null)await events.once(server,'exit')
   fs.rmSync(dir,{recursive:true,force:true,maxRetries:4})
 })
 const url=new URL(String((await events.once(server.stdout,'data'))[0]).trim().split(' ').at(-1))
 const api=async(route,payload)=>{
   const res=await fetch(url.origin+'/'+route,{headers:{authorization:'Bearer '+url.hash.slice(1),origin:url.origin},method:payload?'POST':'GET',body:payload&&JSON.stringify(payload)})
   const data=await res.json()
   if(!res.ok)throw Error(data)
   return data
 }
 const html=await (await fetch(url)).text()
 new vm.Script(html.split('<script>')[1].split('</script>')[0])
 assert.equal((await fetch(url.origin+'/state')).status,403)
 assert.equal((await api('health')).ready,true)
 const out=await api('agent',{task:'make a file graphic.txt'})
 assert.equal(out.status,'PENDING')
 const path=join(dir,'graphic.txt')
 assert.ok(!fs.existsSync(path))
 const resume=out.requestId
 await assert.rejects(api('agent',{resume}),/Approval required/)
 await api('review',{ids:[resume],approve:true})
 assert.equal(fs.readFileSync(path,'utf8'),'')
 assert.equal((await api('agent',{resume})).answer,'Done')
 await assert.rejects(api('agent',{resume}),/ended/)
 const other=await api('files',{})
 await api('review',{ids:[other.requestId],approve:false})
 assert.deepEqual((await api('state')).files,['graphic.txt'])
 const nodes={}
 const document={querySelector(s){return nodes[s]??={append(){},addEventListener(){},value:''}},createElement(){return {}}}
 const ctx=vm.createContext({document,history:{replaceState(){}},location:url,sessionStorage:{},localStorage:{getItem(){},setItem(){}},setInterval(){},clearTimeout(){},setTimeout(){},fetch:(path,opts)=>fetch(url.origin+path,{...opts,headers:{...opts.headers,origin:url.origin}})})
 const exec=code=>vm.runInContext(code,ctx)
 exec(html.split('<script>')[1].split('</script>')[0].replace('refresh();checkModel();setInterval(refresh,4000)',''))
 await exec('refresh()')
 exec('go(7)')
 assert.equal(nodes['#utilities'].hidden,false)
 nodes['#interests'].value='internship'
 document.querySelector('#subject').value='Internship'
 document.querySelector('#mailBody').value='confidential_test_body'
 await nodes['#mail'].onsubmit({preventDefault(){}})
 assert.match(nodes['#mailResult'].textContent,/Important/)
 assert.ok(!JSON.stringify(await api('state')).includes('confidential_test_body'))
 exec('go(6)')
 nodes['#task'].value='Schedule Study daily at 7:15 pm'
 await exec('sendTask()')
 assert.match(nodes['#chat'].innerHTML,/19:15/)
 await exec('decideHere(historyItems.at(-1).output.requestId,true)')
 assert.match(nodes['#today'].innerHTML,/Study/)
 nodes['#task'].value='Fetch https://example.org/'
 await exec('sendTask()')
 assert.match(nodes['#chat'].innerHTML,/Allow one connection/)
 await exec('decideHere(historyItems.at(-1).output.requestId,false)')
 assert.match(nodes['#chat'].innerHTML,/Request rejected/)
 nodes['#task'].value='Fetch https://127.0.0.1/'
 await exec('sendTask()')
 assert.match(nodes['#chat'].innerHTML,/Action blocked/)
})
