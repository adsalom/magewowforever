-- =========================================================================
-- ClowCompanion v1.8.0: Organizador y Exportador Matemático para Clow
-- Sin acciones automáticas: solo organiza y exporta tu estado para análisis.
-- =========================================================================

local ADDON_NAME, ns = ...
local Clow = CreateFrame("Frame", "ClowCompanionFrame")

-- Inicialización de SavedVariables
ClowGlobalData = ClowGlobalData or {}
ClowCharacterData = ClowCharacterData or {}

local function SafeTrim(str)
    if not str then return "" end
    return (str:gsub("^%s*(.-)%s*$", "%1"))
end

if not string.trim then
    string.trim = SafeTrim
end

-- En WoW Forever (Interface 16001) GetItemInfo/GetItemInfoInstant viven en C_Item
local function SafeGetItemInfo(item)
    local fn = (C_Item and C_Item.GetItemInfo) or _G.GetItemInfo
    if fn and item then
        return fn(item)
    end
end

local function SafeGetItemInfoInstant(item)
    local fn = (C_Item and C_Item.GetItemInfoInstant) or _G.GetItemInfoInstant
    if fn and item then
        return fn(item)
    end
end

local DURABILITY_SLOTS = {
    [1] = "Cabeza",
    [3] = "Hombros",
    [5] = "Pecho",
    [6] = "Cinturón",
    [7] = "Piernas",
    [8] = "Pies",
    [9] = "Muñecas",
    [10] = "Manos",
    [16] = "Mano Derecha",
    [17] = "Mano Izquierda",
    [18] = "A Distancia",
}

local EQUIP_SLOTS = {
    [1] = "Cabeza",
    [2] = "Cuello",
    [3] = "Hombros",
    [5] = "Pecho",
    [6] = "Cinturón",
    [7] = "Piernas",
    [8] = "Pies",
    [9] = "Muñecas",
    [10] = "Manos",
    [11] = "Dedo 1",
    [12] = "Dedo 2",
    [13] = "Abalorio 1",
    [14] = "Abalorio 2",
    [15] = "Espalda",
    [16] = "Mano Derecha",
    [17] = "Mano Izquierda",
    [18] = "A Distancia",
}

-- En WoW Forever UnitFullName devuelve (nombre, apellido) en lugar de (nombre, reino)
local function IsSecret(v)
    return issecretvalue ~= nil and v ~= nil and issecretvalue(v)
end

local function GetForeverIdentity(unit, realRealm, fallbackName)
    local firstName, secondPart
    if UnitFullName then
        firstName, secondPart = UnitFullName(unit)
    end
    if IsSecret(firstName) or type(firstName) ~= "string" or firstName == "" then
        firstName = UnitName and UnitName(unit)
    end
    if IsSecret(firstName) or type(firstName) ~= "string" or firstName == "" then
        firstName = fallbackName or "Desconocido"
    end

    local lastName = ""
    if not IsSecret(secondPart) and type(secondPart) == "string" and secondPart ~= "" and secondPart ~= realRealm then
        lastName = secondPart
    end

    local fullName = (lastName ~= "") and (firstName .. " " .. lastName) or firstName
    return firstName, lastName, fullName
end

-- =========================================================================
-- UTILIDADES DE GUÍA: BASE64URL, JSON COMPACTO, QUESTS COMPLETADAS Y HECHIZOS
-- =========================================================================
local GUIDE_BASE_URL = "https://wow.sitioswebya.com/"

local GUIDE_QUEST_IDS = {
    -- Zephras Isle & Camping
    92461, 92481, 92544, 96101, 96646, 92701, 92860, 94946,
    -- Cozy Sleeping Bag (Alianza)
    79008, 79192, 79980, 79974, 79975, 79976,
    -- Clase de Mago
    1951, 1952,
    -- Hall of Thanes (13-20)
    96395, 96403, 96394, 96393, 98423,
    -- Ruins of Lordaeron (15-22)
    95250, 95189, 95195, 92415,
    -- The Deadmines (17-26)
    214, 168, 92753, 167, 2040, 166, 373,
    -- Blackfathom Deeps (24-32)
    971, 3765, 1275, 1198, 1199, 1200,
    -- The Stockade (24-32)
    386, 377, 387, 388, 378, 391,
    -- Excavation Site: Wetlands (26-33)
    98815, 95772, 95809, 98824, 95795,
    -- City of Dalaran (28-35)
    92456, 92489, 92457, 92458,
    -- Gnomeregan (29-38)
    2922, 2926, 2962, 2928, 2924, 2930, 2929, 2843,
    -- Scarlet Monastery (30-46)
    78699, 1050, 96800, 6141, 1053, 79946, 79963,
    -- The Drowned City (35-42)
    95788, 95799, 95798, 97130, 95789, 95791,
    -- Razorfen Downs (37-46)
    3525, 6626, 3636,
    -- Krol'dok Stronghold / Riverglades (40-47)
    94982, 94983, 94984, 96771, 94981, 94998,
    -- Uldaman (41-51)
    2398, 2240, 721, 722, 707, 704,
    -- Zul'Farrak (44-54)
    2769, 2770, 2861, 2846, 2768, 2864,
    -- Maraudon (46-55)
    7067, 7070, 7041, 7028, 7044, 7046, 7065,
    -- Alcaz Prison (48-55)
    96772,
    -- Sunken Temple (50-60)
    1475, 3446, 3447, 1446, 3528, 3373, 4143,
    -- Blackrock Depths (52-60)
    3802, 4123, 4083, 4324, 4136, 4201, 4128,
    -- Blackmaw Hold (55-60)
    92344, 97173, 92069, 92070,
    -- Dire Maul (54-60)
    7441, 7494, 7488, 5526, 7463, 7461, 7482, 5525,
    -- Lower/Upper Blackrock Spire (55-60)
    5001, 5081, 4701, 4729, 4862, 4866, 4867, 4743, 5102, 6502, 4764,
    -- Scholomance & Stratholme (58-60)
    5505, 5384, 5515, 5382, 5466, 5343, 4771, 5529, 5251, 5262, 5212, 5214, 5848, 5122, 5263, 5213, 5243, 8945,
}

