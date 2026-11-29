/* Account sync settings. Leave blank to keep the app device-only.
   Paste your Supabase project's URL and "anon public" key (Project Settings → API).
   The anon key is safe to publish: the rules in supabase/schema.sql only let
   signed-in users read and write their own row. */
window.FITPLAN_CONFIG = {
  supabaseUrl: '',
  supabaseAnonKey: '',
};
