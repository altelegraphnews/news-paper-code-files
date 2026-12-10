'use strict';

// Runs against a throwaway database on the local MongoDB
// (TEST_MONGO_URI to override); it is dropped afterwards.
const mongoose = require('mongoose');
const Article = require('../src/models/Article');
const Category = require('../src/models/Category');
const Ticker = require('../src/models/Ticker');
const tickerAuto = require('../src/services/tickerAutoService');

const URI = process.env.TEST_MONGO_URI || 'mongodb://127.0.0.1:27017/altelegraph_ticker_test';

let cats;
let n = 0;
const makeArticle = async (cat, status = 'published') => {
  n += 1;
  const { insertedId } = await Article.collection.insertOne({
    title: `مقال ${n}`, slug: `maqal-${n}`, status, category: cats[cat]._id, isDeleted: false,
  });
  return insertedId;
};
const activeTexts = async () =>
  (await Ticker.find({ isActive: true }).sort({ createdAt: -1 }).lean()).map((t) => t.text);

beforeAll(async () => {
  await mongoose.connect(URI);
  await mongoose.connection.db.dropDatabase();
  cats = {};
  for (const [name, slug] of [['شعر', 'شعر'], ['سرد', 'سرد'], ['قراءات', 'قراءات'], ['وجوه', 'وجوه'], ['آراء', 'فكر']]) {
    const { insertedId } = await Category.collection.insertOne({ name, slug });
    cats[name] = { _id: insertedId };
  }
});

beforeEach(async () => {
  await Ticker.deleteMany({});
  // Three hand-typed items, oldest first.
  for (let i = 1; i <= 3; i += 1) {
    await Ticker.create({ text: `يدوي ${i}`, startAt: new Date(Date.now() - (10 - i) * 60000) });
  }
});

afterAll(async () => {
  await mongoose.connection.db.dropDatabase();
  await mongoose.disconnect();
});

test('a published poem replaces the oldest item and keeps the count', async () => {
  const id = await makeArticle('شعر');
  await tickerAuto.onPublished(id);
  const texts = await activeTexts();
  expect(texts).toHaveLength(3);
  expect(texts[0]).toBe(`مقال ${n}`);
  expect(texts).not.toContain('يدوي 1');
  // the hand-typed one is switched off, not deleted
  expect(await Ticker.findOne({ text: 'يدوي 1' }).lean()).toMatchObject({ isActive: false });
  const auto = await Ticker.findOne({ article: id }).lean();
  expect(auto.url).toBe(encodeURI(`/article/شعر/maqal-${n}`));
});

test('other categories and unpublished articles are ignored', async () => {
  await tickerAuto.onPublished(await makeArticle('آراء'));
  await tickerAuto.onPublished(await makeArticle('سرد', 'draft'));
  expect(await activeTexts()).toEqual(['يدوي 3', 'يدوي 2', 'يدوي 1']);
});

test('publishing the same article twice adds it once', async () => {
  const id = await makeArticle('قراءات');
  await tickerAuto.onPublished(id);
  await tickerAuto.onPublished(id);
  expect(await Ticker.countDocuments({ article: id })).toBe(1);
  expect(await activeTexts()).toHaveLength(3);
});

test('bulk publish retires distinct items and retired auto items are deleted', async () => {
  const ids = [];
  for (let i = 0; i < 4; i += 1) ids.push(await makeArticle('وجوه'));
  ids.forEach((id) => tickerAuto.onPublished(id));
  await tickerAuto.onUpdated(ids[0]); // wait for the queue
  const active = await Ticker.find({ isActive: true }).lean();
  expect(active).toHaveLength(3);
  expect(active.every((t) => t.autoAdded)).toBe(true);
  // the first auto item was retired by the fourth and deleted
  expect(await Ticker.countDocuments({ article: ids[0] })).toBe(0);
});

test('edits update the text; unpublishing removes it', async () => {
  const id = await makeArticle('سرد');
  await tickerAuto.onPublished(id);
  await Article.collection.updateOne({ _id: id }, { $set: { title: 'عنوان جديد' } });
  await tickerAuto.onUpdated(id);
  expect((await activeTexts())[0]).toBe('عنوان جديد');
  await tickerAuto.onRemoved(id);
  expect(await Ticker.countDocuments({ article: id })).toBe(0);
});

test('pinned items (priority > 0) are never retired', async () => {
  await Ticker.updateOne({ text: 'يدوي 1' }, { $set: { priority: 5 } });
  await tickerAuto.onPublished(await makeArticle('شعر'));
  const texts = await activeTexts();
  expect(texts).toContain('يدوي 1');
  expect(texts).not.toContain('يدوي 2');
});
