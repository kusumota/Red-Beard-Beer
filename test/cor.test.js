import test from 'node:test';import assert from 'node:assert/strict';import {srmHex} from '../public/calc.js';
const rgb=s=>srmHex(s).match(/[0-9a-f]{2}/g).map(x=>parseInt(x,16)),luz=s=>{const[r,g,b]=rgb(s);return .299*r+.587*g+.114*b};
test('a cor escurece sempre e nunca fica vermelha nas cervejas escuras',()=>{
  for(let s=0;s<40;s++)assert.ok(luz(s+1)<luz(s),'SRM '+s);
  for(let s=24;s<=60;s++){const[r,,b]=rgb(s);assert.ok(r-b<40,'SRM '+s)}
  assert.equal(srmHex(24),'#492726');assert.equal(srmHex(60),srmHex(40));assert.match(srmHex(undefined),/^#[0-9a-f]{6}$/);
});
