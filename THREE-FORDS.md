# Three Fords — 120-second border trial

Open `Three-Fords.vagent` with Preview Update 11. Select Timeline → Environment → World Builder. The shot is a single 3,600-frame XYZ world with 31 camera moves. `titles` holds time-coded dialogue and place cards. A `speaker` matches a named formation; its commander performs during those cues. Six stereo stems are embedded. The MP4 has burned-in English captions and a normalized SFX mix; it has no voices or music.

## Geography and continuity

- The two camps lie on opposite sides of a river, with gates 194 m apart and three crossings spaced 38 m apart. The staging area extends roughly 170 × 220 m including the tree line. The river and decks are visual terrain, not simulated water or destructible bridges.
- Six companies of 192, two commanders and six signal officers share one simulation. Each company belongs to one side, so allies can separate without starting enemy clashes. The animated command flags and the smaller formation standards stay attached to their carriers.
- 0–41 s: Arin and Veda address their troops. 41–51 s: west and east commands relay the signal. 51–78 s: march and overhead reveal. 78–103 s: fighting at three crossings. 103–120 s: the commanders call a ceasefire, the command flags change to white and the spears lower.
- The first framing pass lost the commanders after crowd contact displaced them. Reframing against their solved positions restored both. Five of 42 burst centers are outside the camera view, including two during the commander returns. The action continues off camera. 524 clash events are proximity-driven, not 524 individually authored duels.

## Reproduction

Use `node --import tsx scripts/three-fords.ts OUTPUT MODE` in the repository. Use a fresh output directory. Run `plan` for world data, simulation checkpoints, audit and sound events; `check` for sampled RGBA frames; `render` for 24 numbered five-second MP4s; `mix F:/SFX/Individual` for project, captions, mix notes and master WAV. Render accepts zero-based segment indices for selective repairs. Rerun plan if staging or camera changes. The effect files are local and not included as individual source assets in the repository.

In the output directory, concatenate the segments in numeric order and add the mix and titles:

```powershell
0..23 | ForEach-Object { "file '$_.mp4'" } | Set-Content timeline.txt -Encoding ascii
ffmpeg -n -f concat -safe 0 -i timeline.txt -i Master.wav -vf "subtitles=Three-Fords.srt:force_style='FontName=Arial,Fontsize=17,Bold=1,Outline=1.4,Shadow=0,MarginV=24'" -af "loudnorm=I=-17:TP=-1.8:LRA=11,aresample=48000" -c:v libx264 -crf 16 -preset fast -pix_fmt yuv420p -r 30 -c:a aac -b:a 256k -ar 48000 -t 120 -movflags +faststart Three-Fords.mp4
```

## Verification

Each parallel render resumed the preceding simulation state and matched the sequential end-state hash. A separate replay using the restored pack and Studio's random-access evaluator matched all 24 checkpoints and six out-of-order seeks. All 4,176,000 actor-frame records retained ID, group and flag assignments. Closest root distance was 0.692 m; this does not measure weapon or garment intersection. The simulation and replay measurement excludes rendering. It does not establish real-time playback.

The encoded master decoded without errors: H.264 1280 × 720, 30 fps, 3,600 frames; AAC stereo 48 kHz, 120 seconds, −15.2 LUFS integrated, −1.5 dBTP. No freeze ≥0.6 s or black interval ≥0.3 s was detected. The sampled contact sheet shows consistent team colors and geography. The ranks still look uniform, battle smoke is stylized, and individual background soldiers share a procedural rig. The commander gestures are timed to captions, not phonemes.
