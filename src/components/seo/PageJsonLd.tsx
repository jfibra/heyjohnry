import React from "react";
import { getPageStructuredData, resolveSeo } from "@/lib/mydailykit";

export async function PageJsonLd({
  path,
  context,
  extra,
}: {
  path: string;
  context?: Record<string, string | number | boolean | undefined | null>;
  extra?: Record<string, unknown>;
}) {
  const seo = await resolveSeo(path, { context });
  const schemas = getPageStructuredData(path, seo, extra);

  return (
    <>
      {schemas.map((schema, idx) => (
        <script
          key={`${path}-jsonld-${idx}`}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
        />
      ))}
    </>
  );
}
