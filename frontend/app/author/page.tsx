import type { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import PageHeader from '@/components/layout/PageHeader';
import Reveal from '@/components/ui/Reveal';

import { API_URL } from '@/lib/api';
import { avatarUrl, avatarSrc } from '@/lib/utils/avatar';
import { TITLE_IN_NAME, writerDisplayName } from '@/lib/utils/writerName';
import { absoluteUrl } from '@/lib/utils/seoUtils';

export const metadata: Metadata = {
  title: 'الكتّاب',
  description: 'تعرّف على كتّاب مجلة التلغراف وتصفّح موادهم المنشورة في الشعر والسرد والفكر والترجمة.',
  alternates: { canonical: absoluteUrl('/author') },
};

export const revalidate = 300;

interface AuthorEntry {
  _id: string;
  name: string;
  academicTitle?: string;
  slug?: string;
  bio?: string;
  avatar?: string;
  jobTitle?: string;
  articlesCount: number;
}

async function getAuthors(): Promise<AuthorEntry[]> {
  try {
    const res = await fetch(`${API_URL}/users/authors`, { next: { revalidate: 300 } });
    if (!res.ok) return [];
    const json = await res.json();
    return json.data || [];
  } catch {
    return [];
  }
}

const authorHref = (author: AuthorEntry) =>
  `/author/${author.slug || author._id}`;

/**
 * The writers index reads like a dictionary: alphabetical (أ ب ت ث), under a
 * heading for each letter. It used to be ordered by how many pieces a writer
 * had published, which put the same few names first and buried everyone else.
 */
const LETTERS = [
  'ا', 'ب', 'ت', 'ث', 'ج', 'ح', 'خ', 'د', 'ذ', 'ر', 'ز', 'س', 'ش', 'ص',
  'ض', 'ط', 'ظ', 'ع', 'غ', 'ف', 'ق', 'ك', 'ل', 'م', 'ن', 'ه', 'و', 'ي',
];
/** Names that start with no Arabic letter (Latin script, digits) go last. */
const OTHER = '#';

/**
 * The magazine's own account signs house pieces. It is not a writer, so it is
 * left out of the writers index; its page at /author/التلغراف still works.
 */
const HOUSE_ACCOUNT_SLUGS = new Set(['التلغراف']);

/**
 * The academic title has its own field (academicTitle), so the name is
 * filed as it is. A title still typed into the name — «د. عدنان عويد» — is
 * skipped too, so a writer saved that way is still filed under ع.
 */
const TITLE = TITLE_IN_NAME;

/**
 * The name as it is filed:
 *  - without the invisible marks some names were pasted with (zero-width
 *    space, direction marks), which would otherwise file them under "other";
 *  - without a leading title, tatweel or diacritic;
 *  - with every alef carrying a hamza or madda filed under plain ا, the way
 *    Arabic dictionaries and indexes do — أحمد, إبراهيم and آمال all sit
 *    under ا.
 */
const filingName = (name: string) =>
  name
    .replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, '')
    .trim()
    .replace(TITLE, '')
    .trim()
    .replace(/^[\u0640\u064B-\u065F\u0670]+/, '')
    .replace(/^[أإآٱ]/, 'ا');

const letterOf = (name: string) => {
  const first = filingName(name).charAt(0);
  return LETTERS.includes(first) ? first : OTHER;
};

const collator = new Intl.Collator('ar', { sensitivity: 'base', numeric: true });

function groupByLetter(authors: AuthorEntry[]) {
  const sorted = authors
    .filter((a) => !HOUSE_ACCOUNT_SLUGS.has(a.slug || ''))
    .sort((a, b) => collator.compare(filingName(a.name), filingName(b.name)));
  const groups = new Map<string, AuthorEntry[]>();
  for (const author of sorted) {
    const letter = letterOf(author.name);
    if (!groups.has(letter)) groups.set(letter, []);
    groups.get(letter)!.push(author);
  }
  // Letter order, not insertion order, with the catch-all group at the end.
  return [...LETTERS, OTHER]
    .filter((letter) => groups.has(letter))
    .map((letter) => ({ letter, authors: groups.get(letter)! }));
}

const letterId = (letter: string) => (letter === OTHER ? 'letter-other' : `letter-${letter}`);

