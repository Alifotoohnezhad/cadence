interface JsonLdProps {
  data: Record<string, unknown>;
}

/**
 * Safely renders Schema.org JSON-LD structured data for SEO & rich search snippets.
 * Escapes `<` to `\u003c` to prevent script-tag breakout XSS.
 */
export function JsonLd({ data }: JsonLdProps) {
  const safeJson = JSON.stringify(data).replace(/</g, "\\u003c");
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJson }} />;
}
