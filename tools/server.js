// Servidor local sin paquetes npm ni conexión a Internet.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const port=Number(process.env.COHETE_PORT||8080);
const mime={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.mjs':'application/javascript; charset=utf-8','.json':'application/json; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.pdf':'application/pdf','.gltf':'model/gltf+json','.txt':'text/plain; charset=utf-8'};
http.createServer((req,res)=>{
  try{
    const url=new URL(req.url,'http://localhost');
    if(url.pathname==='/api/proyectos'||url.pathname==='/api/proyectos/cohete-steam'){
      const m=JSON.parse(fs.readFileSync(path.join(root,'manifest.json'),'utf-8'));
      const item={...m,id:m.proyecto_id||'cohete-steam',nombre:m.name,activo:true,url:'./index.html',modulos:5,rutas:[{titulo:'M · Tsiolkovsky y TWR'},{titulo:'S · Toberas y Max-Q'},{titulo:'E · Ensamblaje Modular 9/9'},{titulo:'T · Retorno Autónomo ASDS'},{titulo:'A · Diseño y Bitácora'}]};
      const body=url.pathname==='/api/proyectos'?{proyectos:[item]}:item;
      res.writeHead(200,{'Content-Type':mime['.json'],'Cache-Control':'no-cache'});
      res.end(JSON.stringify(body));return;
    }
    let name=decodeURIComponent(url.pathname).replace(/^\/+/, '')||'index.html';
    if(name.endsWith('/'))name+='index.html';
    const file=path.resolve(root,name);if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}
    if(!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404).end('404');return;}
    res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-cache'});fs.createReadStream(file).pipe(res);
  }catch{res.writeHead(400).end('400');}
}).listen(port,'127.0.0.1',()=>console.log(`Cohete STEAM: http://127.0.0.1:${port}/`));
