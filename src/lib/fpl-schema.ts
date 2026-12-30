import { z } from "zod";
/** Only the fields FPL Z reads. FPL's routes are undocumented, so a missing essential field fails loudly here. */
const num = z.union([z.number(), z.string().regex(/^-?\d+(\.\d+)?$/).transform(Number)]);
const opt = num.nullish().transform((x) => x ?? null).catch(null);
const text = z.string().nullish().transform((x) => x ?? "");
export const Bootstrap = z.object({
  events: z.array(z.object({ id: z.number(), name: z.string(), deadline_time: z.string().nullable(), is_next: z.boolean(), is_current: z.boolean(), finished: z.boolean(), data_checked: z.boolean().default(false), average_entry_score: opt })).min(1),
  teams: z.array(z.object({ id: z.number(), code: z.number(), name: z.string(), short_name: z.string() })).min(2),
  element_types: z.array(z.object({ id: z.number(), squad_select: z.number(), squad_min_play: z.number(), squad_max_play: z.number() })),
  elements: z.array(z.looseObject({
    id: z.number(), code: z.number(), web_name: z.string(), first_name: text, second_name: text, birth_date: text, team_join_date: text, team: z.number(), element_type: z.number(), now_cost: z.number().int(), status: z.string(),
    can_select: z.boolean().optional(), can_transact: z.boolean().optional(), removed: z.boolean().optional(),
    chance_of_playing_next_round: opt, news: text, news_added: z.string().nullish().transform((x) => x ?? null), scout_news_link: text, ep_next: opt, selected_by_percent: opt,
    transfers_in_event: opt, transfers_out_event: opt, transfers_in: opt, transfers_out: opt, cost_change_event: opt, cost_change_start: opt, price_change_percent: opt,
    starts: opt, minutes: opt, total_points: opt, form: opt, goals_scored: opt, assists: opt, expected_goals: opt, expected_assists: opt, expected_goal_involvements: opt, expected_goals_conceded: opt,
    clean_sheets: opt, saves: opt, bonus: opt, defensive_contribution: opt, penalties_order: opt, corners_and_indirect_freekicks_order: opt, direct_freekicks_order: opt,
  })).min(1),
  chips: z.array(z.object({ id: z.number(), name: z.string(), start_event: z.number(), stop_event: z.number() })).default([]),
  game_settings: z.object({ squad_team_limit: z.number().optional(), transfers_cap: z.number().nullish(), max_extra_free_transfers: z.number().nullish() }).default({}),
  game_config: z.object({ scoring: z.record(z.string(), z.unknown()).optional() }).nullish(),
});
export const Fixtures = z.array(z.object({
  id: z.number(), event: z.number().nullable(), team_h: z.number(), team_a: z.number(), team_h_score: z.number().nullable(), team_a_score: z.number().nullable(), kickoff_time: z.string().nullable(),
  provisional_start_time: z.boolean().default(false), started: z.boolean().nullish(), finished: z.boolean(), finished_provisional: z.boolean().default(false), team_h_difficulty: opt, team_a_difficulty: opt,
})).min(1);
export const Live = z.object({ elements: z.array(z.object({
  id: z.number(),
  stats: z.object({ minutes: num, goals_scored: num, assists: num, clean_sheets: num, goals_conceded: num, saves: num, bonus: num, yellow_cards: num, total_points: num, starts: opt, expected_goals: opt, expected_assists: opt, expected_goals_conceded: opt, defensive_contribution: opt }),
  explain: z.array(z.object({ fixture: z.number() })).default([]),
})) });
export const Picks = z.object({ active_chip: z.string().nullable(), picks: z.array(z.object({ element: z.number(), position: z.number().nullish(), multiplier: z.number().nullish(), is_captain: z.boolean().nullish(), is_vice_captain: z.boolean().nullish() })), entry_history: z.object({ bank: z.number(), total_points: opt, overall_rank: opt }).nullish() });
export const Summary = z.object({ history_past: z.array(z.object({ season_name: z.string(), start_cost: num, end_cost: num, total_points: num, minutes: num, starts: opt, goals_scored: num, assists: num, clean_sheets: num, bonus: num, expected_goals: opt, expected_assists: opt })) });
export const History = z.object({ current: z.array(z.object({ event: z.number(), event_transfers: z.number() })), chips: z.array(z.object({ name: z.string(), event: z.number() })).default([]) });
export const Transfers = z.array(z.object({ element_in: z.number(), element_in_cost: z.number(), element_out: z.number(), event: z.number(), time: z.string() }));
