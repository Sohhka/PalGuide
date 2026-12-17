# -*- coding: utf-8 -*-
"""
Extrait les Pals possédés depuis des fichiers GVAS Palworld DÉJÀ DÉCOMPRESSÉS
(la décompression Oodle/PlM est faite côté Node via oozextract).

Usage :
  python import_save.py <level.gvas> [player1.gvas player2.gvas ...]
Sortie : JSON sur stdout { meta, players, pals }
Nécessite : pip install palworld-save-tools
"""
import sys, os, json, io, contextlib

try:
    import palworld_save_tools.rawdata.character as _char
    from palworld_save_tools.gvas import GvasFile
    from palworld_save_tools.paltypes import PALWORLD_CUSTOM_PROPERTIES, PALWORLD_TYPE_HINTS
except Exception:
    sys.stderr.write(
        "MODULE_MISSING: le paquet 'palworld-save-tools' est requis.\n"
        "Installe-le avec : pip install palworld-save-tools\n"
    )
    sys.exit(3)


# --- Rend le décodeur de personnages tolérant au format 1.0 (octets en trop) ---
def _lenient_decode_bytes(parent_reader, char_bytes):
    reader = parent_reader.internal_copy(bytes(char_bytes), debug=False)
    data = {"object": reader.properties_until_end()}
    try:
        data["unknown_bytes"] = reader.byte_list(4)
        data["group_id"] = reader.guid()
    except Exception:
        pass
    return data


_char.decode_bytes = _lenient_decode_bytes


# --- Tolérance du lecteur générique pour les saves 1.0 / multijoueur -----------
# palworld-save-tools 0.24.0 (dernière version PyPI) ne sait pas décoder certaines
# structures présentes dans les grosses saves multijoueur : valeurs de map Int64
# (ex. LevelObjectRecoverPartySaveData.PlayerLastUsedTimes) et SetProperty
# (ex. InLockerCharacterInstanceIDArray). On n'a besoin que de la carte des
# personnages : on lit ces valeurs quand c'est trivial, on saute le reste.
from palworld_save_tools.archive import FArchiveReader

_orig_prop_value = FArchiveReader.prop_value


def _lenient_prop_value(self, type_name, struct_type_name, path):
    # Valeurs de map primitives non gérées par 0.24.0 (lues telles quelles).
    prim = {
        "Int64Property": self.i64,
        "UInt64Property": self.u64,
        "UInt32Property": self.u32,
        "Int16Property": self.i16,
        "UInt16Property": self.u16,
        "FloatProperty": self.float,
        "DoubleProperty": self.double,
        "StrProperty": self.fstring,
    }
    fn = prim.get(type_name)
    if fn is not None:
        return fn()
    return _orig_prop_value(self, type_name, struct_type_name, path)


FArchiveReader.prop_value = _lenient_prop_value

_orig_property = FArchiveReader.property


def _lenient_property(self, type_name, size, path, nested_caller_path=""):
    # SetProperty n'est pas géré par 0.24.0 : on lit l'en-tête (type d'élément +
    # guid optionnel) puis on saute le cœur (size octets). Non nécessaire ici.
    if type_name == "SetProperty":
        self.fstring()          # type d'élément
        self.optional_guid()
        self.skip(size)
        return {"skipped": True, "type": type_name}
    return _orig_property(self, type_name, size, path, nested_caller_path)


FArchiveReader.property = _lenient_property


# Décodeur des camps de base tolérant (le transform est lu avant le check EOF, que
# le format 1.0 fait échouer à cause d'octets en trop — comme pour les persos).
import palworld_save_tools.rawdata.base_camp as _base_camp


def _lenient_base_camp_decode_bytes(parent_reader, b_bytes):
    # Lecture défensive : si une base a un format inattendu, on renvoie ce qu'on a
    # pu lire (le transform si atteint) sans casser tout l'import — le blob a déjà
    # été consommé côté flux, seule son interprétation échoue.
    r = parent_reader.internal_copy(bytes(b_bytes), debug=False)
    data = {}
    try:
        data["id"] = r.guid()
        data["name"] = r.fstring()
        data["state"] = r.byte()
        data["transform"] = r.ftransform()
        data["area_range"] = r.float()
        data["group_id_belong_to"] = r.guid()
        data["fast_travel_local_transform"] = r.ftransform()
        data["owner_map_object_instance_id"] = r.guid()
    except Exception:
        pass
    return data


_base_camp.decode_bytes = _lenient_base_camp_decode_bytes

