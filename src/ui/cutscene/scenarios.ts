import { isDead, type GameState, type PlayerId } from '../../engine';
import type { AppState } from '../state';

// Pure: which hidden cutscene, if any, a reducer transition has earned. Reads full truth on
// purpose; the hook downstream only samples a clip and plays it.

export type Scenario =
  | 'carrierLastCell'
  | 'cleanKill'
  | 'openingSalvo'
  | 'doubleKill'
  | 'narrowEscape'
  | 'tookTheBait'
  | 'mirrorDuel'
  | 'lastGasp'
  | 'flawless'
  | 'davidVsGoliath'
  | 'goliathVsDavid'
  | 'flagshipDown'
  | 'gutted'
  | 'nowhereToRun'
  | 'outgunned'
  | 'yourLastCell'
  | 'crossfire'
  | 'annihilated';

// The public Hugging Face dataset hosting the clips, as "owner/name". Empty until it exists.
export const DATASET = '';

// Clips per scenario, by file stem (hv_…, hf_…); one is sampled each time a scenario fires.
// Only carrierLastCell has a trigger so far; the rest are stubs.
export const CLIPS: Record<Scenario, string[]> = {
  // You are winning.
  carrierLastCell: [], // the last enemy fleet is one carrier with one cell unhit
  cleanKill: [], // a big ship sunk with every shell since the first hit landing
  openingSalvo: [], // both shells of your first turn hit
  doubleKill: [], // two enemy ships sunk within one of your turns
  narrowEscape: [], // an enemy shell lands on a cell your ship just moved off
  tookTheBait: [], // the enemy has now shelled both of your decoys
  mirrorDuel: [], // one ship each, same class
  lastGasp: [], // you sink a ship with one unhit cell left in your whole fleet
  flawless: [], // you win with all five ships afloat
  davidVsGoliath: [], // your destroyer alone against their carrier
  goliathVsDavid: [], // your carrier alone against their destroyer
  // You are on the receiving end.
  flagshipDown: [], // your carrier is the first ship sunk in the game
  gutted: [], // you lost two ships in one enemy turn
  nowhereToRun: [], // every ship you have afloat is damaged
  outgunned: [], // your last ship against all five of theirs
  yourLastCell: [], // your fleet has one unhit cell left
  crossfire: [], // 3P: both enemies hit you since your last turn
  annihilated: [], // you lose without sinking a ship
};

// Where a clip plays from, in the order tried: the dataset, then public/video/.
export function clipSources(clip: string, base: string, dataset = DATASET): string[] {
  const local = `${base}video/${clip}.mp4`;
  return dataset ? [`https://huggingface.co/datasets/${dataset}/resolve/main/${clip}.mp4`, local] : [local];
}

// One shell from victory: the only enemy left holds just a carrier with one cell unhit.
function carrierLastCell(state: GameState, me: PlayerId): boolean {
  const enemies = state.players.filter((p, seat) => seat !== me && !isDead(p));
  if (enemies.length !== 1) return false;
  const afloat = enemies[0]!.ships.filter((s) => !s.sunk);
  return (
    afloat.length === 1 && afloat[0]!.kind === 'carrier' && afloat[0]!.hits.filter((h) => !h).length === 1
  );
}

export function scenarioFor(state: GameState, me: PlayerId): Scenario | null {
  if (state.phase.kind !== 'playing') return null;
  return carrierLastCell(state, me) ? 'carrierLastCell' : null;
}

// Scenarios are judged only as the human's turn begins.
export function scenarioAtTurnStart(prev: AppState, next: AppState): Scenario | null {
  if (next.screen.kind !== 'game' || !next.session || !prev.session) return null;
  const me = next.screen.perspective;
  const state = next.session.state;
  if (state.activePlayer !== me || state.turn === prev.session.state.turn) return null;
  return scenarioFor(state, me);
}
