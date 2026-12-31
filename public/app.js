import * as C from './calc.js';
import {importFile} from './importar.js';
import * as D from './dados.js';
/* ---------- utilidades ---------- */
const $=s=>document.querySelector(s),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nf=(v,d=1)=>v==null||!Number.isFinite(+v)?'—':(+v).toLocaleString('pt-BR',{minimumFractionDigits:d,maximumFractionDigits:d,useGrouping:false});
const edit=(v,d=2)=>v==null||v===''||!Number.isFinite(+v)?'':String(+(+v).toFixed(d)).replace('.',',');
const uid=()=>crypto.randomUUID(),clone=o=>structuredClone(o),hoje=()=>{const d=new Date;return new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,10)};
const dataBR=s=>/^\d{4}-\d\d-\d\d/.test(s||'')?s.slice(0,10).split('-').reverse().join('/'):'—';
const get=(o,p)=>p.split('.').reduce((a,k)=>a?.[k],o),set=(o,p,v)=>{const k=p.split('.'),l=k.pop();let a=o;for(const x of k)a=a[x]??={};a[l]=v};
let tt;const toast=m=>{const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>t.classList.remove('on'),2800)};
let db,R=null,tab='receita',undo=[],filtro='',ferr={},mctx=null;
const pend={};const salvar=c=>{sinc();clearTimeout(pend[c]);pend[c]=setTimeout(async()=>{delete pend[c];try{await D.gravar(c,db[c])}catch(e){toast('Não foi possível salvar: '+e.message)}},400)};
const gravarJa=()=>Promise.all(Object.keys(pend).map(c=>{clearTimeout(pend[c]);delete pend[c];return D.gravar(c,db[c])}));
/* Guias: cada receita, item de cadastro ou Opções fica aberto numa guia com o próprio rascunho.
   r = endereço; c = coleção; obj = rascunho; orig = texto do que está gravado ('' = item novo). db só tem o que está gravado. */
let guias=[],tGuias;
const guardaGuias=()=>{clearTimeout(tGuias);return D.gravarGuias({atual,guias:guias.map(d=>({r:d.r,c:d.c,id:d.id,obj:d.obj,orig:d.orig,tab:d.r===atual?tab:d.tab}))}).catch(()=>{})};
const NOME1={grain:'Malte',hop:'Lúpulo',yeast:'Levedura',misc:'Outro ingrediente',water:'Água',equip:'Equipamento',mash:'Mostura',carb:'Carbonatação'};
const sujo=d=>!!d&&JSON.stringify(d.obj)!==d.orig,aqui=()=>guias.find(d=>d.r===atual);
const titulo=d=>d.c==='opts'?'Opções':d.obj.name?.trim()||(d.c==='recipes'?'Sem nome':'Novo: '+NOME1[d.c].toLowerCase());
function abre(r,novo){
  let d=guias.find(d=>d.r===r);if(d)return d;
  const [t,a,b]=r.split('/'),c=t==='receita'?'recipes':t==='item'&&NOME1[a]?a:r==='opcoes'?'opts':'';if(!c)return;
  const id=c==='opts'?undefined:c==='recipes'?a:b,x=novo||(c==='opts'?db.opts:db[c].find(x=>x.id===id));if(!x)return;
  const obj=clone(x);
  // campos que as telas criam vazios ao desenhar: criados já aqui, para só abrir não contar como alteração
  if(c==='recipes'){obj.starter||={L:1,og:1.036,stir:false};obj.log??=[];obj.measured??={}}
  d={r,c,id,obj,orig:novo?'':JSON.stringify(obj),undo:[],tab:'receita',sc:0};guias.push(d);return d;
}
// o que a lista muda na hora (nome, aba, exclusão) vale também para as guias abertas
function sinc(){
  guias=guias.filter(d=>{
    if(!d.orig)return true;const s=d.c==='opts'?db.opts:db[d.c].find(x=>x.id===d.id);if(!s)return false;
    const base=JSON.parse(d.orig);
    for(const k of {recipes:['name','folder'],opts:['abas','importado']}[d.c]||[])if(JSON.stringify(s[k])!==JSON.stringify(base[k])){base[k]=clone(s[k]);d.obj[k]=clone(s[k])}
    d.orig=JSON.stringify(base);return true});
}
const confirmaCampo=()=>{if(!mctx)document.activeElement?.blur?.()};
async function salvarEd(d=aqui()){
  confirmaCampo();if(!d)return true;
  const cur=d===aqui(),ruim=cur&&[...document.querySelectorAll('#main input[data-u]')].find(e=>ler(e)===undefined);if(ruim){toast('Número inválido: '+ruim.value);ruim.focus();return false}
  if(d.c!=='opts'&&!String(d.obj.name||'').trim()){toast('Dê um nome antes de salvar');if(cur)$('#main [data-b=name]')?.focus();return false}
  if(d.c!=='opts')delete d.obj.seed;
  const txt=JSON.stringify(d.obj),x=JSON.parse(txt),antes=db[d.c];
  db[d.c]=d.c==='opts'?x:antes.some(i=>i.id===d.id)?antes.map(i=>i.id===d.id?x:i):[...antes,x];const novo=db[d.c];
  try{await D.gravar(d.c,novo)}catch(e){if(db[d.c]===novo)db[d.c]=antes;toast('Não foi possível salvar: '+e.message);return false}
  d.orig=txt;if(!mctx)desenhar();toast(d.c==='opts'?'Opções salvas':d.c==='recipes'?'Receita salva':'Salvo: '+titulo(d));return true;
}
// só segue quando a pessoa escolhe Salvar ou Não salvar; Cancelar deixa tudo como está
function aoSair(L,segue){
  mctx={async ok(){fechar();for(const d of L)if(!await salvarEd(d)){location.hash=d.r;return}segue()},nao(){fechar();guias=guias.filter(d=>!L.includes(d));segue()}};
  modal('Salvar alterações?',L.length>1?`<p>Estas ${L.length} guias têm alterações que ainda não foram salvas:</p><p>${L.map(d=>'<b>'+esc(titulo(d))+'</b>').join('<br>')}</p>`:`<p>${L[0].c==='opts'?'As opções têm':`“${esc(titulo(L[0]))}” tem`} alterações que ainda não foram salvas.</p>`,L.length>1?'Salvar Tudo':'Salvar','<button data-a="naoSalvar" style="margin-right:auto">Não Salvar</button>');
}
const lista1=d=>d.c==='recipes'||d.c==='opts'?'receitas':'db/'+d.c;
function fechaGuia(r){
  if(r===atual)confirmaCampo();const d=guias.find(d=>d.r===r);if(!d)return;
  const tira=()=>{const i=guias.indexOf(d);guias=guias.filter(x=>x!==d);if(r===atual)location.hash=(guias[i<0?0:i]||guias[i-1])?.r||lista1(d);else desenhar()};
  sujo(d)?aoSair([d],tira):tira();
}
const bSalvar=()=>{const s=sujo(aqui());return`<span class="pendente" id="aviso"${s?'':' hidden'}>Não salvo</span><button class="pri" id="bSalvar" data-a="salvarEd" title="Ctrl+S"${s?'':' disabled'}>Salvar</button>`};
function vGuias(){
  D.pendente(guias.some(sujo));if(!D.disponivel){clearTimeout(tGuias);tGuias=setTimeout(guardaGuias,500)}
  const e=$('#guias');e.hidden=!guias.length;
  e.innerHTML=guias.map(d=>{const t=esc(titulo(d)),tp=d.c==='recipes'?'Receita':d.c==='opts'?'Programa':NOME1[d.c];return`<div class="guia${d.r===atual?' on':''}${sujo(d)?' sujo':''}" data-g="${esc(d.r)}"><button class="ir" data-a="irGuia" data-r="${esc(d.r)}" title="${tp}: ${t}"${d.r===atual?' aria-current="page"':''}><small>${tp}</small><span>${t}</span></button><button class="x" data-a="fechaGuia" data-r="${esc(d.r)}" aria-label="Fechar ${t}" title="Fechar">✕</button></div>`}).join('');
  e.querySelector('.on')?.scrollIntoView({block:'nearest',inline:'nearest'});
}
D.antesDeFechar(async()=>{confirmaCampo();const L=guias.filter(sujo);if(L.length){D.esperar();await new Promise(ok=>aoSair(L,ok))}return gravarJa()});
addEventListener('beforeunload',e=>{confirmaCampo();gravarJa().catch(()=>{});if(guias.some(sujo))e.preventDefault()});
// redesenhar com o botão do mouse apertado trocaria o botão sob o cursor e o clique se perderia
let apertado=false,fila=[];const solta=()=>{apertado=false;const f=fila;fila=[];f.forEach(x=>setTimeout(x))},depois=f=>apertado?fila.push(f):setTimeout(f);
addEventListener('pointerdown',e=>{apertado=!e.target.closest?.('select')},true);
for(const t of ['pointerup','pointercancel','dragend','keydown'])addEventListener(t,solta,true);
addEventListener('pointermove',e=>{if(apertado&&!e.buttons)solta()},true);
const opt=()=>({...C.DEFAULTS,...db.opts});
const ebc=()=>db.opts.cor==='ebc',corV=s=>ebc()?s*1.97:s,corU=()=>ebc()?'EBC':'SRM';
/* ---------- opções de listas ---------- */
const OP={
 tipoR:{grao:'All grain (grãos)',parcial:'Mostura parcial',extrato:'Extrato',sidra:'Sidra',hidromel:'Hidromel',vinho:'Vinho'},
 gType:{grao:'Grão',extrato:'Extrato líquido','extrato-seco':'Extrato seco',acucar:'Açúcar',adjunto:'Adjunto',fruta:'Fruta',suco:'Suco',mel:'Mel'},
 gUse:{mostura:'Mostura',infusao:'Infusão (steep)',fervura:'Fervura',fermentador:'Fermentador'},
 hUse:{fervura:'Fervura',fwh:'Primeiro mosto',whirlpool:'Whirlpool',dryhop:'Dry hop',mostura:'Mostura'},
 hForm:{pellet:'Pellet',folha:'Flor/folha',plug:'Plug',extrato:'Extrato'},hType:{amargor:'Amargor',aroma:'Aroma',ambos:'Ambos'},
 yType:{ale:'Ale',lager:'Lager',trigo:'Trigo',hibrida:'Híbrida',vinho:'Vinho',champagne:'Champagne'},yForm:{seca:'Seca',liquida:'Líquida',lama:'Lama',cultura:'Cultura'},
 mUse:{mostura:'Mostura',fervura:'Fervura',primaria:'Fermentação',secundaria:'Maturação',envase:'Envase'},mType:{especiaria:'Especiaria',clarificante:'Clarificante',erva:'Erva',sabor:'Sabor',agua:'Tratamento de água',outro:'Outro'},
 un:{g:'g',ml:'ml',un:'un'},tu:{min:'min',h:'h',dias:'dias',semanas:'semanas'},sType:{infusao:'Infusão',temperatura:'Aquecimento',decoccao:'Decocção'},carbT:{priming:'Açúcar (priming)',keg:'CO₂ no barril'},
 formula:{tinseth:'Tinseth',rager:'Rager',garetz:'Garetz'},cor:{srm:'SRM',ebc:'EBC'},acid:{latico:'Ácido lático',fosforico:'Ácido fosfórico'}};