# On décode en profondeur la carte des personnages + les camps de base (positions).
# Le reste = octets bruts (évite les décodeurs périmés (map objects, etc.) + accélère).
_CHAR_KEY = ".worldSaveData.CharacterSaveParameterMap.Value.RawData"
_BASE_KEY = ".worldSaveData.BaseCampSaveData.Value.RawData"
CUSTOM = {k: PALWORLD_CUSTOM_PROPERTIES[k] for k in (_CHAR_KEY, _BASE_KEY) if k in PALWORLD_CUSTOM_PROPERTIES}


def read_gvas(path):
    with open(path, "rb") as f:
        raw = f.read()
    with contextlib.redirect_stdout(io.StringIO()):  # avale les warnings "Struct type…"
        return GvasFile.read(raw, PALWORLD_TYPE_HINTS, CUSTOM)


def scalar(d):
    """Déballe récursivement les {'value': …} jusqu'à une valeur simple."""
    seen = 0
    while isinstance(d, dict) and "value" in d and seen < 8:
        d = d["value"]
        seen += 1
    return d


def guid_str(v):
    v = scalar(v)
    return str(v).lower() if v is not None else None


def container_guid(slotid):
    try:
        return guid_str(slotid["value"]["ContainerId"]["value"]["ID"])
    except Exception:
        return None


def player_container(sd, key):
    try:
        return guid_str(sd[key]["value"]["ID"])
    except Exception:
        return None


def normalize_species(cid):
    low = cid.lower()
    for pre in ("boss_", "gym_", "raid_", "predator_", "summon_"):
        if low.startswith(pre):
            return cid[len(pre):]
    return cid


def resolve_species(cid):
    """CharacterID de la save -> (espece, est_un_boss_alpha).

    v1.1 : les Pals "compagnons" possedes ont un suffixe _otomo / _Otomo :
    l'Astralym de l'oeuf de mission (BOSS_WorldTreeDragon_otomo) et les Pals des
    boss de tour recrutes (GYM_ElecPanda_Otomo...). Ce ne sont pas des alphas.
    """
    species = normalize_species(cid)
    if species.lower().endswith("_otomo"):
        return species[: -len("_otomo")], False
    return species, species != cid


def name_list(sd, field):
    """Liste de noms (ArrayProperty de NameProperty), ex. UnlockedRecipeTechnologyNames."""
    try:
        vals = sd[field]["value"]["values"]
        return [str(v) for v in vals if isinstance(v, str)]
    except Exception:
        return []


def unlocked_flags(record_data, field):
    """GUIDs (minuscule, sans tiret) des drapeaux à True dans record_data[field]."""
    out = []
    try:
        for e in scalar(record_data[field]):
            if scalar(e.get("value")) in (True, 1):
                k = guid_str(e.get("key"))
                if k:
                    out.append(k.replace("-", ""))
    except Exception:
        pass
    return out


def _record_map(record_data, field):
    """MapProperty de RecordData -> dict {clé: valeur} (valeurs déballées)."""
    out = {}
    try:
        for e in scalar(record_data[field]):
            k = scalar(e.get("key"))
            if isinstance(k, str):
                out[k] = scalar(e.get("value"))
    except Exception:
        pass
    return out


def _record_int(record_data, field):
    v = scalar(record_data.get(field)) if field in record_data else None
    return v if isinstance(v, int) and not isinstance(v, bool) else 0


def _true_count(record_data, field):
    return sum(1 for v in _record_map(record_data, field).values() if v in (True, 1))


def _relics_by_type(record_data):
    """Effigies ramassées par type de bonus (RelicObtainForInstanceFlagByType, 1.0+).

    "CapturePower" -> n (Lifmunk), "SwimSpeed" -> n (Pengullet)… L'ancienne map
    RelicObtainForInstanceFlag ne compte plus que les statues de Lifmunk.
    """
    out = {}
    try:
        for e in scalar(record_data["RelicObtainForInstanceFlagByType"]).get("values", []):
            t = scalar(e.get("Type"))
            flags = scalar(e.get("Flags"))
            if not isinstance(t, str) or not isinstance(flags, list):
                continue
            t = t.split("::")[-1]
            out[t] = out.get(t, 0) + sum(1 for f in flags if scalar(f.get("value")) in (True, 1))
    except Exception:
        pass
    return out


def quest_names(sd, field):
    """Noms des missions : tableau de noms (terminées) ou de structs QuestName (en cours)."""
    out = []
    try:
        for q in scalar(sd[field]).get("values", []):
            n = scalar(q.get("QuestName")) if isinstance(q, dict) else q
            if isinstance(n, str):
                out.append(n)
    except Exception:
        pass
    return out


