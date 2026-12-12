#!/usr/bin/env python3
"""
Compilador de base de datos real de WoW Forever para el Optimizador Matemático V2:
- Extrae todas las misiones válidas para Mago Skyborne Alianza desde QuestPins.lua + QuestXP + QuestObjectives.lua
- Extrae todas las mazmorras, misiones Alianza, cadenas previas y loot de Mago desde ForeverDungeonJournal
- Consulta Wowhead Forever (dataEnv=16) para obtener el icono EXACTO de cada ítem/hechizo y descargarlo
- Genera el índice de misiones Lua (ClowQuestIndex.lua) para el bitset de ClowCompanion v1.8
"""

import concurrent.futures
import html as html_lib
import json
import os
import re
import urllib.request

WOW_ADDONS = "/Applications/World of Warcraft/_forever_/Interface/AddOns"
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
WEB_DATA = os.path.join(ROOT, "web", "src", "data")
ICONS_DIR = os.path.join(ROOT, "web", "public", "icons")
ADDON_LIVE = os.path.join(WOW_ADDONS, "ClowCompanion")
ADDON_REPO = os.path.join(ROOT, "addon", "ClowCompanion")

SKYBORNE_ALLIANCE_MASK = 4294967296  # 2^32
MAGE_CLASS_MASK = 128               # 2^7

ZONE_NAMES = {
    1411: "Durotar",
    1412: "Mulgore",
    1413: "The Barrens",
    1416: "Alterac Mountains",
    1417: "Arathi Highlands",
    1418: "Badlands",
    1419: "Blasted Lands",
    1420: "Tirisfal Glades",
    1421: "Silverpine Forest",
    1422: "Western Plaguelands",
    1423: "Eastern Plaguelands",
    1424: "Hillsbrad Foothills",
    1425: "The Hinterlands",
    1426: "Dun Morogh",
    1427: "Searing Gorge",
    1428: "Burning Steppes",
    1429: "Elwynn Forest",
    1430: "Deadwind Pass",
    1431: "Duskwood",
    1432: "Loch Modan",
    1433: "Redridge Mountains",
    1434: "Stranglethorn Vale",
    1435: "Swamp of Sorrows",
    1436: "Westfall",
    1437: "Wetlands",
    1438: "Teldrassil",
    1439: "Darkshore",
    1440: "Ashenvale",
    1441: "Thousand Needles",
    1442: "Stonetalon Mountains",
    1443: "Desolace",
    1444: "Feralas",
    1445: "Dustwallow Marsh",
    1446: "Tanaris",
    1447: "Azshara",
    1448: "Felwood",
    1449: "Un'Goro Crater",
    1450: "Moonglade",
    1451: "Silithus",
    1452: "Winterspring",
    1453: "Stormwind City",
    1454: "Orgrimmar",
    1455: "Ironforge",
    1456: "Thunder Bluff",
    1457: "Darnassus",
    1458: "Undercity",
    2482: "Mount Hyjal",
    2521: "Zephras Isle",
    2548: "Riverglades",
    2652: "Shen'dralas",
}

# Tabla oficial de XP requerida por nivel en Classic / Forever (Nv 1 -> 60)
LEVEL_XP_TABLE = {
    1: 400, 2: 900, 3: 1400, 4: 2100, 5: 2800, 6: 3600, 7: 4500, 8: 5400, 9: 6500, 10: 7600,
    11: 8800, 12: 10100, 13: 11400, 14: 12900, 15: 14400, 16: 16000, 17: 17700, 18: 19400, 19: 21300, 20: 23200,
    21: 25100, 22: 27100, 23: 29200, 24: 31300, 25: 33500, 26: 35800, 27: 38100, 28: 40500, 29: 42900, 30: 45400,
    31: 47900, 32: 50500, 33: 53100, 34: 55800, 35: 58500, 36: 61300, 37: 64100, 38: 67000, 39: 69900, 40: 72900,
    41: 75900, 42: 79000, 43: 82100, 44: 85300, 45: 88500, 46: 91800, 47: 95100, 48: 98500, 49: 101900, 50: 105400,
    51: 108900, 52: 112500, 53: 116100, 54: 119800, 55: 123500, 56: 127300, 57: 131100, 58: 135000, 59: 138900, 60: 1
}

# Estimación estándar si una quest custom muy nueva aún no tiene trace de XP
def estimate_xp(qlvl):
    qlvl = max(1, min(60, int(qlvl or 1)))
    if qlvl <= 5: return 40 + qlvl * 80
    if qlvl <= 15: return 450 + (qlvl - 5) * 65
    if qlvl <= 30: return 1100 + (qlvl - 15) * 100
    if qlvl <= 45: return 2600 + (qlvl - 30) * 130
    return 4550 + (qlvl - 45) * 180


def load_quest_xp():
    xp_map = {}
    for fname in ("xpDB-classic.lua", "xpDB-traces.lua"):
        path = os.path.join(WOW_ADDONS, "QuestieDB", "support", "Forever", "QuestXP", fname)
        with open(path, "r", encoding="utf-8", errors="replace") as f:
            txt = f.read()
        for m in re.finditer(r"\[(\d+)\]\s*=\s*\{\s*(\d+)\s*,\s*(\d+)\s*\}", txt):
            qid, qlvl, base_xp = int(m.group(1)), int(m.group(2)), int(m.group(3))
            xp_map[qid] = (qlvl, base_xp)
    return xp_map


