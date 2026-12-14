# How to use DarkSafe

## Install and update

Follow the [installation steps](INSTALL.txt). Pick the extracted root folder, not the ZIP or the demo subfolder. Pin the extension from the browser's Extensions menu. After editing or replacing files, click Reload on the extension card, then refresh the webpage.

## Settings and saved sites

Select **Guide** in the popup or open the extension options. Use **Reset** beside a hostname to clear its override and failure report. An open tab may immediately run another check. The demo below is only in the full source tree.

## Settings and saved sites

Select **Guide** in the popup or open the extension options. Use **Reset** beside a hostname to clear its override and failure report. An open tab may immediately run another check. The demo below is only in the full source tree.

## Controls

| Control | Effect |
| --- | --- |
| Top switch | Enables or disables DarkSafe across sites |
| Hostname switch | Enables or disables this hostname. A remembered failure blocks conversion only on the route that failed |
| Automatic protection | Globally controls repair, isolation and rollback. With it off, dark styling can leave unreadable controls |
| Retry dark mode | Enables the master and site switches, clears the hostname's remembered failure and reruns analysis |
| Restore original webpage | Removes styling and disables the extension for this hostname |

For a single problematic site, use Restore. Switching off automatic protection affects other sites too. A native dark theme may be left unchanged.

## Two-minute walkthrough

Run `python start_demo.py` from the project root or use the platform shortcuts in the [README](README.md). If the browser opens a different profile, copy the printed URL to the browser with DarkSafe installed. Keep the entire demo visible and automatic protection enabled.

1. **A · Compatible** — Click Restore to show the light page, then Retry. Compare the artwork and scores. Submit **Join the walk** to see a newly inserted message get themed. The form stays on the page.
2. **B · Repair** — Temporarily turn automatic protection off. Look at the compass and button label. Turn it back on and compare them. The reference run repaired three elements, including two shapes inside one icon.
3. **C · Rollback** — The light page is intentional. Open the popup to see why the button triggered rollback. Refresh and show the remembered report.
4. **Reset** — Return to A, check protection is on and click Retry. Press Ctrl+C in the server window when finished.

## Read the popup

Original and Dark compare the same measurable sample. After rollback, Dark is the rejected attempt. A remembered report describes the previous failure on this route. A dash means no result is available. Evaluated and Unsupported are separate. Detected, Repaired and Unresolved count affected elements at different stages. Excluded counts restored components. These numbers need not add up. Partially Protected can indicate unsupported content, exclusions, unresolved issues or an empty sample.

## Troubleshooting

- **Connection refused or WinError 10013** — Restart the launcher and use its newly printed address. An older port can stop working. No fixed port is required.
- **No Python** — Open `demo/index.html` directly. Enable **Allow access to file URLs** in the extension's Details page first. All local files share one site setting. You can revoke this access after the demo.
- **Disabled on every page** — Check the master switch and site access, refresh a regular webpage and reopen the popup. Browser settings pages cannot run the content script.
- **Results differ** — Maximise the window, reset zoom, disable competing colour extensions and retry on A. DarkSafe rechecks after scrolling and interaction, but the score remains a sample and off-screen content is excluded until visited.
- **Remove DarkSafe** — Use Remove on the browser's extensions page and reload open tabs.
