# Meet me up — isolated display mock

A full-viewport community display, not a submission form or landing page. No backend, runtime dependencies, external requests, analytics or personal photos. All handles, names, Thai comments/captions, like counts and submissions are fictional. The images are **AI-generated fictional event scenes, not photographs of a real event or attendees**. The photo-post anatomy follows the supplied reference (avatar/header, image, action row, likes and handle-prefixed caption), not its real account identity. **Visual/product acceptance remains Mahiro-owned.**

## Run

```sh
python3 -m http.server 4181 --bind 127.0.0.1 -d apps/meet-me-up
```

Open <http://127.0.0.1:4181>. No install or build step. Serve over HTTP for ES modules. `apps/signal-wall/` is not used at runtime or modified.

## Current presentation behavior

- Every rail/featured post is a **9:16 portrait card**, fitted to its actual available container width and height. Typography, avatar and spacing use the card's real width through container units. Reference-derived internal heights are **21.75% of card width for the header, 122.73% for the photo and 33.3% for the body** (approximately 12.23% / 69.03% / 18.73% of card height). No transform scaling, image distortion or landscape variant.
- Twelve initial posts move right to left at **32 CSS pixels/second**, with identical repeated groups covering the viewport seamlessly. Four later arrivals bring the demo to sixteen fictional posts. Each has a distinct local Softfolk portrait and a playful short Thai caption with emoji; four synthetic event images repeat across the set. More mock posts do not imply more distinct photo scenes.
- The rail reserves `clamp(36px, 8svh, 120px)` per side (20px below 570px viewport height). The spotlight fills the available height when the viewport width allows. Both retain 9:16 geometry without scaling and use centered cover cropping, so portrait source images are visibly cropped.
- Header includes avatar, handle, Location Unknown and decorative menu dots. Below the photo are decorative heart/comment/send/bookmark shapes, fictional likes and the handle-prefixed Thai caption; the old signature/divider is removed. These shapes are not buttons and do not imply interactive social functionality.
- Timed fictional submissions arrive at **8, 10, 11 and 62 seconds** of active presentation time. The first three demonstrate overlapping submissions; there are no invented queue entries or repeated arrivals after the four-item demo.
- Each arrival follows **320 ms entry → 10,000 ms fully settled hold → 220 ms exit**. Entry/exit are additional time, never deducted from reading time. Delayed-frame overshoot is discarded at every phase boundary, never charged to a not-yet-rendered phase/user.
- The rail freezes throughout the FIFO batch. Each arrival joins the rail only after its own hold and exit. Completed posts remain in the endless slider. When the queue drains, the rail resumes from the same pixel phase.
- **Segmented story indicator:** one equal-width segment per real arrival in the continuous batch, in FIFO order. Completed segments stay full, the current segment fills from 0% to 100% over its settled ten seconds, and waiting segments stay empty. New submissions append segments without resetting elapsed time. Completed portions remain through queued handoffs; draining clears the batch, so the later isolated arrival starts with one segment. No placeholders or fake waiting users.
- The visible **Meet me up heading, New arrival label, running/waiting status and Pause display button are removed from the DOM**, along with their styles/listener and the unused pause state. This is an unattended display with no interactive controls, not a hidden playback control. Main/section accessible names still identify the display and featured arrival.
- A hidden document suspends all active presentation time, including transitions and the mock arrival schedule. Foregrounding resumes without catch-up. Reduced motion stops the rail and uses direct arrival/handoff with full ten-second holds. Segments remain visible: completed segments are full, the current segment has a static tinted track (its moving fill is hidden), and waiting segments remain empty. Live preference changes snap decorative entry/exit without resetting remaining hold time.
- All four local event images and sixteen Softfolk portraits are decoded sequentially and the local font is ready before starting the clock. Bounded startup requests avoid overloading a simple local HTTP server. Load failure is announced through the screen-reader status region instead of advancing an empty display.
- Screen readers retain one non-duplicated member list and a polite announcement for each featured arrival. Repeated rail copies and the decorative story indicator are hidden from accessibility APIs. Handles and captions identify fictional demo members; avatars are decorative beside their handles. Synthetic image alt text explicitly identifies fictional AI-generated event attendees.

## Arrival transitions

A single RAF presentation clock owns phase, hold, schedule and rendered opacity. Spotlight transitions fade without vertical movement, bounce, scale or zoom.

