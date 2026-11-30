# Tower Bastion: Game-wide quality overhaul

**Target:** main  
**Status:** Active implementation  
**Scope:** Balance, combat rules, graphics, sound, interface, animation, naming, playability, performance, persistence, and release quality.

This document is the acceptance contract for the overhaul. It does not authorize deleting game content merely because its implementation is old. Preserve player-facing content and progression where practical, replace the underlying implementation when it is demonstrably incorrect or wasteful, and migrate saved data when identifiers or schemas must change.

## Audit findings

The current source has several structural problems that affect more than code quality:

1. **Two gameplay implementations exist.** App.tsx and GameCanvas.tsx still own the live browser game's timers, movement, combat, damage, rewards, abilities, and wave lifecycle. src/game/simulation/engine.ts is a separate deterministic implementation. Until the live game uses the production simulation, simulation tests do not validate the game players actually play.
2. **The canvas component is not presentation-only.** It mutates enemy and tower state, applies damage, generates child enemies, awards currency, and uses wall-clock time and Math.random() in gameplay paths. This couples game outcomes to rendering cadence and makes deterministic replay impossible in the live build.
3. **Ability execution is not data-driven.** App.tsx contains hard-coded damage, slow, burn, and cash effects for active and Tier 6 abilities. The descriptions in tower data can therefore disagree with what an ability actually does.
4. **Support rules are inconsistent.** The live canvas applies a broad boolean buff to multiple tower families, while the newer simulation has a narrower Alchemist stat calculation. A player cannot reliably infer the actual effect from the displayed upgrade text.
5. **Balance evidence is too narrow.** The current headless runner uses a small fixed set of placement coordinates and one default loadout. It does not yet measure per-tower contribution, cost efficiency, damage by enemy archetype, upgrade ROI, or viable strategy diversity.
6. **Audio is synthetic but unmanaged.** The current sound service creates new oscillators for individual events without a shared voice cap or event-rate limits. Dense waves can create excessive overlapping sound and resource churn.
7. **Terminology is inconsistent.** Internal IDs, enemy labels, boss milestones, ability descriptions, and HUD labels are not yet governed by one content glossary. Some names describe effects the runtime does not implement.
8. **The UI is information-dense without a unified token system.** Components use many independent Tailwind colors, radii, and transition choices. Focus states, reduced-motion behavior, and narrow-screen behavior need consistent treatment.

These are source-level findings. They are not claims that every issue has been reproduced in a live browser session.

## Non-negotiable architecture

- The simulation is the only authority for money, health, damage, targeting, cooldowns, status effects, placement legality, upgrades, enemy movement, wave state, and victory/defeat.
- React owns screens, panels, input affordances, accessibility, and presentation state. It does not advance gameplay.
- Canvas rendering consumes snapshots and visual events. It never decides gameplay outcomes.
- Audio consumes semantic events and enforces voice limits, cooldowns, priority, and user settings.
- Content data owns tower, enemy, wave, boss, map, specialist, and ability definitions. Avoid duplicated gameplay constants in components.
- Rendering scale, hitboxes, collision radii, projectile origins, and effect radii must agree with simulation coordinates.
- Preserve stable content IDs for save compatibility. Player-facing renames must not silently rename storage keys.
- Keep the 2D game architecture. A rendering-stack change requires profiling or a concrete capability gap, not taste.

## Implementation sequence

### Phase 1: Runtime authority and reliability

- Replace the legacy App.tsx / GameCanvas.tsx gameplay loop with typed simulation commands, snapshots, and semantic events.
- Move all simulation advancement to a fixed-step scheduler independent of browser refresh rate.
- Keep interpolation and visual-only effects in the renderer.
- Implement pause, speed controls, restart, wave start, placement, upgrades, sell, targeting, active abilities, and Tier 6 abilities through commands.
- Version and validate saved profiles. Keep legacy saves readable through explicit migration adapters.
- Add browser interaction tests for a complete run and repeated mount/unmount.

**Exit criteria:** A player can complete a run through the browser using only the authoritative simulation. The same seed and command stream produce the same result at 30, 60, and 144 Hz render schedules.

### Phase 2: Balance instrumentation and tuning

