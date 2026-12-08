# One Cut: Daily Divide

**One line. Two equal halves. A new shape every day.**

This repository contains the playable standalone version of **一刀封神** (*One Cut*), a portrait-oriented shape-splitting challenge. Draw one straight line to divide an irregular polygon into two areas as evenly as possible before the timer runs out.

## Play locally

Open `index.html` in a modern browser. The game works offline and has no build step, backend, or external assets. Use a finger on a phone or drag with a mouse on desktop.

1. Select a level and read its precision and time limits.
2. Wait for the countdown, inspect the shape, then drag and release to cut.
3. Compare the two areas and your result. Retry to improve your cut.

The standalone version includes 24 handcrafted levels across three chapters, untimed practice, four medal tiers, three collectible dagger appearances, a cut gallery, and local progress storage. Practice results do not unlock levels. Medals require precision and speed in the **same attempt**.

## How scoring works

Each polygon is triangulated. The engine clips every triangle to both sides of the cutting line and sums the areas, including disconnected pieces in concave shapes. Precision is the absolute difference between one side's share of the total area and 50%, measured in percentage points. A 49%:51% split has an error of 1 percentage point.

The timer includes inspection and dragging. A short or empty cut does not reset it. The first valid cut ends the attempt. The gallery stores the actual lines for best precision, fastest clear, and highest medal separately.

## Files

| Path | Purpose |
| --- | --- |
| `index.html` | Screens and controls |
| `style.css` | Portrait layout and visual design |
| `js/app.js` | Input, rendering, progress, and sound |
| `js/engine.js` | Geometry, awards, and records |
| `js/data.js` | Level geometry, limits, and dagger settings |
| `images/` | Local dagger artwork |
| `icon.png` | 300×300 icon |

## Reddit version status

The shared daily challenge and Reddit integration described by the project name are **planned, not implemented in this repository**. This standalone HTML game does not run as a Devvit Web app or inside a Reddit post. A hackathon submission would require a working Devvit port, a daily challenge, a root README describing the resulting app, and a playable demo post.

No license has been specified for this repository; please ask the author before reusing its code or artwork.
