\# Tower Bastion TD — Repository \& Agent Instructions


Note:

In Downloads, check for a folder named tower-bastion-<version_id>. Always run commands end edit files there.


\## 0. Repository Instructions, Model Agnosticism \& Technical Flexibility



\### 0.1 Check for Repository Instructions First

Before inspecting, modifying, or implementing anything:



1\. Check the project root and relevant subdirectories for an `AGENTS.md` file.

2\. Read every applicable `AGENTS.md` file, including instructions in parent directories and directories containing files you intend to modify.

3\. Treat these instructions as authoritative project-specific requirements. \*\*Strictly follow all applicable instructions\*\* throughout inspection, implementation, testing, and delivery.

4\. If instructions conflict, follow the applicable hierarchy and document any unresolved conflict. Do not silently ignore or override an instruction.

5\. Do not assume an `AGENTS.md` file exists. If none is present, continue using this specification and the existing repository conventions.



\### 0.2 Model-Agnostic Instructions

These instructions must remain independent of any particular AI model or provider.



\- Replace every reference to specific models (such as GLM-4.7-Flash) with \*\*AI MODEL\*\* or \*\*MODEL\*\*, as appropriate.

\- Do not assume a specific model, provider, context window, reasoning level, toolset, or coding capability.

\- Treat the instructions as binding regardless of which model is performing the work.

\- Do not interpret model-specific wording elsewhere in the repository as permission to disregard these requirements.



\### 0.3 Permission to Change the Technical Stack When Justified

The existing technical stack is the starting point, \*\*not an immutable restriction\*\*.



You are permitted to change the framework, programming language, build tool, rendering technology, styling system, dependencies, or other architectural choices when there is a concrete, technically defensible reason to do so.



However, a change must satisfy all of the following conditions:



1\. \*\*Provide a specific reason.\*\* Explain what limitation or requirement justifies the change. Valid examples include:

&#x20;  - A required feature is genuinely impossible to implement with the existing technology.

&#x20;  - The existing framework cannot support a necessary capability without unreasonable workarounds.

&#x20;  - A different technology provides a necessary performance, compatibility, maintainability, or deployment capability that the current stack cannot reasonably provide.

&#x20;  - An existing dependency is incompatible, abandoned, or demonstrably unsuitable for a required feature.

2\. \*\*Demonstrate the limitation.\*\* Distinguish actual technical limitations from personal preference, familiarity, convenience, or assumptions. Do not claim something is impossible merely because another technology makes it easier.

3\. \*\*Explain alternatives.\*\* Briefly identify why extending the existing stack or using a smaller change would not adequately solve the problem.

4\. \*\*Minimize unnecessary disruption.\*\* Prefer the smallest change that resolves the demonstrated issue. Do not replace the entire stack when a targeted modification is sufficient.

5\. \*\*Update the entire project consistently.\*\* If a change is approved, update every affected file and configuration to match. This includes, where applicable:

&#x20;  - Source files, imports, exports, and module conventions.

&#x20;  - Package manifests, dependency versions, and lockfiles.

&#x20;  - Build configuration, scripts, and development tooling.

&#x20;  - Type definitions, interfaces, and shared data structures.

&#x20;  - Rendering, simulation, and UI integration.

&#x20;  - Styling files, themes, tokens, and component conventions.

&#x20;  - Asset loading, public paths, and resource references.

&#x20;  - Tests, test configuration, and automation.

&#x20;  - Documentation, setup instructions, and deployment configuration.

6\. \*\*Verify the resulting project.\*\* Run the appropriate installation, build, type-checking, linting, and gameplay tests. Fix inconsistencies introduced by the change.



\### 0.4 Technical Change Documentation

Before making a significant stack or architecture change, document:



\- \*\*Original technology:\*\* What is currently used.

\- \*\*Proposed technology:\*\* What would replace it.

\- \*\*Reason:\*\* The specific requirement or limitation motivating the change.

\- \*\*Alternatives considered:\*\* Why a smaller modification is insufficient.

\- \*\*Affected files and systems:\*\* What must be updated.

\- \*\*Risks:\*\* Compatibility, migration, performance, maintenance, and save-data implications.

\- \*\*Validation:\*\* How the new implementation will be tested.



Do not make significant changes silently. If a proposed change would substantially alter the architecture, explain the justification before proceeding.



\### 0.5 Preserve Game Requirements Regardless of Technology

Changing the technical stack does not waive any gameplay, visual, architectural, or delivery requirement in this specification.



