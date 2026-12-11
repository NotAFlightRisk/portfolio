import { appUrl } from '#lib/server/api.ts';
import { apps, category } from '#lib/server/catalogue.ts';
import { absolute, site } from '#lib/site.ts';

export const prerender = true;

// a tagline with an & in it would break the whole feed
const escape = (text: string) =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

export const GET = async () => {
  const newest = (await apps()).toSorted((a, b) =>
    (b.created ?? '').localeCompare(a.created ?? '')
  );
  const items = newest.map(
    (app) => `<item>
<title>${escape(app.title)}</title>
<link>${appUrl(app)}</link>
<guid>${appUrl(app)}</guid>
<description>${escape(app.tagline)}</description>
<category>${escape(category(app.category)!.title)}</category>
${app.created ? `<pubDate>${new Date(app.created).toUTCString()}</pubDate>` : ''}
</item>`
  );
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
<title>${site.name}</title>
<link>${absolute('/')}</link>
<description>${escape(site.description)}</description>
<language>en-gb</language>
<atom:link href="${absolute(site.feed)}" rel="self" type="application/rss+xml" />
${items.join('\n')}
</channel>
</rss>`,
    { headers: { 'content-type': 'application/xml' } }
  );
};
