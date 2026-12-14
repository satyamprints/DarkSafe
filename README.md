# DarkSafe

**Dark mode that knows when to turn itself off.**

DarkSafe is a Manifest V3 extension for Chrome and Edge. It checks whether changing a page's colours makes text, buttons, links or icons harder to read. It tries to fix new problems, restores individual components when needed and rolls back the whole page if important problems remain.

## Install on desktop

1. Download and extract the [DarkSafe 1.1.3 extension ZIP](https://raw.githubusercontent.com/satyamprints/DarkSafe/main/DarkSafe-1.1.3.zip).
2. Open `chrome://extensions` in Chrome, `edge://extensions` in Edge or `brave://extensions` in Brave.
3. Enable **Developer mode**, select **Load unpacked** and choose the extracted folder containing `manifest.json`.
4. Pin DarkSafe and refresh any open webpages. Open **Guide** from the popup to manage saved sites.

The extension requires no account, build step or server. Python is needed only if you use the optional local demo launcher. See [INSTALL.txt](INSTALL.txt) for update and removal instructions.

## Run the local demo

1. Download the source ZIP and extract it, or clone this repository.
2. Open `chrome://extensions` or `edge://extensions`. Enable **Developer mode**, click **Load unpacked** and select the folder containing `manifest.json`.
3. Pin DarkSafe and refresh any tabs already open. No build or account is required.
4. On Windows with Python 3, double-click **Start-Demo.cmd**. On macOS or Linux run `python3 start_demo.py`. Keep the terminal open. The launcher chooses a free local port.

[How to use DarkSafe and troubleshoot it](HOW_TO.md) · [Project brief](PROJECT_BRIEF.md) · [Engine and testing guide](DEVELOPMENT.md)

## What to look for

| Demo | What the page does | Expected popup |
| --- | --- | --- |
| A · Compatible | A sign-up form adds new content while the artwork stays unchanged | Partially Protected |
| B · Repair | A button label and two SVG shapes keep dark paint on a dark surface | Automatically Repaired |
| C · Rollback | A button locks both its ink and its transparent background | Automatically Reverted |

Keep **Automatic protection** on and visit A, B and C in order. In C, open the popup after the original colours return to see why DarkSafe rolled back. After C, return to A and click **Retry dark mode** to clear the saved failure. All three pages share a hostname.

The demo uses ordinary CSS and exercises the same recovery logic as other pages.

## Privacy and coverage

The content script runs on HTTP and HTTPS pages and permitted local files to inspect page elements and apply a removable stylesheet. DarkSafe uses browser-local storage for preferences and failure summaries scoped to a hostname and route; route names are stored as hashes. No page contents or statistics are sent to a server. The optional demo server listens only on the local computer and serves the demo directory.

The score describes a sample of visible elements. It cannot certify accessibility. Images, gradients, overlays, canvas, embedded frames, closed shadow DOM and complex SVGs can be skipped or measured incorrectly. DarkSafe labels a page partially protected when content is unsupported.

With **Automatic protection** enabled, DarkSafe tries to repair readability problems and restores the original page automatically if serious problems remain. If you spot a problem DarkSafe missed, select **Restore original webpage** in the popup.
