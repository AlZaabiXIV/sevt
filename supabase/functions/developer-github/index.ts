import { githubDeveloperAllowed, isFineGrainedToken } from "../_shared/github-developer.mjs";

const url = Deno.env.get("SUPABASE_URL");
const anon = Deno.env.get("SUPABASE_ANON_KEY");
const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
const allowedOrigin = "https://alzaabixiv.github.io";

Deno.serve(async (req) => {
  const origin = req.headers.get("Origin");
  const headers = { "Content-Type":"application/json", "Cache-Control":"no-store", "Vary":"Origin" };
  function reply(status: number, data: unknown) {
    return new Response(JSON.stringify(data), { status, headers });
  }
  if (origin !== allowedOrigin) return reply(403, { message:"SEVT origin required." });
  Object.assign(headers, {
    "Access-Control-Allow-Origin":allowedOrigin,
    "Access-Control-Allow-Headers":"apikey, authorization, content-type",
    "Access-Control-Allow-Methods":"POST, OPTIONS"
  });
  if (req.method === "OPTIONS") return new Response(null, { status:204, headers });
  if (req.method !== "POST") return reply(405, { message:"POST required." });
  const authorization = req.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ") || !url || !anon || !service) {
    return reply(401, { message:"Sign in to SEVT first." });
  }
  async function rpc(name: string, userId: string) {
    const res = await fetch(url + "/rest/v1/rpc/" + name, {
      method:"POST", redirect:"error", signal:AbortSignal.timeout(5000),
      headers:{ apikey:service!, Authorization:"Bearer " + service, "Content-Type":"application/json" },
      body:JSON.stringify({ p_user:userId })
    });
    if (!res.ok) throw new Error("Developer database unavailable");
    return res.json();
  }
  try {
    const auth = await fetch(url + "/auth/v1/user", {
      headers:{ apikey:anon, Authorization:authorization }, redirect:"error", signal:AbortSignal.timeout(5000)
    });
    if (!auth.ok) return reply(401, { message:"Sign in to SEVT first." });
    const { id } = await auth.json();
    const body = await req.text();
    if (body.length > 512) return reply(400, { message:"Enter a GitHub fine-grained token." });
    let githubToken;
    try { githubToken = JSON.parse(body)?.token; } catch (_) {}
    if (!isFineGrainedToken(githubToken)) return reply(400, { message:"Enter a GitHub fine-grained token." });
    if (!await rpc("sevt_github_developer_attempt", id)) return reply(403, { message:"Owner access unavailable. If you retried repeatedly, wait five minutes." });
    if (!await githubDeveloperAllowed(githubToken)) return reply(403, { message:"GitHub did not confirm administrator access to AlZaabiXIV/sevt for this token." });
    const session = await rpc("sevt_github_developer_session", id);
    return session?.session ? reply(200, session) : reply(403, { message:"SEVT owner access required." });
  } catch (_) {
    return reply(503, { message:"GitHub developer verification is temporarily unavailable." });
  }
});
