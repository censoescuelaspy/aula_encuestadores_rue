// Geometría en metros. Las orientaciones y fotos adicionales son consignas
// didácticas, no mediciones ni documentos de escuelas reales.
const tipos = ["bloque", "area", "aula", "dependencia", "laboratorio", "taller", "sanitario"];
const interior = p => p.tipo !== "bloque" && p.tipo !== "area";
const normal = s => String(s ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().replace(/\s+/g," ");
const escala = tipo => tipo === "sanitario" ? 100 : 1;
const distancia = (v, w) => Number.isFinite(v) && v > 0 && Math.abs(v-w) <= 0.010000001;
const paredes = ["N", "E", "S", "O"];

export function ficha(ej) {
  const principal = ej.id === "e4" ? "taller0" : ej.id === "e2" ? "aula1" : "aula0";
  let turno = 0, consecutivo = 2;
  return tipos.flatMap(tipo => ej.esperado[tipo].map((r, i) => {
    const id = tipo + i;
    const nombre = r._n || tipo[0].toUpperCase() + tipo.slice(1) + " " + (i + 1);
    const planta = tipo === "bloque" ? nombre : tipo === "area" ? "Exterior" : r._bp;
    const d = tipo === "bloque" ? r.per : r.dim;
    const p = {id, nombre, tipo, planta, l:d.l/escala(tipo), a:d.a/escala(tipo), puerta:"", ventana:"", foto:""};
    if (interior(p)) {
      p.puerta = paredes[(turno+2)%4];
      p.ventana = paredes[turno++%4];
      p.foto = id === principal ? "F01" : "F" + String(++consecutivo).padStart(2, "0");
    }
    return p;
  }));
}

const margen = 1e-8;
function seCruzan(p,q) {
  return Math.min(p.x+p.l,q.x+q.l) - Math.max(p.x,q.x) > margen &&
         Math.min(p.y+p.a,q.y+q.a) - Math.max(p.y,q.y) > margen;
}

export function evaluar(base, piezas) {
  const errores = [], ambientes = [];
  let controles = 0, aciertos = 0;
  function revisar(ok, mensaje) {
    controles++;
    if (ok) aciertos++;
    else errores.push(mensaje);
  }
  revisar(piezas.every(p=>base.some(b=>b.id===p.id)), "Eliminá los elementos que no pertenecen a esta ficha.");
  for (const b of base) {
    const grupo = piezas.filter(p=>p.id===b.id), p = grupo[0];
    const etiqueta = b.nombre + (interior(b) ? " ("+b.planta+")" : "");
    revisar(grupo.length===1, etiqueta + (p ? ": registro duplicado." : ": falta dibujarlo."));
    // El denominador incluye también los controles de elementos ausentes.
    if (!p) { controles += interior(b) ? 7 : 3; continue; }
    revisar(p.tipo===b.tipo && normal(p.nombre)===normal(b.nombre) && p.planta===b.planta, etiqueta+": revisá el tipo, nombre y planta.");
    revisar(distancia(p.l,b.l), etiqueta+": revisá el largo en metros.");
    revisar(distancia(p.a,b.a), etiqueta+": revisá el ancho en metros.");
    if (!interior(b)) continue;
    revisar(p.puerta===b.puerta, etiqueta+": corregí la pared de la puerta.");
    revisar(p.ventana===b.ventana, etiqueta+": corregí la pared de la ventana.");
    revisar(p.foto===b.foto, etiqueta+": revisá la foto vinculada.");
    const bloque = piezas.find(q=>q.tipo==="bloque" && q.planta===p.planta);
    revisar(bloque && Number.isFinite(p.x) && Number.isFinite(p.y) && p.x>=0 && p.y>=0 &&
      p.x+p.l<=bloque.l+margen && p.y+p.a<=bloque.a+margen, etiqueta+": ubicá el ambiente dentro de su bloque.");
    for (const q of ambientes) {
      if (q.pieza.planta===p.planta && seCruzan(q.pieza,p)) errores.push(etiqueta+": se superpone con "+q.nombre+".");
    }
    ambientes.push({pieza:p,nombre:b.nombre});
  }
  // Una discrepancia de inventario, medida, ubicación, abertura o foto es crítica.
  const pct = Math.min(errores.length ? 79 : 100, Math.floor(100*aciertos/controles));
  return {pct, errores, cumple:pct>=80};
}

function metros(v,tipo) {
  return Number(String(v ?? "").trim().replace(",", "."))/escala(tipo);
}

// Contrasta registros reales del intento simulado, no las claves de respuesta.
// Nunca expone en los mensajes los textos libres ingresados en el RUE.
export function comparar(base, piezas, st) {
  if (!st?.regs) return ["Sin carga RUE disponible en este navegador para este ejercicio."];
  const errores = [];
  for (const tipo of tipos) {
    const cargados = Array.isArray(st.regs[tipo]) ? st.regs[tipo] : [];
    const esperados = base.filter(b=>b.tipo===tipo);
    if (cargados.length !== esperados.length) errores.push("RUE · "+tipo+": cantidad distinta de la ficha.");
    for (const b of esperados) {
      const p = piezas.find(q=>q.id===b.id);
      const titulo = b.nombre+" · ";
      if (!p) { errores.push(titulo+"falta en el plano."); continue; }
      const registros = cargados.filter(r=>normal(r.nombre)===normal(p.nombre) && (!interior(b) || r.bp===p.planta));
      if (registros.length!==1) { errores.push(titulo+"sin coincidencia única de nombre y planta en RUE."); continue; }
      const r = registros[0];
      if (b.foto==="F01" && (p.foto!=="F01" || !r.uid || st.vinculos?.F01!==r.uid)) errores.push(titulo+"revisá el destino de F01.");
      if (b.id==="bloque0" && (!r.uid || st.vinculos?.P01!==r.uid)) errores.push(titulo+"revisá el destino de P01.");
      if (!r.guardado || !r.saved) { errores.push(titulo+"sin guardar en RUE."); continue; }
      if (r.draft && JSON.stringify(r.draft)!==JSON.stringify(r.saved)) errores.push(titulo+"hay cambios sin guardar en RUE.");
      const d = tipo==="bloque" ? r.saved.per : r.saved.dim;
      if (!distancia(p.l,metros(d?.l,tipo)) || !distancia(p.a,metros(d?.a,tipo))) {
        errores.push(titulo+"las medidas no coinciden."+(tipo==="sanitario"?" Usá cm en RUE y m en el plano.":""));
      }
    }
  }
  if (st.vinculos?.F02!=="revisar") errores.push("RUE · F02 debe quedar pendiente de identificar.");
  return errores;
}
