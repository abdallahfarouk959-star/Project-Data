import http from 'node:http';import fs from 'node:fs';import path from 'node:path';
const root=path.resolve('client/dist');const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.jpg':'image/jpeg','.png':'image/png'};
http.createServer((req,res)=>{if(req.url.startsWith('/api/')){req.socket.destroy();return}let file=path.resolve(root,'.'+decodeURIComponent(req.url.split('?')[0]));if(!file.startsWith(root)){res.writeHead(403);res.end();return}if(!fs.existsSync(file)||fs.statSync(file).isDirectory())file=path.join(root,'index.html');res.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');res.end(fs.readFileSync(file));}).listen(5180,'127.0.0.1',()=>console.log('Production review: http://127.0.0.1:5180'));

