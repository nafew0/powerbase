# Mobile app design

Approved by Nafew on 23 December 2026. The live, tappable version is the [PowerBase mobile app design canvas](https://claude.ai/artifact/PFJFCTphjcx4Bwh1C9iF2E) (private to Nafew). This folder keeps the source, so the app can be built from it without the canvas.

![Every screen](overview.jpg)

## The idea

The logo is an arc with a starburst at its tip. The whole app comes from that.

| Element | Rule |
| --- | --- |
| Tab bar | A curved horizon. The starburst glides along it to the active tab. |
| Progress | An arc with the spark at its head: countdowns, full-profile progress, lessons, application steps. |
| Members | Planets with initials (or a photo later). The ring is the best badge this week. |
| Directory | Opens as a sky: badge holders on the inner orbit, then verified and invited, then everyone else. A list view is one tap away. |
| Saved contacts | The member's own constellation, with a private note on each person. |
| Feed | Posts sit on the sky with thin dividers. Cards are kept for things that need an action. |

Colours, type and the reward tiers stay as in `docs/DESIGN.md`. Everything has a reduced-motion version, and tap areas are at least 44 px.

## Files

- `src/<Screen>.html`: one file per screen. The first line is its title, then the markup in a short style notation (`build.py` lists it), then the behaviour after `@@js`.
- `build.py`: turns them into full pages. Run `python3 docs/design/mobile/build.py`, then open `out/Main.dc.html`. It needs the root `node_modules` for icons.
- `fx.js`: confetti, flying coins and sounds. `preview.js`: a small stand-in for the canvas's own runtime.

People, posts and numbers are samples. The community rules are a draft for Dylan to replace. The canvas is not updated from this folder: when a design changes there, update it here too.