def load_spanish_names():
    path = os.path.join(WOW_ADDONS, "OneForAll", "Locales", "Names_esES.lua")
    names = {}
    if os.path.exists(path):
        with open(path, "r", encoding="utf-8", errors="replace") as f:
            txt = f.read()
        for m in re.finditer(r'\["([^"]+)"\]\s*=\s*"([^"]+)"', txt):
            names[m.group(1)] = m.group(2)
    return names


def load_quest_objectives():
    path = os.path.join(WOW_ADDONS, "OneForAll", "Data", "QuestObjectives.lua")
    obj = {}
    with open(path, "r", encoding="utf-8", errors="replace") as f:
        txt = f.read()
    for m in re.finditer(r"\[(\d+)\]\s*=\s*\{\s*(\d+)\s*,\s*([0-9.]+)\s*,\s*([0-9.]+)\s*\}", txt):
        obj[int(m.group(1))] = (int(m.group(2)), float(m.group(3)), float(m.group(4)))
    return obj


def load_quest_chains_fdj():
    path = os.path.join(WOW_ADDONS, "ForeverDungeonJournal", "Data", "QuestChains.lua")
    with open(path, "r", encoding="utf-8", errors="replace") as f:
        txt = f.read()
    chains = {}
    for m in re.finditer(r"\[(\d+)\]\s*=\s*\{(.*?)\n\s{4}\}", txt, re.S):
        qid = int(m.group(1))
        steps = []
        for sm in re.finditer(r"id\s*=\s*(\d+)\s*,\s*name\s*=\s*\"([^\"]+)\"", m.group(2)):
            steps.append({"id": int(sm.group(1)), "name": sm.group(2)})
        if steps:
            chains[qid] = steps
    return chains


def clean_html_text(s):
    if not s:
        return ""
    s = re.sub(r"<!--.*?-->", "", s, flags=re.S)
    s = re.sub(r"<[^>]+>", "", s)
    return re.sub(r"\s+", " ", html_lib.unescape(s)).strip()


def parse_wowhead_tooltip(raw_html):
    """Extrae los stats estructurados de un tooltip de Wowhead Forever (sin HTML crudo)."""
    if not raw_html:
        return None
    tip = {}

    m_ilvl = re.search(r"Item Level\s*(?:<!--ilvl-->)?(\d+)", raw_html)
    if m_ilvl:
        tip["ilvl"] = int(m_ilvl.group(1))

    m_bind = re.search(r"(Binds when picked up|Binds when equipped|Binds when used)", raw_html)
    if m_bind:
        tip["bind"] = m_bind.group(1)

    m_armor = re.search(r"(?:<!--amr-->)(\d+\s+Armor)", raw_html)
    if m_armor:
        tip["armor"] = m_armor.group(1)

    m_dmg = re.search(r"(?:<!--dmg-->)([^<]+Damage)", raw_html)
    if m_dmg:
        tip["dmg"] = clean_html_text(m_dmg.group(1))

    m_spd = re.search(r"Speed\s*(?:<!--spd-->)([0-9.]+)", raw_html)
    if m_spd:
        tip["spd"] = f"Speed {m_spd.group(1)}"

    m_dps = re.search(r"(?:<!--dps-->)(\([^<]+\))", raw_html)
    if m_dps:
        tip["dps"] = clean_html_text(m_dps.group(1))

    # Primary & resistance stats (+X Intellect, +X Stamina, +X Spirit, +X Resistance, etc.)
    stats = []
    for m_st in re.finditer(r"<span><!--stat\d+-->([^<]+)</span>", raw_html):
        val = clean_html_text(m_st.group(1))
        if val and val not in stats:
            stats.append(val)
    for m_res in re.finditer(r"<br>(\+\d+\s+[A-Za-z]+\s+Resistance)", raw_html):
        val = clean_html_text(m_res.group(1))
        if val and val not in stats:
            stats.append(val)
    if stats:
        tip["stats"] = stats

    m_rlvl = re.search(r"Requires Level\s*(?:<!--rlvl-->)?(\d+)", raw_html)
    if m_rlvl:
        tip["reqLv"] = int(m_rlvl.group(1))

    # Efectos verdes (Equip:, Use:, Chance on hit:, Set:) respetando <span> anidados
    effects = []
    pos = 0
    while True:
        idx = raw_html.find('<span class="q2">', pos)
        if idx == -1:
            break
        start = idx + len('<span class="q2">')
        depth = 1
        cur = start
        while depth > 0 and cur < len(raw_html):
            next_open = raw_html.find("<span", cur)
            next_close = raw_html.find("</span>", cur)
            if next_close == -1:
                cur = len(raw_html)
                break
            if next_open != -1 and next_open < next_close:
                depth += 1
                cur = next_open + 5
            else:
                depth -= 1
                if depth == 0:
                    inner = raw_html[start:next_close]
                    txt = clean_html_text(inner)
                    if txt and any(txt.startswith(p) for p in ("Equip:", "Use:", "Chance on hit:", "Set:")):
                        if txt not in effects:
                            effects.append(txt)
                cur = next_close + 7
        pos = cur
    if effects:
        tip["effects"] = effects

    m_drop = re.search(r'whtt-droppedby">Dropped by:\s*([^<]+)</div>', raw_html)
    m_ch = re.search(r'whtt-dropchance">Drop Chance:\s*([^<]+)</div>', raw_html)
    if m_drop:
        who = clean_html_text(m_drop.group(1))
        ch = clean_html_text(m_ch.group(1)) if m_ch else ""
        tip["drop"] = f"{who} ({ch})" if ch else who

    return tip if tip else None


