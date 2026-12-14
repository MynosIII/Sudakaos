"""Pauta política en Google (Search, YouTube, Display) para los tableros activos. Gratis, sin token.

Fuente: el informe de transparencia de anuncios políticos de Google, que publica un zip público
(storage.googleapis.com/political-csv/...) con lo que gastó cada anunciante verificado por semana y país.
El zip pesa ~300 MB: se leen solo los dos CSV que hacen falta (~3,5 MB comprimidos) con pedidos por rango.

En Argentina los anunciantes verificados son partidos y alianzas, no personas: cada tablero agrupa
anunciantes por "espacio" (gads/config.json) y le asigna figuras. Escribe dirigentes/<slug>/data/gads.json.

    python gads/collect.py            # tableros de activos.json
    python gads/collect.py kicillof   # uno solo
"""
from __future__ import annotations

import csv
import io
import json
import re
import sys
import time
import urllib.request
import zipfile
from collections import defaultdict
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
CFG = json.loads((HERE / "config.json").read_text(encoding="utf8"))
URL = "https://storage.googleapis.com/political-csv/google-political-ads-transparency-bundle.zip"
ART = timezone(timedelta(hours=-3))
LINK = "https://adstransparency.google.com/advertiser/{id}?political=&region=AR"


class Remoto(io.RawIOBase):
    """Archivo remoto de solo lectura con pedidos HTTP por rango (para abrir el zip sin bajarlo entero)."""

    def __init__(self, url):
        self.url, self.pos = url, 0
        req = urllib.request.Request(url, method="HEAD")
        self.size = int(urllib.request.urlopen(req, timeout=60).headers["Content-Length"])

    def readable(self):
        return True

    def seekable(self):
        return True

    def tell(self):
        return self.pos

    def seek(self, off, whence=0):
        self.pos = off if whence == 0 else self.pos + off if whence == 1 else self.size + off
        return self.pos

    def readinto(self, b):
        if self.pos >= self.size:
            return 0
        end = min(self.size, self.pos + len(b)) - 1
        for i in range(4):
            try:
                req = urllib.request.Request(self.url, headers={"Range": f"bytes={self.pos}-{end}"})
                data = urllib.request.urlopen(req, timeout=120).read()
                break
            except Exception:
                if i == 3:
                    raise
                time.sleep(3 * (i + 1))
        b[:len(data)] = data
        self.pos += len(data)
        return len(data)


def leer():
    z = zipfile.ZipFile(io.BufferedReader(Remoto(URL), buffer_size=1 << 20))
    def rows(name):
        return csv.DictReader(io.TextIOWrapper(z.open(name), encoding="utf8"))
    stats = [r for r in rows("google-political-ads-advertiser-stats.csv") if "AR" in (r.get("Regions") or "").split(",")]
    ids = {r["Advertiser_ID"] for r in stats}
    semanas = defaultdict(dict)
    for r in rows("google-political-ads-advertiser-weekly-spend.csv"):
        if r["Advertiser_ID"] in ids:
            ars = int(r.get("Spend_ARS") or 0)
            if ars:
                semanas[r["Advertiser_ID"]][r["Week_Start_Date"]] = ars
    try:
        upd = list(rows("google-political-ads-updated.csv"))[0]
        actualizado = next(iter(upd.values()))
    except Exception:
        actualizado = None
    return stats, semanas, actualizado


def espacio(stats, semanas, e, hoy):
    pat = re.compile(e["patron"], re.I)
    fuera = re.compile(e["excluir"], re.I) if e.get("excluir") else None
    hace90 = (hoy - timedelta(days=90)).isoformat()
    ads, mes = [], defaultdict(int)
    for r in stats:
        n = r["Advertiser_Name"]
        if not pat.search(n) or (fuera and fuera.search(n)):
            continue
        sem = semanas.get(r["Advertiser_ID"], {})
        for d, v in sem.items():
            if d >= "2025-01-01":
                mes[d[:7]] += v
        ult = max(sem) if sem else None
        ads.append({"id": r["Advertiser_ID"], "nombre": n.strip(), "creatividades": int(r.get("Total_Creatives") or 0),
                    "total_ars": int(r.get("Spend_ARS") or 0), "ars_90d": sum(v for d, v in sem.items() if d >= hace90),
                    "ars_2026": sum(v for d, v in sem.items() if d >= "2026-01-01"),
                    "ars_2025": sum(v for d, v in sem.items() if "2025-01-01" <= d < "2026-01-01"),
                    "ultima_semana": ult, "link": LINK.format(id=r["Advertiser_ID"])})
    ads.sort(key=lambda a: -a["total_ars"])
    tot = lambda k: sum(a[k] for a in ads)
    ult = max((a["ultima_semana"] for a in ads if a["ultima_semana"]), default=None)
    meses = []
    m = date(2025, 1, 1)
    while m <= hoy:
        k = m.strftime("%Y-%m")
        meses.append([k, mes.get(k, 0)])
        m = (m.replace(day=28) + timedelta(days=4)).replace(day=1)
    return {"nombre": e["nombre"], "figuras": e.get("figuras", []), "propio": bool(e.get("propio")),
            "anunciantes": ads[:12], "n_anunciantes": len(ads), "creatividades": tot("creatividades"),
            "total_ars": tot("total_ars"), "ars_90d": tot("ars_90d"), "ars_2026": tot("ars_2026"), "ars_2025": tot("ars_2025"),
            "ultima_semana": ult, "meses": meses}


def activos():
    try:
        return json.loads((ROOT / "activos.json").read_text(encoding="utf8"))["tableros"]
    except Exception:
        return list(CFG["tableros"])


def main(argv):
    slugs = argv[1:] or [s for s in activos() if s in CFG["tableros"]]
    if not slugs:
        print("Ningún tablero activo con Google Ads configurado")
        return
    hoy = datetime.now(ART).date()
    stats, semanas, actualizado = leer()
    print(f"Anunciantes políticos verificados en Argentina: {len(stats)} · datos de Google al {actualizado}")
    # contexto: los que más gastaron en Argentina en los últimos 12 meses
    hace365 = (hoy - timedelta(days=365)).isoformat()
    top = sorted(({"nombre": r["Advertiser_Name"].strip(), "ars_12m": sum(v for d, v in semanas.get(r["Advertiser_ID"], {}).items() if d >= hace365),
                   "link": LINK.format(id=r["Advertiser_ID"])} for r in stats), key=lambda x: -x["ars_12m"])
    top = [t for t in top if t["ars_12m"] > 0][:10]
    for slug in slugs:
        tc = CFG["tableros"][slug]
        esp = [espacio(stats, semanas, e, hoy) for e in tc["espacios"]]
        out = {"updated_at": datetime.now(ART).isoformat(timespec="minutes"), "google_actualizado": actualizado,
               "fuente": "Informe de transparencia de anuncios políticos de Google", "nota": tc.get("nota"),
               "espacios": esp, "top_argentina_12m": top}
        path = ROOT / "dirigentes" / slug / "data" / "gads.json"
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n", encoding="utf8")
        print(f"{slug}: " + " · ".join(f"{e['nombre']} {e['n_anunciantes']} anunciantes, ARS {e['total_ars']:,}" for e in esp))


if __name__ == "__main__":
    sys.exit(main(sys.argv))
