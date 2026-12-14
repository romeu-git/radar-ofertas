(() => {
  const API_BASE = "http://localhost:3000";

  function detectMarketplace(host) {
    if (host.includes("mercadolivre.com.br")) return "MERCADO_LIVRE";
    if (host.includes("amazon.com.br")) return "AMAZON";
    if (host.includes("shopee.com.br")) return "SHOPEE";
    return null;
  }

  function extractHashCoupon() {
    const match = window.location.hash.match(/radar_coupon=([A-Z0-9_-]+)/i);
    return match ? decodeURIComponent(match[1]).toUpperCase() : null;
  }

  function tryFillCouponInput(code) {
    const selectors = [
      'input[name*="coupon" i]',
      'input[name*="voucher" i]',
      'input[name*="promo" i]',
      'input[placeholder*="cupom" i]',
      'input[placeholder*="código" i]',
      'input[id*="coupon" i]',
      'input[id*="claimCode" i]',
    ];
    for (const sel of selectors) {
      const input = document.querySelector(sel);
      if (input && !input.disabled) {
        input.focus();
        input.value = code;
        input.dispatchEvent(new Event("input", { bubbles: true }));
        input.dispatchEvent(new Event("change", { bubbles: true }));
        return true;
      }
    }
    return false;
  }

  function renderFloatingPill(marketplace, activeCode, coupons) {
    if (document.getElementById("radar-ofertas-pill")) return;

    const pill = document.createElement("div");
    pill.id = "radar-ofertas-pill";
    Object.assign(pill.style, {
      position: "fixed",
      bottom: "20px",
      right: "20px",
      zIndex: "2147483647",
      background: "#111318",
      color: "#FFFFFF",
      border: "1px solid #272C38",
      borderRadius: "12px",
      padding: "12px 14px",
      fontFamily: "system-ui, -apple-system, sans-serif",
      fontSize: "12px",
      boxShadow: "0 12px 32px rgba(0,0,0,0.35)",
      maxWidth: "300px",
    });

    const primaryCode = activeCode || coupons[0]?.code;
    pill.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:8px;">
        <strong style="color:#FF4D2D;font-size:12px;">Radar de Ofertas • ${coupons.length} cupom(ns)</strong>
        <button id="radar-close" style="background:none;border:none;color:#9CA3AF;cursor:pointer;font-size:14px;">✕</button>
      </div>
      ${
        primaryCode
          ? `<div style="margin-bottom:8px;color:#E5E7EB;">Melhor cupom: <code style="background:#1B1F29;padding:2px 6px;border-radius:4px;border:1px dashed #FF4D2D;color:#FF8A75;font-weight:700;">${primaryCode}</code></div>
             <button id="radar-apply" style="width:100%;background:#047857;color:#fff;border:none;border-radius:6px;padding:7px 10px;font-weight:700;cursor:pointer;">Aplicar / Copiar ${primaryCode}</button>`
          : `<div style="color:#9CA3AF;">Nenhum cupom ativo encontrado para ${marketplace}.</div>`
      }
    `;

    document.body.appendChild(pill);

    pill.querySelector("#radar-close")?.addEventListener("click", () => pill.remove());
    pill.querySelector("#radar-apply")?.addEventListener("click", () => {
      if (!primaryCode) return;
      const filled = tryFillCouponInput(primaryCode);
      navigator.clipboard?.writeText(primaryCode).catch(() => {});
      const btn = pill.querySelector("#radar-apply");
      if (btn) {
        btn.textContent = filled
          ? `Cupom ${primaryCode} preenchido!`
          : `Copiado (${primaryCode}) — cole no checkout!`;
      }
    });
  }

  const marketplace = detectMarketplace(window.location.hostname);
  if (!marketplace) return;

  const hashCoupon = extractHashCoupon();
  if (hashCoupon && typeof chrome !== "undefined" && chrome.storage) {
    chrome.storage.local.set({ [`coupon_${marketplace}`]: hashCoupon });
  }

  fetch(`${API_BASE}/api/coupons?marketplace=${marketplace}`)
    .then((r) => r.json())
    .then((data) => {
      const coupons = Array.isArray(data.coupons) ? data.coupons : [];
      if (hashCoupon || coupons.length > 0) {
        renderFloatingPill(marketplace, hashCoupon, coupons);
      }
    })
    .catch(() => {
      if (hashCoupon) {
        renderFloatingPill(marketplace, hashCoupon, []);
      }
    });
})();
