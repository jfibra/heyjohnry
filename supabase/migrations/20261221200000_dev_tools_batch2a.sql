-- Free tools, Part B batch 2 (first PR): Base64 encode/decode, URL
-- encode/decode and JWT decoder, listed on /tools under Developer.
-- Inserts only; existing rows are untouched.

insert into public.developer_tools (slug, name, description, category, icon_name, badge, tags, is_featured, is_new, status, display_order)
select x.slug, x.name, x.description, x.category, x.icon_name, x.badge, array(select jsonb_array_elements_text(x.tags)),
       x.is_featured, x.is_new, 'published', x.display_order
from jsonb_to_recordset($seed$[
  {"slug":"base64-encode-decode","name":"Base64 Encode and Decode","description":"Encode text or files to Base64 and decode Base64 back, with URL-safe Base64, data URIs for images and a preview of decoded images and files.","category":"Developer","icon_name":"Binary","badge":null,"tags":["Base64","Data URI","Encoding"],"is_featured":false,"is_new":true,"display_order":230},
  {"slug":"url-encode-decode","name":"URL Encode and Decode","description":"Percent-encode text, query values or whole links, decode %20 and + back to text, and see every query parameter of a URL decoded.","category":"Developer","icon_name":"Percent","badge":null,"tags":["URL Encoding","Percent-Encoding","Query String"],"is_featured":false,"is_new":true,"display_order":240},
  {"slug":"jwt-decoder","name":"JWT Decoder","description":"Read a JSON Web Token's header, payload and claims, see when it expires and what its algorithm means. The token never leaves your browser.","category":"Developer","icon_name":"KeyRound","badge":null,"tags":["JWT","JSON Web Token","Claims"],"is_featured":false,"is_new":true,"display_order":250}
]$seed$::jsonb) as x(
  slug text, name text, description text, category text, icon_name text, badge text, tags jsonb,
  is_featured boolean, is_new boolean, display_order integer
)
on conflict (slug) do nothing;
