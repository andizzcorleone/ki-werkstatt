"""Packt quelle/erweiterung als downloads/fenster-vollbild.zip. Aufruf: python quelle/erweiterung_packen.py"""
import zipfile
from pathlib import Path

Q = Path(__file__).resolve().parent / "erweiterung"
Z = Q.parent.parent / "downloads" / "fenster-vollbild.zip"
Z.parent.mkdir(exist_ok=True)
with zipfile.ZipFile(Z, "w") as z:
    for f in sorted(x for x in Q.rglob("*") if x.is_file()):
        i = zipfile.ZipInfo("fenster-vollbild/" + f.relative_to(Q).as_posix(), (2026, 12, 22, 0, 0, 0))   # festes Datum: gleicher Inhalt, gleiche Datei
        i.compress_type = zipfile.ZIP_DEFLATED
        z.writestr(i, f.read_bytes())
print(Z.name, Z.stat().st_size, "Bytes")
