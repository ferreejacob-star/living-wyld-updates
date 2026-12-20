# Living Wyld · Emberwild — asset credits

Every asset here is CC0 (public domain) unless noted. Nothing in this folder
requires attribution, but the sources are recorded so the provenance is clear.

| What | Source | Licence |
|---|---|---|
| Kin bodies (21 animals) | Kenney "Animal Pack" via grab3d.com | CC0 |
| 56 extra kin bodies (`models/m50/`) | isaiah658, "50+ Monsters Pack 3D" v1.0, OpenGameArt | CC0 (#26 and #47 based on j0j0n4th4n designs, also CC0) |
| Nature kit props (`models/world/`) | Kenney "Nature Kit" via OpenGameArt | CC0 |
| Meadow kit props (`models/meadow/`) | EmacEArt, "FREE Remastered — Free Mid Poly Meadows", OpenGameArt | CC0 |
| Ground and path textures (`env/*.jpg`) | ambientCG — Grass004 and Ground037, resized to 512px | CC0 |
| Sky lighting probe (`env/dark_autumn_forest_1k.hdr`) | Poly Haven | CC0 |
| Crates, barrels, pallets (`models/fab/crates.glb`) | HyperTab3DStudio, "Stylized Low Poly Crate Barrel and Pallet Props Pack", Fab | CC-BY |
| Rock set (`models/fab/rocks.glb`) | Dreyx, "Rocks Low Poly Starter Pack", Fab | CC-BY |
| Farm tools (`models/fab/farm_tools.glb`) | LOLIPOP, "Stylized farm objects (mobile game-ready)", Fab | CC-BY |
| Tombstone row (`models/fab/tombstones.glb`) | WillowBoxArt, "Stylized Halloween Tombstones", Fab | CC-BY |
| Stone archway (`models/fab/stone_arch.glb`) | Axinovium, "FREE Ultra-Low Poly Snowy Stone Arch", Fab | CC-BY |
| Sandstone boulder (`models/fab/sandstone.glb`) | Stylized Texture, "Free SandStone", Fab | CC-BY |
| Coastal ridge (`models/fab/beach_cliff.glb`) | lascoyt, "Beach Rock formation 02", Fab | CC-BY |
| Fantasy flask (`models/fab/flask.glb`) | LapaModels, "FREE Fantasy Flask", Fab | CC-BY |
| Fantasy scythe (`models/fab/scythe.glb`) | LapaModels, "FREE Fantasy Scythe", Fab | CC-BY |
| Title screen theme (`art/title-theme.ogg`) | CodeManu, "A Legend Will Rise", OpenGameArt — re-encoded to OGG and looped in the file | CC0 (credit appreciated, not required) |
| Everything else (sky, water, lava, mist, character, UI) | written for this project | — |

The meadow kit is stored as GLB, straight from the pack's glTF export; the
nature kit props were converted to GLB from Kenney's OBJ files with
`tools/obj2glb.py`.

The Fab pieces arrived as multi-file glTF (`.gltf` + `.bin` + a texture folder),
which a single-file offline build cannot load. `tools/gltf-to-glb.mjs` repacks
each into one self-contained GLB, textures included; the crate pack's LOD1/LOD2
copies were dropped because a one-file build never needs to swap to them.

All Fab pieces are CC-BY, which requires attribution: the table above is that
attribution and must stay with any build that ships them, including the store
listing's credits page.

Three more packs from the same library were downloaded and deliberately **not**
used: "Game Props Pack" (165k triangles, 15 materials), "Low-Poly Glass Jar of
Eyes" (182k triangles for one jar) and "PO-2 Concrete Fence" (rendered as dark
slabs against the dusk palette). They are photogrammetry-weight assets built
for a desktop scene, and on a phone they would cost more than they return.

## Original art

The painted key art behind the title screen was generated for this build and is
original to Living Wyld — it carries no third-party licence and needs no
attribution. It is embedded in `index.html` as a data URI, so the offline build
stays a single self-contained file.

The kin and roster paintings are original too. Their masters, 190 pictures, are
in `source-art/living-wyld-roster/` with an index in `source-art/README.md`; the
game loads the smaller copies made from them, so the masters are not in the
build.

## Kin models — vinish.dev, CC BY 4.0
The rigged, skinned kin in `assets/kins/` are from vinish.dev
(https://vinish.dev/free-3d-models/), licence CC BY 4.0 — free for commercial use,
credit required. Each was reduced with gltfpack (-si 0.07) for a phone.
Per-model credits are in `assets/kins/CREDITS*.md`. Example line, as the pack asks:
"Fire Dragon" by vinish.dev (https://vinish.dev/free-3d-models/), CC BY 4.0 — simplified for the web.
Models used: fox-30k, arcticfox-30k, werewolf, antler-wraith, bog-monster, cyclops,
deep-lurker, blind-stalker, gargoyle, horned-demon, lava-brute, stone-golem, treant,
yeti, fire-dragon, ice-dragon, forest-dragon, shadow-dragon, wyvern, eastern-dragon.
