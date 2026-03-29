# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Nemesis is a retro-style first-person shooter built entirely in a single `game.html` file using HTML5 Canvas, vanilla JavaScript, and Web Audio API. All UI text is in Russian. Zero external dependencies.

## Development

**No build system** — open `game.html` directly in a browser. Refresh to test changes. No test framework, linter, or CI/CD pipeline exists.

## Architecture

The entire game lives in `game.html` (~1,650 lines) with embedded CSS and JS. Key systems:

- **Raycasting engine**: Wolfenstein 3D-style 3D rendering on a 320×240 canvas (`castRay()`, `renderScene()`)
- **Game loop**: `loop(ts)` → `update(dt)` → `render()`, capped at 60fps with delta time
- **Game state machine**: Variable `gs` controls screen flow — values: `menu`, `levels`, `settings`, `next`, `go`, `win`, `pause`, `shop`, `case`, `inv`, `playing`
- **Sprite rendering**: Enemies, bullets, weapons via `renderSprites()`, `drawSprite()`
- **Weapon system**: Two weapons (AK-47, Sniper) with distinct render functions (`renderAK()`, `renderSniper()`)
- **Enemy AI**: Patrol/chase/shoot logic in `update()` enemy section
- **Audio**: Fully procedural sound synthesis via Web Audio API (no audio files)
- **Persistence**: `localStorage` keys `nem_save` (progress) and `nem_cfg` (settings)

## Content Data

- **Levels** (`LEVELS` array): 5 campaigns, each a 16×16 grid map with wall/ceiling/floor RGB colors, enemy spawns, and exit portal
- **Weapons** (`WEAPONS` array): AK-47 (free, auto) and Sniper (100 coins, high damage)
- **Skins** (`SKINS` array): 8 cosmetic weapon skins with color schemes, prices 0–150 coins

## Configuration Constants (top of JS)

- `SW`/`SH`: Native resolution (320×240)
- `FOV`: Field of view (π/3)
- `MAXD`: Max render distance (20)
- `SCALE`: 0.6 on mobile, 1.0 on desktop
- `CFG`: Runtime settings (music, volume, brightness, control speeds)

## Platform Support

Desktop (keyboard+mouse) and mobile (touch controls with virtual joystick and buttons). Mobile detected via user agent and viewport width.
