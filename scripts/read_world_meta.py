#!/usr/bin/env python3
# Lit les métadonnées d'un monde (LevelMeta.sav décompressé).
#   python read_world_meta.py <levelmeta.gvas>
# Sortie JSON : { worldName, hostPlayerName, hostPlayerLevel, inGameDay }
import sys, os, json, types
try: sys.stdout.reconfigure(encoding="utf-8")
except Exception: pass
sys.modules.setdefault("palooz", types.ModuleType("palooz"))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from palsav.gvas import GvasFile
from palsav.paltypes import PALWORLD_TYPE_HINTS


def _v(sd, key):
    e = sd.get(key)
    return e.get("value") if isinstance(e, dict) else None


def main():
    g = GvasFile.read(open(sys.argv[1], "rb").read(), type_hints=PALWORLD_TYPE_HINTS, custom_properties={})
    sd = g.properties.get("SaveData", {}).get("value", {}) or {}
    print(json.dumps({
        "worldName": _v(sd, "WorldName"),
        "hostPlayerName": _v(sd, "HostPlayerName"),
        "hostPlayerLevel": _v(sd, "HostPlayerLevel"),
        "inGameDay": _v(sd, "InGameDay"),
    }, ensure_ascii=False))


if __name__ == "__main__":
    main()
