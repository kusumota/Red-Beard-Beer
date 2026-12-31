// Converte os arquivos .bsmx do próprio usuário para o modelo métrico do programa.
import {parse,kid,str,num,list,findAll} from './bsmx.js';
import {OZ,FLOZ,f2c} from './calc.js';
const pick=(a,i,d)=>a[i]??d;
const gUse=['mostura','infusao','fervura','fervura','fermentador'],gType=['grao','extrato','acucar','adjunto','extrato-seco','fruta','suco','mel'];
const mUnits={0:['g',.001],1:['g',1],2:['g',OZ],3:['g',OZ*16],4:['g',1000],5:['ml',1],6:['ml',4.92892],7:['ml',14.7868],8:['ml',236.588],13:['un',1]};
const id=()=>crypto.randomUUID();
export function ingredient(x){
  const s=(k)=>str(x,k),v=(k,d)=>num(x,k,d);
  if(x.tag==='Grain')return{id:id(),kind:'grain',name:s('F_G_NAME'),origin:s('F_G_ORIGIN'),supplier:s('F_G_SUPPLIER'),type:pick(gType,v('F_G_TYPE'),'grao'),use:pick(gUse,v('F_G_USE'),'mostura'),
    amount:v('F_G_AMOUNT')*OZ,color:v('F_G_COLOR'),yield:v('F_G_YIELD'),lateMin:v('F_G_LATE_EXTRACT'),afterBoil:!!v('F_G_ADD_AFTER_BOIL'),notFermentable:!!v('F_G_NOT_FERMENTABLE'),acidPct:v('F_G_ACID_PCT'),diastatic:v('F_G_DIASTATIC_POWER'),protein:v('F_G_PROTEIN'),maxPct:v('F_G_MAX_IN_BATCH'),price:v('F_G_PRICE')/OZ*1000,stock:v('F_G_INVENTORY')*OZ,notes:s('F_G_NOTES')};
  if(x.tag==='Hops')return{id:id(),kind:'hop',name:s('F_H_NAME'),origin:s('F_H_ORIGIN'),type:pick(['amargor','aroma','ambos'],v('F_H_TYPE'),'ambos'),form:pick(['pellet','plug','folha','extrato'],v('F_H_FORM'),'pellet'),use:pick(['fervura','dryhop','mostura','fwh','whirlpool'],v('F_H_USE'),'fervura'),
    alpha:v('F_H_ALPHA'),beta:v('F_H_BETA'),hsi:v('F_H_HSI'),amount:v('F_H_AMOUNT')*OZ,time:v('F_H_BOIL_TIME'),dryDays:v('F_H_DRY_HOP_TIME'),wpTemp:f2c(v('F_H_WHIRLPOOL_TEMP',194.44)),price:v('F_H_PRICE')/OZ,stock:v('F_H_INVENTORY')*OZ,notes:s('F_H_NOTES')};
  if(x.tag==='Yeast')return{id:id(),kind:'yeast',name:s('F_Y_NAME'),lab:s('F_Y_LAB'),product:s('F_Y_PRODUCT_ID'),type:pick(['ale','lager','vinho','champagne','trigo'],v('F_Y_TYPE'),'ale'),form:pick(['liquida','seca','lama','cultura'],v('F_Y_FORM'),'liquida'),
    amount:v('F_Y_AMOUNT',1),cells:v('F_Y_CELLS',100),attMin:v('F_Y_MIN_ATTENUATION'),attMax:v('F_Y_MAX_ATTENUATION'),tempMin:f2c(v('F_Y_MIN_TEMP')),tempMax:f2c(v('F_Y_MAX_TEMP')),tolerance:v('F_Y_TOLERANCE'),pkgDate:s('F_Y_PKG_DATE'),price:v('F_Y_PRICE'),stock:v('F_Y_INVENTORY'),notes:s('F_Y_NOTES')};
  if(x.tag==='Misc'){const[u,k]=mUnits[v('F_M_UNITS')]||['un',1];return{id:id(),kind:'misc',name:s('F_M_NAME'),type:pick(['especiaria','clarificante','erva','sabor','outro','agua'],v('F_M_TYPE'),'outro'),use:pick(['fervura','mostura','primaria','secundaria','envase'],v('F_M_USE'),'fervura'),unit:u,amount:v('F_M_AMOUNT')*k,time:v('F_M_TIME'),timeUnit:pick(['min','h','dias','semanas'],v('F_M_TIME_UNITS'),'min'),price:v('F_M_PRICE')/k,stock:v('F_M_INVENTORY')*k,notes:s('F_M_NOTES')}}
  if(x.tag==='Water')return{id:id(),kind:'water',name:s('F_W_NAME'),amount:v('F_W_AMOUNT')*FLOZ,ph:v('F_W_PH',7),ca:v('F_W_CALCIUM'),mg:v('F_W_MAGNESIUM'),na:v('F_W_SODIUM'),so4:v('F_W_SULFATE'),cl:v('F_W_CHLORIDE'),hco3:v('F_W_BICARB'),price:v('F_W_PRICE')/FLOZ,notes:s('F_W_NOTES')};
  return null;
}
export function equipment(e){const v=(k,d)=>num(e,'F_E_'+k,d);return{id:id(),name:str(e,'F_E_NAME'),batch:v('BATCH_VOL')*FLOZ,boilTime:v('BOIL_TIME',60),boilOff:v('BOIL_OFF')*FLOZ*(v('BOIL_RATE_FLAG',1)||!v('BOIL_TIME')?1:60/v('BOIL_TIME')),trub:v('TRUB_LOSS')*FLOZ,coolPct:v('COOL_PCT',4),topUpKettle:v('TOP_UP_KETTLE')*FLOZ,topUp:v('TOP_UP')*FLOZ,fermLoss:v('FERMENTER_LOSS')*FLOZ,eff:v('EFFICIENCY',72),hopUtil:v('HOP_UTIL',100),altitude:v('ALTITUDE')*.3048,wpTime:v('WHIRLPOOL_TIME'),wpCarry:!!v('WHIRLPOOL_CARRY'),tunVol:v('MASH_VOL')*FLOZ,tunMass:v('TUN_MASS')*OZ,tunHeat:v('TUN_SPECIFIC_HEAT'),deadspace:v('TUN_DEADSPACE')*FLOZ,tunAddition:v('TUN_ADDITION')*FLOZ,calcBoil:!!v('CALC_BOIL',1),boilVol:v('BOIL_VOL')*FLOZ,notes:str(e,'F_E_NOTES')}}
export function mash(m){if(!m)return{name:'',steps:[]};const v=(k,d)=>num(m,'F_MH_'+k,d),S=list(m,'steps');
  return{id:id(),name:str(m,'F_MH_NAME'),grainTemp:f2c(v('GRAIN_TEMP',72)),tunTemp:f2c(v('TUN_TEMP',72)),spargeTemp:f2c(v('SPARGE_TEMP',168)),biab:!!v('BIAB'),adjEquip:!!v('EQUIP_ADJUST'),deadWater:S[0]?num(S[0],'F_MS_TUN_ADDITION')*FLOZ:0,notes:str(m,'F_MH_NOTES'),
    steps:S.map(s=>({name:str(s,'F_MS_NAME'),type:pick(['infusao','decoccao','temperatura'],num(s,'F_MS_TYPE'),'temperatura'),temp:f2c(num(s,'F_MS_STEP_TEMP')),time:num(s,'F_MS_STEP_TIME'),rise:num(s,'F_MS_RISE_TIME'),water:num(s,'F_MS_INFUSION')*FLOZ,ref:num(s,'F_MS_INFUSION_TEMP')}))
      .map(s=>s.type==='infusao'&&!s.water?{...s,type:'temperatura'}:s)}}
