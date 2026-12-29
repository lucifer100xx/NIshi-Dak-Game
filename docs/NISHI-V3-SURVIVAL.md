# V3 fair survival — Phase 1–2

Player-reported issue: persistent pursuit and sudden close attacks make forest exploration frustrating. Keep the horror, but teach the rules and allow recovery.

- Enemy detection cause is exposed in the bilingual HUD: noise, lantern, visual contact, answered false call, scripted encounter.
- Scripted chase enters a 2.8s warning state, with frozen time during blocking dialogue, no teleport of already-visible Nishi, and grace protection.
- Sustained close contact is required for attack (Story/assisted 1.85s; Normal 1.2s; Nightmare 0.65s).
- Story/assisted chase cannot last longer than 18s, Normal 25s; lost line of sight can retire pursuit sooner. Nightmare retains a more demanding chase.
- Retreat provides a 35s Story/assisted, 20s Normal, 10s Nightmare calm window, including on reaching a safe zone. Deliberately answering a false call can interrupt calm.
- Survival guide automatically opens on first Chapter 2 exploration after the dialogue, and remains accessible manually. It explains warning, sound, light, false calls, shelters, and calm. Existing chapter mission directions, contextual actions, and skip-after-three remain.
- Previously verified touch input correction is included: C is an additional shelter action near concealment; touch crouch stays independent, joystick wrapper/capture cleanup fixes.
- Save schema, story flags, chapter gates, existing soundtrack/voice clips and Stats tracker unchanged.

## Verification
Run the actual EnemyAI + player integration tests:
```sh
node --import tsx tests/fair-chase.qa.ts
node --import tsx tests/shelter-ai.qa.ts
node --import tsx tests/mission-skip.qa.ts
node --import tsx tests/mobile-controls.qa.ts
npm test
npm run lint
npm run build
```
Full physical mobile/device playthrough is still required. New face/animation, positional horror effects, additional voiced lines and chapter encounter polish remain next milestones.

## Phase 3–4 checkpoint

- All three actual procedural entity rigs retain form anatomy and now use a named mouth expression pivot with ramped, asymmetrical warning/chase expression; Stalker/Wraith have additional cheek hollows and facial folds. Actual Three.js rig integration QA verified active expression motion and finite height bounds (1.77m Mimic, 2.09m Stalker, 2.61m Wraith).
- Three original non-musical threat cues: anklet, rasping breath, hollow knock. Direction reflects Nishi's actual side; volume reflects proximity. Routed to existing horror effects volume/limiter; capped pacing, reduce loud sounds, no cue scheduling during active dialogue, and node cleanup. Voice recording assets remain unchanged; slightly stronger dialogue ducking reduces competing environment/music. Calm also suppresses threat-related flickering and proximity fear.
- Waveforms verified across 22.05/44.1/48kHz; mock Web Audio routing confirms positional pan, reduced-loud setting, ducked and suspended silence, cleanup. No newly generated Bengali voice recording yet. Actual listening/native GPU/device test still required.
- Chapter 2 guide additionally explains the story's imitation and clue discovery mechanic.
- Run `node --import tsx tests/nishi-expression.qa.ts` and `node --import tsx tests/nishi-audio-route.qa.ts` for additional regression. `npm test` now passes 29 tests.


## Phase 5 — finite stone distraction

- Tap **ঢিল / Stone** when shown, or press **G** on desktop. A pair of short spatial impact sounds lures a nearby searching/listening/stalking enemy to a reachable point behind the player. Existing awareness and detection remain active.
- Uses a 16-second simulation-time cooldown. Blocked during a close attack, chase, scripted forced pursuit, hiding, safe zones, retreat/calm, inactive or distant enemies, puzzles, cinematics, blocking dialogue, photo mode and other gameplay locks. No story flags, inventory, puzzles, mandatory route or ending are altered.
- Validated real engine and EnemyAI methods, input edges, React mobile control markup, chapter 2/3 wrong/correct/stale puzzle choices, clue idempotence and checkpoint calls. Real mobile WebGL taps not yet verified.


## Phase 6 — campaign continuity and finale regression

