-- Free tools, Part B batch 1 (first PR): robots.txt generator and tester,
-- XML sitemap generator and redirect checker, listed under SEO on /tools
-- after the website audit pages. Inserts only; existing rows are untouched.

insert into public.developer_tools (slug, name, description, category, icon_name, badge, tags, is_featured, is_new, status, display_order)
select x.slug, x.name, x.description, x.category, x.icon_name, x.badge, array(select jsonb_array_elements_text(x.tags)),
       x.is_featured, x.is_new, 'published', x.display_order
from jsonb_to_recordset($seed$[
  {"slug":"robots-txt-generator","name":"Robots.txt Generator","description":"Build a robots.txt file from presets (allow all, block AI training crawlers, WordPress, Shopify) and test whether Googlebot, GPTBot or any crawler may open a URL.","category":"SEO","icon_name":"Bot","badge":null,"tags":["robots.txt","AI Crawlers","Tester"],"is_featured":false,"is_new":true,"display_order":150},
  {"slug":"xml-sitemap-generator","name":"XML Sitemap Generator","description":"Crawl up to 500 pages of your site and download a sitemap.xml with only the pages Google should index: no redirects, errors or noindex pages.","category":"SEO","icon_name":"Network","badge":null,"tags":["Sitemap","sitemap.xml","Crawler"],"is_featured":false,"is_new":true,"display_order":160},
  {"slug":"redirect-checker","name":"Redirect Checker","description":"Follow a link through every 301, 302, 307 and 308 redirect and see each hop's status code and response headers, with loops and long chains flagged.","category":"SEO","icon_name":"Workflow","badge":null,"tags":["301 Redirect","Redirect Chain","HTTP Headers"],"is_featured":false,"is_new":true,"display_order":170}
]$seed$::jsonb) as x(
  slug text, name text, description text, category text, icon_name text, badge text, tags jsonb,
  is_featured boolean, is_new boolean, display_order integer
)
on conflict (slug) do nothing;
