-- Free tools, Part B batch 2 (second PR): regex tester, Unix timestamp
-- converter and UUID generator, listed on /tools under Developer.
-- Inserts only; existing rows are untouched.

insert into public.developer_tools (slug, name, description, category, icon_name, badge, tags, is_featured, is_new, status, display_order)
select x.slug, x.name, x.description, x.category, x.icon_name, x.badge, array(select jsonb_array_elements_text(x.tags)),
       x.is_featured, x.is_new, 'published', x.display_order
from jsonb_to_recordset($seed$[
  {"slug":"regex-tester","name":"Regex Tester","description":"Test a regular expression on your text with every match and group highlighted, try a replacement, and read each part of the pattern explained.","category":"Developer","icon_name":"Regex","badge":null,"tags":["Regex","Regular Expressions","JavaScript"],"is_featured":false,"is_new":true,"display_order":260},
  {"slug":"unix-timestamp-converter","name":"Unix Timestamp Converter","description":"Turn Unix timestamps in seconds or milliseconds into dates in UTC, your time zone or Philippine time, and turn any date back into a timestamp.","category":"Developer","icon_name":"CalendarClock","badge":null,"tags":["Unix Time","Epoch","Time Zones"],"is_featured":false,"is_new":true,"display_order":270},
  {"slug":"uuid-generator","name":"UUID Generator","description":"Generate random v4 or time-ordered v7 UUIDs in bulk, make name-based v5 UUIDs, and check any UUID or GUID's version and time.","category":"Developer","icon_name":"FingerprintPattern","badge":null,"tags":["UUID","GUID","RFC 9562"],"is_featured":false,"is_new":true,"display_order":280}
]$seed$::jsonb) as x(
  slug text, name text, description text, category text, icon_name text, badge text, tags jsonb,
  is_featured boolean, is_new boolean, display_order integer
)
on conflict (slug) do nothing;
