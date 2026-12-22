# Aula de encuestadores · Magicplan y RUE

Aula virtual para que los encuestadores del Relevamiento de Infraestructura Educativa aprendan a usar **Magicplan**, a cargar el cuestionario en el **RUE** (Registro Único del Estudiante, módulo «Relevamiento de Infraestructura») y a operar la **app web CIALPA**. Incluye un **simulador del RUE** para practicar la carga con escuelas ficticias.

Es un duplicado adaptado del aula del curso de Visualización de Datos (FACET-UNC): misma capa de cuentas (Firebase o modo demo), mismos estilos; contenido y vistas nuevos. El contenido del RUE sale del *Manual del Encuestador CIALPA* y de sus capturas de pantalla.

> **Estado: borrador para ensayo.** Lo marcado con **⚠ A confirmar** (en el aula) y la lista de **supuestos** (en el simulador) debe validarse con el equipo técnico.

- Aula: `https://censoescuelaspy.github.io/aula_encuestadores_rue/aula/`
- Simulador: `https://censoescuelaspy.github.io/aula_encuestadores_rue/simulador/`

## Qué incluye
- **11 módulos** con lección paso a paso (pensada para el celular), actividades y quiz:
  1 Bienvenida y herramientas · 2–5 Magicplan · 6–9 Cuestionario RUE (acceso y General; servicios y electricidad; bloques, recreación y aulas; dependencias, sanitarios y cierre) · 10 App web CIALPA · 11 Calidad del dato, cinco situaciones del piloto, casos de campo y simulacro.
- **11 quizzes** (63 preguntas) y **6 casos de campo** con planos (14 preguntas). Se aprueba con 80 %, reintentos ilimitados.
- **Evaluación final** de 20 preguntas sorteadas del banco y **constancia** imprimible.
- **Simulador del RUE** (`simulador/`): acceso con CAPTCHA, tabla del establecimiento, «Fiscalizaciones» con los 10 módulos en acordeón, registros repetibles (Agregar Bloque-Planta, Área de Recreación, Aula, Dependencia, Laboratorio, Taller, Sanitario), saltos según las respuestas, campos obligatorios, «Guardar Datos», «Editar» y «Eliminar». Cuatro ejercicios con ficha de campo y corrección automática, más un modo libre. Los ejercicios aprobados se marcan solos en el módulo 11.
- **Panel de supervisión**: avance por encuestador, resultados por módulo, preguntas con más errores y CSV.
- **Recursos**: lista de verificación de campo imprimible y glosario.
- **Modo demo** (sin Firebase): todo queda en el navegador. Para entrar como supervisor, creá una cuenta con `supervisor@demo.local`.

## Cómo probarlo localmente
`python tools/build_aula.py` y serví la carpeta `site/` (por ejemplo `python -m http.server -d site`); abrí `http://localhost:8000/aula/`.
Para una vista de un solo archivo del aula: `python tools/build_preview.py` (genera `site/aula_preview.html`).

## Cómo editar
- Aula: todo el texto está en `aula/contenido.py`. Después de editar, `python tools/build_aula.py`.
- Simulador: pantallas, preguntas, saltos y ejercicios en `simulador/sim_datos.js` (cada pregunta con `sup: true` es un supuesto). El motor está en `simulador/sim.js`.
- Para ocultar las etiquetas «A confirmar» cuando el contenido esté validado: `"mostrar_pendientes": false` en `aula/config.json`.

## Seguimiento en línea
1. Proyecto dedicado: `cialpa-rue-aula-py`. El cliente incluye solo la configuración web pública de Firebase. El acceso a la consola no crea una cuenta del aula. Supervisión debe registrarse con el correo autorizado y verificarlo. Habilitar correo y contraseña, verificar el dominio de Pages y crear Firestore en la ubicación autorizada.
2. Publicar únicamente `firebase/rue.rules` mediante firebase.json. No usar firestore.rules del curso anterior. Crear en consola un documento docentes/{correo} por supervisor autorizado. Activar la configuración web solo tras probar los permisos. No subir credenciales privadas. La vista previa es local y no sincroniza datos. No publicar los CSV.
3. GitHub Pages ya publica `site/` con `.github/workflows/pages.yml` en cada push a `main`.

