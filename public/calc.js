// Motor de cálculo cervejeiro. Entradas/saídas em unidades métricas (g, L, °C, SG).
// Implementação própria com fórmulas públicas; constantes calibradas com os
// resultados gravados nas receitas do usuário (ver README.md).
export const LB=453.59237, OZ=LB/16, GAL=3.785411784, FLOZ=GAL/128;
export const c2f=c=>c*1.8+32, f2c=f=>(f-32)/1.8;
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const n=(x,d=0)=>{const v=typeof x==='number'?x:parseFloat(x);return Number.isFinite(v)?v:d};
const sum=(a,f)=>a.reduce((s,x)=>s+f(x),0);

/* ---------- gravidade ---------- */
export const PPG_SUGAR=46;                       // pontos·gal/lb do açúcar (100% de rendimento)
export const sg2plato=sg=>-616.868+1111.14*sg-630.272*sg*sg+135.997*sg**3;
export const plato2sg=p=>1+p/(258.6-(p/258.2)*227.1);
export const sg2brix=sg=>((182.4601*sg-775.6821)*sg+1262.7794)*sg-669.5622;
export const brix2sg=plato2sg;

export const DEFAULTS={
  steepEff:15,            // % de aproveitamento de grãos em infusão (extrato)
  absorb:0.8,             // L de água retida por kg de grão
  absorbBiab:0.611,       // idem, em BIAB
  grainVol:0.652,         // L ocupados por kg de grão
  maltHeat:0.38,          // cal/g·°C
  fgAdjust:true, fgTempF:153.5, fgSlope:-1.25,
  fwh:10, mashHop:-80, leaf:0, plug:2, pellet:10,
  formula:'tinseth',
  pitchAle:.75,pitchLager:1.5,pitchHybrid:1,
};

export const isFermentableGravity=g=>!g.afterBoil;
const mashed=(r,g)=>g.use==='mostura'&&(r.type==='grao'||r.type==='parcial');
const steeped=(r,g)=>g.use==='infusao'||(g.use==='mostura'&&!mashed(r,g));

