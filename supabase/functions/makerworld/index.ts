import { createClient } from "npm:@supabase/supabase-js@2";

Deno.serve(async (req) => {
  const origin = req.headers.get("origin") || "";
  const origins = new Set((Deno.env.get("SITE_ORIGINS") || "").split(",").map(s => s.trim().replace(/\/$/, "")));
  for (const [a,b] of [
    ["https://gatoatomico.online","https://www.gatoatomico.online"],
    ["http://localhost:8080","http://127.0.0.1:8080"]
  ]) {
    if (origins.has(a) || origins.has(b)) {
      origins.add(a);
      origins.add(b);
    }
  }
  if (!origin || !origins.has(origin)) return new Response(null, {status:403});
  const headers = {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
  if (req.method === "OPTIONS") return new Response(null, {headers});
  const reply = (body: unknown, status=200) => Response.json(body, {headers,status});
  if (req.method !== "POST") return reply({},405);
  const token = req.headers.get("authorization")?.match(/^Bearer (.+)$/i)?.[1];
  if (!token) return reply({error:"Entre novamente na Oficina para importar."},401);
  const client = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!);
  const {data:{user}} = await client.auth.getUser(token);
  if (!user) return reply({error:"Sessão inválida ou expirada. Entre novamente na Oficina."},401);
  if (!user.email_confirmed_at) return reply({error:"Confirme seu e-mail antes de importar."},403);
  const id = (await req.json().catch(()=>null))?.id;
  if (typeof id !== "string" || !/^\d{1,15}$/.test(id)) return reply({},400);
  const key = Deno.env.get("APISH_KEY");
  if (!key) return reply({error:"Importação ainda não configurada."},503);
  try {
    const res = await fetch("https://api.api.sh/makerworld/v1/model?id="+id, {
      headers: {"x-api-key":key}, signal:AbortSignal.timeout(45000)
    });
    if (res.status===404) return reply({error:"Projeto não encontrado. Confira se o link é público."},404);
    if (!res.ok) throw Error();
    const model = await res.json();
    if (String(model.id)!==id || !Array.isArray(model.print_profiles)) throw Error();
    const profiles = model.print_profiles.map((p: Record<string,unknown>) => ({
      id:p.id, profile_id:p.profile_id, title:p.title, print_seconds:p.print_seconds,
      weight_grams:p.weight_grams, filaments:p.filaments, plates:p.plates
    }));
    return reply({title:model.title,profiles});
  } catch {
    return reply({error:"O serviço de importação está indisponível. Tente mais tarde."},502);
  }
});
