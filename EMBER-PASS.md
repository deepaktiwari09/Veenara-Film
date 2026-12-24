# Ember Pass — Preview Update 10

Open `Ember-Pass.vagent`, then Timeline → Environment → World Builder. Scrub frames 0, 87, 153, 228 and 303. Edit the XYZ JSON, preview, then apply. Camera keys use source frames, eye and look in metres, vertical FOV in degrees. Y is up. Velocities are metres/second. The optional XYZ stage replaces layered drawing for this shot; returning to the layered stage removes the XYZ data on apply.

## Reference and test

FFmpeg extracted one-second samples and a 4 fps detail sheet from 3.5 s of the supplied 59.118 s, 360×640, 30 fps Flying Thunder reference. Around 4–8 s the camera's changing height and foreground crossings reveal geography while the distant moon remains stable. The trial uses a different path: face → elevated opposing formations → impacts → retreating overview. The reference's shot-specific composition and clear focal subjects remain stronger than the crowded middle of this trial.

Run `node --import tsx scripts/field-trial.ts OUTPUT MODE` with `check`, `audit`, `frames` or `mix`. Mix takes an additional local WAV folder. Frames writes 360 numbered 1080×1920 RGBA files (about 3 GB); an optional fourth argument resumes at a source frame. Encode at 30 fps with Master.wav. Mix packs five stereo stems, not the raw sample library. Demo sources: Bamboo Hit, Metal Pipe Falling, Punch, Whoosh 3, Whoosh 4, Explosion and Storm - Rolling Thunder from the local effects collection. Only Rolling Thunder was marked CC0 in the inspected inventory among these effects. Sound Director rebuilds event stems by filename; manually authored camera passes on Flight need re-adding after a remix. Sky is separate. Re-render audio after changing blocking or camera.

## Findings

- 360 performers, 13 final camera keys, 192 simulated clash events and 9 impacts over 360 frames. Five separation passes reduced pair-frame distances under 0.65 m from 48 occurrences to zero. This metric does not test limb or weapon intersection.
- The initial camera missed 3 impact centers. Iterative reframing recovered all 9. A separate depth probe still flagged frame 303. Raising the frame 299 key from 5 to 8 m cleared it; inspected the encoded closing shots. Minimum eye-to-head proxy distance 3.79 m. The probe tests a small center neighborhood, not visual salience.
- 170 cues including 44 selected clash sounds. Encoded stereo AAC at 48 kHz, −16.8 LUFS integrated, −1.7 dBTP. FFprobe decoded 360 H.264 frames, 12 s. Initial full CPU raster pass took 197 s including writes; real-time full resolution is not achieved.
- 177 tests passed, TypeScript build passed, production dependency audit clear. Isolated Windows QA opened the pack, read five tracks and scrubbed the 405×720 World Builder preview to frame 303. The MP4 uses the shared rasterizer and external FFmpeg, not a timed native export.

## Boundaries

XYZ uses a separate stylized crowd rig, not the full modular cast. Collisions use upright proxies, spheres and scenery bounds. Airborne recoil and timed poses are not articulated ragdolls. Cloth uses non-neighbor point separation on 3D banners and the legacy 2D jacket/scarf, not continuous surface collision. Camera review is a bounded geometry heuristic, not autonomous story judgment. Similar poses, rigid ranks, spherical smoke and clutter under heavy fire remain visible. XYZ editing currently requires structured text. Long dense scenes can block the UI during simulation and QA.
