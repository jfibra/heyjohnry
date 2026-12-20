/**
 * Schema markup generator: form definitions, JSON-LD builders and checks for
 * eight types. Required and recommended fields follow Google's structured
 * data documentation as of December 2026:
 * https://developers.google.com/search/docs/appearance/structured-data/search-gallery
 *
 * Plain TypeScript, no imports: used by the page and by unit tests.
 */

export type SchemaType = "LocalBusiness" | "Organization" | "Article" | "Product" | "FAQPage" | "Event" | "Person" | "BreadcrumbList";
export type FieldKind = "text" | "textarea" | "url" | "email" | "tel" | "date" | "datetime" | "time" | "number" | "currency" | "select" | "urls";
export type Need = "required" | "recommended";
export type Row = Record<string, string>;

export interface FormValues {
  fields: Record<string, string>;
  groups: Record<string, Row[]>;
}

export interface Field {
  key: string;
  label: string;
  kind: FieldKind;
  need?: Need;
  hint?: string;
  placeholder?: string;
  options?: { value: string; label: string }[];
  /** Shown (and checked) only when this returns true. */
  when?: (v: FormValues) => boolean;
}

export interface Group {
  key: string;
  label: string;
  itemLabel: string;
  fields: Field[];
  min: number;
  max: number;
  hint?: string;
}

export interface Section {
  title: string;
  fields?: Field[];
  group?: Group;
}

export interface SchemaForm {
  type: SchemaType;
  label: string;
  /** What it's for, one sentence. */
  summary: string;
  /** Google's documentation page. */
  docs: string;
  /** Something to know before using it (limits on where Google shows it). */
  notice?: string;
  sections: Section[];
  defaults: FormValues;
}

export interface Issue {
  level: "error" | "warning" | "tip";
  field?: string;
  message: string;
}

const opt = (...values: [string, string][]) => values.map(([value, label]) => ({ value, label }));

const TIMEZONES = opt(
  ["+08:00", "Philippines, Singapore, Malaysia, Hong Kong (UTC+8)"],
  ["+07:00", "Thailand, Vietnam, Jakarta (UTC+7)"],
  ["+09:00", "Japan, Korea (UTC+9)"],
  ["+10:00", "Sydney, Brisbane (UTC+10)"],
  ["+05:30", "India (UTC+5:30)"],
  ["+04:00", "Dubai (UTC+4)"],
  ["+03:00", "Riyadh, Doha (UTC+3)"],
  ["+00:00", "London in winter, UTC"],
  ["+01:00", "Central Europe in winter (UTC+1)"],
  ["-05:00", "New York in winter (UTC−5)"],
  ["-08:00", "Los Angeles in winter (UTC−8)"],
);

const AVAILABILITY = opt(
  ["InStock", "In stock"],
  ["OutOfStock", "Out of stock"],
  ["PreOrder", "Pre-order"],
  ["BackOrder", "Back order"],
  ["LimitedAvailability", "Limited availability"],
  ["SoldOut", "Sold out"],
  ["Discontinued", "Discontinued"],
  ["OnlineOnly", "Online only"],
  ["InStoreOnly", "In store only"],
);

const BUSINESS_TYPES = opt(
  ["LocalBusiness", "Local business (general)"],
  ["ProfessionalService", "Professional service"],
  ["Store", "Store"],
  ["Restaurant", "Restaurant"],
  ["CafeOrCoffeeShop", "Café or coffee shop"],
  ["Bakery", "Bakery"],
  ["BarOrPub", "Bar or pub"],
  ["FastFoodRestaurant", "Fast food restaurant"],
  ["BeautySalon", "Beauty salon"],
  ["HairSalon", "Hair salon"],
  ["DaySpa", "Spa"],
  ["Dentist", "Dentist"],
  ["MedicalClinic", "Medical clinic"],
  ["Physician", "Doctor's office"],
  ["Pharmacy", "Pharmacy"],
  ["AutoRepair", "Auto repair shop"],
  ["AutoDealer", "Car dealer"],
  ["HomeAndConstructionBusiness", "Home and construction"],
  ["Electrician", "Electrician"],
  ["Plumber", "Plumber"],
  ["RealEstateAgent", "Real estate agent"],
  ["LegalService", "Legal service"],
  ["AccountingService", "Accounting service"],
  ["FinancialService", "Financial service"],
  ["InsuranceAgency", "Insurance agency"],
  ["TravelAgency", "Travel agency"],
  ["Hotel", "Hotel"],
  ["ExerciseGym", "Gym"],
  ["ChildCare", "Child care"],
  ["EmploymentAgency", "Employment agency"],
  ["ClothingStore", "Clothing store"],
  ["ElectronicsStore", "Electronics store"],
  ["GroceryStore", "Grocery store"],
  ["HardwareStore", "Hardware store"],
  ["FurnitureStore", "Furniture store"],
);
const FOOD = new Set(["Restaurant", "CafeOrCoffeeShop", "Bakery", "BarOrPub", "FastFoodRestaurant"]);

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const DAY_SETS: Record<string, string[]> = {
  weekdays: DAYS.slice(0, 5),
  weekend: DAYS.slice(5),
  everyday: DAYS,
  ...Object.fromEntries(DAYS.map((d) => [d, [d]])),
};
const DAY_OPTIONS = opt(["weekdays", "Monday to Friday"], ["weekend", "Saturday and Sunday"], ["everyday", "Every day"], ...DAYS.map((d) => [d, d] as [string, string]));

