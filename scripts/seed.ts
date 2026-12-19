import { createClient } from "@supabase/supabase-js";
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) { console.log("Supabase env is missing; the app will use its built-in mock seed."); process.exit(0); }
async function main() {
  const db = createClient(url!, key!);
  const teams = [
    { external_id: "spirit", name: "Team Spirit", short_name: "TS", world_rank: 1, roster: ["donk", "chopper", "sh1ro", "zont1x", "magixx"] },
    { external_id: "vitality", name: "Vitality", short_name: "VIT", world_rank: 3, roster: ["ZywOo", "apEX", "flameZ", "mezii", "Spinx"] },
  ];
  const { error } = await db.from("teams").upsert(teams, { onConflict: "external_id" });
  if (error) throw error;
  console.log(`Seeded ${teams.length} teams.`);
}
main().catch(error => { console.error(error); process.exit(1); });
