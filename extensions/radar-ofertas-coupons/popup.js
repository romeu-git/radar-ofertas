const API_BASE = "http://localhost:3000";

async function loadCoupons() {
  const listEl = document.getElementById("list");
  try {
    const res = await fetch(`${API_BASE}/api/coupons`);
    const data = await res.json();
    const coupons = Array.isArray(data.coupons) ? data.coupons.slice(0, 6) : [];
    if (coupons.length === 0) {
      listEl.textContent = "Nenhum cupom ativo no momento.";
      return;
    }

    listEl.innerHTML = coupons
      .map(
        (c) => `
        <div class="card">
          <div style="font-size:10px;color:#9ca3af;text-transform:uppercase;font-weight:700;">${c.marketplace}</div>
          <div style="font-size:12px;font-weight:600;color:#fff;margin-top:2px;">${c.title}</div>
          <div class="code-row">
            <span class="code">${c.code}</span>
            <button data-code="${c.code}" data-url="${c.resolvedAffiliateUrl}">Copiar &amp; Ir</button>
          </div>
        </div>
      `
      )
      .join("");

    listEl.querySelectorAll("button").forEach((btn) => {
      btn.addEventListener("click", () => {
        const code = btn.getAttribute("data-code");
        const url = btn.getAttribute("data-url");
        navigator.clipboard.writeText(code);
        btn.textContent = "Copiado!";
        if (url) {
          chrome.tabs.create({ url: `${url}#radar_coupon=${encodeURIComponent(code)}` });
        }
      });
    });
  } catch {
    listEl.textContent =
      "Conecte-se ao servidor Radar de Ofertas em http://localhost:3000.";
  }
}

loadCoupons();
