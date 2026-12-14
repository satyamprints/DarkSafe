# Engine and testing guide

## Source map

| File | Responsibility |
| --- | --- |
| manifest.json | Browser entry points, storage permission and script order |
| engine/validator.js | Colour parsing, alpha compositing, visibility, contrast, scoring and rollback limits |
| engine/transform.js | Dynamic stylesheet, repair rules, isolation and cleanup |
| content.js | Sampling, baseline comparison, recovery, observation and site preferences |
| popup/ | Display and controls connected to the active tab by extension messages |
| demo/ and start_demo.py | Local scenarios and optional loopback server |
| tests/smoke.cjs | Browser integration test and contrast sanity checks |

## How a decision is made

The engine pauses its stylesheet, collects up to 650 visible candidates and reads original styles. It prioritises changed nodes and bounds the main walk to 2,400 descendants. Native-dark detection is established at the top of the page and retained while scrolling, so a dark footer cannot independently switch modes. A 180 ms timer groups DOM, pointer, focus, scroll, resize and animation-end changes. A lightweight visible-candidate check also catches style changes made through CSSOM APIs, which do not emit DOM mutations.

The transformer attaches temporary high-specificity selectors and CSS rules, leaving inline declarations intact. It also checks and corrects generated text and list markers. The validator reads styles again, composites translucent backgrounds over ancestors and calculates (lighter luminance + 0.05) / (darker luminance + 0.05). Unsupported measurements are omitted and shown in the popup as partial protection. Ordinary text targets 4.5, large text 3, and measurable icon paint and control edges 3. Large means 24 CSS pixels or 18.66 at weight 700 or higher.

Each measured ratio is divided by its target. A new failure occurs below 1 if the baseline passed or the normalised result fell by more than 0.05. A bright surface above luminance 0.65 is a separate dark-theme check. Recovery remeasures after recolouring and after component isolation. Restored islands may stay bright.

## Score and rollback

Each evaluated row weighs 1, or 2 for links and controls. Let r be its lowest normalised non-surface ratio, capped at 1. A failing row loses 1 − 0.5 × r of its weight. An unresolved transformed row loses an additional 0.35 of its weight. The score is 100 times the remaining weight fraction, rounded and floored at zero. Surface-only rows contribute weight, so the number is a heuristic.

With protection on, any remaining interactive text or boundary contrast regression, more than 10% unresolved rows or a score drop of at least 12 points triggers rollback. Tune fraction and drop in engine/validator.js. A serious button failure can therefore override a high score, and the popup names a failed boundary separately from unreadable text.

Remembered rollback data stays in browser-local storage and is scoped to a hostname plus a hash of the route path. This prevents a failure on one page from blocking other pages on the same host without persisting the raw path.

## Run the tests

Use Node.js and a Chromium or Chrome for Testing executable supporting unpacked extensions. From the root in PowerShell, install the test-only dependency and set the executable path.

```powershell
npm install --no-save --package-lock=false playwright-core
$env:CHROMIUM = Read-Host 'Full path to Chromium executable'
node tests/smoke.cjs
node tests/robustness.cjs
```

The test creates a temporary profile, starts a loopback server and expects PASS. It exercises the three scenarios, popup metrics, restore, persistence, retry, inserted content, image filtering, native theme detection and two contrast endpoints. For manual checks, follow [HOW_TO.md](HOW_TO.md). Check focus states, artwork and layout separately. The test does not compare pixels or establish universal browser compatibility.

## Reporting a problem

Include browser version, viewport size, reproduction steps, expected behaviour, actual popup counts and whether Restore fixes it. Share a minimal HTML example or public URL when possible. Remove personal information from screenshots and URLs.

## Package the extension

Run `python package_release.py` to produce the runtime ZIP. Extract it and set `EXTENSION_DIR` to the absolute extracted folder before running both suites to test the packaged build. The extension uses a constructed stylesheet, a temporary transition guard and viewport sampling to reach deep scroll positions. A page with no measurable content retains its original colours. An unmeasurable interactive regression or persistently bright document surface can also trigger rollback.
