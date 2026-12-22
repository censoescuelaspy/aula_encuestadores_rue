/* Aula de encuestadores · Magicplan e instrumento RUE.
   Derivada del aula virtual del curso de Visualización de Datos (FACET-UNC): misma capa de datos (backend.js),
   mismos estilos y efectos; vistas adaptadas a lecciones paso a paso, quizzes, casos de práctica y constancia. */
import { talleres, evaluarCalidad } from "./calidad.mjs";
import { seguimiento, sincronizarPruebas } from "./avance.mjs";
import { crearBackend, msgError } from "./backend.js";
import { heroHtml, afterRender, initFx } from "./fx.js";
(async () => {
"use strict";
const D = window.CURSO, C = D.config, UMBRAL = D.umbral;
const MOSTRAR_PENDIENTES = C.mostrar_pendientes !== false;

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? "").replace(/[&<>"']/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
const empty = () => ({ done: {}, quiz: {}, leccion: {}, sim: {} });
let S = empty(), USER = null, PERFIL = null, ES_DOC = false, ocupado = false, B;
const KINV = "rue_invitado", RUTAS_INV = ["", "modulo", "recursos", "casos", "simulador", "planos", "calidad"];
let INV = false; try { INV = sessionStorage.getItem(KINV) === "1"; } catch {}
const setInv = v => { INV = !!v; try { v ? sessionStorage.setItem(KINV, "1") : sessionStorage.removeItem(KINV); } catch {} };
let tmr;
const persist = () => { if (!USER || !PERFIL) return; clearTimeout(tmr); tmr = setTimeout(flush, 400); };
const flush = () => {
  clearTimeout(tmr); tmr = null;
  if (USER?.emailVerified && PERFIL && !PERFIL.virtual)
    return B.guardarProgreso(USER.uid, S).catch(e => aviso("No se guardó el avance: " + msgError(e), "bad"));
};
addEventListener("pagehide", () => { if (tmr) flush(); });
function aviso(msg, tipo = "ok") { const t = $("#toast"); t.textContent = msg; t.className = "show " + tipo; clearTimeout(aviso.t); aviso.t = setTimeout(() => t.className = "", 4500); }
const nombreCompleto = p => `${p?.nombres || ""} ${p?.apellidos || ""}`.trim();
const slug = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9]+/g, "_").replace(/^_|_$/g, "");
const bar = (p, cls = "") => `<div class="bar ${cls}" role="progressbar" aria-valuenow="${Math.round(p * 100)}" aria-valuemin="0" aria-valuemax="100"><i style="width:${Math.round(p * 100)}%"></i></div>`;
const conf = x => x && MOSTRAR_PENDIENTES ? '<span class="tag warn conf" title="Contenido supuesto en el borrador: validar con el instrumento oficial">⚠ A confirmar</span>' : "";
const limpiar = t => MOSTRAR_PENDIENTES ? t : String(t).replace(/^⚠\s*/, "");
const MODS = D.modulos, modulo = n => MODS.find(m => m.n === n);
const BLOQUE_ICO = { "Inicio": "🧭", "Magicplan": "📐", "Cuestionario RUE": "📋", "App web CIALPA": "🗂️", "Práctica": "🧪" };
const N_CASOS = MODS.find(m => m.bloque === "Práctica")?.n;

/* ---------- avance ---------- */
const aprobado = (id, st = S) => (st.quiz[id]?.mejor ?? -1) >= UMBRAL;
function progMod(m, st = S) {
  const obligatorias = m.actividades.filter(a => a.tipo === "sim" || a.id === "m11_sim");
  const items = 1 + obligatorias.length + m.quizIds.length;
  const done = (st.done["lec_" + m.n] ? 1 : 0) + obligatorias.filter(a => st.done[a.id]).length + m.quizIds.filter(id => aprobado(id, st)).length;
  return { done, items, pct: done / items };
}
const progTotal = (st = S) => 1 - control.pendientes(st).length / (control.requisitos(st).length + 1);
const control = seguimiento(D);
const requisitos = (st = S) => control.requisitos(st);
const certificado = (st = S) => control.pendientes(st).length === 0;
const pendientes = st => control.pendientes(st).join("; ");
const simModulos = {general:"General", servicios:"Servicios", electricidad:"Electricidad", bloque:"Bloques y plantas", area:"Recreación", aula:"Aula", dependencia:"Dependencias", laboratorio:"Laboratorio", taller:"Taller", sanitario:"Sanitarios", evidencias:"Evidencias", navegacion:"Navegación"};
const simResumen = st => control.ids.map(id => id.toUpperCase() + ": " + simNota(st.sim[id])).join(" · ");
function simNota(r) {
  if (control.vigente(r)) return `Mejor examen: ${r.mejor}% · ${r.intentos} intento(s)`;
  return r ? "Histórico sin acreditación" : "Sin examen";
}
function simEnlaces(id, url = SIM_URL) {
  return `<div class="row" style="margin-top:.5rem">${Object.entries({guia:"Con guía",practica:"Práctica",examen:"Examen"}).map(([modo,label]) =>
    `<a class="btn sm ${modo==="examen"?"":"sec"}" href="${url}?ej=${esc(id)}&amp;modo=${modo}">${label}</a>`).join("")}</div>`;
}
function simDetalle(st) {
  const resumen = esc(simResumen(st));
  const filas = control.ids.map(id => {
    const r = st.sim[id];
    if (!control.vigente(r)) return "";
    const datos = Object.entries(simModulos).map(([k,t]) => `<tr><td>${t}</td><td>${esc(r.tiempos?.[k] ?? "–")}</td><td>${esc(r.errores?.[k] ?? "–")}</td></tr>`).join("");
    return `<p><b>${id.toUpperCase()}</b> · Último examen: ${r.ultimo}% · ${esc(r.segundos ?? "–")} s</p>
      <table><thead><tr><th>Módulo</th><th>Segundos</th><th>Errores</th></tr></thead><tbody>${datos}</tbody></table>`;
  }).join("");
  return filas ? `<details><summary>${resumen} · Ver último intento por módulo</summary>${filas}</details>` : resumen;
}
function simCSV(st) {
  return Object.fromEntries(control.ids.flatMap(id => {
    const r = st.sim[id], x = control.vigente(r) ? r : null;
    return Object.entries({
      mejor:x?.mejor, intentos:x?.intentos, fecha:x?.fecha, ultimo:x?.ultimo,
      segundos:x?.segundos, historico_no_acredita:x ? x.historico?.mejor : r?.mejor,
      ...Object.fromEntries(Object.keys(simModulos).flatMap(k => [
        [k+"_segundos",x?.tiempos?.[k]], [k+"_errores",x?.errores?.[k]]
      ]))
    }).map(([key,v]) => [id+"_"+key,v]);
  }));
}
function descargar(nombre, texto, mime = "text/csv") {
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([texto], { type: mime + ";charset=utf-8" })); a.download = nombre;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}

/* ---------- simulador del RUE (página aparte, resultados en este navegador) ---------- */
const SIM_URL = "../simulador/", PLANOS_URL = "../planos/";
const prueba = () => ES_DOC && USER?.emailVerified && B.modo === "firebase";
let pruebas = {}, errorPrueba = false;
const estadoSim = () => prueba() ? {sim:pruebas.sim || {}} : S;
function panelPruebas(detalle=false) {
  if (!prueba()) return "";
  const fecha = pruebas.actualizado?.toDate?.().toLocaleString("es-PY",{timeZone:"America/Asuncion"});
  return `<section class="card note"><h2>Mis pruebas de supervisión</h2>
    <p>Solo para tu cuenta. No cuentan para estadísticas, CSV ni certificados. Entregá en modo Examen y volvé al aula.</p>
    <p role="status">${errorPrueba ? "Sin confirmación de Firebase. Volvé a actualizar con conexión." :
      fecha ? "Confirmado por Firebase · " + esc(fecha) + " (Asunción)" : "Sin pruebas guardadas en Firebase."}</p>
    ${detalle && !errorPrueba ? `<h3>RUE</h3>${simDetalle(estadoSim())}<h3>Magicplan</h3>${detallePlanos(estadoSim())}` : ""}
    <div class="row"><a href="#/simulador">Probar RUE</a><a href="#/planos">Probar Magicplan</a>
    <a href="#/docente">Panel de supervisión</a></div></section>`;
}
async function syncSim(tk) {
  if (prueba()) {
    const uid = USER.uid, cuenta = "prueba:" + uid, key = "rue_sim_v2:" + cuenta;
    try {
      sessionStorage.setItem("rue_sim_actual", cuenta);
      sessionStorage.removeItem("rue_sim_enlace");
      const original = localStorage.getItem(key);
      const datos = await sincronizarPruebas(B, uid, control, JSON.parse(original || "{}"));
      if (tk !== renderTk || uid !== USER?.uid) return;
      if (original === localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(datos.sim || {}));
      pruebas = datos;
      errorPrueba = false;
    } catch {
      if (tk === renderTk) { pruebas = {}; errorPrueba = true; }
    }
    return;
  }
  const cuenta = USER?.emailVerified && PERFIL && !PERFIL.virtual ? B.modo + ":" + USER.uid : "invitado";
  try {
    sessionStorage.setItem("rue_sim_actual", cuenta);
    sessionStorage.removeItem("rue_sim_enlace");
    if (cuenta === "invitado") return;
    const key = "rue_sim_v2:" + cuenta;
    const local = JSON.parse(localStorage.getItem(key) || "{}");
    if (control.fusionar(S, local)) flush();
    localStorage.setItem(key, JSON.stringify(S.sim));
  } catch { aviso("No se pudo sincronizar el simulador en este navegador.", "bad"); }
}
document.addEventListener("click", ev => {
  if (!ev.target.closest('a[href^="../simulador/"], a[href^="../planos/"]')) return;
  if (tmr) flush();
  sessionStorage.setItem("rue_sim_enlace", sessionStorage.getItem("rue_sim_actual") || "invitado");
});
addEventListener("pageshow", ev => { if (ev.persisted) location.reload(); });
function cargarSimDatos() {
  if (window.RUE_SIM) return Promise.resolve(window.RUE_SIM);
  return new Promise(ok => { const sc = document.createElement("script"); sc.src = SIM_URL + "sim_datos.js?v=3"; sc.onload = () => ok(window.RUE_SIM || null); sc.onerror = () => ok(null); document.head.appendChild(sc); });
}
function resumenPlanos(st) {
  const n = control.planosAprobados(st);
  return `${n}/${control.planos.length} exámenes de planos aprobados`;
}

