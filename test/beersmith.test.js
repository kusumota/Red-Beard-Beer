// Compara com os valores gravados nos arquivos do usuário (se existirem nesta máquina).
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
import {importFile} from '../public/importar.js';import * as C from '../public/calc.js';
const f=path.join(os.homedir(),'Documents','BeerSmith3','Recipe.bsmx');
const R=fs.existsSync(f)?importFile(fs.readFileSync(f,'latin1')).recipes:null;
const verbose=process.env.VERBOSE;
// volume de fervura do BeerSmith, usado só como referência para conferir o IBU
const fervuraBS=e=>(e.batch+e.trub-e.topUp)/(1-e.coolPct/100)+e.boilOff*e.boilTime/60-e.topUpKettle;
test('IBU por adição igual ao gravado',{skip:!R},()=>{let nOk=0,bad=[];
  for(const r0 of R){const e=r0.equip,r={...r0,equip:e.calcBoil===false?e:{...e,calcBoil:false,boilVol:fervuraBS(e)}},c=C.recalc(r);r.ingredients.forEach((i,k)=>{if(i.kind!=='hop')return;const ref=r.refIBU[k],d=c.hops[k]-ref;if(Math.abs(d)<=Math.max(.02,ref*(r.ingredients.some(g=>g.lateMin>0)?.01:.001)))nOk++;else bad.push(`${r.name} ${i.name} ${i.use} T${i.time} ref ${ref.toFixed(4)} calc ${c.hops[k].toFixed(4)}`)})}
  if(verbose)console.log('ok',nOk,'\n'+bad.join('\n'));assert.equal(bad.length,0,bad.join('\n'))});
// O volume de água segue o cálculo do usuário (não o do BeerSmith); por isso o IBU acima usa fervuraBS.
test('volume de fervura de referência igual ao gravado',{skip:!R},()=>{for(const r of R)if(r.type==='grao')assert.ok(Math.abs(fervuraBS(r.equip)-r.equip.boilVol)<.001,r.name)});
test('temperatura da água de infusão igual à gravada',{skip:!R},()=>{const bad=[];let k=0;
  for(const r of R){if(r.type!=='grao')continue;C.mashPlan(r).forEach((s,i)=>{if(s.addTemp==null||(i>0&&!r.mash.steps[0].water))return;k++;const ref=C.f2c(s.ref);if(Math.abs(s.addTemp-ref)>.02)bad.push(`${r.name} #${i} ref ${ref.toFixed(3)} calc ${s.addTemp.toFixed(3)} grao ${C.volumes(r).mashW.toFixed(3)}`)})}
  if(verbose)console.log('etapas',k,'\n'+bad.join('\n'));assert.equal(bad.length,0,bad.join('\n'))});

const base=(o={})=>({type:'grao',equip:{batch:20,boilTime:60,boilOff:3,trub:1,coolPct:4,eff:72,hopUtil:100,...o.equip},mash:{steps:[{type:'infusao',temp:67,time:60,water:15}]},ingredients:o.ing||[{kind:'grain',name:'Pale',use:'mostura',amount:5000,yield:79,color:3},{kind:'hop',use:'fervura',form:'pellet',alpha:10,amount:30,time:60},{kind:'yeast',attMin:75,attMax:77}],carb:{vols:2.4,temp:20,rate:100,type:'priming'}});
test('fórmulas de referência',()=>{
  const near=(a,b,e)=>assert.ok(Math.abs(a-b)<=e,a+' ≠ '+b);
  near(C.sg2plato(1.048),11.9,.05);near(C.plato2sg(12),1.0484,.0002);
  near(C.alcohol(1.05,1.01).abv,5.34,.05);near(C.residualCO2(20),.86,.02);
  near(C.primingSugar(19,2.4,20),117.6,2);near(C.kegPsi(2.5,3.33),11.3,.5);
  near(C.dilute(20,1.05,5).sg,1.04,1e-9);near(C.hopAge(10,50,182.5,20),5,.01);
  near(C.refractometerFG(6.55,1.049),1.0125,.002);near(C.hydrometer(1.05,15.56),1.05,1e-9);
  const back=C.refractometerBackOG(6.5,C.refractometerFG(6.5,1.05));near(back,1.05,1e-4);
});
test('ajustes convergem',()=>{const r=base();
  assert.ok(Math.abs(C.recalc(C.adjustOG(r,1.06)).og-1.06)<1e-9);assert.ok(Math.abs(C.recalc(C.adjustIBU(r,40)).ibu-40)<1e-6);
  const s=C.scaleRecipe(r,{...r.equip,batch:40,eff:65}),a=C.recalc(r),b=C.recalc(s);assert.ok(Math.abs(a.og-b.og)<1e-9);assert.ok(Math.abs(a.ibu-b.ibu)<1e-6)});