local MAGE_KEY_SPELLS = {
    blink     = { 1953 },
    blizzard  = { 10, 6141, 8427, 10185, 10186, 10187 },
    evocation = { 12051 },
    cone      = { 120, 8492, 10159, 10160, 10161 },
    counter   = { 2139 },
    tp_sw     = { 3561 },
    tp_if     = { 3562 },
    tp_dar    = { 3565 },
    tp_dal    = { 1297659 },
    pt_sw     = { 10059 },
    pt_if     = { 11416 },
    icelance  = { 30455, 400639, 400640, 1240043, 1240044, 1240045, 1240046, 1240047 },
    icebar    = { 11426, 13031, 13032, 13033 },
    frostfire = { 401502, 1237312, 1237313 },
    coldsnap  = { 11958 },
    pyro      = { 11366, 12505, 12522, 12523, 12524, 12525, 12526, 18809 },
    arcanepow = { 12042 },
}

local function IsQuestDone(questID)
    if C_QuestLog and type(C_QuestLog.IsQuestFlaggedCompleted) == "function" then
        local ok, val = pcall(C_QuestLog.IsQuestFlaggedCompleted, questID)
        if ok then return val and true or false end
    elseif type(IsQuestFlaggedCompleted) == "function" then
        local ok, val = pcall(IsQuestFlaggedCompleted, questID)
        if ok then return val and true or false end
    end
    return false
end

local function IsAnySpellKnown(idList)
    local fn = IsPlayerSpell or IsSpellKnown or (C_SpellBook and C_SpellBook.IsSpellKnown)
    if not fn then return false end
    for _, id in ipairs(idList) do
        local ok, known = pcall(fn, id)
        if ok and known then return true end
    end
    return false
end

local function HasAttunedAura()
    if C_UnitAuras and C_UnitAuras.GetPlayerAuraBySpellID then
        local ok, aura = pcall(C_UnitAuras.GetPlayerAuraBySpellID, 1259705)
        if ok and aura then return true end
    end
    return false
end

