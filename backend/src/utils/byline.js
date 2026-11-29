'use strict';

// The login-disabled profile submissionService signs an emailed article with
// when the sender matches no writer (see getSystemUser there). It stands in
// until an editor assigns the real writer, so it is never credited as one.
const PLACEHOLDER_EMAIL = 'submissions-system@al-telegraph.com';

/** What `author` has to be populated with for bylineLine to name them in full. */
const AUTHOR_FIELDS = 'name email academicTitle';

/**
 * A title already typed into the name itself — «د. فلان», «أ.م.د. فلان». The
 * same pattern the writers index files by. After أ. the د needs a dot or a
 * space, so «أ. داود» keeps its داود.
 */
const TITLE_IN_NAME = /^(?:(?:[أا]\s*\.\s*)?(?:م\s*\.\s*)?د(?:\s*\.|\s)\s*|[دمأ]\s*\.\s*)/;

/**
 * The writer's name as readers see it: academic title, then name —
 * «د. عدنان عويد». A name that still carries its title from before the field
 * existed is shown as it is, so the title is never printed twice.
 */
const displayName = (author) => {
  const name = String(author?.name ?? '').replace(/\s+/g, ' ').trim();
  const title = String(author?.academicTitle ?? '').replace(/\s+/g, ' ').trim();
  if (!name) return '';
  if (!title || TITLE_IN_NAME.test(name)) return name;
  return `${title} ${name}`;
};

/**
 * The writer to credit — the name the article page prints in its byline — or
 * '' when there is no real writer to name. Fails closed: an author loaded
 * without an email could be the placeholder, so it is not named.
 */
const writerName = (article) => {
  const { author } = article;
  if (!author?.name || !author.email || author.email === PLACEHOLDER_EMAIL) return '';
  return displayName(author);
};

/** The announcement's writer line, the same on every network, or ''. */
const bylineLine = (article) => {
  const writer = writerName(article);
  return writer ? `✍️ بقلم: ${writer}` : '';
};

module.exports = { bylineLine, displayName, AUTHOR_FIELDS, PLACEHOLDER_EMAIL };
