import { AP_COST, shipCells, type Cell } from '../engine';
import { initialState, reducer, type AppState } from './state';

// Staged games for trying a moment without playing up to it: ?demo=<name> boots straight
// into one. Built through the reducer from real actions, so the session is an honest game.

// The human's fleet, all horizontal, in FLEET order.
const DEMO_FLEET: Cell[] = [12, 35, 51, 76, 93];

// The CPU is to move, holding only a carrier with one cell unhit; the human's next turn
// opens on the kill shot.
function carrierLastCell(): AppState | null {
  let app = reducer(initialState, { t: 'START_SETUP', setup: { ...initialState.setup, seed: 1775 } });
  for (const cell of DEMO_FLEET) app = reducer(app, { t: 'PLACE_AT', cell });
  app = reducer(app, { t: 'CONFIRM_PLACEMENT' });

  for (let guard = 0; guard < 200; guard++) {
    const session = app.session;
    if (!session || session.state.phase.kind !== 'playing') return null;
    const { state } = session;
    const enemy = state.players[1];
    // Unhit enemy hull, small ships first; the carrier's tail cell is the one left afloat.
    const targets = [...enemy.ships]
      .reverse()
      .flatMap((ship) => shipCells(ship).filter((_, i) => !ship.hits[i]))
      .slice(0, -1);
    if (state.activePlayer !== 0) {
      if (targets.length === 0) return { ...app, session: { ...session, staged: true } };
      app = reducer(app, { t: 'CPU_FINISH_TURN' });
    } else if (targets.length > 0 && state.ap >= AP_COST.FIRE) {
      app = reducer(app, { t: 'ENGINE_ACTION', action: { type: 'FIRE', cell: targets[0]! } });
    } else {
      app = reducer(app, { t: 'ENGINE_ACTION', action: { type: 'PASS' } });
    }
  }
  return null;
}

const DEMOS: Record<string, () => AppState | null> = { 'carrier-last-cell': carrierLastCell };

export function demoState(name: string | null): AppState | null {
  return (name !== null && DEMOS[name]?.()) || null;
}