function detallePlanos(st) {
  return `<details><summary>${resumenPlanos(st)}</summary>${control.planos.map(id=>{
    const r = st.sim[id];
    return `<p><b>${id.slice(6).toUpperCase()}</b> · ${esc(simNota(r))}${control.vigente(r) ?
      `<br>Último: ${r.ultimo}% · ${esc(r.segundos ?? "–")} s · Fallos: ${esc(r.fallos ?? "–")} · Cruce RUE: ${esc(r.cruce ?? "Sin ficha")}` : ""}</p>`;
  }).join("")}</details>`;
}

function csvPlanos(st) {
  const datos = {planos_aprobados:control.planosAprobados(st)};
  for (const id of control.planos) {
    const r = st.sim[id];
    for (const campo of ["mejor","ultimo","intentos","fecha","segundos","fallos","cruce"]) {
      datos[id+"_"+campo] = control.vigente(r) ? r[campo] : "";
    }
  }
  return datos;
}

async function vPlanos() {
  const estado = estadoSim();
  const SIM = await cargarSimDatos();
  const tarjetas = SIM ? SIM.EJERCICIOS.map(e=>{
    const id = "plano_"+e.id;
    return `<section class="card"><span class="tag">${esc(e.id.toUpperCase())} · ${esc(e.nivel)}</span>
      <h3>${esc(e.titulo)}</h3><p>${esc(e.resumen)}</p>
      <p>Plano: ${esc(simNota(estado.sim[id]))} ${control.simOk(estado,id)?"✅":""}</p>
      ${simEnlaces(e.id, PLANOS_URL)}
      <p class="muted">RUE: ${esc(simNota(estado.sim[e.id]))}</p><a href="${SIM_URL}?ej=${esc(e.id)}&amp;modo=examen">Abrir examen RUE de esta escuela</a></section>`;
  }).join("") : `<p>No se pudieron cargar las escuelas. Revisá tu conexión y recargá la página.</p>`;
  return `<h1>Simulador de planos · Magicplan</h1>
    <p class="sub">Dibujá la escuela, ubicá los ambientes y vinculá las fotos. Esta práctica del aula no sustituye la aplicación Magicplan ni envía datos al MEC.</p>
    <div class="card note"><b>${resumenPlanos(estado)}</b><p>Empezá con guía y practicá sin nota. Cada examen requiere ${UMBRAL} % y ningún error crítico. Se evalúa por separado y no cambia la constancia general.</p>
    ${prueba() ? panelPruebas() : !USER || PERFIL?.virtual ? `<b>Sin matrícula activa en esta vista:</b> la práctica no acredita avance. ${!USER ? '<a href="#/acceso">Ingresar</a>' : ''}` :
    `Volvé al aula al terminar para registrar tu nota. ${B.modo==="demo"?"En demostración se guarda solo en este navegador.":"Esperá a que se sincronice antes de cambiar de dispositivo."}`}</div>
    <p>Para comparar con el <a href="#/simulador">simulador RUE</a>, guardá la ficha del examen de la misma escuela en este navegador. El cruce es informativo y no condiciona tu nota.</p>
    <div class="grid">${tarjetas}</div>`;
}

async function vSimulador() {
  const SIM = await cargarSimDatos(), r = estadoSim().sim;
  const tarjetas = SIM ? SIM.EJERCICIOS.map(e => { const x = r[e.id];
    return `<div class="card"><span class="tag">${esc(e.nivel)}</span><h3 style="margin:.4rem 0 .2rem">${esc(e.titulo)}</h3><p class="muted" style="margin:0 0 .5rem">${esc(e.resumen)}</p>
      <div class="muted">${esc(simNota(x))} ${control.simOk(estadoSim(),e.id) ? "✅" : ""}</div>${simEnlaces(e.id)}</div>`; }).join("")
    : `<div class="card">No se pudo cargar la lista de ejercicios. <a href="${SIM_URL}">Abrí el simulador</a>.</div>`;
  return `<h1>🖥️ Simulador del RUE</h1><p><a href="#/planos">Dibujar estas escuelas en el simulador de planos</a></p>
  <p class="sub">Una copia de práctica de las pantallas del RUE para ensayar la carga del Relevamiento de Infraestructura antes de salir a campo.</p>
  <div class="card note"><b>Cómo funciona.</b> Cada ejercicio trae una <b>ficha de campo</b> de una escuela ficticia. Ingresás con el usuario de práctica, cargás los datos como en el sistema real, guardás cada módulo y pedís la corrección. Los modos con guía y práctica no acreditan avance. Solo cuenta el examen: mínimo ${UMBRAL} % en cada uno de los cuatro ejercicios, sin omisiones esenciales ni errores críticos. Las notas anteriores a esta versión se conservan como histórico y no acreditan el módulo ${N_CASOS}.
  <div class="muted" style="margin-top:.4rem">${prueba() ? panelPruebas() : !USER || PERFIL?.virtual ? "Sin matrícula: podés practicar, pero no registrar notas." : "Volvé al aula después de cada ejercicio para registrar la nota. " + (B.modo === "demo" ? "Solo en este navegador, no hay seguimiento remoto." : "Esperá a sincronizar antes de cambiar de dispositivo.")}</div></div>
  <div class="grid">${tarjetas}
    <div class="card"><span class="tag">Sin nota</span><h3 style="margin:.4rem 0 .2rem">Modo libre</h3><p class="muted" style="margin:0 0 .5rem">Recorré todas las pantallas para conocerlas, sin ficha ni corrección.</p><a class="btn sm sec" href="${SIM_URL}?ej=libre">Abrir</a></div></div>
  ${SIM && MOSTRAR_PENDIENTES ? `<h2>⚠ Supuestos del simulador</h2><div class="card"><ul style="margin:0;padding-left:1.2rem">${SIM.SUPUESTOS.map(x => `<li>${esc(x)}</li>`).join("")}</ul></div>` : ""}`;
}

/* ---------- navegación ---------- */
function navHtml(ruta) {
  const it = (h, t, extra = "") => `<a href="#${h}" ${ruta === h ? 'aria-current="page"' : ""}><span>${t}</span>${extra}</a>`;
  let h = it("/", "🏠 Inicio");
  let bloque = "";
  MODS.forEach(m => {
    if (m.bloque !== bloque) { bloque = m.bloque; h += `<div class="grp">${BLOQUE_ICO[bloque] || ""} ${esc(bloque)}</div>`; }
    const p = USER ? progMod(m) : null;
    h += it(`/modulo/${m.n}`, `${m.n}. ${esc(m.corto)}`, p ? `<span class="dot">${p.pct >= 1 ? "✅" : Math.round(p.pct * 100) + "%"}</span>` : "");
  });
  h += `<div class="grp">🖥️ Práctica guiada</div>` + it("/simulador", "🖥️ Simulador del RUE");
  h += it("/planos", "📐 Planos · Magicplan");
  h += it("/calidad", "🔎 Control de calidad");
  h += `<div class="grp">🎓 Cierre</div>` + it("/final", "📝 Evaluación final", USER ? `<span class="dot">${aprobado("final") ? "✅" : ""}</span>` : "") + it("/notas", "📊 Mi avance y constancia");
  h += `<div class="grp">Apoyo</div>` + it("/recursos", "📚 Recursos y glosario");
  if (USER) h += `<div class="grp">Cuenta</div>` + it("/perfil", "👤 Mi perfil") + (ES_DOC ? it("/docente", "🧑‍🏫 Panel de supervisión") : "");
  else h += `<div class="grp">Cuenta</div>` + it("/acceso", "🔑 Ingresar o crear cuenta");
  $("#nav").innerHTML = h;
  $("#user").textContent = USER ? (PERFIL?.nombres || "").split(" ")[0] || "Mi cuenta" : "Ingresar";
  $("#user").setAttribute("href", USER ? "#/perfil" : "#/acceso");
}
function sincronizarMenu() {
  const menu = $("#menu"), side = $("#side"), abierto = side.classList.contains("open");
  side.inert = document.body.classList.contains("guest") || (matchMedia("(max-width: 820px)").matches && !abierto);
  menu.setAttribute("aria-expanded", String(abierto)); menu.setAttribute("aria-label", abierto ? "Cerrar menú" : "Abrir menú");
}

/* ---------- inicio ---------- */
const bannerBorrador = () => MOSTRAR_PENDIENTES ? `<div class="note"><b>Versión borrador para ensayo.</b> Las piezas marcadas ${conf(true)} son supuestos que el equipo técnico debe validar contra el instrumento RUE oficial y la configuración de Magicplan del proyecto.</div>` : "";
function tarjetasModulos(conAvance) {
  let html = "", bloque = "";
  MODS.forEach(m => {
    if (m.bloque !== bloque) { if (bloque) html += "</div>"; bloque = m.bloque; html += `<h2>${BLOQUE_ICO[bloque] || ""} ${esc(bloque)}</h2><div class="grid">`; }
    const p = progMod(m);
    html += `<a class="card link" href="#/modulo/${m.n}"><div class="row" style="justify-content:space-between"><span class="tag">Módulo ${m.n} · ${esc(m.duracion)}</span>${conAvance && p.pct >= 1 ? '<span class="tag ok">Completo</span>' : ""}</div>
      <h3 style="margin-top:.5rem">${esc(m.titulo)}</h3><p class="muted" style="margin:.3rem 0 .5rem">${esc(m.resumen)}</p>${conAvance ? `${bar(p.pct, p.pct >= 1 ? "ok" : "")}<span class="muted">${p.done}/${p.items} completado</span>` : ""}</a>`;
  });
  return html + "</div>";
}
function vInicio() {
  const sig = MODS.find(m => progMod(m).pct < 1), pt = progTotal();
  const quizOk = Object.keys(D.quizzes).filter(id => aprobado(id)).length;
  return `${heroHtml(pt, esc((PERFIL?.nombres || "").split(" ")[0]))}
  ${bannerBorrador()}
  <div class="kpis">
    <div class="card"><div class="muted">Avance del curso</div><div class="big">${Math.round(pt * 100)}%</div>${bar(pt)}</div>
    <div class="card"><div class="muted">Quizzes y casos aprobados</div><div class="big">${quizOk}/${Object.keys(D.quizzes).length}</div><div class="muted">se aprueba con ${UMBRAL}% o más</div></div>
    <div class="card"><div class="muted">Constancia</div><div class="big">${certificado() ? "✅" : "—"}</div><div class="muted">${certificado() ? '<a href="#/notas">Ver e imprimir</a>' : "al completar todo y aprobar la evaluación final"}</div></div>
  </div>
  ${sig ? `<h2>Próximo paso</h2><a class="card link" href="#/modulo/${sig.n}"><span class="tag">Módulo ${sig.n}</span><h3>${esc(sig.titulo)}</h3><p class="muted" style="margin:.3rem 0 0">${esc(sig.resumen)}</p></a>`
        : `<div class="card"><b>¡Completaste los ${MODS.length} módulos!</b> ${aprobado("final") ? 'Tu constancia está en <a href="#/notas">Mi avance</a>.' : 'Ya podés rendir la <a href="#/final">evaluación final</a>.'}</div>`}
  ${tarjetasModulos(true)}
  <h2>Cómo funciona esta aula</h2>
  <div class="card"><ol style="margin:0;padding-left:1.2rem">
   <li><b>Estudiá</b> cada módulo paso a paso. Está pensado para leer en el celular, en sesiones cortas.</li>
   <li><b>Practicá</b> en Magicplan con tu propio proyecto de práctica y marcá las actividades.</li>
   <li><b>Dibujá</b> las cuatro escuelas en el <a href="#/planos">simulador de planos</a> y compará el resultado con la ficha RUE.</li>
   <li><b>Ensayá</b> la carga de datos en el <a href="#/simulador">Simulador del RUE</a>, con escuelas ficticias y corrección automática.</li>
   <li><b>Respondé</b> el quiz de cada módulo y los casos de campo; reintentos ilimitados, cuenta tu mejor resultado.</li>
   <li><b>Rendí</b> la evaluación final y descargá tu constancia en <a href="#/notas">Mi avance</a>.</li></ol>
   <p class="muted" style="margin-bottom:0">${B.modo === "demo" ? "Demostración local: usá datos ficticios. El avance no se envía a supervisión." : "El supervisor puede consultar tus resultados guardados."}</p></div>`;
}
function vInicioInvitado() {
  return `${heroHtml(null)}
  <div class="card note"><b>Estás viendo el aula como invitado.</b> Podés recorrer las lecciones y los recursos. Para responder quizzes, marcar tu avance y obtener la constancia necesitás una cuenta.
   <span class="row" style="margin-top:.5rem"><a class="btn sm" href="#/acceso">Ingresar</a><a class="btn sm sec" href="#/registro">Crear cuenta</a></span></div>
  ${bannerBorrador()}${tarjetasModulos(false)}`;
}

