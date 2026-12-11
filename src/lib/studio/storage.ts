/**
 * Supabase Storage bucket for images uploaded in Studio. Public read (the
 * images are used on the site); upload / replace / delete are limited to
 * Studio admins by storage RLS (migration 20261211105300).
 */
export const STUDIO_MEDIA_BUCKET = "heyjohnry";
