// Una sola regla para participante, panel y CSV. Los checks antiguos del
// simulador no son nominativos y no sustituyen una nota por cuenta.
// Las pruebas se comparan con el servidor, sin reutilizar el progreso del curso.
export async function sincronizarPruebas(backend, uid, control, local) {
  const remoto = await backend.leerPruebas(uid);
  const estado = {done:{}, sim:{}};
  control.fusionar(estado, remoto.sim || {});
  const anteriores = {...estado.sim};
  if (control.fusionar(estado, local)) {
    const cambios = Object.fromEntries(Object.entries(estado.sim).filter(([id,r]) =>
      control.vigente(r) && r !== anteriores[id]));
    if (Object.keys(cambios).length) {
      await backend.guardarPruebas(uid, cambios);
      const confirmado = await backend.leerPruebas(uid);
      for (const [id,r] of Object.entries(cambios)) {
        const leido = confirmado.sim?.[id];
        if (!control.vigente(leido) || ["fecha","intentos","ultimo","mejor","segundos"].some(k=>leido[k]!==r[k]))
          throw Error("Resultado no confirmado");
      }
      return confirmado;
    }
  }
  return remoto;
}

export function seguimiento(D) {
  const sims = D.modulos.flatMap(m => m.actividades.filter(a => a.tipo === "sim"));
  const ids = sims.map(a => a.id.slice(4));
  const planos = ids.map(id => "plano_" + id);
  const simulaciones = [...ids, ...planos];
  const nota = v => Number.isInteger(v) && v >= 0 && v <= 100;
  const pasa = v => nota(v) && v >= D.umbral;
  const valido = r => r && nota(r.mejor) && nota(r.ultimo) && Number.isSafeInteger(r.intentos) &&
    r.intentos > 0 && Number.isFinite(Date.parse(r.fecha));
  const vigente = r => r?.version === 3 && valido(r);
  const simOk = (st, id) => vigente(st.sim?.[id]) && pasa(st.sim[id].mejor);
  const planosAprobados = st => planos.filter(id => simOk(st,id)).length;
  function validacionActual(st,oficial) {
    return oficial?.validado === true && ids.every(id=>{
      const r = st.sim[id];
      return simOk(st,id) && Date.parse(r.primerAprobado || r.fecha) <= oficial.fechaMs;
    });
  }
  function requisitos(st) {
    return D.modulos.flatMap(m => [
      {ok: st.done["lec_" + m.n] === true, t: "Lección " + m.n},
      ...m.quizIds.map(id => ({ok: pasa(st.quiz[id]?.mejor), t: D.quizzes[id].titulo})),
      ...m.actividades.filter(a => a.tipo === "sim" || a.id === "m11_sim")
        .map(a => ({ok: a.tipo === "sim" ? simOk(st, a.id.slice(4)) : st.done[a.id] === true, t: a.titulo}))
    ]);
  }
  function pendientes(st) {
    return [...requisitos(st), {ok: pasa(st.quiz.final?.mejor), t: "Evaluación final"}]
      .filter(x => !x.ok).map(x => x.t);
  }
  function fusionar(st, local) {
    let cambio = false;
    for (const id of simulaciones) {
      const r = local[id], prev = st.sim[id];
      if (vigente(r)) {
        // Una nota histórica no compite con la versión corregida. Los detalles
        // corresponden al último intento, aun si la mejor nota es anterior.
        const actual = vigente(prev);
        const reciente = !actual || Date.parse(r.fecha) > Date.parse(prev.fecha) ||
          (Date.parse(r.fecha) === Date.parse(prev.fecha) && r.intentos > prev.intentos);
        if (reciente || r.mejor > prev.mejor) {
          const historico = actual ? prev.historico : prev;
          st.sim[id] = {...(reciente ? r : prev), mejor: actual ? Math.max(prev.mejor, r.mejor) : r.mejor,
            historico: historico ?? r.historico ?? null};
          cambio = true;
        }
      } else if (!prev && valido(r)) {
        st.sim[id] = {...r};
        cambio = true;
      }
      if (simOk(st, id)) st.done["sim_" + id] = true;
      else delete st.done["sim_" + id];
    }
    return cambio;
  }
  return {ids, planos, planosAprobados, requisitos, pendientes, fusionar, simOk, vigente, validacionActual};
}