export function style(s){const v=k=>num(s,'F_S_'+k);return{id:id(),name:str(s,'F_S_NAME'),category:str(s,'F_S_CATEGORY'),guide:str(s,'F_S_GUIDE'),code:v('NUMBER')?v('NUMBER')+String.fromCharCode(64+(v('LETTER')||1)):'',og:[v('MIN_OG'),v('MAX_OG')],fg:[v('MIN_FG'),v('MAX_FG')],ibu:[v('MIN_IBU'),v('MAX_IBU')],srm:[v('MIN_COLOR'),v('MAX_COLOR')],abv:[v('MIN_ABV'),v('MAX_ABV')],co2:[v('MIN_CARB'),v('MAX_CARB')],notes:str(s,'F_S_DESCRIPTION')}}
export function carbonation(c){return{id:id(),name:str(c,'F_C_NAME'),type:num(c,'F_C_TYPE')===1?'keg':'priming',temp:f2c(num(c,'F_C_TEMPERATURE',70)),rate:num(c,'F_C_CARB_RATE',100),primer:str(c,'F_C_PRIMER_NAME')}}
export function age(a){const v=k=>num(a,'F_A_'+k),st=v('TYPE');const p=[['Primária','PRIM_DAYS','PRIM_TEMP','PRIM_END_TEMP']];if(st>=1)p.push(['Secundária','SEC_DAYS','SEC_TEMP','SEC_END_TEMP']);if(st>=2)p.push(['Terciária','TERT_DAYS','TERT_TEMP','TERT_END_TEMP']);p.push(['Maturação','AGE','AGE_TEMP','END_AGE_TEMP']);
  return{id:id(),name:str(a,'F_A_NAME'),stages:p.map(([name,d,t,u])=>({name,days:v(d),temp:f2c(v(t)),tempEnd:f2c(v(u))}))}}
