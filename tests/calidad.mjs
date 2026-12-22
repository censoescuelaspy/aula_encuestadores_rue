import test from "node:test";
import assert from "node:assert/strict";
import { evaluarCalidad, talleres } from "../aula/calidad.mjs";

for (const [ruta, claves] of Object.entries({
  supervision: ["48,4","1","2","0","1"],
  gabinete: ["85","84","2","0","1"]
})) {
  test(ruta + ": soluciones y requisito crítico", () => {
    const perfecto = evaluarCalidad(ruta, claves);
    assert.equal(perfecto.pct,100);
    assert.equal(perfecto.cumple,true);
    assert.equal(evaluarCalidad(ruta,[]).pct,0);
    talleres[ruta].casos.forEach((c,i)=>{
      assert.ok(c.solucion && c.fuente);
      const intento = [...claves];
      intento[i] = c.opciones ? String((c.clave+1)%3) : "0";
      const r = evaluarCalidad(ruta,intento);
      assert.equal(r.pct,80);
      assert.equal(r.cumple,!c.critica);
    });
    assert.equal(evaluarCalidad(ruta,claves.slice(2)).cumple,false);
  });
}
test("decimales y unidades",()=>{
  assert.ok(evaluarCalidad("supervision",["48.4"]).aciertos[0]);
  assert.ok(!evaluarCalidad("supervision",["48,4%"]).aciertos[0]);
});
