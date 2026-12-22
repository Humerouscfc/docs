import { marked } from 'marked';
import sanitizeHtml from 'sanitize-html';

/** Renders Markdown (or HTML, which Shopify exports use for descriptions) to safe HTML. */
export function renderRich(source: string) {
  return sanitizeHtml(marked.parse(source, { async: false }), {
    allowedTags: [...sanitizeHtml.defaults.allowedTags, 'img'],
    allowedAttributes: { a: ['href', 'title'], img: ['src', 'alt'] },
    allowedSchemes: ['http', 'https', 'mailto'],
  });
}

export function plainText(source: string, max = 160) {
  const text = sanitizeHtml(marked.parse(source, { async: false }), { allowedTags: [], allowedAttributes: {} })
    .replace(/\s+/g, ' ')
    .trim();
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}