- Expand the runner into a scenario matrix covering every tower against every enemy, single-tower and mixed loadouts, upgrade branches, maps, difficulties, and multiple seeds.
- Record damage, kills, leaks, time-to-kill, uptime, purchase timing, total cost, damage per cost, upgrade marginal value, and enemy pressure.
- Use controlled placement scenarios with documented geometry. Reject scenarios where towers cannot be placed or cannot reach a lane.
- Tune wave budgets, health/speed/reward curves, starting economy, tower prices, upgrade costs, and boss thresholds from measured outcomes.
- Keep difficulty differences legible. Higher difficulties should test execution and adaptation, not just inflate every number.
- Track dominant strategies and underperforming content. Do not nerf or buff based on one seed.

**Exit criteria:** Each tower has at least one defensible role; no single strategy dominates the full tested matrix without an intentional tradeoff; all difficulty tiers have a measured progression curve.

### Phase 3: Content and naming system

Use a consistent taxonomy:

| Content | Naming rule |
|---|---|
| Tower | Short role-first identity; distinctive setting and silhouette |
| Upgrade path | Three clear strategic identities, not generic stat labels |
| Upgrade tier | Concrete change followed by concise flavor, not inflated superlatives |
| Enemy | Readable threat name; trait visible in name or iconography where useful |
| Boss | Unique proper name plus functional class/title |
| Ability | Verb + signature effect; description states exact gameplay result |
| Status | One canonical noun and one canonical icon/color |
| Currency | Separate tactical match currency from persistent meta currency |

- Audit every displayed name, tooltip, unlock description, icon, and HUD label.
- Remove contradictory, placeholder, duplicate, or misleading text.
- Preserve IDs and add aliases/migrations when content keys must change.
- Do not rename content until mechanics and progression are understood.

**Exit criteria:** Every term has one meaning, descriptions match runtime effects, and all content has a stable ID.

### Phase 4: Battlefield art, animation, and effects

- Establish a coherent 2D visual language for terrain, routes, towers, enemies, projectiles, shields, armor, status effects, and bosses.
- Make projectile direction and impact readable at normal speed and accelerated play.
- Add anticipation, recoil, impact, death, and boss-phase animation with restrained timing.
- Use pooled or bounded visual effects. Cull off-screen and low-priority effects under load.
- Keep gameplay hitboxes separate from decorative sprite bounds while making both legible.
- Add reduced-effects and reduced-motion settings.

**Exit criteria:** Effects clarify combat, never obscure it, and remain within frame-time budgets in dense encounters.

### Phase 5: Interface and game feel

- Establish shared color, spacing, type, radius, elevation, and motion tokens.
- Rework HUD hierarchy around objective health, currency, wave state, threat warnings, and actionable controls.
- Make tower selection, placement validity, range, targeting, upgrade prerequisites, and ability cooldowns obvious.
- Ensure every control works with pointer and keyboard and exposes a visible focus state.
- Make layout usable at 1280x720, 1440x900, and narrow windows without hiding essential controls.
- Provide clear first-run onboarding and contextual explanations for enemy traits and counters.

**Exit criteria:** A new player can understand the next useful action without reading a wall of instructions; experienced players can inspect exact stats without HUD clutter.

### Phase 6: Audio and performance

- Use event-driven audio with a bounded voice pool, per-event rate limits, priority, and separate music/SFX controls.
- Give attacks, impacts, status effects, UI actions, boss phases, victory, and defeat distinct sound identities.
- Avoid per-frame or per-projectile sound spam.
- Profile simulation, rendering, React updates, particles, projectiles, and audio under repeatable low/medium/high-density scenarios.
- Bound all transient collections and clean up timers, listeners, audio nodes, and render loops.

**Exit criteria:** No unbounded entity/effect/audio growth; no recurring console errors; stable frame pacing in representative stress tests.

### Phase 7: Validation and release

- Run type checks, unit tests, deterministic replay tests, balance scenarios, production build, smoke tests, and browser interaction tests.
- Inspect actual gameplay at normal and accelerated speed.
- Test save migration, browser refresh, pause/resume, resize, and full run completion.
- Fix discovered issues before marking a milestone complete.
- Do not claim visual, audio, or interactive QA from CI build results alone.

## Current implementation slice

The first pass introduces shared global presentation tokens, keyboard focus and reduced-motion defaults, and a bounded/rate-limited synthesis audio service. It does not yet solve the dual-simulation architecture or complete visual/gameplay overhaul. Those remain the highest-priority work.
