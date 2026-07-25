#!/usr/bin/env python3
# Liste TOUS les coffres/rangements de la carte et leur contenu, via palsav.
#   python list_chests.py <level.gvas>
#
# Un objet de la carte référence son conteneur d'objets via le module
# ConcreteModel > ModuleMap > "…::ItemContainer" > target_container_id, qu'on
# résout ensuite dans ItemContainerSaveData.
#
# Sortie JSON :
#   { guilds: [{i, name, chests}],
#     chests: [{containerId, name, model, guild, guildName, base, x, y, z,
#               slotNum, used, world, items:[{slotIndex, id, count, dyn}]}] }
# `world` = conteneur du monde (butin, non construit par un joueur).
import sys, os, json, types
try: sys.stdout.reconfigure(encoding="utf-8")
except Exception: pass
sys.modules.setdefault("palooz", types.ModuleType("palooz"))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from palsav.gvas import GvasFile
from palsav.paltypes import PALWORLD_CUSTOM_PROPERTIES, PALWORLD_TYPE_HINTS

MO = ".worldSaveData.MapObjectSaveData"
IC = ".worldSaveData.ItemContainerSaveData.Value.RawData"
ICS = ".worldSaveData.ItemContainerSaveData.Value.Slots.Slots.RawData"
GRP = ".worldSaveData.GroupSaveDataMap"
GIS = ".worldSaveData.GuildExtraSaveDataMap.Value.GuildItemStorage.RawData"
ZERO = "00000000-0000-0000-0000-000000000000"
ITEM_CONTAINER_MODULE = "EPalMapObjectConcreteModelModuleType::ItemContainer"

# Catégories d'affichage, déduites de la classe du modèle concret.
STORAGE_MODELS = {
    "PalMapObjectItemChestModel", "PalMapObjectItemChest_AffectCorruption",
    "PalMapObjectPalFoodBoxModel", "PalMapObjectPalMedicineBoxModel",
    "PalMapObjectGuildChestModel", "PalMapObjectSupplyStorageModel",
    "PalMapObjectItemBoothModel",
}
PRODUCTION_MODELS = {
    "PalMapObjectConvertItemModel", "PalMapObjectProductItemModel",
    "PalMapObjectHatchingEggModel", "PalMapObjectMultiHatchingEggModel",
    "PalMapObjectRankUpCharacterModel", "PalMapObjectRepairItemModel",
    "PalMapObjectFarmBlockV2Model", "PalMapObjectGenerateEnergyModel",
    "PalMapObjectBaseCampItemDispenserModel", "PalMapObjectLabModel",
}
WORLD_MODELS = {
    "PalMapObjectTreasureBoxModel", "PalMapObjectDropItemModel",
    "PalMapObjectPalEggModel", "PalMapObjectDeathDroppedCharacterModel",
    "PalMapObjectItemDropOnDamagModel", "PalMapObjectPickupItemOnLevelModel",
}


def category(model, built, guild):
    if model in STORAGE_MODELS:
        return "storage"
    if model in PRODUCTION_MODELS:
        return "production"
    if model in WORLD_MODELS:
        return "world"
    # inconnu : classé selon son origine (construit par un joueur ou non)
    return "storage" if (built or guild) else "world"


def _g(v):
    return str(v).lower() if v is not None else ""


def containers_index(lvl):
    """GUID conteneur -> {slotNum, items[]}."""
    out = {}
    for e in lvl.properties["worldSaveData"]["value"].get("ItemContainerSaveData", {}).get("value", []):
        try:
            cid = _g(e["key"]["ID"]["value"])
            val = e["value"]
        except Exception:
            continue
        items = []
        for s in val.get("Slots", {}).get("value", {}).get("values", []):
            rv = s.get("RawData", {}).get("value", {})
            it = rv.get("item", {}) or {}
            sid = it.get("static_id") or ""
            if not sid or sid == "None":
                continue
            did = it.get("dynamic_id", {}) or {}
            items.append({
                "slotIndex": rv.get("slot_index"),
                "id": sid,
                "count": rv.get("count", 0),
                "dyn": _g(did.get("local_id_in_created_world")) not in ("", ZERO),
            })
        items.sort(key=lambda x: (x["slotIndex"] is None, x["slotIndex"]))
        out[cid] = {"slotNum": val.get("SlotNum", {}).get("value", 0), "items": items}
    return out