- Checkpoint resume now uses the authored spawn only for the exact chapter entry ID, not any ID ending in `_start`; the Chapter 2 chase checkpoint restores its saved coordinates.
- Normal chapter completion/Continue carries the actual collected evidence, calls, inventory, difficulty, failure history, assisted chapters, dialogue and memories rather than fabricating earlier chapter defaults. Reopening a completed chapter checkpoint safely advances to the next stage; replay leaves the primary save untouched. Restart resets the current chapter challenges without inventing missed evidence from previous chapters or erasing cumulative call/failure counts.
- Chapter 6's final decision requires the illusion gate and an unresolved choice. Save at the banyan before choosing an ending; the earlier bridge checkpoint does not overwrite this safe decision checkpoint. The final skip keeps collected evidence and difficulty, resets the current failure count, and still requires the player's final choice.
- Real engine QA with rendering mocked covers chapter 4–6 puzzle wrong/correct/stale choices, gates/colliders/checkpoints, all three ending branches, cutscene callbacks and profile unlocks, evidence gating, campaign transitions and final skip. Run `node --import tsx tests/late-chapter.qa.ts` and `node --import tsx tests/campaign-progress.qa.ts`.
- No native-device or live WebGL interaction acceptance claim. Verify physical touch gameplay before release.

## Final readiness: weak-network voice handling

A stalled manifest request, audio fetch/decode, or suspended Web Audio context previously could leave a blocking story line in LOADING_AUDIO indefinitely. Manifest fetch now has a 4.5s deadline and temporary failure retry backoff; audio fetch/decode gets a 7.5s deadline with AbortSignal; subtitles-only mode bypasses the manifest request. A 13s active-play watchdog releases a line to its full reading timer, revokes the voice lease, and ignores late decode. Paused time does not count toward the watchdog. Failed manifest loads can recover after reconnect without reloading the game.

33/33 automated tests, TypeScript and production build pass; all ten supplemental real-engine/SSR/audio QA scripts re-run successfully. The production bundle excludes the dev QA helper and contains all 101 existing generated voice files with no invalid file/ID mismatch (Nishi 18/18; two optional elder Rahim lines still missing). Native-device playthrough, actual listening and new voice recordings are not verified.

## Release polish: chapter startup and Prologue interruption recovery

- Optional asset manifests fetch concurrently with a four-second deadline, including JSON reads; failed requests abort, and complete offline failures retry after a short backoff rather than permanently caching an empty catalog. The game already ships procedural replacements for its environment and character assets.
- Chapter asset preloading has a 6.5-second upper bound. A rejected or hanging preload starts the built-in scene; a superseded loading request cannot reopen its old chapter, emit stale progress, or overwrite a more recent chapter after returning to the menu.
- Dadi’s warning marks the Prologue complete only after the blocking dialogue finishes (or the explicit dialogue Skip is used), and writes the durable completion checkpoint before the title card. Closing the game during the title card can safely resume Chapter 1 with actual story flags, difficulty, inventory, and dialogue history. Replay still leaves the primary save untouched.
- Run `node --import tsx tests/chapter-loading.qa.ts` and `node --import tsx tests/prologue-continuity.qa.ts`. These exercise actual loading entry points, manifest/network deadline, late callback ordering, the real dialogue controller and save transition with rendering mocked. Full phone walkthrough remains separate.

## Next quality milestone — exploration, fair navigation and adaptive rendering