/* ---------- módulo: lección paso a paso ---------- */
function pasoHtml(m, i) {
  const p = m.pasos[i];
  return `<div class="lec-paso">
    <div class="row" style="justify-content:space-between"><span class="muted">Paso ${i + 1} de ${m.pasos.length}</span>${conf(p.confirmar)}</div>
    <h3>${esc(p.t)}</h3>
    <ul class="lec-txt">${p.txt.map(t => `<li>${esc(t)}</li>`).join("")}</ul>
    ${p.tip ? `<div class="lec-tip"><b>💡 Consejo:</b> ${esc(p.tip)}</div>` : ""}
    ${p.alerta ? `<div class="lec-alerta"><b>${p.alerta.startsWith("⚠") ? "Pendiente de validar:" : "⚠ Atención:"}</b> ${esc(limpiar(p.alerta))}</div>` : ""}
    ${(p.img || []).length ? `<div class="lec-imgs">${p.img.map(f => `<figure><button type="button" class="lec-img" data-zoom="${esc(f.src)}" aria-label="Ampliar: ${esc(f.alt)}"><img src="${esc(f.src)}" alt="${esc(f.alt)}" loading="lazy"></button><figcaption class="muted">${esc(f.alt)}</figcaption></figure>`).join("")}</div>` : ""}
    ${p.captura ? `<div class="lec-captura" role="img" aria-label="${esc(p.captura)}"><span>📷</span><div><b>Espacio para captura o video</b><br><span class="muted">${esc(p.captura)}</span></div></div>` : ""}
  </div>`;
}
function vModulo(n) {
  const m = modulo(n); if (!m) return vInicio();
  const p = progMod(m), prev = modulo(n - 1), next = modulo(n + 1);
  const i = Math.min(S.leccion[n] || 0, m.pasos.length - 1);
  return `<span class="tag">${BLOQUE_ICO[m.bloque] || ""} ${esc(m.bloque)} · Módulo ${m.n}</span> <span class="tag">⏱ ${esc(m.duracion)}</span>
  <h1>${esc(m.titulo)}</h1><p class="sub">${esc(m.resumen)}</p>
  ${USER ? `<div id="prog_mod">${bar(p.pct, p.pct >= 1 ? "ok" : "")}<span class="muted">${p.done}/${p.items} completado</span></div>` : ""}
  ${m.bloque==="Magicplan" ? '<p><a class="btn sec" href="#/planos">Practicar en el simulador de planos</a></p>' : ""}
  <h2>🎯 Al terminar vas a poder…</h2><div class="card"><ul style="margin:0;padding-left:1.2rem">${m.objetivos.map(o => `<li>${esc(o)}</li>`).join("")}</ul></div>
  ${(m.videos || []).length ? `<h2>🎬 Videos</h2><div class="videos">${m.videos.map(v => `<figure class="video card"><button type="button" class="vid-facade" data-yt="${esc(v.id)}" aria-label="Reproducir: ${esc(v.titulo)}"><img src="https://i.ytimg.com/vi/${esc(v.id)}/hqdefault.jpg" alt="" loading="lazy"><span class="vid-play">▶</span></button>
    <figcaption><b>${esc(v.titulo)}</b><span class="muted"> · ${esc(v.canal)} · <a href="https://www.youtube.com/watch?v=${esc(v.id)}" target="_blank" rel="noopener">ver en YouTube</a></span>${v.nota ? `<div class="muted">${esc(v.nota)}</div>` : ""}</figcaption></figure>`).join("")}</div>
    <p class="muted" style="font-size:.85rem">Videos de terceros: la interfaz puede verse algo distinta de la versión que uses. Si hay diferencias, seguí la lección.</p>` : ""}
  <h2>📖 Lección paso a paso</h2>
  <div class="card lec" id="lec" tabindex="0" aria-label="Lección. Usá las flechas del teclado para avanzar.">
    <div class="lec-dots" role="tablist">${m.pasos.map((x, j) => `<button type="button" class="lec-dot ${j === i ? "on" : ""} ${j < i ? "visto" : ""}" data-paso="${j}" aria-label="Paso ${j + 1}: ${esc(x.t)}" title="${esc(x.t)}"></button>`).join("")}</div>
    <div id="lec_body">${pasoHtml(m, i)}</div>
    <div class="row lec-nav"><button type="button" class="btn sec" id="lprev" ${i === 0 ? "disabled" : ""}>← Anterior</button><button type="button" class="btn" id="lnext">${i === m.pasos.length - 1 ? "Terminé la lección ✓" : "Siguiente →"}</button></div>
    <details style="margin-top:.6rem"><summary>Ver la lección completa en una sola página</summary>${m.pasos.map((_, j) => pasoHtml(m, j)).join("<hr>")}</details>
  </div>
  ${m.n === N_CASOS ? casosHtml() : ""}
  ${m.actividades.length ? `<h2>✅ Actividades</h2>${m.actividades.map(a => `<div class="card"><div class="act">
    <input type="checkbox" id="chk_${a.id}" ${a.tipo === "sim" ? "" : `data-act="${a.id}"`} ${S.done[a.id] ? "checked" : ""} ${USER && a.tipo !== "sim" ? "" : "disabled"}>
    <div style="flex:1"><label for="chk_${a.id}" style="margin:0;font-weight:600">${esc(a.titulo)}</label> ${a.tipo === "practica" ? '<span class="tag">Práctica en Magicplan</span>' : a.tipo === "sim" ? '<span class="tag">Simulador del RUE</span>' : ""}
    ${a.desc ? `<div class="muted">${esc(a.desc)}</div>` : ""}
    ${a.tipo === "sim" ? `<div>${esc(simNota(S.sim[a.id.slice(4)]))}${simEnlaces(a.id.slice(4))}</div>` : ""}</div></div></div>`).join("")}` : ""}
  ${m.quizIds.filter(id => D.quizzes[id].tipo === "quiz").map(quizCard).join("") ? `<h2>🧠 Quiz del módulo</h2>${m.quizIds.filter(id => D.quizzes[id].tipo === "quiz").map(quizCard).join("")}` : ""}
  <div class="row" style="justify-content:space-between;margin-top:1.5rem">${prev ? `<a class="btn sec" href="#/modulo/${prev.n}">← Módulo ${prev.n}</a>` : "<span></span>"}${next ? `<a class="btn sec" href="#/modulo/${next.n}">Módulo ${next.n} →</a>` : `<a class="btn" href="#/final">Ir a la evaluación final →</a>`}</div>`;
}
function bindModulo(n) {
  const m = modulo(n), lec = $("#lec");
  const ir = j => {
    j = Math.max(0, Math.min(m.pasos.length - 1, j)); S.leccion[n] = j; persist();
    $("#lec_body").innerHTML = pasoHtml(m, j);
    $$(".lec-dot", lec).forEach((d, k) => { d.classList.toggle("on", k === j); d.classList.toggle("visto", k < j); });
    $("#lprev").disabled = j === 0; $("#lnext").textContent = j === m.pasos.length - 1 ? "Terminé la lección ✓" : "Siguiente →";
  };
  $("#lprev").addEventListener("click", () => ir((S.leccion[n] || 0) - 1));
  $("#lnext").addEventListener("click", () => {
    const j = S.leccion[n] || 0;
    if (j < m.pasos.length - 1) { ir(j + 1); lec.scrollIntoView({ behavior: "smooth", block: "start" }); return; }
    if (!USER) return aviso("Ingresá con tu cuenta para guardar tu avance.", "bad");
    S.done["lec_" + n] = true; persist(); aviso("Lección completada ✔"); render();
  });
  $$(".lec-dot", lec).forEach(d => d.addEventListener("click", () => ir(+d.dataset.paso)));
  lec.addEventListener("keydown", e => { if (e.key === "ArrowRight") { ir((S.leccion[n] || 0) + 1); e.preventDefault(); } else if (e.key === "ArrowLeft") { ir((S.leccion[n] || 0) - 1); e.preventDefault(); } });
  $$("[data-act]").forEach(c => c.addEventListener("change", () => { if (c.checked) S.done[c.dataset.act] = true; else delete S.done[c.dataset.act]; persist(); render(); }));
}

