/* Simulador de carga del RUE: motor de pantallas, validación, registros y corrección automática.
   Todo queda en el navegador (localStorage). No hay conexión con el RUE ni con CIALPA. */
(function () {
"use strict";
const { MODULOS, EJERCICIOS, SUPUESTOS, vacio } = window.RUE_SIM;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? "").replace(/[&<>"']/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
const clon = o => JSON.parse(JSON.stringify(o ?? {}));
// El enlace del aula entrega una asociación de un solo uso por pestaña.
const cuenta = sessionStorage.getItem("rue_sim_enlace")
  || (history.state?.rueCuenta === sessionStorage.getItem("rue_sim_actual") && history.state?.rueCuenta)
  || "invitado";
history.replaceState({ rueCuenta: cuenta }, "");
sessionStorage.removeItem("rue_sim_enlace");
const UMBRAL = 80, KRES = "rue_sim_v2:" + cuenta, DOC = "1234567", PASS = "practica";
const MOD = Object.fromEntries(MODULOS.map(m => [m.id, m]));
const PLANTAS = ["Planta baja", "Piso 1", "Piso 2", "Piso 3"];
const NOMBRE_DEF = { aula: "Aula", sanitario: "Sanitario", laboratorio: "Laboratorio", taller: "Taller", dependencia: "" };
const leer = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const escribir = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { toast("No se pudo guardar el borrador en este dispositivo.","bad"); } };
function toast(msg, tipo = "") { const t = $("#toast"); t.textContent = msg; t.className = "show " + tipo; clearTimeout(toast.t); toast.t = setTimeout(() => t.className = "", 3800); }

/* ---------- ejercicio y estado ---------- */
const params = new URLSearchParams(location.search);
const EJ_ID = params.get("ej") || "";
const LIBRE = EJ_ID === "libre";
const EJ = LIBRE ? { ...EJERCICIOS[0], id: "libre", titulo: "Modo libre", ficha: null, esperado: null } : EJERCICIOS.find(e => e.id === EJ_ID);
const modo = LIBRE ? "libre" : ["guia","examen"].includes(params.get("modo")) ? params.get("modo") : "practica";
const examen = modo==="examen";
const KST = KRES + ":estado3:" + modo + ":" + (EJ?.id || "x");
let activo = null, marca = performance.now();
const nuevoEstado = () => ({ logged: false, ms:{}, vinculos:{}, forms: {}, regs: Object.fromEntries(MODULOS.filter(m => m.ty === "rep").map(m => [m.id, []])), sec: 0 });
let ST = EJ ? Object.assign(nuevoEstado(), leer(KST, {})) : nuevoEstado();
const UI = { abierto: false, mod: null, reg: null, errs: {}, alerta: {}, ayudas: modo==="guia" || LIBRE, ayAbierta: {} };
const guardarEstado = () => { medir(); if (EJ) escribir(KST, ST); };
document.addEventListener("visibilitychange", guardarEstado);
window.addEventListener("pagehide",guardarEstado);
document.addEventListener("change", e=>{
  if (e.target.dataset.adjunto) {
    ST.vinculos[e.target.dataset.adjunto]=e.target.value;
    guardarEstado();
  }
});
function destinos() {
  const lista = [{id:"revisar", nombre:"Pendiente de identificar"}];
  for (const [tipo,regs] of Object.entries(ST.regs)) for (const r of regs) {
    lista.push({id:r.uid,nombre:tituloReg(MOD[tipo],r)});
  }
  return lista;
}
function adjuntos() {
  const bloque = EJ.esperado.bloque[0]._n;
  const ambiente = EJ.id==="e4"?"Taller 1":EJ.id==="e2"?"Aula 2":"Aula 1";
  const bp = EJ.id==="e2"?EJ.esperado.aula[1]._bp:bloque;
  return [
    {id:"F01", texto:`F01 · Foto rotulada ${ambiente}, ${bp}`, correcto:`${ambiente} - ${bp}`},
    {id:"F02", texto:"F02 · Imagen sin ambiente identificable ni referencia de campo", correcto:"Pendiente de identificar"},
    {id:"P01", texto:`P01 · Plano PDF/CAD de ${bloque}, código ${EJ.escuela.cod}`, correcto:bloque}
  ];
}
function evidencias() {
  const lista = destinos();
  return `<h3>Vinculación de fotos y planos</h3>
    <p>Ejercicio complementario basado en las observaciones del piloto. Elegí el destino de cada archivo simulado. No subas archivos reales. La selección se guarda al cambiarla.</p>
    ${adjuntos().map(a=>`<p><label>${esc(a.texto)}<br><select class="in" data-adjunto="${a.id}"><option value="">Elegir destino…</option>
      ${lista.map(x=>`<option value="${esc(x.id)}" ${ST.vinculos[a.id]===x.id?"selected":""}>${esc(x.nombre)}</option>`).join("")}
      </select></label></p>`).join("")}`;
}
function medir() {
  const ahora = performance.now();
  if (activo && ST.logged && EJ && !LIBRE && !ST.finalizado) {
    ST.ms[activo] = (ST.ms[activo] || 0) + ahora - marca;
  }
  marca = ahora;
  activo = document.hidden || !ST.logged || ST.finalizado ? null : UI.mod || "navegacion";
}
function tiempos() {
  const porModulo = Object.fromEntries(Object.entries(ST.ms).map(([k,v])=>[k,Math.round(v/1000)]));
  return {tiempos:porModulo, segundos:Math.round(Object.values(ST.ms).reduce((a,b)=>a+b,0)/1000)};
}
const form = id => (ST.forms[id] ??= { saved: {}, draft: {}, guardado: false });
const sucio = f => JSON.stringify(f.draft) !== JSON.stringify(f.saved);

/* ---------- utilidades de preguntas ---------- */
const visible = (q, v) => !q.show || q.show(v);
const secVisible = (s, v) => (!s.show || s.show(v)) && s.qs.some(q => visible(q, v));
const todas = m => m.secs.flatMap(s => s.qs.map(q => ({ ...q, _sec: s })));
const numero = x => { if (x === "" || x === null || x === undefined) return NaN; return typeof x === "number" ? x : Number(String(x).trim().replace("−","-").replace(",", ".") || NaN); };
function dms(dec, pos, neg) {
  if (!isFinite(dec)) return "";
  const a = Math.abs(dec), g = Math.floor(a), mf = (a - g) * 60, mi = Math.floor(mf), s = (mf - mi) * 60;
  return `${g}° ${mi}' ${s.toFixed(3)}" ${dec < 0 ? neg : pos}`;
}
function utm(lat, lon) {
  if (!isFinite(lat) || !isFinite(lon)) return ["", ""];
  const a = 6378137, f = 1 / 298.257223563, e2 = f * (2 - f), k0 = .9996, ep2 = e2 / (1 - e2);
  const zona = Math.floor((lon + 180) / 6) + 1, l0 = ((zona - 1) * 6 - 180 + 3) * Math.PI / 180;
  const p = lat * Math.PI / 180, N = a / Math.sqrt(1 - e2 * Math.sin(p) ** 2), T = Math.tan(p) ** 2, C = ep2 * Math.cos(p) ** 2, A = Math.cos(p) * (lon * Math.PI / 180 - l0);
  const M = a * ((1 - e2 / 4 - 3 * e2 ** 2 / 64 - 5 * e2 ** 3 / 256) * p - (3 * e2 / 8 + 3 * e2 ** 2 / 32 + 45 * e2 ** 3 / 1024) * Math.sin(2 * p) + (15 * e2 ** 2 / 256 + 45 * e2 ** 3 / 1024) * Math.sin(4 * p) - (35 * e2 ** 3 / 3072) * Math.sin(6 * p));
  const x = k0 * N * (A + (1 - T + C) * A ** 3 / 6 + (5 - 18 * T + T * T + 72 * C - 58 * ep2) * A ** 5 / 120) + 5e5;
  let yv = k0 * (M + N * Math.tan(p) * (A * A / 2 + (5 - T + 9 * C + 4 * C * C) * A ** 4 / 24 + (61 - 58 * T + T * T + 600 * C - 330 * ep2) * A ** 6 / 720));
  if (lat < 0) yv += 1e7;
  return [Math.round(x), Math.round(yv)];
}

/* ---------- render de preguntas ---------- */
function ayudaHtml(q, key) {
  if (!q.ayuda) return { btn: "", txt: "" };
  const k = key + "|" + q.id;
  return { btn: `<button type="button" class="ay" data-ay="${esc(k)}" title="Ayuda del manual" aria-label="Ayuda del manual">?</button>`,
           txt: UI.ayAbierta[k] ? `<div class="ayt">💡 ${esc(q.ayuda)}</div>` : "" };
}
function qHtml(q, v, key, dis, err, esc_) {
  const nm = `${key}__${q.id}`, d = dis ? "disabled" : "", ay = ayudaHtml(q, key), val = v[q.id];
  const tit = q.n ? `${esc(q.n)} - ${esc(q.t)}` : esc(q.t);
  const dataA = `data-k="${esc(key)}" data-id="${esc(q.id)}"`;
  let cuerpo = "";
  switch (q.ty) {
    case "radio":
      cuerpo = `<div class="ops">${q.o.map(o => `<label class="op"><input type="radio" name="${esc(nm)}" value="${esc(o)}" ${val === o ? "checked" : ""} ${d} ${dataA}><span>${esc(o)}</span></label>`).join("")}</div>`; break;
    case "check":
      cuerpo = `<div class="ops">${q.o.map(o => `<label class="op"><input type="checkbox" value="${esc(o)}" ${(val || []).includes(o) ? "checked" : ""} ${d} ${dataA}><span>${esc(o)}</span></label>`).join("")}</div>`; break;
    case "cant":
      cuerpo = `<div class="ops">${q.o.map(o => { const c = (val || {})[o]; const on = c !== undefined;
        return `<div class="op"><label class="op" style="margin:0"><input type="checkbox" value="${esc(o)}" ${on ? "checked" : ""} ${d} ${dataA} data-cant="chk"><span>${esc(o)}</span></label>${on ? `<input class="in cant" type="text" inputmode="numeric" aria-label="Cantidad de ${esc(o)}" placeholder="cant." value="${esc(c)}" ${d} ${dataA} data-cant="${esc(o)}">` : ""}</div>`; }).join("")}</div>`; break;
    case "nums":
      cuerpo = q.f.map(([s, l]) => `<div class="lbl">${esc(l)}</div><input class="in sm" type="text" inputmode="decimal" aria-label="${esc(l)}" value="${esc((val || {})[s] ?? "")}" ${d} ${dataA} data-sub="${s}">`).join(""); break;
    case "num":
      cuerpo = q.top || !q.sub ? `${q.unit ? `<div class="lbl">${esc(q.unit)}</div>` : ""}<input class="in sm" type="text" inputmode="decimal" aria-label="${esc(q.t)}" value="${esc(val ?? "")}" ${d} ${dataA}>`
                               : `<input class="in sm" type="text" inputmode="decimal" aria-label="${esc(q.t)}" value="${esc(val ?? "")}" ${d} ${dataA}>${q.unit ? ` <span style="font-size:12px">${esc(q.unit)}</span>` : ""}`; break;
    case "text": cuerpo = `<input class="in md" type="text" aria-label="${esc(q.t)}" value="${esc(val ?? "")}" ${d} ${dataA}>`; break;
    case "coord": {
      const c = val || {}, la = numero(c.lat), lo = numero(c.lon), [x, yv] = utm(la, lo);
      cuerpo = `<div class="mapa" role="img" aria-label="Mapa con error"><div class="x">!</div><div class="t">Se produjo un error.</div><div class="s">Esta página no cargó bien Google Maps. Consulta la consola de JavaScript para obtener los detalles técnicos.</div></div>
        <div class="grid2">
          <label>Latitud</label><input class="in ro" readonly tabindex="-1" value="${esc(dms(la, "N", "S"))}" data-dms="lat"><input class="in dec" type="text" inputmode="decimal" aria-label="Latitud (decimal)" placeholder="-25.000000" value="${esc(c.lat ?? "")}" ${d} ${dataA} data-sub="lat">
          <label>Longitud</label><input class="in ro" readonly tabindex="-1" value="${esc(dms(lo, "E", "W"))}" data-dms="lon"><input class="in dec" type="text" inputmode="decimal" aria-label="Longitud (decimal)" placeholder="-57.000000" value="${esc(c.lon ?? "")}" ${d} ${dataA} data-sub="lon">
          <label>Coordenada X</label><input class="in ro" readonly tabindex="-1" value="${esc(x)}" data-utm="x"><span></span>
          <label>Coordenada Y</label><input class="in ro" readonly tabindex="-1" value="${esc(yv)}" data-utm="y"><span></span>
        </div>`; break; }
    case "ident": {
      const e = EJ.escuela, ro = (l, x, w = "") => `<label>${esc(l)}</label><input class="in ro ${w}" readonly value="${esc(x)}">`;
      cuerpo = `<div class="idt">${ro("Codigo Local", e.cod)}${ro("Departamento", e.dep)}${ro("Distrito", e.dist)}${ro("Localidad", e.loc)}${ro("Direccion", e.dir)}
        <div class="tt">Instituciones</div>${e.inst.map(i => ro("Nombre Institucion", i, "w")).join("")}</div>`; break; }
  }
  return `<div class="q ${err ? "mal" : ""}" id="q_${esc(nm)}"><div class="qt">${tit}${ay.btn}</div>${ay.txt}${cuerpo}${err ? `<div class="err">${esc(err)}</div>` : ""}</div>`;
}
function formHtml(m, key, v, dis, errs, rec) {
  let h = "", primero = true;
  for (const s of m.secs) {
    if (!secVisible(s, v)) continue;
    if (rec && !primero) h += `<hr class="sep">`;
    primero = false;
    h += `<h3 class="${rec ? "sec-b" : "sec-g"}">${esc(s.n)} - ${esc(s.t)}</h3>`;
    for (const q of s.qs) if (visible(q, v)) h += qHtml(q, v, key, dis, errs[q.id]);
  }
  if (m.id === "electricidad" && v.en === "No") h += `<div class="salto">Sin energía eléctrica: el resto del módulo no aplica. Guarde y pase a «Bloques y Plantas».</div>`;
  if (MOD[m.id].amb && v.sit === "En construcción") h += `<div class="salto">En construcción: no se completan los datos estructurales. Guarde y pase al siguiente espacio.</div>`;
  return h;
}

/* ---------- validación y guardado ---------- */
function validar(m, v) {
  const e = {};
  for (const q of todas(m)) {
    if (!visible(q, v) || (q._sec.show && !q._sec.show(v))) continue;
    const x = v[q.id];
    if (q.ty === "coord") {
      const la = numero(x?.lat), lo = numero(x?.lon);
      if (!isFinite(la) || !isFinite(lo)) e[q.id] = "Ingrese latitud y longitud.";
      else if (la > -19 || la < -28 || lo > -54 || lo < -63) e[q.id] = "Coordenadas fuera del rango válido para Paraguay (latitud -19 a -28, longitud -54 a -63).";
      continue;
    }
    if (q.ty === "nums") {
      const vals = q.f.map(([s]) => (x || {})[s]);
      if (vals.some(z => !vacio(z) && !(numero(z) >= 0))) e[q.id] = "Ingrese un número válido.";
      else if (q.req && vals.some(vacio)) e[q.id] = "Este campo es obligatorio.";
      continue;
    }
    if (q.ty === "cant") {
      const o = x || {};
      if (q.req && !Object.keys(o).length) e[q.id] = "Seleccione al menos una opción.";
      else if (Object.values(o).some(c => !(numero(c) > 0) || !Number.isInteger(numero(c)))) e[q.id] = "Indique la cantidad de cada artefacto marcado.";
      continue;
    }
    if (q.ty === "num" && !vacio(x) && !(numero(x) >= 0)) { e[q.id] = "Ingrese un número válido."; continue; }
    if (q.req && vacio(x)) e[q.id] = "Este campo es obligatorio.";
  }
  return e;
}
function limpiarOcultos(m, v) {
  const out = {};
  for (const q of todas(m)) if (visible(q, v) && (!q._sec.show || q._sec.show(v)) && !vacio(v[q.id])) out[q.id] = v[q.id];
  if (!vacio(v._obs)) out._obs = v._obs;
  return out;
}
function guardar(key) {
  const [mid, uid] = key.split(":"), m = MOD[mid];
  const obj = uid ? ST.regs[mid].find(r => r.uid === uid) : form(mid);
  const errs = validar(m, obj.draft);
  UI.errs[key] = errs;
  if (Object.keys(errs).length) {
    UI.alerta[key] = { tipo: "mal", t: "No se pudieron guardar los datos. Revise los campos marcados en rojo." };
    pintar();
    const pri = $(`#body_${CSS.escape(key)} .q.mal`); pri?.scrollIntoView({ behavior: "smooth", block: "center" });
    toast("Hay campos obligatorios sin completar.", "bad"); return;
  }
  obj.draft = limpiarOcultos(m, obj.draft); obj.saved = clon(obj.draft); obj.guardado = true;
  if (uid && m.btnEditar) obj.bloqueado = true;
  UI.alerta[key] = { tipo: "ok", t: "Datos guardados correctamente." };
  guardarEstado(); pintar(); toast("Datos guardados correctamente.", "ok");
}

/* ---------- pantallas ---------- */
function vInicio() {
  const res = leer(KRES, {});
  $("#bFicha").hidden = $("#bFin").hidden = true; $("#prEj").textContent = "";
  return `<div class="inicio">
    <h1>Simulador de carga del RUE</h1>
    <p class="lead">Practicá la carga del <b>Relevamiento de Infraestructura</b> en una copia de las pantallas del RUE, con escuelas ficticias. Cada ejercicio trae una <b>ficha de campo</b> con lo que «observaste» en la visita: cargala como lo harías en el sistema, guardá cada módulo y pedí la corrección. Solo el examen registra nota: mínimo ${UMBRAL} %, sin omisiones de registros, cambios sin guardar ni fallas críticas. Para acreditar, ingresá desde tu cuenta del aula y regresá al terminar.</p>
    <div class="ejs">${EJERCICIOS.map(e => { const r = res[e.id]?.version===3 ? res[e.id] : null;
      return `<div class="ej"><span class="nv">${esc(e.nivel)}</span><h3>${esc(e.titulo)}</h3><div>${esc(e.resumen)}</div>
        <div class="res">${r ? `Mejor resultado: <b>${r.mejor} %</b> ${r.mejor >= UMBRAL ? "✅" : ""} · ${r.intentos} intento(s)` : "Sin intentos todavía"}</div>
        <a class="go" href="?ej=${e.id}&modo=guia">Guía</a> <a class="go" href="?ej=${e.id}&modo=practica">Práctica</a> <a class="go" href="?ej=${e.id}&modo=examen">Examen</a></div>`; }).join("")}
      <div class="ej"><span class="nv">Sin corrección</span><h3>Modo libre</h3><div>Recorré todas las pantallas sin ficha ni nota, para conocer el sistema.</div><a class="go" href="?ej=libre">Abrir</a></div>
    </div>
    <h2 style="font-size:1.05rem">Cómo se usa</h2>
    <ol><li>Ingresá con el usuario de práctica (documento <b>${DOC}</b>, contraseña <b>${PASS}</b>) y el código de la imagen.</li>
      <li>En la tabla de la escuela tocá el ícono negro de lista para abrir las <b>Fiscalizaciones</b>.</li>
      <li>Abrí cada módulo, respondé y tocá <b>Guardar Datos</b>. Lo que no se guarda no cuenta, igual que en el sistema real.</li>
      <li>Para Bloques, Aulas, Sanitarios, etc. usá los botones verdes <b>Agregar…</b>: un registro por cada bloque-planta y por cada ambiente.</li>
      <li>Al terminar, tocá <b>✔ Finalizar y corregir</b> en la barra violeta.</li></ol>
    <div class="notas"><b>Supuestos del simulador (a validar con el RUE real)</b><ul>${SUPUESTOS.map(s => `<li>${esc(s)}</li>`).join("")}</ul></div>
    <p style="margin-top:1.2rem"><a href="../aula/#/simulador">⟵ Volver al aula</a></p></div>`;
}
let CAP = "";
function nuevoCaptcha() {
  const L = "ABCDEFGHJKLMNPQRSTUVWXYZabdefghkmnpqrt"; CAP = Array.from({ length: 5 }, () => L[Math.floor(Math.random() * L.length)]).join("");
  const c = $("#cap"); if (!c) return; const g = c.getContext("2d"); g.clearRect(0, 0, c.width, c.height);
  g.font = "italic bold 26px Georgia, serif"; g.textBaseline = "middle";
  [...CAP].forEach((ch, i) => { g.save(); g.translate(22 + i * 19, 22 + (Math.random() * 6 - 3)); g.rotate(Math.random() * .5 - .25); g.fillStyle = "#3a3aa8"; g.fillText(ch, 0, 0); g.restore(); });
  g.strokeStyle = "rgba(60,60,170,.35)"; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(0, Math.random() * 44); g.lineTo(130, Math.random() * 44); g.stroke(); }
}
function cabeceraRue() {
  return `<div class="rue-top"></div>
  <div class="rue-logos"><div class="logo-ph">[ logo institucional ]</div><div class="rue-marca"><b>RUE</b><small>Registro Único del Estudiante</small></div><div class="logo-ph">[ logo institucional ]</div></div>
  <nav class="rue-nav" aria-label="Menú del RUE (inactivo en el simulador)"><a data-inactivo>RUE</a><a data-inactivo>RUE Educación Superior</a><a data-inactivo>RUE Artes</a><a data-inactivo>Portal MEC</a><a data-inactivo>Contactos</a>
    <span class="der"><a data-inactivo>Crear mi Cuenta ✎</a><a data-inactivo>Iniciar Sesión 👤</a><a data-inactivo>Ayuda</a></span></nav>`;
}
function vLogin() {
  return `${cabeceraRue()}<div class="titulo-pag">Acceso al Sistema</div>
  <div class="banner-pr">🧪 <b>Credenciales de práctica:</b> N° Documento <b>${DOC}</b> · Contraseña <b>${PASS}</b>. No escribas tu contraseña real del RUE en este simulador.</div>
  <form class="login" id="fLogin" autocomplete="off" novalidate>
    <div class="lrow"><label for="lTipo">Tipo de Documento</label><select id="lTipo"><option>Cédula de Identidad</option><option>Pasaporte</option></select></div>
    <div class="lrow"><label for="lNac">Nacionalidad</label><select id="lNac"><option>Paraguaya</option><option>Extranjera</option></select></div>
    <div class="lrow"><label for="lDoc">N° Documento</label><input id="lDoc" inputmode="numeric" autocomplete="off"></div>
    <div class="lrow"><label for="lPass">Contraseña</label><input id="lPass" type="password" autocomplete="new-password"></div>
    <div class="lrow"><label for="lComo">Ingresar como <small>(opcional)</small></label><select id="lComo"><option></option><option>Fiscalizador</option></select></div>
    <div class="cap"><canvas id="cap" width="130" height="44" aria-label="Código de verificación (CAPTCHA)"></canvas>
      <input id="lCap" placeholder="Escriba el texto aquí" autocomplete="off" aria-label="Texto de la imagen"><div class="hint">Ingrese el texto de la imagen</div>
      <button type="button" class="b-verde" id="lAct">Actualizar código</button>
      <button type="submit" class="b-ingresar">Ingresar</button>
      <a class="lnk" data-inactivo>Recuperar Contraseña</a>
      <div class="l-err" id="lErr" role="alert"></div></div>
  </form>`;
}
function vApp() {
  const e = EJ.escuela;
  const th = (t, f = true) => `<th>${t}${f ? `<div class="flt"><input aria-label="Filtrar ${t.replace(/<br>/g, " ")}" data-inactivo><span>✖</span></div>` : ""}</th>`;
  return `<div class="app-bar"><span>RUE</span><button type="button" class="ham" aria-label="Menú" data-inactivo>☰</button></div>
  <h1 class="app-tit">Relevamiento de Infraestructura</h1>
  <div class="tabla-wrap"><table class="esc"><thead><tr>${th("Departamento")}${th("Distrito")}${th("Localidad/Barrio")}${th("Código<br>Establecimiento")}${th("Nombre Establecimiento")}${th("Dirección", false)}<th></th></tr></thead>
  <tbody><tr><td>${esc(e.dep)}</td><td>${esc(e.dist)}</td><td>${esc(e.loc)}</td><td class="cod">${esc(e.cod)}</td><td>${esc(e.nom)}</td><td>${esc(e.dir)}</td>
  <td style="white-space:nowrap"><button type="button" class="ico lista ${UI.abierto ? "" : "pulso"}" id="bLista" title="Fiscalizaciones" aria-label="Abrir fiscalizaciones">☰</button><button type="button" class="ico mas" title="Otra acción" data-icono>+</button><br><button type="button" class="ico img" title="Imágenes" data-icono>▣</button></td></tr></tbody></table></div>
  ${!LIBRE ? `<div class="banner-pr"><b>${examen?"Examen":"Entrenamiento sin nota"}</b> · ${examen?"Cada entrega cierra el intento. El tiempo cuenta con la pestaña visible.":"Podés corregir y volver a intentar."} Guardá cada sección y vinculá las evidencias. Son críticos los registros, la ubicación, las dimensiones, los datos eléctricos y los vínculos.${modo==="guia"?"<p>1. Abrí Fiscalizaciones y la ficha. 2. Guardá General, Servicios y Electricidad. 3. Creá cada bloque y luego sus ambientes. 4. Vinculá solo los archivos identificables. 5. Finalizá y compará.</p>":""}</div>`:""}
  <div class="marco">${UI.abierto ? `<section class="fisc"><h2>Fiscalizaciones</h2><div class="acc">${MODULOS.map(accHtml).join("")}${LIBRE?"":accHtml({id:"evidencias",t:"Evidencias · práctica complementaria"})}</div></section>`
     : `<div class="fisc" style="padding:1.2rem"><span style="color:#555">Seleccione el establecimiento con el ícono de lista para ver sus fiscalizaciones.</span></div>`}</div>`;
}
function accHtml(m) {
  const ab = UI.mod === m.id, cnt = m.ty === "rep" ? ` (${ST.regs[m.id].length})` : "";
  let body = "";
  if (ab) body = m.id==="evidencias" ? evidencias() : m.ty === "form" ? formBloque(m) : repBloque(m);
  return `<button type="button" class="acc-h" aria-expanded="${ab}" data-mod="${m.id}">${esc(m.t)}${cnt}</button>${ab ? `<div class="acc-b" id="body_${m.id}">${body}</div>` : ""}`;
}
function alertaHtml(key) { const a = UI.alerta[key]; return a ? `<div class="alerta ${a.tipo === "ok" ? "ok" : ""}" role="${a.tipo === "ok" ? "status" : "alert"}">${esc(a.t)}</div>` : ""; }
function formBloque(m) {
  const f = form(m.id), key = m.id;
  return `${alertaHtml(key)}${formHtml(m, key, f.draft, false, UI.errs[key] || {}, false)}
    <div class="pie"><button type="button" class="b g" data-guardar="${key}">💾 Guardar Datos</button></div>
    ${f.guardado && sucio(f) ? `<div class="salto">Hay cambios sin guardar en este módulo.</div>` : ""}`;
}
function tituloReg(m, r) { return m.id === "bloque" || m.id === "area" ? r.nombre : `${r.nombre} - ${r.bp}`; }
function repBloque(m) {
  const regs = ST.regs[m.id];
  let h = `<div class="agregar"><button type="button" class="b g" style="min-width:0" data-agregar="${m.id}">🏠 ${esc(m.add)}</button></div>`;
  if (!regs.length) h += `<div class="vacio-reg">No hay registros cargados.</div>`;
  for (const r of regs) {
    const key = `${m.id}:${r.uid}`, ab = UI.reg === key;
    const est = !r.guardado ? "· sin guardar" : sucio(r) ? "· cambios sin guardar" : "";
    h += `<button type="button" class="reg-h" aria-expanded="${ab}" data-reg="${key}"><span><span class="ic">🏠</span>${esc(tituloReg(m, r))}<span class="est">${est}</span></span></button>`;
    if (ab) {
      const dis = !!r.bloqueado;
      h += `<div class="rec" id="body_${esc(key)}"><div class="banda"></div>${alertaHtml(key)}${formHtml(m, key, r.draft, dis, UI.errs[key] || {}, true)}
        <hr class="sep"><h3 class="sec-b">Observaciones</h3><textarea class="in" aria-label="Observaciones" ${dis ? "disabled" : ""} data-k="${esc(key)}" data-id="_obs">${esc(r.draft._obs || "")}</textarea><hr class="sep">
        <div class="pie" style="border:0;padding-top:.2rem"><button type="button" class="b g" data-guardar="${esc(key)}" ${dis ? "disabled" : ""}>💾 Guardar Datos</button>
        ${m.btnEditar ? `<button type="button" class="b o" data-editar="${esc(key)}" ${dis ? "" : "disabled"}>✎ ${esc(m.btnEditar)}</button>` : ""}
        <button type="button" class="b r" data-eliminar="${esc(key)}">🗑 ${esc(m.btnEliminar)}</button></div></div>`;
    }
  }
  return h;
}

/* ---------- agregar / eliminar registros ---------- */
function dialogo(titulo, cuerpo, botones, ancho = false) {
  const md = $("#modal");
  md.innerHTML = `<div class="dlg ${ancho ? "ancho" : ""}" role="dialog" aria-modal="true" aria-label="${esc(titulo)}"><div class="dlg-h"><span>${esc(titulo)}</span><button type="button" data-cerrar aria-label="Cerrar">✕</button></div>
    <div class="dlg-b">${cuerpo}</div><div class="dlg-f">${botones}</div></div>`;
  md.hidden = false; md.querySelector("input,select,button:not([data-cerrar])")?.focus();
}
const cerrarDialogo = () => { if (ST.finalizado) reiniciar(); $("#modal").hidden = true; $("#modal").innerHTML = ""; };
function abrirAgregar(mid) {
  const m = MOD[mid], regs = ST.regs[mid];
  let cuerpo;
  if (mid === "bloque") {
    const n = 1 + Math.max(0, ...regs.map(r => r.num || 0).filter(x => x));
    cuerpo = `<div class="fila"><label for="dNum">Número de bloque</label><input class="in" id="dNum" inputmode="numeric" value="${regs.length ? "" : n}"></div>
      <div class="fila"><label for="dPl">Planta</label><select class="in" id="dPl">${PLANTAS.map(p => `<option>${p}</option>`).join("")}</select></div>
      <p style="font-size:12px;color:#555">Cada combinación bloque-planta es un registro distinto (ej.: Bloque 1 - Planta baja y Bloque 1 - Piso 1).</p>`;
  } else if (mid === "area") {
    cuerpo = `<div class="fila"><label for="dNom">Nombre del área</label><input class="in" id="dNom" placeholder="Ej.: Patio central"></div>
      <p style="font-size:12px;color:#555">Use un nombre claro y específico. Evite nombres genéricos como «Área 1».</p>`;
  } else {
    const bps = ST.regs.bloque.map(r => r.nombre);
    if (!bps.length) { toast("Primero agregue un Bloque-Planta en «Bloques y Plantas».", "bad"); return; }
    const sug = NOMBRE_DEF[mid] ? `${NOMBRE_DEF[mid]} ${regs.length + 1}` : "";
    cuerpo = `<div class="fila"><label for="dBp">Bloque-Planta</label><select class="in" id="dBp">${bps.map(b => `<option>${esc(b)}</option>`).join("")}</select></div>
      <div class="fila"><label for="dNom">${mid === "dependencia" ? "Nombre de la dependencia" : "Nombre / N°"}</label><input class="in" id="dNom" value="${esc(sug)}" placeholder="${mid === "dependencia" ? "Ej.: Dirección, Cocina, Biblioteca" : ""}"></div>`;
  }
  dialogo(m.add, cuerpo + `<div class="l-err" id="dErr" role="alert"></div>`, `<button type="button" class="b gris" data-cerrar>Cancelar</button><button type="button" class="b g" id="dOk">Agregar</button>`);
  $("#dOk").addEventListener("click", () => {
    const err = t => { $("#dErr").textContent = t; };
    let r = { uid: Math.random().toString(36).slice(2, 9), draft: {}, saved: {}, guardado: false };
    if (mid === "bloque") {
      const n = parseInt($("#dNum").value, 10), pl = $("#dPl").value;
      if (!(n > 0)) return err("Indique el número de bloque.");
      const nombre = `Bloque ${n} - ${pl}`;
      if (regs.some(x => x.nombre === nombre)) return err("Ese Bloque-Planta ya está registrado.");
      Object.assign(r, { num: n, nombre });
    } else {
      const nom = $("#dNom").value.trim();
      if (!nom) return err("Indique el nombre.");
      Object.assign(r, { nombre: nom, bp: mid === "area" ? "" : $("#dBp").value });
    }
    if (regs.some(x=>norm(x.nombre)===norm(r.nombre) && x.bp===r.bp)) return err("Ya existe ese nombre en la misma planta.");
    regs.push(r); UI.reg = `${mid}:${r.uid}`; guardarEstado(); cerrarDialogo(); pintar();
    toast(`Registro agregado: complete el formulario y toque «Guardar Datos».`);
  });
}
function abrirEliminar(key) {
  const [mid, uid] = key.split(":"), m = MOD[mid], r = ST.regs[mid].find(x => x.uid === uid);
  if(mid==="bloque" && Object.values(ST.regs).some(rs=>rs.some(x=>x.bp===r.nombre))) return toast("Eliminá antes los ambientes asociados al bloque.","bad");
  dialogo(m.btnEliminar, `¿Seguro que desea eliminar <b>${esc(tituloReg(m, r))}</b>? Esta acción no se puede deshacer.`,
    `<button type="button" class="b gris" data-cerrar>Cancelar</button><button type="button" class="b r" id="dOk">Eliminar</button>`);
  $("#dOk").addEventListener("click", () => { ST.regs[mid] = ST.regs[mid].filter(x => x.uid !== uid); UI.reg = null; guardarEstado(); cerrarDialogo(); pintar(); toast("Registro eliminado."); });
}

/* ---------- corrección ---------- */
const norm = s => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
const mostrar = x => vacio(x) ? "(vacío)" : Array.isArray(x) ? x.join(", ") : typeof x === "object" ? Object.entries(x).map(([k, c]) => `${k}: ${c}`).join(", ") : String(x);
function igual(exp, got, tol = .01) {
  if (typeof exp === "number") return Math.abs(numero(got) - exp) <= tol;
  if (Array.isArray(exp)) return Array.isArray(got) && exp.length === got.length && exp.every(e => got.includes(e));
  if (typeof exp === "object") { const g = got || {}; return Object.keys(exp).length === Object.keys(g).length && Object.keys(exp).every(k => Math.abs(numero(g[k]) - exp[k]) <= tol); }
  return exp === got;
}
function etiqueta(m, id) { const q = todas(m).find(x => x.id === id); return q ? (q.n ? `${q.n} - ${q.t}` : q.t) : id; }
function compararCampos(m, exp, got, donde, filas) {
  for (const [k, e] of Object.entries(exp)) {
    if (k.startsWith("_")) continue;
    const q = todas(m).find(x => x.id === k);
    const critica = m.id==="electricidad" || /^(tab|w_|esp$|inst$|equip$|toma|ilum|cortes|vent_|aa$)/.test(k) || ["dim","coord","per","gal_d"].includes(k);
    if (q?.ty === "nums") {
      q.f.forEach(([s, l]) => { if (e[s] === undefined) return; const g = (got[k] || {})[s]; filas.push({ critica, donde, campo: `${q.n} - ${l}`, esp: e[s], got: g, ok: igual(e[s], g) }); });
    } else if (q?.ty === "coord") {
      [["lat", "Latitud"], ["lon", "Longitud"]].forEach(([s, l]) => { const g = (got[k] || {})[s]; filas.push({ critica, donde, campo: `${q.n} - ${l}`, esp: e[s], got: g, ok: igual(e[s], g, .0002) }); });
    } else filas.push({ critica, donde, campo: etiqueta(m, k), esp: e, got: got[k], ok: igual(e, got[k]) });
  }
}
function corregir() {
  const filas = [], avisos = [], porMod = {}, errores = {};
  function resumen(id, nombre, desde) {
    const fs = filas.slice(desde), mal = fs.filter(f=>!f.ok).length;
    errores[id] = mal;
    if (fs.length) porMod[nombre] = [fs.length-mal, fs.length];
  }
  function revisar(m, e, r, donde) {
    if (!r?.guardado || sucio(r)) avisos.push(`${donde}: ${r?.guardado?"cambios sin guardar":"falta guardar"}.`);
    const desde = filas.length;
    compararCampos(m, e, r?.guardado ? r.saved : {}, donde, filas);
    const criticos = filas.slice(desde).filter(f=>!f.ok && f.critica);
    if (criticos.length) avisos.push(`${donde}: revisar ${criticos.map(f=>f.campo).join(", ")}.`);
  }
  for (const m of MODULOS) {
    const exp = EJ.esperado[m.id], ini = filas.length;
    if (m.ty === "form") revisar(m,exp,form(m.id),m.t);
    else {
      const regs = ST.regs[m.id];
      if (regs.length !== exp.length) {
        avisos.push(`${m.t}: se requieren ${exp.length} registros y hay ${regs.length}.`);
        filas.push({ donde:m.t, campo:"Cantidad de registros", esp:exp.length, got:regs.length, ok:false });
      }
      const libres = [...regs];
      exp.forEach((e,i)=>{
        const nombre = e._n || `${NOMBRE_DEF[m.id]} ${i+1}`;
        const donde = `${m.t} · ${nombre}${e._bp?" / "+e._bp:""}`;
        const pos = libres.findIndex(r=>norm(r.nombre)===norm(nombre) && (!e._bp || r.bp===e._bp));
        const r = pos<0 ? null : libres.splice(pos,1)[0];
        filas.push({donde, campo:"Identificación", esp:nombre, got:r?.nombre, ok:!!r});
        if (!r) avisos.push(`${donde}: falta el registro o no corresponde a esa planta.`);
        revisar(m,e,r,donde);
      });
    }
    resumen(m.id,m.t,ini);
  }
  const inicio = filas.length;
  for (const a of adjuntos()) {
    const got = ST.vinculos[a.id];
    const destino = destinos().find(x=>x.id===got);
    const ok = norm(destino?.nombre)===norm(a.correcto) && (a.id!=="F01" || ST.regs[EJ.id==="e4"?"taller":"aula"].some(r=>r.uid===got));
    filas.push({donde:"Evidencias",campo:a.texto,esp:a.correcto,got:destino?.nombre,ok});
    if (!ok) avisos.push(`${a.id}: revisar vínculo de evidencia.`);
  }
  resumen("evidencias","Evidencias",inicio);
  const ok = filas.filter(f=>f.ok).length;
  const bruto = Math.floor(100*ok/filas.length);
  const pct = avisos.length ? Math.min(UMBRAL-1,bruto) : bruto;
  return {filas, avisos, porMod, errores, pct, bruto};
}
function finalizar() {
  if (LIBRE) { toast("El modo libre no tiene corrección. Elegí un ejercicio para practicar con nota."); return; }
  if (cuenta !== "invitado" && cuenta !== sessionStorage.getItem("rue_sim_actual")) {
    return toast("Cambió la sesión. Volvé al aula e ingresá otra vez.");
  }
  if (ST.finalizado) return;
  medir();
  const R = corregir(), res = leer(KRES, {}), previo = res[EJ.id];
  const prev = previo?.version===3 ? previo : {mejor:0,intentos:0,historico:previo ?? null};
  const duracion = tiempos();
  if (examen) {
    const fecha = new Date().toISOString();
    res[EJ.id] = {version:3, primerAprobado:prev.primerAprobado || (R.pct>=UMBRAL ? fecha : null), historico:prev.historico ?? null, mejor:Math.max(prev.mejor,R.pct), ultimo:R.pct,
      intentos:prev.intentos+1, fecha, ...duracion, errores:R.errores};
    try { localStorage.setItem(KRES, JSON.stringify(res)); }
    catch { return toast("No se guardó el intento. Revisá el almacenamiento y reintentá."); }
    ST.finalizado = true;
    guardarEstado();
  }
  const malas = R.filas.filter(f => !f.ok), aprobado = R.pct >= UMBRAL;
  dialogo("Resultado del ejercicio", `
    <p>${!examen ? "Entrenamiento sin nota." : cuenta.startsWith("prueba:") ? "Prueba de supervisión sin acreditación. Volvé al aula para confirmar el resultado en Firebase." : cuenta === "invitado" ? "Práctica sin cuenta. Iniciá el ejercicio desde el aula para registrar tu nota." : "Volvé al aula para incorporar esta nota a tu avance."}</p>
    <div class="res-score ${aprobado ? "ok" : "mal"}">${R.pct} %</div>
    <div>${aprobado ? "Objetivo alcanzado." : `Todavía no alcanza el ${UMBRAL} %. Revisá los errores, corregí y volvé a finalizar.`}
      ${examen?`Mejor examen: <b>${res[EJ.id].mejor} %</b> · intento ${res[EJ.id].intentos}.`:""}
      Tiempo visible: ${duracion.segundos} s. ${R.avisos.length?`Aciertos: ${R.bruto} %. Hay bloqueos: nota máxima 79 %.`:""}</div>
    <div class="mods-res">${Object.entries(R.porMod).map(([k, [a, b]]) => `<span>${esc(k)}: ${a}/${b}</span>`).join("")}</div>
    ${R.avisos.length ? `<div class="alerta">${R.avisos.map(esc).join("<br>")}</div>` : ""}
    ${malas.length ? `<h3 style="font-size:14px;margin:.8rem 0 .2rem">Para corregir (${malas.length})</h3>
      <table class="det"><thead><tr><th>Dónde</th><th>Pregunta</th><th>Esperado</th><th>Cargado</th></tr></thead><tbody>
      ${malas.map(f => `<tr class="mal"><td>${esc(f.donde)}</td><td>${esc(f.campo)}</td><td>${esc(mostrar(f.esp))}</td><td>${esc(mostrar(f.got))}</td></tr>`).join("")}</tbody></table>` : ""}
    <details style="margin-top:.6rem"><summary>Ver todo lo corregido (${R.filas.length})</summary><table class="det"><tbody>
      ${R.filas.map(f => `<tr class="${f.ok ? "ok" : "mal"}"><td>${esc(f.donde)}</td><td>${esc(f.campo)}</td><td>${esc(mostrar(f.got))}</td></tr>`).join("")}</tbody></table></details>`,
    `<a class="b gris" href="../planos/?ej=${EJ.id}&amp;modo=${modo}">Abrir plano</a><a class="b gris" style="text-decoration:none;text-align:center" href="../aula/#/simulador">Volver al aula</a><button type="button" class="b g" data-cerrar>${examen?"Nuevo intento en blanco":"Seguir corrigiendo"}</button>`, true);
}

/* ---------- ficha y opciones ---------- */
function pintarFicha() {
  if (!EJ?.ficha) return;
  $("#ficha").innerHTML = `<button type="button" class="cerrar" id="fCerrar">✕ Cerrar</button><h2>📋 Ficha de campo</h2>
    <div style="font-size:12px;color:#555">${esc(EJ.titulo)} · ${esc(EJ.escuela.nom)} (${esc(EJ.escuela.cod)})</div>
    <p style="font-size:12.5px;background:#fffbeb;padding:.4rem .5rem;border-radius:4px">Esto es lo que observaste y mediste en la visita. Cargalo en el RUE: elegí la opción que corresponde a cada observación. Lo que no figura acá, dejalo sin responder si el sistema lo permite.</p>
    ${EJ.ficha.map(([t, items]) => `<h3>${esc(t)}</h3><ul>${items.map(i => `<li>${esc(i)}</li>`).join("")}</ul>`).join("")}`;
  $("#fCerrar").addEventListener("click", () => { $("#ficha").hidden = true; });
}
function reiniciar() {
  activo = null;
  ST = nuevoEstado(); ST.logged = true;
  if (EJ.escuela.gps) form("general").draft.coord = {lat:String(EJ.escuela.gps[0]),lon:String(EJ.escuela.gps[1])};
  Object.assign(UI,{abierto:false,mod:null,reg:null,errs:{},alerta:{}});
  guardarEstado(); pintar();
}
function menuOpciones() {
  dialogo("Opciones del simulador", `
    <p><b>${esc(EJ ? EJ.titulo : "Simulador")}</b></p>
    <ul style="padding-left:1.1rem;font-size:13px">
      <li><b>Reiniciar</b> borra todo lo cargado en este ejercicio (no borra tus resultados).</li>
      <li><b>Cerrar sesión</b> vuelve a la pantalla de acceso del RUE.</li></ul>
    <div class="notas" style="font-size:12px"><b>Supuestos (a validar con el RUE real)</b><ul>${SUPUESTOS.map(s => `<li>${esc(s)}</li>`).join("")}</ul></div>`,
    `<a class="b gris" style="text-decoration:none;text-align:center" href="./">Elegir otro ejercicio</a>${EJ ? `<button type="button" class="b o" id="oSalir">Cerrar sesión</button><button type="button" class="b r" id="oReset">Reiniciar</button>` : ""}`, true);
  $("#oReset")?.addEventListener("click", () => { reiniciar(); cerrarDialogo(); toast("Ejercicio reiniciado."); });
  $("#oSalir")?.addEventListener("click", () => { ST.logged = false; UI.abierto = false; guardarEstado(); cerrarDialogo(); pintar(); });
}

/* ---------- ciclo de pintado y eventos ---------- */
function pintar() {
  medir();
  $("#bAyuda").hidden = examen;
  $("#bFin").title = examen ? "Entregar y cerrar intento" : "Ver corrección de práctica";
  const y0 = window.scrollY;
  document.body.classList.toggle("sin-ayuda", !UI.ayudas);
  $("#bAyuda").setAttribute("aria-pressed", String(UI.ayudas));
  if (!EJ) { $("#root").innerHTML = vInicio(); return; }
  const prueba = cuenta.startsWith("prueba:");
  $("#prEj").textContent = `${prueba ? "PRUEBA DE SUPERVISIÓN · " : ""}${modo.toUpperCase()} · ${EJ.titulo}`;
  // En el entorno privado se ensaya la ficha, sin simular el ingreso del censista.
  if (prueba && examen) ST.logged = true;
  $("#bFicha").hidden = !EJ.ficha; $("#bFin").hidden = LIBRE || !ST.logged;
  if (!ST.logged) { $("#root").innerHTML = vLogin(); bindLogin(); return; }
  $("#root").innerHTML = vApp();
  window.scrollTo(0, y0);
}
function bindLogin() {
  nuevoCaptcha();
  $("#lAct").addEventListener("click", () => { nuevoCaptcha(); $("#lCap").value = ""; });
  $("#fLogin").addEventListener("submit", ev => {
    ev.preventDefault();
    const err = t => { $("#lErr").textContent = t; };
    const doc = $("#lDoc").value.trim(), pass = $("#lPass").value; $("#lPass").value = "";
    if (!doc || !pass) return err("Complete N° Documento y Contraseña.");
    if (!$("#lCap").value) return err("Ingrese el texto de la imagen.");
    if ($("#lCap").value !== CAP) { nuevoCaptcha(); $("#lCap").value = ""; return err("El texto no coincide con la imagen (distingue mayúsculas y minúsculas). Se generó un código nuevo."); }
    if (doc !== DOC || pass !== PASS) { nuevoCaptcha(); $("#lCap").value = ""; return err(`Usuario o contraseña incorrectos. En el simulador use el documento ${DOC} y la contraseña ${PASS}.`); }
    ST.logged = true; guardarEstado(); pintar(); toast("Bienvenido/a. Toque el ícono de lista de la escuela para abrir las fiscalizaciones.");
    if (modo==="guia" && EJ.ficha && innerWidth > 1100) { pintarFicha(); $("#ficha").hidden = false; }
  });
}
function objDe(key) { const [mid, uid] = key.split(":"); return uid ? ST.regs[mid].find(r => r.uid === uid) : form(mid); }
function alCambiar(ev) {
  const t = ev.target, key = t.dataset.k, id = t.dataset.id; if (!key || !id) return;
  const obj = objDe(key); if (!obj) return; const v = obj.draft;
  const [mid] = key.split(":"), q = todas(MOD[mid]).find(x => x.id === id);
  if (id === "_obs") v._obs = t.value;
  else if (q.ty === "radio") v[id] = t.value;
  else if (q.ty === "check") { const s = new Set(v[id] || []); t.checked ? s.add(t.value) : s.delete(t.value); v[id] = q.o.filter(o => s.has(o)); }
  else if (q.ty === "cant") { const o = { ...(v[id] || {}) }; if (t.dataset.cant === "chk") { if (t.checked) o[t.value] = ""; else delete o[t.value]; } else o[t.dataset.cant] = t.value.trim(); v[id] = o; }
  else if (t.dataset.sub) { v[id] = { ...(v[id] || {}), [t.dataset.sub]: t.value.trim() }; }
  else v[id] = t.value;
  if (UI.alerta[key]?.tipo === "ok") delete UI.alerta[key];
  if (UI.errs[key]?.[id]) delete UI.errs[key][id];
  guardarEstado();
  if (q?.ty === "coord") {   // actualiza GMS y UTM sin repintar (no pierde el foco)
    const box = t.closest(".q"), c = v[id], la = numero(c.lat), lo = numero(c.lon), [x, yv] = utm(la, lo);
    box.querySelector('[data-dms="lat"]').value = dms(la, "N", "S"); box.querySelector('[data-dms="lon"]').value = dms(lo, "E", "W");
    box.querySelector('[data-utm="x"]').value = x; box.querySelector('[data-utm="y"]').value = yv; return;
  }
  if (ev.type === "change" && (t.type === "radio" || t.type === "checkbox")) pintar();
}
document.addEventListener("input", e => { if (e.target.matches("input[type=text],textarea,input:not([type])")) alCambiar(e); });
document.addEventListener("change", e => { if (e.target.matches("input[type=radio],input[type=checkbox]")) alCambiar(e); });
document.addEventListener("click", e => {
  const t = e.target.closest("button, a"); if (!t) return;
  if (t.matches("[data-cerrar]")) { cerrarDialogo(); return; }
  if (t.matches("[data-inactivo]")) { e.preventDefault(); toast("Esta opción no está disponible en el simulador."); return; }
  if (t.matches("[data-icono]")) { toast("En el simulador se usa solo el ícono negro de lista (Fiscalizaciones)."); return; }
  if (t.id === "bLista") { UI.abierto = true; pintar(); $(".fisc")?.scrollIntoView({ behavior: "smooth" }); return; }
  if (t.dataset.mod) { UI.mod = UI.mod === t.dataset.mod ? null : t.dataset.mod; UI.reg = null; guardarEstado(); pintar(); return; }
  if (t.dataset.reg) { UI.reg = UI.reg === t.dataset.reg ? null : t.dataset.reg; pintar(); return; }
  if (t.dataset.guardar) { guardar(t.dataset.guardar); return; }
  if (t.dataset.editar) { const r = objDe(t.dataset.editar); r.bloqueado = false; delete UI.alerta[t.dataset.editar]; guardarEstado(); pintar(); return; }
  if (t.dataset.eliminar) { abrirEliminar(t.dataset.eliminar); return; }
  if (t.dataset.agregar) { abrirAgregar(t.dataset.agregar); return; }
  if (t.dataset.ay) { UI.ayAbierta[t.dataset.ay] = !UI.ayAbierta[t.dataset.ay]; pintar(); return; }
});
$("#modal").addEventListener("click", e => { if (e.target.id === "modal") cerrarDialogo(); });
document.addEventListener("keydown", e => { if (e.key === "Escape") { if (!$("#modal").hidden) cerrarDialogo(); else $("#ficha").hidden = true; } });
$("#bAyuda").addEventListener("click", () => { UI.ayudas = !UI.ayudas; escribir("rue_sim_ayudas", UI.ayudas); pintar(); });
$("#bFicha").addEventListener("click", () => { const f = $("#ficha"); if (f.hidden) pintarFicha(); f.hidden = !f.hidden; });
$("#bFin").addEventListener("click", () => {
  if (!examen) return finalizar();
  dialogo("Entregar examen", "Se cerrará este intento y se corregirán solo los datos guardados. Para repetir empezarás en blanco.",
    '<button class="b gris" data-cerrar>Seguir cargando</button><button class="b g" id="entregar">Entregar examen</button>');
  $("#entregar").addEventListener("click", finalizar);
});
$("#bMenu").addEventListener("click", menuOpciones);

document.addEventListener("click", e => {
  if (e.target.closest('a[href^="?ej="], a[href="./"], a[href^="../planos/"]') && cuenta === sessionStorage.getItem("rue_sim_actual"))
    sessionStorage.setItem("rue_sim_enlace", cuenta);
});
if (ST.finalizado) ST = nuevoEstado();
if (EJ_ID && !EJ) { location.replace("./"); return; }
/* Precarga del GPS cuando el ejercicio lo indica (el sistema trae las coordenadas). */
if (EJ?.escuela.gps && !form("general").draft.coord) form("general").draft.coord = { lat: String(EJ.escuela.gps[0]), lon: String(EJ.escuela.gps[1]) };
document.title = EJ ? `${EJ.titulo} · Simulador RUE` : "Simulador de carga del RUE · práctica";
pintar();
window.__sim = { corregir: () => EJ?.esperado ? corregir() : null, estado: () => ST, get captcha() { return CAP; } };
})();