test('receita vazia ou incompleta não gera NaN',()=>{for(const r of [base({ing:[]}),base({equip:{batch:0}}),{type:'grao',equip:{},ingredients:[]}]){const c=C.recalc(r);for(const k of ['og','fg','abv','ibu','srm','kcal100'])assert.ok(Number.isFinite(c[k]),k+'='+c[k])}});
test('ajuste de água reduz o erro',()=>{const b={ca:10,mg:2,na:5,so4:8,cl:6,hco3:20},t={ca:80,mg:8,na:15,so4:120,cl:60,hco3:40};const s=C.matchWater(b,t,30),r=C.addSalts(b,s,30);const e=x=>C.IONS.reduce((q,i)=>q+(x[i]-t[i])**2,0);assert.ok(e(r)<e(b)*.05,JSON.stringify([s,r]))});

test('água de brassagem',()=>{
  const r={type:'grao',equip:{batch:21,boilTime:60,boilOff:4,trub:2,coolPct:4,fermLoss:1,deadspace:0},mash:{steps:[{type:'infusao',temp:67,time:60,water:15}]},ingredients:[{kind:'grain',type:'grao',use:'mostura',amount:5000,yield:78,color:3}]};
  const de=C.brewWaterInputs(r),perto=(a,b,t=.001)=>assert.ok(Math.abs(a-b)<t,a+' x '+b);
  assert.deepEqual(C.applyBrewWater(r,{...de},de),r); // sem alterações, nada muda
  // conta do programa em C++ do usuário
  const cod=(a,b,c,d,e,f,g,h)=>{e=e/100;const i=d*c,j=(a+f+g+h)*e,k=b*c,l=a-k+i+f+g+h+j;return{k,l,m:k+l}};
  for(const [a,b,c,d,e,f,g,h] of [[20,3.5,5,.8,4,4,2,1],[30.5,3,8.1,1,4,5,3,1.5],[10,2.5,3,.7,3,2.5,1,0],[45,3.2,11,.9,5,7,4,3]]){
    const q=structuredClone(r);q.ingredients[0].amount=c*1000;
    const v=C.volumes(C.applyBrewWater(q,{envase:a,razao:b,absorcao:d,contracao:e,evaporacao:f,trubQuente:g,trubFrio:h},C.brewWaterInputs(q))),x=cod(a,b,c,d,e,f,g,h);
    perto(v.infusions,x.k);perto(v.sparge,x.l);perto(v.total,x.m)}
  const q=C.applyBrewWater(r,{...de,razao:3.5,absorcao:.9},de);
  // razão alta não gera lavagem negativa
  const w=C.volumes(C.applyBrewWater(r,{...de,razao:12},de));perto(w.sparge,0);perto(w.excess,0);
  // envase + perda definem o volume no fermentador; evaporação total vira taxa por hora
  const z=C.applyBrewWater({...r,equip:{...r.equip,boilTime:90}},{...de,envase:25,trubFrio:2,evaporacao:6},de);assert.equal(z.equip.batch,27);perto(z.equip.boilOff,4);
  // a absorção informada não vale depois de trocar para BIAB
  const b=structuredClone(q);b.mash.biab=true;perto(C.volumes(b).absorbed,5*.611);
});
