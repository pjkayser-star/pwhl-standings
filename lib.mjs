// Shared helpers for the PWHL feed.
export const CONF = {
  Eastern: ["Boston","Hamilton","Montréal","Montreal","New York","Ottawa","Toronto"],
  Western: ["Detroit","Vegas","Minnesota","San Jose","Seattle","Vancouver"],
};
export const confOf = name => Object.keys(CONF).find(c => CONF[c].some(k => name?.includes(k)));
export const slug = s => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
export const num = v => +v || 0;

export async function feed(params) {
  const q = new URLSearchParams({ feed:"modulekit", key:process.env.PWHL_KEY, client_code:"pwhl", fmt:"json", ...params });
  const res = await fetch("https://lscluster.hockeytech.com/feed/index.php?" + q);
  if (!res.ok) throw new Error(`Feed ${res.status} for ${JSON.stringify(params)}`);
  return (await res.json()).SiteKit ?? {};
}
export const SEASON = () => process.env.PWHL_SEASON_ID;
