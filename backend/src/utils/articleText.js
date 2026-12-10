'use strict';

/**
 * The article body as plain text, for the social networks that get the whole
 * piece (Telegram, Facebook). The body is stored as sanitized HTML; posts are
 * plain text, so paragraphs become blank-line breaks, list items get a bullet,
 * and pictures (with their captions) are dropped — the network shows the
 * cover picture already.
 */

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

const decodeEntities = (text) =>
  text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, code) => {
    if (code[0] === '#') {
      const n = code[1] === 'x' || code[1] === 'X' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : whole;
    }
    return ENTITIES[code.toLowerCase()] ?? whole;
  });

const articlePlainText = (html) => {
  if (!html) return '';
  const text = String(html)
    .replace(/<(script|style|figure|iframe|video|audio)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<img\b[^>]*>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<li\b[^>]*>/gi, '\n• ')
    .replace(/<\/(p|div|h[1-6]|li|blockquote|ul|ol|pre|section|article|tr)>/gi, '\n\n')
    .replace(/<hr\b[^>]*>/gi, '\n\n')
    .replace(/<[^>]+>/g, '');

  return decodeEntities(text)
    .split('\n')
    .map((line) => line.replace(/[ \t ]+/g, ' ').trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
};

/**
 * Cut text into pieces of at most `max` characters, breaking between
 * paragraphs where possible, then between sentences, then between words —
 * never inside a word unless a single word is longer than `max`.
 */
const splitText = (text, max) => {
  const pieces = [];
  let rest = String(text ?? '').trim();
  while (rest.length > max) {
    const window = rest.slice(0, max);
    let cut = window.lastIndexOf('\n\n');
    if (cut < max * 0.5) {
      const sentence = Math.max(
        window.lastIndexOf('. '),
        window.lastIndexOf('؟ '),
        window.lastIndexOf('! '),
        window.lastIndexOf('.\n'),
        window.lastIndexOf('\n')
      );
      cut = sentence >= max * 0.5 ? sentence + 1 : window.lastIndexOf(' ');
    }
    if (cut <= 0) cut = max;
    pieces.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest) pieces.push(rest);
  return pieces;
};

module.exports = { articlePlainText, splitText, decodeEntities };
