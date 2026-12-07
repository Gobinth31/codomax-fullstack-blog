const { createClient } = require("@supabase/supabase-js");

function supabaseProvider(env = process.env) {
  const url = new URL(env.SUPABASE_URL || "https://configuration.invalid");
  const key = env.SUPABASE_PUBLISHABLE_KEY;
  if (!key?.startsWith("sb_publishable_") || (url.protocol !== "https:" &&
      !(url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)))) {
    throw new Error("Configure SUPABASE_URL and a Supabase publishable key.");
  }
  const options = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, flowType: "pkce" } };
  const client = createClient(url.origin, key, options);
  return {
    auth: (onRateLimit) => createClient(url.origin, key, {
      ...options,
      ...(onRateLimit && {
        global: {
          fetch: async (input, init) => {
            const response = await fetch(input, init);
            if (response.status === 429) onRateLimit(response.headers.get("Retry-After"));
            return response;
          },
        },
      }),
    }).auth,
    db: (accessToken) => accessToken ? createClient(url.origin, key, {
      ...options,
      accessToken: async () => accessToken,
    }) : client,
  };
}

module.exports = { supabaseProvider };