def fetch_wowhead_icon(kind, obj_id, envs=(16, 4, 1)):
    for env in envs:
        url = f"https://nether.wowhead.com/tooltip/{kind}/{obj_id}?dataEnv={env}&locale=0"
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "ClowSkyborneBuilder/2.0"})
            with urllib.request.urlopen(req, timeout=8) as resp:
                data = json.loads(resp.read().decode("utf-8"))
            icon = (data.get("icon") or "").lower().strip()
            if icon:
                tip = parse_wowhead_tooltip(data.get("tooltip", "")) if kind == "item" else None
                return icon, data.get("quality"), tip
        except Exception:
            continue
    return None, None, None


def download_icon_file(icon_name):
    if not icon_name:
        return False
    icon_name = icon_name.lower().strip()
    target = os.path.join(ICONS_DIR, f"{icon_name}.jpg")
    if os.path.exists(target) and os.path.getsize(target) > 100:
        return True
    url = f"https://wow.zamimg.com/images/wow/icons/large/{icon_name}.jpg"
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "ClowSkyborneBuilder/2.0"})
        with urllib.request.urlopen(req, timeout=8) as resp:
            data = resp.read()
        if len(data) > 100:
            with open(target, "wb") as f:
                f.write(data)
            return True
    except Exception:
        pass
    return False


def strip_nested_braces(text):
    """Elimina subtablas `{...}` anidadas para leer solo los campos de nivel superior de una quest Lua."""
    out = []
    depth = 0
    in_str = False
    esc = False
    for ch in text:
        if in_str:
            if depth == 0:
                out.append(ch)
            if esc:
                esc = False
            elif ch == "\\":
                esc = True
            elif ch == '"':
                in_str = False
            continue
        if ch == '"':
            in_str = True
            if depth == 0:
                out.append(ch)
        elif ch == "{":
            depth += 1
        elif ch == "}":
            depth = max(0, depth - 1)
        elif depth == 0:
            out.append(ch)
    return "".join(out)


def split_lua_array_blocks(text):
    """Divide elementos de nivel superior `{ ... }` dentro de una tabla Lua respetando anidamiento arbitrario."""
    blocks = []
    depth = 0
    start = None
    in_str = False
    esc = False
    for i, ch in enumerate(text):
        if in_str:
            if esc:
                esc = False
            elif ch == "\\":
                esc = True
            elif ch == '"':
                in_str = False
            continue
        if ch == '"':
            in_str = True
        elif ch == "{":
            if depth == 0:
                start = i
            depth += 1
        elif ch == "}":
            depth -= 1
            if depth == 0 and start is not None:
                blocks.append(text[start + 1 : i])
                start = None
    return blocks