export function recipe(r){
  const M=(k,f)=>num(r,'F_R_'+k+'_SET')?f(num(r,'F_R_'+k)):null,same=x=>x,L=x=>x*FLOZ;
  const src=list(r,'Ingredients').filter(i=>['Grain','Hops','Yeast','Misc','Water'].includes(i.tag));
  return{id:id(),name:str(r,'F_R_NAME'),brewer:str(r,'F_R_BREWER'),date:str(r,'F_R_DATE'),folder:str(r,'F_R_FOLDER_NAME'),type:pick(['extrato','parcial','grao','sidra','hidromel','vinho'],num(r,'F_R_TYPE'),'grao'),
    style:style(kid(r,'F_R_STYLE')||{kids:[]}),equip:equipment(kid(r,'F_R_EQUIPMENT')||{kids:[]}),mash:mash(kid(r,'F_R_MASH')),
    ingredients:src.map(ingredient),refIBU:src.map(i=>i.tag==='Hops'?num(i,'F_H_IBU_CONTRIB'):null),
    carb:{...carbonation(kid(r,'F_R_CARB')||{kids:[]}),vols:num(r,'F_R_CARB_VOLS',2.4)},age:age(kid(r,'F_R_AGE')||{kids:[]}),
    measured:{og:M('OG_MEASURED',same),fg:M('FG_MEASURED',same),volFerm:M('VOLUME_MEASURED',L),volBottle:M('FINAL_VOL_MEASURED',L),volBoil:M('BOIL_VOL_MEASURED',L),preBoil:M('OG_BOIL_MEASURED',same),mashPh:M('MASH_PH',same)},
    log:list(r,'AgeData').map(a=>({date:str(a,'Data').slice(0,10),temp:f2c(num(a,'F_AD_TEMP')),sg:num(a,'F_AD_GRAVITY')})),notes:str(r,'F_R_NOTES'),rating:num(r,'F_R_RATING')};
}
// Lê um arquivo inteiro e devolve o que houver nele
export function importFile(xml){
  const x=parse(xml),out={recipes:findAll(x,'Recipe').filter(r=>kid(r,'F_R_NAME')&&str(r,'F_R_NAME')&&kid(r,'F_R_EQUIPMENT')).map(recipe),grain:[],hop:[],yeast:[],misc:[],water:[],equip:[],mash:[],style:[],carb:[],age:[]};
  if(out.recipes.length)return out;
  const top=x.kids.flatMap(k=>{const d=kid(k,'Data');return d?d.kids:[]});
  for(const k of top){
    if(['Grain','Hops','Yeast','Misc','Water'].includes(k.tag)){const i=ingredient(k);if(i?.name)out[i.kind].push(i)}
    else if(k.tag==='Equipment')out.equip.push(equipment(k));else if(k.tag==='Mash')out.mash.push(mash(k));
    else if(k.tag==='Style')out.style.push(style(k));else if(k.tag==='Carbonation')out.carb.push(carbonation(k));else if(k.tag==='Age')out.age.push(age(k));
  }
  return out;
}
