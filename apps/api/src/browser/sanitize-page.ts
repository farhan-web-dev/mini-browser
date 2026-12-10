import he from 'he';
import sanitizeHtml from 'sanitize-html';

const SAFE_TAGS = [
  'a', 'abbr', 'blockquote', 'br', 'caption', 'cite', 'code', 'dd', 'del',
  'div', 'dl', 'dt', 'em', 'h1', 'h2', 'h3', 'h4', 'hr', 'i', 'li', 'mark',
  'ol', 'p', 'pre', 'q', 's', 'small', 'span', 'strong', 'sub', 'sup', 'table',
  'tbody', 'td', 'tfoot', 'th', 'thead', 'tr', 'time', 'ul',
];

function restrictLink(_tagName: string, attributes: Record<string, string>) {
  const href = attributes.href?.trim();
  if (href) {
    const address = href.replace(/^https?:\/\//i, '').replace(/\/+$/, '').toLowerCase();
    if (/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+zz$/.test(address)) {
      attributes.href = address;
    } else {
      delete attributes.href;
    }
  }
  return { tagName: 'a', attribs: attributes };
}

export function sanitizePageHtml(html: string): string {
  return sanitizeHtml(html, {
    allowedTags: SAFE_TAGS,
    allowedAttributes: { a: ['href', 'title'] },
    allowedSchemes: [],
    disallowedTagsMode: 'discard',
    enforceHtmlBoundary: true,
    transformTags: { a: restrictLink },
  });
}

export function pageSearchText(html: string): string {
  return he.decode(sanitizeHtml(html, { allowedTags: [], allowedAttributes: {} }))
    .replace(/\s+/g, ' ')
    .trim();
}
