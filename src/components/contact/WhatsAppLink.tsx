"use client";

import React from "react";
import { usePathname } from "next/navigation";
import { whatsappHref } from "@/lib/contact";

type Props = Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, "href" | "target" | "rel"> & {
  /** Page to credit the click to; defaults to the current page. */
  from?: string;
};

/**
 * A link to this site's /whatsapp redirect, tagged with the page it's on
 * (/whatsapp?from=/about), so WhatsApp clicks are counted per page. A plain
 * <a>, not next/link: prefetching it would run the redirect.
 */
export function WhatsAppLink({ from, children, ...rest }: Props) {
  const pathname = usePathname();
  return (
    <a href={whatsappHref(from ?? pathname)} target="_blank" rel="noopener" {...rest}>
      {children}
    </a>
  );
}