// Pontos de gravidade (ppg·lb) que um fermentável entrega ao fermentador
export function grainPoints(r,g,o=DEFAULTS){
  const eff=mashed(r,g)?n(r.equip.eff)/100:steeped(r,g)?o.steepEff/100:1;
  return n(g.amount)/LB*n(g.yield)/100*PPG_SUGAR*eff;
}
export function volumes(r,o=DEFAULTS){
  const e=r.equip,batch=n(e.batch),cool=clamp(n(e.coolPct)/100,0,.5);
  const boilOff=n(e.boilOff)*n(e.boilTime)/60;
  const postCold=Math.max(0,batch+n(e.trub)-n(e.topUp));
  // Cálculo de água do usuário: a contração incide sobre envase + evaporação + trub quente + trub frio
  // (batch = envase + trub frio). Água fria posta direto no fermentador não contrai
  const coolLoss=(postCold+boilOff)*cool,postHot=postCold+coolLoss;
  const boil=e.calcBoil===false?n(e.boilVol):Math.max(0,postHot+boilOff-n(e.topUpKettle));
  const G=r.ingredients.filter(i=>i.kind==='grain');
  const mashW=sum(G.filter(g=>mashed(r,g)),g=>n(g.amount))/1000;
  const steepW=sum(G.filter(g=>steeped(r,g)),g=>n(g.amount))/1000;
  const biab=!!r.mash?.biab;
  // absorção informada na própria receita (L/kg) vale só para o modo (BIAB ou não) em que foi medida
  const own=r.absorcao&&!!r.absorcao.biab===biab?n(r.absorcao.lkg,-1):-1;
  const absorbed=mashW*(own>=0?own:biab?n(o.absorbBiab):n(o.absorb));
  const totalMash=mashW>0?boil+absorbed:0;
  const steps=mashW>0?(r.mash?.steps||[]):[];
  const infusions=sum(steps,s=>s.type==='infusao'?n(s.water):0);
  const tunAdd=mashW>0&&r.mash?.adjEquip?n(e.tunAddition):0;
  const sparge=mashW>0?Math.max(0,totalMash-infusions-tunAdd):0;
  const tunNeeded=infusions+tunAdd+mashW*o.grainVol;
  return {batch,boil,boilOff,postHot,postCold,coolLoss,mashW,steepW,absorbed,totalMash,infusions,tunAdd,
    sparge,tunNeeded,excess:infusions+tunAdd-totalMash,bottling:Math.max(0,batch-n(e.fermLoss)),
    total:mashW>0?infusions+tunAdd+sparge+n(e.topUpKettle)+n(e.topUp):boil+n(e.topUpKettle)+n(e.topUp),
    evapPct:boil>0?boilOff/boil*100:0};
}
// Entradas da janela "Água de Brassagem", lidas da receita
export function brewWaterInputs(r,o=DEFAULTS){
  const v=volumes(r,o),e=r.equip,w=v.infusions+v.tunAdd;
  return{envase:v.bottling,razao:v.mashW>0?w/v.mashW:0,malte:v.mashW,absorcao:v.mashW>0?v.absorbed/v.mashW:n(r.mash?.biab?o.absorbBiab:o.absorb),
    contracao:n(e.coolPct),evaporacao:v.boilOff,trubQuente:n(e.trub),trubFrio:n(e.fermLoss)};
}
// Devolve uma cópia da receita com as entradas aplicadas; só mexe no que mudou em relação a `de`
export function applyBrewWater(r,para,de,o=DEFAULTS){
  const q=structuredClone(r),e=q.equip,mud=k=>n(para[k])!==n(de[k]);
  if(mud('envase')||mud('trubFrio')){e.fermLoss=n(para.trubFrio);e.batch=n(para.envase)+n(para.trubFrio)}
  if(mud('contracao'))e.coolPct=n(para.contracao);
  if(mud('trubQuente'))e.trub=n(para.trubQuente);
  if(mud('evaporacao')&&n(e.boilTime)>0)e.boilOff=n(para.evaporacao)*60/n(e.boilTime);
  if(['envase','trubFrio','contracao','trubQuente','evaporacao'].some(mud))e.calcBoil=true;
  if(mud('absorcao'))q.absorcao={lkg:n(para.absorcao),biab:!!q.mash?.biab};
  const inf=(q.mash?.steps||[]).filter(s=>s.type==='infusao');
  if(mud('razao')&&inf.length){
    const v=volumes(q,o),alvo=Math.max(0,Math.min(v.mashW*n(para.razao),v.totalMash)-v.tunAdd),t=sum(inf,s=>n(s.water));
    if(v.mashW>0){if(t>0)inf.forEach(s=>s.water=n(s.water)*alvo/t);else inf[0].water=alvo} // sem malte ainda: só guarda a razão
    q.razaoAgua=n(para.razao);q.aguaAuto=inf.length===1&&!q.mash.biab;
  }
  return q;
}
export function gravity(r,o=DEFAULTS){
  const v=volumes(r,o),gal=v.batch/GAL,G=r.ingredients.filter(i=>i.kind==='grain');
  const pts=sum(G,g=>grainPoints(r,g,o));
  const boilG=G.filter(g=>!g.afterBoil);
  const og=gal>0?1+pts/gal/1000:1;
  // Gravidade na fervura: mesma massa de extrato, corrigida pela perda no trub
  const lossF=v.batch>0?(v.batch+n(r.equip.trub))/v.batch:1;
  const bg=(list)=>v.boil>0?sum(list,g=>grainPoints(r,g,o))*lossF/(v.boil/GAL)/1000:0;
  const preBoil=1+bg(boilG.filter(g=>!n(g.lateMin)));
  const lateK=1; // extrato tardio conta proporcionalmente ao tempo em que esteve na fervura
  const mashPts=sum(G.filter(g=>mashed(r,g)),g=>grainPoints(r,g,o));
  const potential=sum(G.filter(g=>mashed(r,g)),g=>n(g.amount)/LB*n(g.yield)/100*PPG_SUGAR);
  const mashEff=potential>0?mashPts*lossF/potential*100:0;
  return {og,preBoil,boilPoints:bg(boilG),bgAt:t=>bg(boilG)-sum(boilG.filter(g=>n(g.lateMin)>0&&n(g.lateMin)<t),g=>bg([g])*Math.min(1,(t-n(g.lateMin))/n(r.equip.boilTime,60)*lateK)),pts,mashEff,v};
}

