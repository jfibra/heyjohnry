import React from "react";

/**
 * Renders JSON-LD objects as <script type="application/ld+json">. "<" is
 * escaped so text from content can't close the script tag. Null entries are
 * skipped.
 */
export function JsonLd({ data }: { data: (Record<string, unknown> | null | undefined)[] }) {
  return (
    <>
      {data.filter(Boolean).map((schema, i) => (
        <script
          key={i}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, "\\u003c") }}
        />
      ))}
    </>
  );
}
