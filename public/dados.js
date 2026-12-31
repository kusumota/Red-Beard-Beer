// Leitura e gravação dos dados. Não há servidor.
// No Windows, a janela do programa (programa/Janela.cs) recebe mensagens "id\noperação\nnome\ntexto" e responde "id\nsituação\ntexto".
// No iPhone (ou em outro navegador), os mesmos textos ficam guardados no próprio aparelho, em IndexedDB.
import {importFile} from './importar.js';import {seed} from './base.js';
const COL=['recipes','grain','hop','yeast','misc','water','equip','mash','style','carb','age','opts'];
const H=globalThis.chrome?.webview,espera=new Map;let num=0,aoFechar;
export const disponivel=!!H;
H?.addEventListener('message',e=>{
  const s=String(e.data),i=s.indexOf('\n'),j=s.indexOf('\n',i+1),id=+s.slice(0,i),sit=s.slice(i+1,j),txt=s.slice(j+1);
  if(id===0){if(sit==='fechar')Promise.resolve().then(()=>aoFechar?.()).then(()=>pede('fechar'),err=>pede('falhou','',err.message));return}
  const p=espera.get(id);if(!p)return;espera.delete(id);
  sit==='ok'?p[0](txt):sit==='vazio'?p[0](null):p[1](Error(txt));
});
const pede=(op,nome='',txt='')=>H?new Promise((ok,ruim)=>{const id=++num;espera.set(id,[ok,ruim]);H.postMessage([id,op,nome].join('\n')+'\n'+txt)}):noAparelho(op,nome,txt);
/* ---------- no aparelho ---------- */
let banco;
const abreBanco=()=>banco??=new Promise((ok,ruim)=>{const q=indexedDB.open('redbeard',1);q.onupgradeneeded=()=>q.result.createObjectStore('textos');q.onsuccess=()=>{q.result.onclose=()=>{banco=undefined};ok(q.result)};q.onerror=()=>{banco=undefined;ruim(q.error)}});
async function noBanco(modo,f){
  const b=await abreBanco();
  return new Promise((ok,ruim)=>{let r;const t=b.transaction('textos',modo);t.oncomplete=()=>ok(r);t.onerror=t.onabort=()=>ruim(t.error||Error('sem espaço no aparelho'));f(t.objectStore('textos'),v=>{r=v})});
}
const leTexto=k=>noBanco('readonly',(s,ok)=>{const q=s.get(k);q.onsuccess=()=>ok(q.result??null)});
async function noAparelho(op,nome,txt){
  if(op==='ler')return leTexto(nome);if(op==='lercopia')return leTexto(nome+'.bak');
  // grava e guarda a versão anterior na mesma operação, como a janela do Windows faz
  if(op==='gravar')return noBanco('readwrite',s=>{const q=s.get(nome);q.onsuccess=()=>{if(q.result!==undefined)s.put(q.result,nome+'.bak');s.put(txt,nome)}});
  return op==='beersmith'?null:'';
}
// O iPhone encerra o app em segundo plano sem avisar: as guias abertas e os rascunhos também ficam guardados
export const gravarGuias=v=>H?Promise.resolve():noBanco('readwrite',s=>s.put(JSON.stringify(v),'guias'));
export async function lerGuias(){if(H)return null;try{return JSON.parse(await leTexto('guias'))}catch{return null}}
if(!H)navigator.storage?.persist?.().catch(()=>{});
/* ---------- cópia de tudo num arquivo ---------- */
export const copia=db=>({cervejaria:1,tudo:1,...Object.fromEntries(COL.map(c=>[c,db[c]]))});
export const ehCopia=x=>x?.tudo===1&&COL.every(c=>valido(c,x[c]));
export async function restaurar(db,x){for(const c of COL){await gravar(c,x[c]);db[c]=x[c]}}
// a janela fecha sozinha se a página não responder em 4 s; isto avisa que há uma pergunta na tela
// avisa a janela se há guia não salva, para ela nunca fechar calada
let pend0=false;export const pendente=v=>{if(v!==pend0){pend0=v;pede('pendente',v?'1':'').catch(()=>{})}};
export const esperar=()=>{pede('esperar').catch(()=>{})};
export const antesDeFechar=f=>{aoFechar=f};
export const gravar=(c,v)=>pede('gravar',c,JSON.stringify(v));
const valido=(c,v)=>c==='opts'?!!v&&typeof v==='object'&&!Array.isArray(v):Array.isArray(v);
async function ler(c){
  let existe=false;
  for(const op of ['ler','lercopia']){const t=await pede(op,c);if(t===null)continue;existe=true;try{const v=JSON.parse(t);if(valido(c,v))return v}catch{}}
  // não abre com lista vazia: a próxima gravação apagaria o que ainda dá para recuperar
  if(existe)throw Error(H?`o arquivo dados\\${c}.json está danificado`:`os dados de “${c}” estão danificados`);
  return null;
}
export async function carregar(){
  const db={},falta=[];
  await Promise.all(COL.map(async c=>{const v=await ler(c);if(v===null)falta.push(c);else db[c]=v}));
  if(falta.length){const base=seed();for(const c of falta){db[c]=base[c]??(c==='opts'?{}:[]);await gravar(c,db[c])}}
  db.temBeerSmith=await pede('beersmith','Recipe')!==null;
  return db;
}
const chave=(c,x)=>(c==='recipes'?[x.name,x.date]:[x.name,x.supplier||x.lab||x.guide||x.form||'',x.product||x.origin||'']).join('|').toLowerCase();
// Só leitura na pasta Documentos\BeerSmith3
export async function importarBeerSmith(db){
  const n={};
  for(const f of ['Recipe','Grain','Hops','Yeast','Misc','Water','Equipment','Mash','Style','Carbonation','Age']){
    const txt=await pede('beersmith',f);if(txt===null)continue;
    const o=importFile(txt);
    for(const c in o){if(!o[c].length)continue;
      // na primeira importação, a base inicial dá lugar aos seus dados
      const atual=(db[c]||[]).filter(x=>!x.seed),tem=new Set(atual.map(x=>chave(c,x))),novo=o[c].filter(x=>{const k=chave(c,x);if(tem.has(k))return false;tem.add(k);return true});
      if(novo.length){db[c]=[...atual,...novo];await gravar(c,db[c]);n[c]=(n[c]||0)+novo.length}}
  }
  return n;
}