/* ---------- quizzes, casos y evaluación final ---------- */
function quizCard(id) {
  const Q = D.quizzes[id], qq = S.quiz[id], ok = aprobado(id);
  return `<div class="card quizcard"><div class="row" style="justify-content:space-between"><div><b>${esc(Q.titulo)}</b>${Q.nivel ? ` <span class="tag">${esc(Q.nivel)}</span>` : ""}
    <div class="muted">${Q.preguntas.length} preguntas · se aprueba con ${UMBRAL}% · reintentos ilimitados</div>
    ${qq ? `<div class="muted">Mejor: <b>${qq.mejor}%</b> · Intentos: ${qq.intentos.length} ${ok ? '<span class="tag ok">Aprobado</span>' : ""}</div>` : ""}</div>
    ${USER ? `<a class="btn" href="#/quiz/${id}">${qq ? "Reintentar" : Q.tipo === "caso" ? "Resolver el caso" : "Comenzar quiz"}</a>` : '<span class="muted">🔒 Ingresá para responder</span>'}</div></div>`;
}
function casosHtml() {
  const ids = Object.keys(D.quizzes).filter(id => D.quizzes[id].tipo === "caso");
  return `<h2>🧪 Casos de campo</h2><p class="muted" style="margin-top:0">Situaciones reales que exigen decidir qué registrar. Aprobados: ${ids.filter(id => aprobado(id)).length}/${ids.length}.</p>${ids.map(id => `${casoResumen(D.quizzes[id])}${quizCard(id)}`).join("")}`;
}
const casoResumen = Q => `<div class="caso"><p>${esc(Q.situacion)}</p>${Q.plano ? planoSvg(Q.plano) : ""}</div>`;

/* Planos esquemáticos de los casos (SVG accesible, en metros aproximados). */
function planoSvg(k) {
  const W = 360, H = 170, base = (inner, alt) => `<svg class="plano" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(alt)}">${inner}</svg>`;
  const pared = (d, cls = "") => `<path class="pl-muro ${cls}" d="${d}"/>`, txt = (x, y, t, cls = "") => `<text class="pl-txt ${cls}" x="${x}" y="${y}" text-anchor="middle">${esc(t)}</text>`;
  if (k === "aula_deposito") return base(`${pared("M20 20 H200 V150 H20 Z")}${pared("M200 20 H340 V150 H200")}<line class="pl-puerta" x1="90" x2="120" y1="150" y2="150"/><line class="pl-puerta" x1="250" x2="280" y1="150" y2="150"/>
    <rect class="pl-pizarra" x="60" y="24" width="100" height="6"/>${txt(110, 75, "Bloque 2 · Aula 3")}${txt(110, 95, "uso actual: depósito", "pl-mut")}${[0, 1, 2, 3].map(j => `<rect class="pl-obj" x="${50 + j * 30}" y="110" width="18" height="12"/>`).join("")}${txt(270, 85, "Bloque 2 · Aula 4")}`,
    "Plano esquemático del bloque B: el aula B-01 tiene pizarrón y pupitres apilados; a su derecha el aula B-02.");
  if (k === "no_cierra") return base(`${pared("M60 20 H300 V150 H60")}<path class="pl-muro pl-error" d="M60 150 V110"/><path class="pl-gap" d="M60 110 V20"/>
    ${txt(180, 14, "Norte 8,20 m")}${txt(180, 166, "Sur 8,20 m")}<text class="pl-txt" x="312" y="90" transform="rotate(90 312 90)" text-anchor="middle">Este 6,10 m</text><text class="pl-txt pl-err" x="44" y="132" transform="rotate(-90 44 132)" text-anchor="middle">Oeste 1,60 m</text>${txt(180, 90, "¿Por qué no cierra?", "pl-mut")}`,
    "Aula rectangular dibujada a mano: norte y sur 8,20 m, este 6,10 m, oeste 1,60 m. El contorno queda abierto en el lado oeste.");
  if (k === "sanitario") return base(`${pared("M20 20 H340 V150 H20 Z")}<line class="pl-puerta" x1="160" x2="200" y1="150" y2="150"/>
    ${[0, 1, 2, 3, 4, 5].map(j => { const x = 40 + j * 50, est = j < 3 ? "" : j < 5 ? "pl-reg" : "pl-mal"; return `<rect class="pl-obj ${est}" x="${x}" y="28" width="30" height="30" rx="6"/>${txt(x + 15, 70, j < 3 ? "OK" : j < 5 ? "sin tapa" : "clausurado", "pl-mini")}`; }).join("")}
    ${[0, 1, 2, 3].map(j => { const x = 60 + j * 70, est = j < 2 ? "" : "pl-mal"; return `<rect class="pl-obj ${est}" x="${x}" y="110" width="40" height="18" rx="4"/>${txt(x + 20, 142, j < 2 ? "con canilla" : "sin canilla", "pl-mini")}`; }).join("")}`,
    "Sanitario de estudiantes: 6 inodoros (3 en buen estado, 2 sin tapa que funcionan, 1 clausurado) y 4 lavatorios (2 con canilla y 2 sin canilla).");
  return "";
}

const QZ = {};
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
function preguntasFinal() {
  const pool = Object.values(D.quizzes).flatMap(Q => Q.preguntas.map(p => ({ ...p, origen: Q.titulo })));
  return shuffle(pool).slice(0, D.final.n);
}
function quizDef(id) { return id === "final" ? { titulo: D.final.titulo, tipo: "final", modulo: null } : D.quizzes[id]; }
function nuevoQuiz(id) {
  const base = id === "final" ? preguntasFinal() : shuffle(D.quizzes[id].preguntas);
  QZ[id] = { preguntas: base.map(p => ({ ...p, ops: shuffle(p.o.map((t, i) => ({ t, ok: i === p.c }))) })), resp: {}, hecho: false };
}
function vQuiz(id) {
  const Q = quizDef(id); if (!Q) return vInicio();
  if (!QZ[id]) nuevoQuiz(id);
  const z = QZ[id], total = z.preguntas.length, volver = Q.modulo ? `#/modulo/${Q.modulo}` : "#/";
  let html = `<a href="${volver}">← ${Q.modulo ? `Módulo ${Q.modulo}` : "Inicio"}</a><h1>${Q.tipo === "caso" ? "" : "Quiz · "}${esc(Q.titulo)}</h1>
   <p class="sub">Elegí una opción por pregunta. Al enviar vas a ver la corrección y la explicación. Se aprueba con ${UMBRAL}%.</p>
   ${Q.tipo === "caso" ? `<div class="card">${casoResumen(Q)}</div>` : ""}`;
  if (z.hecho) {
    const ok = z.preguntas.filter((p, i) => p.ops[z.resp[i]]?.ok).length, pct = Math.round(ok / total * 100);
    html += `<div class="card"><div class="big">${pct}%</div><div>${ok} de ${total} correctas · mejor resultado: <b>${S.quiz[id].mejor}%</b> ${pct >= UMBRAL ? '<span class="tag ok">Aprobado</span>' : '<span class="tag bad">Repasá y reintentá</span>'}</div></div>`;
  }
  html += `<form id="qf">${z.preguntas.map((p, i) => `<fieldset class="q"><legend>${i + 1}. ${esc(p.q)} ${conf(p.confirmar)}</legend>
    ${p.ops.map((o, j) => { const sel = z.resp[i] === j, cls = z.hecho ? (o.ok ? "right" : sel ? "wrong" : "") : ""; return `<label class="opt ${cls}" style="font-weight:400;margin:.15rem 0"><input type="radio" name="q${i}" value="${j}" ${sel ? "checked" : ""} ${z.hecho ? "disabled" : ""}><span>${esc(o.t)} ${z.hecho && o.ok ? "✔" : z.hecho && sel ? "✘" : ""}</span></label>`; }).join("")}
    ${z.hecho ? `<div class="why"><b>${p.ops[z.resp[i]]?.ok ? "Correcto." : "Incorrecto."}</b> ${esc(p.why)}${p.origen ? ` <span class="muted">(${esc(p.origen)})</span>` : ""}</div>` : ""}</fieldset>`).join("")}
    <div class="row">${z.hecho ? `<button type="button" class="btn" id="retry">Reintentar ${id === "final" ? "con otras preguntas" : "con orden distinto"}</button><a class="btn sec" href="${volver}">Volver</a>` : `<button class="btn" type="submit" id="send">Enviar respuestas</button><span class="muted" id="qmsg"></span>`}</div></form>`;
  return html;
}
function bindQuiz(id) {
  const z = QZ[id], f = $("#qf"), Q = quizDef(id); if (!f) return;
  $("#retry")?.addEventListener("click", () => { nuevoQuiz(id); render(); });
  f.addEventListener("submit", async e => {
    e.preventDefault();
    z.preguntas.forEach((_, i) => { const r = f.querySelector(`input[name=q${i}]:checked`); if (r) z.resp[i] = +r.value; });
    const faltan = z.preguntas.length - Object.keys(z.resp).length;
    if (faltan) { $("#qmsg").textContent = `Faltan ${faltan} pregunta(s) por responder.`; return; }
    const ok = z.preguntas.filter((p, i) => p.ops[z.resp[i]].ok).length, pct = Math.round(ok / z.preguntas.length * 100);
    const intento = { id: crypto.randomUUID(), quizId: id, sesion: Q.modulo || 0, quizTitulo: Q.titulo, fecha: new Date().toISOString(), pct,
      respuestas: z.preguntas.map((p, i) => ({ pregunta: p.q, respuesta: p.ops[z.resp[i]].t, correcta: p.ops.find(o => o.ok).t, acierto: p.ops[z.resp[i]].ok })) };
    const boton = $("#send"); boton.disabled = true; $("#qmsg").textContent = "Guardando respuestas…";
    const autor = USER.uid;
    try { await B.guardarIntentoQuiz(autor, intento); }
    catch (er) { boton.disabled = false; $("#qmsg").textContent = `No se guardaron las respuestas: ${msgError(er)}. Volvé a intentar.`; return; }
    if (USER?.uid !== autor) return;
    const q = S.quiz[id] || { mejor: 0, intentos: [] };
    q.intentos.push({ id: intento.id, t: intento.fecha, pct }); q.mejor = Math.max(q.mejor, pct); S.quiz[id] = q; await flush();
    z.hecho = true; render(); window.scrollTo({ top: 0, behavior: "smooth" });
  });
}
function vFinal() {
  const req = requisitos(), faltan = req.filter(r => !r.ok), qq = S.quiz.final;
  return `<h1>📝 Evaluación final</h1><p class="sub">${D.final.n} preguntas sorteadas de todos los módulos y casos. Se aprueba con ${UMBRAL}%. Podés reintentar; cada intento trae preguntas distintas.</p>
  ${qq ? `<div class="card"><b>Mejor resultado: ${qq.mejor}%</b> · ${qq.intentos.length} intento(s) ${aprobado("final") ? '<span class="tag ok">Aprobada</span>' : ""}</div>` : ""}
  ${faltan.length ? `<div class="card note"><b>Antes de rendir, te conviene completar:</b><ul>${faltan.map(r => `<li>${esc(r.t)}</li>`).join("")}</ul>Podés rendir igual para practicar, pero la constancia exige aprobar también los cuatro exámenes del simulador RUE y marcar el simulacro entregado.</div>` : '<div class="card"><b>Tenés todo completo.</b> ¡Éxitos!</div>'}
  <a class="btn" href="#/quiz/final">${qq ? "Rendir de nuevo" : "Comenzar la evaluación"}</a>`;
}

