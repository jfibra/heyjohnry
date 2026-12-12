-- Conversion content (2026-12-12)
--
-- 1. Four draft case studies for past work Johnry mentions on the homepage
--    (multi-carrier shipping, nationwide real-estate portals, an international
--    summit in Bangkok, financial SaaS apps). They stay drafts: fill in the
--    TODO-JOHNRY fields in Studio → Portfolio (anonymized is fine), add a
--    thumbnail, then publish. Projects that still contain TODO-JOHNRY in the
--    title, tagline or description are filtered out of the public site.
-- 2. The two placeholder employers in the resume become TODO-JOHNRY fields.
--    The site hides TODO-JOHNRY organizations, so the resume shows only the
--    role, period and location until a real name (or a plain description such
--    as "Digital agency (client work)") is entered in Studio → Experience.
--
-- Safe to re-run: inserts skip existing slugs, the update only matches the
-- old placeholder names.

insert into public.projects (slug, title, tagline, description, category, tags, status, is_featured, display_order)
values
  (
    'multi-carrier-shipping-platform',
    'Multi-Carrier Shipping Platform',
    'TODO-JOHNRY: one-line summary (client can stay anonymous)',
    'TODO-JOHNRY: what the platform does, who uses it, and your role.',
    'Enterprise & BPO',
    '{}',
    'draft',
    false,
    900
  ),
  (
    'nationwide-real-estate-portals',
    'Nationwide Real-Estate Portals',
    'TODO-JOHNRY: one-line summary (client can stay anonymous)',
    'TODO-JOHNRY: what the portals do, scale (only real numbers), and your role.',
    'Enterprise & BPO',
    '{}',
    'draft',
    false,
    910
  ),
  (
    'bangkok-international-summit',
    'International Summit in Bangkok',
    'TODO-JOHNRY: one-line summary (event can stay anonymous)',
    'TODO-JOHNRY: what you built for the summit (site, registration, schedule…) and your role.',
    'Hospitality & Events',
    '{}',
    'draft',
    false,
    920
  ),
  (
    'financial-saas-apps',
    'Financial SaaS Apps',
    'TODO-JOHNRY: one-line summary (client can stay anonymous)',
    'TODO-JOHNRY: what the apps do, who uses them, and your role.',
    'Enterprise & BPO',
    '{}',
    'draft',
    false,
    930
  )
on conflict (slug) do nothing;

update public.experiences
set organization = 'TODO-JOHNRY: employer name, or a plain description such as "Digital agency (client work)"',
    updated_at = now()
where organization = 'Digital Product Studio';

update public.experiences
set organization = 'TODO-JOHNRY: employer name, or a plain description of the company type',
    updated_at = now()
where organization = 'Web Innovation Lab';