/* ---------- FG, álcool, calorias ---------- */
export function mashMainTemp(r){ // temperatura da maior etapa de sacarificação
  const s=(r.mash?.steps||[]).filter(s=>n(s.temp)>=60&&n(s.temp)<=72);
  if(!s.length)return null;
  const t=sum(s,x=>n(x.time));return t>0?sum(s,x=>n(x.temp)*n(x.time))/t:n(s[0].temp);
}
export function finalGravity(r,og,o=DEFAULTS){
  const Y=r.ingredients.filter(i=>i.kind==='yeast');
  if(!Y.length)return og;
  let att=Math.max(...Y.map(y=>(n(y.attMin)+n(y.attMax))/2));
  if(o.fgAdjust&&(r.type==='grao'||r.type==='parcial')){
    const t=mashMainTemp(r);if(t!=null)att+=(c2f(t)-o.fgTempF)*o.fgSlope;
  }
  const G=r.ingredients.filter(i=>i.kind==='grain');
  const tot=sum(G,g=>grainPoints(r,g,o)),nf=sum(G.filter(g=>g.notFermentable),g=>grainPoints(r,g,o));
  const f=tot>0?nf/tot:0;
  return 1+(og-1)*(f+(1-f)*(1-clamp(att,0,100)/100));
}
export function alcohol(og,fg){
  const abw=og>fg?76.08*(og-fg)/(1.775-og):0, abv=abw*fg/.794;
  const oe=sg2plato(og),ae=sg2plato(fg),re=.1808*oe+.8192*ae;
  // kcal por 355 ml (fórmula ASBC/Ray Daniels) → por 100 ml
  const alcK=1881.22*fg*(og-fg)/(1.775-og),carbK=3550*fg*(.1808*og+.8192*fg-1.0004);
  return {abv,abw,oe,ae,re,attApp:og>1?(og-fg)/(og-1)*100:0,attReal:oe>0?(oe-re)/oe*100:0,
    kcal100:Math.max(0,(alcK+carbK)/3.54882),kcalAlc100:Math.max(0,alcK/3.54882),kcalL:Math.max(0,(alcK+carbK)*10/3.54882)};
}

/* ---------- cor ---------- */
export function color(r){
  const gal=n(r.equip.batch)/GAL;if(!(gal>0))return 0;
  const mcu=sum(r.ingredients.filter(i=>i.kind==='grain'),g=>n(g.amount)/LB*n(g.color)/gal);
  return mcu>0?1.4922*Math.pow(mcu,.6859):0;
}
export const srm2ebc=s=>s*1.97;
// cor aparente no copo: dourado nas claras, cobre, marrom e quase preto acima de 30 SRM
const TONS=[[0,0xfff3b8],[2,0xffdb85],[4,0xf9c35a],[6,0xefab3c],[8,0xe39a33],[10,0xd68a30],[13,0xc2722f],[17,0x9f552c],[20,0x7b412a],[24,0x492726],[27,0x342221],[30,0x221816],[40,0x150f0e]];
export function srmHex(s){
  s=clamp(+s||0,0,40);const i=Math.max(1,TONS.findIndex(t=>s<=t[0])),[a,x]=TONS[i-1],[b,y]=TONS[i],k=(s-a)/(b-a);
  return '#'+[16,8,0].map(d=>Math.round((x>>d&255)*(1-k)+(y>>d&255)*k).toString(16).padStart(2,'0')).join('');
}

