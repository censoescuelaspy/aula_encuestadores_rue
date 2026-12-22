"""Genera site/aula_preview.html: el aula en UN solo archivo (modo demostración), para abrir con doble clic sin servidor.
Uso: python tools/build_aula.py && python tools/build_preview.py"""
import re
from pathlib import Path
RAIZ = Path(__file__).resolve().parents[1]; A = RAIZ / "site" / "aula"
leer = lambda n: (A / n).read_text(encoding="utf-8")
sin_export = lambda s: re.sub(r"^export\s+", "", s, flags=re.M)
backend, fx = sin_export(leer("backend.js")), sin_export(leer("fx.js"))
app = re.sub(r'^import .*?;\s*$', "", leer("aula.js"), flags=re.M)
app = app.replace("../simulador/", "./simulador/").replace("../planos/", "./planos/")
import base64
import json
curso = json.loads(leer("data.js")[len("window.CURSO="):-1])
curso["config"]["firebase"] = {}
datos = "window.CURSO=" + json.dumps(curso, ensure_ascii=False) + ";"
for f in sorted((A / "media" / "rue").glob("*.webp")):
    datos = datos.replace(f'"media/rue/{f.name}"', '"data:image/webp;base64,' + base64.b64encode(f.read_bytes()).decode() + '"')
html = leer("index.html")
html = re.sub(r'<link rel="stylesheet" href="aula.css[^"]*">', lambda m: "<style>" + leer("aula.css") + "</style>", html)
html = re.sub(r'<script src="data.js[^"]*"></script>', lambda m: "<script>" + datos + "</script>", html)
html = re.sub(r'<script src="fxbg.js[^"]*"></script>', lambda m: "<script>" + leer("fxbg.js") + "</script>", html)
html = re.sub(r'<script type="module" src="aula.js[^"]*"></script>', lambda m: '<script type="module">\n' + sin_export(leer("calidad.mjs")) + "\n" + sin_export(leer("avance.mjs")) + "\n" + backend + "\n" + fx + "\n" + app + "\n</script>", html)
(RAIZ / "site" / "aula_preview.html").write_text(html, encoding="utf-8")
print("vista previa:", RAIZ / "site" / "aula_preview.html")
