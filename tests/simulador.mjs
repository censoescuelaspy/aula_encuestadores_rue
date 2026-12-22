import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const src = name => readFileSync("simulador/"+name+".js","utf8");
const datos = {window:{}};
vm.runInNewContext(src("sim_datos"), datos);
const {MODULOS, EJERCICIOS} = datos.window.RUE_SIM;
for(const ej of EJERCICIOS) test(ej.titulo,()=>{
  const storage = new Map();
  const noop=()=>{};
  const node={focus:noop,addEventListener:noop,querySelector:()=>node,classList:{toggle:noop},getContext:()=>new Proxy({},{get:()=>noop}),setAttribute:noop};
  const ctx={window:{...datos.window,addEventListener:noop,scrollTo:noop}, document:{...node,body:node},
    performance,URLSearchParams,location:{search:"?ej="+ej.id+"&modo=examen"},history:{replaceState:noop},
    sessionStorage:{getItem:()=>null,removeItem:noop},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)}};
  vm.runInNewContext(src("sim").replace("window.__sim = {","window.__sim = { validar, limpiarOcultos, finalizar,"),ctx);
  const motor=ctx.window.__sim, st=motor.estado();
  function registro(m,e,i){
    const saved=motor.limpiarOcultos(m,structuredClone(e));
    assert.deepEqual(Object.keys(motor.validar(m,saved)),[],m.id);
    return {uid:m.id+i,nombre:e._n || (m.id==="aula"?"Aula ":"Sanitario ")+(i+1),bp:e._bp,guardado:true,saved,draft:structuredClone(saved)};
  }
  for(const m of MODULOS){
    const exp=ej.esperado[m.id];
    if(m.ty==="form")st.forms[m.id]=registro(m,exp,0);
    else st.regs[m.id]=exp.map((e,i)=>registro(m,e,i)).reverse();
  }
  st.vinculos={F01:ej.id==="e4"?"taller0":ej.id==="e2"?"aula1":"aula0",F02:"revisar",P01:"bloque0"};
  const completo=motor.corregir();
  assert.equal(completo.pct,100,JSON.stringify(completo.filas.filter(f=>!f.ok)));
  const regs=st.regs;
  st.regs=Object.fromEntries(Object.keys(regs).map(k=>[k,[]]));
  const vacio=motor.corregir();
  assert.ok(vacio.pct<80);
  assert.ok(vacio.filas.length>=completo.filas.length);
  st.regs=regs;
  st.vinculos.F02="aula0";
  assert.ok(motor.corregir().pct<80);
  st.vinculos.F02="revisar";
  st.forms.general.draft.extra="sin guardar";
  assert.ok(motor.corregir().pct<80);
  delete st.forms.general.draft.extra;
  st.regs.sanitario[0].saved.dim.l/=100;
  st.regs.sanitario[0].draft.dim.l=st.regs.sanitario[0].saved.dim.l;
  assert.ok(motor.corregir().pct<80);
  motor.finalizar();
  const resultado=JSON.parse(storage.get("rue_sim_v2:invitado"))[ej.id];
  assert.equal(resultado.version,3);
  assert.equal(resultado.mejor,79);
  assert.equal(resultado.errores.sanitario,1);
});