/* ---------- amargor ---------- */
const AA=7462.67/7489.15;                         // calibração do termo mg/L (≈0,9965)
const mgPerL=(g,aa,L)=>L>0?g*1000*aa/100/L*AA:0;
export const tinsethTime=t=>t>0?(1-Math.exp(-.04*t))/4.15:0;
export const tinsethGravity=bg=>1.65*Math.pow(.000125,bg);
// Velocidade relativa de isomerização por temperatura (Malowicki/Shellhammer); 100 °C → 1
export const isoFactor=c=>Math.min(1,2.39e11*Math.exp(-9773/(c+273.15)));
export const boilTempC=m=>f2c(212-.0017774*n(m)/.3048);
// Utilização acumulada durante o whirlpool/esfriamento para lúpulos vindos da fervura.
// Pontos ajustados aos dados (10–30 min); entre eles, saturação exponencial.
function interp(pts,t){if(t<=0)return 0;for(let i=1;i<pts.length;i++)if(t<=pts[i][0]){const[a,b]=pts[i-1],[c,d]=pts[i];return b+(d-b)*(t-a)/(c-a)}return pts.at(-1)[1]}
const satur=t=>.0978*(1-Math.exp(-.0958*t));
const corrB=t=>interp([[0,1],[10,1],[15,1.00098],[20,1.00310],[30,.9940]],t)||1;
export const carryBoil=t=>t>0?satur(t)*corrB(Math.min(t,30)):0;
export const carryFlameout=t=>t>0?carryBoil(t)+.00729*(1-Math.exp(-t/2))*interp([[0,1],[10,1.0067],[15,.981],[20,.949],[30,.9]],Math.min(t,30)):0;

export function hopIBU(r,h,o=DEFAULTS,G=gravity(r,o)){
  const e=r.equip,L=n(e.batch)+n(e.trub),t=n(h.time),use=h.use;
  if(use==='dryhop'||!(L>0))return 0;
  const form={pellet:o.pellet,plug:o.plug,folha:o.leaf,extrato:0}[h.form]??0;
  let k=(1+form/100)*n(e.hopUtil,100)/100;
  if(use==='fwh')k*=1+o.fwh/100;
  if(use==='mostura')k*=1+o.mashHop/100;
  const wp=e.wpCarry?n(e.wpTime):0,A=isoFactor(boilTempC(e.altitude));
  if(o.formula==='rager'){
    const u=use==='whirlpool'?rager(t)*isoFactor(n(h.wpTemp,90)):t>0||wp?rager(t+(wp/2))*A:0;
    const bg=G.bgAt(t),ga=bg>.05?(bg-.05)/.2:0;
    return mgPerL(n(h.amount),n(h.alpha),n(e.batch))*u*k/(1+ga);
  }
  if(o.formula==='garetz')return garetz(r,h,k,G);
  const big=tinsethGravity(G.bgAt(use==='whirlpool'?0:t));
  let u;
  if(use==='whirlpool')u=tinsethTime(t)*isoFactor(n(h.wpTemp,90.24));
  else{
    u=A*tinsethTime(t);
    if(wp>0&&use!=='mostura')u+=t>0?carryBoil(wp)*Math.exp(-.04*t)*(1-big*u):carryFlameout(wp);
  }
  return mgPerL(n(h.amount),n(h.alpha),L)*u*big*k;
}
const rager=t=>t>0?(18.11+13.86*Math.tanh((t-31.32)/18.27))/100:0;
const garetzU=t=>interp([[0,0],[10,0],[15,2],[20,5],[25,8],[30,11],[35,14],[40,16],[45,18],[50,19],[60,20],[70,21],[90,23]],t)/100;
function garetz(r,h,k,G){
  const e=r.equip,t=n(h.time),V=n(e.batch),CF=G.v.boil>0?V/G.v.boil:1;
  if(h.use==='whirlpool'||!(t>0)||!V)return 0;
  const base=mgPerL(n(h.amount),n(h.alpha),V)*garetzU(t)*k,GF=((CF*(G.og-1))/1)/.2-.25+1,TF=n(e.altitude)/.3048/550*.02+1;
  let ibu=base;for(let i=0;i<25;i++)ibu=base/(Math.max(1,GF)*(CF*ibu/260+1)*TF);
  return ibu;
}

