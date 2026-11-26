import { beforeAll, describe, expect, it, vi } from 'vitest';
import { clipSources, scenarioAtTurnStart, scenarioFor } from '../src/ui/cutscene/scenarios';
import type { AppState } from '../src/ui/state';
import { newGame, pass, run, shot } from './helpers';

// TEST_FLEET cells per ship, carrier first; the carrier's tail cell (4) is left afloat.
const SMALL = [20, 21, 22, 23, 40, 41, 42, 60, 61, 62, 80, 81];
const CARRIER = [0, 1, 2, 3];

// Seat 0 shoots two cells a turn while seat 1 passes.
function shootAll(cells: number[]) {
  const actions = [];
  for (let i = 0; i < cells.length; i += 2) {
    actions.push(shot(cells[i]!), shot(cells[i + 1]!), pass, pass);
  }
  return run(newGame(), actions).state;
}

describe('carrierLastCell scenario', () => {
  it('holds only when the last enemy ship is a carrier on its last cell', () => {
    expect(scenarioFor(newGame(), 0)).toBeNull();
    expect(scenarioFor(shootAll([...SMALL, 0, 1]), 0)).toBeNull();
    expect(scenarioFor(shootAll([...CARRIER]), 0)).toBeNull();
    const state = shootAll([...SMALL, ...CARRIER]);
    expect(scenarioFor(state, 0)).toBe('carrierLastCell');
    // The fleet on the receiving end gets no cutscene.
    expect(scenarioFor(state, 1)).toBeNull();
  });
});

describe('clipSources', () => {
  it('tries the dataset first, then public/video/', () => {
    expect(clipSources('hv_1', '/flotilla/', 'someone/clips')).toEqual([
      'https://huggingface.co/datasets/someone/clips/resolve/main/hv_1.mp4',
      '/flotilla/video/hv_1.mp4',
    ]);
  });
  it('plays only from public/video/ while no dataset is set', () => {
    expect(clipSources('hv_1', '/flotilla/', '')).toEqual(['/flotilla/video/hv_1.mp4']);
  });
});

describe('carrier-last-cell demo', () => {
  let boot: AppState;
  let reducer: typeof import('../src/ui/state').reducer;
  beforeAll(async () => {
    vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} });
    reducer = (await import('../src/ui/state')).reducer;
    boot = (await import('../src/ui/demo')).demoState('carrier-last-cell')!;
  });

  it('boots on the CPU turn and fires the scenario as the human turn opens', () => {
    expect(boot.session!.staged).toBe(true);
    expect(boot.session!.state.activePlayer).toBe(1);
    expect(scenarioAtTurnStart(boot, boot)).toBeNull();
    const next = reducer(boot, { t: 'CPU_FINISH_TURN' });
    expect(next.session!.state.activePlayer).toBe(0);
    expect(scenarioAtTurnStart(boot, next)).toBe('carrierLastCell');
    // Mid-turn transitions never re-fire it.
    const pinged = reducer(next, { t: 'ENGINE_ACTION', action: { type: 'PING', center: 55 } });
    expect(scenarioAtTurnStart(next, pinged)).toBeNull();
  });
});
