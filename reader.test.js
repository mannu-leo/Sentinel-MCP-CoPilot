const {test}=require('node:test')
const assert=require('node:assert/strict')
const {EventEmitter}=require('node:events')
const https=require('node:https')
const {read}=require('./web-reader')
const url='https://example.org/path'
test('only public IPv4 records can reach the transport',async()=>{
 for(const addresses of [[],['127.0.0.1'],['192.168.1.5'],['::1'],['169.254.0.1'],['93.184.216.34','10.0.0.1']]){
  let called=false
  await assert.rejects(read(url,async()=>addresses,()=>{called=true}),/public IPv4/)
  assert.equal(called,false)
 }
})
function mock(t,status,type,body){
 let count=0
 t.mock.method(https,'get',(options,cb)=>{
  count++
  assert.equal(options.hostname,'93.184.216.34')
  assert.equal(options.servername,'example.org')
  assert.equal(options.headers.Host,'example.org')
  assert.equal(options.agent,false)
  const res=new EventEmitter()
  res.headers={'content-type':type,location:'https://example.org/next'}
  res.statusCode=status;res.destroy=()=>{}
  queueMicrotask(()=>{cb(res);res.emit('data',Buffer.from(body));res.emit('end')})
  return new EventEmitter()
 })
 return ()=>count
}
const lookup=async()=>['93.184.216.34']
test('pinned connection extracts inert text',async t=>{
 mock(t,200,'text/html','<h1>Hello</h1><script>bad()</script> World')
 assert.equal((await read(url,lookup)).text,'Hello World')
})
for(const [status,type,body,reason] of [[302,'text/html','',/Redirect/],[200,'image/png','',/HTML/],[200,'text/plain','a'.repeat(1500001),/1.5 MB/]]){
 test('reader stops on '+reason,async t=>{
  const count=mock(t,status,type,body)
  await assert.rejects(read(url,lookup),reason)
  assert.equal(count(),1)
 })
}