- Shelter advice now evaluates nearby authored hiding triggers, line of sight to each trigger and distance of both the route and destination from the actual Nishi position. It no longer recommends a distant or blocked shelter as reachable. Story/assisted forced chases can still use nearby enclosed shelter; challenge mode directs the player toward the authored forward safe zone. If no refuge is suitable, the HUD advises moving away instead of blindly directing right. Hiding does not advise exiting merely because the enemy is far away while a chase remains active. Calm advice distinguishes a hidden player from a moving player.
- The mission HUD computes the survival route once per snapshot, with separate danger/calm colors and bilingual labels. Full guide, scene progression, inventory, three-attempt skip, primary/replay save behavior remain unchanged.
- Three additional optional observations (school veranda, cellar lantern, banyan lights), tied to existing scenery; they do not alter evidence or endings and only appear when a mandatory interaction/hiding does not take precedence.
- Ambient scares cannot queue during warning, chase, retreat, hiding, safe zones, active story voice or a false-call prompt. After a safe/voice window, the director leaves a short settling interval; two distinct original wet-footstep impacts honor positional horror effects, volume and accessibility. No existing music or dialogue has been replaced. Two earlier optional Rahim voice recordings still pending.
- Auto quality reduces render scale in small steps after sustained slow frames, before requesting the existing Low fallback. Sustained headroom restores resolution gradually; explicit Low/Medium/High/Cinematic settings and the existing software-renderer pixel cap remain unchanged. No native-device FPS claim: test on a real phone before release.
- Regression verification: 42 automated tests plus real engine, controller, puzzle, save/replay, audio routing, horror pacing and survival-route QA scripts. TypeScript and source production build. Local test checkout uses procedural scene fallback and existing portrait assets; published repo retains all original audio, art and manifests.
- Local 480×270 touch-viewport software WebGL smoke: actual Chapter 2 survival guide opened and its Continue button resumed play, real D input moved Arif, nearby shelter guidance appeared, and Chapter 6 loaded into PLAYING. Positive draw calls and no page exceptions. Dev replay/teleport used for scene access and advisory-state checks; this is not a complete natural campaign playthrough or native-device benchmark.
- Independent touch-input smoke: real Chromium touchStart/touchMove/touchEnd dragged the floating joystick and moved Arif from x=-37.50 to -35.36 without a page exception. Physical phone and actual in-scene Hide button remain unverified; the synthetic position did not expose that button.

## Campaign acceptance follow-up — mobile action and weak-network reliability

- With guidance enabled, when two available interactables overlap, the authored
  current mission target wins the context action. With guidance disabled the
  nearest item still wins. Unavailable and out-of-range targets are never forced.
  The Chapter 5 corridor intentionally says keep walking, not press action; the
  final illusion gate correctly displays Solve rather than Open.
- Mobile now offers a distinct one-shot shelter action when a mission interaction
  and hiding trigger overlap. It cannot activate a different nearby story object.
  Crouch, lantern, interact, hide and jump remain separate inputs. The existing
  PC C shortcut and difficulty rules remain unchanged.
- Production Vite builds generate a content-versioned service worker for matching
  HTML, JS/CSS, icons and small optimized portraits. Network-first navigation;
  offline fallback uses its own matching shell. Only NISHI caches are cleaned.
  Large artwork, MP3s and 3D media are not bulk downloaded. Offline audio remains
  subject to the existing subtitle fallback, not a promise of all recorded voices offline.
- Audited 101/103 registered MP3 paths and byte sizes against the repository;
  five sampled original recordings decode as mono 24 kHz. The sampled Nishi
  line measured -37.8 dB RMS, -16.7 dB peak versus -16.6 to -17.5 dB RMS
  for the sampled human characters. Quiet Nishi PCM now gets bounded playback
  gain (up to 3.5×; reduced-intensity/loudness setting at most 1.6×), without
  changing the recordings, creating extra voice sources, or overriding the
  volume slider/limiter. Existing single-source regression tests pass.
- Corrected the stale voice coverage report; the two optional Rahim lines remain
  pending. See docs/audio/REMAINING-VOICES.md for the existing Charon pipeline.
  No usable configured TTS access in this work environment.
- Final automated verification: 47 tests, 15 engine/SSR/audio QA scripts,
  including 38 sequential mission stages and 34 actual GameEngine context
  selection regressions across the Prologue and all six chapters. TypeScript,
  production build, and generated SW asset list pass. The local Chromium
  installed the full 20-entry shell and displayed the real game menu after
  network-off reload; final test locator matched both New Game and disabled
  Continue, so no claim of an offline full playthrough or physical phone performance.
- Additional real 480×270 software WebGL touch acceptance: Chapter 2 loaded into PLAYING. At the real tea-stall/key overlap, the authored false-call Ignore choice was selected in the UI, the dedicated mobile Hide button entered the actual tea-stall shelter, then the mobile Exit button left it. No page exceptions. Scene access was replay/QA teleport, not a natural end-to-end campaign.