/* ---------- campos ligados a dados ---------- */
// conversões: [exibir, guardar, casas, unidade]
const U={n:[x=>x,x=>x,2,''],i:[x=>x,x=>x,0,''],kg:[x=>x/1000,x=>x*1000,3,'kg'],g:[x=>x,x=>x,2,'g'],L:[x=>x,x=>x,2,'L'],Lh:[x=>x,x=>x,2,'L/h'],c:[x=>x,x=>x,1,'°C'],min:[x=>x,x=>x,0,'min'],d:[x=>x,x=>x,0,'dias'],pc:[x=>x,x=>x,2,'%'],m:[x=>x,x=>x,0,'m'],sg:[x=>x,x=>x>2?x/1000:x,4,'SG'],co2:[x=>x,x=>x,2,'vol'],ppm:[x=>x,x=>x,1,'ppm'],rs:[x=>x,x=>x,2,'R$'],bi:[x=>x,x=>x,0,'bi'],srm:[x=>corV(x),x=>ebc()?x/1.97:x,1,null]};
const raiz=e=>e.dataset.o==='m'?mctx.o:['opts','i'].includes(e.dataset.o)?aqui().obj:e.dataset.o==='t'?ferr:R;
const sel=(b,ops,v,o='r')=>`<select data-b="${b}" data-o="${o}" data-k="${b}">${v&&!ops[v]?`<option selected value="${esc(v)}">${esc(v)}</option>`:''}${Object.entries(ops).map(([k,n])=>`<option value="${k}"${k===v?' selected':''}>${n}</option>`).join('')}</select>`;
function inp(b,u,v,o='r',cls='',ph=''){
  if(u==='txt')return`<input data-b="${b}" data-o="${o}" data-k="${b}" value="${esc(v)}" class="${cls}" placeholder="${esc(ph)}">`;
  if(u==='date')return`<input type="date" data-b="${b}" data-o="${o}" data-k="${b}" value="${esc((v||'').slice(0,10))}">`;
  if(u==='area')return`<textarea data-b="${b}" data-o="${o}" data-k="${b}">${esc(v)}</textarea>`;
  if(u==='chk')return`<input type="checkbox" data-b="${b}" data-o="${o}" data-k="${b}"${v?' checked':''}>`;
  if(OP[u])return sel(b,OP[u],v,o);
  const c=U[u],un=c[3]??corU();
  const i=`<input inputmode="decimal" data-b="${b}" data-o="${o}" data-u="${u}" data-k="${b}" class="num ${cls}" value="${v==null||v===''?'':u==='sg'?nf(v,Math.abs(v*1000-Math.round(v*1000))>.05?4:3):edit(c[0](+v),c[2])}" placeholder="${esc(ph)}">`;
  return cls.includes('a')||cls.includes('t')||!un?i:`<span class="un">${i}<i>${un}</i></span>`;
}
const campo=(rot,b,u,v,o,x='')=>u==='chk'?`<label class="chk ${x}">${inp(b,u,v,o)}<span>${rot}</span></label>`:`<label class="${u==='area'?'larga':x}"><span>${rot}</span>${inp(b,u,v,o)}</label>`;
const form=(F,o,k,pre='')=>`<div class="campos">${F.map(([b,r,u,x])=>campo(r,pre+b,u,get(o,pre+b),k,x)).join('')}</div>`;
function ler(e){
  if(e.type==='checkbox')return e.checked;const u=e.dataset.u;if(!u)return e.value;
  const s=e.value.trim().replace(/\s/g,'').replace(',','.');if(s==='')return null;const x=Number(s);return Number.isFinite(x)?U[u][1](x):undefined;
}
/* ---------- esquemas de edição ---------- */
const F={
 grain:[['name','Nome','txt','dupla'],['supplier','Fornecedor','txt'],['origin','Origem','txt'],['type','Tipo','gType'],['use','Uso','gUse'],['amount','Quantidade','kg'],['yield','Rendimento','pc'],['color','Cor','srm'],['lateMin','Extrato tardio: tempo de fervura','min'],['acidPct','Acidez','pc'],['maxPct','Máximo sugerido','pc'],['price','Preço por kg','rs'],['stock','Estoque','kg'],['afterBoil','Adicionar após a fervura','chk'],['notFermentable','Não fermentável','chk'],['notes','Observações','area']],
 hop:[['name','Nome','txt','dupla'],['origin','Origem','txt'],['type','Tipo','hType'],['form','Forma','hForm'],['use','Uso','hUse'],['alpha','Alfa-ácidos','pc'],['beta','Beta-ácidos','pc'],['hsi','Perda em 6 meses (HSI)','pc'],['amount','Quantidade','g'],['time','Tempo','min'],['dryDays','Dias de dry hop','d'],['wpTemp','Temperatura do whirlpool','c'],['price','Preço por g','rs'],['stock','Estoque','g'],['notes','Observações','area']],
 yeast:[['name','Nome','txt','dupla'],['lab','Laboratório','txt'],['product','Código','txt'],['type','Tipo','yType'],['form','Forma','yForm'],['amount','Pacotes','n'],['cells','Células por pacote','bi'],['attMin','Atenuação mínima','pc'],['attMax','Atenuação máxima','pc'],['tempMin','Temperatura mínima','c'],['tempMax','Temperatura máxima','c'],['pkgDate','Data de fabricação','date'],['price','Preço','rs'],['stock','Estoque (pacotes)','n'],['notes','Observações','area']],
 misc:[['name','Nome','txt','dupla'],['type','Tipo','mType'],['use','Uso','mUse'],['amount','Quantidade','n'],['unit','Unidade','un'],['time','Tempo','n'],['timeUnit','Unidade do tempo','tu'],['price','Preço por unidade','rs'],['stock','Estoque','n'],['notes','Observações','area']],
 water:[['name','Nome','txt','dupla'],['amount','Volume','L'],['ph','pH','n'],['ca','Cálcio (Ca)','ppm'],['mg','Magnésio (Mg)','ppm'],['na','Sódio (Na)','ppm'],['so4','Sulfato (SO₄)','ppm'],['cl','Cloreto (Cl)','ppm'],['hco3','Bicarbonato (HCO₃)','ppm'],['notes','Observações','area']],
 equip:[['name','Nome','txt','dupla'],['batch','Volume no fermentador','L'],['eff','Eficiência da brassagem','pc'],['boilTime','Tempo de fervura','min'],['boilOff','Evaporação','Lh'],['trub','Perda no trub/chiller','L'],['coolPct','Contração no resfriamento','pc'],['fermLoss','Perda no fermentador','L'],['topUpKettle','Água extra na panela','L'],['topUp','Água extra no fermentador','L'],['hopUtil','Utilização de lúpulo','pc'],['altitude','Altitude','m'],['wpTime','Tempo de whirlpool','min'],['tunVol','Volume da tina','L'],['tunMass','Massa da tina','kg'],['tunHeat','Calor específico da tina','n'],['tunAddition','Água sob o fundo falso','L'],['boilVol','Volume de fervura (manual)','L'],['wpCarry','Somar IBU do whirlpool aos lúpulos da fervura','chk','dupla'],['calcBoil','Calcular o volume de fervura','chk'],['notes','Observações','area']],
 mash:[['name','Nome','txt','dupla'],['grainTemp','Temperatura dos grãos','c'],['tunTemp','Temperatura da tina','c'],['spargeTemp','Temperatura da lavagem','c'],['deadWater','Água extra na primeira infusão','L'],['biab','BIAB (mostura em saco)','chk'],['adjEquip','Compensar o calor da tina','chk'],['notes','Observações','area']],
 carb:[['name','Nome','txt','dupla'],['type','Método','carbT'],['temp','Temperatura','c'],['rate','Rendimento vs. dextrose','pc'],['primer','Agente','txt']],
};
const COLS={
 grain:['Maltes e fermentáveis',[['Nome',x=>x.name],['Fornecedor',x=>x.supplier||x.origin],['Tipo',x=>OP.gType[x.type]],['Rendimento',x=>nf(x.yield,1)+'%',1],['Cor',x=>nf(corV(x.color),1),1],['Estoque',x=>x.stock?nf(x.stock/1000,2)+' kg':'—',1]]],
 hop:['Lúpulos',[['Nome',x=>x.name],['Origem',x=>x.origin],['Tipo',x=>OP.hType[x.type]],['Forma',x=>OP.hForm[x.form]],['Alfa',x=>nf(x.alpha,1)+'%',1],['Estoque',x=>x.stock?nf(x.stock,0)+' g':'—',1]]],
 yeast:['Leveduras',[['Nome',x=>x.name],['Laboratório',x=>[x.lab,x.product].filter(Boolean).join(' ')],['Tipo',x=>OP.yType[x.type]],['Forma',x=>OP.yForm[x.form]],['Atenuação',x=>nf((x.attMin+x.attMax)/2,0)+'%',1]]],
 misc:['Outros ingredientes',[['Nome',x=>x.name],['Tipo',x=>OP.mType[x.type]],['Uso',x=>OP.mUse[x.use]],['Quantidade',x=>edit(x.amount,2)+' '+x.unit,1]]],
 water:['Águas',[['Nome',x=>x.name],...[['Ca','ca'],['Mg','mg'],['Na','na'],['SO₄','so4'],['Cl','cl'],['HCO₃','hco3']].map(([n,k])=>[n,x=>nf(x[k],0),1])]],
 equip:['Equipamentos',[['Nome',x=>x.name],['Lote',x=>nf(x.batch,1)+' L',1],['Eficiência',x=>nf(x.eff,0)+'%',1],['Evaporação',x=>nf(x.boilOff,1)+' L/h',1],['Fervura',x=>nf(x.boilTime,0)+' min',1]]],
 mash:['Perfis de mostura',[['Nome',x=>x.name],['Etapas',x=>x.steps.map(s=>nf(s.temp,0)+' °C').join(' → ')]]],
 style:['Estilos',[['Estilo',x=>x.name],['Código',x=>x.code],['Guia',x=>x.guide],['OG',x=>x.og.map(v=>nf(v,3)).join('–'),1],['IBU',x=>x.ibu.map(v=>nf(v,0)).join('–'),1],['Cor',x=>x.srm.map(v=>nf(corV(v),0)).join('–'),1],['ABV',x=>x.abv.map(v=>nf(v,1)).join('–')+'%',1]]],
 carb:['Carbonatação',[['Nome',x=>x.name],['Método',x=>OP.carbT[x.type]],['Temperatura',x=>nf(x.temp,0)+' °C',1]]],
};
/* ---------- navegação ---------- */
const MENU=[['','receitas','Receitas'],['Ingredientes','db/grain','Maltes'],['','db/hop','Lúpulos'],['','db/yeast','Leveduras'],['','db/misc','Outros'],['','db/water','Águas'],['Perfis','db/equip','Equipamentos'],['','db/mash','Mosturas'],['','db/style','Estilos'],['','db/carb','Carbonatação'],['Programa','ferramentas','Ferramentas'],['','opcoes','Opções']];
// tela aberta de fato: só muda depois da checagem de alterações pendentes, nunca direto pelo endereço
let atual=location.hash.slice(1)||'receitas';const rota=()=>atual;
function desenhar(){
  if((location.hash.slice(1)||'receitas')!==atual)return; // troca de tela a caminho: o hashchange desenha
  const r=rota(),a=document.activeElement?.dataset?.k,ao=document.activeElement?.dataset?.o,sc=$('#main').scrollTop,mesma=$('#main').dataset.r===r+tab;
  document.body.classList.remove('menu');$('#nav').innerHTML='<div class="logo"><img src="icone.png" alt=""><b>Red Beard Beer</b></div>'+MENU.map(([g,h,n])=>(g?`<h4>${g}</h4>`:'')+`<a href="#${h}" class="${r===h||(h==='receitas'&&r.startsWith('receita/'))||r.startsWith(h.replace('db/','item/')+'/')?'on':''}">${n}</a>`).join('');
  const d=abre(r);let h;R=d?.c==='recipes'?d.obj:null;vGuias();
  if(r.startsWith('receita/')){h=R?vReceita():'<p class="vazio">Receita não encontrada.</p>'}
  else if(r.startsWith('db/')&&COLS[r.slice(3)])h=vLista(r.slice(3));else if(r.startsWith('item/'))h=d?vItem(d):'<p class="vazio">Item não encontrado.</p>';else if(r==='ferramentas')h=vFerr();else if(r==='opcoes')h=vOpc();else h=vReceitas();
  $('#main').innerHTML=h;$('#main').dataset.r=r+tab;$('.tabs .on')?.scrollIntoView({block:'nearest',inline:'center'});$('#main').scrollTop=mesma?sc:0;
  if(a&&!mctx){const e=[...document.querySelectorAll('#main [data-k]')].find(e=>e.dataset.k===a&&e.dataset.o===ao);if(e){e.focus();if(e.select&&e.type!=='date'&&e.dataset.u)e.select()}}
}
addEventListener('hashchange',()=>{
  confirmaCampo();const a=aqui();if(a){a.tab=tab;a.sc=$('#main').scrollTop}
  atual=location.hash.slice(1)||'receitas';filtro='';selR.clear();const d=abre(atual);undo=d?.undo||[];tab=d?.tab||'receita';desenhar();$('#main').scrollTop=d?.sc||0;
});
/* ---------- telas ---------- */
const copo=(srm)=>`<svg viewBox="0 0 46 58" role="img" aria-label="Cor da cerveja"><path d="M6 12h34l-5 43H11z" fill="${C.srmHex(srm)}" stroke="var(--soft)"/><path d="M11 16h4l3 36h-3.5z" fill="#fff" opacity=".13"/><path d="M5 12c-2-6 4-9 8-7 3-5 12-5 15 0 6-3 14 1 13 7z" fill="#fff8ea" stroke="#d9c9a8"/></svg>`;
/* abas da lista: null = todas, '' = sem aba, texto = aba criada pelo usuário (campo folder da receita, o mesmo das pastas do BeerSmith) */
let abaR=null;const selR=new Set;
const abaDe=r=>String(r.folder??'').split('/').map(x=>x.trim()).filter(Boolean).join(' › ');
const abas=()=>{const L=[...(db.opts.abas||[])];for(const a of [...new Set(db.recipes.map(abaDe))].sort((a,b)=>a.localeCompare(b,'pt')))if(a&&!L.includes(a))L.push(a);return L};
// ordem alfabética sem diferenciar maiúsculas e acentos; números contam como números (2 antes de 10). Nomes iguais: a mais nova primeiro
const ordNome=new Intl.Collator('pt',{numeric:true,sensitivity:'base'}),porNome=(a,b)=>ordNome.compare((a.name||'').trim(),(b.name||'').trim())||(b.date||'').localeCompare(a.date||'');
const achaRec=()=>{const q=filtro.toLowerCase();return db.recipes.filter(r=>(r.name+' '+r.style?.name+' '+r.brewer).toLowerCase().includes(q)).sort(porNome)};
function listaRec(){
  const N=abas();if(abaR&&!N.includes(abaR)||abaR===''&&!N.length)abaR=null;
  const T=achaRec(),L=abaR===null?T:T.filter(r=>abaDe(r)===abaR);
  const b=(v,n)=>`<button role="tab" aria-selected="${v===abaR}" class="${v===abaR?'on':''}" data-a="abaRec" data-k="aba${v===null?'*':':'+esc(v)}"${v===null?'':` data-v="${esc(v)}"`}>${esc(n)} <small>${v===null?T.length:T.filter(r=>abaDe(r)===v).length}</small></button>`;
  const acoes=selR.size?`<div class="bar acoes"><b>${selR.size} selecionada${selR.size>1?'s':''}</b><button class="pri" data-a="moverRec">Mover para…</button>${selR.size===1?`<button data-a="renomearRec">Renomear</button><button class="cel" data-a="duplicar" data-id="${[...selR][0]}">Duplicar</button>`:''}<button data-a="limparSel">Limpar Seleção</button><span class="sp"></span><button class="perigo" data-a="excluirSel">Excluir Selecionada${selR.size>1?'s':''}</button></div>`:abaR?`<div class="bar acoes"><button data-a="renomearAba">Renomear Aba</button><button data-a="excluirAba">Excluir Aba</button></div>`:'';
  return`<div class="abas"><div role="tablist" aria-label="Abas de receitas">${b(null,'Todas')}${N.map(a=>b(a,a)).join('')}${N.length?b('','Sem Aba'):''}</div><button class="mais" data-a="novaAba" data-k="aba+" title="Criar uma aba">+ Nova Aba</button></div><div class="card wrap">${acoes}${L.length?tReceitas(L):`<p class="vazio">${filtro?'Nenhuma receita encontrada nesta aba.':abaR?'Esta aba está vazia. Arraste receitas até ela ou use o botão Mover.':abaR===''?'Todas as receitas já estão em alguma aba.':'Nenhuma receita aqui. Crie uma nova ou importe seus dados.'}</p>`}</div>`;
}
const moveRec=(ids,v)=>{const n=db.recipes.filter(r=>ids.includes(r.id)&&abaDe(r)!==v);n.forEach(r=>r.folder=v);if(n.length)db.opts.abas=[...new Set([...abas(),...(v?[v]:[])])];selR.clear();if(n.length){salvar('recipes');salvar('opts')}desenhar();toast(n.length?`${n.length} receita${n.length>1?'s movidas':' movida'} para “${v||'Sem Aba'}”`:'Já está nessa aba')};
function pedeAba(tit,ok,ini,fn){mctx={ok(){const v=$('#nomeAba').value.replace(/[\/›]+/g,' ').replace(/\s+/g,' ').trim(),m=v.toLowerCase();if(!v)return toast('Dê um nome à aba');if(m!==ini.toLowerCase()&&['todas','sem aba',...abas().map(a=>a.toLowerCase())].includes(m))return toast('Já existe uma aba com esse nome');fechar();fn(v)}};modal(tit,`<label class="f"><span>Nome da aba</span><input id="nomeAba" maxlength="40" value="${esc(ini)}" placeholder="Ex.: IPAs, Testadas, Para fazer"></label>`,ok)}
const criaAba=ids=>pedeAba('Nova Aba','Criar','',v=>{db.opts.abas=[...abas(),v];salvar('opts');if(ids.length)moveRec(ids,v);else{abaR=v;desenhar()}});
let movendo=[];
function vReceitas(){
  const imp=db.temBeerSmith&&!db.opts.importado?`<div class="card aviso"><h2>Encontrei seus dados do BeerSmith 3</h2><p>Posso trazer suas receitas, ingredientes, equipamentos e estilos. Os arquivos originais são apenas lidos.</p><button class="pri" data-a="importar">Importar Meus Dados</button> <button data-a="naoImportar">Agora Não</button></div>`:'';
  return`<div class="bar"><h1>Receitas</h1><span class="sp"></span><input type="search" id="busca" placeholder="Buscar receita ou estilo" aria-label="Buscar" value="${esc(filtro)}"><button class="pri" data-a="nova">Nova Receita</button></div>${imp}
  <div id="lista">${listaRec()}</div>`;
}
const tReceitas=L=>`<table class="receitas"><thead><tr><th><input type="checkbox" data-a="selTudo" data-k="selTudo" aria-label="Selecionar todas"${L.every(r=>selR.has(r.id))?' checked':''}></th><th>Nome</th><th>Estilo</th><th>Data</th><th class="num">Lote</th><th class="num">OG</th><th class="num">IBU</th><th class="num">Cor (${corU()})</th><th class="num">ABV</th><th></th><th></th><th></th><th></th></tr></thead><tbody>${L.map(r=>{const c=C.recalc(r,opt());return`<tr class="go" draggable="true" data-a="abrir" data-id="${r.id}"><td><input type="checkbox" data-a="selRec" data-id="${r.id}" data-k="sel${r.id}" aria-label="Selecionar ${esc(r.name)}"${selR.has(r.id)?' checked':''}></td><td><a draggable="false" href="#receita/${r.id}" style="color:inherit;text-decoration:none"><b>${esc(r.name)}</b>${r.brewer?.trim()?`<small class="por">Por: ${esc(r.brewer.trim())}</small>`:''}</a></td><td>${esc(r.style?.name)}</td><td>${dataBR(r.date)}</td><td class="num">${nf(r.equip.batch,1)} L</td><td class="num">${nf(c.og,3)}</td><td class="num">${nf(c.ibu,1)}</td><td class="num"><span class="cor" style="background:${C.srmHex(c.srm)}"></span>${nf(corV(c.srm),1)}</td><td class="num">${nf(c.abv,1)}%</td>${[['renomearRec','Renomear'],['moverRec','Mover'],['duplicar','Duplicar'],['excluir','Excluir']].map(([a,t])=>`<td><button class="x" data-a="${a}" data-id="${r.id}">${t}</button></td>`).join('')}</tr>`}).join('')}</tbody></table>`;
function vLista(k){return`<div class="bar"><h1>${COLS[k][0]}</h1><span class="sp"></span><input type="search" id="busca" placeholder="Buscar" aria-label="Buscar" value="${esc(filtro)}">${F[k]?`<button class="pri" data-a="novoItem" data-c="${k}">Adicionar</button>`:''}</div><div class="card wrap" id="lista">${tLista(k)}</div>`}
const acha=(k,q)=>{q=q.toLowerCase().split(/\s+/);return db[k].filter(x=>{const s=[x.name,x.supplier,x.lab,x.product,x.origin,x.guide,x.code,x.category].join(' ').toLowerCase();return q.every(w=>s.includes(w))}).sort((a,b)=>a.name.localeCompare(b.name,'pt'))};
const tab2=(k,L,at)=>`<table><thead><tr>${COLS[k][1].map(c=>`<th${c[2]?' class="num"':''}>${c[0]==='Cor'?`Cor (${corU()})`:c[0]}</th>`).join('')}</tr></thead><tbody>${L.map(x=>`<tr class="go" tabindex="0" data-a="${at}" data-c="${k}" data-id="${x.id}">${COLS[k][1].map(c=>`<td${c[2]?' class="num"':''} data-r="${c[0]==='Cor'?`Cor (${corU()})`:c[0]}">${esc(c[1](x)??'')}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
const tLista=k=>{const L=acha(k,filtro);return L.length?tab2(k,L,'editarItem'):'<p class="vazio">Nada encontrado.</p>'};
/* ---------- receita ---------- */
const ABAS={receita:'Receita',mostura:'Mostura',agua:'Água',levedura:'Levedura',volumes:'Volumes',sessao:'Sessão',folha:'Folha de Brassagem'};
const comMostura=()=>R.type==='grao'||R.type==='parcial';
function vReceita(){
  if(tab==='mostura'&&!comMostura())tab='receita';
  const c=C.recalc(R,opt());
  return`<div class="bar fixa"><input class="nome" data-b="name" data-o="r" data-k="name" value="${esc(R.name)}" aria-label="Nome da receita"><div class="extras"><button data-a="desfazer" ${undo.length?'':'disabled'}>Desfazer</button><button data-a="aguaBrassagem">Água de Brassagem</button><button data-a="escalar">Mudar Equipamento</button><button data-a="exportar">Exportar</button><button data-a="imprimir">Imprimir</button></div>${bSalvar()}</div>
  <div class="tabs">${Object.entries(ABAS).filter(([k])=>k!=='mostura'||comMostura()).map(([k,n])=>`<button data-a="aba" data-t="${k}" class="${k===tab?'on':''}">${n}</button>`).join('')}</div>
  <div class="rec t-${tab}"><div>${({receita:tReceita,mostura:tMostura,agua:tAgua,levedura:tLev,volumes:tVol,sessao:tSessao,folha:tFolha})[tab](c)}</div><aside class="side card" id="painel">${painel(c)}</aside></div>`;
}
function faixa(rot,v,r,min,max,txt){const p=x=>Math.max(0,Math.min(100,(x-min)/(max-min)*100)),tem=r&&r[1]>0,ok=tem&&v>=r[0]-1e-6&&v<=r[1]+1e-6;
  return`<div class="st"><div class="l"><span>${rot}</span><b>${txt}</b></div><div class="faixa">${tem?`<span class="ok" style="left:${p(r[0])}%;width:${Math.max(1,p(r[1])-p(r[0]))}%"></span>`:''}<span class="p" style="left:${p(v)}%"></span></div>${tem?`<small class="${ok?'pos':'neg'}">${ok?'✓ dentro do estilo':v<r[0]?'↓ abaixo do estilo':'↑ acima do estilo'}</small>`:''}</div>`}
function painel(c){const s=R.style||{};
  return`<div class="copo">${copo(c.srm)}<div><b>${esc(s.name||'Sem estilo')}</b><br><small>${esc([s.code,s.guide].filter(Boolean).join(' · '))}</small><br><button class="x" style="padding:0;color:var(--ac)" data-a="escolher" data-c="style">Trocar Estilo</button></div></div>
  ${faixa('Gravidade inicial (OG)',c.og,s.og,1.02,Math.max(1.12,c.og),nf(c.og,3))}${faixa('Gravidade final (FG)',c.fg,s.fg,1,Math.max(1.04,c.fg),nf(c.fg,3))}${faixa('Amargor',c.ibu,s.ibu,0,Math.max(100,c.ibu),nf(c.ibu,1)+' IBU')}${faixa('Cor',c.srm,s.srm,0,45,nf(corV(c.srm),1)+' '+corU())}${faixa('Álcool',c.abv,s.abv,0,Math.max(14,c.abv),nf(c.abv,2)+'%')}
  <div class="kv" style="margin-top:8px;border-top:1px solid var(--line);padding-top:10px"><span>IBU/OG</span><span>${nf(c.bugu,2)}</span><span>Calorias (100 ml)</span><span>${nf(c.kcal100,0)} kcal</span><span>Volume de fervura</span><span>${nf(c.v.boil,1)} L</span><span>OG pré-fervura</span><span>${nf(c.preBoil,3)}</span>${c.cost>0?`<span>Custo estimado</span><span>R$ ${nf(c.cost,2)}</span>`:''}</div>`}
const icon={grain:'Malte',hop:'Lúpulo',yeast:'Levedura',misc:'Outro',water:'Água'};
function tReceita(c){
  const G=c.grainTotal,ord=['grain','hop','misc','yeast','water'],I=R.ingredients.map((x,i)=>[x,i]).sort((a,b)=>ord.indexOf(a[0].kind)-ord.indexOf(b[0].kind)||(a[0].kind==='hop'?(['mostura','fwh','fervura','whirlpool','dryhop'].indexOf(a[0].use)-['mostura','fwh','fervura','whirlpool','dryhop'].indexOf(b[0].use)||b[0].time-a[0].time):a[1]-b[1]));
  const lin=([x,i])=>{const p='ingredients.'+i+'.';let q,u,t,z;
    if(x.kind==='grain'){q=inp(p+'amount','kg',x.amount,'r','a')+' kg';u=sel(p+'use',OP.gUse,x.use);t='';z=`<span data-calc="pct${i}">${nf(G?x.amount/G*100:0,1)}%</span>`}
    else if(x.kind==='hop'){q=inp(p+'amount','g',x.amount,'r','a')+' g';u=sel(p+'use',OP.hUse,x.use);t=x.use==='dryhop'?inp(p+'dryDays','d',x.dryDays,'r','t')+' dias':inp(p+'time','min',x.time,'r','t')+' min';z=`<span data-calc="ibu${i}">${nf(c.hops[i],1)} IBU</span>`}
    else if(x.kind==='yeast'){q=inp(p+'amount','n',x.amount,'r','a')+' pct';u=OP.yForm[x.form]||'';t='';z=nf((x.attMin+x.attMax)/2,0)+'% aten.'}
    else if(x.kind==='water'){q=inp(p+'amount','L',x.amount,'r','a')+' L';u='';t='';z=''}
    else{q=inp(p+'amount','n',x.amount,'r','a')+' '+esc(x.unit);u=sel(p+'use',OP.mUse,x.use);t=inp(p+'time','n',x.time,'r','t')+' '+esc(OP.tu[x.timeUnit]||'');z=''}
    const det=x.kind==='grain'?nf(corV(x.color),1)+' '+corU()+(x.supplier?' · '+x.supplier:''):x.kind==='hop'?nf(x.alpha,1)+'% AA · '+(OP.hForm[x.form]||''):x.kind==='yeast'?[x.lab,x.product].filter(Boolean).join(' '):icon[x.kind];
    return`<tr><td class="nm">${x.kind==='grain'?`<span class="cor" style="background:${C.srmHex(x.color)}"></span>`:''}<button data-a="editarIng" data-i="${i}">${esc(x.name)}</button><br><small>${esc(det)}</small></td><td style="white-space:nowrap">${q}</td><td>${u}</td><td style="white-space:nowrap">${t}</td><td class="num" style="white-space:nowrap">${z}</td><td><button class="x" data-a="tirar" data-i="${i}" aria-label="Remover ${esc(x.name)}">✕</button></td></tr>`};
  return`<div class="card"><div class="campos"><label><span>Tipo</span>${sel('type',OP.tipoR,R.type)}</label>${campo('Cervejeiro','brewer','txt',R.brewer)}${campo('Data','date','date',R.date)}
   <label class="dupla"><span>Equipamento</span><div class="equipo"><button data-a="editarPerfil" data-c="equip">${esc(R.equip.name||'Definir')}</button>${disquete('equip')}</div></label>${campo('Volume no fermentador','equip.batch','L',R.equip.batch)}${campo('Eficiência','equip.eff','pc',R.equip.eff)}${campo('Tempo de fervura','equip.boilTime','min',R.equip.boilTime)}</div></div>
  <div class="card"><div class="bar" style="margin-bottom:8px"><h2 style="margin:0">Ingredientes</h2><span class="sp"></span>${Object.entries(icon).map(([k,n])=>`<button data-a="escolher" data-c="${k}">+ ${n}</button>`).join('')}</div>
  <div class="wrap">${I.length?`<table class="ing"><thead><tr><th>Ingrediente</th><th>Quantidade</th><th>Uso</th><th>Tempo</th><th class="num">Contribuição</th><th></th></tr></thead><tbody>${I.map(lin).join('')}</tbody></table>`:'<p class="vazio">Comece adicionando os maltes.</p>'}</div>
  <div class="bar" style="margin:12px 0 0"><span class="soft">Total de fermentáveis: <b data-calc="total">${nf(G/1000,2)} kg</b></span><span class="sp"></span><button data-a="ajustar" data-t="og">Ajustar OG</button><button data-a="ajustar" data-t="ibu">Ajustar IBU</button></div></div>
  <div class="card"><div class="bar" style="margin-bottom:8px"><h2 style="margin:0">Carbonatação</h2><span class="sp"></span><button data-a="escolher" data-c="carb">Trocar Método</button></div><div class="campos">${R.carb?`<label class="dupla"><span>Perfil</span><div class="equipo"><button data-a="editarPerfil" data-c="carb">${esc(R.carb.name||'Definir')}</button>${disquete('carb')}</div></label>`:''}<label><span>Método</span>${sel('carb.type',OP.carbT,R.carb?.type)}</label>${campo('CO₂ desejado','carb.vols','co2',R.carb?.vols)}${campo('Temperatura','carb.temp','c',R.carb?.temp)}</div><p style="margin-bottom:0" data-calc="carb">${txtCarb(c)}</p></div>
  <div class="card"><h2>Anotações</h2>${inp('notes','area',R.notes)}</div>`;
}
const txtCarb=c=>c.carb.psi!=null?`Pressão no barril: <b>${nf(c.carb.psi,1)} psi</b> (${nf(C.psi2bar(c.carb.psi),2)} bar)`:R.carb?.rate>0?`Usar <b>${nf(c.carb.sugar,0)} g</b> de ${esc(R.carb.primer||'açúcar')} para ${nf(c.v.bottling,1)} L`:'Sem adição de açúcar';
function grafMash(P){if(!P.length)return'';const W=620,H=170,l=34,b=24;let t=0;const pts=[];P.forEach((s,i)=>{if(i)t+=+s.rise||0;pts.push([t,+s.temp,s]);t+=+s.time||0;pts.push([t,+s.temp,s])});const T=pts.map(p=>p[1]),lo=Math.floor((Math.min(...T)-6)/10)*10,hi=Math.ceil((Math.max(...T)+4)/10)*10,X=x=>l+x/(t||1)*(W-l-14),Y=y=>H-b-(y-lo)/(hi-lo||1)*(H-b-14);
  let g='';for(let y=lo;y<=hi;y+=10)g+=`<line x1="${l}" x2="${W-14}" y1="${Y(y)}" y2="${Y(y)}" stroke="var(--line)"/><text x="${l-6}" y="${Y(y)+4}" text-anchor="end">${y}°</text>`;
  return`<svg viewBox="0 0 ${W} ${H}" style="width:100%;max-width:760px" role="img" aria-label="Temperatura da mostura ao longo do tempo">${g}<polyline points="${pts.map(p=>X(p[0])+','+Y(p[1])).join(' ')}" fill="none" stroke="var(--ac)" stroke-width="2" stroke-linejoin="round"/>${P.map((s,i)=>{const[x1,y,q]=pts[i*2],x2=pts[i*2+1][0];return`<g><title>${esc(q.name)}: ${nf(y,1)} °C por ${nf(q.time,0)} min</title><rect x="${X(x1)}" y="${Y(y)-14}" width="${Math.max(10,X(x2)-X(x1))}" height="28" fill="transparent"/><circle cx="${X(x1)}" cy="${Y(y)}" r="4" fill="var(--ac)" stroke="var(--card)" stroke-width="2"/></g>`}).join('')}<text x="${l}" y="${H-6}">0 min</text><text x="${W-14}" y="${H-6}" text-anchor="end">${nf(t,0)} min</text></svg>`}
function aguaR(){const W=R.ingredients.filter(i=>i.kind==='water');const v=C.volumes(R,opt());const base=W.length?C.blendWater(W):null;const L=base?.volume||v.total;return{W,base,L,fim:base?C.addSalts(base,R.salts,L):null}}
function tMostura(c){const m=R.mash,v=c.v,a=aguaR(),ph=C.mashPh(R,a.fim,v.infusions+v.tunAdd,{...R.acid},opt()),cheio=R.equip.tunVol>0&&v.tunNeeded>R.equip.tunVol;
  return`<div class="card"><div class="bar"><h2 style="margin:0">${esc(m.name||'Mostura')}</h2>${disquete('mash')}<span class="sp"></span><button data-a="escolher" data-c="mash">Trocar Perfil</button><button data-a="etapa">+ Etapa</button></div>
  <div class="wrap"><table class="ing mos"><thead><tr><th>Etapa</th><th>Tipo</th><th>Temp. (°C)</th><th>Tempo (min)</th><th>Subida (min)</th><th>Água (L)</th><th>O que fazer</th><th></th></tr></thead><tbody>${c.mash.map((s,i)=>{const p=`mash.steps.${i}.`;return`<tr><td class="nm">${inp(p+'name','txt',s.name)}</td><td>${sel(p+'type',OP.sType,s.type)}</td><td data-r="Temp. (°C)">${inp(p+'temp','c',s.temp,'r','t')}</td><td data-r="Tempo (min)">${inp(p+'time','min',s.time,'r','t')}</td><td data-r="Subida (min)">${inp(p+'rise','min',s.rise,'r','t')}</td><td data-r="Água (L)">${s.type==='infusao'?inp(p+'water','L',s.water,'r','a'):'—'}</td><td>${s.addTemp!=null?`Adicionar <b>${nf(s.water,1)} L</b> a <b class="${s.addTemp>100?'neg':''}">${nf(s.addTemp,1)} °C</b>${s.addTemp>100?' (acima da fervura: use mais água)':''}`:s.decoction!=null?`Retirar e ferver <b>${nf(s.decoction,1)} L</b>`:`Aquecer até ${nf(s.temp,1)} °C`}</td><td><button class="x" data-a="tirarEtapa" data-i="${i}" aria-label="Remover etapa">✕</button></td></tr>`}).join('')}</tbody></table></div>${m.steps.length?'':'<p class="vazio">Escolha um perfil ou adicione uma etapa.</p>'}
  ${grafMash(c.mash)}</div>
  <div class="duas"><div class="card"><h2>Água e volume</h2><div class="kv"><span>Grãos na mostura</span><span>${nf(v.mashW,2)} kg</span><span>Água de mostura</span><span>${nf(v.infusions+v.tunAdd,1)} L</span><span>Relação água/grão</span><span>${v.mashW?nf((v.infusions+v.tunAdd)/v.mashW,2):'—'} L/kg</span><span>Água de lavagem</span><span>${nf(v.sparge,1)} L a ${nf(m.spargeTemp,0)} °C</span><span>Espaço necessário na tina</span><span class="${cheio?'neg':''}">${nf(v.tunNeeded,1)} L${R.equip.tunVol?' de '+nf(R.equip.tunVol,0):''}</span><span>Eficiência da mostura</span><span>${nf(c.mashEff,1)}%</span></div>${cheio?'<p class="neg">A mostura não cabe na tina.</p>':''}${v.excess>.05?`<p class="neg">Há ${nf(v.excess,1)} L de água a mais que o necessário. <button data-a="agua100">Corrigir</button></p>`:''}${m.biab&&v.sparge>.05?`<p>BIAB sem lavagem usa toda a água na mostura. <button data-a="agua100">Usar ${nf(v.totalMash-v.tunAdd,1)} L</button></p>`:''}</div>
  <div class="card"><h2>pH da mostura</h2><p>pH estimado: <b style="font-size:17px">${ph==null?'—':nf(ph,2)}</b> <small>estimativa; confirme com medidor</small></p><div class="campos"><label><span>Ácido</span>${sel('acid.type',OP.acid,R.acid?.type||'latico')}</label>${campo('Concentração','acid.pct','pc',R.acid?.pct??88)}<label><span>Adição</span><span class="un">${inp('acid.ml','n',R.acid?.ml??0)}<i>ml</i></span></label></div>${a.base?'':'<small>Sem água na receita: calculado com água destilada.</small>'}</div></div>
  <div class="card" style="margin-top:14px"><h2>Condições</h2>${form(F.mash.slice(1,7),m,'r').replace(/data-b="/g,'data-b="mash.').replace(/data-k="/g,'data-k="mash.')}</div>`}
function tAgua(){const a=aguaR(),I=[['Ca','ca'],['Mg','mg'],['Na','na'],['SO₄','so4'],['Cl','cl'],['HCO₃','hco3']],alvo=db.water.find(w=>w.id===R.alvoAgua);
  const lin=(n,w,cls='')=>`<tr><td>${n}</td>${I.map(([,k])=>`<td class="num ${cls}">${w?nf(w[k],0):'—'}</td>`).join('')}</tr>`;
  return`<div class="card"><div class="bar"><h2 style="margin:0">Água base</h2><span class="sp"></span><button data-a="escolher" data-c="water">+ Água</button></div>${a.W.length?a.W.map(w=>{const i=R.ingredients.indexOf(w);return`<div class="bar" style="margin-bottom:6px"><b>${esc(w.name)}</b><span class="sp"></span><span class="qtd">${inp('ingredients.'+i+'.amount','L',w.amount)}</span><button class="x" data-a="tirar" data-i="${i}" aria-label="Remover">✕</button></div>`}).join(''):'<p class="soft">Adicione sua água para calcular os minerais e melhorar a estimativa de pH.</p>'}<small>A receita usa ${nf(C.volumes(R,opt()).total,1)} L no total.</small></div>
  ${a.base?`<div class="card"><h2>Sais</h2><div class="campos">${Object.entries(C.SALTS).map(([k,s])=>`<label><span>${s.name}</span><span class="un">${inp('salts.'+k,'g',R.salts?.[k]??0)}</span></label>`).join('')}</div><div class="bar" style="margin:14px 0 0"><label style="flex:1;min-width:200px"><small>Perfil desejado</small>${sel('alvoAgua',Object.fromEntries([['','Escolha…'],...acha('water','').map(w=>[w.id,esc(w.name)])]),R.alvoAgua||'')}</label><label><input type="checkbox" data-b="semGiz" data-o="r" data-k="semGiz" ${R.semGiz?'checked':''}> Não usar carbonato de cálcio</label><button class="pri" data-a="casarAgua" ${alvo?'':'disabled'}>Calcular Sais</button></div></div>
  <div class="card wrap"><h2>Resultado (ppm)</h2><table><thead><tr><th></th>${I.map(x=>`<th class="num">${x[0]}</th>`).join('')}</tr></thead><tbody>${lin('Água base',a.base)}${lin('<b>Com sais</b>',a.fim)}${alvo?lin('Desejado: '+esc(alvo.name),alvo):''}</tbody></table><p style="margin-bottom:0">Sulfato/cloreto: <b>${a.fim.cl>0?nf(a.fim.so4/a.fim.cl,1):'—'}</b></p></div>`:''}`}
function tLev(c){const Y=R.ingredients.filter(i=>i.kind==='yeast'),o=opt(),nec=C.pitchNeeded(R,c.og,o),s=R.starter||={L:1,og:1.036,stir:false},d=R.date||hoje();
  const tem=Y.reduce((a,y)=>a+(+y.cells||0)*(+y.amount||0)*C.viability(y,d)/100,0),liq=Y.some(y=>y.form!=='seca'),st=C.starter(tem,+s.L||0,+s.og||1.036,s.stir),tot=liq?st.cells:tem,rec=C.starterSize(tem,nec.cells,+s.og||1.036,s.stir);
  if(!Y.length)return'<div class="card"><p class="vazio">Adicione uma levedura na aba Receita.</p></div>';
  return`<div class="card wrap"><h2>Leveduras</h2><table><thead><tr><th>Nome</th><th>Fabricação</th><th class="num">Viabilidade</th><th class="num">Células viáveis</th></tr></thead><tbody>${Y.map(y=>`<tr><td>${esc(y.name)}</td><td style="max-width:150px">${inp('ingredients.'+R.ingredients.indexOf(y)+'.pkgDate','date',y.pkgDate)}</td><td class="num">${nf(C.viability(y,d),0)}%</td><td class="num">${nf(y.cells*y.amount*C.viability(y,d)/100,0)} bi</td></tr>`).join('')}</tbody></table></div>
  <div class="duas"><div class="card"><h2>Inóculo</h2><div class="kv"><span>Células necessárias</span><span>${nf(nec.cells,0)} bi</span><span>Disponíveis sem starter</span><span class="${tem>=nec.cells?'pos':'neg'}">${nf(tem,0)} bi</span>${liq?`<span>Com o starter</span><span class="${tot>=nec.cells?'pos':'neg'}">${nf(tot,0)} bi</span>`:`<span>Pacotes sugeridos</span><span>${nf(Math.ceil(nec.cells/((Y[0].cells||200)*C.viability(Y[0],d)/100||1)),0)}</span>`}</div><p><small>Taxa usada: ${edit(nec.rate,2)} milhões/ml/°P</small></p></div>
  ${liq?`<div class="card"><h2>Starter</h2><div class="campos">${campo('Volume','starter.L','L',s.L)}${campo('Gravidade','starter.og','sg',s.og)}${campo('Agitador magnético','starter.stir','chk',s.stir)}</div><p style="margin-bottom:0">Extrato seco: <b>${nf(st.dme,0)} g</b><br>${rec===0?'Starter não é necessário.':rec==null?'Um starter só não basta: use mais pacotes.':`Volume recomendado: <b>${nf(rec,2)} L</b>`}</p></div>`:'<div class="card"><h2>Levedura seca</h2><p>Não precisa de starter; basta hidratar ou inocular direto, conforme o fabricante.</p></div>'}</div>`}
function tVol(c){const v=c.v,e=R.equip;return`<div class="card"><h2>Caminho da água</h2><div class="kv">${[['Água total',v.total],comMostura()&&['Água de mostura',v.infusions+v.tunAdd],comMostura()&&['Água de lavagem',v.sparge],comMostura()&&['Retida pelos grãos',-v.absorbed],['Água extra na panela',+e.topUpKettle||0],['<b>Início da fervura</b>',v.boil],['Evaporação ('+nf(v.evapPct,1)+'%)',-v.boilOff],['Fim da fervura (quente)',v.postHot],['Contração no resfriamento',-v.coolLoss],['Perda no trub/chiller',-e.trub],['Água extra no fermentador',+e.topUp||0],['<b>No fermentador</b>',v.batch],['Perda no fermentador',-e.fermLoss],['<b>Para envase</b>',v.bottling]].filter(Boolean).map(([n,x])=>`<span>${n}</span><span>${nf(x,2)} L</span>`).join('')}</div></div><div class="card"><h2>Ajustes do equipamento nesta receita</h2>${form(F.equip.slice(1,-1),R.equip,'r').replace(/data-b="/g,'data-b="equip.').replace(/data-k="/g,'data-k="equip.')}</div>`}
function tSessao(c){const m=R.measured||={},x=c.measured;R.log||=[];
  const M=(r,k,u,e)=>`<label><span>${r}</span>${inp('measured.'+k,u,m[k],'r','',e)}</label>`;
  return`<div class="card"><h2>Medições</h2><small>O valor em cinza é o estimado. Preencha o que você mediu.</small><div class="campos" style="margin-top:10px">${M('Volume pré-fervura','volBoil','L',edit(c.v.boil,2))}${M('Gravidade pré-fervura','preBoil','sg',nf(c.preBoil,3))}${M('Volume no fermentador','volFerm','L',edit(c.v.batch,2))}${M('OG','og','sg',nf(c.og,3))}${M('FG','fg','sg',nf(c.fg,3))}${M('Volume envasado','volBottle','L',edit(c.v.bottling,2))}${M('pH da mostura','mashPh','n','')}</div></div>
  <div class="card"><h2>Resultado medido</h2><div class="kv"><span>Álcool</span><span>${nf(x.abv,2)}%</span><span>Atenuação aparente</span><span>${nf(x.attApp,1)}%</span><span>Eficiência da brassagem</span><span>${m.og&&x.eff!=null?nf(x.eff,1)+'%':'informe a OG'}</span><span>Eficiência da mostura</span><span>${x.mashEff!=null?nf(x.mashEff,1)+'%':'informe volume e gravidade pré-fervura'}</span><span>Calorias (100 ml)</span><span>${nf(x.kcal100,0)} kcal</span>${m.volBottle&&c.carb.sugar!=null?`<span>Açúcar para o volume envasado</span><span>${nf(C.primingSugar(m.volBottle,R.carb.vols,R.carb.temp,R.carb.rate),0)} g</span>`:''}</div></div>
  <div class="card"><div class="bar"><h2 style="margin:0">Fermentação</h2><span class="sp"></span><button data-a="leitura">+ Leitura</button></div>${R.log.length?`<table><thead><tr><th>Data</th><th>Gravidade</th><th>Temperatura</th><th></th></tr></thead><tbody>${R.log.map((l,i)=>`<tr><td>${inp(`log.${i}.date`,'date',l.date)}</td><td>${inp(`log.${i}.sg`,'sg',l.sg)}</td><td>${inp(`log.${i}.temp`,'c',l.temp)}</td><td><button class="x" data-a="tirarLeitura" data-i="${i}" aria-label="Remover leitura">✕</button></td></tr>`).join('')}</tbody></table>`:'<p class="soft">Nenhuma leitura registrada.</p>'}</div>`}
function tFolha(c){const v=c.v,I=k=>R.ingredients.filter(i=>i.kind===k),li=a=>a.length?`<ul>${a.map(x=>`<li>${x}</li>`).join('')}</ul>`:'<p class="soft">—</p>',q=x=>x.kind==='grain'?nf(x.amount/1000,3)+' kg':x.kind==='hop'?nf(x.amount,1)+' g':edit(x.amount,2)+' '+(x.unit||'pct');
  const ferv=[...I('hop').filter(h=>['fervura','fwh'].includes(h.use)),...I('misc').filter(m=>m.use==='fervura'),...I('grain').filter(g=>g.use==='fervura'&&g.lateMin>0).map(g=>({...g,time:g.lateMin}))].sort((a,b)=>(b.use==='fwh')-(a.use==='fwh')||b.time-a.time);
  const falta=R.ingredients.filter(i=>i.kind!=='water').map(i=>{const e=db[i.kind].find(x=>x.name===i.name&&(x.supplier||x.lab||'')===(i.supplier||i.lab||'')),n=i.amount-(e?.stock||0);return n>1e-6?`${esc(i.name)}: ${q({...i,amount:n})}`:null}).filter(Boolean);
  return`<div class="card"><h1>${esc(R.name)}</h1><p>${esc(R.style?.name||'')} · ${nf(R.equip.batch,1)} L · ${dataBR(R.date)}${R.brewer?' · '+esc(R.brewer):''}<br>OG ${nf(c.og,3)} · FG ${nf(c.fg,3)} · ${nf(c.ibu,1)} IBU · ${nf(corV(c.srm),1)} ${corU()} · ${nf(c.abv,1)}% ABV</p></div>
  <div class="card"><h2>1. Preparar</h2>${li(['Água total: <b>'+nf(v.total,1)+' L</b>',...Object.entries(R.salts||{}).filter(x=>x[1]>0).map(([k,g])=>C.SALTS[k].name+': '+nf(g,1)+' g'),...I('grain').map(g=>`${q(g)} de ${esc(g.name)} — ${OP.gUse[g.use]||''}`)])}</div>
  ${comMostura()?`<div class="card"><h2>2. Mostura</h2>${li([...c.mash.map(s=>`${esc(s.name)}: ${s.addTemp!=null?`adicionar ${nf(s.water,1)} L a ${nf(s.addTemp,1)} °C; `:s.decoction!=null?`decocção de ${nf(s.decoction,1)} L; `:''}manter <b>${nf(s.temp,1)} °C por ${nf(s.time,0)} min</b>`),...I('misc').filter(m=>m.use==='mostura').map(m=>q(m)+' de '+esc(m.name)),...I('hop').filter(m=>m.use==='mostura').map(m=>q(m)+' de '+esc(m.name)),v.sparge>.05?`Lavar com ${nf(v.sparge,1)} L a ${nf(R.mash.spargeTemp,0)} °C`:'Sem lavagem'])}</div>`:''}
  <div class="card"><h2>3. Fervura — ${nf(R.equip.boilTime,0)} min</h2><p>Volume inicial ${nf(v.boil,1)} L, gravidade ${nf(c.preBoil,3)}</p>${li(ferv.map(x=>`${x.use==='fwh'?'Primeiro mosto':nf(x.time,0)+' min'}: ${q(x)} de ${esc(x.name)}`))}${I('hop').some(h=>h.use==='whirlpool')?'<h3>Whirlpool</h3>'+li(I('hop').filter(h=>h.use==='whirlpool').map(h=>`${q(h)} de ${esc(h.name)} por ${nf(h.time,0)} min a ${nf(h.wpTemp,0)} °C`)):''}</div>
  <div class="card"><h2>4. Fermentação</h2>${li([`${nf(v.batch,1)} L no fermentador`,...I('yeast').map(y=>`${q(y)} de ${esc(y.name)} (${nf(y.tempMin,0)}–${nf(y.tempMax,0)} °C)`),...(R.age?.stages||[]).map(s=>`${esc(s.name)}: ${nf(s.days,0)} dias a ${nf(s.temp,0)} °C`),...I('hop').filter(h=>h.use==='dryhop').map(h=>`Dry hop: ${q(h)} de ${esc(h.name)} por ${nf(h.dryDays,0)} dias`),...I('misc').filter(m=>['primaria','secundaria'].includes(m.use)).map(m=>q(m)+' de '+esc(m.name))])}</div>
  <div class="card"><h2>5. Envase</h2><p>${nf(v.bottling,1)} L, ${nf(R.carb?.vols,1)} volumes de CO₂. ${txtCarb(c)}</p></div>${R.notes?`<div class="card"><h2>Anotações</h2><p style="white-space:pre-wrap">${esc(R.notes)}</p></div>`:''}
  <div class="card noprint"><h2>Lista de compras</h2>${falta.length?li(falta):'<p class="pos">Tudo em estoque.</p>'}</div>`}
/* ---------- ferramentas ---------- */
const sg=v=>nf(v,3),T=[
 ['alcool','Álcool e atenuação',[['og','OG','sg',1.05],['fg','FG','sg',1.01]],o=>{const a=C.alcohol(o.og,o.fg);return[['Álcool (volume)',nf(a.abv,2)+'%'],['Álcool (peso)',nf(a.abw,2)+'%'],['Atenuação aparente',nf(a.attApp,1)+'%'],['Atenuação real',nf(a.attReal,1)+'%'],['Extrato original / real',nf(a.oe,1)+' / '+nf(a.re,1)+' °P'],['Calorias (100 ml)',nf(a.kcal100,0)+' kcal']]}],
 ['densimetro','Correção do densímetro',[['g','Leitura','sg',1.045],['t','Temperatura da amostra','c',30],['cal','Calibração','c',20]],o=>[['Gravidade corrigida',sg(C.hydrometer(o.g,o.t,o.cal))]]],
 ['refrat','Refratômetro',[['b','Leitura (°Brix)','n',12],['og','OG (se já fermentando)','sg',null],['k','Fator de correção','n',1.04]],o=>[['Mosto não fermentado',sg(C.refractometerOG(o.b,o.k||1))],['Mosto fermentando',o.og?sg(C.refractometerFG(o.b,o.og,o.k||1)):'informe a OG']]],
 ['refog','Descobrir a OG',[['b','Refratômetro (°Brix)','n',6.5],['fg','Densímetro','sg',1.012],['k','Fator de correção','n',1.04]],o=>[['OG estimada',sg(C.refractometerBackOG(o.b,o.fg,o.k||1))]]],
 ['infusao','Água de infusão',[['m','Grãos','kg',5000],['w','Água a adicionar','L',15],['t','Temperatura desejada','c',67],['g','Temperatura atual','c',22],['sw','Água já na tina','L',0],['tm','Massa da tina','kg',0],['th','Calor específico da tina','n',.12]],o=>[['Temperatura da água',nf(C.strikeTemp({grain:o.m/1000,water:o.w,target:o.t,grainT:o.g,startWater:o.sw||0,startT:o.sw>0?o.g:undefined,tunMass:(o.tm||0)/1000,tunHeat:o.th||0}),1)+' °C'],['Relação água/grão',nf((o.w+(o.sw||0))/(o.m/1000),2)+' L/kg'],['Espaço na tina',nf(o.w+(o.sw||0)+o.m/1000*.652,1)+' L']]],
 ['ajmostura','Ajustar a mostura',[['m','Grãos','kg',5000],['sw','Água na tina','L',15],['s','Temperatura atual','c',63],['t','Temperatura desejada','c',67],['a','Água disponível','c',98]],o=>[['Água a adicionar',o.a<=o.t&&o.t>o.s?'use água mais quente':nf(Math.max(0,(o.m/1000*.38+o.sw*.9995)*(o.t-o.s)/(o.a-o.t)/.9995),2)+' L']]],
 ['decoccao','Decocção',[['m','Grãos','kg',5000],['w','Água na tina','L',15],['s','Temperatura atual','c',52],['t','Temperatura desejada','c',66],['b','Temperatura de fervura','c',100]],o=>[['Volume a retirar',nf(C.decoctionVolume({grain:o.m/1000,water:o.w,target:o.t,startT:o.s,boilT:o.b}),1)+' L']]],
 ['diluicao','Diluição e mistura',[['v1','Volume 1','L',20],['g1','Gravidade 1','sg',1.06],['v2','Volume 2','L',5],['g2','Gravidade 2 (água = 1)','sg',1]],o=>{const d=C.dilute(o.v1,o.g1,o.v2,o.g2||1);return[['Volume final',nf(d.vol,1)+' L'],['Gravidade final',sg(d.sg)]]}],
 ['ajgrav','Ajustar gravidade',[['v','Volume','L',20],['g','Gravidade atual','sg',1.045],['t','Gravidade desejada','sg',1.05],['y','Rendimento do extrato','pc',95]],o=>{const a=C.adjustGravity(o.v,o.g,o.t,o.y);return[a.extract>0?['Extrato a adicionar',nf(a.extract,0)+' g']:['Água a adicionar',nf(a.water,1)+' L']]}],
 ['evap','Evaporação',[['v','Volume inicial','L',25],['g','Gravidade inicial','sg',1.045],['e','Evaporação por hora','pc',10],['m','Tempo','min',60],['c','Contração','pc',4]],o=>{const b=C.boilOffTool(o.v,o.g,o.e,o.m,o.c);return[['Evaporado',nf(b.off,1)+' L'],['Volume quente',nf(b.hot,1)+' L'],['Volume frio',nf(b.cold,1)+' L'],['Gravidade final (quente)',sg(b.sg)]]}],
 ['carb','Carbonatação',[['v','Volume de cerveja','L',19],['c','CO₂ desejado','co2',2.4],['t','Temperatura','c',20]],o=>[['Açúcar comum',nf(C.primingSugar(o.v,o.c,o.t,109.9),0)+' g'],['Dextrose',nf(C.primingSugar(o.v,o.c,o.t),0)+' g'],['Extrato seco',nf(C.primingSugar(o.v,o.c,o.t,65),0)+' g'],['Pressão no barril',nf(C.kegPsi(o.c,o.t),1)+' psi / '+nf(C.psi2bar(C.kegPsi(o.c,o.t)),2)+' bar']]],
 ['lupulo','Envelhecimento do lúpulo',[['a','Alfa original','pc',12],['h','Perda em 6 meses (HSI)','pc',35],['d','Idade','d',180],['t','Temperatura','c',4],['s','Oxigênio: 1 aberto · 0,75 plástico · 0,5 vácuo','n',.5]],o=>[['Alfa atual',nf(C.hopAge(o.a,o.h,o.d,o.t,o.s),1)+'%']]],
 ['ph','Correção de pH da mostura',[['p','pH medido','n',5.6],['t','pH desejado','n',5.3],['m','Grãos','kg',5000],['w','Água','L',15],['c','Ácido lático','pc',88],['f','Ácido fosfórico','pc',85]],o=>[['Ácido lático',nf(C.acidForPh({ph:o.p,target:o.t,grain:o.m/1000,water:o.w,type:'latico',pct:o.c}),1)+' ml'],['ou ácido fosfórico',nf(C.acidForPh({ph:o.p,target:o.t,grain:o.m/1000,water:o.w,type:'fosforico',pct:o.f}),1)+' ml']]],
 ['lavagem','Acidificar a lavagem',[['p','pH da água','n',7.5],['t','pH desejado','n',5.6],['h','Bicarbonato','ppm',80],['w','Volume','L',15],['c','Ácido lático','pc',88]],o=>[['Ácido lático',nf(C.spargeAcid({ph:o.p,target:o.t,hco3:o.h,water:o.w,type:'latico',pct:o.c}),1)+' ml']]],
 ['peso','Peso para volume',[['k','Peso total','kg',25000],['e','Peso do recipiente','kg',5000],['g','Gravidade','sg',1.01]],o=>[['Volume',nf(C.weightVolume(o.k/1000,o.e/1000,o.g),2)+' L']]],
 ['conv','Conversões',[['v','Valor','n',1]],o=>{const v=o.v;return[['Galões → L',nf(v*C.GAL,3)],['L → galões',nf(v/C.GAL,3)],['Libras → kg',nf(v*.45359237,3)],['Onças → g',nf(v*C.OZ,2)],['°F → °C',nf(C.f2c(v),1)],['°C → °F',nf(C.c2f(v),1)],['°P → SG',sg(C.plato2sg(v))],['SRM → EBC',nf(v*1.97,1)],['psi → bar',nf(C.psi2bar(v),3)]]}],
];
const resF=t=>{const o=ferr[t[0]],falta=t[2].some(f=>f[3]!=null&&!Number.isFinite(o[f[0]]));if(falta)return'<span class="soft">Preencha os campos</span>';return`<div class="kv">${t[3](o).map(([a,b])=>`<span>${a}</span><span>${b}</span>`).join('')}</div>`};
function vFerr(){for(const t of T)ferr[t[0]]??=Object.fromEntries(t[2].map(f=>[f[0],f[3]]));return`<div class="bar"><h1>Ferramentas</h1></div><div class="fer">${T.map(t=>`<div class="card"><h2>${t[1]}</h2>${form(t[2].map(([k,n,u])=>[k,n,u]),ferr[t[0]],'t').replace(/data-b="/g,`data-b="${t[0]}.`).replace(/data-k="/g,`data-k="${t[0]}.`)}<div class="res" data-res="${t[0]}">${resF(t)}</div></div>`).join('')}</div>`}
function vItem(d){const k=d.c,novo=!d.orig;
  return`<div class="bar fixa"><h1>${esc(titulo(d))}</h1><span class="sp"></span>${novo?'':'<button class="perigo" data-a="excluirItem">Excluir</button>'}${bSalvar()}</div><div class="card">${form(F[k],d.obj,'i')}${k==='mash'?etapas(d.obj,'i'):''}</div>`}
function vOpc(){const o={...opt(),...aqui().obj},x={...C.DEFAULTS,...aqui().obj,cor:aqui().obj.cor||'srm'};
  return`<div class="bar fixa"><h1>Opções</h1><span class="sp"></span>${bSalvar()}</div><div class="card"><h2>Geral</h2>${form([['brewer','Seu nome (novas receitas)','txt','dupla'],['cor','Unidade de cor','cor'],['formula','Fórmula de amargor','formula']],x,'opts')}</div>
  <div class="card"><h2>Lúpulo</h2>${form([['pellet','Ajuste para pellet','pc'],['plug','Ajuste para plug','pc'],['leaf','Ajuste para flor','pc'],['fwh','Primeiro mosto','pc'],['mashHop','Na mostura','pc']],x,'opts')}</div>
  <div class="card"><h2>Mostura e fermentação</h2>${form([['steepEff','Aproveitamento em infusão','pc'],['absorb','Absorção dos grãos (L/kg)','n'],['absorbBiab','Absorção em BIAB (L/kg)','n'],['maltHeat','Calor específico do malte','n'],['grainVol','Volume dos grãos (L/kg)','n'],['pitchAle','Inóculo ale (mi/ml/°P)','n'],['pitchLager','Inóculo lager (mi/ml/°P)','n'],['fgAdjust','Ajustar a FG pela temperatura de mostura','chk','dupla']],x,'opts')}<p><button data-a="padroes">Restaurar Valores Padrão</button></p></div>
  <div class="card"><h2>Dados</h2><p>${D.disponivel?'Tudo fica na pasta <code>dados</code> do programa, neste computador.':'Tudo fica só neste aparelho. Se você apagar o app da Tela de Início ou os dados do site, as receitas vão junto: guarde uma cópia de vez em quando.'}</p><div class="bar" style="margin:0"><button data-a="salvarCopia">Salvar Cópia de Tudo</button><label class="btn">Abrir Arquivo .bsmx ou .json<input type="file" id="arq"${D.disponivel?' accept=".bsmx,.json"':''} hidden></label>${D.disponivel?`<button data-a="importar" ${db.temBeerSmith?'':'disabled'}>Importar do BeerSmith 3</button>`:''}</div></div>`}
/* ---------- janelas ---------- */
let foco;
function modal(tit,corpo,ok,extra=''){foco??=document.activeElement?.dataset?.k;$('#modal').innerHTML=`<div class="dlg" role="dialog" aria-modal="true" aria-label="${esc(tit)}"><header><h2 style="margin:0">${esc(tit)}</h2><button class="x" data-a="fechar" aria-label="Fechar">✕</button></header><div class="corpo">${corpo}</div><footer>${extra}<button data-a="fechar">${ok?'Cancelar':'Fechar'}</button>${ok?`<button class="pri" data-a="ok">${ok}</button>`:''}</footer></div>`;setTimeout(()=>$('#modal input,#modal .pri')?.focus())}
const fechar=()=>{$('#modal').innerHTML='';mctx=null;foco=undefined};
const PER={equip:1,mash:1,style:1,carb:1,age:1};
function escolher(k){mctx={k,q:''};modal(PER[k]?'Escolher '+({equip:'Equipamento',mash:'Perfil de Mostura',style:'Estilo',carb:'Carbonatação'}[k]):'Adicionar '+icon[k],`<input type="search" id="mbusca" placeholder="Buscar" aria-label="Buscar"><div id="mlista" class="wrap" style="margin-top:10px">${mLista()}</div>`,'')}
const mLista=()=>{const L=acha(mctx.k,mctx.q);return L.length?tab2(mctx.k,L.slice(0,120),'pegar')+(L.length>120?'<p class="soft">Refine a busca para ver mais.</p>':''):'<p class="vazio">Nada encontrado.</p>'};
const etapas=(o,q='m')=>`<h3 style="margin-top:14px">Etapas</h3>${o.steps.map((s,i)=>`<div class="bar etapa">${inp(`steps.${i}.name`,'txt',s.name,q)}${sel(`steps.${i}.type`,OP.sType,s.type,q)}${['temp:c','time:min','water:L'].map(x=>x.split(':')).map(([a,u])=>inp(`steps.${i}.${a}`,u,s[a],q)).join('')}<button class="x" data-a="mTiraEtapa" data-i="${i}" aria-label="Remover etapa">✕</button></div>`).join('')}<button data-a="mEtapa">+ Etapa</button>`;
function editor(k,o,salva,exc,bt='Salvar'){mctx={k,o,salva};const c=()=>form(F[k],o,'m')+(k==='mash'?etapas(o):'');mctx.re=()=>{$('#modal .corpo').innerHTML=c()};modal(o.name||'Novo item',c(),bt,exc?'<button class="x" data-a="mExcluir" style="margin-right:auto">Excluir</button>':'');mctx.exc=exc}
const pergunta=(t,txt,ok,fn)=>{mctx={fn};modal(t,`<p>${txt}</p>`,ok)};
/* ---------- alterações ---------- */
const marca=()=>{undo.push(JSON.stringify(R));if(undo.length>60)undo.shift()};
// Em receitas novas a água de mostura acompanha os grãos (3 L/kg) até você definir outra quantidade
const aguaAuto=()=>{if(!R?.aguaAuto)return;const v=C.volumes(R,opt()),s=(R.mash?.steps||[]).filter(s=>s.type==='infusao');if(v.mashW>0&&s.length===1)s[0].water=Math.round(Math.max(0,Math.min(R.mash.biab?1e9:R.razaoAgua>0?v.mashW*R.razaoAgua-v.tunAdd:v.mashW*3,v.totalMash-v.tunAdd))*(R.razaoAgua>0?100:10))/(R.razaoAgua>0?100:10)};
const mudou=()=>{R=aqui().obj;aguaAuto();notaAgua();desenhar()};
const muda=f=>{marca();f();mudou()};
const troca=n=>{aqui().obj=n};
/* ---------- Água de Brassagem ---------- */
function aguaBrassagem(){
  const de=C.brewWaterInputs(R,opt()),o={...de},m=comMostura();if(m&&!(o.razao>0))o.razao=3;
  const F1=[['envase','Cerveja para envasar','L'],m&&['razao','Razão água/malte (L/kg)','n'],m&&['absorcao','Absorção do malte (L/kg)','n'],['contracao','Contração no resfriamento','pc'],R.equip.boilTime>0&&['evaporacao','Evaporação total','L'],['trubQuente','Trub quente (fica na panela)','L'],['trubFrio','Trub frio e lama (fermentador)','L']].filter(Boolean);
  mctx={agua:1,o,de,F1,ok(){const e=erroAgua(o,F1);if(e)return toast(e);const q=C.applyBrewWater(R,o,de,opt());q.notes=poeNota(q.notes,q);marca();troca(q);fechar();mudou();toast('Água aplicada. Clique em Salvar para gravar')}};
  modal('Água de Brassagem',`${m?`<p>Malte na mostura: <b>${nf(de.malte,2)} kg</b>${de.malte>0?'':'. Adicione os maltes à receita para calcular a mostura e a lavagem.'}</p>`:''}<div class="campos">${F1.map(([k,r,u])=>campo(r,k,u,o[k],'m')).join('')}</div><div id="aguaRes" class="res" aria-live="polite">${resAgua()}</div>`,'Aplicar na Receita');
}
const erroAgua=(o,F1)=>{const x=F1.find(([k])=>!(Number.isFinite(o[k])&&o[k]>=0));return x?'Preencha: '+x[1]:o.contracao>=50?'A contração deve ser menor que 50%':''};
function resAgua(){
  const{o,de,F1}=mctx,er=erroAgua(o,F1);if(er)return`<p class="neg">${er}</p>`;
  const q=C.applyBrewWater(R,o,de,opt()),v=C.volumes(q,opt()),e=q.equip,m=v.mashW>0,ex=(+e.topUp||0)+(+e.topUpKettle||0);
  const L=x=>nf(x,1)+' L',g=(n,x)=>`<div><small>${n}</small><b>${L(x)}</b></div>`;
  const av=[m&&!q.mash.biab&&o.razao*v.mashW>v.totalMash+.05&&'Com essa razão, a água de mostura passaria do total. Limitei ao total, sem lavagem.',m&&v.excess>.05&&`Há ${L(v.excess)} de água a mais na mostura do que a receita precisa.`,+e.tunVol>0&&v.tunNeeded>+e.tunVol&&`A mostura ocupa ${L(v.tunNeeded)}, mais que a tina (${L(+e.tunVol)}).`,ex>0&&`O total inclui ${L(ex)} de água extra na panela ou no fermentador.`,Math.abs(e.batch-R.equip.batch)>.005&&`O volume no fermentador passa de ${L(R.equip.batch)} para ${L(e.batch)}. OG e IBU mudam, pois os ingredientes continuam iguais.`].filter(Boolean);
  return`<div class="agua3">${m?g('Água de mostura',v.infusions+v.tunAdd)+g('Água de lavagem',v.sparge):''}${g('Água total',v.total)}</div>${av.map(a=>`<p class="soft">${a}</p>`).join('')}`;
}
/* resultado nas anotações: um bloco marcado, refeito a cada gravação enquanto existir */
const NOTA=/=== Água de Brassagem ===[\s\S]*?={10,}/;
function blocoAgua(r){
  const v=C.volumes(r,opt()),i=C.brewWaterInputs(r,opt()),m=v.mashW>0,L=(n,x,u='L')=>`${n}: ${nf(x,2)} ${u}`;
  return['=== Água de Brassagem ===',m&&L('Água de mostura',v.infusions+v.tunAdd),m&&L('Água de lavagem',v.sparge),L('Água total',v.total),'',L('Cerveja para envasar',i.envase),m&&L('Malte na mostura',i.malte,'kg'),m&&L('Razão água/malte',i.razao,'L/kg'),m&&L('Absorção pelo malte',v.absorbed),L('Contração no resfriamento',v.coolLoss),L('Evaporação',i.evaporacao),L('Trub quente',i.trubQuente),L('Trub frio e lama',i.trubFrio),'='.repeat(25)].filter(x=>x!==false).join('\n');
}
const poeNota=(t,r)=>{t=t||'';return NOTA.test(t)?t.replace(NOTA,()=>blocoAgua(r)):(t.trimEnd()?t.trimEnd()+'\n\n':'')+blocoAgua(r)};
const notaAgua=()=>{if(R&&NOTA.test(R.notes||''))R.notes=poeNota(R.notes,R)};
// última receita criada: pelo momento da criação; as antigas e importadas não têm esse registro e valem pela data (no mesmo dia, a de baixo na lista gravada)
const ultimaCriada=()=>db.recipes.reduce((u,r)=>!u||(r.criada||0)>(u.criada||0)||(r.criada||0)===(u.criada||0)&&(r.date||'')>=(u.date||'')?r:u,null);
/* Perfis da receita x cadastros: '' = não está na lista, 'igual' ou 'difere' */
const PERF={equip:['equipamento','lista de equipamentos'],mash:['perfil de mostura','lista de mosturas'],carb:['perfil de carbonatação','lista de carbonatação']};
const mesmoNome=(a,b)=>(a||'').trim().toLowerCase()===(b||'').trim().toLowerCase();
// valor de um campo como aparece para a pessoa
const mostra=(v,u)=>u==='chk'?(v?'Sim':'Não'):OP[u]?OP[u][v]||v||'—':U[u]?((edit(U[u][0](+v||0),2)||'0')+' '+(U[u][3]||'')).trim():u==='area'?(v?.trim()?'texto':'vazio'):v?.trim()||'—';
// a água das etapas fica de fora: ela acompanha os grãos de cada receita
const etapaTxt=s=>s?`${s.name||'Etapa'}: ${OP.sType[s.type]||s.type}, ${mostra(s.temp,'c')}, ${mostra(s.time,'min')}, subida ${mostra(s.rise,'min')}`:'—';
// diferenças entre o da lista (a) e o da receita (b): [campo, na lista, na receita]
function difPerfil(k,a,b){
  const D1=F[k].filter(([c,,u])=>{if(c==='name')return false;const x=a[c],y=b[c];return u==='chk'?!!x!==!!y:U[u]?Math.abs((+x||0)-(+y||0))>.005:String(x||'').trim()!==String(y||'').trim()}).map(([c,r,u])=>[r,mostra(a[c],u),mostra(b[c],u)]);
  if(k==='mash')for(let i=0;i<Math.max(a.steps.length,b.steps.length);i++){const x=etapaTxt(a.steps[i]),y=etapaTxt(b.steps[i]);if(x!==y)D1.push([`Etapa ${i+1}`,x,y])}
  return D1}
function naLista(k){const e=R[k]||{},L=db[k].filter(x=>mesmoNome(x.name,e.name)),i=L.find(x=>!difPerfil(k,x,e).length);return i?['igual',i]:L.length?['difere',L[0]]:['']}
function disquete(k){
  if(!R[k])return'';const s=naLista(k)[0],[n,l]=PERF[k],t=s==='igual'?`Já está na ${l}`:s?`Na lista, este ${n} tem outros valores. Clique para atualizar ou salvar com outro nome`:`Não está na ${l}. Clique para salvar`;
  return`<button type="button" class="disquete ${s||'falta'}" data-a="salvarPerfil" data-c="${k}" data-k="salvarPerfil.${k}" title="${t}" aria-label="${t}"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 2.5h11l3.5 3.5v11a.5.5 0 0 1-.5.5H3a.5.5 0 0 1-.5-.5V3a.5.5 0 0 1 .5-.5z"/><path d="M6 2.5v5h7v-5M5.5 17.5v-6.5h9v6.5"/></svg></button>`}
function guardaPerfil(k,id){
  const x={...clone(R[k]),id:id||uid()};delete x.seed;if(k==='carb')delete x.vols; // o CO₂ desejado é da receita
  db[k]=id?db[k].map(i=>i.id===id?x:i):[...db[k],x];
  const g=guias.find(d=>d.c===k&&d.id===id);if(g){g.obj=clone(x);g.orig=JSON.stringify(g.obj)}
  salvar(k);desenhar();toast(`“${x.name}” ${id?'atualizado':'salvo'} na ${PERF[k][1]}`)}
const perfilNovoNome=(k,ini)=>pedeNome('Salvar '+{equip:'Equipamento',mash:'Perfil de Mostura',carb:'Perfil de Carbonatação'}[k],'Salvar',ini,v=>{
  if(db[k].some(x=>mesmoNome(x.name,v))){toast(`Já existe um ${PERF[k][0]} com esse nome`);return perfilNovoNome(k,v)}
  if(v!==R[k].name)muda(()=>{R[k].name=v});guardaPerfil(k)},k==='equip'?'Nome do equipamento':'Nome do perfil',{equip:'Ex.: Panela 45 litros',mash:'Ex.: Infusão simples 67 °C',carb:'Ex.: Açúcar na garrafa'}[k]);
function salvarPerfil({c:k}){
  const e=R[k],[s,x]=naLista(k);if(!e.name?.trim())return perfilNovoNome(k,'');
  if(s==='igual')return toast(`Este ${PERF[k][0]} já está na lista`);if(!s)return guardaPerfil(k);
  mctx={ok(){if(sujo(guias.find(d=>d.c===k&&d.id===x.id)))return toast(`Esse ${PERF[k][0]} tem alterações não salvas em outra guia`);fechar();guardaPerfil(k,x.id)},outro(){fechar();perfilNovoNome(k,e.name.trim()+' 2')}};
  modal(`${PERF[k][0][0].toUpperCase()+PERF[k][0].slice(1)} já existe`,`<p>“${esc(x.name)}” está na lista com outros valores. Atualizar não muda as receitas já feitas.</p><table><thead><tr><th>Campo</th><th>Na lista</th><th>Nesta receita</th></tr></thead><tbody>${difPerfil(k,x,e).map(l=>`<tr>${l.map(t=>`<td>${esc(t)}</td>`).join('')}</tr>`).join('')}</tbody></table>`,'Atualizar na Lista','<button data-a="perfilOutro" style="margin-right:auto">Salvar com Outro Nome</button>');
}
function pedeNome(tit,ok,ini,fn,rot='Nome da receita',ex='Ex.: IPA de verão',mais=''){
  mctx={ok(){const v=$('#nomeRec').value.replace(/\s+/g,' ').trim();if(!v){toast(rot==='Nome da receita'?'Dê um nome à receita':'Dê um nome');return $('#nomeRec').focus()}const est=$('#estRec')?.value;if(est===''){toast('Escolha um estilo');return $('#estBusca').focus()}fechar();fn(v,est)}};
  modal(tit,`<label class="f"><span>${rot}</span><input id="nomeRec" maxlength="120" value="${esc(ini)}" placeholder="${ex}"></label>${mais}`,ok);
}
const estiloPadrao=()=>db.style.find(s=>/American Pale Ale/i.test(s.name))||db.style[0];
const semAcento=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const campoEstilo=()=>estiloPadrao()?`<div class="f" style="margin-top:12px"><label for="estBusca">Estilo: <b id="estNome"></b></label><input id="estBusca" autocomplete="off" placeholder="Digite para buscar, ex.: IPA" aria-controls="estLista"><input type="hidden" id="estRec"><div id="estLista" role="listbox" aria-label="Estilos"></div></div>`:'';
// mostra só os estilos cujo nome contém o que foi digitado (ou o código, quando começa por número)
function listaEstilos(){
  const e=$('#estLista');if(!e)return;const q=semAcento($('#estBusca').value).trim().split(/\s+/),g={},cod=/^\d/.test(q[0]);
  const L=db.style.filter(x=>{const n=semAcento(x.name);return q.every(p=>n.includes(p))||cod&&q.length===1&&semAcento(x.code).startsWith(q[0])}).sort(porNome);
  for(const x of L)(g[x.guide||'Outros']??=[]).push(x);
  const O=Object.keys(g).sort(),s=$('#estRec').value;
  e.innerHTML=O.map(k=>`<h4>${esc(k)}</h4>`+g[k].map(x=>`<div role="option" data-a="pegaEstilo" data-id="${esc(x.id)}">${esc(x.name)}${x.code?` <small>${esc(x.code)}</small>`:''}</div>`).join('')).join('')||'<p class="vazio">Nenhum estilo com esse nome.</p>';
  marcaEstilo(L.some(x=>x.id===s)?s:!L.length?'':q[0]?g[O[0]][0].id:estiloPadrao().id)}
function marcaEstilo(id){
  $('#estRec').value=id;const x=db.style.find(x=>x.id===id);$('#estNome').textContent=x?x.name+(x.code?` (${x.code})`:''):'nenhum';
  for(const o of document.querySelectorAll('#estLista [role=option]')){const s=o.dataset.id===id;o.setAttribute('aria-selected',s);if(s)o.scrollIntoView({block:'nearest'})}}
function novaReceita(nome,est){const st=db.style.find(s=>s.id===est)||estiloPadrao(),e=ultimaCriada()?.equip||db.equip[0],r={id:uid(),criada:Date.now(),name:nome,brewer:db.opts.brewer||'',date:hoje(),folder:abaR||'',type:'grao',style:clone(st||{}),equip:clone(e||{batch:20,boilTime:60,eff:70}),mash:clone(db.mash.find(m=>/67|Medium Body, No/i.test(m.name))||db.mash[0]||{name:'',steps:[]}),ingredients:[],carb:{...clone(db.carb[0]||{type:'priming',temp:20,rate:100}),vols:2.4},age:clone(db.age[0]||{stages:[]}),measured:{},log:[],notes:'',aguaAuto:true};abre('receita/'+r.id,r);location.hash='receita/'+r.id}
async function importar(){if(guias.some(sujo))return toast('Salve ou feche as guias com alterações antes de importar');try{await gravarJa();const x=await D.importarBeerSmith(db),n=Object.values(x).reduce((a,b)=>a+b,0);db.opts.importado=true;salvar('opts');desenhar();toast(n?`${n} itens importados, incluindo ${x.recipes||0} receitas`:'Nada novo para importar')}catch(e){toast('Falha ao importar: '+e.message)}}
function ajustar(t){const c=C.recalc(R,opt());mctx={o:{v:t==='og'?c.og:c.ibu},ok(){const v=mctx.o.v;if(!(t==='og'?v>1&&v<1.3:v>=0&&v<500))return toast('Valor inválido');if(!(t==='og'?c.og>1:c.ibu>0))return toast(t==='og'?'Adicione fermentáveis primeiro':'Adicione lúpulos primeiro');if(t==='ibu'&&v===0)return toast('Informe um valor maior que zero');marca();troca(t==='og'?C.adjustOG(R,v,opt()):C.adjustIBU(R,v,opt()));fechar();mudou()}};modal(t==='og'?'Ajustar OG':'Ajustar Amargor',`<p>As quantidades de ${t==='og'?'fermentáveis':'lúpulo (exceto dry hop)'} serão ajustadas na mesma proporção.</p><div class="campos">${campo(t==='og'?'OG desejada':'IBU desejado','v',t==='og'?'sg':'n',mctx.o.v,'m')}</div>`,'Ajustar')}
// entrega um arquivo: no iPhone abre a folha de compartilhar (Arquivos, AirDrop, e-mail); no computador, baixa
function entrega(nome,x){
  const n=nome.replace(/[\\/:*?"<>|]/g,'_')+'.json',arq=new File([JSON.stringify(x,null,1)],n,{type:'application/json'});
  if(!D.disponivel&&matchMedia('(pointer:coarse)').matches&&navigator.canShare?.({files:[arq]})){navigator.share({files:[arq]}).catch(e=>{if(e.name!=='AbortError')toast('Não consegui compartilhar: '+e.message)});return}
  const a=document.createElement('a');a.href=URL.createObjectURL(arq);a.download=n;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5e3)}
function trazCopia(x){
  if(guias.some(sujo))return toast('Salve ou feche as guias com alterações antes');
  pergunta('Trazer Tudo do Arquivo',`O arquivo tem <b>${x.recipes.length} receitas</b> e os cadastros. Ele vai <b>substituir</b> tudo o que está aqui (${db.recipes.length} receitas).`,'Substituir Tudo',async()=>{
    try{await gravarJa();await D.restaurar(db,x);guias=guias.filter(d=>d.c==='opts');guias.forEach(d=>{d.obj=clone(db.opts);d.orig=JSON.stringify(d.obj)});abaR=null;selR.clear();desenhar();toast(`${db.recipes.length} receitas trazidas`)}catch(e){toast('Não consegui gravar: '+e.message)}})}
const A={
 nova(){pedeNome('Nova Receita','Criar','',novaReceita,undefined,undefined,campoEstilo());listaEstilos()},pegaEstilo(d){marcaEstilo(d.id);$('#estBusca').focus()},abrir:(d)=>location.hash='receita/'+d.id,importar,naoImportar(){db.opts.importado=true;salvar('opts');desenhar()},
 renomearRec(d){
  const id=d.id||[...selR][0],r=db.recipes.find(x=>x.id===id);if(!r)return;
  pedeNome('Renomear Receita','Renomear',r.name,v=>{selR.clear();if(v===r.name)return desenhar();r.name=v;salvar('recipes');desenhar();toast('Receita renomeada')});
 },
 duplicar(d){const r=clone(db.recipes.find(x=>x.id===d.id));r.id=uid();r.criada=Date.now();r.name+=' (cópia)';r.date=hoje();r.measured={};r.log=[];db.recipes.push(r);salvar('recipes');desenhar();toast('Receita duplicada')},
 excluir(d){const r=db.recipes.find(x=>x.id===d.id);pergunta('Excluir Receita',`Excluir “${esc(r.name)}”? Não dá para desfazer.`,'Excluir',()=>{selR.delete(d.id);db.recipes=db.recipes.filter(x=>x.id!==d.id);salvar('recipes');desenhar()})},
 aguaBrassagem,abaRec(d){abaR=d.v??null;selR.clear();desenhar()},novaAba(){criaAba([])},
 selRec(d){selR.has(d.id)?selR.delete(d.id):selR.add(d.id);desenhar()},limparSel(){selR.clear();desenhar()},
 selTudo(){const L=achaRec().filter(r=>abaR===null||abaDe(r)===abaR),t=L.every(r=>selR.has(r.id));L.forEach(r=>t?selR.delete(r.id):selR.add(r.id));desenhar()},
 excluirSel(){
  const L=db.recipes.filter(r=>selR.has(r.id)).sort(porNome),n=L.length;if(!n)return;
  const nomes=L.slice(0,8).map(r=>esc(r.name)).join('<br>')+(n>8?`<br>e mais ${n-8}`:'');
  pergunta(n>1?`Excluir ${n} Receitas`:'Excluir Receita',`${n===db.recipes.length?'<b>São todas as suas receitas.</b> ':''}Não dá para desfazer.<br><br>${nomes}`,n>1?`Excluir ${n} Receitas`:'Excluir',()=>{const ids=new Set(L.map(r=>r.id));db.recipes=db.recipes.filter(r=>!ids.has(r.id));selR.clear();salvar('recipes');desenhar();toast(n>1?`${n} receitas excluídas`:'Receita excluída')})},
 moverRec(d){movendo=d.id?[d.id]:[...selR];const at=movendo.length===1?abaDe(db.recipes.find(r=>r.id===movendo[0])):null;modal(movendo.length>1?`Mover ${movendo.length} Receitas`:'Mover Receita',`<p>Escolha a aba de destino:</p><div class="destinos">${[...abas(),''].map(a=>`<button data-a="moverPara" data-v="${esc(a)}"${a===at?' disabled':''}>${esc(a||'Sem Aba')}${a===at?' (atual)':''}</button>`).join('')}<button data-a="moverNova">+ Nova Aba…</button></div>`,'')},
 moverPara(d){fechar();moveRec(movendo,d.v)},moverNova(){fechar();criaAba(movendo)},
 renomearAba(){const de=abaR;pedeAba('Renomear Aba','Renomear',de,v=>{db.opts.abas=abas().map(a=>a===de?v:a);db.recipes.forEach(r=>{if(abaDe(r)===de)r.folder=v});abaR=v;salvar('opts');salvar('recipes');desenhar()})},
 excluirAba(){const de=abaR,n=db.recipes.filter(r=>abaDe(r)===de).length;pergunta('Excluir Aba',`Excluir a aba “${esc(de)}”? ${n?`${n>1?`As ${n} receitas dela não são apagadas: vão`:'A receita dela não é apagada: vai'} para “Sem Aba”.`:'Ela está vazia.'}`,'Excluir Aba',()=>{db.opts.abas=abas().filter(a=>a!==de);db.recipes.forEach(r=>{if(abaDe(r)===de)r.folder=''});abaR=null;salvar('opts');salvar('recipes');desenhar()})},
 aba(d){tab=d.t;desenhar()},desfazer(){const u=undo.pop();if(u){troca(JSON.parse(u));mudou()}},imprimir(){tab='folha';desenhar();setTimeout(()=>print(),50)},
 exportar(){entrega(R.name,{cervejaria:1,recipes:[R]})},
 async salvarCopia(){if(guias.some(sujo))return toast('Salve ou feche as guias com alterações antes');entrega('Red Beard Beer '+hoje(),D.copia(db))},menu(){document.body.classList.toggle('menu')},
 escalar(){escolher('equip')},escolher:d=>escolher(d.c),fechar,ajustar:d=>ajustar(d.t),
 ok(){if(mctx.ok)return mctx.ok();if(mctx.fn){const f=mctx.fn;fechar();return f()}const{o,salva}=mctx;if(!String(o.name||'').trim())return toast('Dê um nome');fechar();salva(o)},
 pegar(d){const k=d.c,x=clone(db[k].find(i=>i.id===d.id));delete x.seed;
  if(k==='equip'){fechar();const c=C.scaleRecipe(R,x,opt());marca();troca(c);mudou();toast('Receita ajustada ao novo equipamento');return}
  if(PER[k]){fechar();return muda(()=>{R[k]=k==='carb'?{...x,vols:R.carb?.vols??2.4}:x;if(k==='mash'&&!x.steps.some(s=>s.type==='infusao'&&s.water>0)&&x.steps[0]){x.steps[0].type='infusao';x.steps[0].water=Math.round(C.volumes(R,opt()).mashW*30)/10}else if(k==='mash'){const w=C.volumes(R,opt()).mashW;const t=x.steps.filter(s=>s.type==='infusao').reduce((a,s)=>a+(s.water||0),0);if(w>0&&t>0){const alvo=x.biab?C.volumes(R,opt()).totalMash:w*3;x.steps.forEach(s=>{if(s.type==='infusao')s.water=Math.round(s.water*alvo/t*10)/10})}}})}
  x.id=uid();x.stock=0;if(k==='grain')x.amount=1000;if(k==='hop'&&!(x.amount>=1))x.amount=20;if(k==='hop'&&!x.time)x.time=x.use==='whirlpool'?15:60;if(k==='yeast'){x.amount=1;x.pkgDate=R.date}if(k==='water')x.amount=Math.round(C.volumes(R,opt()).total*10)/10||x.amount;
  if(k==='grain'&&R.type==='extrato'&&x.use==='mostura')x.use='infusao';if(k==='grain'&&R.type!=='extrato'&&(x.type==='grao'))x.use='mostura';
  marca();R.ingredients.push(x);mudou();toast(x.name+' adicionado')},
 tirar(d){muda(()=>R.ingredients.splice(+d.i,1))},editarIng(d){const i=+d.i,x=R.ingredients[i];editor(x.kind,clone(x),o=>muda(()=>R.ingredients[i]=o),null,'Aplicar')},
 editarPerfil(d){editor(d.c,clone(R[d.c]),o=>muda(()=>R[d.c]=o),null,'Aplicar')},
 novoItem(d){const b={grain:{kind:'grain',type:'grao',use:'mostura',yield:78,color:3,amount:1000},hop:{kind:'hop',type:'ambos',form:'pellet',use:'fervura',alpha:8,hsi:35,amount:20,time:60,wpTemp:90},yeast:{kind:'yeast',type:'ale',form:'seca',amount:1,cells:200,attMin:75,attMax:80,tempMin:18,tempMax:22},misc:{kind:'misc',type:'outro',use:'fervura',unit:'g',amount:1,time:10,timeUnit:'min'},water:{kind:'water',ph:7,amount:30,ca:0,mg:0,na:0,so4:0,cl:0,hco3:0},equip:{batch:20,eff:70,boilTime:60,boilOff:3,trub:2,coolPct:4,fermLoss:1,topUp:0,topUpKettle:0,hopUtil:100,altitude:0,wpTime:0,wpCarry:true,tunVol:36,tunMass:4000,tunHeat:.12,deadspace:0,tunAddition:0,calcBoil:true},mash:{grainTemp:22,tunTemp:22,spargeTemp:76,deadWater:0,adjEquip:true,steps:[{name:'Sacarificação',type:'infusao',temp:67,time:60,rise:10,water:15}]},carb:{type:'priming',temp:20,rate:100,primer:'Açúcar'}}[d.c];const x={...clone(b),id:uid(),name:''},r='item/'+d.c+'/'+x.id;abre(r,x);location.hash=r;setTimeout(()=>$('#main [data-b=name]')?.focus(),60)},
 editarItem(d){const k=d.c,x=db[k].find(i=>i.id===d.id);if(k==='style')return modal(x.name,`<p style="white-space:pre-wrap">${esc(x.notes||'Sem descrição.')}</p>`,'');location.hash='item/'+k+'/'+x.id},
 excluirItem(){const d=aqui(),k=d.c;pergunta('Excluir Item',`Excluir “${esc(titulo(d))}”? Não dá para desfazer.`,'Excluir',()=>{db[k]=db[k].filter(i=>i.id!==d.id);guias=guias.filter(x=>x!==d);salvar(k);location.hash='db/'+k;toast('Item excluído')})},
 irGuia(d){location.hash=d.r},fechaGuia(d){fechaGuia(d.r)},
 mExcluir(){const f=mctx.exc,n=mctx.o.name;pergunta('Excluir Item',`Excluir “${esc(n)}”?`,'Excluir',f)},mEtapa(){(mctx?.o||aqui().obj).steps.push({name:'Etapa',type:'temperatura',temp:72,time:15,rise:10,water:0});mctx?mctx.re():desenhar()},mTiraEtapa(d){(mctx?.o||aqui().obj).steps.splice(+d.i,1);mctx?mctx.re():desenhar()},
 etapa(){muda(()=>R.mash.steps.push({name:'Etapa',type:R.mash.steps.length?'temperatura':'infusao',temp:R.mash.steps.length?76:67,time:R.mash.steps.length?10:60,rise:10,water:R.mash.steps.length?0:Math.round(C.volumes(R,opt()).mashW*30)/10}))},tirarEtapa(d){muda(()=>R.mash.steps.splice(+d.i,1))},
 agua100(){muda(()=>{R.aguaAuto=false;const v=C.volumes(R,opt()),k=(v.totalMash-v.tunAdd)/v.infusions;if(k>0&&Number.isFinite(k))R.mash.steps.forEach(s=>{if(s.type==='infusao')s.water*=k})})},
 casarAgua(){const a=aguaR(),alvo=db.water.find(w=>w.id===R.alvoAgua);if(alvo)muda(()=>R.salts=C.matchWater(a.base,alvo,a.L,R.semGiz?['chalk']:[]))},
 leitura(){muda(()=>R.log.push({date:hoje(),sg:null,temp:null}))},tirarLeitura(d){muda(()=>R.log.splice(+d.i,1))},padroes(){for(const k in C.DEFAULTS)delete aqui().obj[k];desenhar();toast(sujo(aqui())?'Valores padrão de volta. Clique em Salvar para gravar':'Já estão nos valores padrão')},
 salvarPerfil,perfilOutro(){mctx?.outro?.()},salvarEd(){salvarEd()},naoSalvar(){mctx?.nao?.()},
};
document.addEventListener('click',e=>{if(e.target.id==='modal')return fechar();const b=e.target.closest('[data-a]');if(!b)return;if(b.tagName==='TR'&&e.target.closest('a'))return;e.stopPropagation();A[b.dataset.a]?.(b.dataset)});
document.addEventListener('keydown',e=>{
  if(e.target.id==='estBusca'&&/^Arrow(Up|Down)$/.test(e.key)){e.preventDefault();const L=[...document.querySelectorAll('#estLista [role=option]')],i=L.findIndex(o=>o.dataset.id===$('#estRec').value)+(e.key==='ArrowDown'?1:-1);if(L[i])marcaEstilo(L[i].dataset.id);return}
  if(e.key==='Escape'&&$('#modal').innerHTML)fechar();
  if(e.key==='Enter'){if(e.target.matches('tr[data-a]'))A[e.target.dataset.a](e.target.dataset);else if(e.target.matches('#modal input:not([type=search],[data-b])')&&$('#modal .pri'))$('#modal .pri').click();
    else if(e.target.matches('input[data-b]'))e.target.blur()} // Enter só confirma o campo; quem salva é o botão
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){e.preventDefault();if(!mctx)salvarEd()}
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'&&R&&!e.target.matches('input,textarea')){e.preventDefault();A.desfazer()}});
document.addEventListener('auxclick',e=>{const g=e.button===1&&e.target.closest?.('.guia');if(g){e.preventDefault();fechaGuia(g.dataset.g)}});
/* arrastar receitas até uma aba */
const alvoAba=e=>movendo.length&&e.target.closest?.('.abas [data-v],.abas .mais'),limpaAlvo=()=>document.querySelectorAll('.abas .alvo').forEach(x=>x.classList.remove('alvo'));
document.addEventListener('dragstart',e=>{const t=e.target.closest?.('tr[draggable]');movendo=[];if(!t)return;movendo=selR.has(t.dataset.id)?[...selR]:[t.dataset.id];e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',movendo.length+' receita(s)')});
document.addEventListener('dragover',e=>{limpaAlvo();const b=alvoAba(e);if(b){e.preventDefault();b.classList.add('alvo')}});
document.addEventListener('drop',e=>{const b=alvoAba(e);if(!b)return;e.preventDefault();const ids=movendo;movendo=[];b.dataset.v===undefined?criaAba(ids):moveRec(ids,b.dataset.v)});
document.addEventListener('dragend',()=>{movendo=[];limpaAlvo()});
document.addEventListener('focusin',e=>{if(e.target.matches('input[data-u]'))setTimeout(()=>document.activeElement===e.target&&e.target.select())});
document.addEventListener('input',e=>{const t=e.target;
  if(t.id==='busca'){filtro=t.value;const r=rota();if(!r.startsWith('db/'))selR.clear();$('#lista').innerHTML=r.startsWith('db/')?tLista(r.slice(3)):listaRec();return}
  if(t.id==='estBusca')return listaEstilos();
  if(t.id==='mbusca'){mctx.q=t.value;$('#mlista').innerHTML=mLista();return}
  if(['r','i','opts'].includes(t.dataset.o)&&$('#bSalvar')){D.pendente(true);$('#bSalvar').disabled=false;$('#aviso').hidden=false;$('#guias .on')?.classList.add('sujo')}
  if(!t.dataset.b||!t.dataset.u)return;const v=ler(t);if(v===undefined)return;
  if(t.dataset.o==='t'){set(ferr,t.dataset.b,v);const x=T.find(x=>x[0]===t.dataset.b.split('.')[0]);$(`[data-res="${x[0]}"]`).innerHTML=resF(x)}
  else if(t.dataset.o==='m'&&mctx?.agua){mctx.o[t.dataset.b]=v;$('#aguaRes').innerHTML=resAgua()}
  else if(t.dataset.o==='r'&&R){ // prévia ao vivo sem gravar
    const q=clone(R),o=R;set(q,t.dataset.b,v??0);R=q;const c=C.recalc(q,opt());$('#painel').innerHTML=painel(c);
    q.ingredients.forEach((x,i)=>{const a=$(`[data-calc="ibu${i}"]`),b=$(`[data-calc="pct${i}"]`);if(a)a.textContent=nf(c.hops[i],1)+' IBU';if(b)b.textContent=nf(c.grainTotal?x.amount/c.grainTotal*100:0,1)+'%'});const k=$('[data-calc=total]');if(k)k.textContent=nf(c.grainTotal/1000,2)+' kg';const z=$('[data-calc=carb]');if(z)z.innerHTML=txtCarb(c);R=o}
});
document.addEventListener('change',async e=>{const t=e.target;
  if(t.id==='arq'){const f=t.files[0];if(!f)return;try{const b=await f.arrayBuffer();const x=f.name.toLowerCase().endsWith('.json')?JSON.parse(new TextDecoder().decode(b)):importFile(new TextDecoder('windows-1252').decode(b));t.value='';if(D.ehCopia(x))return trazCopia(x);const L=(Array.isArray(x.recipes)?x.recipes:[]).filter(r=>r&&r.name&&r.equip&&Array.isArray(r.ingredients));let n=L.length;L.forEach(r=>{r.id=uid();delete r.criada;r.mash??={steps:[]};r.mash.steps??=[];db.recipes.push(r)});if(n)salvar('recipes');for(const k of Object.keys(COLS)){const a=Array.isArray(x[k])?x[k].filter(i=>i?.name):[];if(a.length){db[k].push(...a.map(i=>({...i,id:uid()})));salvar(k);n+=a.length}}desenhar();toast(n?n+' itens adicionados':'O arquivo não tem itens reconhecidos')}catch(err){toast('Não consegui ler o arquivo')}return}
  if(!t.dataset.b)return;let v=ler(t);
  if(v===undefined){toast('Número inválido: '+t.value);t.focus();return}
  const o=raiz(t),b=t.dataset.b;if(get(o,b)===v)return;
  if(t.dataset.o==='t')return;if(t.dataset.o==='m'){set(o,b,v);if(/steps\.\d+\.type/.test(b))mctx.re();return}
  if(t.dataset.o==='opts'){v===null?delete o[b]:o[b]=v;depois(desenhar);return}
  if(t.dataset.o==='i'){set(o,b,v);depois(desenhar);return}
  // valores vazios só são aceitos em medições; negativos não fazem sentido fora da altitude
  if(v===null&&!/^(measured|log)\./.test(b))v=0;if(typeof v==='number'&&v<0&&!/altitude|temp/i.test(b)){toast('O valor não pode ser negativo');setTimeout(desenhar);return}
  const rid=R.id;marca();set(R,b,v);if(/^mash\.steps\.\d+\.water$/.test(b))R.aguaAuto=false;aguaAuto();notaAgua();depois(()=>{if(R?.id===rid)desenhar()});
});
/* ---------- início ---------- */
try{
  db=await D.carregar();
  if(!D.disponivel){ // volta às guias de antes, com o que não tinha sido salvo
    const g=await D.lerGuias();
    if(Array.isArray(g?.guias)){guias=g.guias.filter(d=>d.obj&&(d.c==='opts'||db[d.c])).map(d=>({...d,undo:[],sc:0}));sinc();if(!location.hash&&g.atual&&(!/^(receita|item)\//.test(g.atual)||guias.some(d=>d.r===g.atual))){history.replaceState(null,'','#'+g.atual);atual=g.atual}tab=aqui()?.tab||'receita'}
    const guarda=()=>{if(document.visibilityState==='hidden'){confirmaCampo();gravarJa().catch(()=>{});guardaGuias()}};document.addEventListener('visibilitychange',guarda);addEventListener('pagehide',()=>{gravarJa().catch(()=>{});guardaGuias()});
    navigator.serviceWorker?.register('sw.js').then(s=>s.addEventListener('updatefound',()=>{const n=s.installing;n?.addEventListener('statechange',()=>{if(n.state==='installed'&&navigator.serviceWorker.controller)toast('Nova versão baixada: feche o app e abra de novo')})})).catch(()=>{});
  }
  desenhar()}catch(e){$('#main').innerHTML=`<p class="vazio">Não consegui abrir seus dados: ${esc(e.message)}.</p>`}