def load_fdj_spanish_locales():
    """Carga nombres/ubicaciones de mazmorras y misiones de DG en español desde ForeverDungeonJournal."""
    dg_es = {}      # english_dungeon_name -> { name, location }
    quest_es = {}   # questID -> { name, pickup, objective }

    loc_dir = os.path.join(WOW_ADDONS, "ForeverDungeonJournal", "Localization")

    # 1. Content_esES.lua
    p_es = os.path.join(loc_dir, "Content_esES.lua")
    if os.path.exists(p_es):
        txt = open(p_es, "r", encoding="utf-8", errors="replace").read()
        for m in re.finditer(r'\["([^"]+)"\]\s*=\s*\{([^{}]*)\}', txt):
            key, body = m.group(1), m.group(2)
            nm = re.search(r'\["name"\]\s*=\s*"([^"]+)"', body)
            lc = re.search(r'\["location"\]\s*=\s*"([^"]+)"', body)
            if nm or lc:
                dg_es.setdefault(key, {})
                if nm: dg_es[key]["name"] = nm.group(1)
                if lc: dg_es[key]["location"] = lc.group(1)
        for m in re.finditer(r'\[(\d+)\]\s*=\s*\{([^{}]*)\}', txt):
            qid, body = int(m.group(1)), m.group(2)
            nm = re.search(r'(?:\["name"\]|name)\s*=\s*"([^"]+)"', body)
            pk = re.search(r'(?:\["pickup"\]|pickup)\s*=\s*"([^"]+)"', body)
            ob = re.search(r'(?:\["objective"\]|objective)\s*=\s*"([^"]+)"', body)
            if nm or pk or ob:
                q = quest_es.setdefault(qid, {})
                if nm: q["name"] = nm.group(1)
                if pk: q["pickup"] = pk.group(1)
                if ob: q["objective"] = ob.group(1)

    # 2. Content_Verified.lua (solo bloque esES)
    p_ver = os.path.join(loc_dir, "Content_Verified.lua")
    if os.path.exists(p_ver):
        txt = open(p_ver, "r", encoding="utf-8", errors="replace").read()
        start = txt.find("FDJ.ContentLocales.esES")
        if start != -1:
            end = txt.find("FDJ.ContentLocales.", start + 40)
            es_chunk = txt[start:end] if end != -1 else txt[start:]
            for m in re.finditer(r'\[(\d+)\]\s*=\s*\{([^{}]*)\}', es_chunk):
                qid, body = int(m.group(1)), m.group(2)
                nm = re.search(r'name\s*=\s*"([^"]+)"', body)
                pk = re.search(r'pickup\s*=\s*"([^"]+)"', body)
                ob = re.search(r'objective\s*=\s*"([^"]+)"', body)
                if nm or pk or ob:
                    q = quest_es.setdefault(qid, {})
                    if nm and "name" not in q: q["name"] = nm.group(1)
                    if pk and "pickup" not in q: q["pickup"] = pk.group(1)
                    if ob and "objective" not in q: q["objective"] = ob.group(1)

    # 3. Content_NewDungeons.lua (bloques *.esES = { ... })
    p_new = os.path.join(loc_dir, "Content_NewDungeons.lua")
    if os.path.exists(p_new):
        txt = open(p_new, "r", encoding="utf-8", errors="replace").read()
        for m in re.finditer(r'\b[A-Z0-9_]+\.esES\s*=\s*\{', txt):
            sub_blocks = split_lua_array_blocks(txt[m.end() - 1 :])
            if not sub_blocks:
                continue
            es_chunk = sub_blocks[0]
            for dm in re.finditer(r'\["([^"]+)"\]\s*=\s*\{([^{}]*)\}', es_chunk):
                key, body = dm.group(1), dm.group(2)
                nm = re.search(r'name\s*=\s*"([^"]+)"', body)
                lc = re.search(r'location\s*=\s*"([^"]+)"', body)
                if nm or lc:
                    dg_es.setdefault(key, {})
                    if nm: dg_es[key]["name"] = nm.group(1)
                    if lc: dg_es[key]["location"] = lc.group(1)
            for qm in re.finditer(r'\[(\d+)\]\s*=\s*\{([^{}]*)\}', es_chunk):
                qid, body = int(qm.group(1)), qm.group(2)
                nm = re.search(r'name\s*=\s*"([^"]+)"', body)
                pk = re.search(r'pickup\s*=\s*"([^"]+)"', body)
                ob = re.search(r'objective\s*=\s*"([^"]+)"', body)
                if nm or pk or ob:
                    q = quest_es.setdefault(qid, {})
                    if nm: q["name"] = nm.group(1)
                    if pk: q["pickup"] = pk.group(1)
                    if ob: q["objective"] = ob.group(1)

    return dg_es, quest_es


def load_all_pickup_pins():
    """Indexa zona, NPC y coordenadas (x, y) de recogida de cualquier misión Alianza/Neutral en QuestPins.lua."""
    path = os.path.join(WOW_ADDONS, "OneForAll", "Data", "QuestPins.lua")
    pins = {}
    with open(path, "r", encoding="utf-8", errors="replace") as f:
        txt = f.read()
    for z_str, body in re.findall(r"\[(\d+)\]\s*=\s*\[\[(.*?)\]\]", txt, re.S):
        z = int(z_str)
        zname = ZONE_NAMES.get(z)
        if not zname:
            continue
        cur_giver = None
        for line in body.splitlines():
            line = line.strip()
            if not line or line.startswith("~") or line.startswith("?"):
                continue
            if line.startswith("!"):
                parts = line[1:].split(",", 2)
                if len(parts) == 3:
                    cur_giver = (round(float(parts[0]), 1), round(float(parts[1]), 1), parts[2])
                continue
            if "|" not in line or not cur_giver:
                continue
            parts = line.split("|")
            if len(parts) < 6 or not parts[0].isdigit():
                continue
            qid = int(parts[0])
            side = parts[4]
            if side == "H":
                continue
            if qid not in pins:
                pins[qid] = {"zone": zname, "npc": cur_giver[2], "x": cur_giver[0], "y": cur_giver[1]}
    return pins


def is_inside_dungeon_pickup(pickup, note=""):
    txt = f"{pickup or ''} {note or ''}".lower()
    if not txt.strip():
        return False
    if "outside" in txt or "before entering" in txt:
        return False
    return bool(re.search(
        r"\binside\b|in the dungeon|drops? from|dropped by|from boss|auto[- ]?accept|escort inside|cell in |tablet inside|object inside|in the instance",
        txt,
    ))


