'use strict'
const https=require('node:https')
const dns=require('node:dns').promises
const {BlockList,isIP}=require('node:net')
const reserved=new BlockList()
for(const cidr of ['0.0.0.0/8','10.0.0.0/8','100.64.0.0/10','127.0.0.0/8','169.254.0.0/16','172.16.0.0/12','192.0.0.0/24','192.0.2.0/24','192.88.99.0/24','192.168.0.0/16','198.18.0.0/15','198.51.100.0/24','203.0.113.0/24','224.0.0.0/3','168.63.129.16/32']){
 const [ip,prefix]=cidr.split('/')
 reserved.addSubnet(ip,Number(prefix))
}
function inspect(raw){
 if(typeof raw!=='string'||raw.length>1500||!/^https:\/\/[a-z0-9.-]+(?:\/[^?#]*)?$/i.test(raw)||/[\s\\\x00-\x1f\x7f]|%0[ad]/i.test(raw))throw Error('Only public HTTPS page links without credentials, ports, queries or fragments are supported.')
 let u
 try{u=new URL(raw)}catch{throw Error('Invalid page URL.')}
 const h=u.hostname
 if(isIP(h)||h.length>253||!h.includes('.')||h.split('.').some(x=>!/^([a-z0-9]|[a-z0-9][a-z0-9-]{0,61}[a-z0-9])$/.test(x)||x.startsWith('xn--'))||
    !/\.[a-z]{2,63}$/.test(h)||/\.(local|internal|localhost|home|lan|test|invalid|onion|arpa|corp|example)$/.test(h))throw Error('IP addresses, special-use and unsafe hostnames are blocked.')
 return {url:u.href,host:h,trusted:h==='github.com'||h==='wikipedia.org'||h.endsWith('.wikipedia.org')}
}
function plain(raw){
 return raw.replace(/<(script|style|noscript|svg)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,' ')
 .replace(/<[^>]{0,2000}>/g,' ').replace(/&nbsp;/gi,' ').replace(/&amp;/g,'&')
 .replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/[\u202a-\u202e\u2066-\u2069]/g,'').replace(/\s+/g,' ').trim().slice(0,6000)
}
function request(page,ip,signal){
 return new Promise((resolve,reject)=>{
  // Connect directly to the validated IP. Keep the original TLS identity.
  const u=new URL(page.url)
  const req=https.get({hostname:ip,port:443,servername:page.host,agent:false,
   rejectUnauthorized:true,path:u.pathname,signal,maxHeaderSize:32768,
   headers:{Host:page.host,'User-Agent':'SentinelMCP/2.0 (local public page reader)',Accept:'text/html,text/plain','Accept-Encoding':'identity'}},res=>{
    const stop=reason=>{reject(Error(reason));res.destroy()}
    res.on('error',reject)
    if(res.statusCode>=300&&res.statusCode<400)return stop('Redirect blocked. Submit the final HTTPS page separately.')
    if(res.statusCode!==200)return stop('Website returned HTTP '+res.statusCode+'.')
    const type=String(res.headers['content-type']||'').split(';')[0].toLowerCase().trim()
    if(!['text/html','text/plain'].includes(type)||!['identity',undefined].includes(res.headers['content-encoding']))return stop('Only uncompressed HTML or plain text is supported.')
    let n=0
    const chunks=[]
    res.on('data',b=>{n+=b.length;if(n>1500000)return stop('Page exceeds 1.5 MB.');chunks.push(b)})
    res.on('end',()=>{
      const raw=Buffer.concat(chunks).toString('utf8')
      const text=type==='text/html'?plain(raw):raw.slice(0,6000).trim()
      if(!text)return reject(Error('No readable text found.'))
      resolve({url:page.url,text})
    })
  })
  req.on('error',reject)
 })
}
async function read(raw,resolve=h=>dns.resolve4(h+'.'),get=request){
 const page=inspect(raw)
 const controller=new AbortController()
 let timer
 const limit=new Promise((_,reject)=>{timer=setTimeout(()=>{reject(Error('Website timed out.'));controller.abort()},10000)})
 try{
  const addresses=await Promise.race([resolve(page.host),limit])
  if(!addresses.length||addresses.some(ip=>isIP(ip)!==4||reserved.check(ip)))throw Error('Destination is not a permitted public IPv4 address.')
  return await Promise.race([get(page,addresses[0],controller.signal),limit])
 }finally{clearTimeout(timer)}
}
module.exports={inspect,read,plain}
