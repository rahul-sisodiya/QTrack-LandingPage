# QTrack-LandingPage

QTrack is a local, scroll-driven clinic story. The page has eight chapters in one procedural clay city. The links to `/patient` and `/clinic` are placeholders.

## Run locally

```sh
npm ci
npm run dev
npm run lint
npm run build
```

Open the URL Vite prints. Add `?debug` to see story time, FPS, draw calls and triangles. Add `?poster` to preview the WebGL fallback. The runtime uses local artwork, fonts and optional models.

## Edit the story

- `src/story/chapters.ts` defines the copy, alignment, section lengths in small viewport heights, and the camera eye and look-at points.
- `src/story/theme.ts` contains the brand colors and character palettes. `src/style.css` contains typography, overlay colors, and responsive layout.
- `src/story/timeline.ts` maps the document's native scroll position into one labeled GSAP timeline. `src/scene/World.tsx` controls the camera, visibility windows and scene actions. A value like `4.25` means a quarter of the way through the front-desk chapter.
- `public/brand` contains the supplied light and dark wordmarks, app icon and standalone spinner SVG. The light header uses the supplied wordmark and the loading state uses the supplied loader component.

## Swap in a character

Place a local binary glTF at `public/models/patient.glb`, `public/models/receptionist.glb`, or `public/models/doctor.glb`. Each actor expects feet at the origin, +Y up, +Z forward, and an approximately 1.7-unit height. Use embedded textures and uncompressed glTF. The loader checks for each model file once and uses the procedural actor when absent. A replacement inherits scene placement, path movement and body bob. The primitive limb gestures require the procedural rig.

## Chapters

| Chapter | What plays on screen |
| --- | --- |
| Overview | The Q-ring floats over the clinic while patients approach. |
| The crowd | The receptionist sorts papers and the waiting room fills with restless patients. |
| The phone | A patient enters a number and one-time code and receives token A-14. |
| The line | The crowd gives way to numbered tokens on a teal path, with a live estimate. |
| The front desk | The receptionist sees three rooms and prints a walk-in token. |
| The doctor | A verification badge is applied, a phone alerts the patient, and the consultation ends with a prescription. |
| Trust | Privacy, a one-time code, hidden records and an audit trail orbit the clinic. |
| Skip the wait | The dots form a ring around the clinic and the patient and clinic links appear. |

## Browser checks

```sh
QTRACK_URL=http://127.0.0.1:5174/ node scripts/capture.mjs --refresh-posters
QTRACK_URL=http://127.0.0.1:5174/ node scripts/verify.mjs
```

The scripts use local Google Chrome on macOS by default. Set `CHROME_PATH` to override the executable. `QTRACK_SOFTWARE_GL=1` enables SwiftShader for screenshot capture. Screenshots in `docs/screens` cover the start, midpoint and end of each chapter at 1440×900 and 390×844. Startup displays the animated QTrack loader through the first live 3D frame. Regenerating posters updates the chapter images used when WebGL is unavailable.

## Verification notes

Playwright captures used local Chrome at desktop and mobile viewport sizes. Browser checks covered chapter jumps in both directions, keyboard activation and focus on the finale, the placeholder link destinations, and the chapter-specific poster when WebGL is unavailable. The mobile viewport measurements were taken on the same Mac as the desktop captures. A physical phone and a production GLB asset were unavailable for verification.

The renderer batches opaque city geometry and instances the waiting-room crowd. Per-chapter draw calls are generally within the target. At transitions where two scenes overlap, they can briefly exceed it. The next performance pass would focus on those overlaps and measure sustained frame times on a mid-range phone.

## Playback and navigation

Wheel and touch input use the browser's native scroll position, with a short GSAP scrub for the camera. React updates the story layout at chapter boundaries. The 3D frame loop handles camera movement, and the text fade updates on its own. Static scenery and sections of each character are batched. Rendering reduces pixel density gradually if a device sustains a low frame rate.

Scroll to play the story, or use the **Chapters** menu or labeled desktop rail to jump between scenes. The menu supports keyboard navigation and closes with Escape. **Skip the animation** moves focus to the finale, and **Replay the story** returns focus to the opening.

Run `QTRACK_URL=http://127.0.0.1:5174/ node scripts/benchmark.mjs` for a continuous ten-second scroll at each reference viewport. It reports average FPS and 95th-percentile frame time on the machine running Chrome.

Street traffic, pedestrians, tree canopies, and character gestures run on the scene clock. A family of ducks crosses while both lanes yield. The phone, ticket-printing, and consultation beats can finish while a viewer stays in their chapter. Scrolling backward revisits the scripted beats, while street activity continues independently. Reduced-motion preferences freeze the background loops and keep the story actions tied to scrolling.

The road and sidewalks extend beyond the camera framing. Street vehicles wrap at distant endpoints, pedestrians follow continuous sidewalk circuits, and the ducks walk the verges between crossings. The clinic and home have modeled ceilings and roofs. Vehicle meshes use a simpler version in the distance and share painted geometry and contact shadows.

The clinic and house façades are closed in exterior shots and fade during their interior views. The consultation roof uses the same cutaway treatment for the camera path and returns before the privacy shot. Privacy badges orbit above the rooftop equipment, and the finale mark uses the supplied logo's ink ring and teal plus.

## Time of day

The scene opens in Night mode. Open with `?preview=1` to show the Lighting menu for demos. Choose Auto there or open with `?lighting=auto` to select lighting from the visitor's local browser clock. Morning starts at 05:00, afternoon at 11:00, evening at 17:00, and night at 20:00. Each preset sets the sky, key and fill lights, and the direction and softness of projected shadows. Street lamps face the road and light the dusk and night scenes. Moving cars also cast headlight beams at night.

Add `?lighting=morning`, `?lighting=afternoon`, `?lighting=evening`, or `?lighting=night` to preview a preset directly. Run `node scripts/lighting.mjs` against the dev server to test the Night default and three Auto presets with simulated local times and capture the four scenes.

The street and pedestrian signals share the traffic clock. Amber appears as cars slow, red holds both lanes while the ducks cross, and green releases traffic once the crossing clears. The pedestrian signal shows the complementary wait and walk phases. Street lamps glow at dusk and at night.
