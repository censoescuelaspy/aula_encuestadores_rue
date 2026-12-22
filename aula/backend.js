/* Capa de acceso a datos del aula. Dos implementaciones con la MISMA interfaz:
   - Firebase (Auth + Firestore): producción. Se activa si config.firebase.apiKey está definido.
   - Demo: todo en localStorage del navegador, solo para probar la interfaz (NO es seguro ni compartido).
   Colecciones Firestore: usuarios/{uid} · progreso/{uid} · calificaciones/{uid} ·
   respuestas_quiz/{id} · clases/{id} · ajustes/visibilidad · cedulas/{cedula} · docentes/{email} */

const ERR = {
  "auth/email-already-in-use": "Ese correo ya tiene una cuenta. Ingresá o recuperá tu contraseña.",
  "auth/invalid-credential": "Correo o contraseña incorrectos.",
  "auth/wrong-password": "Correo o contraseña incorrectos.",
  "auth/user-not-found": "Correo o contraseña incorrectos.",
  "auth/invalid-email": "El correo no es válido.",
  "auth/weak-password": "La contraseña es muy débil (mínimo 8 caracteres, con letras y números).",
  "auth/too-many-requests": "Demasiados intentos. Esperá unos minutos y volvé a intentar.",
  "auth/network-request-failed": "Sin conexión con el servidor. Revisá tu internet.",
  "auth/popup-closed-by-user": "Cerraste la ventana de Google antes de terminar.",
  "auth/popup-blocked": "El navegador bloqueó la ventana de Google. Permití las ventanas emergentes.",
  "auth/requires-recent-login": "Por seguridad, volvé a ingresar y repetí la operación.",
  "auth/operation-not-allowed": "Este método de ingreso no está habilitado en el servidor.",
  "auth/unauthorized-domain": "Este dominio no está autorizado en Firebase (Authentication → Configuración → Dominios autorizados).",
  "permission-denied": "No tenés permiso para esta operación (revisá las reglas de Firestore).",
  "cedula-duplicada": "Esa cédula ya está registrada. Si es tuya, ingresá con tu cuenta o contactá al docente.",
};
export const msgError = e => ERR[e?.code] || ERR[e?.message] || (e?.message && !/^Firebase/.test(e.message) ? e.message : "Ocurrió un error. Intentá de nuevo.");

