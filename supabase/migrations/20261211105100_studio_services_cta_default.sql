-- =============================================================================
-- HeyJohnry Studio — restore the original /services button text
--
-- The first seed set every service's button to "Start a Project" -> /contact,
-- which changed the live page (it used to say "Inquire About Service" and link
-- to /contact?service=<title>). A null label/link makes the page use those
-- original defaults again. Only rows still holding the exact seeded pair are
-- touched, so a label chosen later in Studio is never overwritten.
-- Idempotent.
-- =============================================================================

update public.services
   set cta_label = null,
       cta_href  = null
 where cta_label = 'Start a Project'
   and cta_href  = '/contact';
