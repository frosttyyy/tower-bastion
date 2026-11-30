# Tower Bastion: Game-wide quality overhaul

**Target:** main  
**Status:** Runtime integration in progress  
**Scope:** Balance, combat rules, graphics, sound, interface, animation, naming, playability, performance, persistence, and release quality.

This document is the acceptance contract for the overhaul. It does not authorize deleting game content merely because its implementation is old. Preserve player-facing content and progression where practical, replace the underlying implementation when it is demonstrably incorrect or wasteful, and migrate saved data when identifiers or schemas must change.

## Current architecture status

The first integration pass has removed the duplicate live core-tower gameplay loop:

- `GameSimulation` owns core tower combat, movement, targeting, damage, cash, wave progression, upgrades, selling, cooldowns, rewards, leaks, research XP, victory, defeat, and freeplay.
- `App.tsx` creates the simulation, dispatches typed commands, advances it on a fixed 60 Hz scheduler, and projects snapshots into React state.
- `GameCanvas.tsx` is presentation-only. It draws snapshots and handles pointer selection and placement intent. The simulation validates final placement.
- `presentation.ts` adapts simulation snapshots to existing canvas/UI view models.
- Audio is triggered from semantic events and bounded by the shared sound manager.

The first integration deliberately leaves some content unavailable rather than allowing the old canvas implementation to continue secretly owning gameplay. Specialist battlefield deployment is temporarily hidden until specialist attacks, auras, XP, and abilities can be represented in the simulation. Some tower-specific attack patterns and ability effects still need parity work.

## Remaining source-level findings

1. **Tower mechanic parity is incomplete.** The deterministic simulation covers the common attack path, but several legacy tower-specific mechanics still need explicit simulation implementations and regression tests.
2. **Ability effects are only partly data-driven.** Active and Tier 6 ability activation and cooldowns are simulation-owned, but effect definitions still contain tower-specific logic that must be reconciled with the tower data descriptions.
3. **Specialists are not integrated.** Specialist selection and progression data remain, but battlefield deployment is temporarily disabled until the simulation supports their attacks, aura effects, progression, and abilities.
4. **Balance evidence is too narrow.** The current headless runner uses a small fixed set of placement coordinates and a default loadout. It does not yet measure per-tower contribution, cost efficiency, damage by enemy archetype, upgrade ROI, or viable strategy diversity.
5. **Visual event feedback needs restoration.** The renderer currently draws the authoritative entity state, but the old canvas-owned impact, death, laser, shockwave, and floating-text effects have not all been replaced with simulation-event-driven presentation effects.
6. **Terminology is inconsistent.** Internal IDs, enemy labels, boss milestones, ability descriptions, and HUD labels are not yet governed by one content glossary.
7. **The UI is information-dense without a unified token system.** Shared global tokens and focus defaults now exist, but HUD hierarchy, panel layout, responsive behavior, and interaction clarity still need a full pass.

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

- [x] Replace core live tower gameplay with typed simulation commands and snapshots.
- [x] Move simulation advancement to a fixed-step scheduler independent of browser refresh rate.
- [x] Make the canvas renderer presentation-only.
- [x] Implement pause, speed controls, wave start, placement, upgrades, sell, targeting, active abilities, and Tier 6 ability commands.
- [ ] Integrate specialist gameplay and every tower-specific attack pattern.
- [ ] Version and validate saved profiles. Keep legacy saves readable through explicit migration adapters.
- [ ] Add browser interaction tests for a complete run and repeated mount/unmount.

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

- Establish one glossary for tower roles, upgrade paths, enemies, bosses, abilities, status effects, and currencies.
- Audit every displayed name, tooltip, unlock description, icon, and HUD label.
- Remove contradictory, placeholder, duplicate, or misleading text.
- Preserve IDs and add aliases/migrations when content keys must change.
- Do not rename content until mechanics and progression are understood.

### Phase 4: Battlefield art, animation, and effects

- Establish a coherent 2D visual language for terrain, routes, towers, enemies, projectiles, shields, armor, status effects, and bosses.
- Make projectile direction and impact readable at normal speed and accelerated play.
- Add anticipation, recoil, impact, death, and boss-phase animation with restrained timing.
- Use pooled or bounded visual effects. Cull off-screen and low-priority effects under load.
- Keep gameplay hitboxes separate from decorative sprite bounds while making both legible.
- Add reduced-effects and reduced-motion settings.

### Phase 5: Interface and game feel

- Establish shared color, spacing, type, radius, elevation, and motion tokens.
- Rework HUD hierarchy around objective health, currency, wave state, threat warnings, and actionable controls.
- Make tower selection, placement validity, range, targeting, upgrade prerequisites, and ability cooldowns obvious.
- Ensure every control works with pointer and keyboard and exposes a visible focus state.
- Make layout usable at 1280x720, 1440x900, and narrow windows without hiding essential controls.
- Provide clear first-run onboarding and contextual explanations for enemy traits and counters.

### Phase 6: Audio and performance

- Use event-driven audio with a bounded voice pool, per-event rate limits, priority, and separate music/SFX controls.
- Give attacks, impacts, status effects, UI actions, boss phases, victory, and defeat distinct sound identities.
- Avoid per-frame or per-projectile sound spam.
- Profile simulation, rendering, React updates, particles, projectiles, and audio under repeatable low/medium/high-density scenarios.
- Bound all transient collections and clean up timers, listeners, audio nodes, and render loops.

### Phase 7: Validation and release

- Run type checks, unit tests, deterministic replay tests, balance scenarios, production build, smoke tests, and browser interaction tests.
- Inspect actual gameplay at normal and accelerated speed.
- Test save migration, browser refresh, pause/resume, resize, and full run completion.
- Fix discovered issues before marking a milestone complete.
- Do not claim visual, audio, or interactive QA from CI build results alone.

## Current implementation slice

The live core tower runtime now uses the deterministic simulation, and the canvas no longer mutates gameplay. The next work is to restore specialist gameplay, finish tower mechanic parity, make ability effects data-driven, and build browser interaction tests. Full balance, naming, art, sound, UI, and performance passes follow that foundation.
