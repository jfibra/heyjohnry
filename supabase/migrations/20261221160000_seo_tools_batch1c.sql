-- Free tools, Part B batch 1 (third PR): word counter (Marketing) and HTTP
-- header and SSL checker (Web), listed on /tools after the SEO tools.
-- Inserts only; existing rows are untouched.

insert into public.developer_tools (slug, name, description, category, icon_name, badge, tags, is_featured, is_new, status, display_order)
select x.slug, x.name, x.description, x.category, x.icon_name, x.badge, array(select jsonb_array_elements_text(x.tags)),
       x.is_featured, x.is_new, 'published', x.display_order
from jsonb_to_recordset($seed$[
  {"slug":"word-counter","name":"Word Counter","description":"Count words, characters and sentences as you type, with reading time, keyword density and limits for Google, X, Instagram and LinkedIn.","category":"Marketing","icon_name":"WholeWord","badge":null,"tags":["Word Count","Character Count","Keyword Density"],"is_featured":false,"is_new":true,"display_order":210},
  {"slug":"http-header-checker","name":"HTTP Header and SSL Checker","description":"See every response header for a URL, grade its security headers and check its SSL certificate: issuer, covered names, expiry date and chain.","category":"Web","icon_name":"ShieldCheck","badge":null,"tags":["HTTP Headers","SSL Certificate","Security Headers"],"is_featured":false,"is_new":true,"display_order":220}
]$seed$::jsonb) as x(
  slug text, name text, description text, category text, icon_name text, badge text, tags jsonb,
  is_featured boolean, is_new boolean, display_order integer
)
on conflict (slug) do nothing;