def parse_dungeons_fdj(xp_map, chains_map, pin_lookup):
    path = os.path.join(WOW_ADDONS, "ForeverDungeonJournal", "Data", "Dungeons.lua")
    with open(path, "r", encoding="utf-8", errors="replace") as f:
        txt = f.read()

    pattern = re.compile(r'^(?:DB|FDJ\.DB|\s{4})\[(?:"([^"]+)")\]\s*=\s*\{', re.M)
    matches = list(pattern.finditer(txt))

    CUSTOM_SET = {
        "Hall of Thanes", "Ruins of Lordaeron", "Excavation Site: Wetlands",
        "City of Dalaran", "The Drowned City", "Krol'dok Stronghold",
        "Alcaz Prison", "Blackmaw Hold", "Shaper's Terrace"
    }

    dungeons = []
    dungeon_quest_map = {}

    for idx, m in enumerate(matches):
        dname = m.group(1)
        start = m.start()
        end = matches[idx + 1].start() if idx + 1 < len(matches) else len(txt)
        block = txt[start:end]

        lvl_m = re.search(r'level\s*=\s*"(\d+)\s*-\s*(\d+)"', block)
        if not lvl_m:
            continue
        min_lv, max_lv = int(lvl_m.group(1)), int(lvl_m.group(2))
        loc_m = re.search(r'location\s*=\s*"([^"]+)"', block)
        icon_m = re.search(r'icon\s*=\s*"([^"]+)"', block)
        raw_icon = icon_m.group(1) if icon_m else "Interface\\Icons\\INV_Misc_Key_03"
        icon_name = raw_icon.replace("\\\\", "\\").split("\\")[-1].lower()

        # Extraer el bloque exacto de quests = { ... } con parser de llaves
        q_start = block.find("quests =")
        quests = []
        seen_qids = set()
        if q_start != -1:
            brace_open = block.find("{", q_start)
            q_array_list = split_lua_array_blocks(block[brace_open:])
            q_inner = q_array_list[0] if q_array_list else ""
            for qtxt in split_lua_array_blocks(q_inner):
                top = strip_nested_braces(qtxt)
                id_m = re.search(r"(?<!\w)id\s*=\s*(\d+)", top)
                name_m = re.search(r'(?<!\w)name\s*=\s*"([^"]+)"', top)
                if not id_m or not name_m:
                    continue
                qid = int(id_m.group(1))
                if qid in seen_qids:
                    continue
                fac_m = re.search(r'faction\s*=\s*"([^"]+)"', top)
                fac = fac_m.group(1) if fac_m else "Both"
                if fac == "Horde":
                    continue
                note_m = re.search(r'note\s*=\s*"([^"]+)"', top)
                note = note_m.group(1) if note_m else ""
                if any(k in note.lower() for k in ("paladin class quest", "warlock class quest", "druid class quest", "warrior class quest", "shaman class quest")):
                    continue
                pickup_m = re.search(r'pickup\s*=\s*"([^"]+)"', top)
                pickup = pickup_m.group(1) if pickup_m else ""
                if any(k in pickup.lower() for k in ("paladin trainer", "warlock trainer", "druid trainer", "shaman trainer")):
                    continue

                qlvl_m = re.search(r"(?<!\w)level\s*=\s*(\d+)", top)
                req_m = re.search(r"(?<!\w)requires\s*=\s*(\d+)", top)
                fb_xp_m = re.search(r"liveXPFallback\s*=\s*(\d+)", top)

                xp_entry = xp_map.get(qid)
                qlvl = xp_entry[0] if xp_entry else (int(qlvl_m.group(1)) if qlvl_m else min_lv + 2)
                base_xp = xp_entry[1] if xp_entry else (int(fb_xp_m.group(1)) if fb_xp_m else estimate_xp(qlvl))
                req_lv = int(req_m.group(1)) if req_m else max(1, min_lv - 2)

                prereqs = []
                for pr in chains_map.get(qid, []):
                    p_pin = pin_lookup.get(pr["id"])
                    step = {"id": pr["id"], "name": pr["name"]}
                    if p_pin:
                        step["zone"] = p_pin["zone"]
                        step["npc"] = p_pin["npc"]
                        step["x"] = p_pin["x"]
                        step["y"] = p_pin["y"]
                    prereqs.append(step)

                q_en_name = name_m.group(1)
                q_pin = pin_lookup.get(qid)
                inside_flag = is_inside_dungeon_pickup(pickup, note)

                seen_qids.add(qid)
                q_obj = {
                    "id": qid,
                    "name": q_en_name,
                    "lv": qlvl,
                    "rl": req_lv,
                    "xp": base_xp,
                    "pickup": pickup,
                    "inside": inside_flag or None,
                    "prereqs": prereqs,
                }
                if q_pin and not inside_flag:
                    q_obj["zone"] = q_pin["zone"]
                    q_obj["npc"] = q_pin["npc"]
                    q_obj["x"] = q_pin["x"]
                    q_obj["y"] = q_pin["y"]
                quests.append(q_obj)
                dungeon_quest_map[qid] = dname

        # Omitir mazmorras sin ninguna quest Alianza/Neutral (excepto Shaper's Terrace)
        if not quests and dname != "Shaper's Terrace":
            continue

        # Loot de Mago (priorizando Wands, Staves, Daggers, Cloth, Trinkets, Off-hand sin escudos)
        loot_part = block.split("bosses =")[1] if "bosses =" in block else ""
        raw_loot = re.findall(r'\{(\d+),\s*"([^"]+)",\s*"([^"]+)",\s*(\d)\}', loot_part)
        mage_loot = []
        seen_items = set()
        for item_id_s, item_name, slot, qual_s in raw_loot:
            item_id = int(item_id_s)
            qual = int(qual_s)
            if item_id in seen_items or qual < 2:
                continue
            if "Recipe" in slot or "Shield" in slot or "Plate" in slot or "Mail" in slot or "Leather" in slot:
                continue
            if any(k in slot for k in ("Wand", "Staff", "Cloth", "Off Hand", "Finger", "Neck", "Trinket", "Dagger")):
                priority = 0 if "Wand" in slot else (1 if "Staff" in slot else (2 if "Chest, Cloth" in slot or "Head, Cloth" in slot else 3))
                seen_items.add(item_id)
                mage_loot.append({
                    "id": item_id,
                    "name": item_name,
                    "slot": slot,
                    "quality": qual,
                    "priority": priority,
                })
        mage_loot.sort(key=lambda x: (x["priority"], -x["quality"]))
        mage_loot = mage_loot[:4]  # Top 4 piezas de Mago por mazmorra

        slug = re.sub(r"[^a-z0-9]+", "-", dname.lower()).strip("-")
        dungeons.append({
            "id": slug,
            "name": dname,
            "minLevel": min_lv,
            "maxLevel": max_lv,
            "location": loc_m.group(1) if loc_m else "",
            "icon": icon_name,
            "isCustom": dname in CUSTOM_SET,
            "quests": [{k: v for k, v in q.items() if v is not None} for q in quests],
            "loot": mage_loot,
        })

    dungeons.sort(key=lambda d: (d["minLevel"], d["maxLevel"], d["name"]))
    return dungeons, dungeon_quest_map