/* ===================== FIREBASE ===================== */
async function crearFirebase(cfg) {
  const fb = await import("./vendor/firebase.js");
  const app = fb.initializeApp(cfg.firebase);
  const auth = fb.getAuth(app), db = fb.getFirestore(app);
  const emu = window.__CVD_EMULATOR__;
  if (emu) { fb.connectAuthEmulator(auth, emu.auth, { disableWarnings: true }); fb.connectFirestoreEmulator(db, emu.fsHost, emu.fsPort); }
  const U = u => u && ({ uid: u.uid, email: u.email, emailVerified: u.emailVerified, proveedor: u.providerData[0]?.providerId || "password", displayName: u.displayName || "" });
  const get = async (col, id) => { const s = await fb.getDoc(fb.doc(db, col, id)); return s.exists() ? s.data() : null; };
  const wait = new Promise(r => { const off = fb.onAuthStateChanged(auth, () => { off(); r(); }); });
  return {
    modo: "firebase",
    listo: wait,
    actual: () => U(auth.currentUser),
    onAuth: cb => fb.onAuthStateChanged(auth, u => cb(U(u))),
    async registrar(email, clave) {
      const c = await fb.createUserWithEmailAndPassword(auth, email, clave);
      try { await fb.sendEmailVerification(c.user); } catch {}
      return U(c.user);
    },
    async ingresar(email, clave) { return U((await fb.signInWithEmailAndPassword(auth, email, clave)).user); },
    async ingresarGoogle() { return U((await fb.signInWithPopup(auth, new fb.GoogleAuthProvider())).user); },
    salir: () => fb.signOut(auth),
    async recuperar(email) { await fb.sendPasswordResetEmail(auth, email); return {}; },
    async cambiarClave(actual, nueva) {
      const u = auth.currentUser; await fb.reauthenticateWithCredential(u, fb.EmailAuthProvider.credential(u.email, actual)); await fb.updatePassword(u, nueva);
    },
    async reenviarVerificacion() { await fb.sendEmailVerification(auth.currentUser); },
    async recargar() { await auth.currentUser.reload(); await auth.currentUser.getIdToken(true); return U(auth.currentUser); },
    cargarPerfil: uid => get("usuarios", uid),
    async guardarPerfil(uid, perfil, nuevo) {
      const b = fb.writeBatch(db);
      b.set(fb.doc(db, "usuarios", uid), { ...perfil, actualizado: fb.serverTimestamp() }, { merge: !nuevo });
      if (nuevo) b.set(fb.doc(db, "cedulas", perfil.cedula), { uid });
      try { await b.commit(); } catch (e) { if (nuevo && e.code === "permission-denied") { const err = new Error("cedula-duplicada"); throw err; } throw e; }
    },
    actualizarAlumno: (uid, campos) => fb.setDoc(fb.doc(db, "usuarios", uid), { ...campos, actualizado: fb.serverTimestamp() }, { merge: true }),
    cambiarEstadoMatricula: (uid, activa) => fb.setDoc(fb.doc(db, "usuarios", uid), { matriculaActiva: activa, bajaFecha: activa ? null : fb.serverTimestamp(), actualizado: fb.serverTimestamp() }, { merge: true }),
    async leerPruebas(uid) {
      const snap = await fb.getDoc(fb.doc(db, "pruebas_supervision", uid));
      if (snap.metadata.fromCache || snap.metadata.hasPendingWrites) throw Error("Sin confirmación del servidor");
      return snap.data() || {};
    },
    guardarPruebas: (uid, sim) => fb.setDoc(fb.doc(db, "pruebas_supervision", uid),
      {sim, actualizado: fb.serverTimestamp()}, {merge:true}),
    cargarProgreso: uid => get("progreso", uid),
    guardarProgreso: (uid, p) => fb.setDoc(fb.doc(db, "progreso", uid), { ...p, actualizado: fb.serverTimestamp() }),
    async cargarCalificaciones(uid) { const d = await get("calificaciones", uid); return {...d?.oficial, fechaMs:d?.actualizado?.toMillis?.() ?? 0}; },
    diag: {},
    async esDocente(u) {
      if (!u?.emailVerified) { this.diag.motivo = "correo_no_verificado"; return false; }
      try { const ok = !!(await get("docentes", u.email)); this.diag.motivo = ok ? "ok" : "no_figura_en_docentes"; return ok; }
      catch (e) { this.diag.motivo = "error:" + (e.code || e.message); return false; }
    },
    async listarAlumnos() {
      const [us, pr, ca] = await Promise.all(["usuarios", "progreso", "calificaciones"].map(c => fb.getDocs(fb.collection(db, c))));
      const m = {}; us.forEach(d => m[d.id] = { uid: d.id, perfil: d.data(), progreso: {}, oficial: {} });
      pr.forEach(d => m[d.id] && (m[d.id].progreso = d.data())); ca.forEach(d => m[d.id] && (m[d.id].oficial = {...d.data().oficial, fechaMs:d.data().actualizado?.toMillis?.() ?? 0}));
      return Object.values(m);
    },
    guardarIntentoQuiz: (uid, intento) => fb.setDoc(fb.doc(db, "respuestas_quiz", intento.id), { ...intento, uid }),
    async listarIntentosQuiz() { return (await fb.getDocs(fb.collection(db, "respuestas_quiz"))).docs.map(d => ({ id: d.id, ...d.data() })); },
    async listarMensajesDocente() {
      const cols = [fb.collection(db, "foro_prensa"), ...[1, 2, 4, 5, 6, 7, 8].map(n => fb.collection(db, "foros", String(n), "mensajes"))];
      const lotes = await Promise.all(cols.map(c => fb.getDocs(c)));
      return lotes.flatMap((l, i) => l.docs.map(d => ({ id: d.id, unidad: i < 1 ? 3 : [1, 2, 4, 5, 6, 7, 8][i - 1], ...d.data() })));
    },
    cargarSeguimiento: () => get("seguimiento", "configuracion"),
    guardarSeguimiento: datos => fb.setDoc(fb.doc(db, "seguimiento", "configuracion"), { ...datos, actualizado: fb.serverTimestamp() }),
    async listarEnviosSeguimiento() { return (await fb.getDocs(fb.collection(db, "seguimiento_envios"))).docs.map(d => ({ id: d.id, ...d.data() })); },
    cargarPlanillasDocente: email => get("docentes", email.toLowerCase()),
    guardarCalificaciones: (uid, oficial) => fb.setDoc(fb.doc(db, "calificaciones", uid), { oficial, actualizado: fb.serverTimestamp() }),
    async cargarVisibilidad() { const d = await get("ajustes", "visibilidad"); return { ocultos: d?.ocultos || {}, eliminados: d?.eliminados || {} }; },
    guardarVisibilidad: (ocultos, eliminados = {}) => fb.setDoc(fb.doc(db, "ajustes", "visibilidad"), { ocultos, eliminados, actualizado: fb.serverTimestamp() }),
    eliminarClase: id => fb.deleteDoc(fb.doc(db, "clases", id)),
    async listarClases() { return (await fb.getDocs(fb.collection(db, "clases"))).docs.map(d => ({ id: d.id, ...d.data(), actualizado: undefined })); },
    guardarClase: (c) => { const { id, ...r } = c; return fb.setDoc(fb.doc(db, "clases", id), { ...r, actualizado: fb.serverTimestamp() }); },
    async listarForoPrensa() { return (await fb.getDocs(fb.collection(db, "foro_prensa"))).docs.map(d => ({ id: d.id, ...d.data() })); },
    guardarTemaPrensa: (uid, tema) => fb.setDoc(fb.doc(db, "foro_prensa", uid), { ...tema, uid, tipo: "tema", creado: fb.serverTimestamp() }),
    guardarRespuestaPrensa: (id, respuesta) => fb.setDoc(fb.doc(db, "foro_prensa", id), { ...respuesta, tipo: "respuesta", creado: fb.serverTimestamp() }),
    async eliminarMensajePrensa(id) {
      const posts = await fb.getDocs(fb.collection(db, "foro_prensa"));
      const ids = posts.docs.filter(d => d.id === id || d.data().parentId === id).map(d => d.id);
      for (let i = 0; i < ids.length; i += 400) {
        const b = fb.writeBatch(db); ids.slice(i, i + 400).forEach(x => b.delete(fb.doc(db, "foro_prensa", x))); await b.commit();
      }
    },
    async listarForoUnidad(n) {
      if (n === 3) return this.listarForoPrensa();
      return (await fb.getDocs(fb.collection(db, "foros", String(n), "mensajes"))).docs.map(d => ({ id: d.id, ...d.data() }));
    },
    guardarTemaUnidad(n, uid, tema) {
      if (n === 3) return this.guardarTemaPrensa(uid, tema);
      return fb.setDoc(fb.doc(db, "foros", String(n), "mensajes", uid), { ...tema, uid, tipo: "tema", creado: fb.serverTimestamp() });
    },
    guardarRespuestaUnidad(n, id, respuesta) {
      if (n === 3) return this.guardarRespuestaPrensa(id, respuesta);
      return fb.setDoc(fb.doc(db, "foros", String(n), "mensajes", id), { ...respuesta, tipo: "respuesta", creado: fb.serverTimestamp() });
    },
    async eliminarMensajeUnidad(n, id) {
      if (n === 3) return this.eliminarMensajePrensa(id);
      const col = fb.collection(db, "foros", String(n), "mensajes");
      const posts = await fb.getDocs(col);
      const ids = posts.docs.filter(d => d.id === id || d.data().parentId === id).map(d => d.id);
      for (let i = 0; i < ids.length; i += 400) {
        const b = fb.writeBatch(db); ids.slice(i, i + 400).forEach(x => b.delete(fb.doc(col, x))); await b.commit();
      }
    },
  };
}

