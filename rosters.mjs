// Writes data/teams.json and data/teams/<team>.json (roster + team and player season stats + years in league).
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { feed, slug, num, SEASON } from "./lib.mjs";

const standings = JSON.parse(readFileSync("standings.json", "utf8"));
const CACHE_FILE = "data/cache.json", WEEK = 7 * 864e5;
const cache = existsSync(CACHE_FILE) ? JSON.parse(readFileSync(CACHE_FILE, "utf8")) : {};

// Season stats for every skater and goalie, indexed by player id.
const skaters = (await feed({ view:"statviewtype", type:"skaters", season_id:SEASON(), limit:1000 })).Statviewtype ?? [];
const goalies = (await feed({ view:"statviewtype", type:"goalies", season_id:SEASON(), limit:1000 })).Statviewtype ?? [];
const stats = {};
for (const s of skaters) stats[s.player_id] = { gp:num(s.games_played), g:num(s.goals), a:num(s.assists), pts:num(s.points), pim:num(s.penalty_minutes), plus_minus:num(s.plus_minus), shots:num(s.shots) };
for (const g of goalies) stats[g.player_id] = { gp:num(g.games_played), w:num(g.wins), l:num(g.losses), otl:num(g.ot_losses), sv_pct:+g.save_percentage||0, gaa:+g.goals_against_average||0, shutouts:num(g.shutouts) };

// Years in league = number of distinct PWHL seasons on the player's profile (including this one). Cached for a week.
async function yearsInLeague(id) {
  const hit = cache[id];
  if (hit && Date.now() - hit.at < WEEK) return hit.years;
  try {
    const p = await feed({ view:"player", category:"seasonstats", player_id:id });   // check against the feed
    const seasons = new Set((p.Player ?? []).map(r => r.season_id).filter(Boolean));
    const years = Math.max(seasons.size, 1);
    cache[id] = { years, at: Date.now() };
    return years;
  } catch { return hit?.years ?? null; }
}

const hk = (await feed({ view:"teamsbyseason", season_id:SEASON() })).Teamsbyseason ?? [];   // check view name against the feed
const keyOf = n => (n ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
const hkId = name => hk.find(h => keyOf(h.name ?? h.city).includes(keyOf(name).split(" ").slice(0,-1).join(" ")) || keyOf(name).includes(keyOf(h.city)))?.id;

const index = [];
for (const t of standings.teams) {
  const roster = (await feed({ view:"roster", team_id:hkId(t.team), season_id:SEASON() })).Roster ?? [];
  const players = [];
  for (const p of roster) {
    const id = p.player_id, name = p.name || `${p.first_name} ${p.last_name}`;
    players.push({ id, name, number: p.tp_jersey_number ?? p.jersey_number ?? null, position: p.position ?? null,
      shoots: p.shoots ?? p.catches ?? null, birthdate: p.birthdate ?? null, years_in_league: await yearsInLeague(id), season_stats: stats[id] ?? null });
  }
  const file = `data/teams/${slug(t.team)}.json`;
  const { conference, espn_id, team, ...teamStats } = t;
  writeFileSync(file, JSON.stringify({ updated: standings.updated, team, team_id: hkId(team), conference, season_stats: teamStats, roster: players }, null, 1));
  index.push({ team, conference, file });
  console.log(`Wrote ${file} (${players.length} players)`);
}
writeFileSync("data/teams.json", JSON.stringify({ updated: standings.updated, teams: index }, null, 1));
writeFileSync(CACHE_FILE, JSON.stringify(cache));