/* ---------- avance y constancia ---------- */
async function vNotas() {
  let oficial;
  try { oficial = await B.cargarCalificaciones(USER.uid); } catch { oficial = null; }
  const cert = certificado(), fecha = new Date().toLocaleDateString("es-PY", { dateStyle: "long" });
  const filas = MODS.map(m => { const p = progMod(m); return `<tr><td>${m.n}. ${esc(m.corto)}</td><td>${S.done["lec_" + m.n] ? "✅" : "⬜"}</td><td>${m.actividades.filter(a => S.done[a.id]).length}/${m.actividades.length}</td><td>${m.quizIds.map(id => S.quiz[id] ? `${S.quiz[id].mejor}%${aprobado(id) ? " ✅" : ""}` : "–").join(" · ") || "–"}</td><td>${Math.round(p.pct * 100)}%</td></tr>`; }).join("");
  return `<h1>Mi avance y constancia</h1><p><a href="#/calidad">Control de calidad</a> · ${Object.entries(talleres).map(([k,t])=>t.nombre+": "+notaCalidad(S,k)).join(" / ")}</p><p class="sub">${esc(nombreCompleto(PERFIL))}${PERFIL?.cedula ? ` · C.I. ${esc(PERFIL.cedula)}` : ""}</p>
  <div class="kpis"><div class="card"><div class="muted">Avance</div><div class="big">${Math.round(progTotal() * 100)}%</div>${bar(progTotal())}</div>
   <div class="card"><div class="muted">Evaluación final</div><div class="big">${S.quiz.final ? S.quiz.final.mejor + "%" : "–"}</div></div>
   <div class="card"><div class="muted">Estado</div><div class="big" style="font-size:1.3rem">${!cert ? "En curso" : control.validacionActual(S,oficial) ? "Aprobado por supervisión" : oficial ? "Pendiente de validación" : "Validación no disponible"}</div></div></div>
  <div class="card"><a href="#/planos">Planos · Magicplan</a> (evaluación independiente)${detallePlanos(S)}</div>
  <div class="card"><b>Simulador RUE obligatorio (mínimo 80 % en cada ejercicio)</b>${simDetalle(S)}Las notas históricas no acreditan esta versión. Rendí cada examen desde el aula.</div><h2>Detalle por módulo</h2><div class="card tw"><table><thead><tr><th>Módulo</th><th>Lección</th><th>Actividades</th><th>Quiz / casos (mejor)</th><th>Avance</th></tr></thead><tbody>${filas}</tbody></table></div>
  ${cert ? `<div class="card constancia"><div class="cons-top"><span class="logo">RUE</span><div><b>CONSTANCIA DEL CURSO VIRTUAL</b><div class="muted">${esc(C.programa)}</div></div></div>
    <p>${control.validacionActual(S,oficial) ? "Aprobación virtual validada por supervisión." : "Resumen automático sin validación acreditada."} Se deja constancia de que <b>${esc(nombreCompleto(PERFIL))}</b>${PERFIL?.cedula ? `, C.I. N.º ${esc(PERFIL.cedula)},` : ""} completó el curso <b>${esc(C.curso)}</b>, aprobó los quizzes de los ${MODS.length} módulos, los seis casos, los cuatro exámenes del simulador RUE y la evaluación final con <b>${S.quiz.final.mejor}%</b>.</p>
    <p class="muted">Emitida el ${esc(fecha)} · No habilita para campo. Referencia: ${esc((USER.uid || "").slice(-8).toUpperCase())}</p>
    ${MOSTRAR_PENDIENTES ? '<p class="muted">Constancia de prueba del borrador: el formato oficial y la firma están por definir.</p>' : ""}</div>
    <div class="row noprint"><button class="btn" onclick="window.print()">🖨 Imprimir o guardar en PDF</button></div>`
    : `<div class="card note">Pendientes: ${esc(pendientes(S))}. Revisá el <a href="#/modulo/11">módulo 11</a> y la <a href="#/final">evaluación final</a>.</div>`}`;
}

function notaCalidad(st,k){
  const r = st.quiz?.["qc_"+k];
  return Number.isInteger(r?.pct) && r.pct>=0 && r.pct<=100 ? `${r.pct}% · ${r.cumple===true?"Logrado":"Reforzar"}` : "Sin intento";
}

function vCalidad(k){
  const intro = `<h1>Control de calidad</h1><p>Casos anonimizados del piloto y simulaciones basadas en el Memorándum DI N.º 1206/2026 del MEC (18/12/2026). Los cortes históricos no describen el estado actual.</p>
  <details class="card" ${Object.hasOwn(talleres,k)?"":"open"}><summary>Cómo revisar una observación de principio a fin</summary>
  <ol>
    <li><b>Identificá el caso.</b> Anotá código, predio, ficha vigente, ambiente y fecha del corte. Dos códigos pueden compartir una sede. No cruces por nombre solamente.</li>
    <li><b>Compará la evidencia.</b> Escribí qué dice la ficha y qué muestra el original. Distinguí «no figura en el índice» de «no existe». Un dato faltante no vale cero.</li>
    <li><b>Decidí quién interviene.</b> Si el respaldo alcanza, corregí en gabinete. Si difieren las versiones del sistema, consultá a DTIC. Si falta evidencia física indispensable, indicá qué debe obtener el equipo en la revisita. Derivá las dudas técnicas al especialista.</li>
    <li><b>Reverificá.</b> Conservá el original y la nueva versión. Otro revisor debe abrir el respaldo y repetir el control. Si falla, devolvé el caso al responsable con plazo y motivo.</li>
    <li><b>Informá sin duplicar.</b> En el resumen semanal contá cada observación una vez por su último estado: pendiente, corregida sin verificar o verificada. Separá la remisión y la aceptación documentada del MEC. Indicá unidad, universo y fecha de corte.</li>
  </ol></details>
  <p class="card note">Meta interna por ruta: 4 de 5 aciertos y ninguna falla crítica. No modifica la constancia general ni acredita aceptación del MEC o habilitación de campo. ${!USER || PERFIL?.virtual ? "Vista de práctica sin registro de nota." : "Se registra el último resultado por ruta."}</p>`;
  if (!Object.hasOwn(talleres,k)) return intro + Object.entries(talleres).map(([id,t])=>`<section class="card"><h2>${t.nombre}</h2><p>${t.objetivo}</p><p>${notaCalidad(S,id)}</p><a class="btn" href="#/calidad/${id}">Practicar: ${t.nombre}</a></section>`).join("");
  const t = talleres[k];
  const modelo = k==="supervision" ? "S-01 · 21/12 · Foto sin ambiente confirmado, v1. Equipo: cotejar original y planilla antes del 22/12. Supervisión reabrirá el vínculo en v2. Pendiente de identificación; si no hay respaldo suficiente, solicitar revisita." : "G-01 · 21/12 · Plano en índice RUE, sin cruce GIS D5. Responsable GIS: cotejar ubicación original y clave. Gabinete repetirá el cruce en D6 el 22/12 y archivará ambas consultas. Pendiente técnico, sin aceptación del MEC.";
  return `${intro}<a href="#/calidad">Ver ambas rutas</a><h2>${t.nombre}</h2><p>${t.guia}</p>
  <div id="resultadoQC" tabindex="-1" aria-live="polite">Último resultado: ${notaCalidad(S,k)}</div>
  <form id="qc">${t.casos.map((c,i)=>`<fieldset class="q"><legend>${i+1}. ${c.titulo}${c.critica?" · Decisión crítica":""}</legend>
  <small>${c.fuente}</small><p>${c.datos}</p><p>${c.tarea}</p>
  ${c.opciones ? c.opciones.map((o,j)=>`<label class="opt"><input required type="radio" name="c${i}" value="${j}"><span>${o}</span></label>`).join("") : `<label>Respuesta numérica<input required type="text" name="c${i}" inputmode="decimal" pattern="[0-9]+([.,][0-9]+)?"></label>`}
  <div class="why" hidden></div></fieldset>`).join("")}
  <button class="btn" type="submit">Corregir y ver soluciones</button></form>
  <h2>Práctica escrita sin puntaje</h2><p>Redactá en papel ${k==="supervision"?"la devolución del caso 2":"la incidencia del caso 4"}. Incluí identificador ficticio, fecha, problema, responsable, evidencia, próxima comprobación y estado.</p>
  <details class="card"><summary>Comparar con el modelo simulado</summary><p>${modelo}</p></details>`;
}

async function corregirCalidad(event,k){
  event.preventDefault();
  const form = event.currentTarget, datos = new FormData(form);
  const t = talleres[k], r = evaluarCalidad(k,t.casos.map((_,i)=>datos.get("c"+i)));
  form.querySelectorAll("fieldset").forEach((f,i)=>{
    f.disabled = true;
    const c = t.casos[i], why = f.querySelector(".why");
    why.hidden = false;
    why.textContent = (r.aciertos[i]?"Correcto. ":"Revisar. ") + (c.opciones ? c.opciones[c.clave]+" " : "") + c.solucion;
  });
  const btn = form.querySelector("button");
  btn.type = "button"; btn.textContent = "Reintentar"; btn.onclick = ()=>render();
  const resultado = $("#resultadoQC");
  resultado.className = "card";
  resultado.textContent = `${r.pct}% · ${r.cumple?"Logrado":"Reforzar"}${t.casos.some((c,i)=>c.critica&&!r.aciertos[i])?" · Falló una decisión crítica":""}. Revisá las soluciones debajo de cada caso. `;
  resultado.focus();
  if (!USER?.emailVerified || !PERFIL || PERFIL.virtual) return;
  clearTimeout(tmr); tmr = null;
  S.quiz["qc_"+k] = {...r, fecha:new Date().toISOString()};
  try {
    await B.guardarProgreso(USER.uid,S);
    resultado.append(B.modo==="demo"?"Guardado solo en este navegador.":"Resultado guardado.");
  } catch { resultado.append("No se confirmó el guardado. Revisá tu conexión y reintentá."); }
}

