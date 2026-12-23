"""Búsquedas puntuales en X para un informe (x/informes.json), con el mismo tope de gasto que los tableros.

    python x/informe.py massa   ->  x/informes/massa.json

Guarda solo texto, fecha, me gusta y link (sin autor), agrupado por búsqueda.
"""
import json
import sys
from datetime import datetime, timezone
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from x_api import buscar  # noqa: E402

slug = sys.argv[1]
conf = json.loads((HERE / "informes.json").read_text(encoding="utf8"))[slug]
out = {"actualizado": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"), "busquedas": {}}
for clave, cx in conf.items():
    rows, estado = buscar(f"informe_{slug}_{clave}", cx)
    out["busquedas"][clave] = {
        "query": cx["query"], "estado": estado,
        "posts": [{"t": r["text"], "d": r["created_at"], "lk": r["likes"], "u": r["url"]} for r in rows],
    }
    print(clave, estado, flush=True)
    if not estado.get("ok") and "agotado" in str(estado.get("error", "")):
        break
dest = HERE / "informes" / f"{slug}.json"
dest.parent.mkdir(exist_ok=True)
dest.write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n", encoding="utf8")
