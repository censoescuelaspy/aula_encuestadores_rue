/* Efectos de interfaz del aula: hero con gráficos animados, contadores, revelado al hacer scroll,
   brillo que sigue al puntero y transición entre vistas. Todo se desactiva con "Efectos" o prefers-reduced-motion. */
const fxOn = () => !document.documentElement.classList.contains("fx-off");
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

/* ---------- hero: gráficos que se dibujan solos; el anillo muestra el avance real ---------- */
export function heroHtml(pct0 = 0, nombre = "") {
  const sinAnillo = pct0 == null, pct = pct0 ?? 0;
  // Plano de un bloque escolar: contorno, tabiques, puertas y el recorrido del escáner.
  const muro = "M14 20 H292 V150 H14 Z", tabiques = "M110 20 V150 M200 20 V150 M14 100 H110";
  const esquinas = [[14, 20], [110, 20], [200, 20], [292, 20], [292, 150], [200, 150], [110, 150], [14, 150]];
  const recorrido = "M40 60 L80 60 L80 130 L40 130 Z";
  const etiquetas = [[62, 62, "Aula 01"], [62, 130, "Sanit."], [155, 88, "Aula 02"], [246, 88, "Aula 03"]];
  const R = 46, C = +(2 * Math.PI * R).toFixed(1), off = +(C * (1 - Math.max(0, Math.min(1, pct)))).toFixed(1), mv = fxOn();
  return `<section class="hero" aria-label="Resumen visual" data-fx-mouse>
   <div class="hero-txt"><span class="hero-tag"><i></i> Relevamiento de locales escolares</span>
    <h1 class="hero-h">${nombre ? `Hola, ${nombre}.` : "Hola."}<br><span class="grad">Medí bien, registrá una vez.</span></h1>
    <p class="hero-sub">Aprendé a dibujar planos con Magicplan y a completar el instrumento RUE sin errores, a tu ritmo y desde el celular.</p>
    <div class="hero-chips" aria-hidden="true"><span>Magicplan</span><span>Instrumento RUE</span><span>Casos de campo</span><span>Quiz por módulo</span><span>Constancia</span></div></div>
   <svg class="hero-viz" viewBox="0 0 420 170" role="img" aria-label="Ilustración: plano de un bloque escolar con tres aulas y un sanitario, y un anillo con tu avance del ${Math.round(pct * 100)}%">
    <g class="hv-grid">${[45, 85, 125].map(y => `<line x1="8" x2="300" y1="${y}" y2="${y}"/>`).join("")}</g>
    <path class="hv-line" d="${muro}" pathLength="1"/><path class="hv-line" d="${tabiques}" pathLength="1" style="animation-delay:1.2s;stroke-width:1.6"/>
    <g class="hv-doors">${[[60, 150], [150, 150], [240, 150]].map(([x, y]) => `<line x1="${x}" x2="${x + 22}" y1="${y}" y2="${y}"/>`).join("")}</g>
    ${esquinas.map((p, i) => `<circle class="hv-pt" style="--i:${i}" cx="${p[0]}" cy="${p[1]}" r="3.6"/>`).join("")}
    <g class="hv-lab">${etiquetas.map(([x, y, t]) => `<text x="${x}" y="${y}" text-anchor="middle">${t}</text>`).join("")}</g>
    ${mv ? `<circle class="hv-dot" r="5"><animateMotion dur="6s" repeatCount="indefinite" path="${recorrido}"/></circle>` : ""}
    ${sinAnillo ? "" : `<g transform="translate(362 82)"><circle class="hv-ring0" r="${R}"/><circle class="hv-ring" r="${R}" stroke-dasharray="${C}" stroke-dashoffset="${mv ? C : off}" style="--c:${C};--o:${off}" transform="rotate(-90)"/>
     <text class="hv-pct" text-anchor="middle" y="6" data-count="${Math.round(pct * 100)}" data-suf="%">${Math.round(pct * 100)}%</text><text class="hv-lbl" text-anchor="middle" y="26">avance</text></g>`}
   </svg></section>`;
}

/* ---------- contadores ---------- */
function countUp(el) {
  const raw = el.dataset.count ?? el.textContent, m = String(raw).match(/-?\d+(?:[.,]\d+)?/); if (!m) return;
  const dec = (m[0].split(/[.,]/)[1] || "").length, to = parseFloat(m[0].replace(",", ".")), pre = String(raw).slice(0, m.index), suf = el.dataset.suf ?? String(raw).slice(m.index + m[0].length);
  const t0 = performance.now(), dur = 900;
  const step = t => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3); el.textContent = pre + (to * e).toFixed(dec) + suf; if (k < 1) requestAnimationFrame(step); else el.textContent = pre + to.toFixed(dec) + suf; };
  requestAnimationFrame(step);
}

/* ---------- revelado al hacer scroll ---------- */
let io;
function reveal() {
  io?.disconnect(); const els = $$("#main .card, #main .vcard, #main .tl, #main .grid > *, #main h2").filter((e, i, a) => a.indexOf(e) === i);
  if (!fxOn() || !("IntersectionObserver" in window)) return;
  io = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } }), { rootMargin: "0px 0px -6% 0px", threshold: .05 });
  els.forEach((e, i) => { e.classList.add("fx-reveal"); e.style.setProperty("--d", Math.min(i % 8, 7) * 45 + "ms"); io.observe(e); });
  setTimeout(() => els.forEach(e => e.classList.add("in")), 1800); // red de seguridad: nada queda oculto
}

/* ---------- se llama después de cada render ---------- */
export function afterRender() {
  const main = document.getElementById("main"); if (!main) return;
  main.classList.remove("fx-enter"); void main.offsetWidth; if (fxOn()) main.classList.add("fx-enter");
  if (fxOn()) $$("#main .big, #main .hv-pct").forEach(countUp);
  reveal();
}

/* ---------- brillo que sigue al puntero + botón de efectos ---------- */
export function initFx() {
  document.addEventListener("pointermove", e => {
    const t = e.target.closest?.(".card.link, .vcard, .hero, .kpis .card, .grid > .card"); if (!t || !fxOn()) return;
    const r = t.getBoundingClientRect(); t.style.setProperty("--mx", e.clientX - r.left + "px"); t.style.setProperty("--my", e.clientY - r.top + "px"); t.classList.add("glow");
  }, { passive: true });
  const bar = document.querySelector(".topbar"), b = document.createElement("button");
  b.id = "fxbtn"; b.className = "user"; b.type = "button"; b.title = "Activar o desactivar las animaciones";
  const pintar = () => { b.textContent = fxOn() ? "✨ Efectos: sí" : "✨ Efectos: no"; b.setAttribute("aria-pressed", fxOn()); };
  b.addEventListener("click", () => { window.FXBG?.set(!fxOn()); pintar(); document.dispatchEvent(new Event("fx-change")); afterRender(); });
  bar?.insertBefore(b, document.getElementById("user")); pintar();
}
