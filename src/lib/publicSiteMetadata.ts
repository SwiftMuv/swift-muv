export const PRIMARY_SITE_URL = "https://swift-muv.lovable.app";

type PublicPageMetadata = {
  title: string;
  description: string;
};

export const PUBLIC_PAGE_METADATA: Record<string, PublicPageMetadata> = {
  "/": {
    title: "SwiftMuv — On-Demand Moving & Furniture Delivery",
    description: "Book a vetted driver for local moving and furniture delivery across Canada, with upfront pricing and live GPS tracking from pickup to drop-off.",
  },
  "/how-it-works": {
    title: "How SwiftMuv Works — Quotes, Drivers & Live Tracking",
    description: "See how SwiftMuv takes you from an upfront quote and vehicle choice to secure payment, live driver tracking and an itemized receipt.",
  },
  "/drivers": {
    title: "Drive with SwiftMuv — Flexible Moving Jobs",
    description: "Apply to drive with SwiftMuv, choose when you go online, accept nearby moving jobs and withdraw your earnings to your bank.",
  },
  "/business": {
    title: "SwiftMuv for Business — Deliveries & Office Moves",
    description: "Arrange furniture and large-item deliveries, office moves and other business transport with upfront pricing and clear receipts.",
  },
  "/faq": {
    title: "SwiftMuv FAQs — Pricing, Payments & Live Tracking",
    description: "Find answers about SwiftMuv pricing, debit-card payments, live driver tracking, driver approval and booking a move ahead of time.",
  },
  "/contact": {
    title: "Contact SwiftMuv — Moving, Booking & Driver Support",
    description: "Contact SwiftMuv about a move, booking or driving with us, and learn about local, intercity and inter-province service across Canada.",
  },
  "/about": {
    title: "About SwiftMuv — Transparent Moving & Delivery",
    description: "Learn how SwiftMuv connects customers with verified transport providers through upfront pricing, real-time tracking and secure payments.",
  },
  "/terms": {
    title: "SwiftMuv Terms & Conditions — Customers and Drivers",
    description: "Read the marketplace terms for SwiftMuv customers and logistics providers, including bookings, pricing, payments, cargo and verification.",
  },
  "/terms-of-service": {
    title: "SwiftMuv Terms of Service — Platform Use & Content",
    description: "Read SwiftMuv's terms of service for platform access, intellectual property, permitted use, trademarks and user feedback.",
  },
  "/privacy-policy": {
    title: "SwiftMuv Privacy Policy — Your Data & Privacy Rights",
    description: "Read how SwiftMuv collects, uses and protects personal information, and how to access, correct or delete your data.",
  },
  "/account-deletion": {
    title: "Delete Your SwiftMuv Account — What to Expect",
    description: "Learn how to request SwiftMuv account deletion, what data is removed or retained, and how active bookings and payouts are handled.",
  },
};

const DEFAULT_METADATA = PUBLIC_PAGE_METADATA["/"];

const setMeta = (attribute: "name" | "property", key: string, content: string) => {
  let element = document.head.querySelector<HTMLMetaElement>(`meta[${attribute}="${key}"]`);
  if (!element) {
    element = document.createElement("meta");
    element.setAttribute(attribute, key);
    document.head.appendChild(element);
  }
  element.setAttribute("content", content);
};

const setMetadata = (metadata: PublicPageMetadata) => {
  document.title = metadata.title;
  setMeta("name", "description", metadata.description);
  setMeta("property", "og:title", metadata.title);
  setMeta("property", "og:description", metadata.description);
  setMeta("name", "twitter:title", metadata.title);
  setMeta("name", "twitter:description", metadata.description);
};

const setCanonical = (url: string) => {
  let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!link) {
    link = document.createElement("link");
    link.setAttribute("rel", "canonical");
    document.head.appendChild(link);
  }
  link.setAttribute("href", url);
  setMeta("property", "og:url", url);
};

export const applyPublicSiteMetadata = (pathname: string) => {
  const metadata = PUBLIC_PAGE_METADATA[pathname];
  if (!metadata) {
    // Keep app and account screens on the default head without giving them
    // a public marketing-page canonical after in-app navigation.
    setMetadata(DEFAULT_METADATA);
    document.head.querySelector('link[rel="canonical"]')?.remove();
    document.head.querySelector('meta[property="og:url"]')?.remove();
    return;
  }

  setMetadata(metadata);
  setCanonical(`${PRIMARY_SITE_URL}${pathname === "/" ? "/" : pathname}`);
};
