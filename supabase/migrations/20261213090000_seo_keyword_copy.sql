-- Homepage copy and one post search title for the "Full-Stack Web Developer" keyword (SEO audit, Dec 2026).
-- Same wording as src/data/homepage.ts. Each change applies only while the
-- field still holds the original seeded text, so edits made in Studio stay.

-- H2 of the about section ("WHO AM I ?")
update public.site_settings
set value = jsonb_set(value, '{about_title}', to_jsonb('FULL-STACK WEB DEVELOPER BASED IN CEBU'::text))
where key = 'homepage' and value->>'about_title' = 'WHO AM I ?';

-- Hero description: "free browser tools" -> "handy browser utilities"
update public.site_settings
set value = jsonb_set(value, '{hero_description}', to_jsonb(replace(value->>'hero_description',
  'and free browser tools for builders.', 'and handy browser utilities for builders.')))
where key = 'homepage' and value->>'hero_description' like '%and free browser tools for builders.';

-- About body: "a suite of 10 free developer tools" -> "a set of 10 browser utilities"
update public.site_settings
set value = jsonb_set(value, '{about_body}', to_jsonb(replace(value->>'about_body',
  'a suite of 10 free developer tools.', 'a set of 10 browser utilities.')))
where key = 'homepage' and value->>'about_body' like '%a suite of 10 free developer tools.%';

-- Marquee item, stat label, personal-info label and capability title
update public.site_settings
set value = jsonb_set(value, '{marquee_items}', (
  select jsonb_agg(case when item = to_jsonb('FREE WEB TOOLS'::text) then to_jsonb('BROWSER UTILITIES'::text) else item end order by ord)
  from jsonb_array_elements(value->'marquee_items') with ordinality as t(item, ord)))
where key = 'homepage' and value->'marquee_items' ? 'FREE WEB TOOLS';

update public.site_settings
set value = jsonb_set(value, '{stats}', (
  select jsonb_agg(case when item->>'label' = 'Free Web Tools' then jsonb_set(item, '{label}', to_jsonb('Browser Utilities'::text)) else item end order by ord)
  from jsonb_array_elements(value->'stats') with ordinality as t(item, ord)))
where key = 'homepage' and value->'stats' @> '[{"label": "Free Web Tools"}]';

update public.site_settings
set value = jsonb_set(value, '{personal_info}', (
  select jsonb_agg(case when item->>'label' = 'Core Stack' then jsonb_set(item, '{label}', to_jsonb('Core Tech'::text)) else item end order by ord)
  from jsonb_array_elements(value->'personal_info') with ordinality as t(item, ord)))
where key = 'homepage' and value->'personal_info' @> '[{"label": "Core Stack"}]';

update public.site_settings
set value = jsonb_set(value, '{capability_milestones}', (
  select jsonb_agg(case when item->>'title' = 'Free Developer Tools Suite' then jsonb_set(item, '{title}', to_jsonb('Browser Utilities Suite'::text)) else item end order by ord)
  from jsonb_array_elements(value->'capability_milestones') with ordinality as t(item, ord)))
where key = 'homepage' and value->'capability_milestones' @> '[{"title": "Free Developer Tools Suite"}]';

-- Search title for the post whose title is over 60 characters (only if none is set).
update public.blog_posts
set seo_title = 'Clean Code & SEO-Driven Architecture for Business ROI'
where slug = 'why-clean-code-and-seo-driven-architecture-matters'
  and coalesce(seo_title, '') = '';
