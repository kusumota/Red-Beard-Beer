// O app do iPhone precisa da lista completa de arquivos e da mesma versão em todos os lugares
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const le=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8'),sw=le('public/sw.js'),v=JSON.parse(le('package.json')).version;
test('versão igual em todos os arquivos',()=>{
  assert.ok(sw.includes(`VERSAO='${v}'`));assert.ok(le('instalador/Instalador.cs').includes(`Versao="${v}"`));
  for(const f of ['instalador/Instalador.cs','programa/Janela.cs'])assert.ok(le(f).includes(`"${v}.0"`),f);
});
test('todos os arquivos ficam guardados para abrir sem internet',()=>{
  const L=eval(sw.match(/ARQ=(\[.*?\]);/)[1]).filter(a=>a!=='./').sort();
  assert.deepEqual(L,fs.readdirSync(new URL('../public/',import.meta.url)).filter(f=>f!=='sw.js'&&f!=='icone.ico').sort());
});