def parse_alliance_skyborne_quests(xp_map, es_names, obj_map, dungeon_quest_map):
    path = os.path.join(WOW_ADDONS, "OneForAll", "Data", "QuestPins.lua")
    with open(path, "r", encoding="utf-8", errors="replace") as f:
        txt = f.read()

    # Primero recolectamos todos los turn-ins (?x,y,ids,name)
    turnins = {}
    zones = re.findall(r"\[(\d+)\]\s*=\s*\[\[(.*?)\]\]", txt, re.S)
    for z_str, body in zones:
        z = int(z_str)
        for line in body.splitlines():
            line = line.strip()
            if line.startswith("?"):
                # ?x,y,id1/id2,NPC Name
                parts = line[1:].split(",", 3)
                if len(parts) == 4:
                    tx, ty, ids_s, tname = float(parts[0]), float(parts[1]), parts[2], parts[3]
                    for qid_s in ids_s.split("/"):
                        if qid_s.isdigit():
                            qid = int(qid_s)
                            if qid not in turnins:
                                turnins[qid] = (z, round(tx, 1), round(ty, 1), tname)

    quests_by_id = {}
    for z_str, body in zones:
        z = int(z_str)
        if z not in ZONE_NAMES:
            continue
        cur_giver = None
        for line in body.splitlines():
            line = line.strip()
            if not line or line.startswith("~") or line.startswith("?"):
                continue
            if line.startswith("!"):
                parts = line[1:].split(",", 2)
                if len(parts) == 3:
                    cur_giver = (round(float(parts[0]), 1), round(float(parts[1]), 1), parts[2])
                continue
            if "|" not in line or not cur_giver:
                continue

            parts = line.split("|")
            if len(parts) < 12:
                continue
            qid_s, qlvl_s, reqlvl_s, maxlvl_s, side, racemask_s, classmask_s, pre_one_s, pre_all_s, excl_s, bc_s, qname = (
                parts[0], parts[1], parts[2], parts[3], parts[4], parts[5],
                parts[6], parts[7], parts[8], parts[9], parts[10], "|".join(parts[11:])
            )
            if not qid_s.isdigit():
                continue
            qid = int(qid_s)
            if side == "H":
                continue

            # Filtro exacto de raza Skyborne Alianza
            if racemask_s.isdigit() and int(racemask_s) > 0:
                if (int(racemask_s) & SKYBORNE_ALLIANCE_MASK) == 0:
                    continue

            # Filtro exacto de clase Mago
            if classmask_s.isdigit() and int(classmask_s) > 0:
                if (int(classmask_s) & MAGE_CLASS_MASK) == 0:
                    continue

            qlvl_pin = int(qlvl_s) if qlvl_s.isdigit() else 1
            if qlvl_pin >= 61 or qlvl_pin <= 0:
                # Filtrar eventos/placeholder lvl 99 o 0
                if qlvl_pin >= 65:
                    continue

            xp_entry = xp_map.get(qid)
            if xp_entry:
                qlvl = xp_entry[0]
                base_xp = xp_entry[1]
                est = 0
            else:
                qlvl = max(1, min(60, qlvl_pin))
                base_xp = estimate_xp(qlvl)
                est = 1

            # Omitir misiones repetibles de 0 XP o de profesiones sin XP de leveo
            if base_xp <= 0:
                continue

            req_lv = int(reqlvl_s) if reqlvl_s.isdigit() else max(1, qlvl - 5)

            def parse_ids(s):
                return [int(x) for x in s.split("/") if x.isdigit()]

            entry = {
                "id": qid,
                "n": qname,
                "lv": qlvl,
                "rl": req_lv,
                "xp": base_xp,
                "est": est,
                "m": z,
                "x": cur_giver[0],
                "y": cur_giver[1],
                "g": cur_giver[2],
            }
            if qid in turnins:
                tm, tx, ty, tname = turnins[qid]
                entry["tm"] = tm
                entry["tx"] = tx
                entry["ty"] = ty
                entry["t"] = tname
            if qid in obj_map:
                om, ox, oy = obj_map[qid]
                entry["om"] = om
                entry["ox"] = round(ox, 1)
                entry["oy"] = round(oy, 1)
            po = parse_ids(pre_one_s)
            pa = parse_ids(pre_all_s)
            ex = parse_ids(excl_s)
            bc = parse_ids(bc_s)
            if po: entry["po"] = po
            if pa: entry["pa"] = pa
            if ex: entry["ex"] = ex
            if bc: entry["bc"] = bc
            if qid in dungeon_quest_map:
                entry["dg"] = dungeon_quest_map[qid]

            # Evitar duplicados prefiriendo el primero encontrado
            if qid not in quests_by_id:
                quests_by_id[qid] = entry

    # Limpiar claves None
    cleaned = []
    for qid in sorted(quests_by_id.keys()):
        q = {k: v for k, v in quests_by_id[qid].items() if v is not None}
        cleaned.append(q)
    return cleaned


