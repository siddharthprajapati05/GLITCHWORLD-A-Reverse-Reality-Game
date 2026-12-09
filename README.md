# GLITCHWORLD

**Escape the Broken Reality**  
Every mistake changes the world.

A single-player cinematic puzzle-platformer about Subject 017 and ECHO, the facility intelligence overseeing a broken reality experiment. Ten authored chapters use branching rooms, physical platforming and clues recorded in a persistent journal. Bad decisions can expose new routes. The final gateway has three discoverable endings.

## Screenshots

![GLITCHWORLD main menu](docs/Homepage.png)

*Main menu*

![Subject 017 exploring Containment in Chapter 1, The Awakening](docs/gameplay.png)

*Chapter 1 gameplay*

![The in-game How to Play screen showing the keyboard controls](docs/how%20to%20play.png)

*How to Play screen*

![The GLITCHWORLD chapter selection screen](docs/level-selection.png)

*Level selection*

## How to play

1. [Run the game locally](#run-locally) in a desktop browser and select **New Game**. Press **Enter** or **Esc** to skip the intro. Select **Continue** on later visits to resume from your saved checkpoint.
2. In **The Awakening**, move right with **D** or **→** and jump over obstacles with **Space**. Approach the damaged monitor and press **E** when the interaction prompt appears.
3. Read the research document farther into the room before choosing among the three marked doors. Use **E** to inspect clues and open doors. Follow the objective shown on screen as you explore later chapters.
4. Press **J** to review discovered clues, **H** for a progressive hint when hints are enabled, or **R** to restart the current checkpoint. Later chapters introduce gravity reversal and reality shifting.

See [Controls](#controls) for the full keyboard reference.

## Run locally

Use Node.js 22.12+ and npm. The first install needs access to the npm registry. The game runs locally in a desktop browser without a backend, account, API key or remote asset requests.

```sh
npm install
npm run dev
```

Open the address printed by Vite. Use the fullscreen icon on the main menu or the control in Settings to enter browser fullscreen.

```sh
npm run typecheck
npm run test
npm run build
npm exec vite preview
```

Deploy the contents of `dist/` to a static host. Vite uses relative asset paths, so the game can also live under a subpath.

## Controls

| Key | Action |
| --- | --- |
| A / D or Left / Right | Move |
| Space / W / Up | Jump, with height affected by release |
| S / Down | Crouch and move slowly |
| E | Interact |
| Q | Switch Normal / Shadow after unlock |
| F | Reverse gravity in a marked field after unlock |
| R | Restart the current checkpoint |
| J | Open or close the journal |
| H | Request the next contextual hint |
| Escape | Pause, resume, go back or skip the intro |
| M | Toggle mute |
| Enter | Activate the focused menu control or skip the intro |
| Arrow keys / W / S | Navigate menus |

## Chapters

1. **The Awakening** — containment, three marked doors and a maintenance detour.
2. **The Endless Corridor** — five repeatable passes that respond to observation.
3. **The Reflection** — mirror information, hazardous slabs and a glyph sequence.
4. **Broken Gravity** — inverted navigation and an opposed pair of relays.
5. **The Memory Pattern** — a timed five-glyph display, nine panels and an optional archive.
6. **Parallel Realities** — two sets of Matter collision geometry and a fracture to cross.
7. **The Previous Self** — a twelve-second recording and simultaneous pressure plates.
8. **The Corrupted World** — manual integrity controls and a third reality.
9. **Trust Nobody** — three decisions backed by independent evidence.
10. **The False Ending** — a victory that can be investigated, an escape route and a memory-gated conclusion.

## Architecture

React renders menus, the journal, settings and the HUD. Phaser 3 renders the 1280 × 720 world and scales it with FIT. Phaser’s Matter plugin owns the physics world. Vite bundles a static application and TypeScript runs in strict mode. The game mounts one Phaser instance and shares a campaign controller with React. The controller exposes state snapshots and an explicit scene interface for room loads, audiovisual cues and simulation pausing. The HUD publishes changes when the interaction prompt or status changes.

- `src/game/levels.ts` contains authored dimensions, room spawns, geometry, hazards, reality conditions, terminals and clues. Rectangle coordinates are top-left and device positions are at their mounting surface.
- `src/game/campaign.ts` owns puzzle rules, room transitions, lives, recovery, hints, journals, replay state and completion.
- `src/game/scene.ts` owns keyboard input, Matter bodies, coyote time, jump buffering, camera behavior and in-world interaction.
- `src/game/ghost.ts` samples and interpolates a bounded recording. Only designated plates read its position. A finished recording holds its final pose.
- `src/game/art.ts` and `audio.ts` generate original environment art, character poses, ambient layers and audio cues. Phaser Tweens animate glitch envelopes. The Canvas-compatible effect uses strips, channel offsets and particles.
- `src/app/` holds React views, control focus and visual styling.

### Add Level 11

1. Add a contiguous entry to `levels` with a stable ID, title, sector, three hints and a default `main` room. Choose the floor and spawn together. Each device needs a unique ID within its room.
2. Give devices an optional reality or corruption range when appropriate. Add environmental evidence before the decision it explains. For a side room, define a route in both directions and a valid spawn for each room.
3. Reuse `Campaign.flag`, `moveRoom`, `clue`, `memory` and `changeCorruption` within `Campaign.interact`. Document the valid solution and each recoverable failure in a test. To extend the campaign beyond the current endings, update ending behavior, the visual map, achievement thresholds and the completion summary.
4. Run configuration validation and exercise the route with real keyboard input. Check jump clearances, floor continuity in each reality, respawn positions and the exit condition.

### Saves and settings

`glitchworld.campaign.v1` stores a validated versioned JSON object with the safe chapter/room checkpoint, corridor stage, lives, corruption, active reality, flags, unlocked and completed chapters, clues, memory IDs, ending IDs, achievements, total active time and best per-level records. The checkpoint is a room entrance. It does not store an arbitrary player coordinate. A reload restores the last saved checkpoint and flags. Replay of an earlier chapter preserves the primary continue checkpoint. Manual checkpoint restart clears local flags and ghost recordings while retaining journal entries and collected memories. The corruption recovery room is temporary.

`glitchworld.settings.v1` stores audio, graphics and accessibility preferences. Missing or malformed saves return to the main menu with Continue disabled. The app can still run during a session when browser storage is unavailable.

### Art and audio licensing

The menu background was generated for this project and is included as a local JPEG. Playable-room visuals are drawn from original procedural geometry. Audio is synthesized at startup into Web Audio buffers and played by Phaser’s sound manager. The project contains no separately licensed music tracks, samples or font downloads.

### Verification and limitations

The 18 automated cases exercise the deterministic rules and configuration. These tests call the same campaign interactions used by the scene, which covers gating and state transitions independently of browser input. Browser sessions are still needed to verify physical traversal, recording timing, visual settings and viewport behavior end to end.

The project typecheck, all 18 Vitest tests and the Vite production build pass with the installed dependencies. The build warns about the size of the isolated Phaser chunk.

The visual glitch uses a Canvas-compatible effect. The project has no dedicated custom shader. Gameplay includes crouching, but no one-way platforms or drop-through action. A frame-rate target and session length are design goals and have not been measured on the target hardware.
