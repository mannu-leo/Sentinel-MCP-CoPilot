const {test}=require('node:test')
const assert=require('node:assert/strict')
process.env.SENTINEL_DB=':memory:'
const {state,call,review}=require('./gateway')
const change=(id=1)=>call('set_status',{id,state:'Closed'}).requestId
test('Read available',()=>assert.equal(call('list_tickets').data.length,3))
test('Delete blocked',()=>assert.equal(call('delete_ticket',{id:1}).status,'BLOCK'))
test('Extra fields blocked',()=>assert.equal(call('list_notes',{override:true}).status,'BLOCK'))
test('Unknown tool blocked',()=>assert.equal(call('unknown').status,'BLOCK'))
test('Pending writes wait for approval',()=>{
  const id=change()
  assert.equal(state().tickets[0].state,'Open')
  review([id],true)
  assert.equal(state().tickets[0].state,'Closed')
  assert.throws(()=>review([id],true))
})
test('Reject leaves notes intact',()=>{
  review([call('add_note',{body:'private'}).requestId],false)
  assert.equal(state().notes.length,0)
})
test('Stale member rolls back whole batch',()=>{
  const a=change(2),b=change(3)
  review([change(3)],true)
  assert.throws(()=>review([a,b],true),/changed/)
  assert.equal(state().tickets[1].rev,0)
  assert.equal(state().calls.find(x=>x.id===a).status,'PENDING')
})
test('Same-tool batch commits',()=>{
  review(['one','two'].map(body=>call('add_note',{body}).requestId),true)
  assert.equal(call('list_notes').data.length,2)
})
test('Blocked request cannot be approved',()=>assert.throws(()=>review([call('delete_ticket',{id:2}).requestId],true)))
test('Mixed batch fails',()=>assert.throws(()=>review([change(),call('add_note',{body:'test'}).requestId],true)))