/* ---------- recursos ---------- */
function vRecursos() {
  return `<h1>Recursos y glosario</h1><p class="sub">Material de consulta rápida para llevar a campo.</p>
  <h2>✅ Lista de verificación de campo</h2><div class="card checklist">${Object.entries(D.checklist).map(([g, xs]) => `<h3>${esc(g)}</h3><ul>${xs.map(x => `<li><label class="chk2"><input type="checkbox"> ${esc(x)}</label></li>`).join("")}</ul>`).join("")}
   <div class="row noprint"><button class="btn sec" onclick="window.print()">🖨 Imprimir la lista</button></div></div>
  <h2>🔗 Enlaces</h2><div class="card"><ul class="res">
   <li><span class="ico">📱</span><a target="_blank" rel="noopener" href="https://apps.apple.com/app/magicplan/id427424432">Magicplan en App Store (iPhone / iPad)</a></li>
   <li><span class="ico">🤖</span><a target="_blank" rel="noopener" href="https://play.google.com/store/apps/details?id=com.sensopia.magicplan">Magicplan en Google Play (Android)</a></li>
   <li><span class="ico">❓</span><a target="_blank" rel="noopener" href="https://help.magicplan.app/">Centro de ayuda de Magicplan</a></li>
   <li><span class="ico">📋</span>Instrumento RUE oficial (PDF) ${conf(true)} <span class="muted">· el equipo técnico debe cargar el documento</span></li>
   <li><span class="ico">📘</span>Manual del encuestador ${conf(true)} <span class="muted">· pendiente</span></li></ul></div>
  <h2>🔤 Glosario</h2><div class="card"><input type="text" id="gq" placeholder="Buscar término…" aria-label="Buscar en el glosario"><dl id="gl">${D.glosario.map(g => `<div data-t="${esc((g.t + " " + g.d).toLowerCase())}"><dt>${esc(g.t)} ${conf(g.d.includes("⚠"))}</dt><dd>${esc(g.d.replace(/\s*⚠.*$/, ""))}</dd></div>`).join("")}</dl></div>`;
}
function bindRecursos() { $("#gq")?.addEventListener("input", e => { const q = e.target.value.toLowerCase(); $$("#gl > div").forEach(d => d.hidden = !d.dataset.t.includes(q)); }); }

/* ---------- acceso, registro y cuenta ---------- */
const DEPTOS = ["Asunción", "Concepción", "San Pedro", "Cordillera", "Guairá", "Caaguazú", "Caazapá", "Itapúa", "Misiones", "Paraguarí", "Alto Paraná", "Central", "Ñeembucú", "Amambay", "Canindeyú", "Presidente Hayes", "Boquerón", "Alto Paraguay"];
const CONSENT = "Autorizo el tratamiento de mis datos personales con fines exclusivamente de capacitación y gestión del trabajo de campo (identificación, seguimiento de avance y constancia). El aula en línea utiliza Google Firebase para almacenar los registros. La supervisión puede consultarlos y exportarlos. Puedo pedir su corrección o eliminación a la coordinación.";
const claveOk = c => c.length >= 8 && /[A-Za-z]/.test(c) && /\d/.test(c);
const demoBanner = () => B.modo === "demo" ? `<div class="note" style="margin-bottom:1rem"><b>MODO DEMOSTRACIÓN.</b> El aula todavía no está conectada a un servidor: las cuentas y el avance se guardan solo en este navegador. Usá solo datos ficticios. Para ver el panel de supervisión, creá una cuenta con el correo <code>supervisor@demo.local</code>.</div>` : "";
const inp = (id, label, v = "", ex = "", req = true) => `<div><label for="${id}">${label}${req ? " *" : ""}</label><input type="text" id="${id}" value="${esc(v)}" ${req ? "required" : ""} ${ex}></div>`;
const sel = (id, label, opts, v = "", req = true) => `<div><label for="${id}">${label}${req ? " *" : ""}</label><select id="${id}" ${req ? "required" : ""}><option value="">Seleccioná…</option>${opts.map(o => `<option ${o === v ? "selected" : ""}>${esc(o)}</option>`).join("")}</select></div>`;
function camposPerfil(p = {}, edit = false) {
  return `<div class="form-grid">
   ${inp("f_nombres", "Nombres", p.nombres, 'autocomplete="given-name"')}${inp("f_apellidos", "Apellidos", p.apellidos, 'autocomplete="family-name"')}
   ${inp("f_cedula", "N.º de cédula (solo números)", p.cedula, `inputmode="numeric" pattern="[0-9]{4,10}" maxlength="10" ${edit ? "readonly" : ""}`)}
   ${inp("f_telefono", "Teléfono / WhatsApp", p.telefono, 'inputmode="tel" autocomplete="tel"')}
   ${sel("f_departamento", "Departamento asignado", DEPTOS, p.departamento)}${inp("f_equipo", "Equipo o zona de trabajo", p.equipo, "", false)}
   ${inp("f_supervisor", "Supervisor/a", p.supervisor, "", false)}
   ${sel("f_dispositivo", "Dispositivo que vas a usar en campo", ["iPhone / iPad con LiDAR", "iPhone / iPad sin LiDAR", "Android", "No sé"], p.dispositivo, false)}</div>`;
}
function leerPerfil() {
  const v = id => ($("#" + id)?.value || "").trim();
  const p = { nombres: v("f_nombres"), apellidos: v("f_apellidos"), cedula: v("f_cedula").replace(/[.\s]/g, ""), telefono: v("f_telefono"), departamento: v("f_departamento"), equipo: v("f_equipo"), supervisor: v("f_supervisor"), dispositivo: v("f_dispositivo") };
  if (!p.nombres || !p.apellidos) return { error: "Completá tus nombres y apellidos." };
  if (!/^\d{4,10}$/.test(p.cedula)) return { error: "La cédula debe tener solo números (4 a 10 dígitos)." };
  if (!p.telefono || !p.departamento) return { error: "Completá teléfono y departamento." };
  return { p };
}
const medidor = `<div class="muted" id="pwhint">Mínimo 8 caracteres, con letras y números.</div>`;
function vAcceso() {
  return `<div class="auth"><div class="brand-big"><span class="logo">RUE</span><div><h1 style="margin:0">Aula de encuestadores</h1><div class="muted">Magicplan · Instrumento RUE</div></div></div>${demoBanner()}
  ${B.modo === "firebase" ? '<p class="note">Registro en línea. Verificá tu correo para guardar el avance. Las prácticas de demostración no se transfieren.</p>' : ""}
  <div class="card"><h2 style="margin-top:0">Ingresar</h2>
   <form id="lf"><label for="le">Correo electrónico</label><input type="email" id="le" required autocomplete="username"><label for="lp">Contraseña</label><input type="password" id="lp" required autocomplete="current-password">
   <div class="row" style="margin-top:1rem"><button class="btn" type="submit">Ingresar</button>${B.modo === "demo" ? '<button class="btn sec" type="button" id="gb">Simular ingreso con Google</button>' : ""}</div></form>
   <p style="margin:1rem 0 0"><a href="#" id="olv">¿Olvidaste tu contraseña?</a></p>
   <form id="rf" hidden style="margin-top:.6rem"><label for="re">Te enviaremos un enlace para restablecerla</label><input type="email" id="re" required placeholder="tu correo registrado"><div class="row" style="margin-top:.6rem"><button class="btn sec" type="submit">Enviar enlace</button></div></form><div id="rmsg" class="muted" role="status"></div></div>
  <div class="card"><b>¿Primera vez?</b> Creá tu cuenta del aula con una contraseña exclusiva. No uses la de Gmail ni la del RUE. <a class="btn" href="#/registro" style="margin-left:.5rem">Crear cuenta</a></div>
  <div class="card"><b>¿Solo querés mirar?</b> Entrá como invitado para recorrer las lecciones. <a class="btn sec" href="#/invitado" style="margin-left:.5rem">👀 Entrar como invitado</a></div></div>`;
}
function bindAcceso() {
  $("#lf").addEventListener("submit", async e => { e.preventDefault(); const b = e.submitter; b.disabled = true;
    try { await B.ingresar($("#le").value.trim(), $("#lp").value); USER = B.actual(); await cargarSesion(); render(); } catch (er) { aviso(msgError(er), "bad"); } b.disabled = false; });
  $("#gb")?.addEventListener("click", async () => { try { await B.ingresarGoogle(); } catch (er) { aviso(msgError(er), "bad"); } });
  $("#olv").addEventListener("click", e => { e.preventDefault(); $("#rf").hidden = !$("#rf").hidden; $("#re").value = $("#le").value; });
  $("#rf").addEventListener("submit", async e => { e.preventDefault();
    try { const r = await B.recuperar($("#re").value.trim()); $("#rmsg").textContent = r.demo || "Si el correo está registrado, te enviamos un enlace. Revisá también la carpeta de spam."; }
    catch (er) { aviso(msgError(er), "bad"); } });
}
function vRegistro() {
  return `<div class="auth wide"><a href="#/acceso">← Volver a ingresar</a><h1>Crear cuenta</h1>${demoBanner()}
  <p class="sub">Primero creá tu cuenta. En el aula en línea, verificá tu correo antes de completar el perfil. Con tu correo y contraseña vas a entrar desde el celular o la computadora.</p>
  <form id="rg" class="card">${B.modo === "demo" ? camposPerfil() : ""}
   <h2>Cuenta de acceso</h2><div class="form-grid"><div><label for="f_email">Correo electrónico *</label><input type="email" id="f_email" required autocomplete="email"></div><div></div>
   <div><label for="f_clave">Contraseña *</label><input type="password" id="f_clave" required minlength="8" autocomplete="new-password">${medidor}</div>
   <div><label for="f_clave2">Repetir contraseña *</label><input type="password" id="f_clave2" required autocomplete="new-password"></div></div>
   <label class="chk"><input type="checkbox" id="f_ok" required> <span>${esc(CONSENT)}</span></label>
   <div class="row" style="margin-top:1rem"><button class="btn" type="submit">Crear mi cuenta</button></div></form></div>`;
}
function bindRegistro() {
  $("#f_clave").addEventListener("input", e => { $("#pwhint").style.color = claveOk(e.target.value) ? "var(--ok)" : ""; });
  $("#rg").addEventListener("submit", async e => { e.preventDefault();
    const r = B.modo === "demo" ? leerPerfil() : {}; if (r.error) return aviso(r.error, "bad");
    const email = $("#f_email").value.trim().toLowerCase(), c = $("#f_clave").value;
    if (!claveOk(c)) return aviso("La contraseña debe tener mínimo 8 caracteres, con letras y números.", "bad");
    if (c !== $("#f_clave2").value) return aviso("Las contraseñas no coinciden.", "bad");
    const b = e.submitter; b.disabled = true; ocupado = true;
    try { const u = await B.registrar(email, c); if (u.emailVerified) await B.guardarPerfil(u.uid, { ...r.p, email, consentimiento: { fecha: new Date().toISOString(), version: "rue-v1" } }, true); aviso("¡Cuenta creada!"); }
    catch (er) { aviso(msgError(er), "bad"); }
    ocupado = false; b.disabled = false; USER = B.actual(); await cargarSesion(); location.hash = "#/"; render();
  });
}
function vCompletar() {
  return `<div class="auth wide"><h1>Completá tu registro</h1><p class="sub">Ingresaste como <b>${esc(USER.email)}</b>. Necesitamos tus datos (solo la primera vez).</p>${demoBanner()}
  <form id="cf" class="card">${camposPerfil()}<label class="chk"><input type="checkbox" id="f_ok" required> <span>${esc(CONSENT)}</span></label>
   <div class="row" style="margin-top:1rem"><button class="btn" type="submit">Guardar y entrar</button><button class="btn sec" type="button" id="out2">Salir</button></div></form></div>`;
}
function bindCompletar() {
  $("#out2").addEventListener("click", salir);
  $("#cf").addEventListener("submit", async e => { e.preventDefault(); const r = leerPerfil(); if (r.error) return aviso(r.error, "bad");
    try { await B.guardarPerfil(USER.uid, { ...r.p, email: USER.email, consentimiento: { fecha: new Date().toISOString(), version: "rue-v1" } }, true); await cargarSesion(); location.hash = "#/"; render(); }
    catch (er) { aviso(msgError(er), "bad"); } });
}
const necesitaVerificar = () => USER && USER.proveedor === "password" && !USER.emailVerified;
function vVerificar() {
  return `<div class="auth"><h1>Verificá tu correo</h1><div class="card"><p>Te enviamos un mensaje a <b>${esc(USER.email)}</b>. Abrí el enlace y luego presioná el botón. Si no lo ves, revisá spam.</p>
  <div class="row"><button class="btn" id="vok">Ya verifiqué mi correo</button><button class="btn sec" id="vre">Reenviar correo</button><button class="btn sec" id="vout">Salir</button></div></div></div>`;
}
function bindVerificar() {
  $("#vok").addEventListener("click", async () => { try { USER = await B.recargar(); if (USER.emailVerified) { await cargarSesion(); render(); } else aviso("Todavía no figura como verificado.", "bad"); } catch (er) { aviso(msgError(er), "bad"); } });
  $("#vre").addEventListener("click", async () => { try { await B.reenviarVerificacion(); aviso("Correo reenviado."); } catch (er) { aviso(msgError(er), "bad"); } });
  $("#vout").addEventListener("click", salir);
}
function vPerfil() {
  if (PERFIL?.virtual) return `<h1>Mi cuenta</h1><div class="card">Sesión de supervisión: <b>${esc(USER.email)}</b>.<div class="row" style="margin-top:.8rem"><button class="btn sec" id="out3">Cerrar sesión</button></div></div>`;
  return `<h1>Mi perfil</h1><p class="sub">Tu cuenta: <b>${esc(USER.email)}</b> · rol: <b>${ES_DOC ? "Supervisión" : "Encuestador/a"}</b></p>
  <form id="pf" class="card">${camposPerfil(PERFIL, true)}<p class="muted">La cédula no se puede modificar; si hay un error, pedí la corrección a tu supervisor/a.</p>
   <div class="row"><button class="btn" type="submit">Guardar cambios</button></div></form>
  ${USER.proveedor === "password" ? `<h2>Cambiar contraseña</h2><form id="cp" class="card"><div class="form-grid"><div><label for="p0">Contraseña actual</label><input type="password" id="p0" required autocomplete="current-password"></div><div></div>
   <div><label for="p1">Nueva contraseña</label><input type="password" id="p1" required minlength="8" autocomplete="new-password">${medidor}</div><div><label for="p2">Repetir nueva contraseña</label><input type="password" id="p2" required autocomplete="new-password"></div></div>
   <div class="row" style="margin-top:1rem"><button class="btn" type="submit">Cambiar contraseña</button></div></form>` : ""}
  <h2>Sesión</h2><div class="card row"><button class="btn sec" id="out3">Cerrar sesión</button></div>`;
}
function bindPerfil() {
  $("#out3")?.addEventListener("click", salir);
  $("#pf")?.addEventListener("submit", async e => { e.preventDefault(); const r = leerPerfil(); if (r.error) return aviso(r.error, "bad");
    try { const { cedula, ...resto } = r.p; await B.guardarPerfil(USER.uid, resto, false); await cargarSesion(); aviso("Perfil actualizado ✔"); render(); } catch (er) { aviso(msgError(er), "bad"); } });
  $("#p1")?.addEventListener("input", e => { $("#pwhint").style.color = claveOk(e.target.value) ? "var(--ok)" : ""; });
  $("#cp")?.addEventListener("submit", async e => { e.preventDefault(); const n = $("#p1").value;
    if (!claveOk(n)) return aviso("La nueva contraseña debe tener mínimo 8 caracteres, con letras y números.", "bad");
    if (n !== $("#p2").value) return aviso("Las contraseñas nuevas no coinciden.", "bad");
    try { await B.cambiarClave($("#p0").value, n); e.target.reset(); aviso("Contraseña actualizada ✔"); } catch (er) { aviso(msgError(er), "bad"); } });
}
async function salir() { if (tmr) await flush(); await B.salir(); USER = null; PERFIL = null; ES_DOC = false; S = empty(); location.hash = "#/acceso"; render(); }

