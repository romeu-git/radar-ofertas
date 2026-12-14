import { describe, expect, it } from "vitest";
import { rewriteToAffiliateUrl } from "@/lib/affiliates/rewriter";

describe("Affiliate Link Rewriter", () => {
  const override = {
    amazonTag: "minhatag-20",
    mercadoLivreMattTool: "55554444",
    mercadoLivreMattWord: "meucanal",
    shopeeAffiliateId: "shop_br_01",
    shopeeSubId: "vip_group",
  };

  it("strips third-party Amazon tag and injects configured tag", () => {
    const res = rewriteToAffiliateUrl(
      "https://www.amazon.com.br/Echo-Dot/dp/B09B8VGCR8/ref=nosim?tag=outro-20&utm_source=twitter",
      override
    );

    expect(res.marketplace).toBe("AMAZON");
    expect(res.cleanUrl).toBe("https://www.amazon.com.br/dp/B09B8VGCR8");
    expect(res.affiliateUrl).toBe(
      "https://www.amazon.com.br/dp/B09B8VGCR8?tag=minhatag-20"
    );
    expect(res.affiliateUrl).not.toContain("outro-20");
    expect(res.affiliateUrl).not.toContain("utm_source");
  });

  it("strips old Mercado Livre tracking and injects matt_tool and matt_word", () => {
    const res = rewriteToAffiliateUrl(
      "https://produto.mercadolivre.com.br/MLB-3948271650-airpods?matt_tool=123&matt_word=antigo",
      override
    );

    const parsed = new URL(res.affiliateUrl);
    expect(res.marketplace).toBe("MERCADO_LIVRE");
    expect(parsed.searchParams.get("matt_tool")).toBe("55554444");
    expect(parsed.searchParams.get("matt_word")).toBe("meucanal");
    expect(res.affiliateUrl).not.toContain("antigo");
  });

  it("strips old Shopee tracking and injects affiliate params", () => {
    const res = rewriteToAffiliateUrl(
      "https://shopee.com.br/Teclado-Aula-F75-i.918273645.19283746501?sp_atk=old&c=concorrente",
      override
    );

    const parsed = new URL(res.affiliateUrl);
    expect(res.marketplace).toBe("SHOPEE");
    expect(parsed.pathname).toBe("/product/918273645/19283746501");
    expect(parsed.searchParams.get("pid")).toBe("affiliates");
    expect(parsed.searchParams.get("c")).toBe("shop_br_01");
    expect(parsed.searchParams.get("sub_id")).toBe("vip_group");
    expect(parsed.searchParams.get("sp_atk")).toBeNull();
  });
});
