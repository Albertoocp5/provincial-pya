#!/usr/bin/env python3
"""Genera la semilla de la temporada a partir del calendario oficial de Afición FAB.

La web necesita la lista fija de partidos (web/season.json), con un identificador estable por
partido. En N1 venía de una fuente anterior; aquí sale del propio calendario de la FAB, así que
grupos, equipos y jornadas son siempre los reales:

  python3 scripts/semilla.py ../datos-fab-vivo

Escribe web/season.json, web/n1-data.js, web/n1detail.json, web/first-predictions.json y
../estado-web-publicada/ (estado inicial para `node dev/serve.mjs --seed`). Solo reescribe un
archivo si cambia su contenido. El identificador de cada partido depende de grupo, jornada y
equipos, igual que el nombre de archivo de captura-app/recolectar.py.
"""

import hashlib, json, sys, unicodedata, re
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LIGA = json.loads((ROOT / "web" / "liga.json").read_text())
# «DESCANSA»: la FAB pone la jornada de descanso como un partido contra un equipo ficticio.
DESCANSO = {" ".join(x.split()) for x in LIGA.get("descanso", [])}


def words(value):
    return re.sub(r"[^A-Z0-9]", "", unicodedata.normalize("NFD", value).upper())


def match_id(p):
    raw = "|".join([p["group"], str(p["NumeroJornada"]), p["NombreEquipoLocal"].strip(), p["NombreEquipoVisitante"].strip()])
    h = hashlib.sha1(raw.encode()).hexdigest()
    return f"{h[:8]}-{h[8:12]}-5{h[13:16]}-a{h[17:20]}-{h[20:32]}"


def group_label(name, fase="REGULAR", varias_fases=False):
    name = " ".join(name.split())
    grupo = "Grupo " + name[5:].strip() if name.upper().startswith("GRUPO") else "Grupo " + name.lower()  # «Grupo único»
    if "REGULAR" in fase.upper():
        return "Fase regular" if varias_fases and grupo == "Grupo único" else grupo
    fase = " ".join(fase.split()).capitalize()
    return fase if grupo == "Grupo único" else fase + " · " + grupo


def jornada(p):
    """Número de jornada continuo entre fases (lo calcula captura-app/recolectar.py)."""
    return int(p.get("Jornada") or p["NumeroJornada"])


def write(path, text):
    path.parent.mkdir(parents=True, exist_ok=True)
    if not path.exists() or path.read_text() != text:
        path.write_text(text)
        print("Actualizado", path.relative_to(ROOT.parent))


def main():
    capture = Path(sys.argv[1] if len(sys.argv) > 1 else ROOT.parent / "datos-fab-vivo")
    calendar = json.loads((capture / "calendario.json").read_text())
    groups, labels, games, seen, byes = {}, {}, [], set(), {}
    varias_fases = len({p.get("fase") for p in calendar}) > 1
    for p in calendar:
        g = p["group"]
        home, away = p["NombreEquipoLocal"].strip(), p["NombreEquipoVisitante"].strip()
        if " ".join(home.split()) in DESCANSO or " ".join(away.split()) in DESCANSO:
            libre = away if " ".join(home.split()) in DESCANSO else home
            byes.setdefault(g, {}).setdefault(f"Jornada {jornada(p)}", []).append(libre)
            continue
        key = (g, words(home), words(away))
        if key in seen:
            raise SystemExit(f"Enfrentamiento repetido en el calendario: {home} - {away}")
        seen.add(key)
        for team in (home, away):
            if team not in groups.setdefault(g, []):
                groups[g].append(team)
        labels[g] = group_label(p.get("NombreGrupo") or g, p.get("fase") or "REGULAR", varias_fases)
        games.append({"url": "fab/partido/" + match_id(p), "group": g, "home": home, "away": away,
                      "date": datetime.strptime(p["Fecha"], "%d/%m/%Y").date().isoformat(),
                      "time": p["Hora"][:5], "status": "Programado", "score": None,
                      "round": f"Jornada {jornada(p)}", "box": [], "quarters": [], "verified": False})
    # orden de los grupos: fase regular primero; después, por la fecha de su primer partido
    first = {}
    for x in games:
        first[x["group"]] = min(first.get(x["group"], x["date"]), x["date"])
    regular = {p["group"] for p in calendar if "REGULAR" in (p.get("fase") or "REGULAR").upper()}
    order = sorted(groups, key=lambda g: (g not in regular, first.get(g, ""), g))
    groups = {g: sorted(groups[g], key=lambda x: words(x)) for g in order}
    games.sort(key=lambda x: (x["date"], x["time"], x["group"], x["home"]))
    season = {"groups": groups, "groupNames": {g: labels[g] for g in groups}, "byes": byes, "updated": "2026-01-01", "games": games}
    web = ROOT / "web"
    write(web / "season.json", json.dumps(season, ensure_ascii=False))
    write(web / "n1-data.js", "const groupTeams=" + json.dumps(groups, ensure_ascii=False) + ";\nconst calendar=[];\nconst matches=[];\n")
    write(web / "n1detail.json", '{"profiles":{},"plays":{}}')
    write(web / "first-predictions.json", '{"at":"2026-01-01T00:00:00.000Z","items":[]}')
    published = ROOT.parent / "estado-web-publicada"
    write(published / "temporada-publicada.json", json.dumps({**season, "games": []}, ensure_ascii=False))
    write(published / "marcadores-publicados.json", "{}")
    write(published / "pronosticos-publicados.json", '[{"at":"2026-01-01T00:00:00.000Z","items":[]}]')
    print("Semilla:", len(games), "partidos ·", ", ".join(f"{labels[g]}: {len(t)} equipos" for g, t in groups.items()))


if __name__ == "__main__":
    main()