local B64_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"
local function Base64UrlEncode(input)
    local out = {}
    local len = #input
    local i = 1
    while i <= len do
        local b1 = input:byte(i)
        local b2 = (i + 1 <= len) and input:byte(i + 1) or 0
        local b3 = (i + 2 <= len) and input:byte(i + 2) or 0
        local n = b1 * 65536 + b2 * 256 + b3
        local c1 = math.floor(n / 262144) % 64 + 1
        local c2 = math.floor(n / 4096) % 64 + 1
        local c3 = math.floor(n / 64) % 64 + 1
        local c4 = n % 64 + 1
        out[#out + 1] = B64_ALPHABET:sub(c1, c1)
        out[#out + 1] = B64_ALPHABET:sub(c2, c2)
        if i + 1 <= len then
            out[#out + 1] = B64_ALPHABET:sub(c3, c3)
        end
        if i + 2 <= len then
            out[#out + 1] = B64_ALPHABET:sub(c4, c4)
        end
        i = i + 3
    end
    return table.concat(out)
end

local function JsonEscape(str)
    str = tostring(str or "")
    str = str:gsub("\\", "\\\\"):gsub('"', '\\"'):gsub("\n", " "):gsub("\r", "")
    return '"' .. str .. '"'
end

local function JsonIntArray(arr)
    local t = {}
    for _, v in ipairs(arr or {}) do
        t[#t + 1] = tostring(tonumber(v) or 0)
    end
    return "[" .. table.concat(t, ",") .. "]"
end

local function JsonStringArray(arr)
    local t = {}
    for _, v in ipairs(arr or {}) do
        t[#t + 1] = JsonEscape(v)
    end
    return "[" .. table.concat(t, ",") .. "]"
end

local function BuildCompletedBitsetB64()
    local qIndex = ns and ns.QUEST_INDEX
    if not qIndex or #qIndex == 0 then
        return "", 0
    end
    local total = #qIndex
    local bytes = {}
    local doneCount = 0
    local lastNonZero = 0
    local byteIdx = 0

    for i = 1, total, 8 do
        byteIdx = byteIdx + 1
        local b = 0
        local bitVal = 1
        for k = 0, 7 do
            local idx = i + k
            if idx <= total then
                if IsQuestDone(qIndex[idx]) then
                    b = b + bitVal
                    doneCount = doneCount + 1
                end
            end
            bitVal = bitVal * 2
        end
        bytes[byteIdx] = b
        if b ~= 0 then
            lastNonZero = byteIdx
        end
    end

    if lastNonZero == 0 then
        return "", 0
    end

    local chars = {}
    for i = 1, lastNonZero do
        chars[i] = string.char(bytes[i])
    end
    return Base64UrlEncode(table.concat(chars)), doneCount
end

local function BuildGuideSnapshot(data)
    local bitsetB64, doneCount = BuildCompletedBitsetB64()

    local active = {}
    local readyTurnin = {}
    for _, q in ipairs(data.quests or {}) do
        if q.questID and q.questID > 0 then
            active[#active + 1] = q.questID
            if q.isComplete then
                readyTurnin[#readyTurnin + 1] = q.questID
            end
        end
    end

    local spells = {}
    for key, ids in pairs(MAGE_KEY_SPELLS) do
        if IsAnySpellKnown(ids) then
            spells[#spells + 1] = key
        end
    end
    table.sort(spells)

    local char = data.character or {}
    local loc = data.location or {}
    local xp = char.xp or {}
    local money = char.money or {}
    local syncKey = ((char.name or "albureos"):lower()):gsub("[^a-z0-9]", "")

    local json = "{"
        .. '"v":2'
        .. ',"k":' .. JsonEscape(syncKey)
        .. ',"n":' .. JsonEscape(char.fullName or char.name or "Personaje")
        .. ',"r":' .. JsonEscape(char.race or "Skyborne")
        .. ',"c":' .. JsonEscape(char.class or "MAGE")
        .. ',"f":' .. JsonEscape(char.faction or "Alliance")
        .. ',"lv":' .. tostring(char.level or 1)
        .. ',"xc":' .. tostring(xp.current or 0)
        .. ',"xm":' .. tostring(xp.max or 0)
        .. ',"xr":' .. tostring(xp.rested or 0)
        .. ',"xp":' .. tostring(xp.percent or 0)
        .. ',"g":' .. tostring(money.gold or 0)
        .. ',"m":' .. tostring(loc.mapID or 0)
        .. ',"z":' .. JsonEscape(loc.zone or "")
        .. ',"sz":' .. JsonEscape(loc.subZone or "")
        .. ',"x":' .. tostring(loc.coordX or 0)
        .. ',"y":' .. tostring(loc.coordY or 0)
        .. ',"t":' .. tostring(data.meta and data.meta.epoch or 0)
        .. ',"ley":' .. (HasAttunedAura() and "true" or "false")
        .. ',"q":' .. JsonIntArray(active)
        .. ',"qc":' .. JsonIntArray(readyTurnin)
        .. ',"b":' .. JsonEscape(bitsetB64)
        .. ',"dc":' .. tostring(doneCount)
        .. ',"s":' .. JsonStringArray(spells)
        .. "}"

    local code = "CLW2:" .. Base64UrlEncode(json)
    return {
        syncKey = syncKey,
        doneCount = doneCount,
        bitset = bitsetB64,
        active = active,
        spells = spells,
        json = json,
        code = code,
        url = GUIDE_BASE_URL .. "#c=" .. code,
    }
end

-- =========================================================================
-- EXPORTADOR DE INFORMACIÓN (Se ejecuta solo bajo demanda o al cerrar sesión)
-- =========================================================================
function Clow:ExportData()
    local prevPingPos = ClowCharacterData and ClowCharacterData.pingPos
    local prevPingHidden = ClowCharacterData and ClowCharacterData.pingHidden
    local prevChar = ClowCharacterData and ClowCharacterData.character

    local data = {}
    local now = date and date("%Y-%m-%d %H:%M:%S") or "Desconocido"
    local nowTime = time and time() or 0

    data.meta = {
        addonVersion = "1.8.1",
        timestamp = now,
        epoch = nowTime,
    }

    -- 1. Información General del Personaje
    local realRealm = (GetRealmName and GetRealmName()) or "Desconocido"
    if IsSecret(realRealm) or type(realRealm) ~= "string" or realRealm == "" then
        realRealm = "Desconocido"
    end
    local name, lastName, fullName = GetForeverIdentity("player", realRealm, "Unknown")
    local className, englishClass = UnitClass("player")
    local raceName, englishRace = UnitRace("player")
    local faction = (UnitFactionGroup and UnitFactionGroup("player")) or "Alliance"
    local level = (UnitLevel and UnitLevel("player")) or 0
    local currXP = (UnitXP and UnitXP("player")) or 0
    local maxXP = (UnitXPMax and UnitXPMax("player")) or 0
    local restedXP = (GetXPExhaustion and GetXPExhaustion()) or 0
    local money = (GetMoney and GetMoney()) or 0

    -- Proteger contra lecturas en 0 durante PLAYER_LOGOUT
    if maxXP <= 1 and prevChar and prevChar.level == level and prevChar.xp and (prevChar.xp.max or 0) > 1 then
        currXP = prevChar.xp.current or currXP
        maxXP = prevChar.xp.max or maxXP
        restedXP = prevChar.xp.rested or restedXP
    end
    if money == 0 and prevChar and prevChar.money and (prevChar.money.totalCopper or 0) > 0 and maxXP <= 1 then
        money = prevChar.money.totalCopper
    end

    data.character = {
        name = name,
        lastName = lastName,
        fullName = fullName,
        realm = realRealm,
        class = englishClass or className,
        race = englishRace or raceName,
        faction = faction,
        level = level,
        xp = {
            current = currXP,
            max = maxXP,
            percent = (maxXP > 0) and math.floor((currXP / maxXP) * 1000) / 10 or 0,
            rested = restedXP,
        },
        money = {
            totalCopper = money,
            gold = math.floor(money / 10000),
            silver = math.floor((money % 10000) / 100),
            copper = money % 100,
        },
    }

    -- 2. Ubicación en el Mundo
    local mapID = C_Map and C_Map.GetBestMapForUnit and C_Map.GetBestMapForUnit("player")
    local posX, posY = 0, 0
    if mapID and C_Map.GetPlayerMapPosition then
        local pos = C_Map.GetPlayerMapPosition(mapID, "player")
        if pos and pos.GetXY then
            local x, y = pos:GetXY()
            if x and y then
                posX = math.floor(x * 10000) / 100
                posY = math.floor(y * 10000) / 100
            end
        end
    end

    data.location = {
        zone = (GetZoneText and GetZoneText()) or "",
        subZone = (GetSubZoneText and GetSubZoneText()) or "",
        minimapZone = (GetMinimapZoneText and GetMinimapZoneText()) or "",
        mapID = mapID,
        coordX = posX,
        coordY = posY,
    }

    -- 3. Estadísticas Principales y Maná
    local str = (UnitStat and UnitStat("player", 1)) or 0
    local agi = (UnitStat and UnitStat("player", 2)) or 0
    local sta = (UnitStat and UnitStat("player", 3)) or 0
    local int = (UnitStat and UnitStat("player", 4)) or 0
    local spi = (UnitStat and UnitStat("player", 5)) or 0

    local baseRegen, castingRegen = 0, 0
    if GetManaRegen then
        baseRegen, castingRegen = GetManaRegen()
    end

    data.stats = {
        attributes = { strength = str, agility = agi, stamina = sta, intellect = int, spirit = spi },
        manaRegen = {
            notCasting = math.floor((baseRegen or 0) * 10) / 10,
            casting = math.floor((castingRegen or 0) * 10) / 10,
        },
    }

    -- 4. Habilidades y Profesiones
    data.skills = {}
    if GetProfessions then
        local prof1, prof2, arch, fish, cook, firstAid = GetProfessions()
        local profList = { prof1, prof2, arch, fish, cook, firstAid }
        for _, pIndex in ipairs(profList) do
            if pIndex and GetProfessionInfo then
                local pName, _, pRank, pMax = GetProfessionInfo(pIndex)
                if pName then
                    data.skills[pName] = {
                        rank = pRank or 0,
                        maxRank = pMax or 0,
                    }
                end
            end
        end
    end
    if (not data.skills or next(data.skills) == nil) and GetNumSkillLines and GetSkillLineInfo then
        local numSkills = GetNumSkillLines()
        for i = 1, numSkills do
            local skillName, isHeader, _, skillRank, _, skillModifier, skillMaxRank = GetSkillLineInfo(i)
            if skillName and not isHeader then
                data.skills[skillName] = {
                    rank = skillRank or 0,
                    maxRank = skillMaxRank or 0,
                    modifier = skillModifier or 0,
                }
            end
        end
    end

    -- 5. Equipo equipado y resumen de durabilidad
    data.equipment = {}
    data.durabilitySummary = {
        lowestPercent = 100,
        lowestSlot = "OK",
        needsRepair = false,
    }

    local lowestDur = 100
    local lowestSlot = "OK"

    for slotID, slotName in pairs(EQUIP_SLOTS) do
        if GetInventoryItemLink then
            local itemLink = GetInventoryItemLink("player", slotID)
            if itemLink then
                local itemName, _, quality, ilvl = SafeGetItemInfo(itemLink)
                itemName = itemName or itemLink:match("%[(.-)%]")
                if itemName then
                    data.equipment[slotName] = {
                        name = itemName,
                        ilvl = ilvl or 0,
                        quality = quality or 0,
                    }
                end
            end
        end
        if DURABILITY_SLOTS[slotID] and GetInventoryItemDurability then
            local curDur, maxDur = GetInventoryItemDurability(slotID)
            if curDur and maxDur and maxDur > 0 then
                local pct = math.floor((curDur / maxDur) * 100)
                if pct < lowestDur then
                    lowestDur = pct
                    lowestSlot = DURABILITY_SLOTS[slotID]
                end
            end
        end
    end

    data.durabilitySummary.lowestPercent = lowestDur
    data.durabilitySummary.lowestSlot = lowestSlot
    data.durabilitySummary.needsRepair = (lowestDur < 35)

    -- 6. Inventario organizado: espacios, hierbas, materiales de comercio y consumibles
    data.inventory = {
        freeSlots = 0,
        totalSlots = 0,
        herbs = {},
        tradeGoods = {},
        consumables = {},
    }

    local herbKeywords = { "flor", "paz", "hojaplata", "marregal", "brezospina", "raiz", "tierra", "hierba", "cardenal", "vidraiz", "sangrerregia", "mostacho", "espina", "musgo", "loto", "salvia", "dreamfoil", "lotus" }
    local lastBag = NUM_BAG_SLOTS or 4

    for bag = 0, lastBag do
        local numSlots = (C_Container and C_Container.GetContainerNumSlots and C_Container.GetContainerNumSlots(bag))
                         or (GetContainerNumSlots and GetContainerNumSlots(bag)) or 0
        data.inventory.totalSlots = data.inventory.totalSlots + numSlots

        local freeSlots = (C_Container and C_Container.GetContainerNumFreeSlots and C_Container.GetContainerNumFreeSlots(bag))
                          or (GetContainerNumFreeSlots and GetContainerNumFreeSlots(bag)) or 0
        data.inventory.freeSlots = data.inventory.freeSlots + freeSlots

        for slot = 1, numSlots do
            local link, count
            if C_Container and C_Container.GetContainerItemInfo then
                local info = C_Container.GetContainerItemInfo(bag, slot)
                if type(info) == "table" then
                    link = info.hyperlink
                    count = info.stackCount or 1
                end
            else
                link = (C_Container and C_Container.GetContainerItemLink and C_Container.GetContainerItemLink(bag, slot))
                       or (GetContainerItemLink and GetContainerItemLink(bag, slot))
                local info = (GetContainerItemInfo and select(2, GetContainerItemInfo(bag, slot)))
                count = info or 1
            end

            if link then
                local itemName, _, _, _, _, itemType, itemSubType, _, _, _, _, classID, subclassID = SafeGetItemInfo(link)
                itemName = itemName or link:match("%[(.-)%]")
                if not classID then
                    local _, _, _, _, _, cID, scID = SafeGetItemInfoInstant(link)
                    classID, subclassID = cID, scID
                end
                if itemName then
                    local isHerb = (itemSubType == "Hierba" or itemSubType == "Herb" or (classID == 7 and subclassID == 9))
                    if not isHerb then
                        local lowerName = itemName:lower()
                        for _, kw in ipairs(herbKeywords) do
                            if lowerName:find(kw) then
                                isHerb = true
                                break
                            end
                        end
                    end

                    if isHerb then
                        data.inventory.herbs[itemName] = (data.inventory.herbs[itemName] or 0) + count
                    end

                    if classID == 7 or itemType == "Objeto comerciable" or itemType == "Trade Goods" then
                        data.inventory.tradeGoods[itemName] = (data.inventory.tradeGoods[itemName] or 0) + count
                    elseif classID == 0 or itemType == "Consumible" or itemType == "Consumable" then
                        data.inventory.consumables[itemName] = (data.inventory.consumables[itemName] or 0) + count
                    end
                end
            end
        end
    end

    -- 7. Registro de Misiones (solo lectura: títulos, niveles y estado)
    data.quests = {}
    if C_QuestLog and C_QuestLog.GetNumQuestLogEntries and C_QuestLog.GetInfo then
        local numEntries = C_QuestLog.GetNumQuestLogEntries()
        for i = 1, numEntries do
            local qInfo = C_QuestLog.GetInfo(i)
            if qInfo and not qInfo.isHeader and qInfo.questID and qInfo.questID > 0 then
                table.insert(data.quests, {
                    questID = qInfo.questID,
                    title = qInfo.title,
                    level = qInfo.level,
                    isComplete = qInfo.isComplete,
                })
            end
        end
    end

    -- 8. Grupo Actual (SIN valores secretos de salud o maná para evitar taints)
    data.party = {
        inGroup = (IsInGroup and IsInGroup()) or false,
        members = {},
    }

    if data.party.inGroup then
        for p = 1, 4 do
            local unit = "party" .. p
            if UnitExists and UnitExists(unit) then
                local pFirst, pLast, pFull = GetForeverIdentity(unit, realRealm, "Aliado")
                local _, pClass = UnitClass and UnitClass(unit)
                local pLevel = (UnitLevel and UnitLevel(unit)) or 0
                table.insert(data.party.members, {
                    name = pFirst,
                    lastName = pLast,
                    fullName = pFull,
                    class = pClass,
                    level = pLevel,
                })
            end
        end
    end

    -- Preservar preferencias de UI al guardar
    data.pingPos = prevPingPos
    data.pingHidden = prevPingHidden

    -- Snapshot compacto para la guía en Cloudflare / iPad
    local okGuide, guideSnap = pcall(BuildGuideSnapshot, data)
    if okGuide and guideSnap then
        data.guide = {
            syncKey = guideSnap.syncKey,
            doneCount = guideSnap.doneCount,
            bitset = guideSnap.bitset,
            active = guideSnap.active,
            spells = guideSnap.spells,
            code = guideSnap.code,
            json = guideSnap.json,
            url = guideSnap.url,
        }
    end

    -- Guardar en memoria de SavedVariables
    ClowCharacterData = data
    local baseKey = (lastName ~= "") and (name .. "-" .. lastName) or name
    local charKey = baseKey .. "-" .. realRealm
    ClowGlobalData[charKey] = data

    return data
end

-- =========================================================================
-- MONITOR PASIVO DE RENDIMIENTO Y DURABILIDAD (Opcional, se oculta con /clow ping)
-- =========================================================================
local function GetLowestDurability()
    local lowestPct = 100
    local lowestSlotName = "OK"
    local hasEquipped = false

    if GetInventoryItemDurability then
        for slotID, slotName in pairs(DURABILITY_SLOTS) do
            local cur, max = GetInventoryItemDurability(slotID)
            if cur and max and max > 0 then
                hasEquipped = true
                local pct = math.floor((cur / max) * 100)
                if pct < lowestPct then
                    lowestPct = pct
                    lowestSlotName = slotName
                end
            end
        end
    end

    if not hasEquipped then
        return 100, "OK"
    end
    return lowestPct, lowestSlotName
end

local pingWidget = CreateFrame("Button", "ClowPingWidget", UIParent)
pingWidget:SetSize(145, 22)
pingWidget:SetPoint("TOP", UIParent, "TOP", 0, -10)
pingWidget:SetClampedToScreen(true)
pingWidget:EnableMouse(true)
pingWidget:SetMovable(true)
pingWidget:RegisterForDrag("LeftButton")

local pingBg = pingWidget:CreateTexture(nil, "BACKGROUND")
pingBg:SetAllPoints(pingWidget)
pingBg:SetColorTexture(0.04, 0.04, 0.06, 0.65)

local pingText = pingWidget:CreateFontString(nil, "OVERLAY", "GameFontHighlightSmall")
pingText:SetPoint("CENTER", pingWidget, "CENTER", 0, 0)
pingText:SetText("... ms  ·  .. fps  ·  100%")

pingWidget:SetScript("OnDragStart", function(self)
    self:StartMoving()
end)

pingWidget:SetScript("OnDragStop", function(self)
    self:StopMovingOrSizing()
    local point, _, relPoint, x, y = self:GetPoint()
    ClowCharacterData = ClowCharacterData or {}
    ClowCharacterData.pingPos = { point = point, relPoint = relPoint, x = x, y = y }
end)

pingWidget:SetScript("OnEnter", function(self)
    if GameTooltip then
        GameTooltip:SetOwner(self, "ANCHOR_BOTTOM")
        GameTooltip:ClearLines()
        local _, _, home, world = GetNetStats()
        local fps = math.floor(GetFramerate() or 0)
        local durPct, durSlot = GetLowestDurability()
        local durColor = durPct < 30 and "|cffff3333" or (durPct < 60 and "|cffffcc00" or "|cff00ff00")

        GameTooltip:AddLine("|cff00e5ffClow Monitor de Rendimiento & Equipo|r", 1, 1, 1)
        GameTooltip:AddDoubleLine("Latencia Mundo (Combate):", (world or 0) .. " ms", 1, 1, 1, 0, 1, 0)
        GameTooltip:AddDoubleLine("Latencia Hogar (Chat):", (home or 0) .. " ms", 1, 1, 1, 0.7, 0.9, 1)
        GameTooltip:AddDoubleLine("Fotogramas por Segundo:", fps .. " fps", 1, 1, 1, 1, 1, 0)
        GameTooltip:AddDoubleLine("Durabilidad más baja:", string.format("%s%d%%|r (%s)", durColor, durPct, durSlot), 1, 1, 1, 1, 1, 1)
        GameTooltip:AddLine(" ")
        GameTooltip:AddLine("|cffaaaaaa(Arrastra con clic izquierdo para moverlo)|r", 0.8, 0.8, 0.8)
        GameTooltip:AddLine("|cffaaaaaa(Escribe |cffffd700/clow ping|r para ocultar o mostrar)|r", 0.8, 0.8, 0.8)
        GameTooltip:Show()
    end
end)

pingWidget:SetScript("OnLeave", function(self)
    if GameTooltip then
        GameTooltip:Hide()
    end
end)

local pingTimer = 0
pingWidget:SetScript("OnUpdate", function(self, elapsed)
    pingTimer = pingTimer + elapsed
    if pingTimer >= 1.0 then
        pingTimer = 0
        local _, _, _, world = GetNetStats()
        world = world or 0
        local fps = math.floor(GetFramerate() or 0)
        local durPct = GetLowestDurability()

        local pingColor = "|cff00ff00"
        if world > 240 then
            pingColor = "|cffff3333"
        elseif world > 140 then
            pingColor = "|cffffcc00"
        end

        local fpsColor = "|cff00ff00"
        if fps < 30 then
            fpsColor = "|cffff3333"
        elseif fps < 55 then
            fpsColor = "|cffffcc00"
        end

        local durColor = "|cff00ff00"
        if durPct < 30 then
            durColor = "|cffff3333"
        elseif durPct < 60 then
            durColor = "|cffffcc00"
        end

        pingText:SetText(string.format("%s%d|r ms  ·  %s%d|r fps  ·  %s%d%%|r", pingColor, world, fpsColor, fps, durColor, durPct))
        self:SetWidth(math.max(140, pingText:GetStringWidth() + 18))
    end
end)

local function RestorePingWidget()
    if ClowCharacterData and ClowCharacterData.pingPos then
        local p = ClowCharacterData.pingPos
        pingWidget:ClearAllPoints()
        pingWidget:SetPoint(p.point or "TOP", UIParent, p.relPoint or "TOP", p.x or 0, p.y or -10)
    end
    if ClowCharacterData and ClowCharacterData.pingHidden then
        pingWidget:Hide()
    else
        pingWidget:Show()
    end
end

-- =========================================================================
-- EVENTOS DEL ADDON (Actualización pasiva en caliente para evitar ceros en logout)
-- =========================================================================
local lastAutoExport = 0
local function SafeAutoExport(force)
    local now = GetTime and GetTime() or 0
    if not force and (now - lastAutoExport) < 4 then
        return
    end
    lastAutoExport = now
    pcall(function() Clow:ExportData() end)
end

Clow:RegisterEvent("PLAYER_LOGIN")
Clow:RegisterEvent("PLAYER_ENTERING_WORLD")
Clow:RegisterEvent("PLAYER_XP_UPDATE")
Clow:RegisterEvent("PLAYER_LEVEL_UP")
Clow:RegisterEvent("QUEST_TURNED_IN")
Clow:RegisterEvent("QUEST_LOG_UPDATE")
Clow:RegisterEvent("PLAYER_LOGOUT")

Clow:SetScript("OnEvent", function(self, event)
    if event == "PLAYER_LOGOUT" then
        -- Solo guardar si no está en teardown en cero
        if UnitXPMax and (UnitXPMax("player") or 0) > 1 then
            pcall(function() Clow:ExportData() end)
        end
    elseif event == "PLAYER_LOGIN" then
        RestorePingWidget()
        SafeAutoExport(true)
    elseif event == "PLAYER_ENTERING_WORLD" or event == "PLAYER_LEVEL_UP" or event == "QUEST_TURNED_IN" then
        SafeAutoExport(true)
    else
        SafeAutoExport(false)
    end
end)

-- =========================================================================
-- VENTANA DE CÓDIGO PORTÁTIL PARA IPAD (/clow guia)
-- =========================================================================
local guideFrame = nil

local function ShowGuideCodeWindow(guideData)
    if not guideFrame then
        local f = CreateFrame("Frame", "ClowGuideCodeFrame", UIParent, "BackdropTemplate")
        f:SetSize(490, 265)
        f:SetPoint("CENTER")
        f:SetFrameStrata("DIALOG")
        f:SetMovable(true)
        f:EnableMouse(true)
        f:RegisterForDrag("LeftButton")
        f:SetScript("OnDragStart", f.StartMoving)
        f:SetScript("OnDragStop", f.StopMovingOrSizing)
        if f.SetBackdrop then
            f:SetBackdrop({
                bgFile = "Interface\\DialogFrame\\UI-DialogBox-Background-Dark",
                edgeFile = "Interface\\DialogFrame\\UI-DialogBox-Gold-Border",
                tile = true, tileSize = 32, edgeSize = 24,
                insets = { left = 6, right = 6, top = 6, bottom = 6 },
            })
        end

        local title = f:CreateFontString(nil, "OVERLAY", "GameFontNormalLarge")
        title:SetPoint("TOPLEFT", 18, -16)
        title:SetText("|cff38bdf8Clow Grimorio Skyborne|r · Sincronización iPad")

        local closeBtn = CreateFrame("Button", nil, f, "UIPanelCloseButton")
        closeBtn:SetPoint("TOPRIGHT", -6, -6)

        local sub = f:CreateFontString(nil, "OVERLAY", "GameFontHighlightSmall")
        sub:SetPoint("TOPLEFT", 18, -42)
        sub:SetWidth(452)
        sub:SetJustifyH("LEFT")
        f.subText = sub

        local lblUrl = f:CreateFontString(nil, "OVERLAY", "GameFontNormalSmall")
        lblUrl:SetPoint("TOPLEFT", 18, -76)
        lblUrl:SetText("|cffffd700Enlace directo (copia y abre en Safari del iPad):|r")

        local urlBox = CreateFrame("EditBox", nil, f, "InputBoxTemplate")
        urlBox:SetSize(446, 26)
        urlBox:SetPoint("TOPLEFT", 22, -94)
        urlBox:SetAutoFocus(false)
        urlBox:SetScript("OnEscapePressed", function() f:Hide() end)
        f.urlBox = urlBox

        local lblCode = f:CreateFontString(nil, "OVERLAY", "GameFontNormalSmall")
        lblCode:SetPoint("TOPLEFT", 18, -134)
        lblCode:SetText("|cff7dd3fcCódigo corto portátil (pegar en la app):|r")

        local codeBox = CreateFrame("EditBox", nil, f, "InputBoxTemplate")
        codeBox:SetSize(446, 26)
        codeBox:SetPoint("TOPLEFT", 22, -152)
        codeBox:SetAutoFocus(false)
        codeBox:SetScript("OnEscapePressed", function() f:Hide() end)
        f.codeBox = codeBox

        local hint = f:CreateFontString(nil, "OVERLAY", "GameFontDisableSmall")
        hint:SetPoint("BOTTOMLEFT", 18, 18)
        hint:SetWidth(452)
        hint:SetJustifyH("LEFT")
        hint:SetText("Pulsa Cmd+C para copiar el texto seleccionado (Portapapeles Universal lo pasa al iPad).\nSi tienes el sincronizador activo en tu Mac, basta con tirar /reload.")

        local selCodeBtn = CreateFrame("Button", nil, f, "UIPanelButtonTemplate")
        selCodeBtn:SetSize(150, 24)
        selCodeBtn:SetPoint("TOPLEFT", 18, -186)
        selCodeBtn:SetText("Seleccionar Código")
        selCodeBtn:SetScript("OnClick", function()
            f.codeBox:SetFocus()
            f.codeBox:HighlightText()
        end)

        local selUrlBtn = CreateFrame("Button", nil, f, "UIPanelButtonTemplate")
        selUrlBtn:SetSize(150, 24)
        selUrlBtn:SetPoint("LEFT", selCodeBtn, "RIGHT", 10, 0)
        selUrlBtn:SetText("Seleccionar Enlace")
        selUrlBtn:SetScript("OnClick", function()
            f.urlBox:SetFocus()
            f.urlBox:HighlightText()
        end)

        if UISpecialFrames then
            table.insert(UISpecialFrames, "ClowGuideCodeFrame")
        end
        guideFrame = f
    end

    local g = guideData.guide or {}
    local ch = guideData.character or {}
    guideFrame.subText:SetText(string.format(
        "|cff00ff00%s|r · Nv |cffffd700%d|r (%.1f%%) · %s · Completadas: |cff38bdf8%d|r · Hechizos: |cff38bdf8%d|r",
        ch.fullName or "Personaje",
        ch.level or 1,
        (ch.xp and ch.xp.percent) or 0,
        (guideData.location and guideData.location.zone) or "Azeroth",
        g.doneCount or 0,
        g.spells and #g.spells or 0
    ))
    guideFrame.urlBox:SetText(g.url or "")
    guideFrame.codeBox:SetText(g.code or "")
    guideFrame:Show()
    guideFrame.urlBox:SetFocus()
    guideFrame.urlBox:HighlightText()
end

-- =========================================================================
-- COMANDOS DE CHAT (/clow y /principe)
-- =========================================================================
SLASH_CLOW1 = "/clow"
SLASH_CLOW2 = "/principe"
SlashCmdList["CLOW"] = function(msg)
    local cmd = SafeTrim(msg or ""):lower()

    if cmd == "ping" or cmd == "fps" then
        ClowCharacterData = ClowCharacterData or {}
        if pingWidget:IsShown() then
            pingWidget:Hide()
            ClowCharacterData.pingHidden = true
            if DEFAULT_CHAT_FRAME then
                DEFAULT_CHAT_FRAME:AddMessage("|cff00e5ff[Clow Companion]:|r Monitor en pantalla |cffff5555oculto|r. (/clow ping para activarlo).")
            end
        else
            pingWidget:Show()
            ClowCharacterData.pingHidden = false
            if DEFAULT_CHAT_FRAME then
                DEFAULT_CHAT_FRAME:AddMessage("|cff00e5ff[Clow Companion]:|r Monitor en pantalla |cff00ff00activado|r.")
            end
        end
        return
    end

    local ok, data = pcall(function() return Clow:ExportData() end)

    if not ok or not data then
        if DEFAULT_CHAT_FRAME then
            DEFAULT_CHAT_FRAME:AddMessage("|cffff5555[Clow Companion Error]:|r No se pudieron recopilar los datos: " .. tostring(data))
        end
        return
    end

    if cmd == "guia" or cmd == "guide" or cmd == "code" or cmd == "codigo" or cmd == "ipad" then
        ShowGuideCodeWindow(data)
        return
    end

    if cmd == "status" or cmd == "estado" then
        if DEFAULT_CHAT_FRAME then
            DEFAULT_CHAT_FRAME:AddMessage("|cff00e5ff=== Estado para Clow (v1.8.0) ===|r")
            DEFAULT_CHAT_FRAME:AddMessage(string.format("Nivel: |cffffd700%d|r (%.1f%%) | Oro: |cffffd700%dg %ds|r | Bolsas libres: |cffffd700%d/%d|r",
                data.character.level, data.character.xp.percent, data.character.money.gold, data.character.money.silver,
                data.inventory.freeSlots, data.inventory.totalSlots))

            local profLine = {}
            for pName, pInfo in pairs(data.skills or {}) do
                if pInfo.maxRank and pInfo.maxRank > 0 then
                    table.insert(profLine, string.format("%s: |cff00ff00%d/%d|r", pName, pInfo.rank, pInfo.maxRank))
                end
            end
            if #profLine > 0 then
                DEFAULT_CHAT_FRAME:AddMessage("Profesiones: " .. table.concat(profLine, " | "))
            end

            local dur = data.durabilitySummary
            if dur then
                local durColor = (dur.lowestPercent or 100) > 50 and "|cff00ff00" or "|cffff5555"
                DEFAULT_CHAT_FRAME:AddMessage(string.format("Durabilidad mínima: %s%d%%|r (%s)", durColor, dur.lowestPercent or 100, dur.lowestSlot or "OK"))
            end

            DEFAULT_CHAT_FRAME:AddMessage(string.format("Misiones activas: |cffffd700%d|r | Grupo: |cffffd700%d miembros|r",
                #data.quests, #data.party.members))
            DEFAULT_CHAT_FRAME:AddMessage("|cffaaaaaa(Usa |cffffd700/reload|r si quieres guardar el snapshot al disco de inmediato).|r")
        end
    else
        if DEFAULT_CHAT_FRAME then
            DEFAULT_CHAT_FRAME:AddMessage("|cff00e5ff[Clow Companion v1.8.0]:|r Datos matemáticos listos. Usa |cffffd700/clow guia|r para copiar tu código al iPad.")
            DEFAULT_CHAT_FRAME:AddMessage("|cffaaaaaaComandos: |cffffd700/clow status|r | |cffffd700/clow ping|r (mostrar/ocultar barra) | |cffffd700/reload|r (guardar en disco)|r")
        end
    end
end
