#!/usr/bin/env python3
# Lit les réglages du monde (WorldOption.sav décompressé).
#   python read_world_option.py <worldoption.gvas>
# Sortie JSON : { settings: { <clé>: {type, value} }, version }
import sys, os, json, types
try: sys.stdout.reconfigure(encoding="utf-8")
except Exception: pass
sys.modules.setdefault("palooz", types.ModuleType("palooz"))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from palsav.gvas import GvasFile
from palsav.paltypes import PALWORLD_TYPE_HINTS


def main():
    g = GvasFile.read(open(sys.argv[1], "rb").read(), type_hints=PALWORLD_TYPE_HINTS, custom_properties={})
    try:
        st = g.properties["OptionWorldData"]["value"]["Settings"]["value"]
    except Exception:
        print(json.dumps({"error": "no_settings"})); return
    out = {}
    for k, v in st.items():
        t = v.get("type")
        val = v.get("value")
        if isinstance(val, dict):  # EnumProperty : {type, value}
            val = val.get("value")
        # les tableaux et structures ne sont pas éditables : on les signale sans valeur
        if isinstance(val, (list, dict)) or val is None and t == "ArrayProperty":
            out[k] = {"type": t, "value": None, "complex": True}
        else:
            out[k] = {"type": t, "value": val}
    ver = g.properties.get("Version", {})
    print(json.dumps({
        "settings": out,
        "version": ver.get("value") if isinstance(ver, dict) else None,
    }, ensure_ascii=False))


if __name__ == "__main__":
    main()
