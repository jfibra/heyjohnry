-- Free tools, Part B batch 1 (second PR): broken link checker, schema markup
-- generator and SERP snippet preview, listed under SEO on /tools after the
-- first three. Inserts only; existing rows are untouched.

insert into public.developer_tools (slug, name, description, category, icon_name, badge, tags, is_featured, is_new, status, display_order)
select x.slug, x.name, x.description, x.category, x.icon_name, x.badge, array(select jsonb_array_elements_text(x.tags)),
       x.is_featured, x.is_new, 'published', x.display_order
from jsonb_to_recordset($seed$[
  {"slug":"broken-link-checker","name":"Broken Link Checker","description":"Crawl up to 100 pages of your site and list every link that returns 404, 410 or a server error, with the page it's on and its link text.","category":"SEO","icon_name":"Unlink","badge":null,"tags":["Broken Links","404 Checker","Crawler"],"is_featured":false,"is_new":true,"display_order":180},
  {"slug":"schema-markup-generator","name":"Schema Markup Generator","description":"Build JSON-LD for local businesses, organizations, articles, products, events, people and breadcrumbs, with Google's required fields checked.","category":"SEO","icon_name":"Braces","badge":null,"tags":["Schema","JSON-LD","Structured Data"],"is_featured":false,"is_new":true,"display_order":190},
  {"slug":"serp-snippet-preview","name":"SERP Snippet Preview","description":"See your title and meta description as a Google result on desktop and phones, with pixel-width limits and where long text gets cut off.","category":"SEO","icon_name":"ScanSearch","badge":null,"tags":["SERP","Meta Description","Title Tag"],"is_featured":false,"is_new":true,"display_order":200}
]$seed$::jsonb) as x(
  slug text, name text, description text, category text, icon_name text, badge text, tags jsonb,
  is_featured boolean, is_new boolean, display_order integer
)
on conflict (slug) do nothing;
