-- Add Fieldnote (https://fieldnote.news) to HeyJohnry Studio → Portfolio
-- alongside its 7 HD gallery screenshots in public.project_images.
-- Idempotent: never overwrites an existing Fieldnote row or gallery edits made in Studio.

insert into public.projects (
  legacy_id,
  slug,
  title,
  tagline,
  description,
  long_description,
  case_study,
  category,
  tags,
  thumbnail_url,
  live_url,
  client_name,
  client_location,
  badge,
  metrics,
  challenges,
  solutions,
  is_featured,
  status,
  display_order,
  seo_title,
  seo_description,
  og_image_url,
  published_at
)
values (
  'fieldnote',
  'fieldnote',
  'Fieldnote',
  'Stories worth knowing. — Independent Digital Publication',
  'An independent digital publication covering travel, places, people, business, technology, food and lifestyle, built with Next.js.',
  'Fieldnote is an independent digital publication I designed, built and run. It covers seven sections: Travel, Places, People, Business, Technology, Food and Lifestyle. Its tagline is "Stories worth knowing." The goal was a fast, readable news site that works for both readers and search engines, and that''s easy to publish to every day.',
  $case$### About the publication

Fieldnote is an independent digital publication I designed, built and run at fieldnote.news. Its tagline is "Stories worth knowing." Coverage spans seven sections, Travel, Places, People, Business, Technology, Food and Lifestyle, with a primary focus on the Philippines alongside regional and international reporting that affects daily life. Stories are published under the Fieldnote Desk byline with named public sources listed at the end of every article, and no paywalls or sponsored posts.

### Homepage and reader flow

The homepage is structured for quick scanning without clutter. A full-width masthead leads into a live "Latest" ticker and a grid pairing the lead story with two featured stories, followed by dedicated desks for Technology & Innovation and Business, a "Stay Connected with Fieldnote" newsletter sign-up, Editor's Picks, Explore Topics and Latest News. Every topic has its own section page, paired with site-wide search at /search.

### Design and typography

Fieldnote pairs Encode Sans Condensed for tight, newspaper-style headings with Oxygen for body copy set to a 68-character reading measure. Colour-coded category pills separate the seven desks at a glance, while clear publication dates, bylines and reading times sit beside every headline. A header toggle switches between a crisp light canvas (#FFFFFF paper, #020F27 deep navy headings, #1D2430 ink, #D61F20 accent) and a dark reading theme (#0D1422 navy canvas, #E6EAF1 ink, #FF5C5C accent) driven by CSS custom properties.

### Distribution, trust and technical stack

Built with the Next.js App Router and Tailwind CSS and hosted on Vercel, Fieldnote serves prerendered article and section pages with Vercel Blob image delivery and strict CSP and HSTS security headers. Search engines receive NewsMediaOrganization, WebSite SearchAction, NewsArticle and BreadcrumbList JSON-LD alongside an XML sitemap and Open Graph images. Readers and developers can subscribe via /rss.xml or consume published stories through the public read-only REST API documented at /developers, complete with an OpenAPI 3.1 specification and HMAC-SHA256 signed outgoing webhooks. Trust pages for About, Editorial Policy, Corrections, Contact, Privacy and Terms round out the publication.

<!-- TODO-JOHNRY: Describe how articles are drafted and published day to day (CMS, Studio or API connector), plus real published article counts. -->
<!-- TODO-JOHNRY: Add a "### Results" section with real figures only, for example: inquiries, bookings or orders per month before and after launch; Search Console clicks and impressions; the mobile Lighthouse score from PageSpeed Insights, with the date you measured it. -->
<!-- TODO-JOHNRY: Add the timeline and your role, for example: "Designed and built in 6 weeks, then monthly SEO updates." -->$case$,
  'Media & Publishing',
  array['Next.js', 'Tailwind CSS', 'Vercel', 'Vercel Blob', 'SEO', 'Publishing'],
  '/images/projects/fieldnote/fieldnote-home-desktop.webp',
  'https://fieldnote.news',
  'Fieldnote (Own Product)',
  'Cebu, Philippines',
  'Own Publication',
  array[
    'Seven topic sections (Travel, Places, People, Business, Technology, Food, Lifestyle), each with its own page and site search',
    'Light and dark mode toggled in the header via CSS custom properties',
    'Public read-only REST API (/developers) with OpenAPI 3.1 spec, RSS feeds (/rss.xml) and HMAC-SHA256 webhooks',
    'NewsMediaOrganization, WebSite SearchAction, NewsArticle and BreadcrumbList JSON-LD structured data',
    'Dedicated newsroom trust pages: About, Editorial Policy, Corrections, Contact, Privacy and Terms',
    'Newsletter sign-up (Stay Connected), strict CSP and HSTS security headers, and Vercel Blob image delivery'
  ],
  'A news site has to load fast on phones, keep hundreds of article pages discoverable in search, and make publishing quick. It also needs clear trust pages (editorial policy, corrections) that readers and search engines expect from a real publication.',
  'Built with the Next.js App Router on Vercel with prerendered articles and section pages, light and dark themes, NewsArticle and NewsMediaOrganization JSON-LD, XML sitemap, RSS feeds, a CORS-enabled public REST API with OpenAPI 3.1 spec, and HMAC-SHA256 outgoing webhooks.',
  true,
  'published',
  5,
  'Fieldnote: Next.js News Site Case Study | HeyJohnry',
  'Case study of Fieldnote (fieldnote.news), a live Next.js digital publication with seven sections, dark mode, RSS feeds, structured data and a REST API.',
  '/images/projects/fieldnote/fieldnote-og.jpg',
  now()
)
on conflict (slug) do nothing;

-- Seed the 7 HD gallery screenshots for Fieldnote if none exist yet.
insert into public.project_images (project_id, url, alt, caption, display_order)
select p.id, v.url, v.alt, v.caption, v.display_order
from public.projects p
cross join (
  values
    (
      '/images/projects/fieldnote/fieldnote-home-desktop.webp',
      'Fieldnote homepage with the lead story, two featured stories, latest ticker, and seven-section navigation',
      'Homepage (desktop, light mode) — lead story, two featured stories, Latest ticker, and seven-section masthead',
      10
    ),
    (
      '/images/projects/fieldnote/fieldnote-home-dark.webp',
      'Fieldnote homepage in dark mode with deep navy canvas, crisp white headlines, and section navigation',
      'Dark mode — toggled from the header using CSS custom properties (#0D1422 navy canvas)',
      20
    ),
    (
      '/images/projects/fieldnote/fieldnote-article.webp',
      'Fieldnote article layout showing headline, deck, Fieldnote Desk byline, reading time, share bar, and related stories sidebar',
      'Article page — Encode Sans Condensed headings, Oxygen body copy, byline, reading time, and related stories',
      30
    ),
    (
      '/images/projects/fieldnote/fieldnote-section.webp',
      'Fieldnote Travel section page displaying topic header and curated travel stories',
      'Section page (/travel) — dedicated topic archive with colour-coded category labels',
      40
    ),
    (
      '/images/projects/fieldnote/fieldnote-home-desktop-full.webp',
      'Full-page desktop view of Fieldnote homepage showing lead story, Technology and Business desks, newsletter sign-up, and Editor''s Picks',
      'Full homepage flow — topic desks, Stay Connected newsletter, and Editor''s Picks',
      50
    ),
    (
      '/images/projects/fieldnote/fieldnote-mobile-home.webp',
      'Fieldnote mobile homepage on a phone screen with responsive masthead, latest ticker, and stacked story cards',
      'Mobile homepage (390×844) — responsive masthead, Latest ticker, and stacked story cards',
      60
    ),
    (
      '/images/projects/fieldnote/fieldnote-mobile-article.webp',
      'Fieldnote mobile article view showing readable condensed headline, summary deck, metadata, and hero photo',
      'Mobile article view (390×844) — tuned reading measure and type scale for phones',
      70
    )
) as v(url, alt, caption, display_order)
where p.slug = 'fieldnote'
  and not exists (
    select 1 from public.project_images existing
    where existing.project_id = p.id
  );