/* ---------- panel de supervisión ---------- */
let ALUMNOS = [], FILTRO = "";
const estadoAlumno = a => { const st = { done: a.progreso.done || {}, quiz: a.progreso.quiz || {}, leccion: {}, sim: a.progreso.sim || {} }; control.fusionar(st, {}); return { st, pct: progTotal(st), cert: certificado(st) }; };
async function vDocente() {
  if (!ES_DOC) return `<h1>Acceso restringido</h1><div class="card">Esta sección es solo para supervisión.</div>`;
  try { ALUMNOS = (await B.listarAlumnos()).filter(a => a.uid !== USER.uid); } catch (e) { return `<h1>Panel de supervisión</h1><div class="card note">No se pudieron leer los datos: ${esc(msgError(e))}</div>`; }
  ALUMNOS.sort((x, y) => (x.perfil.apellidos || "").localeCompare(y.perfil.apellidos || "", "es"));
  const ests = ALUMNOS.map(estadoAlumno), n = ALUMNOS.length;
  const prom = n ? ests.reduce((s, e) => s + e.pct, 0) / n : 0, certs = ests.filter(e => e.cert).length;
  // Preguntas con más errores: ayudan a detectar qué hay que reforzar en la capacitación presencial.
  let intentos = [], sinIntentos = false; try { intentos = await B.listarIntentosQuiz(); } catch { sinIntentos = true; }
  const err = Object.create(null); intentos.forEach(t => (t.respuestas || []).forEach(r => { if (typeof r?.pregunta !== "string") return; const k = r.pregunta; err[k] = err[k] || { n: 0, mal: 0 }; err[k].n++; if (!r.acierto) err[k].mal++; }));
  const dificiles = Object.entries(err).filter(([, v]) => v.n >= 2).sort((a, b) => b[1].mal / b[1].n - a[1].mal / a[1].n).slice(0, 8);
  const zonas = DEPTOS.map(d => {
    const grupo = ests.filter((_, i) => ALUMNOS[i].perfil.departamento === d);
    const ok = grupo.filter(e => e.cert).length;
    return `<tr><td>${esc(d)}</td><td>${grupo.length}</td><td>${ok}</td><td>${grupo.length - ok}</td></tr>`;
  }).join("");
  const filas = ALUMNOS.map((a, i) => { const e = ests[i], p = a.perfil; return `<tr data-f="${esc((nombreCompleto(p) + " " + p.cedula + " " + p.departamento + " " + (p.equipo || "")).toLowerCase())}">
    <td><b>${esc(p.apellidos)}, ${esc(p.nombres)}</b><div class="muted">${esc(p.email || "")}</div></td><td>${esc(p.departamento)}${p.equipo ? `<div class="muted">${esc(p.equipo)}</div>` : ""}</td><td>${esc(p.dispositivo || "–")}</td>
    <td>${bar(e.pct)}<span class="muted">${Math.round(e.pct * 100)}%</span></td>
    ${MODS.map(m => `<td class="c">${m.quizIds.length ? m.quizIds.filter(id => D.quizzes[id].tipo === "quiz").map(id => e.st.quiz[id] ? `<span class="${aprobado(id, e.st) ? "ok" : "bad"}">${esc(e.st.quiz[id].mejor)}</span>` : "–").join("") || `${m.quizIds.filter(id => aprobado(id, e.st)).length}/${m.quizIds.length}` : "–"}</td>`).join("")}
    <td class="c">${e.st.quiz.final ? `<span class="${aprobado("final", e.st) ? "ok" : "bad"}">${esc(e.st.quiz.final.mejor)}</span>` : "–"}</td><td>${simDetalle(e.st)}</td><td>${detallePlanos(e.st)}</td><td>${e.cert ? "Cumple" : "En curso"}</td><td>${control.validacionActual(e.st,a.oficial) && e.cert ? "Validado" : "Sin validar"} ${e.cert || control.validacionActual(e.st,a.oficial) ? `<button type="button" class="btn sec sm" data-validar="${i}">${control.validacionActual(e.st,a.oficial) ? "Revocar" : "Validar"}</button>` : ""}</td>${Object.keys(talleres).map(k=>`<td>${notaCalidad(e.st,k)}</td>`).join("")}<td><details><summary>${control.pendientes(e.st).length} pendientes</summary>${esc(pendientes(e.st))}</details></td></tr>`; }).join("");
  return `<h1>🧑‍🏫 Panel de supervisión</h1>${demoBanner()}<a class="btn sec" href="#/planos">Planos</a> <a class="btn sec" href="#/calidad">Control de calidad</a> <button class="btn sec" id="recargar">Actualizar resultados</button><p class="sub">Avance de los encuestadores registrados. Los números de cada módulo son el mejor porcentaje del quiz (M11: calidad del dato). Planos se evalúa aparte; el cruce con el RUE simulado es informativo. Las columnas QC indican el último resultado por ruta, independiente del curso general.</p>
  ${panelPruebas(true)}
  <div class="kpis"><div class="card"><div class="muted">Encuestadores registrados</div><div class="big">${n}</div></div>
   <div class="card"><div class="muted">Avance promedio</div><div class="big">${Math.round(prom * 100)}%</div></div>
   <div class="card"><div class="muted">Cumplen requisitos virtuales</div><div class="big">${certs}</div></div></div>
  <details class="card"><summary>Salida simultánea: 17 departamentos y Asunción</summary>
  <p>Totales del aula por destino declarado. La aprobación virtual se calcula con los resultados registrados. No acredita la práctica presencial ni habilita la salida a campo.</p>
  <div class="tw"><table><thead><tr><th>Destino</th><th>Inscritos</th><th>Cumplen requisitos</th><th>En curso</th></tr></thead><tbody>${zonas}</tbody></table></div></details>
  <div class="card"><div class="row" style="justify-content:space-between"><input type="text" id="dq" placeholder="Buscar por nombre, cédula, departamento o equipo…" style="flex:1;min-width:220px" value="${esc(FILTRO)}"><button class="btn sec" id="csv">⬇ CSV completo</button></div>
   <div class="tw"><table class="tdoc"><thead><tr><th>Encuestador/a</th><th>Departamento</th><th>Dispositivo</th><th>Avance</th>${MODS.map(m => `<th class="c" title="${esc(m.titulo)}">M${m.n}</th>`).join("")}<th class="c">Final</th><th>Simulador RUE</th><th>Planos</th><th>Curso virtual</th><th>Supervisión</th><th>QC Supervisión</th><th>QC Gabinete</th><th>Pendientes</th></tr></thead><tbody id="dtb">${filas || `<tr><td colspan="${MODS.length + 12}" class="muted">Todavía no hay encuestadores registrados.</td></tr>`}</tbody></table></div></div>
  <h2>Preguntas con más errores</h2><div class="card">${sinIntentos ? "Error al consultar los intentos. Actualizá el panel." : dificiles.length ? `<ol>${dificiles.map(([k, v]) => `<li>${esc(k)} <span class="muted">· ${Math.round(v.mal / v.n * 100)}% de error en ${v.n} respuestas</span></li>`).join("")}</ol><p class="muted" style="margin:0">Útil para decidir qué reforzar en la capacitación presencial.</p>` : '<span class="muted">Se mostrará cuando haya al menos dos respuestas por pregunta.</span>'}</div>`;
}
function bindDocente() {
  if (!ES_DOC) return;
  for (const btn of document.querySelectorAll("[data-validar]")) btn.addEventListener("click", async () => {
    const a = ALUMNOS[Number(btn.dataset.validar)];
    if (!a || (!control.validacionActual(estadoAlumno(a).st,a.oficial) && !estadoAlumno(a).cert)) return;
    if (!confirm(btn.textContent + " la aprobación virtual de " + nombreCompleto(a.perfil) + " tras revisar los respaldos?")) return;
    btn.disabled = true;
    try {
      await B.guardarCalificaciones(a.uid, {validado: !control.validacionActual(estadoAlumno(a).st,a.oficial), por: USER.uid});
      await render();
    } catch (e) { btn.disabled = false; aviso(msgError(e), "bad"); }
  });
  $("#recargar")?.addEventListener("click", render);
  const filtrar = () => { FILTRO = $("#dq").value.toLowerCase(); $$("#dtb tr[data-f]").forEach(r => r.hidden = !r.dataset.f.includes(FILTRO)); };
  $("#dq")?.addEventListener("input", filtrar); if ($("#dq") && FILTRO) filtrar();
  $("#csv")?.addEventListener("click", () => {
    const cab = ["apellidos", "nombres", "cedula", "email", "telefono", "departamento", "equipo", "supervisor", "dispositivo", "avance_pct", ...Object.keys(D.quizzes).map(id => "quiz_" + id), "final", ...Object.keys(simCSV(empty())), ...Object.keys(csvPlanos(empty())), "cumple_requisitos", "validado_supervision", "qc_supervision", "qc_gabinete", "pendientes"];
    const csvq = v => `"${String(v ?? "").replace(/^\s*[=+@-]/, x => "'" + x).replace(/"/g, '""')}"`;
    const filas = ALUMNOS.map(a => { const e = estadoAlumno(a), p = a.perfil; return [p.apellidos, p.nombres, p.cedula, p.email, p.telefono, p.departamento, p.equipo, p.supervisor, p.dispositivo, Math.round(e.pct * 100), ...Object.keys(D.quizzes).map(id => e.st.quiz[id]?.mejor ?? ""), e.st.quiz.final?.mejor ?? "", ...Object.values(simCSV(e.st)), ...Object.values(csvPlanos(e.st)), e.cert ? "si" : "no", e.cert && control.validacionActual(e.st,a.oficial) ? "si" : "no", ...Object.keys(talleres).map(k=>notaCalidad(e.st,k)), pendientes(e.st)].map(csvq).join(","); });
    descargar(`avance_encuestadores_${new Date().toISOString().slice(0, 10)}.csv`, "﻿" + [cab.join(","), ...filas].join("\n"));
  });
}