def resolve_all_verified_icons(dungeons):
    # Lista de ítems y hechizos fijos a verificar por ID real (textos nativos en inglés)
    verified_spells = [
        {"key": "blink",     "id": 1953,    "name": "Blink",               "level": 20, "type": "Mobility",        "note": "Instant escape and nonstop questing speed."},
        {"key": "blizzard",  "id": 10,      "name": "Blizzard",            "level": 20, "type": "Frost AoE",       "note": "Control entire pulls with Improved Blizzard."},
        {"key": "evocation", "id": 12051,   "name": "Evocation",           "level": 20, "type": "Mana",            "note": "Restores nearly full mana in seconds."},
        {"key": "tp_sw",     "id": 3561,    "name": "Teleport: Stormwind", "level": 20, "type": "Travel",          "note": "Instant teleport to Stormwind (requires Rune)."},
        {"key": "tp_if",     "id": 3562,    "name": "Teleport: Ironforge", "level": 20, "type": "Travel",          "note": "Instant teleport to Ironforge (requires Rune)."},
        {"key": "cone",      "id": 120,     "name": "Cone of Cold",        "level": 26, "type": "Control / Burst", "note": "Slows and finishes frozen targets."},
        {"key": "icelance",  "id": 30455,   "name": "Ice Lance",           "level": 28, "type": "Frost Combo",     "note": "Instant nuke with bonus damage vs frozen mobs."},
        {"key": "tp_dar",    "id": 3565,    "name": "Teleport: Darnassus", "level": 30, "type": "Kalimdor Travel", "note": "Fast gateway to Kalimdor (BFD, Desolace, Felwood)."},
        {"key": "frostfire", "id": 401502,  "name": "Frostfire Bolt",      "level": 40, "type": "Forever Nuke",    "note": "Trainable in WoW Forever at Level 40."},
        {"key": "pt_sw",     "id": 10059,   "name": "Portal: Stormwind",   "level": 40, "type": "Group",           "note": "Party portal after finishing a dungeon run."},
        {"key": "icebar",    "id": 11426,   "name": "Ice Barrier",         "level": 40, "type": "Survival",        "note": "Core Frost shield that prevents spell pushback."},
        {"key": "tp_dal",    "id": 53140,   "name": "Teleport: Dalaran",   "level": 50, "type": "Forever Travel",  "note": "Direct teleport to Dalaran (Alterac Mountains)."},
    ]

    # Recolectar todos los itemIDs de loot de mazmorras + Cozy Sleeping Bag (211527)
    item_ids = {211527}
    for d in dungeons:
        for l in d["loot"]:
            item_ids.add(l["id"])

    spell_icon_cache = {}
    item_icon_cache = {}

    def work_spell(sp):
        icon, _, _ = fetch_wowhead_icon("spell", sp["id"], envs=(16, 4, 1))
        return sp["key"], icon

    def work_item(iid):
        icon, qual, tip = fetch_wowhead_icon("item", iid, envs=(16, 4, 1))
        return iid, icon, qual, tip

    print(f"Verificando iconos y stats reales de {len(verified_spells)} hechizos y {len(item_ids)} ítems en Wowhead Forever (dataEnv=16)...")
    with concurrent.futures.ThreadPoolExecutor(max_workers=12) as pool:
        for key, icon in pool.map(work_spell, verified_spells):
            spell_icon_cache[key] = icon or "spell_arcane_arcane01"
        for iid, icon, qual, tip in pool.map(work_item, sorted(item_ids)):
            item_icon_cache[iid] = (icon or "inv_misc_questionmark", qual, tip)

    # Descargar todos los iconos necesarios (hechizos + ítems + iconos de mazmorra)
    all_icons = set(spell_icon_cache.values()) | {v[0] for v in item_icon_cache.values()} | {d["icon"] for d in dungeons}
    all_icons.update({"spell_fire_fire", "inv_wand_07", "classicon_mage", "spell_arcane_arcane04", "inv_misc_map_01"})

    with concurrent.futures.ThreadPoolExecutor(max_workers=12) as pool:
        results = list(pool.map(download_icon_file, sorted(all_icons)))
    ok_count = sum(1 for r in results if r)
    print(f"Iconos verificados y descargados: {ok_count}/{len(all_icons)}")

    # Aplicar iconos verificados y stats reales a hechizos y loot
    for sp in verified_spells:
        sp["icon"] = spell_icon_cache[sp["key"]]

    for d in dungeons:
        for l in d["loot"]:
            icon, qual, tip = item_icon_cache.get(l["id"], ("inv_misc_questionmark", l["quality"], None))
            l["icon"] = icon
            if qual:
                l["quality"] = qual
            if tip:
                l["tip"] = tip
            l.pop("priority", None)

    cozy_icon = item_icon_cache[211527][0]
    special_chains = [
        {
            "id": "camping",
            "name": "Camping 101 (Rest & Campfire)",
            "minLevel": 6,
            "icon": "spell_fire_fire",
            "reward": "Camping Skill",
            "steps": [{"questId": 96646, "label": "Camping 101: Cooking — Raan Wildwind (Zephras Isle 41.7, 44.8)"}],
        },
        {
            "id": "sleeping-bag",
            "name": "Cozy Sleeping Bag (+3% XP & Rested)",
            "minLevel": 14,
            "icon": cozy_icon,
            "quality": 3,
            "reward": "Cozy Sleeping Bag + Student Fodder",
            "steps": [
                {"questId": 79008, "label": "1. ... and that note you found — Alexston Farmstead, Westfall (37.3, 50.6)"},
                {"questId": 79192, "label": "2. Stepping Stones — Burned-Out Remains south of Camp Taurajo, The Barrens (46.4, 73.8)"},
                {"questId": 79980, "label": "3. Scramble — Abandoned Camp, Stonetalon Mountains (40.8, 52.6)"},
                {"questId": 79974, "label": "4. Wet Job — Mound of Dirt north of camp, Stonetalon Mountains (39.6, 49.9)"},
                {"questId": 79975, "label": "5. Eagle's Fist — Figurine on Stonewrought Dam, Loch Modan (49.4, 12.9)"},
                {"questId": 79976, "label": "6. This Must Be The Place — Bag atop Thoradin's Wall, Hillsbrad Foothills (85.7, 52.2)"},
            ],
        },
        {
            "id": "mage-wand",
            "name": "Mage Class Chain: Mage's Wand",
            "minLevel": 30,
            "icon": "inv_wand_07",
            "reward": "Mage Class Wand / Gear",
            "steps": [
                {"questId": 1951, "label": "1. Rituals of Power — Magus Tirth, Thousand Needles (78.3, 75.7)"},
                {"questId": 1952, "label": "2. Mage's Wand — Tabetha, Dustwallow Marsh (46.1, 57.1)"},
            ],
        },
    ]
    return verified_spells, special_chains