const address = (need?: Need): Field[] => [
  { key: "streetAddress", label: "Street address", kind: "text", need, placeholder: "123 Rizal Street, Barangay San Antonio" },
  { key: "addressLocality", label: "City or municipality", kind: "text", need, placeholder: "Makati" },
  { key: "addressRegion", label: "Province or region", kind: "text", placeholder: "Metro Manila" },
  { key: "postalCode", label: "Postal code", kind: "text", placeholder: "1200" },
  { key: "addressCountry", label: "Country code", kind: "text", need, hint: "Two letters, such as PH or US.", placeholder: "PH" },
];

const empty = (fields: Row = {}, groups: Record<string, Row[]> = {}): FormValues => ({ fields, groups });

export const SCHEMA_FORMS: SchemaForm[] = [
  {
    type: "LocalBusiness",
    label: "Local business",
    summary: "A shop, clinic, office or restaurant people can visit: address, phone, hours and map location.",
    docs: "https://developers.google.com/search/docs/appearance/structured-data/local-business",
    sections: [
      {
        title: "Business",
        fields: [
          { key: "businessType", label: "Type of business", kind: "select", options: BUSINESS_TYPES, hint: "The closest match. Use Local business if none fits." },
          { key: "name", label: "Business name", kind: "text", need: "required", placeholder: "Example Bakery" },
          { key: "url", label: "Website", kind: "url", need: "recommended", placeholder: "https://example.com/" },
          { key: "telephone", label: "Phone", kind: "tel", need: "recommended", hint: "With the country code, such as +63 2 8123 4567.", placeholder: "+63 2 8123 4567" },
          { key: "email", label: "Email", kind: "email" },
          { key: "image", label: "Photo of the business", kind: "url", hint: "A full image address. A storefront or interior photo works well.", placeholder: "https://example.com/storefront.jpg" },
          { key: "description", label: "Description", kind: "textarea" },
          { key: "priceRange", label: "Price range", kind: "text", need: "recommended", hint: "Under 100 characters, such as ₱₱ or ₱200–₱800.", placeholder: "₱₱" },
          { key: "servesCuisine", label: "Cuisine", kind: "text", need: "recommended", placeholder: "Filipino", when: (v) => FOOD.has(v.fields.businessType) },
          { key: "menu", label: "Menu page", kind: "url", need: "recommended", placeholder: "https://example.com/menu", when: (v) => FOOD.has(v.fields.businessType) },
        ],
      },
      { title: "Address", fields: address("required") },
      {
        title: "Map location",
        fields: [
          { key: "latitude", label: "Latitude", kind: "number", need: "recommended", hint: "In Google Maps, right-click the pin to copy it.", placeholder: "14.5547" },
          { key: "longitude", label: "Longitude", kind: "number", need: "recommended", placeholder: "121.0244" },
        ],
      },
      {
        title: "Opening hours",
        group: {
          key: "hours",
          label: "Opening hours",
          itemLabel: "Hours",
          min: 0,
          max: 10,
          hint: "Open 24 hours: opens 00:00, closes 23:59.",
          fields: [
            { key: "days", label: "Days", kind: "select", options: DAY_OPTIONS },
            { key: "opens", label: "Opens", kind: "time" },
            { key: "closes", label: "Closes", kind: "time" },
          ],
        },
      },
      { title: "Profiles", fields: [{ key: "sameAs", label: "Social and listing pages", kind: "urls", hint: "One address per line: Facebook page, Google Business Profile, Instagram…" }] },
    ],
    defaults: empty({ businessType: "LocalBusiness", addressCountry: "PH" }, { hours: [{ days: "weekdays", opens: "09:00", closes: "18:00" }] }),
  },
  {
    type: "Organization",
    label: "Organization",
    summary: "Your company or group: logo, contact details and official profiles, usually on the homepage or About page.",
    docs: "https://developers.google.com/search/docs/appearance/structured-data/organization",
    sections: [
      {
        title: "Organization",
        fields: [
          {
            key: "orgType",
            label: "Type",
            kind: "select",
            options: opt(["Organization", "Organization (general)"], ["Corporation", "Corporation"], ["OnlineBusiness", "Online business"], ["OnlineStore", "Online store"], ["NGO", "Non-profit (NGO)"], ["EducationalOrganization", "School or training provider"]),
          },
          { key: "name", label: "Name", kind: "text", need: "recommended", placeholder: "Example Corporation" },
          { key: "alternateName", label: "Other name or acronym", kind: "text" },
          { key: "legalName", label: "Registered legal name", kind: "text" },
          { key: "url", label: "Website", kind: "url", need: "recommended", placeholder: "https://example.com/" },
          { key: "logo", label: "Logo", kind: "url", need: "recommended", hint: "At least 112 × 112 pixels, on a plain background.", placeholder: "https://example.com/logo.png" },
          { key: "description", label: "Description", kind: "textarea", need: "recommended" },
          { key: "email", label: "Email", kind: "email", need: "recommended" },
          { key: "telephone", label: "Phone", kind: "tel", need: "recommended", placeholder: "+63 2 8123 4567" },
          { key: "foundingDate", label: "Founded", kind: "date", need: "recommended" },
        ],
      },
      { title: "Address", fields: address("recommended") },
      {
        title: "Customer contact",
        fields: [
          {
            key: "contactType",
            label: "Contact for",
            kind: "select",
            options: opt(["customer service", "Customer service"], ["sales", "Sales"], ["technical support", "Technical support"], ["billing support", "Billing"]),
          },
          { key: "contactTelephone", label: "Contact phone", kind: "tel", need: "recommended" },
          { key: "contactEmail", label: "Contact email", kind: "email", need: "recommended" },
        ],
      },
      { title: "Profiles", fields: [{ key: "sameAs", label: "Official profiles", kind: "urls", need: "recommended", hint: "One address per line: LinkedIn, Facebook, X, Wikipedia…" }] },
    ],
    defaults: empty({ orgType: "Organization", contactType: "customer service" }),
  },
  {
    type: "Article",
    label: "Article",
    summary: "A blog post or news story: headline, images, dates and author.",
    docs: "https://developers.google.com/search/docs/appearance/structured-data/article",
    sections: [
      {
        title: "Article",
        fields: [
          { key: "articleType", label: "Type", kind: "select", options: opt(["BlogPosting", "Blog post"], ["Article", "Article"], ["NewsArticle", "News article"]) },
          { key: "headline", label: "Headline", kind: "text", need: "recommended", hint: "The article's title as readers see it." },
          { key: "url", label: "Article address", kind: "url", placeholder: "https://example.com/blog/my-post" },
          { key: "description", label: "Summary", kind: "textarea" },
          { key: "image", label: "Images", kind: "urls", need: "recommended", hint: "One address per line. Several shapes (16:9, 4:3, 1:1) help Google pick the right one." },
          { key: "datePublished", label: "Published", kind: "datetime", need: "recommended" },
          { key: "dateModified", label: "Last updated", kind: "datetime", need: "recommended" },
          { key: "timezone", label: "Time zone", kind: "select", options: TIMEZONES },
        ],
      },
      {
        title: "Authors",
        group: {
          key: "authors",
          label: "Authors",
          itemLabel: "Author",
          min: 1,
          max: 5,
          fields: [
            { key: "name", label: "Name", kind: "text", need: "recommended" },
            { key: "url", label: "Profile page", kind: "url", need: "recommended", hint: "An author page on your site or a social profile." },
            { key: "type", label: "Author is a", kind: "select", options: opt(["Person", "Person"], ["Organization", "Organization"]) },
          ],
        },
      },
      {
        title: "Publisher",
        fields: [
          { key: "publisherName", label: "Publisher name", kind: "text" },
          { key: "publisherLogo", label: "Publisher logo", kind: "url" },
        ],
      },
    ],
    defaults: empty({ articleType: "BlogPosting", timezone: "+08:00" }, { authors: [{ name: "", url: "", type: "Person" }] }),
  },
  {
    type: "Product",
    label: "Product",
    summary: "A product page: name, images, brand and price, so Google can show the price and stock in results.",
    docs: "https://developers.google.com/search/docs/appearance/structured-data/product-snippet",
    notice:
      "Ratings and reviews aren't part of this form. Add them only for genuine customer reviews that visitors can read on the same page; Google's review guidelines rule out fake and undisclosed incentivized reviews.",
    sections: [
      {
        title: "Product",
        fields: [
          { key: "name", label: "Product name", kind: "text", need: "required" },
          { key: "description", label: "Description", kind: "textarea" },
          { key: "image", label: "Images", kind: "urls", hint: "One address per line." },
          { key: "brand", label: "Brand", kind: "text" },
          { key: "sku", label: "SKU", kind: "text" },
          { key: "gtin", label: "Barcode (GTIN)", kind: "text", hint: "8, 12, 13 or 14 digits." },
          { key: "url", label: "Product page", kind: "url" },
        ],
      },
      {
        title: "Price",
        fields: [
          { key: "price", label: "Price", kind: "number", need: "required", hint: "Digits only, with a dot for centavos: 1499.00", placeholder: "1499.00" },
          { key: "priceCurrency", label: "Currency", kind: "currency", need: "recommended", hint: "Three letters, such as PHP or USD.", placeholder: "PHP" },
          { key: "availability", label: "Availability", kind: "select", need: "recommended", options: AVAILABILITY },
          { key: "itemCondition", label: "Condition", kind: "select", options: opt(["NewCondition", "New"], ["UsedCondition", "Used"], ["RefurbishedCondition", "Refurbished"]) },
          { key: "priceValidUntil", label: "Price valid until", kind: "date", need: "recommended", hint: "For a sale price that ends on a set date." },
        ],
      },
    ],
    defaults: empty({ priceCurrency: "PHP", availability: "InStock", itemCondition: "NewCondition" }),
  },
  {
    type: "FAQPage",
    label: "FAQ page",
    summary: "Questions and answers shown on the page.",
    docs: "https://schema.org/FAQPage",
    notice:
      "Google stopped showing FAQ rich results in May 2026, so this markup won't add anything to Google results and the Rich Results Test won't list it. It's still valid schema.org markup.",
    sections: [
      {
        title: "Questions",
        group: {
          key: "faqs",
          label: "Questions and answers",
          itemLabel: "Question",
          min: 1,
          max: 30,
          hint: "Use the same questions and answers that visitors can read on the page.",
          fields: [
            { key: "q", label: "Question", kind: "text", need: "required" },
            { key: "a", label: "Answer", kind: "textarea", need: "required" },
          ],
        },
      },
    ],
    defaults: empty({}, { faqs: [{ q: "", a: "" }] }),
  },
  {
    type: "Event",
    label: "Event",
    summary: "A concert, workshop, webinar or sale with a date: when, where, tickets and organizer.",
    docs: "https://developers.google.com/search/docs/appearance/structured-data/event",
    notice:
      "Google shows event results only in some countries: it lists Australia, Brazil, Canada, Germany, India, Latin America, Spain, the UK and the US. Each event needs its own page.",
    sections: [
      {
        title: "Event",
        fields: [
          { key: "name", label: "Event name", kind: "text", need: "required" },
          { key: "startDate", label: "Starts", kind: "datetime", need: "required" },
          { key: "endDate", label: "Ends", kind: "datetime", need: "recommended" },
          { key: "timezone", label: "Time zone", kind: "select", options: TIMEZONES },
          { key: "attendance", label: "Where", kind: "select", options: opt(["offline", "In person"], ["online", "Online"], ["mixed", "In person and online"]) },
          {
            key: "eventStatus",
            label: "Status",
            kind: "select",
            need: "recommended",
            options: opt(["EventScheduled", "Scheduled"], ["EventRescheduled", "Rescheduled"], ["EventPostponed", "Postponed"], ["EventCancelled", "Cancelled"], ["EventMovedOnline", "Moved online"]),
          },
          { key: "previousStartDate", label: "Original start", kind: "datetime", need: "recommended", when: (v) => v.fields.eventStatus === "EventRescheduled" },
          { key: "description", label: "Description", kind: "textarea", need: "recommended" },
          { key: "image", label: "Images", kind: "urls", need: "recommended", hint: "One address per line." },
        ],
      },
      {
        title: "Venue",
        fields: [
          { key: "placeName", label: "Venue name", kind: "text", need: "recommended", when: (v) => v.fields.attendance !== "online" },
          ...address("required").map((f) => ({ ...f, when: (v: FormValues) => v.fields.attendance !== "online" })),
          { key: "onlineUrl", label: "Online event address", kind: "url", need: "required", when: (v) => v.fields.attendance !== "offline", hint: "Where people join: a livestream or meeting page." },
        ],
      },
      {
        title: "Tickets",
        fields: [
          { key: "price", label: "Ticket price", kind: "number", need: "recommended", hint: "0 for a free event.", placeholder: "500" },
          { key: "priceCurrency", label: "Currency", kind: "currency", need: "recommended", placeholder: "PHP" },
          { key: "availability", label: "Availability", kind: "select", need: "recommended", options: AVAILABILITY.filter((o) => ["InStock", "SoldOut", "PreOrder", "LimitedAvailability"].includes(o.value)) },
          { key: "ticketUrl", label: "Ticket page", kind: "url", need: "recommended" },
          { key: "validFrom", label: "Tickets on sale from", kind: "datetime", need: "recommended" },
        ],
      },
      {
        title: "People",
        fields: [
          { key: "organizerName", label: "Organizer", kind: "text", need: "recommended" },
          { key: "organizerUrl", label: "Organizer website", kind: "url", need: "recommended" },
          { key: "performerName", label: "Performer or speaker", kind: "text", need: "recommended" },
        ],
      },
    ],
    defaults: empty({ timezone: "+08:00", attendance: "offline", eventStatus: "EventScheduled", priceCurrency: "PHP", availability: "InStock", addressCountry: "PH" }),
  },
  {
    type: "Person",
    label: "Person",
    summary: "A person's profile or About page: name, job, photo and social profiles.",
    docs: "https://developers.google.com/search/docs/appearance/structured-data/profile-page",
    sections: [
      {
        title: "Person",
        fields: [
          {
            key: "wrap",
            label: "Markup for",
            kind: "select",
            options: opt(["profile", "A profile or About page about this person (ProfilePage)"], ["person", "Any other page (Person only)"]),
            hint: "Google's profile page rich result is for pages focused on one person, such as an About me page.",
          },
          { key: "name", label: "Name", kind: "text", need: "required" },
          { key: "alternateName", label: "Other name or handle", kind: "text", need: "recommended" },
          { key: "jobTitle", label: "Job title", kind: "text" },
          { key: "worksFor", label: "Works for", kind: "text", hint: "The organization's name." },
          { key: "url", label: "Website", kind: "url" },
          { key: "image", label: "Photo", kind: "url", need: "recommended" },
          { key: "description", label: "Short bio", kind: "textarea", need: "recommended" },
          { key: "sameAs", label: "Profiles", kind: "urls", need: "recommended", hint: "One address per line: LinkedIn, GitHub, X, Instagram…" },
        ],
      },
    ],
    defaults: empty({ wrap: "profile" }),
  },
  {
    type: "BreadcrumbList",
    label: "Breadcrumbs",
    summary: "The page's place in your site, such as Home › Blog › This post.",
    docs: "https://developers.google.com/search/docs/appearance/structured-data/breadcrumb",
    notice: "Google shows breadcrumbs in desktop results.",
    sections: [
      {
        title: "Trail",
        group: {
          key: "crumbs",
          label: "Breadcrumbs, from the homepage down",
          itemLabel: "Level",
          min: 1,
          max: 10,
          hint: "The last level can be left without an address: Google uses the page's own.",
          fields: [
            { key: "name", label: "Name", kind: "text", need: "required" },
            { key: "url", label: "Address", kind: "url", need: "required" },
          ],
        },
      },
    ],
    defaults: empty({}, { crumbs: [{ name: "Home", url: "" }, { name: "", url: "" }] }),
  },
];

