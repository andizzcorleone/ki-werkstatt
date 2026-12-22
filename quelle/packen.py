"""Packt die Dateien zum Herunterladen nach downloads/. Aufruf: python quelle/packen.py"""
import zipfile
from pathlib import Path

Q = Path(__file__).resolve().parent
for ordner, name in (("erweiterung", "fenster-vollbild"), ("aufraeumer", "ordner-aufraeumer")):
    ziel = Q.parent / "downloads" / f"{name}.zip"
    ziel.parent.mkdir(exist_ok=True)
    with zipfile.ZipFile(ziel, "w") as z:
        for f in sorted(x for x in (Q / ordner).rglob("*") if x.is_file()):
            i = zipfile.ZipInfo(f"{name}/" + f.relative_to(Q / ordner).as_posix(), (2026, 12, 22, 0, 0, 0))   # festes Datum: gleicher Inhalt, gleiche Datei
            i.compress_type = zipfile.ZIP_DEFLATED
            z.writestr(i, f.read_bytes())
    print(ziel.name, ziel.stat().st_size, "Bytes")
