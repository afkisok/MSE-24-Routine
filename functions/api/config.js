const DEFAULT_CONFIG = {
  crName: "",
  crWhatsapp: "",
  acrName: "",
  acrWhatsapp: "",
  csvUrl: "https://docs.google.com/spreadsheets/d/e/2PACX-1vRqt1ukuTIbfOY1vwoh59yq1c1i6-b085awah1t0J36rStNDHzZUtvyp8MHVRjh9HQyF38XZ7__LGMQ/pub?output=csv"
};

export async function onRequestGet({ env }) {
  try {
    const stored = await env.CONFIG_KV.get("app_config", { type: "json" });
    return Response.json({ ...DEFAULT_CONFIG, ...(stored || {}) });
  } catch {
    return Response.json(DEFAULT_CONFIG);
  }
}

export async function onRequestPost({ request, env }) {
  try {
    const body = await request.json();
    const { action, pin, newPin, crName, crWhatsapp, acrName, acrWhatsapp, csvUrl } = body;

    const currentPin = (await env.CONFIG_KV.get("admin_pin")) || env.INITIAL_ADMIN_PIN;

    if (!currentPin || pin !== currentPin) {
      return Response.json({ error: "Invalid PIN" }, { status: 401 });
    }

    // PIN-only check from AdminPinDialog
    if (action === "verify") {
      return Response.json({ ok: true });
    }

    // Rotate 4-digit PIN if requested
    if (newPin !== undefined && newPin !== "") {
      if (!/^\d{4}$/.test(newPin)) {
        return Response.json({ error: "PIN must be 4 digits" }, { status: 400 });
      }
      await env.CONFIG_KV.put("admin_pin", newPin);
    }

    // Read existing stored config so partial updates (like PIN-only change) keep contacts/URL intact
    const existing = (await env.CONFIG_KV.get("app_config", { type: "json" })) || {};

    const updatedConfig = {
      crName: crName !== undefined ? crName : (existing.crName ?? ""),
      crWhatsapp: crWhatsapp !== undefined ? crWhatsapp : (existing.crWhatsapp ?? ""),
      acrName: acrName !== undefined ? acrName : (existing.acrName ?? ""),
      acrWhatsapp: acrWhatsapp !== undefined ? acrWhatsapp : (existing.acrWhatsapp ?? ""),
      csvUrl: csvUrl !== undefined ? csvUrl : (existing.csvUrl ?? "")
    };

    await env.CONFIG_KV.put("app_config", JSON.stringify(updatedConfig));
    return Response.json({ ok: true, config: updatedConfig });
  } catch {
    return Response.json({ error: "Failed to save config" }, { status: 500 });
  }
}