export type Pos = 1 | 2 | 3 | 4;
export const POS_NAME: Record<Pos, string> = { 1: "GK", 2: "DEF", 3: "MID", 4: "FWD" };
export const POSITIONS: Pos[] = [1, 2, 3, 4];

/** One player's official record for one gameweek (a double gameweek is one row with two fixtures). */
export interface HistRow {
  gw: number; fixtures: number[]; min: number; starts: number; g: number; a: number;
  xg: number; xa: number; xgc: number; cs: number; gc: number; dc: number; saves: number;
  bonus: number; yc: number; pts: number;
}
export interface ClubStat { played: number; w: number; d: number; l: number; gf: number; ga: number; cs: number; xg: number; xga: number; form: string }
export interface Fixture {
  id: number; gw: number | null; home: number; away: number; hs: number | null; as: number | null;
  kickoff: string | null; provisional: boolean; started: boolean; finished: boolean;
  fdrHome: number | null; fdrAway: number | null;
}
export interface Club { id: number; code: number; name: string; short: string }
/** A finished season as FPL records it. FPL has no starts or expected goals for older seasons, so those can be null. */
export interface PastSeason { season: string; from: number; to: number; pts: number; min: number; starts: number | null; g: number; a: number; cs: number; bonus: number; xg: number | null; xa: number | null }
export interface Player {
  id: number; code: number; name: string; full?: string; born?: string | null; joined?: string | null; team: number; pos: Pos;
  /** Integer tenths of £1m. */
  cost: number;
  status: string; chance: number | null; news: string; newsAdded: string | null; newsLink: string | null;
  eligible: boolean;
  /** FPL's own next-gameweek estimate. Null means FPL published none. */
  epNext: number | null;
  owned: number | null; inEvent: number | null; outEvent: number | null; inTotal: number | null; outTotal: number | null;
  costEvent: number | null; costStart: number | null; priceLikelihood: number | null;
  starts: number | null; minutes: number | null; points: number | null; form: number | null;
  goals: number | null; assists: number | null; xg: number | null; xa: number | null; xgi: number | null; xgc: number | null;
  cs: number | null; saves: number | null; bonus: number | null; dc: number | null;
  /** Other published figures, by FPL field name. See stats.ts. */
  x: Record<string, number>;
  pens: number | null; corners: number | null; freeKicks: number | null;
}
export interface GwEvent { id: number; name: string; deadline: string | null; isNext: boolean; isCurrent: boolean; finished: boolean; dataChecked: boolean; /** Average points of all managers. FPL sets it during the gameweek. */ average?: number | null }
export interface ChipWindow { id: number; name: ChipName; start: number; stop: number }
export type ChipName = "wildcard" | "freehit" | "bboost" | "3xc";
export const CHIP_LABEL: Record<ChipName, string> = { wildcard: "Wildcard", freehit: "Free Hit", bboost: "Bench Boost", "3xc": "Triple Captain" };

export interface PosRule { select: number; min: number; max: number }
export interface Scoring {
  short: number; long: number; goal: Record<Pos, number>; assist: number; cs: Record<Pos, number>;
  /** Points per two goals conceded, already negative. */
  concede: Record<Pos, number>; savesPer: number; dc: Record<Pos, number>; dcNeed: Record<Pos, number>; yellow: number;
}
export interface Rules {
  squad: Record<Pos, PosRule>; clubLimit: number; hit: number; maxFree: number;
  /** Most transfers FPL accepts in one gameweek outside a chip, when published. */
  transferCap: number | null;
  scoring: Scoring; source: "feed" | "default";
}
export interface ProjParts { app: number; goals: number; assists: number; cs: number; gc: number; saves: number; dc: number; bonus: number; cards: number }
export interface Proj {
  gw: number; fixtures: number; xp: number; avail: number; pStart: number; p60: number; pPlay: number; xMin: number; parts: ProjParts;
}
/** Inputs the match simulator needs, per player and fixture. */
export interface SimFix { fixture: number; pStart: number; p60s: number; pSub: number; goalShare: number; assistShare: number; saveRate: number; dcProb: number; bonus: number; yellow: number }
export interface PlayerForecast { gws: Record<number, Proj>; sim: Record<number, SimFix[]>; assumptions: string[] }
export interface MatchRates { id: number; gw: number; home: number; away: number; lh: number; la: number }
export interface Forecast { version: string; gws: number[]; players: Record<number, PlayerForecast>; matches: Record<number, MatchRates>; trainedOnGws: number }

/** What the forecast was built from: this season's results so far, and the finished seasons stored with the app. */
export interface Learned { /** Matches this season that are over. */ matches: number; gws: number; now: { gw: number; done: number; of: number } | null; games: number; seasons: string[]; before: number }
export interface SourceState { name: string; retrievedAt: string | null; stale: boolean; error: string | null }
export interface Snapshot {
  mode: "live" | "demo"; season: string; asOf: string; sources: SourceState[];
  events: GwEvent[]; currentGw: number | null; nextGw: number | null; deadline: string | null;
  windowAmbiguous: boolean;
  rules: Rules; chips: ChipWindow[]; clubs: Club[]; players: Player[]; fixtures: Fixture[]; clubStats: Record<number, ClubStat>; forecast: Forecast; learned: Learned;
}