export default async function AuthorsIndexPage() {
  const authors = await getAuthors();
  const groups = groupByLetter(authors);
  const writerCount = groups.reduce((n, g) => n + g.authors.length, 0);
  const present = new Set(groups.map((g) => g.letter));

  return (
    <div className="container mx-auto px-4 max-w-6xl py-8">
      <PageHeader
        kicker="أقلام التلغراف"
        title="الكتّاب"
        subtitle="الأصوات التي تكتب التلغراف: شعراء وساردون ونقّاد ومترجمون من مختلف أنحاء العالم العربي."
        crumbs={[{ label: 'الكتّاب' }]}
        meta={
          writerCount > 0 ? (
            <span>{writerCount.toLocaleString('ar-u-nu-arab')} كاتباً وكاتبة</span>
          ) : undefined
        }
      />

      {writerCount > 0 ? (
        <>
          <nav
            aria-label="الانتقال إلى حرف"
            className="flex flex-wrap justify-center gap-1.5 mb-10 pb-6 border-b border-[color:var(--color-border)]"
          >
            {[...LETTERS, ...(present.has(OTHER) ? [OTHER] : [])].map((letter) =>
              present.has(letter) ? (
                <a
                  key={letter}
                  href={`#${letterId(letter)}`}
                  className="w-9 h-9 flex items-center justify-center rounded-full font-heading font-bold text-base border border-accent/40 text-accent-700 dark:text-accent-300 hover:bg-accent hover:text-white hover:border-accent transition-colors"
                >
                  {letter}
                </a>
              ) : (
                <span
                  key={letter}
                  aria-hidden="true"
                  className="w-9 h-9 flex items-center justify-center rounded-full font-heading text-base opacity-30"
                  style={{ color: 'var(--color-text-muted)' }}
                >
                  {letter}
                </span>
              ),
            )}
          </nav>

          <div className="space-y-12">
            {groups.map(({ letter, authors: group }) => (
              <section key={letter} id={letterId(letter)} className="scroll-mt-28" aria-labelledby={`${letterId(letter)}-h`}>
                <h2
                  id={`${letterId(letter)}-h`}
                  className="flex items-center gap-4 mb-6 font-display text-4xl leading-none text-accent-700 dark:text-accent-300"
                >
                  <span>{letter === OTHER ? 'أخرى' : letter}</span>
                  <span className="flex-1 h-px bg-[color:var(--color-border)]" aria-hidden="true" />
                  <span className="text-xs font-arabic" style={{ color: 'var(--color-text-muted)' }}>
                    {group.length.toLocaleString('ar-u-nu-arab')}
                  </span>
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {group.map((author, i) => (
                    <Reveal key={author._id} delay={(i % 3) * 90}>
                      <Link
                        href={authorHref(author)}
                        className="group card flex items-start gap-4 p-6 h-full"
                      >
                        {avatarUrl(author.avatar) ? (
                          <span className="relative w-16 h-16 rounded-full overflow-hidden flex-shrink-0 ring-1 ring-accent/40 transition-shadow duration-300 group-hover:ring-2 group-hover:ring-accent/70">
                            <Image src={avatarSrc(author.avatar, 64)!} alt={writerDisplayName(author)} fill unoptimized className="object-cover" sizes="64px" />
                          </span>
                        ) : (
                          <span className="w-16 h-16 rounded-full bg-accent/15 ring-1 ring-accent/40 flex items-center justify-center flex-shrink-0 transition-shadow duration-300 group-hover:ring-2 group-hover:ring-accent/70">
                            <span className="font-display text-accent-700 dark:text-accent-300 text-2xl leading-none pb-1">
                              {author.name.charAt(0)}
                            </span>
                          </span>
                        )}

                        <span className="flex-1 min-w-0">
                          <span
                            className="font-heading font-bold text-lg block mb-0.5"
                            style={{ color: 'var(--color-text-primary)' }}
                          >
                            <span className="headline-link">{writerDisplayName(author)}</span>
                          </span>
                          {author.jobTitle && (
                            <span className="text-xs font-arabic text-accent-700 dark:text-accent-300 block mb-1.5">
                              {author.jobTitle}
                            </span>
                          )}
                          {author.bio && (
                            <span
                              className="text-sm font-body leading-relaxed line-clamp-2 block"
                              style={{ color: 'var(--color-text-secondary)' }}
                            >
                              {author.bio}
                            </span>
                          )}
                          <span
                            className="text-xs font-arabic mt-2 flex items-center gap-1.5"
                            style={{ color: 'var(--color-text-muted)' }}
                          >
                            <span className="text-accent" aria-hidden="true">◆</span>
                            {author.articlesCount.toLocaleString('ar-u-nu-arab')} مادة منشورة
                          </span>
                        </span>
                      </Link>
                    </Reveal>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </>
      ) : (
        <div className="flex flex-col items-center text-center py-16 gap-6">
          <span className="postmark" aria-hidden="true">
            <span className="text-lg leading-none">✎</span>
            <span>قريباً</span>
          </span>
          <p className="text-lg font-body" style={{ color: 'var(--color-text-secondary)' }}>
            ستظهر صفحات الكتّاب هنا فور نشر موادهم الأولى
          </p>
          <Link href="/" className="btn-telegraph btn-telegraph--outline">
            العودة للرئيسية
          </Link>
        </div>
      )}
    </div>
  );
}
