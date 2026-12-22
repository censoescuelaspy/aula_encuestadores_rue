import {test} from "node:test";
import assert from "node:assert/strict";
import {seguimiento, sincronizarPruebas} from "../aula/avance.mjs";
const control = seguimiento({umbral:80,modulos:[{actividades:[{tipo:"sim",id:"sim_e1"}]}]});
const r = {version:3,fecha:"2026-12-22T12:00:00Z",mejor:50,ultimo:50,intentos:1,segundos:22};
test("Pruebas privadas: conserva ambos ejercicios y no duplica al recargar", async()=>{
  let sim={}, escrituras=0;
  const b={
    leerPruebas:async()=>({sim:structuredClone(sim)}),
    guardarPruebas:async(uid,data)=>{assert.equal(uid,"prueba");Object.assign(sim,data);escrituras++}
  };
  const sync=datos=>sincronizarPruebas(b,"prueba",control,datos);
  await sync({e1:r,quiz:r});
  await sync({plano_e1:{...r,fallos:4}});
  await sync(sim);
  assert.equal(escrituras,2);
  assert.deepEqual(Object.keys(sim),["e1","plano_e1"]);
  assert.equal(sim.plano_e1.fallos,4);
  await sync({e1:{...r,intentos:2,ultimo:0,fecha:"2026-12-22T12:01:00Z"}});
  assert.equal(sim.e1.mejor,50);
  assert.equal(sim.e1.ultimo,0);
});
test("Sin relectura válida no confirma el guardado",async()=>{
  const b={leerPruebas:async()=>({}),guardarPruebas:async()=>{}};
  await assert.rejects(sincronizarPruebas(b,"prueba",control,{e1:r}), /no confirmado/);
});
