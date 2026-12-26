// Prévisualisation sans clé sur Node.js 20+.
import http from 'node:http'
import app from './dist/server/index.js'
http.createServer(async(req,res)=>{
  const reply=await app.fetch(new Request('http://localhost'+req.url,{method:req.method}),{})
  res.writeHead(reply.status,Object.fromEntries(reply.headers))
  res.end(Buffer.from(await reply.arrayBuffer()))
}).listen(Number(process.env.PORT||3000),'0.0.0.0')
