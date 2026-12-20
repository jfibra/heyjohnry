import type { NextRequest } from "next/server";
import { handleWhatsApp, handleWhatsAppHead } from "@/lib/whatsapp/redirect";

/** /whatsapp: short link to a WhatsApp chat with Johnry (see src/lib/whatsapp/redirect.ts). /wa is an alias. */
export function GET(request: NextRequest) {
  return handleWhatsApp(request);
}

export function HEAD(request: NextRequest) {
  return handleWhatsAppHead(request);
}
