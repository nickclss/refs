/* Accounts are switched on by filling these two in (Supabase → Project settings → API keys).
   The publishable key is meant to be public: access is limited by the rules in supabase/schema.sql. Never put a secret key here. */
// apple: set to true once the Apple provider is turned on in Supabase, otherwise its button stays hidden
window.REFS_CONFIG = { supabaseUrl: '', supabaseKey: '', apple: false };