export const FORM_BY_TYPE = new Map(SCHEMA_FORMS.map((f) => [f.type, f]));

export function defaultsFor(type: SchemaType): FormValues {
  const d = FORM_BY_TYPE.get(type)!.defaults;
  return { fields: { ...d.fields }, groups: Object.fromEntries(Object.entries(d.groups).map(([k, rows]) => [k, rows.map((r) => ({ ...r }))])) };
}

// --- building ---------------------------------------------------------------

type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

/** Drops empty strings, empty arrays and objects left with only @type. */
export function prune(value: unknown): Json | undefined {
  if (value === null || value === undefined) return undefined;
  if (typeof value === "string") return value.trim() === "" ? undefined : value.trim();
  if (typeof value === "number" || typeof value === "boolean") return value;
  if (Array.isArray(value)) {
    const items = value.map(prune).filter((v): v is Json => v !== undefined);
    return items.length ? items : undefined;
  }
  const out: { [key: string]: Json } = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    const p = prune(v);
    if (p !== undefined) out[k] = p;
  }
  const keys = Object.keys(out).filter((k) => k !== "@type" && k !== "@context");
  return keys.length ? out : undefined;
}

const lines = (text: string | undefined) =>
  (text ?? "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
const one = (list: string[]) => (list.length === 1 ? list[0] : list);
const withZone = (value: string | undefined, zone: string | undefined) => {
  const v = (value ?? "").trim();
  if (!v) return "";
  return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v) ? `${v}${zone || "+08:00"}` : v;
};
const num = (value: string | undefined) => {
  const v = (value ?? "").trim();
  return v === "" || !Number.isFinite(Number(v)) ? v : Number(v);
};
const postalAddress = (f: Row) => ({
  "@type": "PostalAddress",
  streetAddress: f.streetAddress,
  addressLocality: f.addressLocality,
  addressRegion: f.addressRegion,
  postalCode: f.postalCode,
  addressCountry: (f.addressCountry ?? "").toUpperCase(),
});