/* ---------- mostura ---------- */
const WD=1.043175;                                // oz de água por fl oz (8,3454 lb/gal)
const waterMass=L=>L/FLOZ*WD*OZ/1000;             // kg
export function strikeTemp({grain,water,target,grainT,tunMass=0,tunHeat=0,tunT=grainT,startWater=0,startT,malt=DEFAULTS.maltHeat}){
  const W=waterMass(water);if(!(W>0))return target;
  const heat=startT==null?grain*malt*(target-grainT)+tunMass*tunHeat*(target-tunT)
    :(grain*malt+tunMass*tunHeat+waterMass(startWater))*(target-startT);
  return target+heat/W;
}
export function infusionVolume({grain,target,startT,startWater,addT,tunMass=0,tunHeat=0,malt=DEFAULTS.maltHeat}){
  if(addT<=target)return NaN;
  return (grain*malt+tunMass*tunHeat+waterMass(startWater))*(target-startT)/(addT-target)/waterMass(1);
}
export function decoctionVolume({grain,water,target,startT,boilT=100,tunMass=0,tunHeat=0,o=DEFAULTS}){
  const mash=grain*o.maltHeat+waterMass(water),tot=mash+tunMass*tunHeat;
  if(boilT<=startT||!(mash>0))return NaN;
  return clamp(tot*(target-startT)/(mash*(boilT-startT)),0,1)*(water+grain*o.grainVol);
}
export function mashPlan(r,o=DEFAULTS){
  const v=volumes(r,o),e=r.equip,m=r.mash||{},adj=!!m.adjEquip;
  const tunFull=adj?n(e.tunMass)/1000:0,tunHeat=n(e.tunHeat);
  // A tina só absorve calor na parte ocupada (total a partir de 80% da capacidade)
  const wet=w=>tunFull*(n(e.tunVol)>0?clamp((w+v.mashW*o.grainVol)/(.8*n(e.tunVol)),0,1):1);
  let water=adj?v.tunAdd:0,T=null;
  return (m.steps||[]).map((s,i)=>{
    const t=n(s.temp),tunMass=wet(water+(s.type==='infusao'?n(s.water):0)+(T==null?n(m.deadWater):0)),add=s.type==='infusao'?n(s.water):0,out={...s,addTemp:null,decoction:null};
    if(T==null){
      // A água abaixo do fundo falso entra junto com a primeira infusão
      if(add>0)out.addTemp=strikeTemp({grain:v.mashW,water:add+n(m.deadWater),target:t,grainT:n(m.grainTemp,22),tunMass,tunHeat,tunT:n(m.tunTemp,22),malt:o.maltHeat});
      water+=add+n(m.deadWater);
    }else{
      if(add>0){out.addTemp=strikeTemp({grain:v.mashW,water:add,target:t,startWater:water,startT:T,tunMass,tunHeat,malt:o.maltHeat});water+=add}
      else if(s.type==='decoccao')out.decoction=decoctionVolume({grain:v.mashW,water,target:t,startT:T,boilT:boilTempC(e.altitude),tunMass,tunHeat,o});
    }
    out.volume=water+v.mashW*o.grainVol;out.ratio=v.mashW>0?water/v.mashW:0;T=t;return out;
  });
}