def write_lua_quest_index(quest_ids):
    """Genera ClowQuestIndex.lua con la lista ordenada exacta de IDs para el bitset."""
    lines = [
        "-- Generado automáticamente por scripts/build-quest-db.py (NO editar a mano)",
        "-- Lista ordenada exacta de misiones Alianza Skyborne Mago para bitset compacto",
        "local _, ns = ...",
        "ns.QUEST_INDEX = {",
    ]
    row = []
    for qid in quest_ids:
        row.append(str(qid))
        if len(row) == 20:
            lines.append("    " + ", ".join(row) + ",")
            row = []
    if row:
        lines.append("    " + ", ".join(row) + ",")
    lines.append("}")
    content = "\n".join(lines) + "\n"

    for folder in (ADDON_LIVE, ADDON_REPO):
        os.makedirs(folder, exist_ok=True)
        with open(os.path.join(folder, "ClowQuestIndex.lua"), "w", encoding="utf-8") as f:
            f.write(content)


def main():
    os.makedirs(WEB_DATA, exist_ok=True)
    os.makedirs(ICONS_DIR, exist_ok=True)

    xp_map = load_quest_xp()
    es_names = load_spanish_names()
    obj_map = load_quest_objectives()
    chains_map = load_quest_chains_fdj()
    pin_lookup = load_all_pickup_pins()
    dungeons, dungeon_quest_map = parse_dungeons_fdj(xp_map, chains_map, pin_lookup)
    quests = parse_alliance_skyborne_quests(xp_map, es_names, obj_map, dungeon_quest_map)

    # Asegurar que todas las quests de mazmorra y prereqs de FDJ + Special Chains existan en el índice de bitset
    all_index_ids = {q["id"] for q in quests}
    for d in dungeons:
        for dq in d["quests"]:
            all_index_ids.add(dq["id"])
            for pr in dq.get("prereqs", []):
                all_index_ids.add(pr["id"])
    for extra in (96646, 79008, 79192, 79980, 79974, 79975, 79976, 1951, 1952):
        all_index_ids.add(extra)

    quest_index = sorted(all_index_ids)
    verified_spells, special_chains = resolve_all_verified_icons(dungeons)

    # Escribir JSONs compactos para la web
    with open(os.path.join(WEB_DATA, "quests-skyborne.json"), "w", encoding="utf-8") as f:
        json.dump({
            "zones": ZONE_NAMES,
            "levelXp": LEVEL_XP_TABLE,
            "questIndex": quest_index,
            "quests": quests,
        }, f, ensure_ascii=False, separators=(",", ":"))

    with open(os.path.join(WEB_DATA, "dungeons-fdj.json"), "w", encoding="utf-8") as f:
        json.dump({
            "dungeons": dungeons,
            "spells": verified_spells,
            "specialChains": special_chains,
        }, f, ensure_ascii=False, separators=(",", ":"))

    write_lua_quest_index(quest_index)

    print(f"DB compilada OK:")
    print(f"  - Quests Skyborne Alianza Mago: {len(quests)}")
    print(f"  - Índice total de bitset: {len(quest_index)} IDs (~{(len(quest_index)+7)//8} bytes)")
    print(f"  - Mazmorras FDJ Alianza: {len(dungeons)}")


if __name__ == "__main__":
    main()