/* ===================== DEMO (localStorage) ===================== */
async function hash(s) { const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join(""); }
function crearDemo(cfg) {
  const K = "rue_demo_db", KS = "rue_demo_sesion";
  const rd = () => { try { return JSON.parse(localStorage.getItem(K)) || {}; } catch { return {}; } };
  const db0 = () => Object.assign({ cuentas: {}, usuarios: {}, progreso: {}, calificaciones: {}, respuestasQuiz: {}, cedulas: {}, clases: {}, foroPrensa: {}, foros: {}, seguimiento: {}, seguimientoEnvios: {} }, rd());
  const wr = d => { try { localStorage.setItem(K, JSON.stringify(d)); } catch {} };
  const listeners = [];
  const sesion = () => { try { return localStorage.getItem(KS); } catch { return null; } };
  const U = email => { const d = db0(), c = d.cuentas[email]; return c ? { uid: c.uid, email, emailVerified: true, proveedor: c.proveedor, displayName: c.displayName || "" } : null; };
  const emit = () => { const u = sesion() ? U(sesion()) : null; listeners.forEach(f => f(u)); };
  const err = code => Object.assign(new Error(code), { code });
  const uid = () => "demo_" + crypto.getRandomValues(new Uint32Array(2)).join("");
  const setSes = e => { try { e ? localStorage.setItem(KS, e) : localStorage.removeItem(KS); } catch {} emit(); };
  return {
    modo: "demo", listo: Promise.resolve(),
    actual: () => (sesion() ? U(sesion()) : null),
    onAuth: cb => { listeners.push(cb); setTimeout(() => cb(sesion() ? U(sesion()) : null)); },
    async registrar(email, clave) {
      email = email.toLowerCase(); const d = db0(); if (d.cuentas[email]) throw err("auth/email-already-in-use");
      const salt = uid(); d.cuentas[email] = { uid: uid(), salt, h: await hash(salt + clave), proveedor: "password" }; wr(d); setSes(email); return U(email);
    },
    async ingresar(email, clave) {
      email = email.toLowerCase(); const c = db0().cuentas[email];
      if (!c || c.proveedor !== "password" || c.h !== await hash(c.salt + clave)) throw err("auth/invalid-credential");
      setSes(email); return U(email);
    },
    async ingresarGoogle() {
      const e = (prompt("MODO DEMO — escribí un correo de Google simulado:") || "").trim().toLowerCase(); if (!e) throw err("auth/popup-closed-by-user");
      const d = db0(); if (!d.cuentas[e]) { d.cuentas[e] = { uid: uid(), proveedor: "google.com", displayName: e.split("@")[0] }; wr(d); } setSes(e); return U(e);
    },
    async salir() { setSes(null); },
    async recuperar(email) {
      email = email.toLowerCase(); const d = db0(), c = d.cuentas[email]; if (!c || c.proveedor !== "password") return {};
      const tmp = "Temp" + Math.floor(1000 + Math.random() * 9000) + "x"; c.h = await hash(c.salt + tmp); wr(d); return { demo: `MODO DEMO: en producción recibirías un correo con un enlace. Tu contraseña temporal es: ${tmp}` };
    },
    async cambiarClave(actual, nueva) {
      const e = sesion(), d = db0(), c = d.cuentas[e]; if (c.h !== await hash(c.salt + actual)) throw err("auth/invalid-credential"); c.h = await hash(c.salt + nueva); wr(d);
    },
    async reenviarVerificacion() {}, async recargar() { return U(sesion()); },
    async cargarPerfil(u) { return db0().usuarios[u] || null; },
    async guardarPerfil(u, perfil, nuevo) {
      const d = db0(); if (nuevo && d.cedulas[perfil.cedula] && d.cedulas[perfil.cedula] !== u) throw err("cedula-duplicada");
      d.usuarios[u] = { ...(d.usuarios[u] || {}), ...perfil }; if (nuevo) d.cedulas[perfil.cedula] = u; wr(d);
    },
    async actualizarAlumno(u, campos) { const d = db0(); if (!d.usuarios[u]) throw err("Matrícula inexistente."); d.usuarios[u] = { ...d.usuarios[u], ...campos, actualizado: new Date().toISOString() }; wr(d); },
    async cambiarEstadoMatricula(u, activa) { const d = db0(); if (!d.usuarios[u]) throw err("Matrícula inexistente."); d.usuarios[u] = { ...d.usuarios[u], matriculaActiva: activa, bajaFecha: activa ? null : new Date().toISOString(), actualizado: new Date().toISOString() }; wr(d); },
    async cargarProgreso(u) { return db0().progreso[u] || null; },
    async guardarProgreso(u, p) { const d = db0(); d.progreso[u] = p; wr(d); },
    async cargarCalificaciones(u) { return db0().calificaciones[u] || {}; },
    diag: {},
    async esDocente(u) { const ok = !!u && (cfg.demo?.docentes || []).includes(u.email); this.diag.motivo = ok ? "ok" : "no_figura_en_docentes"; return ok; },
    async listarAlumnos() { const d = db0(); return Object.entries(d.usuarios).map(([u, perfil]) => ({ uid: u, perfil, progreso: d.progreso[u] || {}, oficial: d.calificaciones[u] || {} })); },
    async guardarIntentoQuiz(u, intento) { const d = db0(); d.respuestasQuiz[intento.id] = { ...intento, uid: u }; wr(d); },
    async listarIntentosQuiz() { return Object.values(db0().respuestasQuiz); },
    async listarMensajesDocente() { const d = db0(); return [...Object.values(d.foroPrensa), ...Object.values(d.foros).flatMap(x => Object.values(x))]; },
    async cargarSeguimiento() { return db0().seguimiento; },
    async guardarSeguimiento(datos) { const d = db0(); d.seguimiento = datos; wr(d); },
    async listarEnviosSeguimiento() { return Object.values(db0().seguimientoEnvios); },
    async cargarPlanillasDocente() { return { planillas: cfg.demo?.planillas || {} }; },
    async guardarCalificaciones(u, o) { const d = db0(); d.calificaciones[u] = {...o,fechaMs:Date.now()}; wr(d); },
    async cargarVisibilidad() { const v = db0().ajustes?.visibilidad || {}; return { ocultos: v.ocultos || {}, eliminados: v.eliminados || {} }; },
    async guardarVisibilidad(ocultos, eliminados = {}) { const d = db0(); d.ajustes = { ...(d.ajustes || {}), visibilidad: { ocultos, eliminados } }; wr(d); },
    async eliminarClase(id) { const d = db0(); delete d.clases[id]; wr(d); },
    async listarClases() { return Object.entries(db0().clases).map(([id, c]) => ({ id, ...c })); },
    async guardarClase(c) { const d = db0(), { id, ...r } = c; d.clases[id] = r; wr(d); },
    async listarForoPrensa() { return Object.entries(db0().foroPrensa).map(([id, p]) => ({ id, ...p })); },
    async guardarTemaPrensa(u, tema) { const d = db0(); if (d.foroPrensa[u]) throw err("Ya publicaste tu análisis inicial."); d.foroPrensa[u] = { ...tema, uid: u, tipo: "tema", creado: new Date().toISOString() }; wr(d); },
    async guardarRespuestaPrensa(id, respuesta) { const d = db0(); d.foroPrensa[id] = { ...respuesta, tipo: "respuesta", creado: new Date().toISOString() }; wr(d); },
    async eliminarMensajePrensa(id) { const d = db0(); Object.keys(d.foroPrensa).forEach(x => { if (x === id || d.foroPrensa[x].parentId === id) delete d.foroPrensa[x]; }); wr(d); },
    async listarForoUnidad(n) { if (n === 3) return this.listarForoPrensa(); return Object.entries(db0().foros[n] || {}).map(([id, p]) => ({ id, ...p })); },
    async guardarTemaUnidad(n, uid, tema) {
      if (n === 3) return this.guardarTemaPrensa(uid, tema);
      const d = db0(); d.foros[n] = d.foros[n] || {};
      if (d.foros[n][uid]) throw err("Ya publicaste tu análisis inicial en esta unidad.");
      d.foros[n][uid] = { ...tema, uid, tipo: "tema", creado: new Date().toISOString() }; wr(d);
    },
    async guardarRespuestaUnidad(n, id, respuesta) {
      if (n === 3) return this.guardarRespuestaPrensa(id, respuesta);
      const d = db0(); d.foros[n] = d.foros[n] || {};
      d.foros[n][id] = { ...respuesta, tipo: "respuesta", creado: new Date().toISOString() }; wr(d);
    },
    async eliminarMensajeUnidad(n, id) {
      if (n === 3) return this.eliminarMensajePrensa(id);
      const d = db0(); const posts = d.foros[n] || {};
      Object.keys(posts).forEach(x => { if (x === id || posts[x].parentId === id) delete posts[x]; }); wr(d);
    },
  };
}

export async function crearBackend(cfg) {
  if (cfg.firebase?.apiKey) return crearFirebase(cfg);
  return crearDemo(cfg);
}
