#!/usr/bin/env python3
"""
Sincronizador ligero para macOS: vigila ClowCompanion.lua en SavedVariables
y sube el estado actualizado de tus personajes a Cloudflare KV.
"""

import glob
import json
import os
import re
import sys
import time
import urllib.request

CONFIG_PATH = os.path.expanduser("~/.clow-skyborne-sync.json")
WTF_GLOB = "/Applications/World of Warcraft/_forever_/WTF/Account/*/91/*/SavedVariables/ClowCompanion.lua"


def load_config():
    if not os.path.exists(CONFIG_PATH):
        raise RuntimeError(f"Falta configuración en {CONFIG_PATH}")
    with open(CONFIG_PATH, "r", encoding="utf-8") as f:
        return json.load(f)


def extract_active_titles(txt):
    """Extrae los títulos localizados (español) de las misiones activas guardadas por ClowCompanion."""
    titles = {}
    unesc_map = {"n": "\n", "r": "\r", "t": "\t", '"': '"', "\\": "\\"}
    for block in re.findall(r'\{[^{}]*\["questID"\][^{}]*\}', txt):
        m_id = re.search(r'\["questID"\]\s*=\s*(\d+)', block)
        m_t = re.search(r'\["title"\]\s*=\s*"((?:[^"\\]|\\.)*)"', block)
        if m_id and m_t:
            titles[m_id.group(1)] = re.sub(r"\\(.)", lambda x: unesc_map.get(x.group(1), x.group(1)), m_t.group(1))
    return titles


def parse_clow_lua(path):
    with open(path, "r", encoding="utf-8", errors="replace") as f:
        txt = f.read()

    active_titles = extract_active_titles(txt)

    # Si v1.7.0+ ya generó data.guide.json, usarlo directo (preservando UTF-8 español)
    m_json = re.search(r'\["guide"\]\s*=\s*\{.*?\["json"\]\s*=\s*"((?:[^"\\]|\\.)*)"', txt, re.S)
    if m_json:
        unesc_map = {"n": "\n", "r": "\r", "t": "\t", '"': '"', "\\": "\\"}
        raw_json = re.sub(r"\\(.)", lambda m: unesc_map.get(m.group(1), m.group(1)), m_json.group(1))
        payload = json.loads(raw_json)
        if active_titles:
            payload["qt"] = active_titles
        return payload

    # Fallback compatible con v1.6.1
    def grab_str(key, default=""):
        m = re.search(rf'\["{key}"\]\s*=\s*"([^"]*)"', txt)
        return m.group(1) if m else default

    def grab_num(key, default=0):
        m = re.search(rf'\["{key}"\]\s*=\s*([0-9.]+)', txt)
        if not m:
            return default
        val = m.group(1)
        return float(val) if "." in val else int(val)

    name = grab_str("name", os.path.basename(os.path.dirname(os.path.dirname(path))).split("-")[0])
    full_name = grab_str("fullName", name)
    race = grab_str("race", "")
    cls = grab_str("class", "")
    faction = grab_str("faction", "Alliance")
    lv = int(grab_num("level", 1))
    xp_pct = grab_num("percent", 0)
    gold = int(grab_num("gold", 0))
    map_id = int(grab_num("mapID", 0))
    zone = grab_str("zone", "")
    sub_zone = grab_str("subZone", "")
    coord_x = grab_num("coordX", 0)
    coord_y = grab_num("coordY", 0)
    epoch = int(grab_num("epoch", int(time.time())))

    active_quests = [int(q) for q in re.findall(r'\["questID"\]\s*=\s*(\d+)', txt)]
    sync_key = re.sub(r"[^a-z0-9]", "", name.lower()) or "albureos"

    return {
        "v": 1,
        "k": sync_key,
        "n": full_name,
        "r": race,
        "c": cls,
        "f": faction,
        "lv": lv,
        "xp": xp_pct,
        "g": gold,
        "m": map_id,
        "z": zone,
        "sz": sub_zone,
        "x": coord_x,
        "y": coord_y,
        "t": epoch,
        "ley": False,
        "q": active_quests,
        "d": [],
        "s": [],
    }


def upload_payload(cfg, payload):
    data = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(
        cfg["endpoint"],
        data=data,
        method="POST",
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {cfg['token']}",
            "User-Agent": "ClowSkyborneSync/1.0",
        },
    )
    with urllib.request.urlopen(req, timeout=15) as resp:
        return json.loads(resp.read().decode("utf-8"))


def sync_once(cfg, target_filter=None):
    for path in sorted(glob.glob(WTF_GLOB)):
        if target_filter and target_filter.lower() not in path.lower():
            continue
        payload = parse_clow_lua(path)
        # Subimos personajes Alianza/Skyborne o el especificado (ej. Albureos)
        if payload.get("c") == "MAGE" and payload.get("f") == "Alliance":
            res = upload_payload(cfg, payload)
            print(f"[sync] {payload['n']} (Nv {payload['lv']}) -> {res}", flush=True)


def watch_loop():
    cfg = load_config()
    seen_mtimes = {}
    # Subida inicial de todos los magos Alianza detectados
    for path in glob.glob(WTF_GLOB):
        try:
            seen_mtimes[path] = os.path.getmtime(path)
            payload = parse_clow_lua(path)
            if payload.get("c") == "MAGE" and payload.get("f") == "Alliance":
                res = upload_payload(cfg, payload)
                print(f"[inicio] {payload['n']} (Nv {payload['lv']}) -> {res}", flush=True)
        except Exception as exc:
            print(f"[warn] {path}: {exc}", flush=True)

    while True:
        time.sleep(2.5)
        for path in glob.glob(WTF_GLOB):
            try:
                mtime = os.path.getmtime(path)
                if seen_mtimes.get(path) != mtime:
                    seen_mtimes[path] = mtime
                    time.sleep(0.3)  # esperar fin de escritura de WoW
                    payload = parse_clow_lua(path)
                    if payload.get("c") == "MAGE" and payload.get("f") == "Alliance":
                        cfg = load_config()
                        res = upload_payload(cfg, payload)
                        print(f"[cambio] {payload['n']} (Nv {payload['lv']}) -> {res}", flush=True)
            except Exception as exc:
                print(f"[error] {path}: {exc}", flush=True)


if __name__ == "__main__":
    if "--once" in sys.argv:
        sync_once(load_config())
    else:
        watch_loop()
