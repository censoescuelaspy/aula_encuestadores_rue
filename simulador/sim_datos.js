/* Simulador de carga del RUE · estructura de pantallas y ejercicios.
   Fuente: capturas reales del módulo "Relevamiento de Infraestructura" del RUE incluidas en el
   Manual del Encuestador CIALPA (manual/assets/image1..54) y las tablas de ese manual.
   Todo lo marcado con sup:true NO se ve en las capturas: está reconstruido desde el manual o supuesto
   y debe validarse contra el sistema real. Se lista en la pantalla "Notas del simulador". */
(function () {
"use strict";
const SN = ["Si", "No"];
const EBR = ["Bueno", "Regular", "Malo"];
const INTN = ["Si - Cumple con la norma INTN de accesibilidad - SI", "Si - Cumple con la norma INTN de accesibilidad - NO", "No"];
const PISO_MAT = ["Baldosas (Layota, granito, ceramica, calcárea)", "Ladrillo", "Alisada o carpeta de cemento", "Tierra", "Otro (especificar)"];
const PISO_EST = ["Completo sin roturas", "Completo con roturas", "Incompleto", "Con hundimientos", "Otro (especificar)"];
const PISO_EST_SAN = ["Completo sin roturas", "Completo con roturas", "Incompleto", "Remendados", "Con hundimientos", "Otro (especificar)"];
const TECHO_MAT = ["Losa H°A°", "Chapa termoacústica con estructura metálica", "Material cerámico (Teja/tejuelón/tejuelita) con estructura de madera o de H°A°", "Chapa de zinc con estructura metálica", "Chapa de fibrocemento con estructura metálica", "Paja con estructura de madera"];
const CHAPAS = [TECHO_MAT[1], TECHO_MAT[3], TECHO_MAT[4]];
const INST = ["Cables en electroductos embutidos", "Cables en canaletas/bandejas externos", "Cables externos", "Cables en electroductos externos"];

const vacio = x => x === undefined || x === null || x === "" || (Array.isArray(x) && !x.length) || (typeof x === "object" && !Array.isArray(x) && !Object.keys(x).length);
/* Regla de visibilidad que se observa en las capturas: la pregunta dependiente se ve mientras la
   pregunta que la controla está sin responder y se oculta cuando la respuesta la descarta. */
const salvo = (id, ...vals) => v => !vals.includes(v[id]);
const si = (id, ...vals) => v => vals.includes(v[id]);
const y = (...fs) => v => fs.every(f => f(v));

/* Pregunta Si/No de defecto con su cantidad cuando es Si (cantidad: supuesta, el manual la pide). */
function defecto(id, n, t, unidad, cuando, ayuda) {
  return [
    { id, n, t, ty: "radio", o: SN, show: cuando, ayuda, sup: true },
    { id: id + "_c", t: unidad === "m2" ? "m2 afectados" : "Cantidad", ty: "num", unit: unidad === "m2" ? "m2" : "", show: y(cuando, si(id, "Si")), sub: true, sup: true },
  ];
}
function techo(p, cuando) {
  const mat = p + "techo_m", es = (...m) => y(cuando, si(mat, ...m));
  return { n: "TECHO", t: "Techo", qs: [
    { id: mat, n: "1", t: "Material predominante en el techo", ty: "radio", o: TECHO_MAT, req: true, show: cuando,
      ayuda: "Marque el material que cubre la mayor parte. Según el material aparecen preguntas de defectos distintas: Losa → fisuras, huecos y goteras; cerámico → vigas, tejuelones, tirantes y deslizamientos; chapas → corrosión y chapas rotas; Paja → pasa directo a Pared." },
    ...defecto(p + "t_fis", "2", "¿La losa presenta fisuras?", "m2", es(TECHO_MAT[0])),
    ...defecto(p + "t_hue", "3", "¿La losa presenta huecos?", "m2", es(TECHO_MAT[0])),
    ...defecto(p + "t_vig", "4", "¿Presenta defectos en vigas o tirantes?", "n", es(TECHO_MAT[2])),
    ...defecto(p + "t_sin", "5", "¿Hay tejuelones sin apoyo?", "m2", es(TECHO_MAT[2])),
    ...defecto(p + "t_rot", "6", "¿Hay tejuelones o tejuelitas rotos?", "m2", es(TECHO_MAT[2])),
    ...defecto(p + "t_tir", "7", "¿Hay tirantes de distintas dimensiones?", "n", es(TECHO_MAT[2])),
    ...defecto(p + "t_des", "8", "¿Hay deslizamientos del techo?", "m2", es(TECHO_MAT[2])),
    ...defecto(p + "t_cor", "9", "¿Hay corrosión en la estructura metálica?", "m2", es(...CHAPAS)),
    ...defecto(p + "t_cha", "10", "¿Hay chapas rotas?", "m2", es(...CHAPAS)),
    ...defecto(p + "t_got", "11", "¿Hay goteras o humedad en el techo?", "m2", es(TECHO_MAT[0], TECHO_MAT[2], ...CHAPAS)),
  ] };
}
function pared(p, cuando) {
  const mat = p + "pared_m", es = (...m) => y(cuando, si(mat, ...m));
  return { n: "PARED", t: "Pared", qs: [
    { id: mat, n: "1", t: "Material predominante en la pared", ty: "radio", o: ["Ladrillo", "Madera", "Otro (especificar)"], req: true, show: cuando,
      ayuda: "Ladrillo → fisuras, desaplomado, revoque y humedad. Madera → solo maderas rotas. Otro → especifique y pase a Piso." },
    { id: p + "pared_otro", t: "Especifique", ty: "text", req: true, show: es("Otro (especificar)"), sub: true, sup: true },
    ...defecto(p + "p_fis", "2", "¿La pared presenta fisuras o grietas?", "m2", es("Ladrillo")),
    { id: p + "p_desa", n: "3", t: "¿La pared está desaplomada (inclinada)?", ty: "radio", o: SN, show: es("Ladrillo"), sup: true },
    { id: p + "p_rev", n: "4", t: "¿La pared tiene revoque?", ty: "radio", o: SN, show: es("Ladrillo"), sup: true },
    { id: p + "p_rev_c", t: "m2 sin revoque", ty: "num", unit: "m2", show: y(es("Ladrillo"), si(p + "p_rev", "No")), sub: true, sup: true },
    ...defecto(p + "p_desp", "5", "¿Hay desprendimiento de revoque?", "m2", es("Ladrillo")),
    ...defecto(p + "p_hum", "6", "¿Hay manchas de humedad en la pared?", "m2", es("Ladrillo")),
    ...defecto(p + "p_mad", "7", "¿Hay maderas rotas en la pared?", "m2", es("Madera")),
  ] };
}
function piso(p, cuando, estados = PISO_EST, nMat = "1", nEst = "2") {
  return { n: "PISO", t: "Piso", qs: [
    { id: p + "piso_m", n: nMat, t: "Material predominante en el piso", ty: "radio", o: PISO_MAT, req: true, show: cuando },
    { id: p + "piso_otro", t: "Especifique", ty: "text", req: true, show: y(cuando, si(p + "piso_m", "Otro (especificar)")), sub: true, sup: true },
    { id: p + "piso_e", n: nEst, t: "¿Cuál es el estado del piso?", ty: "radio", o: estados, req: true, show: cuando,
      ayuda: "Si no está completo sin roturas, estime los m2 afectados: largo × ancho de la zona dañada." },
    { id: p + "piso_e_c", t: "m2 afectados", ty: "num", unit: "m2", show: y(cuando, v => !vacio(v[p + "piso_e"]) && v[p + "piso_e"] !== "Completo sin roturas"), sub: true, sup: true },
  ] };
}
/* Ambientes: aula, dependencia, laboratorio, taller (capturas image30–46). */
function ambiente(tipo) {
  const art = { aula: "el Aula", dependencia: "la Dependencia", laboratorio: "el Laboratorio", taller: "el Taller" }[tipo];
  const ART = art[0].toUpperCase() + art.slice(1);
  const del = { aula: "del aula", dependencia: "de la dependencia", laboratorio: "del laboratorio", taller: "del taller" }[tipo];
  const espLT = tipo === "laboratorio" || tipo === "taller";
  const ok = salvo("sit", "En construcción");
  const n7 = espLT ? { esp: "7.8", vent: "7.9", ventc: "7.10", ilum: "7.11", ilumc: "7.12", toma: "7.13", tomac: "7.14", w: ["7.15", "7.16", "7.17"] }
                   : { vent: "7.8", ventc: "7.9", ilum: "7.10", ilumc: "7.11", toma: "7.12", tomac: "7.13", w: ["7.14", "7.15", "7.16"] };
  const secs = [
    { n: "1", t: "Dimensiones", qs: [{ id: "dim", n: "1.1", t: "Dimensiones", ty: "nums", f: [["l", "Largo (m)"], ["a", "Ancho (m)"]], req: true,
        ayuda: "Mida de pared interior a pared interior con cinta métrica. Metros con un decimal (ej.: 7,5)." }] },
    { n: "2", t: "Situación", qs: [
      { id: "sit", n: "2.1", t: "Seleccione la situación actual", ty: "radio", o: ["En uso", "Sin uso", "En construcción"], req: true,
        ayuda: "En construcción: el sistema salta al siguiente espacio, no se completan los datos estructurales." },
      { id: "sit_mot", t: "Motivo", ty: "text", show: si("sit", "Sin uso"), sub: true, sup: true } ] },
    num(techo("", ok), "3"), num(pared("", ok), "4"), num(piso("", ok), "5"),
    { n: "6", t: "Aberturas", show: ok, qs: [
      { id: "pta_m", n: "6.1", t: "Material de puertas", ty: "radio", o: ["Madera", "Metal", "Otro"] },
      { id: "pta_e", n: "6.2", t: "Estado de conservación de puertas", ty: "radio", o: EBR },
      { id: "ven_m", n: "6.3", t: "Material de ventanas", ty: "radio", o: ["Madera", "Vidrio", "Otro"] },
      { id: "ven_e", n: "6.4", t: "Estado de conservación de ventanas", ty: "radio", o: EBR } ] },
    { n: "7", t: "Instalación eléctrica", show: ok, qs: [
      { id: "tab", n: "7.1", t: "¿Cuenta con tablero seccional independiente?", ty: "radio", o: SN },
      { id: "tab_t", n: "7.2", t: "¿Cuál es el tipo de instalación del tablero seccional independiente?", ty: "radio", o: ["Trifásica", "Monofásica"], show: salvo("tab", "No") },
      { id: "inst", n: "7.3", t: "¿Cómo está realizada la instación eléctrica?", ty: "check", o: INST },
      { id: "aa", n: "7.4", t: `¿${ART} cuenta con Equipo de Aire Acondicionado?`, ty: "radio", o: SN },
      { id: "aa_c", n: "7.5", t: "Cantidad de equipos de aire acondicionado", ty: "num", show: si("aa", "Si"), sup: true },
      { id: "cortes", n: "7.7", t: `¿${ART} sufre de cortes por problemas eléctricos?`, ty: "radio", o: SN },
      ...(espLT ? [{ id: "esp", n: n7.esp, t: `¿${ART} cuenta con equipo especial que requiere de circuito exclusivo?`, ty: "radio", o: SN }] : []),
      { id: "vent", n: n7.vent, t: `¿${ART} cuenta con ventiladores?`, ty: "radio", o: SN },
      { id: "vent_c", n: n7.ventc, t: "Cantidad de ventiladores", ty: "num", show: si("vent", "Si"), sup: true },
      { id: "ilum", n: n7.ilum, t: `¿${ART} cuenta con Iluminacion?`, ty: "radio", o: SN },
      { id: "ilum_c", n: n7.ilumc, t: "Cantidad de luminarias", ty: "num", show: si("ilum", "Si"), sup: true },
      { id: "toma", n: n7.toma, t: `¿${ART} cuenta con tomacorrientes?`, ty: "radio", o: SN },
      { id: "toma_c", n: n7.tomac, t: "Cantidad de tomacorrientes", ty: "num", show: si("toma", "Si"), sup: true },
      { id: "w_max", n: n7.w[0], t: `Potencia según capacidad maxima de Llaves TM Limitadora/corte principal ${del}`, ty: "num", unit: "W", top: true },
      { id: "w_inst", n: n7.w[1], t: `Potencia Instalada estimativa ${del}`, ty: "num", unit: "W", top: true },
      { id: "w_req", n: n7.w[2], t: `Potencia Requerida ${del}`, ty: "num", unit: "W", top: true } ] },
  ];
  if (tipo === "aula") secs.push({ n: "8", t: "Espacios Adaptados", show: ok, qs: [{ id: "adapt", n: "8.1", t: "El espacio utilizado como aula, ¿fue diseñado para otro fin?", ty: "radio", o: SN }] });
  if (espLT) secs.push({ n: "8", t: "Equipamiento", show: ok, qs: [{ id: "equip", n: "8.1", t: "¿Posee equipamiento fijo?", ty: "radio", o: SN }] });
  const nI = tipo === "dependencia" ? "8" : "9";
  secs.push({ n: nI, t: "Intervención", show: ok, sup: espLT, qs: [{ id: "interv", n: nI + ".1", t: "¿Requiere intervención inmediata?", ty: "radio", o: SN }] });
  return secs;
}
/* Numera una sección generada (TECHO/PARED/PISO) con el número que le toca en cada formulario. */
function num(sec, n) {
  return { ...sec, n, show: sec.show, qs: sec.qs.map(q => q.n && !q.n.includes(".") ? { ...q, n: n + "." + q.n } : q) };
}

const MODULOS = [
  { id: "general", t: "General", ty: "form", secs: [
    { n: "1", t: "Coordenadas", sup: true, qs: [
      { id: "coord", n: "1.1", t: "Coordenadas de localización", ty: "coord", req: true,
        ayuda: "El sistema intenta tomar las coordenadas del GPS. Si aparece el error de mapa, abra Google Maps, ubique el marcador sobre la escuela y copie las coordenadas. Rango válido para Paraguay: latitud −19 a −28, longitud −54 a −63." } ] },
    { n: "2", t: "Identificación del local escolar y Acceso", qs: [
      { id: "ident", n: "2.1", t: "Identificación del local escolar y acceso", ty: "ident",
        ayuda: "Datos precargados: verifique. El código de local NO se modifica. Si algo no coincide, avise al coordinador y anótelo en observaciones de CIALPA." } ] },
    { n: "3", t: "Vía de acceso al local escolar", qs: [
      { id: "via", n: "3.1", t: "¿Cuál es la vía principal de acceso al local escolar?", ty: "radio", o: ["Asfalto", "Adoquinado", "Empedrado", "Camino de tierra"], req: true,
        ayuda: "Marque UNA sola opción: la del tramo más largo o predominante del recorrido final hasta la entrada." } ] },
    { n: "4", t: "Cercado perimetral", qs: [
      { id: "cerc", n: "4.1", t: "¿El local escolar cuenta con cercado perimetral?", ty: "radio", o: ["Si - Completo", "Si - Incompleto", "No"], req: true,
        ayuda: "Completo: rodea todo el perímetro. Incompleto: tiene sectores abiertos o deteriorados. Si responde No, se salta 4.2." },
      { id: "cerc_t", n: "4.2", t: "Tipo de cercado perimetral", ty: "radio", o: ["Muralla", "Verjas de hierro", "Tejido", "Alambrado"], show: salvo("cerc", "No"),
        ayuda: "Muralla: muro sólido. Verjas de hierro. Tejido: alambre tejido tipo ciclón. Alambrado: alambres lisos o de púas." } ] },
    { n: "5", t: "El local escolar cuenta con:", qs: [
      { id: "esc", n: "5.1", t: "Escenario", ty: "radio", o: SN, req: true, ayuda: "Tarima o plataforma elevada al aire libre para actos. No confundir con el salón de actos interior." },
      { id: "mast", n: "5.2", t: "Cuenta con plataforma de Mástil", ty: "radio", o: SN, req: true },
      { id: "cam", n: "5.3", t: "Cuenta con camineros", ty: "radio", o: SN, req: true, ayuda: "Sendas pavimentadas o semipavimentadas dentro del predio. Las veredas de tierra no cuentan." },
      { id: "ramp", n: "5.4", t: "Cuenta con rampas de acceso para personas con discapacidad", ty: "radio", o: INTN, req: true,
        ayuda: "Norma INTN: ancho ≥ 1,20 m, pendiente ≤ 8 %, superficie antideslizante y pasamanos a ambos lados (0,90 m y 0,75 m)." } ] },
    { n: "6", t: "Desagüe Pluvial", qs: [
      { id: "pluv", n: "6.1", t: "Desague Pluvial", ty: "radio", o: ["Si - Canalizado", "Si - Cielo abierto", "No"], req: true,
        ayuda: "Canalizado: cañerías, canales con tapa o bocas de tormenta. Cielo abierto: zanjas o canales descubiertos. No: escurre libremente o se acumula." } ] },
    { n: "7", t: "Sistema de Vigilancia Circuito Cerrado de Televisión (CCTV)", qs: [
      { id: "cctv", n: "7.1", t: "El local escolar cuenta con sistema de vigilancia CCTV", ty: "radio", o: SN },
      { id: "cctv_c", n: "7.2", t: "Cantidad de cámaras", ty: "num", show: si("cctv", "Si"), sup: true } ] },
    { n: "8", t: "Prevención contra Incendios", qs: [
      { id: "det", n: "8.1", t: "El local escolar cuenta con Detectores humo-calor, térmicos, termovelocimetros", ty: "radio", o: SN },
      { id: "det_c", n: "8.2", t: "Cantidad", ty: "num", show: si("det", "Si"), sup: true },
      { id: "puls", n: "8.3", t: "El local escolar cuenta con pulsadores manuales de emergencia y su respectiva sirena", ty: "radio", o: SN },
      { id: "puls_c", n: "8.4", t: "Cantidad", ty: "num", show: si("puls", "Si"), sup: true },
      { id: "luz", n: "8.5", t: "El local escolar cuenta con luces de emergencia", ty: "radio", o: SN },
      { id: "luz_c", n: "8.6", t: "Cantidad", ty: "num", show: si("luz", "Si"), sup: true },
      { id: "ext", n: "8.7", t: "El local escolar cuenta con extintores", ty: "radio", o: SN, ayuda: "Si algún extintor tiene la carga vencida o no tiene etiqueta de control, anótelo en observaciones." },
      { id: "ext_c", n: "8.8", t: "Cantidad", ty: "num", show: si("ext", "Si"), sup: true },
      { id: "hidr", n: "8.9", t: "El local escolar cuenta con sistema de combate hidráulico", ty: "radio", o: SN } ] },
  ] },
  { id: "servicios", t: "Servicios", ty: "form", sup: true, secs: [
    { n: "1", t: "Abastecimiento de agua", qs: [
      { id: "agua", n: "1.1", t: "¿El local escolar cuenta con agua?", ty: "radio", o: SN, req: true, ayuda: "Si responde No, pase a 2 - Servicio sanitario." },
      { id: "agua_f", n: "1.2", t: "Fuente principal de provisión de agua", ty: "radio", req: true, show: salvo("agua", "No"),
        o: ["ESSAP (ex CORPOSANA)", "Junta de Saneamiento (SENASA)", "Prestador / red privada o comunitaria", "Pozo artesiano", "Pozo con bomba", "Pozo sin bomba", "Manantial o naciente de agua", "Tajamar, río o arroyo", "Recolección de agua de lluvia", "Aguatero (camión cisterna)", "Otra fuente (especificar)"] },
      { id: "agua_hp", n: "1.3", t: "Potencia de la bomba", ty: "num", unit: "HP", top: true, req: true, show: si("agua_f", "Pozo con bomba"), ayuda: "Obligatoria cuando la fuente es pozo con bomba. Consulte la placa del equipo o al encargado." },
      { id: "agua_o", t: "Especifique", ty: "text", req: true, show: si("agua_f", "Otra fuente (especificar)"), sub: true } ] },
    { n: "2", t: "Servicio sanitario", qs: [
      { id: "san", n: "2.1", t: "¿El local escolar cuenta con baño e instalaciones sanitarias?", ty: "radio", o: SN, req: true },
      { id: "san_d", n: "2.2", t: "¿Hacia dónde desagua el servicio sanitario?", ty: "radio", req: true, show: salvo("san", "No"),
        o: ["Red de alcantarillado sanitario", "Cámara séptica y pozo ciego", "Pozo ciego solo, sin cámara séptica", "Superficie de tierra, hoyo abierto, zanja, arroyo o río", "Letrina ventilada de hoyo seco", "Letrina común de hoyo seco", "Letrina común sin techo o sin puerta", "Otro (especificar)"] },
      { id: "san_o", t: "Especifique", ty: "text", req: true, show: si("san_d", "Otro (especificar)"), sub: true } ] },
    { n: "3", t: "Servicio de internet", qs: [
      { id: "inet", n: "3.1", t: "¿El local escolar cuenta con acceso a internet?", ty: "radio", o: SN, req: true },
      { id: "inet_t", n: "3.2", t: "Tipo de conexión", ty: "radio", o: ["Fibra óptica", "ADSL", "Móvil 4G/3G", "Satelital", "Otro"], show: salvo("inet", "No") } ] },
  ] },
  { id: "electricidad", t: "Electricidad", ty: "form", sup: true, secs: (() => {
    const en = salvo("en", "No");
    return [
      { n: "3", t: "Energía eléctrica", qs: [
        { id: "en", n: "3.1", t: "¿El local escolar cuenta con energía eléctrica?", ty: "radio", o: SN, req: true, ayuda: "Si responde No, el resto del módulo no aplica: pase a Bloques y Plantas." },
        { id: "prov", n: "3.2", t: "Provisión de energía eléctrica", ty: "radio", o: ["ANDE", "Generador privado", "Otro (especificar)"], req: true, show: en },
        { id: "prov_o", t: "Especifique", ty: "text", req: true, show: y(en, si("prov", "Otro (especificar)")), sub: true },
        { id: "med", n: "3.3", t: "¿Cuenta con medidor?", ty: "radio", o: SN, req: true, show: en },
        { id: "acom", n: "3.4", t: "¿Cuenta con acometida?", ty: "radio", o: SN, req: true, show: en },
        { id: "acom_c", t: "Cantidad de acometidas", ty: "num", show: y(en, si("acom", "Si")), sub: true },
        { id: "acom_e", n: "3.5", t: "Estado de la acometida", ty: "radio", o: EBR, show: y(en, salvo("acom", "No")) },
        { id: "inst", n: "3.6", t: "Tipo de instalación", ty: "radio", o: ["Trifásica", "Monofásica"], req: true, show: en },
        { id: "tp", n: "3.7", t: "¿Cuenta con tablero principal?", ty: "radio", o: SN, req: true, show: en },
        { id: "tp_e", n: "3.8", t: "Estado del tablero principal", ty: "radio", o: EBR, show: y(en, salvo("tp", "No")) },
        { id: "tp_a", t: "Capacidad del térmico general", ty: "num", unit: "A", show: y(en, salvo("tp", "No")), sub: true },
        { id: "ts", n: "3.9", t: "¿Cuenta con tablero seccional?", ty: "radio", o: SN, req: true, show: en },
        { id: "ts_c", t: "Cantidad de tableros seccionales", ty: "num", show: y(en, si("ts", "Si")), sub: true },
        { id: "ts_e", n: "3.10", t: "Estado del tablero seccional", ty: "radio", o: EBR, show: y(en, salvo("ts", "No")) },
        { id: "tierra", n: "3.11", t: "¿Cuenta con puesta a tierra?", ty: "radio", o: SN, req: true, show: en } ] },
      { n: "4", t: "Potencias", show: en, qs: [
        { id: "kva_max", n: "4.1", t: "Potencia máxima disponible (contratada)", ty: "num", unit: "kVA", top: true, ayuda: "Consulte la factura de ANDE o al director." },
        { id: "kva_inst", n: "4.2", t: "Potencia instalada", ty: "num", unit: "kVA", top: true },
        { id: "kva_req", n: "4.3", t: "Potencia requerida", ty: "num", unit: "kVA", top: true } ] },
      { n: "5", t: "Cortes de energía", show: en, qs: [
        { id: "cortes", n: "5.1", t: "Frecuencia de cortes eléctricos", ty: "radio", o: ["Nunca", "Raramente (menos de 1 vez al mes)", "Mensual", "Semanal", "Diario"], req: true } ] },
    ];
  })() },
  { id: "bloque", t: "Bloques y Plantas", ty: "rep", add: "Agregar Bloque-Planta", btnEditar: "Editar Bloque", btnEliminar: "Eliminar Bloque", secs: [
    { n: "1", t: "Caracterización del Bloque", qs: [
      { id: "sup", n: "1.1", t: "Identificación y superficie del Bloque", ty: "nums", f: [["ac", "Áreas Construida (m2)"], ["ar", "Áreas de Recreación (m2)"]],
        ayuda: "El área construida surge de los planos y puede completarse en oficina. No es obligatoria en campo." },
      { id: "ramp", n: "1.2", t: "¿Cuenta el bloque con rampas de acceso para estudiantes con discapacidad?", ty: "radio", o: INTN, req: true },
      { id: "gal", n: "1.3", t: "El bloque cuenta con galería", ty: "radio", o: SN, req: true },
      { id: "gal_d", n: "1.4", t: "Dimensiones de la galería del bloque", ty: "nums", f: [["l", "Largo (m)"], ["a", "Ancho (m)"]], req: true, show: salvo("gal", "No") },
      { id: "per", n: "1.5", t: "¿Cuáles son las dimensiones perímetro del bloque?", ty: "nums", f: [["l", "Largo (m)"], ["a", "Ancho (m)"]], req: true,
        ayuda: "Huella del bloque en planta. Si es irregular, mida el rectángulo que lo envuelve." } ] },
    { n: "2", t: "Instalación eléctrica del Bloque", qs: [
      { id: "tab", n: "2.1", t: "¿Cuenta el bloque con tablero general?", ty: "radio", o: SN, req: true },
      { id: "tab_e", n: "2.2", t: "Estado del tablero", ty: "radio", o: EBR, show: si("tab", "Si"), sup: true },
      { id: "tab_a", n: "2.3", t: "Capacidad del tablero", ty: "num", unit: "A", top: true, show: si("tab", "Si"), sup: true },
      { id: "ilum", n: "2.5", t: "El Bloque cuenta con iluminacion en galeria y exterior?", ty: "radio", o: SN },
      { id: "cortes", n: "2.7", t: "¿El bloque sufre de cortes por problemas eléctricos?", ty: "radio", o: SN, req: true },
      { id: "w_max", n: "2.8", t: "Potencia según capacidad maxima de Llaves TM Limitadora/corte principal del bloque", ty: "num", unit: "W", top: true },
      { id: "w_inst", n: "2.9", t: "Potencia Instalada estimativa de la Institucion del bloque", ty: "num", unit: "W", top: true },
      { id: "w_req", n: "2.10", t: "Potencia Requerida del bloque", ty: "num", unit: "W", top: true } ] },
    { n: "3", t: "Dependencias y área de recreación", qs: [
      { id: "rec", n: "3.1", t: "El local escolar cuenta con área de recreación", ty: "radio", o: SN } ] },
  ] },
  { id: "area", t: "Áreas de Recreación", ty: "rep", add: "Agregar Área de Recreación", btnEliminar: "Eliminar Área", secs: [
    { n: "1", t: "Dimensiones", qs: [{ id: "dim", n: "1.1", t: "Dimensiones", ty: "nums", f: [["l", "Largo (m)"], ["a", "Ancho (m)"]], req: true, ayuda: "Si el área es irregular, mida el rectángulo que la contiene." }] },
    { n: "2", t: "Iluminación", qs: [{ id: "ilum", n: "2.1", t: "Cuenta con Iluminación", ty: "radio", o: ["Si - Iluminación total", "Si - Iluminación parcial", "Si - Requiere mantenimiento", "No"], req: true }] },
    { n: "3", t: "Techo", qs: [
      { id: "techo", n: "3.1", t: "El área de recreación tiene techo", ty: "radio", o: SN, req: true },
      { id: "techo_m", n: "3.2", t: "Material del techo", ty: "radio", o: ["Losa H°A°", "Chapa termoacústica", "Cerámica (teja)", "Zinc", "Fibrocemento", "Paja", "Otro"], show: si("techo", "Si"), sup: true },
      { id: "techo_e", n: "3.3", t: "Estado del techo", ty: "radio", o: EBR, show: si("techo", "Si"), sup: true } ] },
    num(piso("", () => true, PISO_EST, "2", "3"), "4"),
    { n: "5", t: "Acceso al área de recreación", qs: [{ id: "ramp", n: "5.1", t: "El área de recreación cuenta con rampas de acceso para personas con discapacidad", ty: "radio", o: INTN, req: true }] },
  ] },
  { id: "aula", t: "Aula", ty: "rep", add: "Agregar Aula", btnEditar: "Editar Aula", btnEliminar: "Eliminar Aula", amb: true, secs: ambiente("aula") },
  { id: "dependencia", t: "Dependencias", ty: "rep", add: "Agregar Dependencia", btnEditar: "Editar Dependencia", btnEliminar: "Eliminar Dependencia", amb: true, secs: ambiente("dependencia") },
  { id: "laboratorio", t: "Laboratorio", ty: "rep", add: "Agregar Laboratorio", btnEditar: "Editar Laboratorio", btnEliminar: "Eliminar Laboratorio", amb: true, secs: ambiente("laboratorio") },
  { id: "taller", t: "Taller", ty: "rep", add: "Agregar Taller", btnEditar: "Editar Taller", btnEliminar: "Eliminar Taller", amb: true, secs: ambiente("taller") },
  { id: "sanitario", t: "Sanitarios", ty: "rep", add: "Agregar Sanitario", btnEditar: "Editar Sanitario", btnEliminar: "Eliminar Sanitario", amb: true, secs: [
    { n: "1", t: "Dimensiones en centímetros", qs: [{ id: "dim", n: "1.1", t: "Dimensiones", ty: "nums", f: [["l", "Largo (cm)"], ["a", "Ancho (cm)"]], req: true,
      ayuda: "En esta práctica, seguí el manual: para sanitarios usá centímetros. Ejemplo: 3,20 m son 320 cm. En otros ambientes usá metros." }] },
    { n: "2", t: "Uso del baño", qs: [
      { id: "uso", n: "2.1", t: "Uso diferenciado del baño", ty: "radio", o: ["Solo hombres", "Solo mujeres", "Indistinto"], req: true },
      { id: "acc", n: "2.2", t: "Cuenta con espacio accesible para personas con discapacidad", ty: "radio", o: SN, req: true, ayuda: "Cabina de al menos 1,50 × 1,50 m con barras de apoyo." },
      { id: "ini", n: "2.3", t: "¿El local escolar ofrece Educación Inicial?", ty: "radio", o: SN, req: true },
      { id: "ini_a", n: "2.4", t: "¿Los sanitarios se encuentran incorporados a las aulas de educación inicial?", ty: "radio", o: SN, show: salvo("ini", "No") } ] },
    { n: "3", t: "Divisorias internas", qs: [
      { id: "div", n: "3.1", t: "¿Tiene divisorias internas?", ty: "radio", o: SN, req: true, ayuda: "Si: cabinas (boxes) separadas por muros o tabiques." },
      { id: "div_c", n: "3.2", t: "Cantidad de boxes", ty: "num", show: si("div", "Si"), sup: true },
      { id: "div_p", n: "3.4", t: "Estado de las puertas de los boxes", ty: "radio", o: ["Mayormente completos", "Mayormente incompletos", "No tiene puertas"], req: true, show: si("div", "Si"), sup: true } ] },
    { n: "4", t: "Situación", qs: [
      { id: "art", n: "4.1", t: "¿Qué tipo de artefactos hay y cuántos?", ty: "cant", o: ["Inodoro", "Mingitorios", "Mingitorio de material", "Letrina común", "Excusado tipo municipal", "Lavatorio", "Ducha"], req: true,
        ayuda: "Marque cada tipo presente y escriba cuántos hay." },
      { id: "perd", n: "4.2", t: "Las instalaciones, ¿presentan pérdidas o filtraciones?", ty: "radio", o: ["Sí, de agua corriente", "Sí, de desagüe", "No"], req: true } ] },
    num(techo("", () => true), "5"), num(pared("", () => true), "6"), num(piso("", () => true, PISO_EST_SAN), "7"),
    { n: "8", t: "Instalación eléctrica", qs: [
      { id: "tab", n: "8.1", t: "¿Cuenta con tablero independiente?", ty: "radio", o: SN },
      { id: "tab_t", n: "8.2", t: "¿Cuál es el tipo de instalación del tablero seccional independiente?", ty: "radio", o: ["Trifásica", "Monofásica"], show: salvo("tab", "No") },
      { id: "inst", n: "8.3", t: "¿Cómo está realizada la instación eléctrica?", ty: "check", o: INST },
      { id: "cortes", n: "8.4", t: "¿El sanitario sufre de cortes por problemas eléctricos?", ty: "radio", o: SN },
      { id: "toma", n: "8.5", t: "¿El sanitario cuenta con tomacorrientes?", ty: "radio", o: SN } ] },
    { n: "9", t: "Intervención", qs: [{ id: "interv", n: "9.1", t: "¿Requiere intervención inmediata?", ty: "radio", o: SN }] },
  ] },
];

/* ---------- Ejercicios (escuelas ficticias) ---------- */
const PB = "Bloque 1 - Planta baja";
const EJERCICIOS = [
  { id: "e1", nivel: "Inicial", titulo: "Escuela rural pequeña",
    resumen: "Un bloque, un aula y un sanitario. Practicá General, Servicios, Electricidad y los primeros registros.",
    escuela: { dep: "Cordillera", dist: "Caacupé", loc: "COMPAÑÍA PRÁCTICA", cod: "9990001", nom: "ESCUELA BÁSICA DE PRÁCTICA N° 1", dir: "Camino vecinal km 2",
      inst: ["9990001 - ESCUELA BÁSICA DE PRÁCTICA N° 1 - EEB"] },
    ficha: [
      ["Ubicación", ["El mapa del RUE muestra «Se produjo un error». En Google Maps copiaste: -25.38672, -57.14127."]],
      ["Exteriores", ["Último tramo hasta la escuela: 2 km de camino de tierra.",
        "Alambre tejido en el frente y los costados; el fondo no tiene cerco.",
        "No hay escenario exterior. Hay mástil con plataforma. No hay camineros: solo senderos de tierra.",
        "Hay una rampa en la entrada, pero mide 1,00 m de ancho.",
        "El agua de lluvia corre por zanjas abiertas.",
        "Seguridad: sin cámaras, sin detectores, sin pulsadores ni luces de emergencia. Hay 2 extintores. No hay sistema hidráulico."]],
      ["Servicios", ["Agua de un pozo con bomba; la placa dice 1,5 HP.", "Los baños desaguan a cámara séptica y pozo ciego.", "No hay internet."]],
      ["Electricidad", ["Energía de ANDE, con medidor. Una acometida aérea con algunos daños menores (regular).",
        "Instalación monofásica. Tablero principal en buen estado, térmico de 40 A. No hay tableros seccionales. No hay puesta a tierra.",
        "El director dice que se corta la luz más o menos una vez por mes."]],
      ["Bloque 1 · Planta baja (único edificio)", ["Sin rampas. Galería de 18 m × 2,5 m. Huella del bloque: 18 m × 9 m.",
        "No tiene tablero general propio. Hay luces en la galería. No tiene cortes propios. Hay patio de recreo."]],
      ["Aula 1 (Bloque 1 · Planta baja)", ["Mide 7,5 m × 6,0 m. Tiene clases.",
        "Techo de chapa de zinc con estructura metálica: unos 4 m2 con óxido, ninguna chapa rota, una gotera que mancha 2 m2.",
        "Paredes de ladrillo revocado: sin fisuras, no está inclinada, se cayó el revoque en unos 3 m2, sin manchas de humedad.",
        "Piso de carpeta de cemento, completo sin roturas.",
        "Puerta de madera en estado regular. Ventanas de vidrio en buen estado."]],
      ["Sanitario 1 (Bloque 1 · Planta baja)", ["Mide 320 cm × 250 cm. Solo mujeres. Sin espacio accesible. La escuela no tiene Educación Inicial.",
        "3 boxes con puertas que cierran bien.", "Artefactos: 3 inodoros y 2 lavatorios. Pierde agua el caño de desagüe.",
        "Techo de losa sin fisuras, huecos ni goteras. Paredes de ladrillo revocado sin daños. Piso de baldosas cerámicas, completo sin roturas."]],
    ],
    esperado: {
      general: { coord: { lat: -25.38672, lon: -57.14127 }, via: "Camino de tierra", cerc: "Si - Incompleto", cerc_t: "Tejido", esc: "No", mast: "Si", cam: "No",
        ramp: INTN[1], pluv: "Si - Cielo abierto", cctv: "No", det: "No", puls: "No", luz: "No", ext: "Si", ext_c: 2, hidr: "No" },
      servicios: { agua: "Si", agua_f: "Pozo con bomba", agua_hp: 1.5, san: "Si", san_d: "Cámara séptica y pozo ciego", inet: "No" },
      electricidad: { en: "Si", prov: "ANDE", med: "Si", acom: "Si", acom_c: 1, acom_e: "Regular", inst: "Monofásica", tp: "Si", tp_e: "Bueno", tp_a: 40, ts: "No", tierra: "No", cortes: "Mensual" },
      bloque: [{ _n: PB, ramp: "No", gal: "Si", gal_d: { l: 18, a: 2.5 }, per: { l: 18, a: 9 }, tab: "No", ilum: "Si", cortes: "No", rec: "Si" }],
      aula: [{ _bp: PB, dim: { l: 7.5, a: 6 }, sit: "En uso", techo_m: TECHO_MAT[3], t_cor: "Si", t_cor_c: 4, t_cha: "No", t_got: "Si", t_got_c: 2,
        pared_m: "Ladrillo", p_fis: "No", p_desa: "No", p_rev: "Si", p_desp: "Si", p_desp_c: 3, p_hum: "No", piso_m: PISO_MAT[2], piso_e: "Completo sin roturas",
        pta_m: "Madera", pta_e: "Regular", ven_m: "Vidrio", ven_e: "Bueno" }],
      sanitario: [{ _bp: PB, dim: { l: 320, a: 250 }, uso: "Solo mujeres", acc: "No", ini: "No", div: "Si", div_c: 3, div_p: "Mayormente completos",
        art: { "Inodoro": 3, "Lavatorio": 2 }, perd: "Sí, de desagüe", techo_m: TECHO_MAT[0], t_fis: "No", t_hue: "No", t_got: "No",
        pared_m: "Ladrillo", p_fis: "No", p_desa: "No", p_rev: "Si", p_desp: "No", p_hum: "No", piso_m: PISO_MAT[0], piso_e: "Completo sin roturas" }],
      dependencia: [], laboratorio: [], taller: [], area: [],
    } },
  { id: "e2", nivel: "Intermedio", titulo: "Colegio urbano de dos plantas",
    resumen: "Un bloque con planta baja y primer piso, aula en construcción, área de recreación y techo de losa con daños.",
    escuela: { dep: "Central", dist: "Luque", loc: "BARRIO PRÁCTICA", cod: "9990002", nom: "COLEGIO NACIONAL DE PRÁCTICA", dir: "Avda. Ejemplo c/ Calle Uno", gps: [-25.2689, -57.4851],
      inst: ["9990002 - COLEGIO NACIONAL DE PRÁCTICA - EEB", "9990002 - COLEGIO NACIONAL DE PRÁCTICA - EM"] },
    ficha: [
      ["Ubicación", ["Esta vez el GPS funcionó y el sistema ya trae las coordenadas. Verificá que estén dentro del rango de Paraguay y no las cambies."]],
      ["Exteriores", ["Se llega por avenida asfaltada.", "Muro de ladrillo en todo el perímetro.",
        "Hay escenario exterior, mástil con plataforma y camineros de hormigón.",
        "Rampa de entrada: 1,40 m de ancho, pendiente 6 %, piso antideslizante y pasamanos a ambos lados.",
        "Desagüe pluvial por cañerías y bocas de tormenta.",
        "Seguridad: 4 cámaras CCTV, sin detectores ni pulsadores, 6 luces de emergencia, 5 extintores, sin sistema hidráulico."]],
      ["Servicios", ["Agua de ESSAP. Baños conectados a la cloaca pública. Internet por fibra óptica."]],
      ["Electricidad", ["ANDE con medidor. Una acometida en buen estado. Instalación trifásica.",
        "Tablero principal en estado regular con térmico de 63 A. Hay 2 tableros seccionales en buen estado. Tiene puesta a tierra.",
        "Cortes: raramente, menos de una vez al mes."]],
      ["Bloque 1 · Planta baja", ["Rampa interna que cumple la norma INTN. Galería de 24 m × 3 m. Huella: 24 m × 10 m.",
        "Tiene tablero general en buen estado, 32 A. Luces en galería y exterior. Sin cortes propios. Hay patio de recreo."]],
      ["Bloque 1 · Piso 1", ["Sin rampa. Galería de 24 m × 2,5 m. Huella: 24 m × 10 m.", "Sin tablero general. Hay luces en la galería. Sin cortes propios. Hay patio (el del predio)."]],
      ["Área de recreación «Patio central»", ["30 m × 20 m. Algunas luminarias: iluminación parcial. Sin techo.",
        "Piso de carpeta de cemento con roturas en unos 6 m2. Sin rampa de acceso."]],
      ["Aula 1 (Bloque 1 · Planta baja)", ["8,0 m × 6,5 m. En uso.", "Techo de losa: fisuras en 1,5 m2, sin huecos, humedad en 3 m2.",
        "Paredes de ladrillo revocado: sin fisuras ni inclinación, sin desprendimientos, manchas de humedad en 2 m2.",
        "Piso de baldosas granito con roturas en 2 m2."]],
      ["Aula 2 (Bloque 1 · Piso 1)", ["7,0 m × 6,0 m. Todavía en obra: no está habilitada."]],
      ["Sanitario 1 (Bloque 1 · Planta baja)", ["450 cm × 300 cm. Solo hombres. Con espacio accesible con barras. Sin Educación Inicial.",
        "4 boxes; la mayoría de las puertas rotas o faltantes.", "4 inodoros, 3 mingitorios de cerámica, 3 lavatorios. Sin pérdidas.",
        "Techo de losa sin daños. Paredes de ladrillo revocado sin daños. Piso de baldosas: falta un sector de 1 m2 (incompleto)."]],
    ],
    esperado: {
      general: { coord: { lat: -25.2689, lon: -57.4851 }, via: "Asfalto", cerc: "Si - Completo", cerc_t: "Muralla", esc: "Si", mast: "Si", cam: "Si", ramp: INTN[0],
        pluv: "Si - Canalizado", cctv: "Si", cctv_c: 4, det: "No", puls: "No", luz: "Si", luz_c: 6, ext: "Si", ext_c: 5, hidr: "No" },
      servicios: { agua: "Si", agua_f: "ESSAP (ex CORPOSANA)", san: "Si", san_d: "Red de alcantarillado sanitario", inet: "Si", inet_t: "Fibra óptica" },
      electricidad: { en: "Si", prov: "ANDE", med: "Si", acom: "Si", acom_c: 1, acom_e: "Bueno", inst: "Trifásica", tp: "Si", tp_e: "Regular", tp_a: 63, ts: "Si", ts_c: 2, ts_e: "Bueno", tierra: "Si", cortes: "Raramente (menos de 1 vez al mes)" },
      bloque: [{ _n: PB, ramp: INTN[0], gal: "Si", gal_d: { l: 24, a: 3 }, per: { l: 24, a: 10 }, tab: "Si", tab_e: "Bueno", tab_a: 32, ilum: "Si", cortes: "No", rec: "Si" },
               { _n: "Bloque 1 - Piso 1", ramp: "No", gal: "Si", gal_d: { l: 24, a: 2.5 }, per: { l: 24, a: 10 }, tab: "No", ilum: "Si", cortes: "No", rec: "Si" }],
      area: [{ _n: "Patio central", dim: { l: 30, a: 20 }, ilum: "Si - Iluminación parcial", techo: "No", piso_m: PISO_MAT[2], piso_e: "Completo con roturas", piso_e_c: 6, ramp: "No" }],
      aula: [{ _bp: PB, dim: { l: 8, a: 6.5 }, sit: "En uso", techo_m: TECHO_MAT[0], t_fis: "Si", t_fis_c: 1.5, t_hue: "No", t_got: "Si", t_got_c: 3,
               pared_m: "Ladrillo", p_fis: "No", p_desa: "No", p_rev: "Si", p_desp: "No", p_hum: "Si", p_hum_c: 2, piso_m: PISO_MAT[0], piso_e: "Completo con roturas", piso_e_c: 2 },
             { _bp: "Bloque 1 - Piso 1", dim: { l: 7, a: 6 }, sit: "En construcción" }],
      sanitario: [{ _bp: PB, dim: { l: 450, a: 300 }, uso: "Solo hombres", acc: "Si", ini: "No", div: "Si", div_c: 4, div_p: "Mayormente incompletos",
        art: { "Inodoro": 4, "Mingitorios": 3, "Lavatorio": 3 }, perd: "No", techo_m: TECHO_MAT[0], t_fis: "No", t_hue: "No", t_got: "No",
        pared_m: "Ladrillo", p_fis: "No", p_desa: "No", p_rev: "Si", p_desp: "No", p_hum: "No", piso_m: PISO_MAT[0], piso_e: "Incompleto", piso_e_c: 1 }],
      dependencia: [], laboratorio: [], taller: [],
    } },
  { id: "e3", nivel: "Avanzado", titulo: "Escuela sin energía eléctrica",
    resumen: "Saltos de módulo: sin energía, techo de paja, pared de madera, dependencia y letrinas.",
    escuela: { dep: "Boquerón", dist: "Mariscal Estigarribia", loc: "COMUNIDAD PRÁCTICA", cod: "9990003", nom: "ESCUELA INDÍGENA DE PRÁCTICA N° 3", dir: "Ruta Transchaco km 0 (referencia)",
      inst: ["9990003 - ESCUELA INDÍGENA DE PRÁCTICA N° 3 - EEB"] },
    ficha: [
      ["Ubicación", ["Mapa con error. Coordenadas tomadas en Google Maps: -22.03150, -60.61420."]],
      ["Exteriores", ["Camino de tierra.", "El predio no tiene ningún cerco.", "Sin escenario. Hay mástil con plataforma. Sin camineros. Sin rampas.",
        "El agua de lluvia escurre libremente por el terreno.", "No hay ningún sistema de seguridad ni contra incendios."]],
      ["Servicios", ["El agua se junta de la lluvia en un aljibe.", "Hay letrinas comunes de hoyo seco con losa, techo, paredes y puerta.", "Sin internet."]],
      ["Electricidad", ["La escuela no tiene energía eléctrica."]],
      ["Bloque 1 · Planta baja", ["Sin rampas. Sin galería. Huella: 12 m × 7 m. Sin tablero. Sin iluminación exterior. Sin cortes (no hay energía). Hay espacio de recreo."]],
      ["Aula 1 (Bloque 1 · Planta baja)", ["6,0 m × 5,0 m. En uso.", "Techo de paja sobre estructura de madera.", "Paredes de tablas de madera: unos 2 m2 de tablas rotas.",
        "Piso de tierra con hundimientos en unos 3 m2."]],
      ["Dependencia «Cocina» (Bloque 1 · Planta baja)", ["4,0 m × 3,0 m. En uso.", "Techo de chapa de fibrocemento: sin óxido, 1 m2 de chapas rotas, sin goteras.",
        "Paredes de ladrillo sin revoque en unos 30 m2; sin fisuras, inclinación ni humedad.", "Piso de ladrillo completo sin roturas."]],
      ["Sanitario 1 (Bloque 1 · Planta baja) · letrinas", ["150 cm × 120 cm. Uso indistinto. Sin espacio accesible. La escuela ofrece Educación Inicial, pero las letrinas no están dentro de las aulas.",
        "Sin divisorias internas.", "2 letrinas comunes. Sin pérdidas.", "Techo de chapa de zinc con 1 m2 de óxido, sin chapas rotas ni goteras.",
        "Paredes de madera sin tablas rotas. Piso de ladrillo, completo sin roturas."]],
    ],
    esperado: {
      general: { coord: { lat: -22.0315, lon: -60.6142 }, via: "Camino de tierra", cerc: "No", esc: "No", mast: "Si", cam: "No", ramp: "No", pluv: "No",
        cctv: "No", det: "No", puls: "No", luz: "No", ext: "No", hidr: "No" },
      servicios: { agua: "Si", agua_f: "Recolección de agua de lluvia", san: "Si", san_d: "Letrina común de hoyo seco", inet: "No" },
      electricidad: { en: "No" },
      bloque: [{ _n: PB, ramp: "No", gal: "No", per: { l: 12, a: 7 }, tab: "No", ilum: "No", cortes: "No", rec: "Si" }],
      aula: [{ _bp: PB, dim: { l: 6, a: 5 }, sit: "En uso", techo_m: TECHO_MAT[5], pared_m: "Madera", p_mad: "Si", p_mad_c: 2, piso_m: "Tierra", piso_e: "Con hundimientos", piso_e_c: 3 }],
      dependencia: [{ _bp: PB, _n: "Cocina", dim: { l: 4, a: 3 }, sit: "En uso", techo_m: TECHO_MAT[4], t_cor: "No", t_cha: "Si", t_cha_c: 1, t_got: "No",
        pared_m: "Ladrillo", p_fis: "No", p_desa: "No", p_rev: "No", p_rev_c: 30, p_desp: "No", p_hum: "No", piso_m: "Ladrillo", piso_e: "Completo sin roturas" }],
      sanitario: [{ _bp: PB, dim: { l: 150, a: 120 }, uso: "Indistinto", acc: "No", ini: "Si", ini_a: "No", div: "No", art: { "Letrina común": 2 }, perd: "No",
        techo_m: TECHO_MAT[3], t_cor: "Si", t_cor_c: 1, t_cha: "No", t_got: "No", pared_m: "Madera", p_mad: "No", piso_m: "Ladrillo", piso_e: "Completo sin roturas" }],
      area: [], laboratorio: [], taller: [],
    } },
];

// Variante ficticia del caso urbano. Solo se reutilizan las secciones comunes.
const urbano = EJERCICIOS.find(e => e.id === "e2");
const fichaUrbana = titulo => urbano.ficha.find(([t]) => t === titulo);
const ambienteTecnico = {
  _bp: PB, sit: "En uso", techo_m: TECHO_MAT[0], t_fis: "No", t_hue: "No", t_got: "No",
  pared_m: "Ladrillo", p_fis: "No", p_desa: "No", p_rev: "Si", p_desp: "No", p_hum: "No",
  piso_m: PISO_MAT[2], piso_e: "Completo sin roturas", pta_m: "Metal", pta_e: "Bueno",
  ven_m: "Vidrio", ven_e: "Bueno", tab: "Si", inst: [INST[0]], aa: "No", cortes: "No",
  ilum: "Si", toma: "Si", interv: "No"
};
EJERCICIOS.push({
  id: "e4", nivel: "Integrador", titulo: "Colegio técnico con laboratorio y taller",
  resumen: "Diferenciá ambientes, equipamiento fijo y circuitos exclusivos. Usá los valores del informe técnico simulado.",
  escuela: { dep: "Central", dist: "Luque", loc: "BARRIO DE PRÁCTICA", cod: "9990004", nom: "COLEGIO TÉCNICO DE PRÁCTICA N° 4",
    dir: "Calle de Práctica 4", gps: [-25.266, -57.484], inst: ["9990004 - COLEGIO TÉCNICO DE PRÁCTICA N° 4 - EM"] },
  ficha: [
    ...["Ubicación", "Exteriores", "Servicios", "Electricidad"].map(fichaUrbana),
    ["Bloque 1 · Planta baja (única planta)", ["Rampa interna que cumple la norma INTN. Galería de 36 m × 2 m. Huella: 36 m × 12 m.",
      "Tablero general en buen estado, 50 A. Luces exteriores. Sin cortes propios. Hay patio de recreo."]],
    fichaUrbana("Área de recreación «Patio central»"), fichaUrbana("Aula 1 (Bloque 1 · Planta baja)"),
    ["Datos comunes de Laboratorio 1 y Taller 1", ["Ambos en uso en el Bloque 1, planta baja. Losa sin fisuras, huecos ni goteras. Ladrillo revocado sin grietas, inclinación, desprendimientos ni humedad. Piso de cemento alisado completo sin roturas.",
      "Puertas de metal y ventanas de vidrio en buen estado. Sin intervención inmediata.",
      "Informe técnico simulado: cada ambiente tiene tablero seccional independiente, cables en electroductos embutidos, iluminación y tomacorrientes. Sin aire acondicionado ni cortes. Transcribí las potencias, no las calcules."]],
    ["Laboratorio 1", ["8 m × 6 m. Tablero monofásico. Sin equipos de circuito exclusivo ni equipamiento fijo. 2 ventiladores, 6 luminarias y 8 tomacorrientes.",
      "Potencias en W, sin separador de miles: máxima 4400, instalada 2500, requerida 3000."]],
    ["Taller 1", ["10 m × 8 m. Tablero trifásico. Equipo fijo que requiere circuito exclusivo. Sin ventiladores. 8 luminarias y 12 tomacorrientes.",
      "Potencias en W, sin separador de miles: máxima 9000, instalada 6500, requerida 7500."]],
    fichaUrbana("Sanitario 1 (Bloque 1 · Planta baja)")
  ],
  esperado: {
    ...urbano.esperado,
    general: { ...urbano.esperado.general, coord: { lat: -25.266, lon: -57.484 } },
    bloque: [{ ...urbano.esperado.bloque[0], gal_d: {l:36, a:2}, per: {l:36, a:12}, tab_a: 50 }],
    aula: [urbano.esperado.aula[0]],
    laboratorio: [{ ...ambienteTecnico, _n: "Laboratorio 1", dim: {l:8, a:6}, tab_t: "Monofásica", esp: "No", equip: "No",
      vent: "Si", vent_c: 2, ilum_c: 6, toma_c: 8, w_max: 4400, w_inst: 2500, w_req: 3000 }],
    taller: [{ ...ambienteTecnico, _n: "Taller 1", dim: {l:10, a:8}, tab_t: "Trifásica", esp: "Si", equip: "Si",
      vent: "No", ilum_c: 8, toma_c: 12, w_max: 9000, w_inst: 6500, w_req: 7500 }]
  }
});

/* Supuestos del simulador: lo que no se ve en las capturas del manual. */
const SUPUESTOS = [
  "Pantallas de Servicios y Electricidad: el manual no trae capturas; preguntas, opciones y numeración se reconstruyeron con sus tablas.",
  "Preguntas que aparecen solo al responder «Si» (cantidades 7.2, 8.2, 8.4…, cantidad de boxes, defectos de techo y pared con sus m2): las capturas muestran formularios vacíos, donde esas preguntas no se ven. Textos tomados del manual.",
  "Ventana para agregar registros (número de bloque y planta, nombre del área, bloque-planta y nombre del ambiente): no hay captura.",
  "Mensajes de error y de guardado, y que «Editar» desbloquee un registro ya guardado.",
  "Sanitarios: el simulador muestra y corrige en centímetros según el manual. La captura histórica decía metros. Confirmar la unidad en el RUE vigente antes del operativo.",
  "Laboratorio y Taller: la sección «Intervención» al final se supone igual a la de Aula.",
  "Usuario y contraseña de práctica; el CAPTCHA es local y no se envía a ningún lado.",
];

window.RUE_SIM = { MODULOS, EJERCICIOS, SUPUESTOS, vacio };
})();
