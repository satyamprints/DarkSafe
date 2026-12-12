# DarkSafe

**Dark mode that knows when to turn itself off.**

DarkSafe is a Manifest V3 extension for Chrome and Edge. It checks whether changing a page's colours makes text, buttons, links or icons harder to read. It tries to fix new problems, restores individual components when needed and rolls back the whole page if important problems remain.

## Install on desktop

Download the [DarkSafe 1.1.0 extension ZIP](DarkSafe-1.1.0.zip) and follow the [step-by-step installation instructions](INSTALL.txt). This ZIP contains the installable extension only; the source tree also contains the optional demo, tests and packaging script. Open **Guide** from the popup to manage saved sites.

## Try the source version in two minutes

1. Download the source ZIP and extract it, or clone this repository.
2. Open `chrome://extensions` or `edge://extensions`. Enable **Developer mode**, click **Load unpacked** and select the folder containing `manifest.json`.
3. Pin DarkSafe and refresh any tabs already open. No build or account is required.
4. On Windows with Python 3, double-click **Start-Demo.cmd**. On macOS or Linux run `python3 start_demo.py`. Keep the terminal open. The launcher chooses a free local port.

[How to use DarkSafe and troubleshoot it](HOW_TO.md) · [Project brief](PROJECT_BRIEF.md) · [Engine and testing guide](DEVELOPMENT.md)

## What to look for

| Demo | What the page does | Expected popup |
| --- | --- | --- |
| A · Compatible | A sign-up form adds new content while the artwork stays unchanged | Dark Mode Active |
| B · Repair | A button label and two SVG shapes keep dark paint on a dark surface | Automatically Repaired |
| C · Rollback | A button locks both its ink and its transparent background | Automatically Reverted |

The demo uses ordinary CSS. The extension has no scenario-specific branches. After C, return to A and click **Retry dark mode**. All three pages share a hostname and therefore the same saved failure.

## Privacy and coverage

The content script runs on HTTP and HTTPS pages and permitted local files to inspect page elements and apply a removable stylesheet. DarkSafe uses browser-local storage for preferences and per-hostname failure summaries. These records can reveal which hosts failed. No page contents or statistics are sent to a server. The optional demo server listens only on the local computer and serves the demo directory.

The score describes a sample of visible elements. It cannot certify accessibility. Gradients, overlays, animation, canvas, embedded frames, shadow DOM and complex SVGs can be skipped or measured incorrectly. Test important pages manually. Use **Restore original webpage** whenever the result looks wrong.