export function buildSchema(type: SchemaType, v: FormValues): Record<string, Json> {
  const f = v.fields;
  const g = (key: string) => v.groups[key] ?? [];
  let data: Record<string, unknown>;
  switch (type) {
    case "LocalBusiness": {
      const food = FOOD.has(f.businessType);
      data = {
        "@type": f.businessType || "LocalBusiness",
        name: f.name,
        url: f.url,
        telephone: f.telephone,
        email: f.email,
        image: f.image,
        description: f.description,
        priceRange: f.priceRange,
        servesCuisine: food ? f.servesCuisine : "",
        menu: food ? f.menu : "",
        address: postalAddress(f),
        geo: f.latitude && f.longitude ? { "@type": "GeoCoordinates", latitude: num(f.latitude), longitude: num(f.longitude) } : undefined,
        openingHoursSpecification: g("hours")
          .filter((h) => h.opens && h.closes)
          .map((h) => ({ "@type": "OpeningHoursSpecification", dayOfWeek: one(DAY_SETS[h.days] ?? DAYS), opens: h.opens, closes: h.closes })),
        sameAs: one(lines(f.sameAs)),
      };
      break;
    }
    case "Organization":
      data = {
        "@type": f.orgType || "Organization",
        name: f.name,
        alternateName: f.alternateName,
        legalName: f.legalName,
        url: f.url,
        logo: f.logo,
        description: f.description,
        email: f.email,
        telephone: f.telephone,
        foundingDate: f.foundingDate,
        address: postalAddress(f),
        contactPoint:
          f.contactTelephone || f.contactEmail ? { "@type": "ContactPoint", contactType: f.contactType, telephone: f.contactTelephone, email: f.contactEmail } : undefined,
        sameAs: one(lines(f.sameAs)),
      };
      break;
    case "Article":
      data = {
        "@type": f.articleType || "BlogPosting",
        headline: f.headline,
        description: f.description,
        mainEntityOfPage: f.url ? { "@type": "WebPage", "@id": f.url } : undefined,
        image: one(lines(f.image)),
        datePublished: withZone(f.datePublished, f.timezone),
        dateModified: withZone(f.dateModified, f.timezone),
        author: g("authors").map((a) => ({ "@type": a.type || "Person", name: a.name, url: a.url })),
        publisher: f.publisherName
          ? { "@type": "Organization", name: f.publisherName, logo: f.publisherLogo ? { "@type": "ImageObject", url: f.publisherLogo } : undefined }
          : undefined,
      };
      break;
    case "Product":
      data = {
        "@type": "Product",
        name: f.name,
        description: f.description,
        image: one(lines(f.image)),
        brand: f.brand ? { "@type": "Brand", name: f.brand } : undefined,
        sku: f.sku,
        gtin: f.gtin,
        url: f.url,
        offers: {
          "@type": "Offer",
          url: f.url,
          price: num(f.price),
          priceCurrency: (f.priceCurrency ?? "").toUpperCase(),
          availability: f.availability ? `https://schema.org/${f.availability}` : "",
          itemCondition: f.itemCondition ? `https://schema.org/${f.itemCondition}` : "",
          priceValidUntil: f.priceValidUntil,
        },
      };
      break;
    case "FAQPage":
      data = {
        "@type": "FAQPage",
        mainEntity: g("faqs")
          .filter((q) => q.q?.trim() && q.a?.trim())
          .map((q) => ({ "@type": "Question", name: q.q, acceptedAnswer: { "@type": "Answer", text: q.a } })),
      };
      break;
    case "Event": {
      const place = { "@type": "Place", name: f.placeName, address: postalAddress(f) };
      const virtual = { "@type": "VirtualLocation", url: f.onlineUrl };
      const attendance = f.attendance || "offline";
      data = {
        "@type": "Event",
        name: f.name,
        startDate: withZone(f.startDate, f.timezone),
        endDate: withZone(f.endDate, f.timezone),
        eventAttendanceMode: `https://schema.org/${attendance === "online" ? "OnlineEventAttendanceMode" : attendance === "mixed" ? "MixedEventAttendanceMode" : "OfflineEventAttendanceMode"}`,
        eventStatus: f.eventStatus ? `https://schema.org/${f.eventStatus}` : "",
        previousStartDate: f.eventStatus === "EventRescheduled" ? withZone(f.previousStartDate, f.timezone) : "",
        location: attendance === "online" ? virtual : attendance === "mixed" ? [place, virtual] : place,
        description: f.description,
        image: one(lines(f.image)),
        offers:
          f.price || f.ticketUrl
            ? {
                "@type": "Offer",
                url: f.ticketUrl,
                price: num(f.price),
                priceCurrency: (f.priceCurrency ?? "").toUpperCase(),
                availability: f.availability ? `https://schema.org/${f.availability}` : "",
                validFrom: withZone(f.validFrom, f.timezone),
              }
            : undefined,
        organizer: f.organizerName || f.organizerUrl ? { "@type": "Organization", name: f.organizerName, url: f.organizerUrl } : undefined,
        performer: f.performerName ? { "@type": "Person", name: f.performerName } : undefined,
      };
      break;
    }
    case "Person": {
      const person = {
        "@type": "Person",
        name: f.name,
        alternateName: f.alternateName,
        jobTitle: f.jobTitle,
        worksFor: f.worksFor ? { "@type": "Organization", name: f.worksFor } : undefined,
        url: f.url,
        image: f.image,
        description: f.description,
        sameAs: one(lines(f.sameAs)),
      };
      data = f.wrap === "person" ? person : { "@type": "ProfilePage", mainEntity: person };
      break;
    }
    case "BreadcrumbList": {
      const crumbs = g("crumbs").filter((c) => c.name?.trim() || c.url?.trim());
      data = {
        "@type": "BreadcrumbList",
        itemListElement: crumbs.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.name, item: c.url })),
      };
      break;
    }
  }
  const pruned = (prune(data) ?? { "@type": data["@type"] as string }) as Record<string, Json>;
  return { "@context": "https://schema.org", ...pruned };
}

