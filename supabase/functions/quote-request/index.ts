const jsonHeaders = { "Content-Type": "application/json" };

Deno.serve(async (request) => {
  const allowedOrigins = (Deno.env.get("SITE_ORIGINS") ?? "")
    .split(",")
    .map((origin) => origin.trim().replace(/\/$/, ""))
    .filter(Boolean);
  for (const [a, b] of [
    ["https://gatoatomico.online", "https://www.gatoatomico.online"],
    ["http://localhost:8080", "http://127.0.0.1:8080"],
  ]) {
    if (allowedOrigins.includes(a) || allowedOrigins.includes(b)) allowedOrigins.push(a, b);
  }
  const origin = request.headers.get("Origin") ?? "";

  if (!allowedOrigins.includes(origin)) {
    return Response.json({ error: "Origem não permitida." }, { status: 403, headers: jsonHeaders });
  }

  const corsHeaders = {
    ...jsonHeaders,
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };

  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") {
    return Response.json({ error: "Método não permitido." }, { status: 405, headers: corsHeaders });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Pedido inválido." }, { status: 400, headers: corsHeaders });
  }

  if (typeof body.website === "string" && body.website.trim()) {
    return Response.json({ ok: true }, { headers: corsHeaders });
  }

  const name = typeof body.name === "string" ? body.name.trim().slice(0, 100) : "";
  const email = typeof body.email === "string" ? body.email.trim().slice(0, 254) : "";
  const phone = typeof body.phone === "string" ? body.phone.trim().slice(0, 40) : "";
  const product = typeof body.product === "string" ? body.product.trim().slice(0, 140) : "";
  const details = typeof body.details === "string" ? body.details.trim().slice(0, 2000) : "";
  const quantity = Number(body.quantity);
  const image = body.image && typeof body.image === "object" ? body.image as Record<string, unknown> : null;

  if (name.length < 2 || !phone || (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) || !product ||
    !Number.isInteger(quantity) || quantity < 1 || quantity > 999) {
    return Response.json({ error: "Confira nome, telefone, produto e quantidade; o e-mail é opcional." }, { status: 400, headers: corsHeaders });
  }

  const attachments: Array<{ filename: string; content: string }> = [];
  if (image) {
    const filename = typeof image.name === "string" ? image.name.slice(0, 120) : "imagem-referencia";
    const contentType = image.type;
    const content = image.content;
    const allowedTypes: Record<string, string> = {
      "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp",
    };
    if (typeof contentType !== "string" || !allowedTypes[contentType] || typeof content !== "string" ||
      content.length > 5_600_000 || !/^[A-Za-z0-9+/]+={0,2}$/.test(content)) {
      return Response.json({ error: "A imagem deve ser JPG, PNG ou WebP e ter até 4 MB." }, { status: 400, headers: corsHeaders });
    }
    const extension = allowedTypes[contentType];
    attachments.push({ filename: filename.toLowerCase().endsWith(extension) ? filename : `referencia${extension}`, content });
  }

  const apiKey = Deno.env.get("RESEND_API_KEY");
  const from = Deno.env.get("RESEND_FROM_EMAIL");
  const to = Deno.env.get("QUOTE_TO_EMAIL");
  if (!apiKey || !from || !to) {
    return Response.json({ error: "O envio de orçamento ainda não está configurado." }, { status: 503, headers: corsHeaders });
  }

  const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[char]!);
  const rows = [
    ["Nome", name], ["Telefone / WhatsApp", phone], ["E-mail", email || "Não informado"],
    ["Produto", product], ["Quantidade", String(quantity)], ["Detalhes", details || "Não informado"],
  ];
  const html = `<h2>Novo pedido de orçamento · Gato Atômico</h2><table>${rows.map(([label, value]) =>
    `<tr><th align="left" style="padding:8px;border-bottom:1px solid #eee">${escapeHtml(label)}</th><td style="padding:8px;border-bottom:1px solid #eee;white-space:pre-wrap">${escapeHtml(value)}</td></tr>`
  ).join("")}</table>${attachments.length ? "<p>Imagem de referência anexada.</p>" : ""}`;
  const payload: Record<string, unknown> = {
    from,
    to: [to],
    ...(email ? { reply_to: email } : {}),
    subject: `Orçamento: ${product}`,
    html,
    ...(attachments.length ? { attachments } : {}),
  };

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { "Authorization": `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    console.error("Resend rejected quote request:", await response.text());
    return Response.json({ error: "Não foi possível enviar agora. Tente novamente mais tarde." }, { status: 502, headers: corsHeaders });
  }

  return Response.json({ ok: true }, { headers: corsHeaders });
});
