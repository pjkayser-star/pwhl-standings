// Fetches PWHL standings and rewrites standings.json, split by conference.
// Needs Node 18+. Set PWHL_KEY and PWHL_SEASON_ID (see README).
import { writeFileSync } from "node:fs";

const hour = +new Intl.DateTimeFormat("en-US",{timeZone:"America/Chicago",hour:"numeric",hour12:false}).format(new Date());
if (hour !== 11 && !process.env.FORCE) { console.log("Not 11 AM Central, skipping."); process.exit(0); }

const CONF = {
  Eastern: ["Boston","Hamilton","Montréal","Montreal","New York","Ottawa","Toronto"],
  Western: ["Detroit","Las Vegas","Minnesota","San Jose","Seattle","Vancouver"],
};
const url = `https://lscluster.hockeytech.com/feed/index.php?feed=modulekit&view=statviewtype&type=standings&key=${process.env.PWHL_KEY}&client_code=pwhl&season_id=${process.env.PWHL_SEASON_ID}&fmt=json`;

const res = await fetch(url);
if (!res.ok) throw new Error("Feed returned " + res.status);
const json = await res.json();
const rows = json?.SiteKit?.Statviewtype ?? [];   // adjust if the feed's shape differs
const out = { updated: new Date().toISOString(), conferences: { Eastern: [], Western: [] } };

const GAMES = 30;
for (const r of rows) {
  const team = r.name || r.team_name;
  const conf = Object.keys(CONF).find(c => CONF[c].some(k => team?.includes(k)));
  if (!conf) continue;
  const gp = +r.games_played || 0;
  const otw = +(r.overtime_wins ?? r.non_reg_wins) || 0;      // check these names against the feed
  const w = +(r.regulation_wins ?? ((+r.wins || 0) - otw)) || 0;
  const otl = +(r.ot_losses ?? r.overtime_losses) || 0;
  const l = +r.losses || 0;
  out.conferences[conf].push({ team, gp, gr: GAMES - gp, pts: +r.points || 0, w, otw, otl, l, record: `${w}-${otw}-${otl}-${l}` });
}
out.teams = Object.entries(out.conferences).flatMap(([conference, ts]) => ts.map(t => ({ conference, ...t })));
writeFileSync("standings.json", JSON.stringify(out, null, 1));
console.log("Wrote standings.json");
