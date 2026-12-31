// Guarda o programa no aparelho para abrir sem internet. Só é usado fora do Windows.
// A cada versão, mude VERSAO junto com package.json: é o que faz o aparelho baixar os arquivos novos, todos de uma vez.
const VERSAO='1.11.0',NOME='redbeard-'+VERSAO;
const ARQ=['./','index.html','app.css','app.js','dados.js','base.js','bsmx.js','calc.js','importar.js','app.webmanifest','icone.png','icone-180.png','icone-512.png'];
addEventListener('install',e=>e.waitUntil(caches.open(NOME).then(c=>c.addAll(ARQ.map(a=>new Request(a,{cache:'reload'}))))));
addEventListener('activate',e=>e.waitUntil(caches.keys().then(L=>Promise.all(L.filter(n=>n.startsWith('redbeard-')&&n!==NOME).map(n=>caches.delete(n)))).then(()=>clients.claim())));
addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
  e.respondWith(caches.open(NOME).then(c=>c.match(e.request,{ignoreSearch:true})).then(r=>r||fetch(e.request)));
});