/* ---------- água ---------- */
export const IONS=['ca','mg','na','so4','cl','hco3'];
// ppm por g/L de cada sal
export const SALTS={
  gypsum:{name:'Gesso (sulfato de cálcio)',so4:557.9,ca:232.8},
  epsom:{name:'Sal de Epsom (sulfato de magnésio)',mg:98.6,so4:389.7},
  salt:{name:'Sal (cloreto de sódio)',na:393.4,cl:606.6},
  cacl:{name:'Cloreto de cálcio',ca:272.6,cl:482.3},
  soda:{name:'Bicarbonato de sódio',na:273.7,hco3:726.3},
  chalk:{name:'Carbonato de cálcio',ca:400.4,hco3:1219.2},
};
export function blendWater(ws){const V=sum(ws,w=>n(w.amount)),o={volume:V,ph:0};
  for(const i of IONS)o[i]=V>0?sum(ws,w=>n(w[i])*n(w.amount))/V:0;
  o.ph=V>0?-Math.log10(sum(ws,w=>10**-n(w.ph,7)*n(w.amount))/V):7;return o}
export function addSalts(base,salts,L){const o={...base};if(L>0)for(const k in SALTS)for(const i of IONS)if(SALTS[k][i])o[i]+=SALTS[k][i]*n(salts?.[k])/L;return o}
export function matchWater(base,target,L,exclude=[]){ // mínimos quadrados com sais ≥ 0
  const ks=Object.keys(SALTS).filter(k=>!exclude.includes(k)),x=ks.map(()=>0);
  for(let it=0;it<4000;it++)ks.forEach((k,j)=>{let a=0,b=0;for(const i of IONS){const s=SALTS[k][i]||0;if(!s)continue;
    const cur=n(base[i])+sum(ks.map((q,m)=>(SALTS[q][i]||0)*x[m]),v=>v);a+=s*(n(target[i])-cur);b+=s*s}x[j]=Math.max(0,x[j]+a/b)});
  return Object.fromEntries(ks.map((k,j)=>[k,Math.round(x[j]*L*100)/100]));
}
// Estimativa de pH: balanço de cargas com pH e tamponamento típicos por tipo de malte
export function maltPh(g){const c=n(g.color),nm=(g.name||'').toLowerCase();
  if(/acidul|sauermalz|acid malt/.test(nm)||n(g.acidPct)>0)return{ph:3.45,buf:320};
  if(c>=180)return{ph:4.70,buf:70};
  if(/cara|crystal|cristal/.test(nm)&&c>=5)return{ph:5.22-.00504*c,buf:55};
  if(/wheat|trigo/.test(nm))return{ph:6.0,buf:38};
  return{ph:Math.max(5,5.76-.022*c),buf:42}}
export function acidNormality(type,pct){ // mEq por ml
  const p=clamp(n(pct),0,100)/100;
  return type==='fosforico'?p*(1+.685*p)*1000/98*1.0:p*(1+.21*p)*1000/90.08;
}
export function mashPh(r,water,L,acid={},o=DEFAULTS){
  const G=r.ingredients.filter(g=>g.kind==='grain'&&mashed(r,g)&&n(g.yield)>0),W=sum(G,g=>n(g.amount))/1000;
  if(!(W>0)||!(L>0))return null;
  const ra=water?n(water.hco3)/61.02-n(water.ca)/20.04/3.5-n(water.mg)/12.15/7:0; // mEq/L
  const buf=sum(G,g=>maltPh(g).buf*n(g.amount)/1000)+L*1.5;
  const H=sum(G,g=>maltPh(g).buf*maltPh(g).ph*n(g.amount)/1000)+L*1.5*5.76;
  return (H+ra*L-n(acid.ml)*acidNormality(acid.type,n(acid.pct,88)))/buf;
}
export function acidForPh({ph,target,grain,water,type,pct}){const m=(ph-target)*(42*grain+1.5*water);return m>0?m/acidNormality(type,pct):0}
export function spargeAcid({ph,target,hco3,water,type,pct}){ // neutraliza a alcalinidade até o pH alvo
  const fr=p=>1/(1+10**(6.38-p));const m=n(hco3)/61.02*water*Math.max(0,1-fr(target)/Math.max(.01,fr(ph)));return m/acidNormality(type,pct)}

