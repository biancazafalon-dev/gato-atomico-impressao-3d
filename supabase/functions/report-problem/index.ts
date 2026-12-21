import { createClient } from "npm:@supabase/supabase-js@2";

function escapeHtml(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}

function reportHtml(email: string, origin: string, message: string, title: string) {
  const address = escapeHtml(email);
  const page = escapeHtml(origin + "/oficina.html");
  const reply = escapeHtml("mailto:" + encodeURIComponent(email).replace("%40", "@") +
    "?subject=" + encodeURIComponent("Sobre seu relato na Oficina do Maker"));
  const label = "font-size:11px;font-weight:bold;letter-spacing:1.3px;color:#755b4c";
  return `<!doctype html>
  <html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
  <body style="margin:0;background:#f6f2ec;font-family:Arial,sans-serif">
    <div style="display:none;max-height:0;overflow:hidden">${escapeHtml(message.slice(0,120))}</div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#f6f2ec">
      <tr><td align="center" style="padding:24px 12px">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#ffffff"
          style="max-width:580px;border:1px solid #e4dcd2;border-radius:18px;border-spacing:0;color:#291b15;font-family:Arial,sans-serif">
          <tr><td bgcolor="#211713" style="padding:21px 22px;border-radius:17px 17px 0 0;border-bottom:4px solid #ffcc00">
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
              <tr><td width="82"><img width="70" height="70" alt="Oficina" style="display:block;color:white" src="https://www.gatoatomico.online/oficina-do-maker-logo.png"></td>
              <td><div style="${label};color:#ffcc00">OFICINA DO MAKER</div>
                <h1 style="font-size:22px;line-height:1.2;color:#fff;margin:6px 0 0">${title}</h1>
              </td></tr>
            </table>
          </td></tr>
          <tr><td style="padding:26px 22px;word-break:break-word;overflow-wrap:anywhere">
            <div style="${label}">RELATO DO USUÁRIO</div>
            <div style="margin:10px 0 24px;padding:16px 18px;border-left:4px solid #d7362d;border-radius:0 10px 10px 0;background:#fff5ed;font-size:16px;line-height:1.55">${escapeHtml(message).replace(/\r?\n/g,"<br>")}</div>
            <div style="${label}">ENVIADO POR</div>
            <div style="margin:6px 0 18px;font-size:15px"><a href="${reply}" style="color:#35251a;font-weight:bold">${address}</a></div>
            <div style="${label}">PÁGINA DE ORIGEM</div>
            <div style="margin:6px 0 24px;font-size:14px"><a href="${page}" style="color:#8e3617">${page}</a></div>
            <a href="${reply}" style="display:inline-block;background:#ffcc00;color:#241710;font-size:15px;font-weight:bold;text-decoration:none;padding:15px 22px;border-radius:10px">Responder ao usuário &rarr;</a>
          </td></tr>
        </table>
      </td></tr>
    </table>
  </body></html>`;
}

Deno.serve(async (request) => {
  const origin = request.headers.get("origin");
  const origins = new Set((Deno.env.get("SITE_ORIGINS") || "").split(",").map(s => s.trim().replace(/\/$/, "")));
  if (origins.has("https://gatoatomico.online")) origins.add("https://www.gatoatomico.online");
  if (origins.has("http://localhost:8080")) {
    origins.add("http://127.0.0.1:8080");
    origins.add("http://192.168.15.13:8080");
  }
  if (!origin || !origins.has(origin)) return new Response(null, {status:403});
  const headers = {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
  if (request.method === "OPTIONS") return new Response(null,{headers});
  const reply = (status:number, error?:string) =>
    Response.json(error ? {error} : {sent:true}, {status,headers});
  if (request.method !== "POST") return reply(405,"Método inválido.");
  const token = request.headers.get("authorization")?.match(/^Bearer (.+)$/i)?.[1];
  if (!token) return reply(401,"Entre na Oficina para enviar o relato.");
  const client = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!);
  const {data:{user}} = await client.auth.getUser(token);
  if (!user?.email_confirmed_at || !user.email) return reply(401,"Entre novamente com uma conta confirmada.");
  const body = await request.json().catch(()=>null);
  const title = body?.source === "settings" ? "Problema na Oficina" : "Problema na calculadora";
  const message = typeof body?.message === "string" ? body.message.trim() : "";
  if (!message || message.length > 3000) return reply(400,"Descreva o problema em até 3.000 caracteres.");
  const key = Deno.env.get("RESEND_API_KEY");
  const from = Deno.env.get("RESEND_FROM_EMAIL");
  if (!key || !from) return reply(503,"Envio indisponível no momento.");
  try {
    const digest = await crypto.subtle.digest("SHA-256",new TextEncoder().encode(message));
    const fingerprint = Array.from(new Uint8Array(digest), b=>b.toString(16).padStart(2,"0")).join("");
    const response = await fetch("https://api.resend.com/emails", {
      method:"POST",
      headers:{
        Authorization:"Bearer "+key,
        "Content-Type":"application/json",
        "Idempotency-Key":`report-${user.id}-${fingerprint}`,
      },
      body:JSON.stringify({
        from, to:["beancamacedo@gmail.com"], reply_to:user.email,
        subject:"Oficina do Maker — " + title,
        html:reportHtml(user.email, origin, message, title),
        text:`Conta: ${user.email}\nPágina: ${origin}/oficina.html\n\n${message}`,
      }),
      signal:AbortSignal.timeout(15000),
    });
    if (response.ok && (await response.json()).id) return reply(200);
    console.error("Resend report-problem",response.status);
  } catch {
    console.error("Falha na consulta ao Resend");
  }
  return reply(502,"Não foi possível confirmar o envio. Tente novamente.");
});
