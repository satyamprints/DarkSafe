# DarkSafe • Project brief

## Problem

A page can look fine in its original colours and lose an important action in dark mode. Imagine a booking button whose text stays dark when the surrounding card turns charcoal. The user has to find the cause, switch off the extension and try again.

## Approach

DarkSafe compares the same visible elements before and after applying a dark palette. It uses computed browser styles and WCAG contrast calculations. A pre-existing contrast issue only triggers contrast recovery when it worsens materially.

1. **Repair** individual colours, borders and icon paint.
2. **Isolate** a troublesome component by removing theme rules from its subtree and restoring its local appearance.
3. **Roll back** the page when interactive text or boundary contrast still fails, too many elements regress or the score falls sharply. Remember the failure for that route so other pages on the same host remain usable.

## Who benefits

People who use dark mode across mixed websites can keep it on while retaining a way back to the original page. The popup explains what changed and how much of the page the extension could evaluate.

## Evidence and limits

In the Chromium demo, the compatible page produced zero new issues. The second page repaired three elements. On the third, one unreadable button caused a rollback even though most of the page remained readable. These controlled examples illustrate the decisions. They do not estimate success rates across the web.

The extension uses vanilla JavaScript, CSS and HTML. Python is optional for the demo. No model, API key or backend is required. Future testing should cover real sites, keyboard focus, placeholder colours and more browser versions.

[Run the live demonstration](HOW_TO.md) · [Review the algorithm](DEVELOPMENT.md)