/* ---------- levedura ---------- */
export function pitchNeeded(r,og,o=DEFAULTS){
  const Y=r.ingredients.filter(i=>i.kind==='yeast'),t=Y[0]?.type;
  const rate=t==='lager'?o.pitchLager:t==='hibrida'?o.pitchHybrid:o.pitchAle;
  return {rate,cells:rate*n(r.equip.batch)*sg2plato(og)};           // bilhões
}
export function viability(y,date){
  const d=Math.max(0,(new Date(date)-new Date(y.pkgDate||date))/864e5)||0,mo=d/30.4375;
  const [v,a]=y.form==='seca'?[90,1.66]:y.form==='lama'?[94,50]:[96,21];
  return clamp(v*Math.pow(1-a/100,mo),0,100);
}
export function starter(cells,liters,og=1.036,stir=false){
  const ext=liters*sg2plato(og)*10*og;                               // g de extrato
  if(!(cells>0)||!(ext>0))return{cells,dme:0,growth:0};
  const r=cells/ext;let g;
  if(stir)g=r<1.4?1.4:r<3.5?2.33-.67*r:0;                            // Braukaiser (agitador)
  else g=Math.min(1.4,Math.max(0,12.54793776*Math.pow(cells/liters,-.4594858324)-.9990994906)*r); // White
  return {cells:cells+Math.max(0,g)*ext,dme:ext/.95,growth:Math.max(0,g)*ext/cells};
}
export function starterSize(have,need,og,stir){if(have>=need)return 0;for(let L=.25;L<=20;L+=.05)if(starter(have,L,og,stir).cells>=need)return Math.round(L*100)/100;return null}

/* ---------- carbonatação ---------- */
export const residualCO2=c=>{const f=c2f(c);return 3.0378-.050062*f+.00026555*f*f};
export function primingSugar(L,vols,temp,rate=100){return Math.max(0,(vols-residualCO2(temp))*L*15.195/GAL*(rate>0?100/rate:0))}
export function kegPsi(vols,c){const t=c2f(c);return Math.max(0,-16.6999-.0101059*t+.00116512*t*t+.173354*t*vols+4.24267*vols-.0684226*vols*vols)}
export const psi2bar=p=>p*.0689476;

/* ---------- ferramentas ---------- */
export function hydrometer(sg,temp,cal=15.56){const d=c=>{const f=c2f(c);return 1.00130346-1.34722124e-4*f+2.04052596e-6*f*f-2.32820948e-9*f**3};return sg*d(temp)/d(cal)}
export const refractometerOG=(brix,corr=1.04)=>plato2sg(brix/corr);
export function refractometerFG(brix,og,corr=1.04){const oe=sg2plato(og),f=brix/corr;
  return 1-.0044993*oe+.0117741*f+.000275806*oe*oe-.00127169*f*f-.00000727999*oe**3+.0000632929*f**3}
export function refractometerBackOG(brix,fg,corr=1.04){let a=Math.max(1,fg),b=1.16;const f=x=>refractometerFG(brix,x,corr)-fg;
  const lo=plato2sg(Math.max(0,brix/corr));a=Math.max(a,lo);if(f(a)*f(b)>0)return NaN;for(let i=0;i<60;i++){const m=(a+b)/2;f(a)*f(m)<=0?b=m:a=m}return(a+b)/2}
export function hopAge(alpha,hsi,days,temp,storage=1){const k=Math.log(1/(1-clamp(hsi,0,99)/100))/182.5;return alpha*Math.exp(-k*Math.pow(2,(temp-20)/15)*storage*days)}
export const dilute=(v1,g1,v2,g2=1)=>({vol:v1+v2,sg:v1+v2>0?(v1*g1+v2*g2)/(v1+v2):1});
export function adjustGravity(L,sg,target,yieldPct){
  if(target<sg)return{water:target>1?L*((sg-1)/(target-1)-1):NaN,extract:0};
  return{water:0,extract:(target-sg)*1000*(L/GAL)/(yieldPct/100*PPG_SUGAR)*LB}}
