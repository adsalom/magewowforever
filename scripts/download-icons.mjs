// Descarga masiva de iconos oficiales de WoW en HD para empaquetarlos en Cloudflare
import fs from 'node:fs/promises';
import path from 'node:path';

const OUT_DIR = path.resolve(import.meta.dirname, '../web/public/icons');

const ICONS = [
  // Clase, Raciales, Utilidades y Habilidades de Mago
  'classicon_mage',
  'spell_arcane_magicsilence',
  'spell_arcane_arcane01',
  'spell_arcane_arcane02',
  'spell_arcane_arcane04',
  'spell_arcane_blink',
  'spell_arcane_blast',
  'spell_arcane_teleportstormwind',
  'spell_arcane_teleportironforge',
  'spell_arcane_teleportdarnassus',
  'spell_arcane_teleportdalaran',
  'spell_arcane_portalstormwind',
  'spell_arcane_portalironforge',
  'spell_arcane_portalundercity',
  'spell_frost_frostbolt02',
  'spell_frost_frostnova',
  'spell_frost_icestorm',
  'spell_frost_frostblast',
  'spell_frost_glacier',
  'spell_frost_coldhearted',
  'spell_frost_wizardmark',
  'spell_frost_lament',
  'spell_frost_summonwaterelemental',
  'spell_frost_frostarmor02',
  'spell_fire_flamebolt',
  'spell_fire_fireball',
  'spell_fire_fireball02',
  'spell_fire_fire',
  'spell_fire_incinerate',
  'spell_fire_selfdestruct',
  'spell_fire_lavaspawn',
  'spell_nature_purge',
  'spell_nature_polymorph',
  'spell_nature_lightning',
  'spell_nature_sleep',
  'spell_magic_featherfall',
  'spell_holy_magicalsentry',
  'inv_drink_07',
  'inv_drink_18',
  'inv_misc_food_11',
  'inv_misc_rune_01',
  'ability_mount_ridinghorse',
  'ability_mount_gryphon_01',

  // Varitas (Wands)
  'inv_wand_01',
  'inv_wand_02',
  'inv_wand_04',
  'inv_wand_05',
  'inv_wand_06',
  'inv_wand_07',
  'inv_wand_08',
  'inv_wand_09',
  'inv_wand_10',
  'inv_wand_11',
  'inv_wand_12',

  // Bastones (Staves)
  'inv_staff_02',
  'inv_staff_06',
  'inv_staff_07',
  'inv_staff_08',
  'inv_staff_10',
  'inv_staff_11',
  'inv_staff_13',
  'inv_staff_14',
  'inv_staff_15',
  'inv_staff_18',
  'inv_staff_20',
  'inv_staff_21',
  'inv_staff_25',
  'inv_staff_29',
  'inv_staff_30',

  // Dagas, Espadas, Off-hands, Joyería y Tela
  'inv_weapon_shortblade_05',
  'inv_weapon_shortblade_14',
  'inv_sword_04',
  'inv_sword_27',
  'inv_misc_book_06',
  'inv_misc_book_09',
  'inv_misc_book_11',
  'inv_misc_orb_01',
  'inv_misc_orb_02',
  'inv_chest_cloth_03',
  'inv_chest_cloth_17',
  'inv_chest_cloth_21',
  'inv_chest_cloth_25',
  'inv_helmet_30',
  'inv_helmet_53',
  'inv_shoulder_02',
  'inv_shoulder_13',
  'inv_gauntlets_14',
  'inv_boots_05',
  'inv_belt_04',
  'inv_jewelry_ring_03',
  'inv_jewelry_ring_14',
  'inv_jewelry_necklace_07',
  'inv_misc_gem_pearl_04',
  'inv_misc_gem_sapphire_02',
  'inv_misc_gem_amethyst_02',
  'inv_misc_gem_crystal_02',

  // Mazmorras, Viajes, Camping y Sleeping Bag
  'inv_hammer_04',
  'inv_misc_bone_humanskull_01',
  'inv_misc_bone_elfskull_01',
  'inv_misc_bone_orcskull_01',
  'inv_misc_key_03',
  'inv_misc_key_13',
  'inv_misc_key_14',
  'inv_pick_02',
  'inv_gizmo_02',
  'inv_misc_platnumdisks',
  'inv_misc_head_troll_01',
  'inv_misc_head_dragon_black',
  'inv_misc_head_orc_01',
  'inv_misc_monsterclaw_03',
  'inv_misc_monsterclaw_04',
  'inv_hammer_unique_sulfuras',
  'inv_misc_map_01',
  'inv_misc_bag_10',
  'inv_misc_bag_07',
  'inv_misc_note_01',
  'inv_crate_01',
  'inv_shield_05',
  'inv_axe_10',
  'inv_letter_15',
  'trade_engineering'
];

await fs.mkdir(OUT_DIR, { recursive: true });

let ok = 0;
let fail = 0;

// Descarga en lotes paralelos para ir rápido y respetar el CDN
const BATCH = 12;
for (let i = 0; i < ICONS.length; i += BATCH) {
  const chunk = ICONS.slice(i, i + BATCH);
  await Promise.all(
    chunk.map(async (name) => {
      const target = path.join(OUT_DIR, `${name}.jpg`);
      try {
        await fs.access(target);
        ok++;
        return;
      } catch {}
      const url = `https://wow.zamimg.com/images/wow/icons/large/${name}.jpg`;
      try {
        const res = await fetch(url);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const buf = Buffer.from(await res.arrayBuffer());
        await fs.writeFile(target, buf);
        ok++;
      } catch (err) {
        console.warn(`FAIL ${name}: ${err.message}`);
        fail++;
      }
    })
  );
}

console.log(`Iconos listos: ${ok} ok, ${fail} fallidos en ${OUT_DIR}`);
