import type { NextRequest } from "next/server";
import { handleWhatsApp, handleWhatsAppHead } from "@/lib/whatsapp/redirect";

/** /wa: alias of /whatsapp (see src/lib/whatsapp/redirect.ts). */
export function GET(request: NextRequest) {
  return handleWhatsApp(request);
}

export function HEAD(request: NextRequest) {
  return handleWhatsAppHead(request);
}