/** The <script> tag to paste into the page's HTML. "<" is escaped so the JSON can't close the tag. */
export function toScriptTag(data: Record<string, Json>): string {
  return `<script type="application/ld+json">\n${JSON.stringify(data, null, 2).replace(/</g, "\\u003c")}\n</script>`;
}

// --- checking ---------------------------------------------------------------

const URL_RE = /^https?:\/\/[^\s/$.?#][^\s]*$/i;
const isUrl = (s: string) => {
  if (!URL_RE.test(s)) return false;
  try {
    new URL(s);
    return true;
  } catch {
    return false;
  }
};

function formatIssue(field: Field, value: string): string | null {
  const v = value.trim();
  if (!v) return null;
  switch (field.kind) {
    case "url":
      return isUrl(v) ? null : `${field.label}: use a full address starting with https://`;
    case "urls": {
      const bad = lines(v).filter((l) => !isUrl(l));
      return bad.length ? `${field.label}: ${bad.length === 1 ? `“${bad[0]}” isn't` : `${bad.length} lines aren't`} a full address starting with https://` : null;
    }
    case "email":
      return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? null : `${field.label}: that doesn't look like an email address`;
    case "tel":
      return /^\+?[\d\s().-]{6,}$/.test(v) ? null : `${field.label}: use digits, spaces and a leading + only`;
    case "number":
      return /^-?\d+(\.\d+)?$/.test(v) ? null : `${field.label}: digits only, with a dot for decimals (no currency sign or commas)`;
    case "currency":
      return /^[A-Za-z]{3}$/.test(v) ? null : `${field.label}: use a three-letter code such as PHP or USD`;
    case "date":
      return /^\d{4}-\d{2}-\d{2}$/.test(v) ? null : `${field.label}: use a date like 2026-12-31`;
    case "datetime":
      return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(v) ? null : `${field.label}: pick a date and time`;
    default:
      return null;
  }
}

/** Errors (Google requires it, or it's malformed), warnings and tips (Google recommends it). */
export function checkSchema(type: SchemaType, v: FormValues): Issue[] {
  const form = FORM_BY_TYPE.get(type)!;
  const issues: Issue[] = [];
  const missing = (field: Field, value: string | undefined, where = "") => {
    if ((value ?? "").trim()) return;
    if (field.need === "required") issues.push({ level: "error", field: field.key, message: `${where}${field.label} is required by Google.` });
    else if (field.need === "recommended") issues.push({ level: "tip", field: field.key, message: `${where}${field.label} is recommended by Google.` });
  };
  for (const section of form.sections) {
    for (const field of section.fields ?? []) {
      if (field.when && !field.when(v)) continue;
      const value = v.fields[field.key] ?? "";
      missing(field, value);
      const bad = formatIssue(field, value);
      if (bad) issues.push({ level: "error", field: field.key, message: `${bad}.` });
    }
    if (section.group) {
      const rows = v.groups[section.group.key] ?? [];
      rows.forEach((row, i) => {
        const filled = section.group!.fields.some((fl) => fl.kind !== "select" && (row[fl.key] ?? "").trim());
        if (!filled && rows.length > section.group!.min) return;
        for (const field of section.group!.fields) {
          // The last breadcrumb may leave out its address.
          if (type === "BreadcrumbList" && field.key === "url" && i === rows.length - 1 && rows.length > 1) continue;
          missing(field, row[field.key], `${section.group!.itemLabel} ${i + 1}: `);
          const bad = formatIssue(field, row[field.key] ?? "");
          if (bad) issues.push({ level: "error", field: `${section.group!.key}.${i}.${field.key}`, message: `${section.group!.itemLabel} ${i + 1}: ${bad}.` });
        }
      });
    }
  }
  const f = v.fields;
  if (type === "BreadcrumbList" && (v.groups.crumbs ?? []).filter((c) => c.name?.trim()).length < 2) {
    issues.push({ level: "warning", message: "A breadcrumb trail usually has at least two levels, such as Home › This page." });
  }
  if (type === "Event" && f.startDate && f.endDate && f.endDate < f.startDate) {
    issues.push({ level: "error", field: "endDate", message: "The event ends before it starts." });
  }
  if ((type === "Event" || type === "Product") && f.price && !f.priceCurrency) {
    issues.push({ level: "warning", field: "priceCurrency", message: "Add the currency so the price can be shown." });
  }
  if (type === "LocalBusiness" && f.priceRange && f.priceRange.length >= 100) {
    issues.push({ level: "warning", field: "priceRange", message: "Keep the price range under 100 characters." });
  }
  if ((type === "LocalBusiness" || type === "Event") && (f.latitude || f.longitude) && !(f.latitude && f.longitude)) {
    issues.push({ level: "warning", field: "latitude", message: "Add both latitude and longitude, or neither." });
  }
  if (f.addressCountry && !/^[A-Za-z]{2}$/.test(f.addressCountry.trim()) && !(type === "Event" && f.attendance === "online")) {
    issues.push({ level: "warning", field: "addressCountry", message: "Use the two-letter country code, such as PH." });
  }
  if (type === "Product" && f.gtin && !/^(\d{8}|\d{12}|\d{13}|\d{14})$/.test(f.gtin.trim())) {
    issues.push({ level: "error", field: "gtin", message: "A GTIN has 8, 12, 13 or 14 digits." });
  }
  const order = { error: 0, warning: 1, tip: 2 };
  return issues.sort((a, b) => order[a.level] - order[b.level]);
}

export const RICH_RESULTS_TEST = "https://search.google.com/test/rich-results";
export const SCHEMA_VALIDATOR = "https://validator.schema.org/";
