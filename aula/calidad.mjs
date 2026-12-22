// Casos anonimizados. No incluir códigos, rutas internas ni datos de participantes.
export const talleres = {
  supervision: {
    nombre: "Supervisión",
    objetivo: "Decidí qué devolver al equipo, qué puede revisar gabinete y cuándo pedir una nueva visita.",
    guia: "Antes de devolver una ficha, indicá qué observaste y dónde. Pedí un respaldo concreto y definí quién comprobará la corrección. Si una duda documental persiste, no mandes al equipo a medir algo que solo DTIC puede aclarar.",
    casos: [
      {
        titulo: "El denominador de las fotos", fuente: "Corte histórico de fotografías del piloto, módulo 11",
        datos: "De 3.110 fotos, 1.504 no tenían vínculo con el subregistro correspondiente.",
        tarea: "¿Qué porcentaje de fotos estaba sin vincular? Escribí un decimal, sin el signo %.",
        valor: 48.4,
        solucion: "1.504 ÷ 3.110 × 100 = 48,4 %. Informá la fecha del corte y la unidad: fotografías. No equivale a un porcentaje de escuelas ni demuestra pérdida de archivos."
      },
      {
        titulo: "Una foto para dos aulas", fuente: "Simulación de la observación sobre evidencias vinculadas, MEC p. 5",
        datos: "Una imagen sin rótulo podría ser del aula 1 o del aula 2. El original y la planilla de campo están disponibles.",
        tarea: "Elegí la devolución que enviarías al equipo.", critica: true,
        opciones: ["Asociar la imagen a ambas aulas y dejar una nota.", "Cotejar original, hora, bloque, planta y ambiente con la planilla antes de vincular.", "Volver directamente a la escuela y descartar el original."], clave: 1,
        solucion: "Devolución modelo: «Falta identificar el ambiente. Remitan la referencia del original y la planilla. Si hay una coincidencia inequívoca, vinculen y avisen para que otro revisor reabra la ficha». Si no se resuelve y la evidencia es indispensable, programá la revisita."
      },
      {
        titulo: "Una instalación sin respaldo", fuente: "Simulación del protocolo eléctrico, MEC pp. 3 y 5",
        datos: "La ficha consigna una capacidad eléctrica. La foto no permite leer la placa y no hay otro respaldo.",
        tarea: "¿Qué instrucción corresponde?", critica: true,
        opciones: ["Mantener la cifra por similitud con otra escuela.", "Registrar cero para cerrar el formulario.", "Dejar el dato sin verificar y derivar al especialista con el protocolo aprobado."], clave: 2,
        solucion: "Anotá el campo cuestionado y la limitación de la foto. Solicitá evidencia legible y dictamen del especialista. Si requiere otra inspección, coordiná el retorno con personal competente. No pidas al censista intervenir en el tablero."
      },
      {
        titulo: "La sincronización no alcanza", fuente: "Simulación de validación APP/RUE, MEC p. 4",
        datos: "El equipo ve «Completado» en su dispositivo, pero gabinete no encuentra el ambiente al consultar la misma sede.",
        tarea: "¿Cómo evitás una ficha duplicada?",
        opciones: ["Conservar el original y cotejar código, ficha, hora y registros de ambos lados antes de reenviar.", "Crear una segunda ficha con el nombre del local.", "Dar por verificado el ambiente con la pantalla del dispositivo."], clave: 0,
        solucion: "Abrí una incidencia con las dos vistas, versiones y hora de sincronización. Pedí a soporte rastrear la operación. Para cerrar, un revisor debe encontrar el ambiente y sus adjuntos una sola vez en la ficha vigente."
      },
      {
        titulo: "Control al inicio del operativo", fuente: "Simulación de seguimiento semanal, MEC pp. 6 y 7",
        datos: "En la primera semana hay una incidencia crítica conocida y varias fichas sin alertas. El equipo propone revisar solo los locales de fácil acceso.",
        tarea: "¿Cómo organizarías la revisión?",
        opciones: ["Elegir únicamente locales cercanos y extrapolar los resultados.", "Atender la alerta y seleccionar aparte controles aleatorios documentados sobre el listado de la semana.", "Revisar únicamente el caso crítico y reportar el resultado como tasa general."], clave: 1,
        solucion: "Registrá por separado los casos dirigidos y los sorteados. Guardá listado, fecha, método y resultado del sorteo. Informá revisados, pendientes y no evaluables con sus denominadores. La alerta no estima la frecuencia global."
      }
    ]
  },
  gabinete: {
    nombre: "Gabinete",
    objetivo: "Conciliá el padrón con el RUE, los planos y el mapa. Justificá el estado que corresponde informar al MEC.",
    guia: "Trabajá con una fila por observación y versión. Separá código, predio y ficha. Un adjunto indexado confirma su presencia en la lista, no su contenido. Conservá el antes y el después, la fecha y el responsable de cada revisión.",
    casos: [
      {
        titulo: "Depurar el numerador", fuente: "Cruce del padrón con el RUE, 21/12/2026",
        datos: "El RUE muestra 86 códigos cerrados en gabinete. Uno no integra el padrón del piloto de 86 códigos.",
        tarea: "¿Cuántos códigos del padrón están cerrados en gabinete?", valor: 85,
        solucion: "86 − 1 = 85 códigos. El avance digital es 85/86 = 98,84 %. Separá el código externo en el listado de diferencias sin borrarlo ni usarlo como sustituto."
      },
      {
        titulo: "Dos códigos en el mismo predio", fuente: "Correspondencia histórica entre códigos y sedes del piloto",
        datos: "El padrón representa 85 predios. De los 85 códigos piloto cerrados, dos comparten un predio. Los demás representan predios distintos.",
        tarea: "¿Cuántos predios distintos tienen cierre en gabinete?", valor: 84,
        solucion: "85 − 1 = 84 predios. Reportá 84/85 = 98,82 % por sede. Conservá las dos filas del padrón relacionadas con el mismo predio y contá la sede una sola vez."
      },
      {
        titulo: "La ficha cambió", fuente: "Cotejo del 29/11 y consulta RUE del 21/12/2026",
        datos: "Para A, la ficha anterior estaba cerrada. La ficha actual está pendiente y sin planos indexados. B tiene nombre parecido y está cerrado, pero no integra el padrón.",
        tarea: "¿Qué enviarías a DTIC?", critica: true,
        opciones: ["Solicitud de reemplazo automático de A por B.", "Confirmación de pérdida de planos.", "Solicitud del historial de ambas fichas de A, con fechas, estados y consulta sobre la ficha vigente."], clave: 2,
        solucion: "Modelo: «A figura pendiente en el último corte. Adjuntamos ambos índices. Solicitamos confirmar la ficha vigente y la correspondencia de los planos». Mantené B separado. No deduzcas falta de visita ni eliminación."
      },
      {
        titulo: "Planos sin coincidencia GIS", fuente: "Inventario GIS D5 del 04/12 y RUE del 21/12/2026",
        datos: "El inventario geográfico incluye 84 de 86 códigos. Los dos restantes sí muestran planos PDF y CAD en el índice posterior del RUE.",
        tarea: "¿Qué comprobación corresponde antes de solicitar una revisita?",
        opciones: ["Normalizar claves, revisar ceros iniciales y cotejar la capa vigente, la sede y el respaldo original de ubicación.", "Usar como coordenada el centro del distrito.", "Considerar que el PDF demuestra que la geometría ya está en GIS."], clave: 0,
        solucion: "Registrá dos diferencias de cruce entre versiones, no dos escuelas sin planos. Pedí al responsable GIS verificar la geometría y documentar la versión corregida. Repetí el cruce sin inventar ubicaciones."
      },
      {
        titulo: "¿Qué podemos dar por cerrado?", fuente: "Simulación de trazabilidad de ajustes, MEC pp. 5 a 7",
        datos: "Hay archivo corregido, cotejo independiente conforme y acuse de recepción del MEC. No consta una aceptación referida al caso y a esa versión.",
        tarea: "Elegí el estado para la matriz.", critica: true,
        opciones: ["Aceptado por el MEC al recibirse el envío.", "Corregido, verificado técnicamente y remitido. Sin constancia de aceptación del MEC.", "Sin revisar porque falta la aceptación."], clave: 1,
        solucion: "Registrá por separado fecha de corrección, revisor, versión, resultado y acuse. Solo consigná aceptación si existe un documento que cubra el caso y la versión. Una modificación posterior abre otro ciclo."
      }
    ]
  }
};

export function evaluarCalidad(ruta, respuestas) {
  const casos = talleres[ruta].casos;
  const aciertos = casos.map((c, i) => {
    const v = String(respuestas[i] ?? "").trim();
    return c.opciones ? v === String(c.clave) :
      /^\d+([.,]\d+)?$/.test(v) && Number(v.replace(",", ".")) === c.valor;
  });
  const pct = 100 * aciertos.filter(Boolean).length / casos.length;
  const criticos = casos.some((c,i) => c.critica && !aciertos[i]);
  return {aciertos, pct, cumple: pct >= 80 && !criticos};
}
