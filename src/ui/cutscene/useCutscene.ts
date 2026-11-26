import { useEffect, useRef, useState } from 'react';
import type { AppState } from '../state';
import { pickVariant } from '../sfx/slots';
import { CLIPS, clipSources, scenarioAtTurnStart, type Scenario } from './scenarios';

const LS_KEY = 'flotilla.cutscenes';
let enabled = localStorage.getItem(LS_KEY) !== '0';

export const cutscenePref = {
  get enabled() {
    return enabled;
  },
};

export function setCutscenesEnabled(next: boolean): void {
  enabled = next;
  localStorage.setItem(LS_KEY, next ? '1' : '0');
}

// Last clip shown per scenario, so the sampling never repeats back to back.
const lastClip = new Map<Scenario, number>();

// Edge layer, shaped like useSfx: watches the states the reducer produces and rolls the
// clip scenarios.ts earned. `sources` is non-null while a cutscene holds the screen.
export function useCutscene(app: AppState): { sources: string[] | null; done: () => void } {
  const prev = useRef(app);
  // Each scenario fires once per game; a game is identified by its placements object.
  const seen = useRef<{ game: unknown; scenarios: Set<Scenario> }>({ game: null, scenarios: new Set() });
  const [sources, setSources] = useState<string[] | null>(null);

  useEffect(() => {
    const before = prev.current;
    prev.current = app;
    const scenario = scenarioAtTurnStart(before, app);
    const pool = scenario ? CLIPS[scenario] : [];
    if (!scenario || !enabled || pool.length === 0) return;
    const game = app.session!.placements;
    if (seen.current.game !== game) seen.current = { game, scenarios: new Set() };
    if (seen.current.scenarios.has(scenario)) return;
    seen.current.scenarios.add(scenario);
    const index = pickVariant(pool.length, lastClip.get(scenario) ?? -1, Math.random);
    lastClip.set(scenario, index);
    setSources(clipSources(pool[index]!, import.meta.env.BASE_URL));
  }, [app]);

  return { sources, done: () => setSources(null) };
}
