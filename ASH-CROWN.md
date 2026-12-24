# Ash Crown — Siege of High Tor

Five-minute original fantasy siege trial. Use Preview Update 12 or later to open `Ash-Crown.vagent`. The project stores the entire hill, town, formation commands, dragon routes, attack cues, camera keys, subtitle timing and six local audio stems. The player export has English subtitles burned in; `Ash-Crown.srt` is the editable copy. Dialogue is written, not voiced. The soundtrack uses existing sound effects and no music.

## Shot and edit guide

In Timeline → Environment → World Builder, scrub the source frame and edit the XYZ data. `hill` describes a flat-topped hill with an 80 m approach rising 32 m. `groups[].phases` are timed velocities in metres per second; `deck` references the index of a wall supporting a group. `dragons[].path` uses positions in the same space. Attack start and end points are world coordinates. Angles on camera keys are vertical fields of view.

| Time | Where to look |
| --- | --- |
| 0:00–0:30 | The southern road, parapet, Rime's army and the defenders |
| 0:30–1:00 | The red guard on the salt flats and Glasswing's first pass |
| 1:00–2:00 | The climb, Copper's counterattack and the two spurs |
| 2:00–2:49 | The approach to the curtain wall and the first cracks |
| 2:49–3:35 | Outer collapse, passage through the rubble and market fighting |
| 3:35–4:15 | The inner gate and the last court |
| 4:15–5:00 | Sera, the swinging bell, Copper's return and the fallen crown |

## What the simulation proved

The renderer intersects rays with the same height profile used for walkers and projectile impacts. The 674 undead and 348 defenders share a persistent state. Damage accumulates at dragon strike points and on projectile contact. Blocks lose collision when their strength is exhausted. Debris is an animated visual approximation. The two openings are authored as separate destructible sections, not arbitrary fracture geometry.

| Check | Outer | Inner |
| --- | ---: | ---: |
| Collapse frame | 5085 | 7185 |
| First hostile root past back face | 5421 | 7637 |
| Unique undead through opening | 248 | 143 |

The restored pack was evaluated for all 9,000 frames. Cast identifiers, formations and flag ownership stayed fixed across 9,198,000 actor-frame records. No hostile crossing preceded collapse or passed outside the 16 m openings. All 60 five-second checkpoints and six random seeks matched. Minimum camera clearance above terrain was 1.62 m, with zero frames inside static scenery bounding boxes. Native QA opened all six tracks, sought before and after the breaches and returned to the same frame-zero canvas.

There were 1,150 close-combat events. No two active roots were closer than 0.65 m, but the crowd can walk over fallen characters. These are root checks, not weapon or limb checks. Casualty waves and the final collapse of the undead are timed story cues. The dragons are animated meshes and articulated shapes on authored flight paths, not autonomous flying combatants. Fire direction follows authored targets. The shots use a regular five-second cadence; this is a continuity trial, not evidence of real-time rendering.

## Rebuild

Run from the Studio repository, using a new directory. The mix requires local SFX recordings and about 1 GB of working memory. `plan` must precede the other stages. `render` optionally accepts zero-based shot numbers to replace specific segments. The driver uses a fixed 30 fps timeline and verifies each final simulation state before accepting its segment.

```powershell
$env:STUDIO_TRIAL = 'siege'
$out = 'C:\Projects\Videos\Ash-Crown-v2\master'
node --import tsx scripts/three-fords.ts $out plan
node --import tsx scripts/three-fords.ts $out check
node --import tsx scripts/three-fords.ts $out mix F:/SFX/Individual
node --import tsx scripts/three-fords.ts $out render
node scripts/siege-master.mjs $out
```

`world.json`, `trace.json`, `qa.json`, `mix.json` and `shots.txt` are the editable and diagnostic sidecars. Regenerate the mix after changing motion, timing or camera. The studio event remixer covers footsteps, launches, impacts and contact; the production script also places bell, wing, atmosphere and stone cues. Re-render the same sources with the script to reproduce those accents.