- **Entry:** from the rail, the warm matte establishes over 120 ms, then the post enters over 200 ms with cubic deceleration. Within a queue, the matte stays opaque and content enters over 320 ms. Dense rail/spotlight photographs never overlap.
- **Hold:** content is fully opaque and unmoving; only the current segment's reading-time fill advances (except in reduced motion).
- **Exit:** content dissolves with quadratic acceleration. The exit path is latched at the settled-hold boundary: if another post is already queued, the matte remains opaque; otherwise content clears in 140 ms, then the matte reveals the frozen rail over 80 ms. An arrival during that final exit cannot retarget it or resurrect the outgoing photo. It remains in the same FIFO batch, then uses rail-style entry to re-establish the matte continuously before revealing its photo. The rail stays frozen throughout. Insertion/handoff occurs after exit; movement resumes on the next active frame only when the batch drains.
- **Interruption:** actual document hiding freezes every phase. A long visible frame completes at most the currently displayed phase, so even a 70-second stall cannot consume an unseen hold or skip a queued user. Navigation destroys the page clock; there are no transition listeners to tear down.

## Files and asset provenance

- `engine.mjs`: deterministic FIFO/timing owner and continuous-batch segment identities.
- `app.js`: local schedule, readiness, RAF/visibility/reduced-motion integration, story segments and announcements.
- `styles.css`, `index.html`: responsive display and portrait presentation.
- `engine.test.mjs`, `verify.mjs`: unit and rendered Chrome writer checks.
- `assets/event-{1,2,3,4}.png`: unmodified raw PNG outputs copied from `/tmp/meet-me-up-expo/`, Imagegen Studio job `job_7eb871598bcc21ac7d3d107a6bdbb9bd`. Generated from the directly attached human reference `/Users/mahiro/Desktop/Screenshot 2569-11-05 at 11.39.40.png` by the separate asset lane. All four outputs were opened directly before integration. They depict **synthetic fictional expo-booth attendees**, yellow sticky-note walls, illustrated character standees and tabletop activities; they are not real event documentation. They are related booth-scene variants, not broad event/location diversity. Raw files remain locally reviewable at their app asset URLs; no conversion or pixel edits were applied. Human visual acceptance and likeness/artwork rights review remain open. Earlier rejected café outputs from `/tmp/meet-me-up-generated/` are not bundled or used.
- `assets/softfolk/*.png`: sixteen unmodified 256×256 portraits copied from `/Users/mahiro/ghq/github.com/mahirocoko/softfolk/assets/<identity>/<costume>.png`. Filename encodes original identity and costume. Selected people: Aoi/everyday, Juno/signature, Kai/work, Mira/yukata, Zuri/everyday, Omar/formal, Ines/signature, Sora/everyday, Noa/work and Lumi/yukata. Selected pals: Moon Cat/signature, Cloud Bunny/everyday, Moss Capybara/signature, Rain Frog/yukata, Ember Fox/everyday and Honey Bear/work. The source README and LICENSE identify **CC0 1.0 Universal**; its complete license is preserved at `assets/softfolk/LICENSE`. These portraits are not identities of the synthetic pictured attendees.
- `assets/{plaza,courtyard,terrace,arcade}.webp`: earlier provisional illustration copies retained as unused historical assets, no longer requested by the runtime. Original provenance: `../signal-wall/assets/studio/PROVENANCE.md`, job `job_3c686ffa5b5ef4a0cdd6ddf09c7795e1`; these were awaiting review, not accepted event photos.
- `assets/noto-sans-thai-500.ttf`: existing locally bundled font copied from signal-wall; accompanying `assets/OFL.txt` preserves its license.

Raw event PNG SHA-256 (verified after copying):

```text
f0f6cad03d655d762f0a825902a944e701a0315cf8a42af9519f9b218c2ac737  event-1.png
c2ef50becef3599af6c23b8977428b401ee94d3c2621be0d4718ce5073344c91  event-2.png
6adb7fef4473b5167ac085d87424a3ecd0b14bd256c2ca4f6a7e57bf297852e8  event-3.png
89eb85a6f698fadafa358efdceaaa122e43121215a6624db0eeb2a9ab036020a  event-4.png
```

## Reproducible writer checks

```sh
node apps/meet-me-up/engine.test.mjs
# Already-authorized isolated Chrome DevTools endpoint, not a personal profile.
MEET_CDP=http://127.0.0.1:9341 MEET_URL=http://127.0.0.1:4181/ \
  node apps/meet-me-up/verify.mjs /tmp/meet-me-up-9x16
npx --no-install prettier --check 'apps/meet-me-up/*.{html,css,js,mjs}'
```

`verify.mjs` creates/closes only its temporary tab. Runtime has no dependencies; verification uses Node 22+'s built-in WebSocket. Writer checks use the existing separate headless Chrome with `/tmp/meet-me-up-chrome`, not a personal profile. Browser cache is disabled for source fidelity.

Current writer checks pass at **1440×900, 1920×1080, 3840×2160, 390×844, 320×740, 320×400, 844×390 and 740×320**:

