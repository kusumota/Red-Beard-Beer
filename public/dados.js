// Leitura e gravação dos dados. Não há servidor: a janela do programa (programa/Janela.cs)
// recebe mensagens "id\noperação\nnome\ntexto" e responde "id\nsituação\ntexto".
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
const pede=(op,nome='',txt='')=>new Promise((ok,ruim)=>{if(!H)return ruim(Error('abra pelo Red Beard Beer.exe'));const id=++num;espera.set(id,[ok,ruim]);H.postMessage([id,op,nome].join('\n')+'\n'+txt)});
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
  if(existe)throw Error(`o arquivo dados\\${c}.json está danificado`);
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
