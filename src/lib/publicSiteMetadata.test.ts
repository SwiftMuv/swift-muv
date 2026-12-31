import { beforeEach, describe, expect, it } from "vitest";
import { applyPublicSiteMetadata, PRIMARY_SITE_URL, PUBLIC_PAGE_METADATA } from "./publicSiteMetadata";

describe("public site metadata", () => {
  beforeEach(() => {
    document.head.innerHTML = "";
  });

  it("sets the selected page's title, description and canonical address", () => {
    applyPublicSiteMetadata("/drivers");

    const metadata = PUBLIC_PAGE_METADATA["/drivers"];
    expect(document.title).toBe(metadata.title);
    expect(document.head.querySelector('meta[name="description"]')?.getAttribute("content")).toBe(metadata.description);
    expect(document.head.querySelector('link[rel="canonical"]')?.getAttribute("href")).toBe(`${PRIMARY_SITE_URL}/drivers`);
    expect(document.head.querySelector('meta[property="og:url"]')?.getAttribute("content")).toBe(`${PRIMARY_SITE_URL}/drivers`);
  });

  it("removes a public canonical when navigation reaches an app route", () => {
    applyPublicSiteMetadata("/faq");
    applyPublicSiteMetadata("/admin");

    expect(document.head.querySelector('link[rel="canonical"]')).toBeNull();
    expect(document.head.querySelector('meta[property="og:url"]')).toBeNull();
  });
});