\- Preserve the fundamental requirement that Tower Bastion TD is a \*\*2D game\*\*, with optional support for pre-rendered 3D isometric sprites.

\- Do not introduce a real-time 3D game engine merely because the stack is being changed.

\- Preserve the separation between gameplay logic, simulation, rendering, UI, and game data.

\- Preserve accurate gameplay hitboxes, collision dimensions, projectile origins, effect radii, and visual scaling.

\- Preserve sprite-ready asset organization and graceful placeholder fallbacks.

\- Preserve all requested gameplay systems, balance requirements, progression, UI behavior, save compatibility, and deliverables.

\- If a technology change requires modifying an existing architectural detail, update the relevant instructions and implementation consistently rather than leaving contradictory old and new requirements.



\*\*Core rule:\*\* Technology choices may change when evidence justifies them. The game's requirements do not disappear when the technology changes.



\---



\## 1. Tower Bastion TD — Concrete Art, Placeholder \& UI Specifications



\### 1.1 Current Architecture \& Boundaries

\- \*\*Current Stack:\*\* React 19, TypeScript, Vite, Tailwind CSS v4, HTML5 Canvas (`1000x650` logical resolution in `src/components/GameCanvas.tsx`).

\- \*\*Handoff Goal:\*\* Gameplay-first development using lightweight functional placeholders now. All 2D canvas shapes and Tailwind UI panels will be handed off to a separate art generator and UI model later to be replaced with pre-rendered 3D isometric sprites and a dark neon sci-fi HUD without rewriting core game logic.

\- \*\*Decoupled Layers:\*\* Keep all stats, upgrade trees, wave tables, and economy math in `src/data/\*.ts` and `src/App.tsx`. Never place gameplay state, hit detection, or damage math inside `draw\*` rendering functions.



\### 1.2 Functional Placeholders \& 1:1 Gameplay Scaling

\- \*\*Geometric Placeholders Only:\*\* Render new towers, enemies, projectiles, and obstacles using simple canvas primitives (`arc`, `fillRect`, `stroke`, basic polygons) and distinct color codes. Do not spend tokens writing intricate multi-path canvas illustrations or heavy procedural shaders.

\- \*\*Strict 1:1 Dimension Matching:\*\*

&#x20; - \*\*Tower Footprints:\*\* Drawn radius must match `def.size` in `src/data/towers.ts` and `isValidPlacement()` in `GameCanvas.tsx`.

&#x20; - \*\*Enemy Hitboxes:\*\* Drawn radius/silhouette must match `enemy.radius` in `src/data/enemies.ts` and visually distinguish `armored`, `miniboss`, and `boss` classes.

&#x20; - \*\*AOE \& Ranges:\*\* Splash explosions (`splashRadius`), frost/support aura rings, and beam widths must render at their exact simulation pixel radius.

&#x20; - \*\*Muzzle Origins:\*\* Rotate turrets to `tower.rotation` and spawn projectiles at the exact barrel tip (`x + cos(angle) \* radius`).



\### 1.3 Sprite-Ready Asset Pipeline \& Fallbacks

\- \*\*Asset Paths:\*\* Load external PNG sprites from `public/assets/sprites/` using standardized IDs:

&#x20; - Towers: `public/assets/sprites/towers/{towerDefId}\_t{maxTier}.png` (e.g., `cannon\_t0.png`, `cannon\_t5.png`)

&#x20; - Enemies: `public/assets/sprites/enemies/{enemyType}.png` (e.g., `runner.png`, `boss.png`)

&#x20; - Specialists: `public/assets/sprites/specialists/{specialistId}.png`

\- \*\*Graceful Fallback:\*\* Before drawing any `HTMLImageElement`, verify `img.complete \&\& img.naturalWidth > 0`. If missing or loading, seamlessly fall back to the 1:1 scaled geometric placeholder.

\- \*\*Anchor Points:\*\* Anchor all entity `(x, y)` coordinates to the center-base footprint so swapping top-down shapes for angled/isometric 3D-rendered PNGs later only requires adjusting the vertical draw offset (`y - heightOffset`).



\### 1.4 UI \& HUD Handoff Readiness

\- \*\*HTML/CSS Overlays Only:\*\* Never draw buttons, stat panels, upgrade trees, or menus on the HTML5 Canvas. Keep all UI in React/Tailwind components (`HUD.tsx`, `TowerTray.tsx`, `UpgradePanel.tsx`) using semantic color tokens (cyan for energy/shields, amber for currency/upgrades, rose for health/bosses) so a separate UI model can reskin them into a dark hexagonal sci-fi HUD later.



