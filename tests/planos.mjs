import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
import {ficha,evaluar,comparar} from "../planos/motor.mjs";

const ctx = {window:{}};
vm.runInNewContext(readFileSync("simulador/sim_datos.js","utf8"),ctx);
for (const ej of ctx.window.RUE_SIM.EJERCICIOS) {
  test("Plano y RUE · "+ej.id,()=>{
    const base = ficha(ej);
    const x = new Map();
    const plano = base.map(b=>{
      if (["bloque","area"].includes(b.tipo)) return {...b};
      const inicio = x.get(b.planta) || 0;
      x.set(b.planta,inicio+b.l);
      return {...b,x:inicio,y:0};
    });
    const resultado = evaluar(base,plano);
    assert.deepEqual(resultado,{pct:100,errores:[],cumple:true});
    const aula = plano.find(p=>p.id==="aula0");
    const sanitario = plano.find(p=>p.id==="sanitario0");
    function cambio(p,parche) {
      return plano.map(q=>q===p?{...p,...parche}:q);
    }
    assert.ok(evaluar(base,cambio(sanitario,{a:sanitario.a+0.01})).cumple);
    for (const intento of [
      [],plano.slice(1), [...plano,aula], cambio(aula,{x:-1}), cambio(aula,{y:100}),
      cambio(sanitario,{x:0}), cambio(sanitario,{a:sanitario.a+0.011}),
      cambio(aula,{planta:"Exterior"}), cambio(aula,{puerta:""}), cambio(aula,{ventana:""}),
      cambio(aula,{foto:sanitario.foto}),cambio(aula,{l:NaN})
    ]) assert.ok(evaluar(base,intento).pct<80);

    const st={regs:{},vinculos:{F02:"revisar"}};
    for(const p of plano){
      const saved = ej.esperado[p.tipo][Number(p.id.slice(-1))];
      const uid="registro-"+p.id;
      const r={uid,nombre:p.nombre,bp:p.planta,guardado:true,saved:structuredClone(saved),draft:structuredClone(saved)};
      (st.regs[p.tipo]??=[]).push(r);
      if (p.id==="bloque0") st.vinculos.P01=uid;
      if (p.foto==="F01") st.vinculos.F01=uid;
    }
    assert.deepEqual(comparar(base,plano,st),[]);
    assert.ok(comparar(base,plano,null).length);
    assert.ok(comparar(base,cambio(aula,{a:aula.a+1}),st).length);
    st.regs.sanitario[0].saved.dim.l/=100;
    st.regs.aula[0].guardado=false;
    st.vinculos.F01="erroneo";
    st.vinculos.P01="erroneo";
    const errores=comparar(base,plano,st).join(" ");
    for(const mensaje of ["cm","sin guardar","cambios","P01","F01"]) assert.ok(errores.includes(mensaje));
  });
}
