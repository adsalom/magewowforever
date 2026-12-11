# Clow · Grimorio Skyborne (WoW Forever 1–60)

Guía interactiva paso a paso para subir un **Mago Skyborne (Alianza)** de nivel **1 a 60** en **World of Warcraft: Forever**, pensada para consultarse desde el **iPad** y sincronizada con tu personaje mediante el addon **ClowCompanion**.

Live: https://wow.sitioswebya.com

## Arquitectura

- **`addon/ClowCompanion/`**: Addon de WoW (`v1.7.0`) que detecta nivel, zona, misiones activas, misiones clave completadas (`C_QuestLog.IsQuestFlaggedCompleted`) y hechizos aprendidos (`IsPlayerSpell`/`IsSpellKnown`). Incluye el comando `/clow guia` para generar un código portátil (`CLW1:...`) y enlace directo.
- **`web/`**: Web app PWA diseñada para iPad (Vite + Vanilla JS + CSS moderno con modo oscuro, `<dialog>` y tooltips `popover`), con **135 iconos reales de WoW** empaquetados en `web/public/icons/`.
- **`worker/`**: Cloudflare Worker con Static Assets y **Cloudflare KV** (`CLOW_KV`) que sirve la app y expone `POST /api/sync` y `GET /api/state/:id`.
- **`scripts/sync-daemon.py`**: Sincronizador ligero para macOS (`LaunchAgent`) que detecta cambios tras `/reload` o cierre de sesión y sube el estado actualizado a Cloudflare KV.

## Flujo de despliegue (Git → Cloudflare)

1. Instalar dependencias del frontend:
   ```bash
   cd web && npm install
   ```
2. Compilar frontend y desplegar en Cloudflare Workers:
   ```bash
   npm run deploy
   ```

> **Tip:** En el panel de Cloudflare (Workers & Pages → `clow-skyborne` → Settings → Build) puedes conectar este repositorio `adsalom/magewowforever` poniendo como comando de build `cd web && npm ci && npm run build` y comando de despliegue `cd worker && npx wrangler deploy` para auto-desplegar con cada `git push`.