def extract_progress(sd, rec):
    """Progression du joueur, ou None si illisible (n'empêche jamais l'import des Pals)."""
    try:
        return _extract_progress(sd, rec)
    except Exception:
        return None


def _extract_progress(sd, rec):
    """Progression du joueur (save joueur) : Paldex, captures, boss de tour, missions, collectes."""
    ints = lambda field: {k: v for k, v in _record_map(rec, field).items()
                          if isinstance(v, int) and not isinstance(v, bool)}
    relics_by_type = _relics_by_type(rec)
    return {
        # "GrassBoss_Normal" -> nb de victoires (difficultés : Normal, Hard, …)
        "towerBoss": ints("TowerBossDefeatCount"),
        "questsDone": quest_names(sd, "CompletedQuestArray_FullRelease"),
        "questsActive": quest_names(sd, "OrderedQuestArray_FullRelease"),
        # clés internes des espèces (casse variable selon la version : Sheepball / SheepBall)
        "paldeck": [k for k, v in _record_map(rec, "PaldeckUnlockFlag").items() if v in (True, 1)],
        "captures": ints("PalCaptureCount"),
        "captureBonus": ints("PalCaptureBonusCount"),
        # total toutes statues confondues (1.0+ : par type), sinon l'ancienne map (Lifmunk)
        "relics": sum(relics_by_type.values()) if relics_by_type else _true_count(rec, "RelicObtainForInstanceFlag"),
        "relicsByType": relics_by_type,
        "notes": _true_count(rec, "NoteObtainForInstanceFlag"),
        # identifiants des notes lues (ex. "Day5", "VikingBoss1") = image T_Note_<id> de paldb
        "noteKeys": [k for k, v in _record_map(rec, "NoteObtainForInstanceFlag").items() if v in (True, 1)],
        "alphas": _true_count(rec, "NormalBossDefeatFlag"),
        "areas": _true_count(rec, "FindAreaFlagMap"),
        "fish": sum(v for v in ints("FishingCountMap").values()),
        "dungeons": _record_int(rec, "NormalDungeonClearCount") + _record_int(rec, "FixedDungeonClearCount"),
        "oilrigs": _record_int(rec, "OilrigClearCount"),
        "camps": _record_int(rec, "CampConqueredCount"),
        "treasures": _record_int(rec, "FoundTreasureCount"),
        "mutations": _record_int(rec, "MutationCount"),
        "awakenings": _record_int(rec, "AwakeningCount"),
        "gameCleared": scalar(rec.get("bIsGameCleared")) is True if "bIsGameCleared" in rec else False,
    }


def extract_bases(lvl):
    """Positions monde des camps de base (x,y,z) + guilde d'appartenance."""
    bases = []
    try:
        bcs = lvl.properties["worldSaveData"]["value"]["BaseCampSaveData"]["value"]
    except Exception:
        return bases
    for b in bcs:
        try:
            rd = b["value"]["RawData"]["value"]
            t = rd["transform"]["translation"]
            bases.append({
                "x": t["x"], "y": t["y"], "z": t["z"],
                "group": guid_str(rd.get("group_id_belong_to")),
            })
        except Exception:
            continue
    return bases


def status_points(sp):
    """Points de statut du joueur : { nom (japonais) -> points }."""
    out = {}
    try:
        for it in scalar(sp.get("GotStatusPointList", {})).get("values", []):
            nm = it.get("StatusName", {}).get("value")
            pt = it.get("StatusPoint", {}).get("value")
            if isinstance(nm, str) and isinstance(pt, int):
                out[nm] = pt
    except Exception:
        pass
    return out


def _int_field(sp, name):
    v = scalar(sp.get(name, {}))
    return v if isinstance(v, int) and not isinstance(v, bool) else 0


