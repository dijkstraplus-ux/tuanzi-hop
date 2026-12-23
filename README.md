# Tuanzi Hop

English | [Chinese](README.zh-CN.md)

A one-button game for the wait while an agent works. Hold to wind Tuanzi up, let go, and it hops to the next thing on the desk: a keycap, a pile of books, a stack of cookies.

![Tuanzi Hop](pro.mira/cover.png)

## Play

- **Hold, then let go**: mouse, touch or the space bar. The longer you hold, the further it goes.
- **Land dead centre** and the points go up with every one in a row: 2, 4, 6, up to 12. Anywhere else on top is 1.
- **Rest a moment** on the coffee (+5) or the record player (+10).
- Things get smaller and further apart, and after a while some of them slide.
- `Enter` or a click starts again, `Esc` calls off a jump you are winding up.

There is no clock. A run waits for you, and picks up where it was after the page or Mira is closed.

## Open it

Press `Cmd/Ctrl+K` and type "Tuanzi Hop", or open it from the apps on the right bar. Pin it there to see your best score under its icon.

## The board of your space

Everyone in the same Mira space can share a board. Nobody is on it until they choose **Put me on it**, which stores their name and best score in the plugin's shared storage; **Take me off** removes them.

## Good to know

- No permissions, no network, no files. Sound is off until you turn it on.
- It follows light and dark, and turns off spins and particles when the system asks for reduced motion.
- It stops drawing when nothing moves or the page is out of sight.
- English, Chinese and Japanese. Desktop and web with Mira 0.0.902 or later; Android and a phone's browser once Mira opens plugin pages there (More > Apps).

## Files

Plain scripts, nothing to build. `node --test test/*.test.mjs` checks the rules.

| File | What it does |
|---|---|
| `pro.mira/ui/world.js` | The rules: reach, landing, points, what comes next |
| `pro.mira/ui/draw.js` | The canvas: things, Tuanzi, shadows, effects |
| `pro.mira/ui/sound.js` | Sounds, made with oscillators |
| `pro.mira/ui/board.js` | The space's board |
| `pro.mira/ui/main.js` | The loop, input, panel and saved state |
| `pro.mira/ui/words.js` | The three languages |
