// Base inicial pequena (valores típicos de fichas técnicas). Some ao importar seus dados.
import {randomUUID as id} from 'node:crypto';
const t=a=>a.trim().split('\n').map(l=>l.split('|'));const L=o=>({id:id(),seed:true,...o});
export function seed(){
 const grain=t(`Malte Pilsen|grao|80|2|mostura
Malte Pale Ale|grao|79|3|mostura
Malte de Trigo|grao|83|2|mostura
Malte Munich|grao|78|9|mostura
Malte Vienna|grao|78|4|mostura
Malte Acidulado|grao|59|3|mostura
Caramelo 40L|grao|74|40|mostura
Caramelo 60L|grao|74|60|mostura
Caramelo 120L|grao|72|120|mostura
Malte Chocolate|grao|65|350|mostura
Malte Black|grao|55|500|mostura
Cevada Torrada|grao|55|300|mostura
Aveia em Flocos|grao|80|1|mostura
Trigo em Flocos|grao|77|2|mostura
Milho em Flocos|grao|80|1|mostura
Extrato Líquido Claro|extrato|78|8|fervura
Extrato Seco Claro|extrato-seco|95|8|fervura
Açúcar Cristal|acucar|100|0|fervura
Dextrose|acucar|91|0|fervura
Mel|mel|75|5|fervura`).map(([name,type,y,c,use])=>L({kind:'grain',name,type,use,yield:+y,color:+c,amount:500,lateMin:0,price:0,stock:0}));
 const hop=t(`Cascade|5.5|ambos
Centennial|10|ambos
Citra|12|aroma
Columbus|14|amargor
Magnum|12.5|amargor
Mosaic|12|ambos
Amarillo|9|aroma
Galaxy|14|ambos
Saaz|3.8|aroma
Hallertau Mittelfrüh|4|aroma
Tettnang|4.5|aroma
East Kent Goldings|5|aroma
Fuggles|4.5|aroma
Simcoe|13|ambos
Nelson Sauvin|12|ambos`).map(([name,a,type])=>L({kind:'hop',name,alpha:+a,beta:4,hsi:35,type,form:'pellet',use:'fervura',amount:20,time:60,dryDays:0,wpTemp:90,price:0,stock:0}));
 const yeast=t(`Ale Americana seca|ale|78|82|18|24
Ale Inglesa seca|ale|72|76|15|20
Lager seca|lager|80|84|9|15
Trigo Bávara seca|trigo|73|77|18|24
Belga seca|ale|78|85|18|28`).map(([name,type,a,b,c,d])=>L({kind:'yeast',name,lab:'',product:'',type,form:'seca',amount:1,cells:200,attMin:+a,attMax:+b,tempMin:+c,tempMax:+d,price:0,stock:0}));
 const misc=t(`Whirlfloc|clarificante|fervura|un|1|15
Semente de Coentro|especiaria|fervura|g|15|5
Casca de Laranja|especiaria|fervura|g|20|5
Nutriente de Levedura|outro|fervura|g|5|10
Gelatina|clarificante|secundaria|g|3|0`).map(([name,type,use,unit,a,tm])=>L({kind:'misc',name,type,use,unit,amount:+a,time:+tm,timeUnit:'min',price:0,stock:0}));
 const water=t(`Água destilada / osmose|7|0|0|0|0|0|0
Perfil leve (Pilsen)|7|10|3|3|4|4|15
Perfil equilibrado|7.5|60|8|15|75|60|60
Perfil lupulado|7.5|110|15|15|250|50|50
Perfil maltado|7.5|80|10|25|60|120|80`).map(([name,ph,ca,mg,na,so4,cl,hco3])=>L({kind:'water',name,amount:30,ph:+ph,ca:+ca,mg:+mg,na:+na,so4:+so4,cl:+cl,hco3:+hco3}));
 const eq=(name,o)=>L({name,batch:20,boilTime:60,boilOff:3,trub:2,coolPct:4,topUpKettle:0,topUp:0,fermLoss:1,eff:70,hopUtil:100,altitude:0,wpTime:0,wpCarry:true,tunVol:36,tunMass:4000,tunHeat:.12,deadspace:0,tunAddition:0,calcBoil:true,...o});
 const st=(...s)=>s.map(([name,temp,time,type='temperatura',water=0])=>({name,temp,time,type,water,rise:10}));const m=(name,o,...s)=>L({name,grainTemp:22,tunTemp:22,spargeTemp:76,biab:false,adjEquip:true,deadWater:0,steps:st(...s),...o});
 const S=(name,code,...r)=>L({name,code,category:'',guide:'BJCP',og:r[0],fg:r[1],ibu:r[2],srm:r[3],abv:r[4],co2:r[5]||[2.3,2.8],notes:''});
 return {grain,hop,yeast,misc,water,
  equip:[eq('Panela 36 L — lote 20 L',{}),eq('BIAB 50 L — lote 20 L',{tunVol:50,eff:68}),eq('Lote 40 L',{batch:40,boilOff:5,tunVol:70,trub:3}),eq('Extrato 20 L',{tunVol:0,tunMass:0,topUp:8})],
  mash:[m('Infusão simples 67 °C',{},['Sacarificação',67,60,'infusao',15],['Mash out',76,10]),m('Corpo leve 64 °C',{},['Sacarificação',64,75,'infusao',15],['Mash out',76,10]),m('Corpo alto 69 °C',{},['Sacarificação',69,45,'infusao',15],['Mash out',76,10]),m('BIAB 66 °C',{biab:true},['Sacarificação',66,60,'infusao',28],['Mash out',76,10])],
  style:[S('American IPA','21A',[1.056,1.07],[1.008,1.014],[40,70],[6,14],[5.5,7.5]),S('American Pale Ale','18B',[1.045,1.06],[1.01,1.015],[30,50],[5,10],[4.5,6.2]),S('Blonde Ale','18A',[1.038,1.054],[1.008,1.013],[15,28],[3,6],[3.8,5.5]),S('Weissbier','10A',[1.044,1.053],[1.008,1.014],[8,15],[2,6],[4.3,5.6],[3.3,4.5]),S('Witbier','24A',[1.044,1.052],[1.008,1.012],[8,20],[2,4],[4.5,5.5]),S('German Pils','5D',[1.044,1.05],[1.008,1.013],[22,40],[2,4],[4.4,5.2]),S('Irish Stout','15B',[1.036,1.044],[1.007,1.011],[25,45],[25,40],[4,5]),S('Cream Ale','1C',[1.042,1.055],[1.006,1.012],[8,20],[2,5],[4.2,5.6])],
  carb:[L({name:'Açúcar comum na garrafa',type:'priming',temp:20,rate:109.9,primer:'Açúcar'}),L({name:'Dextrose na garrafa',type:'priming',temp:20,rate:100,primer:'Dextrose'}),L({name:'Barril com CO₂',type:'keg',temp:4,rate:100,primer:'CO₂ forçado'})],
  age:[L({name:'Ale',stages:[{name:'Primária',days:7,temp:19,tempEnd:19},{name:'Maturação',days:14,temp:19,tempEnd:19}]}),L({name:'Lager',stages:[{name:'Primária',days:12,temp:11,tempEnd:11},{name:'Diacetil',days:3,temp:16,tempEnd:16},{name:'Maturação',days:28,temp:2,tempEnd:2}]})],recipes:[],opts:{}};
}
