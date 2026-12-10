'use strict';

const Article = require('../models/Article');
// Required for their side effect: populate('category') and populate('author')
// need the models registered, and this service must not depend on some other
// module having loaded them first.
require('../models/Category');
require('../models/User');
const config = require('../config/env');
const logger = require('../utils/logger');
const { bylineLine, AUTHOR_FIELDS } = require('../utils/byline');
const { articlePlainText, splitText } = require('../utils/articleText');

const API_BASE = 'https://api.telegram.org';

/** Inert until both the bot token and the channel are configured. */
const isConfigured = () =>
  Boolean(config.telegram.botToken && config.telegram.channelId);

/** Telegram's HTML parse mode only needs these three escaped. */
const escapeHtml = (value) =>
  String(value ?? '').replace(/[<>&]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c]));

const trim = (text, max) => {
  const plain = String(text ?? '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  if (plain.length <= max) return plain;
  const cut = plain.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).trim()}…`;
};

/**
 * Slugs are Arabic, so the path has to be percent-encoded before Telegram
 * fetches it for the preview card.
 */
const articleUrl = (article) => {
  const base = (config.frontend.url || '').replace(/\/$/, '');
  const category = article.category?.slug || 'uncategorized';
  return encodeURI(`${base}/article/${category}/${article.slug}`);
};

/**
 * `preview` is the link whose card (built by Telegram from the page's Open
 * Graph tags: the article's picture and headline) sits above the text; with
 * no `preview` the message carries no card at all.
 */
const sendMessage = async ({ text, preview }) => {
  const res = await fetch(`${API_BASE}/bot${config.telegram.botToken}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: config.telegram.channelId,
      text,
      parse_mode: 'HTML',
      link_preview_options: preview
        ? { url: preview, show_above_text: true, prefer_large_media: true }
        : { is_disabled: true },
    }),
  });

  const body = await res.json().catch(() => ({}));
  if (!res.ok || body.ok !== true) {
    throw new Error(body.description || `Telegram API returned ${res.status}`);
  }
  return body.result;
};

// Telegram allows 4096 characters a message, counted after the HTML is
// parsed. Body pieces stay well under it so the headline block of the first
// message and the link line of the last always fit beside them.
const TELEGRAM_LIMIT = 4096;
const BODY_PIECE = 3400;

/**
 * The channel post, as one or more messages:
 *
 *  1. The article's card (picture + headline, from its link) above section,
 *     headline and writer, then the start of the article.
 *  2. The rest of the article, as many messages as it takes.
 *  3. The link to the article on the site closes the last message.
 *
 * An article with no body falls back to the excerpt, as before.
 */
const buildMessages = (article) => {
  const link = articleUrl(article);
  const head = [];
  if (article.category?.name) head.push(`🗞 <b>${escapeHtml(article.category.name)}</b>`);
  head.push(`<b>${escapeHtml(trim(article.title, 200))}</b>`);
  const byline = bylineLine(article);
  if (byline) head.push(escapeHtml(byline));

  const body = articlePlainText(article.content) || trim(article.excerpt, 320);
  const pieces = body ? splitText(body, BODY_PIECE) : [];
  const tail = `🔗 اقرأ المقال على موقع التلغراف:\n${link}`;

  const messages = pieces.map((piece, i) => ({
    text: escapeHtml(piece),
    preview: i === 0 ? link : null,
  }));
  if (!messages.length) messages.push({ text: '', preview: link });
  messages[0].text = [head.join('\n'), messages[0].text].filter(Boolean).join('\n\n');

  const last = messages[messages.length - 1];
  if (last.text.length + tail.length + 2 <= TELEGRAM_LIMIT) {
    last.text = `${last.text}\n\n${tail}`;
  } else {
    messages.push({ text: tail, preview: null });
  }
  return messages;
};

/** The first message only, kept for callers that want the headline post. */
const buildMessage = (article) => buildMessages(article)[0].text;

/**
 * Post an article to the channel, exactly once, ever.
 *
 * An article can reach `published` through five different routes (create,
 * update, publish, approve, bulk status) and can be unpublished and published
 * again, so the guard has to live on the document rather than at the call
 * site. `telegramPostedAt` is claimed with a conditional update before the
 * request goes out: whichever route gets there first wins, and the others see
 * a modifiedCount of 0 and stop. If the send then fails the claim is released
 * so the next publish can retry.
 *
 * Never throws — announcing must not be able to fail a publish.
 */
const announceArticle = async (articleId) => {
  if (!isConfigured()) return;

  let claimed = false;
  let sent = 0;
  try {
    const claim = await Article.updateOne(
      { _id: articleId, status: 'published', isDeleted: { $ne: true }, telegramPostedAt: null },
      { $set: { telegramPostedAt: new Date() } }
    );
    if (claim.modifiedCount !== 1) return; // already announced, or not published
    claimed = true;

    const article = await Article.findById(articleId)
      .populate('category', 'name slug')
      .populate('author', AUTHOR_FIELDS)
      .select('title excerpt content slug category author')
      .lean();
    if (!article) throw new Error('article vanished between claim and send');

    const messages = buildMessages(article);
    for (const message of messages) {
      await sendMessage(message);
      sent += 1;
    }
    logger.info(`📣 Telegram: announced "${article.title}" in ${messages.length} message(s)`);
  } catch (err) {
    logger.error(`Telegram announce failed: ${err.message}`);
    // Once the first message is out the post exists; retrying would repeat it,
    // so only a post that never started gives its claim back.
    if (claimed && sent === 0) {
      // Let a later publish try again rather than silently losing the post.
      await Article.updateOne({ _id: articleId }, { $set: { telegramPostedAt: null } })
        .catch(() => {});
    }
  }
};

module.exports = { isConfigured, announceArticle, buildMessage, buildMessages, articleUrl };
