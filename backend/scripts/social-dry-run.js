'use strict';

/**
 * Print exactly what each network would be sent for an article, without
 * calling Telegram, Facebook or Buffer and without touching any database.
 *
 *   node scripts/social-dry-run.js                 # newest published article
 *   node scripts/social-dry-run.js --slug=<slug>   # a given article
 *   node scripts/social-dry-run.js --api=http://localhost:5000/api/v1
 *
 * The article is read from the public API (production by default — a plain
 * GET, the same one the site makes). The public API does not return writers'
 * email addresses, and the real announcers only credit a writer whose email
 * is known, so the dry run marks the author as a real writer.
 */

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=')).map(([k, ...v]) => [k, v.join('=')])
);
const API = (args.api || 'https://api.al-telegraph.com/api/v1').replace(/\/$/, '');
process.env.FRONTEND_URL = args.site || process.env.SITE_URL || 'https://al-telegraph.com';

const config = require('../src/config/env');
config.frontend.url = process.env.FRONTEND_URL;

const { buildMessages } = require('../src/services/telegramService');
const { buildMessage: pageMessage, articleUrl } = require('../src/services/facebookService');
const { NETWORKS } = require('../src/services/bufferService');

const getJson = async (url) => {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} → ${res.status}`);
  return (await res.json()).data;
};

const rule = (title) => `\n${'═'.repeat(70)}\n${title}\n${'═'.repeat(70)}`;

(async () => {
  let slug = args.slug;
  if (!slug) {
    const [latest] = await getJson(`${API}/articles?limit=1`);
    slug = latest.slug;
  }
  const article = await getJson(`${API}/articles/${encodeURIComponent(slug)}`);
  if (article.author && !article.author.email) article.author.email = 'writer@dry-run.invalid';
  const link = articleUrl(article);

  console.log(rule(`ARTICLE: ${article.title.replace(/\s+/g, ' ')}`));
  console.log(`link: ${decodeURI(link)}`);
  console.log(`body: ${String(article.content || '').length} characters of HTML`);

  const tg = buildMessages(article);
  console.log(rule(`TELEGRAM — ${tg.length} message(s), sent one after another`));
  tg.forEach((m, i) => {
    console.log(`\n--- message ${i + 1}/${tg.length} · ${m.text.length} chars · ` +
      (m.preview ? 'card (picture + headline) shown ABOVE the text' : 'no card') + ' ---');
    console.log(m.text);
  });

  const fb = NETWORKS.facebook.build(article, link);
  console.log(rule(`FACEBOOK (via Buffer, and the direct Page post) — ${fb.text.length} chars + link card`));
  console.log(fb.text);
  console.log(`\n[link attachment → card with the article picture: ${decodeURI(link)}]`);

  const ig = NETWORKS.instagram.build(article, link);
  console.log(rule('INSTAGRAM (unchanged: caption limit is 2,200)'));
  console.log(ig ? `${ig.text}\n\n[picture: ${ig.assets[0].image.url}]` : '(no cover picture — not posted)');

  const x = NETWORKS.twitter.build(article, link);
  console.log(rule('X (unchanged for now — see the note about long posts)'));
  console.log(x.text);

  // Sanity check: Facebook's text is the same function the direct Page post uses.
  if (fb.text !== pageMessage(article)) console.warn('\n!! Facebook text differs between the two routes');
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