- Real app RAF/render-path assertions at exact boundaries: one segment before the second arrival, then two and three after live additions; current fill is preserved at 16.8%/26.8%, waiting fills are empty. Actual segment rectangles have equal widths, distinct gaps and nonzero contained dimensions; fill widths match elapsed fractions.
- Three-user FIFO, 9,999/10,000 ms hold boundaries, completed segments retained on subsequent posts, all segments removed when drained, and a fresh one-segment batch for the later arrival. Four arrivals are tested together after a stalled frame. Unit tests additionally cover appending after a completed handoff and during the last exit, deduplication and a fresh batch after drain.
- Frozen rail throughout the batch, insertion after exit, same-position resume, two full wrap boundaries per viewport, repeated group identity and complete viewport coverage.
- Live resizing through short landscape, mobile and 4K preserves queue/phase/hold and segment state. All rail and featured cards retain a measured 0.5625 aspect ratio, contained actual text lines, no header/photo/body overlap and no clipped vertical overflow. Header/photo/body fractions are checked against 12.23% / 69.03% / 18.73%. Both modes fill the available height unless viewport width constrains 9:16 fit; the rail's reserved vertical margins remain. Images retain undistorted cover fitting.
- Actual background-tab visibility freezes entry, hold and exit across 70,000 ms test-clock gaps. Long visible-frame tests preserve full subsequent holds. Live reduced-motion changes cover entry, partial hold and exit; the static reduced-motion segment is checked in the rendered DOM.
- Removed headings/labels/status/footer and zero buttons are asserted; all sixteen fictional handles/names/Thai captions and the accessible member list are checked. Images decode; no horizontal page overflow, transform scale, browser exceptions or failed requests.
- Native (unmocked) RAF entrance samples on desktop/mobile check monotonic opacity, settled hold and frozen rail. Frame gaps are recorded, not claimed as a cross-device performance budget.

Current 9:16 writer evidence: `/tmp/meet-me-up-9x16/checks.json`, per-viewport PNGs (including `-live-addition`, `-queue`, `-completed-segment`, transition midpoints and `-reduced-arrival`) and `native-*-frames.json`. Desktop slider, desktop three-segment queue and mobile completed-segment captures were directly inspected for the current card/Softfolk/event-image candidate. Other state/viewport PNGs are captured for human inspection. These are writer checks, not independent acceptance, a pixel-match claim or a video-based motion-feel verdict. No commit, publication, deployment or dependency installation.

### Final-exit live-arrival regression

Follow-up writer evidence: `/tmp/meet-me-up-exit-handoff-fix/`. Rendered tests submit a real second object at **60 ms and 180 ms** of the first post's final 220 ms exit. Submission leaves outgoing opacity, translation and matte unchanged; subsequent samples remain monotonic through exit and rail-style re-entry. In the late case the outgoing opacity stays **0** and matte stays **0.75** at submission, rather than jumping to roughly 0.33/1. The successor starts at zero opacity/matte and zero elapsed hold, retains the completed segment and receives a full 10,000 ms hold before FIFO insertion. Per-case PNGs and `exit-*-samples.json` accompany `checks.json`. The full eight-viewport, background/reduced-motion, stalled-frame and native-RAF suite also passes. This is writer evidence, not independent visual acceptance.

### Earlier checkpoints (historical, superseded UI)

Earlier writer evidence remains under `/tmp/meet-me-up-unslop-{before,after}/`, `/tmp/meet-me-up-stall-fix/`, `/tmp/meet-me-up-motion/`, `/tmp/meet-me-up-short-{before,after}/` and `/tmp/meet-me-up-ratio/`. Those checkpoints covered information cleanup, no skipped holds after stalls, bounded entry/exit, short-height text containment and fixed portrait geometry. They still included the now-removed playback/status UI and single progress rule; they do not describe the current control or segment contract. The current suite preserves those applicable timing/geometry/content checks while removing obsolete button assertions.

## Remaining gates

Mahiro owns final visual/product/motion acceptance. Artwork rights, physical devices, assistive-technology behavior, high-DPR, non-Chrome and sustained/throttled performance remain unverified. Fixed fictional captions are tested, not arbitrary long submissions, browser zoom or unbounded arrival counts. Very large batches will necessarily make individual segments narrow; there is no fabricated overflow count or segment cap.

Short landscape necessarily yields small text when the entire 9:16 portrait must fit vertically; containment is not a minimum-readability guarantee. Increasing minimum type size would require a larger scrolling card or more space rather than breaking the ratio. Images retain the existing cover crop, not every source-image edge. Hidden tabs intentionally freeze; a stalled visible main thread may drop animation frames but cannot spend a newly selected feature's hold before rendering it.