## Control de aprobación
## Pruebas privadas de supervisión

Con una cuenta verificada y autorizada en docentes, los dos simuladores entran automáticamente en modo de prueba. Abrí un examen desde el aula, entregalo y volvé en la misma pestaña. Revisá «Mis pruebas de supervisión» y actualizá el panel. Solo se confirma una lectura del servidor. Si falla la sincronización, reintentá en el mismo navegador sin borrar el almacenamiento.

Firestore guarda los resúmenes por ejercicio en pruebas_supervision/{uid}, sin matrícula, progreso, respuestas de quiz ni calificación oficial. No se incluyen en estadísticas ni CSV. Aplicar firebase/rue.rules antes de publicar.

Ejecutar `node tests/avance.mjs` después del build. Se exigen 11 lecciones, 11 quizzes, seis casos, cuatro exámenes del simulador iniciados desde la cuenta, declaración de entrega del simulacro y examen final. Mínimo 80 % en cada prueba. Volver al aula después del simulador para sincronizar. Las marcas antiguas sin nota no cuentan. Las demás prácticas son de apoyo.

Los resultados se calculan en el navegador. La supervisión debe contrastar las evidencias antes de validar o revocar la aprobación virtual. El CSV completo distingue ambos estados. El panel territorial agrupa por destino declarado, no certifica equipos habilitados. No usar datos personales en demo ni publicar exportaciones.

## Preguntas abiertas
1. Capturas de las pantallas de **Servicios** y **Electricidad** del RUE (el simulador las reconstruye desde las tablas del manual).
2. Unidades de **Sanitarios**: la pantalla dice «Largo (m)» y el manual pide centímetros. ¿Cuál vale?
3. Preguntas que aparecen al responder «Si» (cantidades, defectos de techo y pared con m2) y la ventana para agregar registros: confirmar textos.
4. El manual es «de uso interno»: confirmar que se pueden publicar sus capturas en un repositorio público.
5. Índice Magicplan en CIALPA, convenciones de nombres de proyectos y protocolo de fotos.

### Simulador RUE v3

Guía y práctica tienen borradores separados y no acreditan. Examen: 80 % por ficha, con nota máxima de 79 si hay registros faltantes, sobrantes o mal identificados, cambios sin guardar, errores críticos o vínculos incorrectos. Los intentos previos son históricos. Los tiempos son segundos con la pestaña visible desde el ingreso simulado (incluyen pausas, no son tiempos de producción). El último intento y la mejor nota se sincronizan al volver al aula. El puntaje local es formativo, no una certificación oficial. Evidencias usa referencias ficticias, no archivos del MEC. Ejecutar `node --test tests/*.mjs` tras generar el sitio.

### Control de calidad (#/calidad)

Dos rutas independientes (Supervisión y Gabinete), con casos anonimizados y simulaciones identificadas. Meta didáctica: ≥80 % sin errores críticos. El último resultado de participantes matriculados se guarda en progreso.quiz.qc_supervision o qc_gabinete y se muestra en Mi avance, panel y CSV. No altera permisos ni certificación. Invitados y docentes sin matrícula practican sin guardar. La práctica escrita es de autocorrección. Pruebas: `node --test tests/*.mjs`.

### Taller de planos (#/planos)

Simulador didáctico independiente, no una integración con la cuenta de magicplan. Los cuatro ejercicios comparten la ficha del RUE. Se dibujan rectángulos orientados al norte por puntero o con medidas y coordenadas locales. Los ambientes no pueden solaparse ni salir del bloque; los patios se presentan en vista exterior independiente. Las aberturas y los vínculos de fotos son consignas ficticias. Se puede imprimir o exportar a PDF desde el navegador.
Solo el examen registra resultados. Para el cruce, cargá primero la misma escuela en el mismo modo del simulador RUE y en el mismo navegador. El contraste es informativo, no altera la nota. Los planos y las fichas quedan en ese navegador; solo el resumen de exámenes pasa al aula al volver. La pista de planos se informa aparte de la constancia general.
