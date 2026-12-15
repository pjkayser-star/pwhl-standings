// Daily job. Standings come from ESPN (no key needed); rosters/stats come from the PWHL feed (rosters.mjs).
import { writeFileSync, readFileSync, existsSync } from "node:fs";
import { confOf, num } from "./lib.mjs";

const hour = +new Intl.DateTimeFormat("en-US",{timeZone:"America/Chicago",hour:"numeric",hour12:false}).format(new Date());
if (hour !== 11 && !process.env.FORCE) { console.log("Not 11 AM Central, skipping."); process.exit(0); }

const GAMES = 30;   // regular-season games per team; change if the league changes it
const res = await fetch("https://site.api.espn.com/apis/v2/sports/hockey/pwhl/standings");
if (!res.ok) throw new Error("ESPN returned " + res.status);
const json = await res.json();

// ESPN nests teams under groups (children). Collect every entry, then sort into conferences by team name.
const entries = [];
(function walk(node) {
  (node.standings?.entries ?? []).forEach(e => entries.push(e));
  (node.children ?? []).forEach(walk);
})(json);

if (!entries.length) {
  // Keep the old standings, but stamp the file so you can tell the job ran and why nothing changed.
  console.log("ESPN returned no standings; keeping existing data.");
  const old = existsSync("standings.json") ? JSON.parse(readFileSync("standings.json", "utf8")) : {};
  writeFileSync("standings.json", JSON.stringify({ ...old, checked: new Date().toISOString(), status: "ESPN returned no standings" }, null, 1));
}
else {
  const out = { updated: new Date().toISOString(), checked: new Date().toISOString(), status: "ok", source: "ESPN", conferences: { Eastern: [], Western: [] } };
  const seen = new Set();
  for (const e of entries) {
    const team = e.team?.displayName ?? e.team?.name, conf = confOf(team);
    if (!conf || seen.has(team)) continue;
    seen.add(team);
    const s = Object.fromEntries((e.stats ?? []).map(x => [x.name, x.value]));   // stat names below: check against the live response
    const gp = num(s.gamesPlayed), otw = num(s.overtimeWins), otl = num(s.otLosses ?? s.overtimeLosses);
    const w = num(s.regulationWins ?? (num(s.wins) - otw)), l = num(s.losses);
    out.conferences[conf].push({ espn_id: e.team?.id, team, gp, gr: Math.max(GAMES - gp, 0), pts: num(s.points), w, otw, otl, l,
      record: `${w}-${otw}-${otl}-${l}`, gf: num(s.pointsFor ?? s.goalsFor), ga: num(s.pointsAgainst ?? s.goalsAgainst) });
  }
  out.teams = Object.entries(out.conferences).flatMap(([conference, ts]) => ts.map(t => ({ conference, ...t })));
  writeFileSync("standings.json", JSON.stringify(out, null, 1));
  console.log(`Wrote standings.json (${out.teams.length} teams)`);
}

// Rosters use a different feed. If they fail, standings are still saved and committed.
try { await import("./rosters.mjs"); } catch (e) { console.error("Rosters step failed:", e.message); }
