'use strict';

/**
 * Keeps the "برقيات" ticker fed automatically.
 *
 * When an article in one of the TICKER_CATEGORIES is published, its title is
 * added to the ticker and the oldest active item is retired, so the ticker
 * keeps the same number of items with the newest first. A retired automatic
 * item is deleted; a retired item an editor typed by hand is only switched off
 * (isActive: false), so it can be switched back on from the admin. Items with
 * priority > 0 count as pinned and are never retired.
 *
 * Editing a published article updates its ticker text/link but never re-adds
 * it; unpublishing, archiving or deleting it removes it from the ticker.
 *
 * Every entry point is fire-and-forget: it never throws, and calls are run one
 * after another so a bulk publish can't retire the same oldest item twice.
 */

const Article = require('../models/Article');
const Ticker = require('../models/Ticker');
require('../models/Category'); // populate('category') needs the model registered
const logger = require('../utils/logger');

// Matched against the category's slug or name.
const TICKER_CATEGORIES = ['شعر', 'سرد', 'قراءات', 'وجوه'];

// Size used only when the ticker is empty; otherwise its current size is kept.
const DEFAULT_SIZE = 10;

const isTickerCategory = (category) =>
  !!category && (TICKER_CATEGORIES.includes(category.slug) || TICKER_CATEGORIES.includes(category.name));

const tickerUrl = (article) =>
  encodeURI(`/article/${article.category?.slug || 'uncategorized'}/${article.slug}`);

const activeNowFilter = () => {
  const now = new Date();
  return {
    isActive: true,
    startAt: { $lte: now },
    $or: [{ endAt: null }, { endAt: { $gte: now } }],
  };
};

const loadArticle = (id) =>
  Article.findById(id).select('title slug status isDeleted category').populate('category', 'name slug').lean();

/** Adds a just-published article and retires the oldest item. */
const addPublished = async (articleId) => {
  const article = await loadArticle(articleId);
  if (!article || article.isDeleted || article.status !== 'published') return null;
  if (!isTickerCategory(article.category)) return null;

  // Already in the ticker (or was, and has since been retired): never twice.
  if (await Ticker.exists({ article: article._id })) return null;

  const size = (await Ticker.countDocuments(activeNowFilter())) || DEFAULT_SIZE;

  const ticker = await Ticker.create({
    text: article.title.trim().slice(0, 300),
    url: tickerUrl(article),
    article: article._id,
    autoAdded: true,
    type: 'info',
    isActive: true,
    startAt: new Date(),
  });

  // Retire the oldest unpinned items until the ticker is back to its size.
  const total = await Ticker.countDocuments(activeNowFilter());
  const excess = Math.max(0, total - size);
  const retire = excess
    ? await Ticker.find({ ...activeNowFilter(), priority: { $lte: 0 }, _id: { $ne: ticker._id } })
        .sort({ startAt: 1, createdAt: 1 })
        .limit(excess)
        .select('_id autoAdded text')
        .lean()
    : [];
  for (const old of retire) {
    if (old.autoAdded) await Ticker.deleteOne({ _id: old._id });
    else await Ticker.updateOne({ _id: old._id }, { $set: { isActive: false } });
  }

  logger.info(
    `📰 Ticker: added "${article.title}"` +
      (retire.length ? `, retired ${retire.map((t) => `"${t.text}"`).join(', ')}` : '')
  );
  return ticker;
};

/** Keeps an article's ticker item in step after an edit; removes it if no longer published. */
const refresh = async (articleId) => {
  const existing = await Ticker.findOne({ article: articleId, autoAdded: true });
  if (!existing) return;
  const article = await loadArticle(articleId);
  if (!article || article.isDeleted || article.status !== 'published' || !isTickerCategory(article.category)) {
    await Ticker.deleteOne({ _id: existing._id });
    logger.info(`📰 Ticker: removed "${existing.text}" (article no longer published here)`);
    return;
  }
  const text = article.title.trim().slice(0, 300);
  const url = tickerUrl(article);
  if (existing.text !== text || existing.url !== url) {
    await Ticker.updateOne({ _id: existing._id }, { $set: { text, url } });
  }
};

/** Removes the ticker items of unpublished / archived / deleted articles. */
const remove = async (articleIds) => {
  const ids = [].concat(articleIds).filter(Boolean);
  if (!ids.length) return;
  const { deletedCount } = await Ticker.deleteMany({ article: { $in: ids }, autoAdded: true });
  if (deletedCount) logger.info(`📰 Ticker: removed ${deletedCount} item(s) of unpublished articles`);
};

// Run one at a time, never throw.
let chain = Promise.resolve();
const enqueue = (label, fn) => {
  chain = chain
    .then(fn)
    .catch((err) => logger.error(`Ticker auto-update (${label}) failed: ${err.message}`));
  return chain;
};

module.exports = {
  TICKER_CATEGORIES,
  isTickerCategory,
  onPublished: (id) => enqueue('publish', () => addPublished(id)),
  onUpdated: (id) => enqueue('update', () => refresh(id)),
  onRemoved: (ids) => enqueue('remove', () => remove(ids)),
  // exposed for the backfill script and tests
  _addPublished: addPublished,
};