/* ---------- sesión y router ---------- */
async function cargarSesion() {
  clearTimeout(tmr); tmr = null;
  Object.keys(QZ).forEach(id => delete QZ[id]);
  PERFIL = null; ES_DOC = false; S = empty();
  if (!USER || !USER.emailVerified) return;
  try {
    ES_DOC = await B.esDocente(USER);
    const perfil = await B.cargarPerfil(USER.uid);
    if (perfil) { const pr = USER.emailVerified ? (await B.cargarProgreso(USER.uid)) || {} : {}; PERFIL = perfil; S = { done: pr.done || {}, quiz: pr.quiz || {}, leccion: pr.leccion || {}, sim: pr.sim || {} }; }
    else if (ES_DOC) PERFIL = { nombres: USER.displayName || USER.email, apellidos: "", cedula: "", virtual: true };
  } catch (e) { aviso(msgError(e), "bad"); }
}
const vSoloRegistrados = () => `<h1>Solo para encuestadores registrados</h1><div class="card">Para responder quizzes, ver tu avance o la constancia necesitás una cuenta. <span class="row" style="margin-top:.6rem"><a class="btn" href="#/acceso">Ingresar</a><a class="btn sec" href="#/registro">Crear cuenta</a></span></div>`;
let renderTk = 0;
async function render() {
  const tk = ++renderTk, ruta = (location.hash.replace(/^#/, "") || "/"), [, a, b] = ruta.split("/"), n = +b;
  let html, bind = () => {}, crumb = "Inicio", guest = false;
  if (USER && INV) setInv(false);
  if (ES_DOC && PERFIL?.virtual && !a) { location.hash = "#/docente"; return; }
  if (!USER && a === "invitado") { setInv(true); location.hash = "#/"; return; }
  if (!USER && (a === "acceso" || a === "registro")) setInv(false);
  if (!USER && ["calidad","simulador","planos"].includes(a)) setInv(true);
  await syncSim(tk);
  if (tk !== renderTk) return;
  const invitado = !USER && INV;
  if (!USER && !invitado) { guest = true; if (a === "registro") { html = vRegistro(); bind = bindRegistro; crumb = "Crear cuenta"; } else { html = vAcceso(); bind = bindAcceso; crumb = "Ingresar"; } }
  else if (necesitaVerificar()) { guest = true; html = vVerificar(); bind = bindVerificar; crumb = "Verificar correo"; }
  else if (USER && !PERFIL) { guest = true; html = vCompletar(); bind = bindCompletar; crumb = "Completar registro"; }
  else {
    if (USER && (a === "acceso" || a === "registro")) { location.hash = ES_DOC ? "#/docente" : "#/"; return; }
    if (invitado && !RUTAS_INV.includes(a || "")) { html = vSoloRegistrados(); crumb = "Solo registrados"; }
    else switch (a) {
      case "modulo": html = vModulo(n); crumb = `Módulo ${n}`; bind = () => bindModulo(n); break;
      case "casos": location.hash = "#/modulo/" + N_CASOS; return;
      case "quiz": html = vQuiz(b); crumb = b === "final" ? "Evaluación final" : `Quiz ${b}`; bind = () => bindQuiz(b); break;
      case "final": html = vFinal(); crumb = "Evaluación final"; break;
      case "notas": html = await vNotas(); crumb = "Mi avance"; break;
      case "calidad": html = vCalidad(b); crumb = "Control de calidad"; bind = () => $("#qc")?.addEventListener("submit", e => corregirCalidad(e,b)); break;
      case "recursos": html = vRecursos(); crumb = "Recursos"; bind = bindRecursos; break;
      case "planos": html = await vPlanos(); crumb = "Planos · Magicplan"; break;
      case "simulador": html = await vSimulador(); crumb = "Simulador del RUE"; break;
      case "perfil": html = vPerfil(); crumb = "Mi perfil"; bind = bindPerfil; break;
      case "docente": html = await vDocente(); crumb = "Supervisión"; bind = bindDocente; break;
      default: html = invitado ? vInicioInvitado() : vInicio();
    }
  }
  if (tk !== renderTk) return;
  document.body.classList.toggle("guest", guest);
  $("#main").innerHTML = html; $("#crumb").textContent = `${C.curso} › ${crumb}`;
  if (!guest) navHtml("/" + [a, b].filter(Boolean).join("/")); else $("#user").textContent = "";
  $("#logout").hidden = !USER; bind(); afterRender();
  document.title = `${crumb} · Aula de encuestadores`;
  $("#side").classList.remove("open"); sincronizarMenu();
}
addEventListener("hashchange", () => { if (!location.hash.startsWith("#/quiz/")) Object.keys(QZ).forEach(k => delete QZ[k]); render(); window.scrollTo(0, 0); });
$("#menu").addEventListener("click", () => { $("#side").classList.toggle("open"); sincronizarMenu(); });
addEventListener("resize", sincronizarMenu);
$("#main").addEventListener("click", e => {
  const yt = e.target.closest("[data-yt]");
  if (yt) { const f = document.createElement("iframe"); f.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(yt.dataset.yt)}?autoplay=1&rel=0`; f.title = yt.getAttribute("aria-label"); f.allow = "accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen"; f.allowFullscreen = true; f.className = "vid-frame"; yt.replaceWith(f); return; }
  const b = e.target.closest("[data-zoom]"); if (!b) return;
  const lb = document.createElement("div"); lb.className = "lb"; lb.setAttribute("role", "dialog"); lb.setAttribute("aria-label", "Imagen ampliada");
  lb.innerHTML = `<button type="button" class="lb-x" aria-label="Cerrar">✕</button><img src="${esc(b.dataset.zoom)}" alt="${esc(b.querySelector("img")?.alt)}">`;
  const cerrar = () => { lb.remove(); document.removeEventListener("keydown", tecla); }, tecla = ev => { if (ev.key === "Escape") cerrar(); };
  lb.addEventListener("click", ev => { if (ev.target === lb || ev.target.classList.contains("lb-x")) cerrar(); });
  document.addEventListener("keydown", tecla); document.body.appendChild(lb); lb.querySelector(".lb-x").focus();
});
$("#logout").addEventListener("click", salir);

initFx();
B = await crearBackend(C);
await B.listo;
USER = B.actual(); await cargarSesion(); render();
B.onAuth(async u => { if (ocupado || (u?.uid === USER?.uid && u?.uid)) return; USER = u; await cargarSesion(); render(); });
window.__aula = { get usuario() { return USER; }, modo: B.modo };
})();