export function boilOffTool(L,sg,pctHour,min,coolPct){const off=L*pctHour/100*min/60,hot=L-off,cold=hot*(1-coolPct/100);return{off,hot,cold,cool:hot-cold,sg:cold>0?1+(sg-1)*L/hot:1}}
export function weightVolume(kg,empty,sg){const L=(kg-empty)/(sg*.99904);return L}

/* ---------- resumo da receita ---------- */
export function recalc(r,o=DEFAULTS){
  const g=gravity(r,o),fg=finalGravity(r,g.og,o),a=alcohol(g.og,fg);
  const hops=r.ingredients.map(i=>i.kind==='hop'?hopIBU(r,i,o,g):0),ibu=sum(hops,x=>x);
  const srm=color(r),v=g.v,mp=mashPlan(r,o);
  const c=r.carb||{},carb=c.type==='keg'?{psi:kegPsi(n(c.vols,2.4),n(c.temp,4))}:{sugar:primingSugar(v.bottling,n(c.vols,2.4),n(c.temp,20),n(c.rate,100))};
  const m=r.measured||{},mOG=n(m.og)||g.og,mFG=n(m.fg)||fg,mV=n(m.volFerm)||v.batch;
  const G=r.ingredients.filter(i=>i.kind==='grain');
  const other=sum(G.filter(x=>!mashed(r,x)),x=>grainPoints(r,x,o)),pot=sum(G.filter(x=>mashed(r,x)),x=>n(x.amount)/LB*n(x.yield)/100*PPG_SUGAR);
  const cost=sum(r.ingredients,i=>i.kind==='grain'?n(i.price)*n(i.amount)/1000:i.kind==='hop'?n(i.price)*n(i.amount):n(i.price)*n(i.amount,1));
  return {og:g.og,preBoil:g.preBoil,postBoil:v.postHot>0?1+(g.preBoil-1)*v.boil/v.postHot:1,fg,...a,ibu,hops,srm,ebc:srm2ebc(srm),v,mash:mp,mashEff:g.mashEff,carb,cost,
    bugu:g.og>1?ibu/((g.og-1)*1000):0,grainTotal:sum(G,x=>n(x.amount)),
    measured:{...alcohol(mOG,mFG),og:mOG,fg:mFG,eff:pot>0?((mOG-1)*1000*mV/GAL-other)/pot*100:null,
      mashEff:pot>0&&n(m.preBoil)&&n(m.volBoil)?((n(m.preBoil)-1)*1000*n(m.volBoil)/GAL-other)/pot*100:null}};
}

/* ---------- ajustes automáticos ---------- */
export function scaleRecipe(r,equip,o=DEFAULTS){
  const old=recalc(r,o),q=structuredClone(r);q.equip={...structuredClone(equip)};
  const k=n(equip.batch)/n(r.equip.batch);if(!(k>0&&Number.isFinite(k)))return q;
  const effK=n(r.equip.eff)/n(equip.eff,1);
  for(const i of q.ingredients){if(i.kind==='grain')i.amount*=k*(mashed(r,i)?effK:1);else if(i.kind!=='yeast')i.amount*=k}
  for(const s of q.mash?.steps||[])if(s.water)s.water*=k*effK;
  return adjustIBU(q,old.ibu,o);
}
export function adjustOG(r,target,o=DEFAULTS){const g=recalc(r,o).og,k=(target-1)/(g-1);const q=structuredClone(r);if(k>0&&Number.isFinite(k))q.ingredients.forEach(i=>{if(i.kind==='grain')i.amount*=k});return q}
export function adjustIBU(r,target,o=DEFAULTS){const c=recalc(r,o).ibu,k=target/c,q=structuredClone(r);if(k>0&&Number.isFinite(k))q.ingredients.forEach(i=>{if(i.kind==='hop'&&i.use!=='dryhop')i.amount*=k});return q}
