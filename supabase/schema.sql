-- ==============================================================================
-- HeyJohnry Complete Supabase Schema
-- Includes: inquiries, projects, news_posts, and short_links tables
-- ==============================================================================

-- 1. Contact Form Inquiries / Project Leads Table
CREATE TABLE IF NOT EXISTS public.inquiries (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  company TEXT,
  phone TEXT,
  project_type TEXT NOT NULL, -- 'Website', 'Web App', 'SaaS', 'E-commerce', 'Custom Tool', 'Business System', 'AI Integration', 'Other'
  budget TEXT,
  timeline TEXT,
  message TEXT NOT NULL,
  reference_url TEXT,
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

-- Allow service_role / authenticated admin full access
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
  client_name TEXT,
  client_location TEXT,
  order_index INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS for projects
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow public read on projects" 
  ON public.projects 
  FOR SELECT 
  TO anon, authenticated
  USING (true);

CREATE POLICY "Allow service_role full access on projects" 
  ON public.projects 
  FOR ALL 
  TO service_role
  USING (true)
  WITH CHECK (true);


-- 3. Short Links Table (HeyJohnry Link Shortener)
CREATE TABLE IF NOT EXISTS public.short_links (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  destination_url TEXT NOT NULL,
  click_count INTEGER DEFAULT 0,
  active BOOLEAN DEFAULT true,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS for short_links
ALTER TABLE public.short_links ENABLE ROW LEVEL SECURITY;

-- Allow public to query short_links for redirection
CREATE POLICY "Allow public read on active short_links" 
  ON public.short_links 
  FOR SELECT 
  TO anon, authenticated
  USING (active = true);

-- Allow public to insert short links
CREATE POLICY "Allow public insert on short_links" 
  ON public.short_links 
  FOR INSERT 
  TO anon, authenticated
  WITH CHECK (true);

-- Allow service_role full management
CREATE POLICY "Allow service_role full access on short_links" 
  ON public.short_links 
  FOR ALL 
  TO service_role
  USING (true)
  WITH CHECK (true);


-- 4. News & Technical Insights Table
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

CREATE POLICY "Allow public read published news" 
  ON public.news_posts 
  FOR SELECT 
  TO anon, authenticated
  USING (is_published = true);

CREATE POLICY "Allow service_role full access on news_posts" 
  ON public.news_posts 
  FOR ALL 
  TO service_role
  USING (true)
  WITH CHECK (true);


-- ==============================================================================
-- SEED DATA: 8 Real Websites Built by Johnry Fibra
-- ==============================================================================

INSERT INTO public.projects (id, slug, title, tagline, description, long_description, category, tags, image, live_url, featured, badge, metrics, challenges, solutions, client_name, client_location, order_index)
VALUES
(
  'alienshipper',
  'alienshipper',
  'AlienShipper',
  'Intergalactic Shipping Solutions & Rate Calculator',
  'A modern, high-speed discount shipping platform connecting e-commerce merchants and businesses to up to 87% savings across USPS, UPS, and FedEx carriers with instant rate calculation and automated workflows.',
  'AlienShipper is an innovative logistics web platform designed to streamline domestic and international package shipping. Built with high-performance Next.js and carrier API integrations, it offers live rate calculations, seamless carrier discounts, batch processing, and an intuitive customer portal.',
  'Web Apps',
  ARRAY['Next.js', 'TypeScript', 'Tailwind CSS', 'Carrier APIs', 'Rate Engine', 'Supabase'],
  '/images/projects/alienshipper.jpg',
  'https://alienshipper.com',
  true,
  'Live Platform',
  ARRAY['Up to 87% carrier rate discounts', 'Instant multi-carrier rate calculations', '50K+ shippers supported across systems'],
  'Integrating disparate carrier APIs (USPS, UPS, FedEx) while delivering instant sub-second rate calculations without layout shift.',
  'Engineered edge-cached API routes, optimized state handling, and designed an intuitive calculator UI with clear visual comparisons.',
  'AlienShipper Logistics',
  'United States',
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
  '/images/projects/homes-ph.jpg',
  'https://homes.ph',
  true,
  'Flagship Portal',
  ARRAY['Nationwide Philippine real estate coverage', 'Multi-region geo search & filter engine', 'Verified broker & property directory'],
  'Managing massive real estate datasets, high media volume, and maintaining fast search indexing and SEO ranking across thousands of property pages.',
  'Implemented server-side rendering with incremental static regeneration (ISR), structured JSON-LD schema, and high-performance cloud media storage.',
  'Filipino Homes',
  'Cebu, Philippines',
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
  '/images/projects/asian-real-estate-summit.jpg',
  'https://asianrealestatesummit.com',
  true,
  'International Summit',
  ARRAY['400+ International attendees & delegates', '12+ Keynote speaker profiles & tracks', 'High-definition video & gallery showcase'],
  'Delivering an immersive visual experience with video trailers and high-res photography while maintaining rapid load times on mobile devices.',
  'Leveraged AWS S3 cloud media streaming, responsive poster fallbacks, and sleek glassmorphic interactive elements.',
  'ARES Committee & Filipino Homes',
  'Bangkok, Thailand',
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
  '/images/projects/mytallybee.jpg',
  'https://mytallybee.com',
  true,
  'Financial SaaS',
  ARRAY['98% Audit-ready compliance rate', 'Direct QuickBooks ProAdvisor certification', 'Interactive consultation scheduling'],
  'Translating complex financial services into a friendly, clear, high-converting digital landing experience.',
  'Built animated financial SVG charts, structured feature breakdowns, clear FAQ accordions, and frictionless quote request flows.',
  'MyTallyBee Financial',
  'Remote / USA',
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
  '/images/projects/oc-hospital-beds.jpg',
  'https://www.ochospitalbeds.com/',
  true,
  'Healthcare Platform',
  ARRAY['5 Southern California counties served', '24/7 Multi-channel support integration', 'Structured MedicalBusiness Schema markup'],
  'Ensuring local search prominence across multiple California counties and making medical equipment selection straightforward for families.',
  'Implemented comprehensive local SEO geo-tagging, schema structured data, clean product categorization, and 1-click phone and quote routing.',
  'OC Hospital Beds LLC',
  'Orange County, California',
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
  '/images/projects/signature-outsourcing.jpg',
  'http://signatureoutsourcing.com/',
  false,
  'Enterprise Staffing',
  ARRAY['Up to 75% client cost reduction', 'Specialized in CAD & Engineering staffing', 'Streamlined candidate recruitment funnel'],
  'Articulating enterprise staffing capabilities and specialized technical roles clearly to international corporate clients.',
  'Designed clean modular staffing cards, clear workflow diagrams, and direct contact inquiry channels.',
  'Signature Outsourcing Group',
  'Philippines & Australia',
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
  '/images/projects/global-partners.jpg',
  'http://globalpartners.ph/',
  false,
  'Global Network',
  ARRAY['Global OFW & partner reach', 'Real-time affiliate inquiry handling', 'Direct integration with Filipino Homes'],
  'Creating a unified platform for agents and partners dispersed across multiple international time zones.',
  'Built a modern, lightweight single-page application with instant asset delivery and streamlined registration.',
  'Global Partners by Filipino Homes',
  'Worldwide',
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
  '/images/projects/barako-brews.jpg',
  'https://barakobrews.com',
  false,
  'Craft Beverage',
  ARRAY['Authentic Philippine brand identity', 'Integrated community newsletter', 'Optimized mobile browsing experience'],
  'Establishing an unmistakable craft brand identity online that translates the sensory experience of craft brewing.',
  'Implemented rich serif typography (Playfair Display), bold artisanal color palettes, and responsive storytelling sections.',
  'Barako Brews Co.',
  'Philippines',
  8
)
ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  tagline = EXCLUDED.tagline,
  description = EXCLUDED.description,
  long_description = EXCLUDED.long_description,
  category = EXCLUDED.category,
  tags = EXCLUDED.tags,
  image = EXCLUDED.image,
  live_url = EXCLUDED.live_url,
  featured = EXCLUDED.featured,
  badge = EXCLUDED.badge,
  metrics = EXCLUDED.metrics,
  challenges = EXCLUDED.challenges,
  solutions = EXCLUDED.solutions,
  client_name = EXCLUDED.client_name,
  client_location = EXCLUDED.client_location,
  order_index = EXCLUDED.order_index,
  updated_at = NOW();
