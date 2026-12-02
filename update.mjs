// Daily job: standings, then rosters/stats. Needs Node 18+, PWHL_KEY and PWHL_SEASON_ID.
import { writeFileSync } from "node:fs";
import { feed, confOf, num, SEASON } from "./lib.mjs";

const hour = +new Intl.DateTimeFormat("en-US",{timeZone:"America/Chicago",hour:"numeric",hour12:false}).format(new Date());
if (hour !== 11 && !process.env.FORCE) { console.log("Not 11 AM Central, skipping."); process.exit(0); }

const GAMES = 30;
const rows = (await feed({ view:"statviewtype", type:"standings", season_id:SEASON() })).Statviewtype ?? [];  // adjust if the shape differs
const out = { updated: new Date().toISOString(), conferences: { Eastern: [], Western: [] } };
for (const r of rows) {
  const team = r.name || r.team_name, conf = confOf(team);
  if (!conf) continue;
  const gp = num(r.games_played), otw = num(r.overtime_wins ?? r.non_reg_wins);   // check names against the feed
  const w = num(r.regulation_wins ?? (num(r.wins) - otw)), otl = num(r.ot_losses ?? r.overtime_losses), l = num(r.losses);
  out.conferences[conf].push({ team_id: r.team_id, team, gp, gr: GAMES - gp, pts: num(r.points), w, otw, otl, l,
    record: `${w}-${otw}-${otl}-${l}`, gf: num(r.goals_for), ga: num(r.goals_against) });
}
out.teams = Object.entries(out.conferences).flatMap(([conference, ts]) => ts.map(t => ({ conference, ...t })));
writeFileSync("standings.json", JSON.stringify(out, null, 1));
console.log("Wrote standings.json");

await import("./rosters.mjs");
