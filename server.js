// Servidor local sem dependências: serve a interface e guarda os dados em ./dados
import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import os from 'node:os';import {spawn} from 'node:child_process';import {fileURLToPath} from 'node:url';
import {importFile} from './public/importar.js';import {seed} from './base.js';
const DIR=path.dirname(fileURLToPath(import.meta.url)),PUB=path.join(DIR,'public'),DATA=process.env.CERVEJARIA_DADOS||path.join(DIR,'dados');
const PORT=+process.env.PORT||4780,ABRIR=process.argv.includes('--abrir');
const COL=['recipes','grain','hop','yeast','misc','water','equip','mash','style','carb','age','opts'];
const BS=path.join(os.homedir(),'Documents','BeerSmith3');
fs.mkdirSync(DATA,{recursive:true});
const file=c=>path.join(DATA,c+'.json');
const read=c=>{for(const f of [file(c),file(c)+'.bak'])try{return JSON.parse(fs.readFileSync(f,'utf8'))}catch{}return null};
function write(c,v){const f=file(c),t=f+'.tmp';fs.writeFileSync(t,JSON.stringify(v));if(fs.existsSync(f))fs.copyFileSync(f,f+'.bak');fs.renameSync(t,f)}
const base=seed();for(const c of COL)if(!fs.existsSync(file(c))&&!fs.existsSync(file(c)+'.bak'))write(c,base[c]??(c==='opts'?{}:[]));
const key=(c,x)=>(c==='recipes'?[x.name,x.date]:[x.name,x.supplier||x.lab||x.guide||x.form||'',x.product||x.origin||'']).join('|').toLowerCase();
function importar(){ // só leitura na pasta do BeerSmith
  if(!fs.existsSync(BS))return{erro:'Pasta não encontrada: '+BS};
  const n={};
  for(const f of ['Recipe','Grain','Hops','Yeast','Misc','Water','Equipment','Mash','Style','Carbonation','Age']){
    const p=path.join(BS,f+'.bsmx');if(!fs.existsSync(p))continue;
    const o=importFile(fs.readFileSync(p,'latin1'));
    for(const c in o){if(!o[c].length)continue;
      // na primeira importação, a base inicial dá lugar aos seus dados
      const cur=(read(c)||[]).filter(x=>!x.seed),has=new Set(cur.map(x=>key(c,x))),add=o[c].filter(x=>{const k=key(c,x);if(has.has(k))return false;has.add(k);return true});
      if(add.length){write(c,[...cur,...add]);n[c]=(n[c]||0)+add.length}}
  }
  return{importados:n};
}
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.ico':'image/x-icon'};
const vivos=new Set;let bye;
const agenda=()=>{clearTimeout(bye);if(ABRIR&&!vivos.size)bye=setTimeout(()=>process.exit(0),20000)};
const srv=http.createServer((q,s)=>{
  const json=(c,o)=>{s.writeHead(c,{'content-type':'application/json; charset=utf-8','cache-control':'no-store'});s.end(JSON.stringify(o))};
  try{
    if(![`127.0.0.1:${PORT}`,`localhost:${PORT}`].includes(q.headers.host))return json(403,{erro:'host'});
    const u=new URL(q.url,'http://x');
    if(u.pathname==='/api/vivo'){s.writeHead(200,{'content-type':'text/event-stream','cache-control':'no-store'});s.write(':ok\n\n');vivos.add(s);clearTimeout(bye);q.on('close',()=>{vivos.delete(s);agenda()});return}
    if(u.pathname.startsWith('/api/')){
      if(q.headers['x-app']!=='1')return json(403,{erro:'origem'}); // impede chamadas de outros sites
      if(u.pathname==='/api/db'&&q.method==='GET')return json(200,{...Object.fromEntries(COL.map(c=>[c,read(c)??(c==='opts'?{}:[])])),temBeerSmith:fs.existsSync(path.join(BS,'Recipe.bsmx'))});
      if(u.pathname==='/api/importar'&&q.method==='POST')return json(200,importar());
      const c=u.pathname.slice(8);
      if(q.method==='PUT'&&COL.includes(c)){let b=[],L=0;q.on('data',d=>{L+=d.length;if(L>5e7)q.destroy();else b.push(d)});
        q.on('end',()=>{try{const v=JSON.parse(Buffer.concat(b));if(c==='opts'?(!v||typeof v!=='object'||Array.isArray(v)):!Array.isArray(v))return json(400,{erro:'formato'});write(c,v);json(200,{ok:1})}catch(e){json(500,{erro:e.message})}});return}
      return json(404,{erro:'rota'});
    }
    const p=path.normalize(path.join(PUB,u.pathname==='/'?'index.html':decodeURIComponent(u.pathname)));
    if(!p.startsWith(PUB+path.sep)||!fs.existsSync(p)||!fs.statSync(p).isFile()){s.writeHead(404);return s.end('Não encontrado')}
    s.writeHead(200,{'content-type':MIME[path.extname(p)]||'application/octet-stream','cache-control':'no-cache','x-content-type-options':'nosniff','content-security-policy':"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:"});fs.createReadStream(p).pipe(s);
  }catch(e){json(500,{erro:e.message})}
});
function abrir(){
  const url=`http://127.0.0.1:${PORT}/`,edge=[process.env['ProgramFiles(x86)'],process.env.ProgramFiles].filter(Boolean).map(d=>path.join(d,'Microsoft/Edge/Application/msedge.exe')).find(f=>fs.existsSync(f));
  const c=edge?spawn(edge,['--app='+url,'--window-size=1380,880'],{detached:true,stdio:'ignore'}):spawn('explorer.exe',[url],{detached:true,stdio:'ignore'});c.on('error',()=>{});c.unref();
}
srv.on('error',e=>{if(e.code==='EADDRINUSE'){console.log('O programa já está aberto (porta '+PORT+').');if(ABRIR)abrir();setTimeout(()=>process.exit(0),500)}else throw e});
srv.listen(PORT,'127.0.0.1',()=>{console.log('Red Beard Beer em http://127.0.0.1:'+PORT);if(ABRIR){abrir();bye=setTimeout(()=>{if(!vivos.size)process.exit(0)},90000)}});
