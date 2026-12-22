"""Genera site/aula/ a partir de aula/contenido.py + aula/config.json y copia el frontend.
Uso: python tools/build_aula.py"""
import hashlib, json, shutil, sys
from pathlib import Path
RAIZ = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(RAIZ / "aula"))
import contenido as c

SITE = RAIZ / "site" / "aula"
SITE.mkdir(parents=True, exist_ok=True)
cfg = json.loads((RAIZ / "aula" / "config.json").read_text(encoding="utf-8"))

N_CASOS = next(m["n"] for m in c.MODULOS if m["bloque"] == "Práctica")
quizzes = {str(n): {"titulo": t, "preguntas": p, "modulo": n, "tipo": "quiz"} for n, (t, p) in c.QUIZZES.items()}
for caso in c.CASOS:
    quizzes[caso["id"]] = {"titulo": caso["titulo"], "preguntas": caso["preguntas"], "modulo": N_CASOS, "tipo": "caso",
                           "situacion": caso["situacion"], "plano": caso["plano"], "nivel": caso["nivel"]}
modulos = []
for m in c.MODULOS:
    qids = ([str(m["n"])] if m["n"] in c.QUIZZES else []) + ([x["id"] for x in c.CASOS] if m["n"] == N_CASOS else [])
    modulos.append({**m, "quizIds": qids, "confirmar": sum(p["confirmar"] for p in m["pasos"])})

data = {"config": cfg, "modulos": modulos, "quizzes": quizzes, "umbral": c.UMBRAL,
        "final": {"titulo": c.FINAL[0], "n": c.FINAL[1]},
        "glosario": [{"t": a, "d": b} for a, b in c.GLOSARIO], "checklist": c.CHECKLIST}
(SITE / "data.js").write_text("window.CURSO=" + json.dumps(data, ensure_ascii=False) + ";", encoding="utf-8")
for f in ("index.html", "aula.css", "aula.js", "calidad.mjs", "avance.mjs", "backend.js", "fx.js", "fxbg.js"):
    shutil.copy(RAIZ / "aula" / f, SITE / f)
shutil.copytree(RAIZ / "aula" / "vendor", SITE / "vendor", dirs_exist_ok=True)
shutil.copytree(RAIZ / "aula" / "media", SITE / "media", dirs_exist_ok=True)

# Versionar también los saltos entre páginas, no solo los JS internos.
paginas = ("aula/aula.js", "aula/backend.js", "aula/avance.mjs", "simulador/sim.js",
           "planos/editor.mjs", "planos/index.html", "planos/motor.mjs")
revision = hashlib.sha256(b"".join((RAIZ / n).read_bytes() for n in paginas)).hexdigest()[:12]
def enlaces(texto):
    return texto.replace("../aula/#/", f"../aula/?v={revision}#/").replace("?ej=", f"?v={revision}&amp;ej=")

# Pages guarda archivos en caché: cada referencia apunta a la versión del archivo copiado.
version = lambda n: hashlib.sha256((SITE / n).read_bytes()).hexdigest()[:12]
js = (SITE / "aula.js").read_text(encoding="utf-8")
for n in ("calidad.mjs", "avance.mjs", "backend.js", "fx.js"):
    js = js.replace(f'"./{n}"', f'"./{n}?v={version(n)}"')
(SITE / "aula.js").write_text(enlaces(js), encoding="utf-8")
html = (SITE / "index.html").read_text(encoding="utf-8")
for n in ("aula.css", "data.js", "fxbg.js", "aula.js"):
    html = html.replace(f'"{n}"', f'"{n}?v={version(n)}"')
(SITE / "index.html").write_text(html, encoding="utf-8")
# Simulador del RUE: página aparte en site/simulador/
SIM = SITE.parent / "simulador"
shutil.copytree(RAIZ / "simulador", SIM, dirs_exist_ok=True)
sim_js = SIM / "sim.js"
sim_js.write_text(sim_js.read_text(encoding="utf-8").replace("../aula/#/", f"../aula/?v={revision}#/"), encoding="utf-8")
vs = lambda n: hashlib.sha256((SIM / n).read_bytes()).hexdigest()[:12]
h = (SIM / "index.html").read_text(encoding="utf-8")
for n in ("sim.css", "sim_datos.js", "sim.js"):
    h = h.replace(f'"{n}"', f'"{n}?v={vs(n)}"')
(SIM / "index.html").write_text(h, encoding="utf-8")
PLANOS = SITE.parent / "planos"
PLANOS.mkdir(exist_ok=True)
for n in ("motor.mjs", "editor.css"):
    shutil.copy(RAIZ / "planos" / n, PLANOS / n)
vp = lambda n: hashlib.sha256((PLANOS / n).read_bytes()).hexdigest()[:12]
editor = (RAIZ / "planos/editor.mjs").read_text(encoding="utf-8")
editor = editor.replace('"./motor.mjs"', f'"./motor.mjs?v={vp("motor.mjs")}"')
(PLANOS / "editor.mjs").write_text(editor.replace("../aula/#/", f"../aula/?v={revision}#/"), encoding="utf-8")
pagina = (RAIZ / "planos/index.html").read_text(encoding="utf-8")
for n in ("editor.css", "editor.mjs", "../simulador/sim_datos.js"):
    pagina = pagina.replace(f'"{n}"', f'"{n}?v={vp(n)}"')
(PLANOS / "index.html").write_text(enlaces(pagina), encoding="utf-8")
(SITE.parent / "index.html").write_text('<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="0; url=aula/"><a href="aula/">Ir al aula</a>', encoding="utf-8")
print("aula generada en", SITE)
