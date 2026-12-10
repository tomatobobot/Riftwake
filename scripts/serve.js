import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat, realpath } from 'node:fs/promises';
import { dirname, extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const args=process.argv.slice(2),project=dirname(dirname(fileURLToPath(import.meta.url)));
const preview=args.includes('--dist');
const root=await realpath(join(project,preview?'dist':'.'));
const devBundle=preview?null:await (await import('esbuild')).context({
  absWorkingDir:project,entryPoints:['src/main.js'],bundle:true,format:'esm',target:'es2022',write:false,sourcemap:'inline'
});
const port=Number(args.includes('--port')?args[args.indexOf('--port')+1]:8770);
if(!Number.isInteger(port) || port<1 || port>65535) throw new Error('Invalid --port');
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp','.json':'application/json'};
const inside=path=>path.startsWith(root+sep);
const server=createServer(async(req,res)=>{
  if(req.method!=='GET' && req.method!=='HEAD') {res.writeHead(405).end();return;}
  try {
    const path=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    if(path.split('/').some(part=>part.startsWith('.'))) {res.writeHead(403).end();return;}
    if(devBundle && path==='/src/main.js') {
      const {outputFiles}=await devBundle.rebuild();
      const body=outputFiles[0].contents;
      res.writeHead(200,{'Content-Type':types['.js'],'Content-Length':body.byteLength,'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'});
      res.end(req.method==='HEAD'?undefined:body);
      return;
    }
    const file=await realpath(resolve(root,'.'+(path==='/'?'/index.html':path)));
    if(!inside(file)) {res.writeHead(403).end();return;}
    let info=await stat(file),content=file,coding;
    if(!info.isFile()) {res.writeHead(404).end();return;}
    const type=types[extname(file)] || 'application/octet-stream';
    const accepted=req.headers['accept-encoding']?.split(',').map(x=>x.trim().split(';')) || [];
    for(const name of ['br','gzip']) if(accepted.some(([enc,q])=>enc===name && !/^q=0(?:\.0*)?$/.test(q?.trim() || ''))) {
      const packed=file+(name==='br'?'.br':'.gz'),representation=await stat(packed).catch(()=>null);
      if(representation?.isFile()) {content=packed;info=representation;coding=name;break;}
    }
    res.writeHead(200,{'Content-Type':type,'Content-Length':info.size,'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff',Vary:'Accept-Encoding',...(coding && {'Content-Encoding':coding})});
    if(req.method==='HEAD') res.end();else createReadStream(content).on('error',()=>res.destroy()).pipe(res);
  } catch {res.writeHead(404).end();}
});
server.listen(port,'127.0.0.1',()=>console.log(`打飞机 · http://127.0.0.1:${port}/`));
