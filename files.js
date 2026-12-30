// This directory belongs to the local demo. Do not point it at personal files.
const fs = require('node:fs')
const path = require('node:path')
const { randomUUID } = require('node:crypto')
const root = path.resolve(process.env.SENTINEL_FILES || path.join(__dirname,'sandbox'))
const pattern = '^[a-zA-Z0-9][a-zA-Z0-9_-]{0,47}\\.(txt|md)$'
const file = {type:'string',pattern}
const content = {type:'string',maxLength:4000}
const writeTools = new Set(['create_file','edit_file','delete_file'])
const rules = {
  list_files:['ALLOW','List small text files in the demo folder',{}],
  read_file:['ALLOW','Read a demo text file',{file}],
  create_file:['REVIEW','Create a new file after approval',{file,content}],
  edit_file:['REVIEW','Replace the full text after approval',{file,content}],
  delete_file:['REVIEW','Remove a file after approval. A recovery copy is kept',{file}]
}
function safeName(name) {
  return typeof name==='string' && new RegExp(pattern).test(name) &&
    !/^(con|prn|aux|nul|com[0-9]|lpt[0-9])\./i.test(name)
}
function plain(text) {
  return typeof text==='string' && text.length<=4000 && text.isWellFormed() &&
    !/[\x00-\x08\x0b-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/.test(text.replaceAll('\r\n','\n'))
}
function checkRoot(){
  const stat=fs.lstatSync(root)
  if(!stat.isDirectory()||stat.isSymbolicLink())throw Error('Invalid demo directory')
}
function inspect(name){
  checkRoot()
  if(!safeName(name))throw Error('Use a simple .txt or .md filename')
  const full=path.join(root,name)
  const stat=fs.lstatSync(full,{throwIfNoEntry:false})
  if(!stat)return null
  if(!stat.isFile()||stat.nlink!==1||stat.size>16000||stat.isSymbolicLink())
    throw Error('Unsupported file')
  const bytes=fs.readFileSync(full)
  const text=bytes.toString('utf8')
  if(!plain(text)||!Buffer.from(text).equals(bytes))throw Error('Unsupported text')
  return text
}
function list(){
  checkRoot()
  return fs.readdirSync(root).filter(name=>{
    if(!safeName(name))return false
    try{return inspect(name)!==null}catch{return false}
  }).sort()
}
function prepare(tool,args){
  if(tool==='list_files')return list()
  const before=inspect(args.file)
  if(tool==='create_file' ? before!==null : before===null)throw Error('File missing or already exists')
  return before
}
function apply(tool,args,before){
  if(!writeTools.has(tool)||prepare(tool,args)!==before)throw Error('File changed. Reject and resubmit.')
  const full=path.join(root,args.file)
  if(tool==='create_file'){
    fs.writeFileSync(full,args.content,{flag:'wx',mode:0o600})
    return
  }
  if(tool==='delete_file'){
    fs.renameSync(full,path.join(root,'.recovery-'+randomUUID()+'-'+args.file))
    return
  }
  const temp=path.join(root,'.pending-'+randomUUID())
  fs.writeFileSync(temp,args.content,{flag:'wx',mode:0o600})
  try{
    if(inspect(args.file)!==before)throw Error('File changed')
    fs.renameSync(temp,full)
  }finally{fs.rmSync(temp,{force:true})}
}
module.exports={rules,file,content,safeName,plain,prepare,apply,writeTools,list}
