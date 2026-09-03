-- ==============================================================================
-- HeyJohnry Complete Supabase Schema
-- Includes: inquiries, news_posts, and projects tables
-- ==============================================================================

-- 1. Contact Form Inquiries Table
CREATE TABLE IF NOT EXISTS public.inquiries (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT,
  project_type TEXT,
  budget TEXT,
  message TEXT NOT NULL,
  status TEXT DEFAULT 'new', -- 'new', 'in_review', 'replied', 'archived'
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS for inquiries
ALTER TABLE public.inquiries ENABLE ROW LEVEL SECURITY;

-- Allow anonymous form submissions
CREATE POLICY "Allow public insert into inquiries" 
  ON public.inquiries 
  FOR INSERT 
  TO anon, authenticated
  WITH CHECK (true);

-- Allow service_role / authenticated admin to read all inquiries
CREATE POLICY "Allow service_role full access on inquiries" 
  ON public.inquiries 
  FOR ALL 
  TO service_role
  USING (true)
  WITH CHECK (true);


-- 2. Projects & Portfolio Table
CREATE TABLE IF NOT EXISTS public.projects (
  id TEXT PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  tagline TEXT NOT NULL,
  description TEXT NOT NULL,
  long_description TEXT,
  category TEXT NOT NULL,
  tags TEXT[] DEFAULT '{}',
  image TEXT,
  live_url TEXT,
  github_url TEXT,
  featured BOOLEAN DEFAULT false,
  badge TEXT,
  metrics TEXT[] DEFAULT '{}',
  challenges TEXT,
  solutions TEXT,
  order_index INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS for projects
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;

-- Public can read all projects
CREATE POLICY "Allow public read on projects" 
  ON public.projects 
  FOR SELECT 
  TO anon, authenticated
  USING (true);

-- Service role can manage projects
CREATE POLICY "Allow service_role full access on projects" 
  ON public.projects 
  FOR ALL 
  TO service_role
  USING (true)
  WITH CHECK (true);


-- 3. News & Technical Insights Table
CREATE TABLE IF NOT EXISTS public.news_posts (
  id TEXT PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  excerpt TEXT NOT NULL,
  content TEXT NOT NULL,
  category TEXT DEFAULT 'Engineering',
  tags TEXT[] DEFAULT '{}',
  author TEXT DEFAULT 'Johnry Fibra',
  reading_time TEXT DEFAULT '4 min read',
  cover_image TEXT,
  is_published BOOLEAN DEFAULT true,
  published_at TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS for news_posts
ALTER TABLE public.news_posts ENABLE ROW LEVEL SECURITY;

-- Public can read published news posts
CREATE POLICY "Allow public read published news" 
  ON public.news_posts 
  FOR SELECT 
  TO anon, authenticated
  USING (is_published = true);

-- Service role can manage all news posts
CREATE POLICY "Allow service_role full access on news_posts" 
  ON public.news_posts 
  FOR ALL 
  TO service_role
  USING (true)
  WITH CHECK (true);


-- ==============================================================================
-- SEED DATA: 8 Real Websites Built by Johnry Fibra
-- ==============================================================================

INSERT INTO public.projects (id, slug, title, tagline, description, long_description, category, tags, live_url, featured, badge, metrics, challenges, solutions, order_index)
VALUES
(
  'alienshipper',
  'alienshipper',
  'AlienShipper',
  'Intergalactic Shipping Solutions & Rate Calculator',
  'A modern, high-speed discount shipping platform connecting e-commerce merchants and businesses to up to 87% savings across USPS, UPS, and FedEx carriers with instant rate calculation and automated workflows.',
  'AlienShipper is an innovative logistics web platform designed to streamline domestic and international package shipping. Built with high-performance Next.js and API integrations, it offers live rate calculations, seamless carrier discounts, batch processing, and a responsive customer portal.',
  'Web Apps',
  ARRAY['Next.js', 'TypeScript', 'Tailwind CSS', 'Carrier APIs', 'Rate Engine', 'Supabase'],
  'https://alienshipper.com',
  true,
  'Live Platform',
  ARRAY['Up to 87% carrier rate discounts', 'Instant multi-carrier rate calculations', '50K+ shippers supported across systems'],
  'Integrating disparate carrier APIs (USPS, UPS, FedEx) while delivering instant sub-second rate calculations without layout shift.',
  'Engineered edge-cached API routes, optimized state handling, and designed an intuitive calculator UI with clear visual comparisons.',
  1
),
(
  'homes-ph',
  'homes-ph',
  'Homes.ph',
  'Philippine Real Estate Marketplace & Agent Portal',
  'The premier nationwide property marketplace in the Philippines connecting property buyers, investors, and licensed brokers with verified residential and commercial listings across all regions.',
  'Homes.ph is a high-traffic nationwide property platform featuring intelligent search filters, dynamic regional mapping, broker lead management, mortgage computation tools, and comprehensive property showcases.',
  'Platform & Marketplace',
  ARRAY['Next.js', 'React', 'TypeScript', 'PostgreSQL', 'Tailwind CSS', 'SEO Architecture'],
  'https://homes.ph',
  true,
  'Flagship Portal',
  ARRAY['Nationwide Philippine real estate coverage', 'Multi-region geo search & filter engine', 'Verified broker & property directory'],
  'Managing massive real estate datasets, high media volume, and maintaining fast search indexing and SEO ranking across thousands of property pages.',
  'Implemented server-side rendering with incremental static regeneration (ISR), structured JSON-LD schema, and high-performance cloud media storage.',
  2
),
(
  'asian-real-estate-summit',
  'asian-real-estate-summit',
  'Asian Real Estate Summit (ARES)',
  'Asia''s Premier Biennial Real Estate & PropTech Conference',
  'International conference and summit platform for ARES in Bangkok, Thailand, uniting over 400+ real estate leaders, developers, and proptech pioneers with interactive video teasers, speaker lineups, and registration funnels.',
  'Built for the prestigious Asian Real Estate Summit organized with Filipino Homes. The web platform features high-impact cinematic video embeds, speaker schedules, ticket booking integration, and multimedia galleries.',
  'Event & PropTech',
  ARRAY['Next.js', 'Tailwind CSS', 'Video Player', 'Event Ticketing', 'AWS S3 Assets', 'Responsive Design'],
  'https://asianrealestatesummit.com',
  true,
  'International Summit',
  ARRAY['400+ International attendees & delegates', '12+ Keynote speaker profiles & tracks', 'High-definition video & gallery showcase'],
  'Delivering an immersive visual experience with video trailers and high-res photography while maintaining rapid load times on mobile devices.',
  'Leveraged AWS S3 cloud media streaming, responsive poster fallbacks, and sleek glassmorphic interactive elements.',
  3
),
(
  'mytallybee',
  'mytallybee',
  'MyTallyBee',
  'Remote QuickBooks Online Bookkeeping & Accounting SaaS',
  'Specialized financial SaaS platform providing small businesses with certified QuickBooks Online ProAdvisor bookkeeping, monthly reconciliations, audit-ready compliance, and transparent pricing.',
  'MyTallyBee provides clean, accurate financial management for growing businesses. The web platform showcases service tiers, interactive financial dashboard previews, automated appointment scheduling, and customer testimonials.',
  'SaaS & Finance',
  ARRAY['Next.js', 'TypeScript', 'Tailwind CSS', 'Financial UI', 'Calendly API', 'Lead Conversion'],
  'https://mytallybee.com',
  true,
  'Financial SaaS',
  ARRAY['98% Audit-ready compliance rate', 'Direct QuickBooks ProAdvisor certification', 'Interactive consultation scheduling'],
  'Translating complex financial services into a friendly, clear, high-converting digital landing experience.',
  'Built animated financial SVG charts, structured feature breakdowns, clear FAQ accordions, and frictionless quote request flows.',
  4
),
(
  'oc-hospital-beds',
  'oc-hospital-beds',
  'OC Hospital Beds',
  'Southern California Medical Equipment Rental Platform',
  'Comprehensive healthcare and hospital bed rental portal serving Orange County, Los Angeles, San Diego, Riverside, and San Bernardino with quote generation and multi-channel patient support.',
  'A dedicated home medical equipment platform allowing patients and caregivers to explore hospital bed configurations, therapeutic mattresses, and mobility accessories with same-day delivery coordination.',
  'Healthcare & Web',
  ARRAY['Next.js', 'React', 'Local SEO', 'Tailwind CSS', 'Schema.org', 'Lead Funnel'],
  'https://www.ochospitalbeds.com/',
  true,
  'Healthcare Platform',
  ARRAY['5 Southern California counties served', '24/7 Multi-channel support integration', 'Structured MedicalBusiness Schema markup'],
  'Ensuring local search prominence across multiple California counties and making medical equipment selection straightforward for families.',
  'Implemented comprehensive local SEO geo-tagging, schema structured data, clean product categorization, and 1-click phone and quote routing.',
  5
),
(
  'signature-outsourcing',
  'signature-outsourcing',
  'Signature Outsourcing',
  'Offshore Staffing & Remote Engineering Talent BPO',
  'Corporate offshore staffing and remote talent platform connecting international enterprises with top engineering, quantity surveying, CAD drafting, and structural design professionals in the Philippines.',
  'Signature Outsourcing helps companies scale their technical workforce while cutting costs by up to 75%. The website presents dedicated staffing roles, recruitment workflows, and direct enterprise inquiry funnels.',
  'Enterprise & BPO',
  ARRAY['Responsive Web', 'BPO Platform', 'Talent Showcase', 'Lead Generation', 'Tailwind CSS'],
  'http://signatureoutsourcing.com/',
  false,
  'Enterprise Staffing',
  ARRAY['Up to 75% client cost reduction', 'Specialized in CAD & Engineering staffing', 'Streamlined candidate recruitment funnel'],
  'Articulating enterprise staffing capabilities and specialized technical roles clearly to international corporate clients.',
  'Designed clean modular staffing cards, clear workflow diagrams, and direct contact inquiry channels.',
  6
),
(
  'global-partners',
  'global-partners',
  'Global Partners',
  'International Real Estate Affiliate & OFW Partner Network',
  'A global affiliate and network platform by Filipino Homes connecting overseas Filipino workers (OFWs) and international property investors with accredited real estate developments and investment partnerships.',
  'Global Partners empowers Filipinos worldwide to participate in real estate brokerage and property investments with dedicated regional chapters, partner resources, and onboarding portals.',
  'Platform & Marketplace',
  ARRAY['React', 'Vite', 'Affiliate Network', 'International Portal', 'Tailwind CSS'],
  'http://globalpartners.ph/',
  false,
  'Global Network',
  ARRAY['Global OFW & partner reach', 'Real-time affiliate inquiry handling', 'Direct integration with Filipino Homes'],
  'Creating a unified platform for agents and partners dispersed across multiple international time zones.',
  'Built a modern, lightweight single-page application with instant asset delivery and streamlined registration.',
  7
),
(
  'barako-brews',
  'barako-brews',
  'Barako Brews',
  'Artisanal Philippine Craft Beer & Brewery Showcase',
  'A distinct digital brand experience for Barako Brews, celebrating authentic Philippine craft beer brewing, local ingredients, and brewery newsletter community updates.',
  'A vibrant brand website capturing the artisanal spirit of craft beer in the Philippines with high-impact typography, brewery storytelling, and community newsletter registration.',
  'E-Commerce & Brand',
  ARRAY['Brand Experience', 'E-Commerce', 'Digital Storytelling', 'Responsive Layout'],
  'https://barakobrews.com',
  false,
  'Craft Beverage',
  ARRAY['Authentic Philippine brand identity', 'Integrated community newsletter', 'Optimized mobile browsing experience'],
  'Establishing an unmistakable craft brand identity online that translates the sensory experience of craft brewing.',
  'Implemented rich serif typography (Playfair Display), bold artisanal color palettes, and responsive storytelling sections.',
  8
)
ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  tagline = EXCLUDED.tagline,
  description = EXCLUDED.description,
  long_description = EXCLUDED.long_description,
  category = EXCLUDED.category,
  tags = EXCLUDED.tags,
  live_url = EXCLUDED.live_url,
  featured = EXCLUDED.featured,
  badge = EXCLUDED.badge,
  metrics = EXCLUDED.metrics,
  challenges = EXCLUDED.challenges,
  solutions = EXCLUDED.solutions,
  order_index = EXCLUDED.order_index,
  updated_at = NOW();


-- ==============================================================================
-- SEED DATA: News & Technical Posts
-- ==============================================================================

INSERT INTO public.news_posts (id, slug, title, excerpt, content, category, tags, author, reading_time, is_published, published_at)
VALUES
(
  'building-modern-scalable-web-apps-2026',
  'building-modern-scalable-web-apps-2026',
  'Building Modern, Scalable Web Applications in 2026',
  'A deep dive into architectural principles, server components, and database optimization techniques for mission-critical web platforms.',
  '# Building Modern, Scalable Web Applications in 2026

Modern web applications demand speed, reliability, and modularity. In this post, we explore how combining Next.js 16, React Server Components (RSC), and Supabase provides an exceptional developer experience and ultra-fast end-user performance.

## 1. Architectural Foundations
When architecting digital platforms like AlienShipper or Homes.ph, the choice of infrastructure directly dictates performance and operational agility.

- **Server-Side Rendering & Edge Caching**: Reducing Time-to-First-Byte (TTFB) to under 100ms.
- **Relational Integrity with PostgreSQL**: Robust schema definitions, Row Level Security (RLS), and real-time triggers.
- **Micro-Services & Cloud Storage**: Offloading heavy assets and media streaming to dedicated S3 buckets.

## 2. Real-World Case Studies
Whether deploying rate calculators or nationwide property listings, caching strategies and type safety ensure systems stay resilient under high concurrency.',
  'Engineering',
  ARRAY['Next.js', 'React', 'Architecture', 'TypeScript', 'Performance'],
  'Johnry Fibra',
  '5 min read',
  true,
  '2026-09-02T00:00:00Z'
),
(
  'mastering-seo-core-web-vitals',
  'mastering-seo-core-web-vitals',
  'Mastering SEO & Core Web Vitals for Enterprise Web Platforms',
  'How to achieve 95+ Lighthouse scores and optimize search engine visibility with structured metadata schemas.',
  '# Mastering SEO & Core Web Vitals for Enterprise Web Platforms

Search Engine Optimization (SEO) is no longer just about keyword frequency — it is about speed, semantic fidelity, and structured data.

## 1. Core Web Vitals
- **Largest Contentful Paint (LCP)**: Prioritizing above-the-fold assets.
- **Cumulative Layout Shift (CLS)**: Reserving explicit dimensions for images and components.
- **Interaction to Next Paint (INP)**: Keeping the main thread responsive.

## 2. Structured JSON-LD Data
By embedding schema.org entities like NewsArticle, MedicalBusiness, and Event, search engines can display rich snippets directly in search results.',
  'SEO & Growth',
  ARRAY['SEO', 'Web Vitals', 'Performance', 'Metadata'],
  'Johnry Fibra',
  '4 min read',
  true,
  '2026-08-28T00:00:00Z'
)
ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  excerpt = EXCLUDED.excerpt,
  content = EXCLUDED.content,
  category = EXCLUDED.category,
  tags = EXCLUDED.tags,
  author = EXCLUDED.author,
  reading_time = EXCLUDED.reading_time,
  is_published = EXCLUDED.is_published,
  published_at = EXCLUDED.published_at,
  updated_at = NOW();
