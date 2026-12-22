function decodeXmlEntities(str) {
  return String(str || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractTag(block, tagName) {
  const re = new RegExp(`<${tagName}[^>]*>([\\s\\S]*?)<\\/${tagName}>`, 'i');
  const match = re.exec(block);
  return match ? decodeXmlEntities(match[1]) : '';
}

function toIsoDate(rawDate) {
  if (!rawDate) return new Date().toISOString().slice(0, 10);
  const parsed = new Date(rawDate);
  if (Number.isNaN(parsed.getTime())) {
    return new Date().toISOString().slice(0, 10);
  }
  return parsed.toISOString().slice(0, 10);
}

export function parseRssItems(xmlText) {
  if (!xmlText || typeof xmlText !== 'string') return [];

  const items = [];
  const itemMatches = xmlText.match(/<item\b[\s\S]*?<\/item>/gi) || [];

  for (const rawItem of itemMatches) {
    const title = extractTag(rawItem, 'title');
    const link = extractTag(rawItem, 'link');
    const description = extractTag(rawItem, 'description');
    const pubDate = extractTag(rawItem, 'pubDate') || extractTag(rawItem, 'dc:date');

    if (!title || !link) continue;

    items.push({
      title,
      link,
      description,
      pubDate,
      isoDate: toIsoDate(pubDate)
    });
  }

  return items;
}