def guilds_index(lvl):
    """GUID guilde -> (index affichable, nom). Index stable par ordre d'apparition."""
    out, i = {}, 0
    for g in lvl.properties["worldSaveData"]["value"].get("GroupSaveDataMap", {}).get("value", []):
        try:
            grd = g["value"]["RawData"]["value"]
        except Exception:
            continue
        # seules les guildes de joueurs possèdent des constructions
        if "guild_name" not in grd and "admin_player_uid" not in grd:
            continue
        i += 1
        name = grd.get("guild_name")
        out[_g(g["key"])] = (i, str(name) if name else None)
    return out


def bases_index(lvl):
    """GUID camp de base -> index affichable."""
    out, i = {}, 0
    for b in lvl.properties["worldSaveData"]["value"].get("BaseCampSaveData", {}).get("value", []):
        try:
            i += 1
            out[_g(b["key"])] = i
        except Exception:
            continue
    return out


def item_container_of(entry):
    """target_container_id du module ItemContainer de l'objet, ou None."""
    try:
        for m in entry["ConcreteModel"]["value"]["ModuleMap"]["value"]:
            if m.get("key") != ITEM_CONTAINER_MODULE:
                continue
            cid = m["value"]["RawData"]["value"].get("target_container_id")
            return _g(cid) if cid is not None else None
    except Exception:
        pass
    return None


def main():
    level_gvas = sys.argv[1]
    cprops = {k: v for k, v in PALWORLD_CUSTOM_PROPERTIES.items() if k in (MO, IC, ICS, GRP, GIS)}
    lvl = GvasFile.read(open(level_gvas, "rb").read(), type_hints=PALWORLD_TYPE_HINTS, custom_properties=cprops)
    wsd = lvl.properties["worldSaveData"]["value"]

    conts = containers_index(lvl)
    guilds = guilds_index(lvl)
    bases = bases_index(lvl)

    chests = []
    seen = set()  # un conteneur peut être référencé par plusieurs objets
    for entry in wsd.get("MapObjectSaveData", {}).get("value", {}).get("values", []):
        cid = item_container_of(entry)
        if not cid or cid == ZERO or cid in seen:
            continue
        cont = conts.get(cid)
        if cont is None:
            continue
        seen.add(cid)
        try:
            model = entry["Model"]["value"]["RawData"]["value"]
        except Exception:
            model = {}
        gid = _g(model.get("group_id_belong_to"))
        gi, gname = guilds.get(gid, (0, None))
        built = _g(model.get("build_player_uid")) not in ("", ZERO)
        try:
            ctype = entry["ConcreteModel"]["value"]["RawData"]["value"].get("concrete_model_type")
        except Exception:
            ctype = None
        t = (model.get("initital_transform_cache") or {}).get("translation") or {}
        chests.append({
            "containerId": cid,
            "name": str(entry.get("MapObjectId", {}).get("value") or ""),
            "model": ctype,
            "guild": gi,
            "guildName": gname,
            "base": bases.get(_g(model.get("base_camp_id_belong_to"))),
            "x": t.get("x"), "y": t.get("y"), "z": t.get("z"),
            "slotNum": cont["slotNum"],
            "used": len(cont["items"]),
            "cat": category(ctype, built, gi),
            "items": cont["items"],
        })

    # Coffres de GUILDE : leur conteneur n'est pas référencé par l'objet de la carte
    # mais par la guilde elle-même (GuildExtraSaveDataMap > GuildItemStorage).
    for ge in wsd.get("GuildExtraSaveDataMap", {}).get("value", []):
        try:
            cid = _g(ge["value"]["GuildItemStorage"]["value"]["RawData"]["value"]["container_id"])
        except Exception:
            continue
        if not cid or cid == ZERO or cid in seen:
            continue
        cont = conts.get(cid)
        if cont is None:
            continue
        seen.add(cid)
        gi, gname = guilds.get(_g(ge.get("key")), (0, None))
        chests.append({
            "containerId": cid,
            "name": "GuildChest",
            "model": "PalMapObjectGuildChestModel",
            "guild": gi, "guildName": gname, "base": None,
            "x": None, "y": None, "z": None,
            "slotNum": cont["slotNum"],
            "used": len(cont["items"]),
            "cat": "guild",
            "items": cont["items"],
        })

    per_guild = {}
    for c in chests:
        per_guild[c["guild"]] = per_guild.get(c["guild"], 0) + 1
    guild_list = [{"i": i, "name": n, "chests": per_guild.get(i, 0)}
                  for (i, n) in sorted(guilds.values(), key=lambda x: x[0])]

    print(json.dumps({"guilds": guild_list, "chests": chests}, ensure_ascii=False))


if __name__ == "__main__":
    main()