def pal_record(sp, instance_id, owner, location):
    """SaveParameter d'un Pal (monde ou Boîte à Pals globale) -> dict exporté, None si emplacement vide."""
    cid = scalar(sp.get("CharacterID", {}))
    if not isinstance(cid, str) or not cid or cid == "None":
        return None

    g = scalar(sp.get("Gender", {}))
    gender = "male" if isinstance(g, str) and g.endswith("Male") else (
        "female" if isinstance(g, str) and g.endswith("Female") else None
    )

    passives = []
    psl = sp.get("PassiveSkillList")
    if psl:
        try:
            passives = list(scalar(psl)["values"])
        except Exception:
            passives = []

    active_skills = []
    ew = sp.get("EquipWaza")
    if ew:
        try:
            active_skills = [str(w).replace("EPalWazaID::", "") for w in scalar(ew)["values"]]
        except Exception:
            active_skills = []

    nick = scalar(sp.get("NickName", {}))
    lvl_v = scalar(sp.get("Level", {}))

    # Rang de condensation -> etoiles (0..4). Champ "Rank" (1..5), souvent absent si 0 etoile.
    rank_v = scalar(sp.get("Rank", {}))
    stars = (rank_v - 1) if isinstance(rank_v, int) else 0
    stars = max(0, min(4, stars))

    species, is_boss = resolve_species(cid)
    # PNJ unique recruté (ex. boss de tour : UniqueNPCID = "GrassBoss" pour Zoe)
    unique_npc = scalar(sp.get("UniqueNPCID", {})) if "UniqueNPCID" in sp else None
    return {
        "instanceId": instance_id,
        "characterId": cid,
        "uniqueNpcId": unique_npc if isinstance(unique_npc, str) and unique_npc not in ("", "None") else None,
        "species": species,
        "isBoss": is_boss,
        "gender": gender,
        "level": lvl_v if isinstance(lvl_v, int) else 1,
        "stars": stars,
        "nickname": nick if isinstance(nick, str) else None,
        "iv": {
            "hp": _int_field(sp, "Talent_HP"),
            "melee": _int_field(sp, "Talent_Melee"),
            "shot": _int_field(sp, "Talent_Shot"),
            "defense": _int_field(sp, "Talent_Defense"),
        },
        # Confiance (FriendshipPoint, IntProperty) : absent = 0
        "trust": _int_field(sp, "FriendshipPoint"),
        # âmes de Pal (Statue du Pouvoir) : Rank_* (octets 0..20), absents si 0
        "souls": {
            "hp": _int_field(sp, "Rank_HP"),
            "atk": _int_field(sp, "Rank_Attack"),
            "def": _int_field(sp, "Rank_Defence"),
            "work": _int_field(sp, "Rank_CraftSpeed"),
        },
        "passives": passives,
        "activeSkills": active_skills,
        "ownerUid": owner,
        "location": location,
    }


def _ticks_to_ms(t):
    """DateTime Unreal (ticks de 100 ns depuis l'an 1) -> millisecondes Unix."""
    return (t - 621355968000000000) // 10000 if isinstance(t, int) and t > 621355968000000000 else None


def extract_global(gps_path):
    """Boîte à Pals globale (GlobalPalStorage.sav, partagée par tous les mondes du compte).

    SaveParameterArray : un emplacement par case (960 en 1.0), vide si CharacterID = None.
    Depuis la 1.1, elle peut aussi contenir des humains.
    """
    g = read_gvas(gps_path)
    arr = g.properties["SaveParameterArray"]["value"]["values"]
    pals = []
    for idx, e in enumerate(arr):
        try:
            sp = e["SaveParameter"]["value"]
        except Exception:
            continue
        # InstanceId = struct PalInstanceID { PlayerUId, InstanceId }
        iid = scalar(e.get("InstanceId"))
        iid = guid_str(iid.get("InstanceId")) if isinstance(iid, dict) else guid_str(iid)
        rec = pal_record(sp, iid, None, "global")
        if not rec:
            continue
        rec["slot"] = idx
        owned = _ticks_to_ms(scalar(sp.get("OwnedTime"))) if "OwnedTime" in sp else None
        if owned:
            rec["ownedAt"] = owned
        pals.append(rec)
    return {"slots": len(arr), "pals": pals}


def extract(level_path, player_paths):
    # --- Saves joueurs : party + palbox + voyage rapide + points de techno par joueur ---
    players_by_uid = {}
    for pf in player_paths:
        try:
            pl = read_gvas(pf)
            sd = pl.properties["SaveData"]["value"]
            uid = guid_str(sd.get("PlayerUId"))
            if uid:
                rec = scalar(sd.get("RecordData")) if "RecordData" in sd else {}
                players_by_uid[uid] = {
                    "party": player_container(sd, "OtomoCharacterContainerId"),
                    "palbox": player_container(sd, "PalStorageContainerId"),
                    "fastTravel": unlocked_flags(rec, "FastTravelPointUnlockFlag"),
                    "techPoint": scalar(sd.get("TechnologyPoint", {})) if "TechnologyPoint" in sd else None,
                    "bossTechPoint": scalar(sd.get("bossTechnologyPoint", {})) if "bossTechnologyPoint" in sd else None,
                    "techUnlocked": name_list(sd, "UnlockedRecipeTechnologyNames"),
                    "progress": extract_progress(sd, rec),
                }
        except Exception:
            continue

    lvl = read_gvas(level_path)
    bases = extract_bases(lvl)
    chars = lvl.properties["worldSaveData"]["value"]["CharacterSaveParameterMap"]["value"]

    def sp_of(e):
        return e["value"]["RawData"]["value"]["object"]["SaveParameter"]["value"]

    players = {}
    pals = []
    for e in chars:
        try:
            sp = sp_of(e)
        except Exception:
            continue
        is_player = scalar(sp.get("IsPlayer", {})) is True
        key_uid = guid_str(e["key"].get("PlayerUId"))
        if is_player:
            name = scalar(sp.get("NickName", {}))
            lvl_p = scalar(sp.get("Level", {}))
            exp_p = scalar(sp.get("Exp", {}))
            players[key_uid] = {
                "name": name if isinstance(name, str) else (players.get(key_uid) or {}).get("name"),
                "instanceId": guid_str(e["key"].get("InstanceId")),
                "level": lvl_p if isinstance(lvl_p, int) else 1,
                "exp": exp_p if isinstance(exp_p, int) else 0,
                "statusPoints": status_points(sp),
            }
            continue

        cid = scalar(sp.get("CharacterID", {}))
        if not isinstance(cid, str) or not cid:
            continue

        # Propriétaire : OwnerPlayerUId (ancien format) ou dernier OldOwnerPlayerUIds (1.0)
        owner = guid_str(sp.get("OwnerPlayerUId")) if "OwnerPlayerUId" in sp else None
        if not owner and "OldOwnerPlayerUIds" in sp:
            try:
                vals = scalar(sp["OldOwnerPlayerUIds"]).get("values", [])
                if vals:
                    owner = guid_str(vals[-1])
            except Exception:
                pass
        if not owner:
            owner = key_uid

        # Conteneur : "SlotId" (1.0) ou "SlotID" (ancien)
        slot = sp.get("SlotId") or sp.get("SlotID")
        cont = container_guid(slot) if slot else None
        pc = players_by_uid.get(owner) or {}
        location = "party" if cont and cont == pc.get("party") else (
            "palbox" if cont and cont == pc.get("palbox") else "base"
        )

        rec = pal_record(sp, guid_str(e["key"].get("InstanceId")), owner, location)
        if rec:
            pals.append(rec)

    return {
        "meta": {"world": os.path.basename(os.path.dirname(level_path)), "palCount": len(pals)},
        "players": [
            {"uid": uid, "name": pdata.get("name") or "Joueur",
             "palCount": sum(1 for p in pals if p["ownerUid"] == uid),
             "fastTravel": (players_by_uid.get(uid) or {}).get("fastTravel", []),
             "instanceId": pdata.get("instanceId"),
             "level": pdata.get("level"),
             "exp": pdata.get("exp"),
             "statusPoints": pdata.get("statusPoints", {}),
             "techPoint": (players_by_uid.get(uid) or {}).get("techPoint"),
             "bossTechPoint": (players_by_uid.get(uid) or {}).get("bossTechPoint"),
             "techUnlocked": (players_by_uid.get(uid) or {}).get("techUnlocked"),
             "progress": (players_by_uid.get(uid) or {}).get("progress"),
             "palboxId": (players_by_uid.get(uid) or {}).get("palbox")}
            for uid, pdata in players.items()
        ],
        "bases": bases,
        "pals": pals,
    }


def main():
    args = sys.argv[1:]
    gps = None
    if "--gps" in args:
        i = args.index("--gps")
        gps = args[i + 1] if i + 1 < len(args) else None
        del args[i:i + 2]
    if not args:
        sys.stderr.write("USAGE: python import_save.py <level.gvas> [players...] [--gps GlobalPalStorage.gvas]\n")
        sys.exit(2)
    out = extract(args[0], args[1:])
    # Boîte à Pals globale : facultative, ne fait jamais échouer l'import du monde
    if gps:
        try:
            out["globalBox"] = extract_global(gps)
        except Exception as e:
            out["globalBox"] = {"error": str(e)[:300]}
    # Écrit en UTF-8 brut (indépendant de l'encodage console Windows)
    sys.stdout.buffer.write(json.dumps(out, ensure_ascii=False).encode("utf-8"))


if __name__ == "__main__":
    main()
