import type { Metadata } from 'next';
import ArticleCard from '@/components/article/ArticleCard';
import HeroCarousel from '@/components/homepage/HeroCarousel';
import { Skeleton } from '@/components/ui/Skeleton';
import NewsletterForm from '@/components/ui/NewsletterForm';
import Reveal from '@/components/ui/Reveal';
import Link from 'next/link';
import Image from 'next/image';
import { Article } from '@/lib/types';

import { API_URL } from '@/lib/api';
import { SITE_URL, SITE_NAME_EN, SITE_DESCRIPTION } from '@/lib/utils/seoUtils';
import { avatarUrl, avatarSrc } from '@/lib/utils/avatar';
import { writerDisplayName } from '@/lib/utils/writerName';

export const metadata: Metadata = {
  // `title: { absolute }` opts out of the « %s | التلغراف » template, which
  // would otherwise print the brand twice on the homepage.
  title: { absolute: `التلغراف — مجلة أدبية وثقافية | ${SITE_NAME_EN}` },
  description: SITE_DESCRIPTION,
  alternates: { canonical: SITE_URL },
};

export const revalidate = 60; // ISR: revalidate every 60 seconds

const ARABIC_NUMERALS = ['١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩', '١٠'];

/** Grid column class per article count — a 2-article row renders as 2 wide
 *  cards instead of leaving half a 4-column shelf empty. */
const GRID_COLS: Record<number, string> = {
  2: 'lg:grid-cols-2',
  3: 'lg:grid-cols-3',
  4: 'lg:grid-cols-4',
};
const gridColsFor = (count: number) => GRID_COLS[Math.min(count, 4)] || 'lg:grid-cols-4';

/**
 * Classic newspaper dateline above the masthead fold (refreshes with ISR).
 * Baghdad's date: the server's clock runs on UTC, and without the zone the
 * paper still showed yesterday's date until 3 a.m.
 */
function Dateline() {
  const now = new Date();
  const gregorian = new Intl.DateTimeFormat('ar-IQ-u-nu-arab', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Baghdad',
  }).format(now);
  let hijri = '';
  try {
    hijri = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura-nu-arab', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: 'Asia/Baghdad',
    }).format(now);
  } catch {
    // Hijri calendar unavailable in this ICU build — show Gregorian only
  }
  return (
    <div
      className="rise rise-1 flex items-center gap-4 pt-6 text-xs font-arabic"
      style={{ color: 'var(--color-text-muted)' }}
    >
      <span className="whitespace-nowrap">{gregorian}</span>
      {hijri && (
        <>
          <span className="text-accent hidden sm:inline" aria-hidden="true">◆</span>
          <span className="whitespace-nowrap hidden sm:inline">{hijri}</span>
        </>
      )}
      <span className="morse-line morse-line--subtle flex-1" aria-hidden="true" />
      <span className="font-display text-accent-700 dark:text-accent-300 text-sm whitespace-nowrap">
        أدب · فكر · ثقافة
      </span>
    </div>
  );
}

async function getHomepageData() {
  try {
    const res = await fetch(`${API_URL}/homepage`, {
      next: { revalidate: 60, tags: ['homepage'] },
      headers: { 'Content-Type': 'application/json' },
    });
    if (!res.ok) throw new Error('Failed to fetch homepage');
    const json = await res.json();
    return json.data;
  } catch {
    return null;
  }
}

function SectionHeader({ title, href }: { title: string; href?: string }) {
  return (
    <div className="flex items-center gap-5 mb-7">
      <h2
        className="font-heading font-bold text-2xl md:text-[1.75rem] whitespace-nowrap"
        style={{ color: 'var(--color-text-primary)' }}
      >
        {title}
      </h2>
      <span className="morse-line morse-line--animated flex-1" aria-hidden="true" />
      {href && (
        <Link
          href={href}
          className="group flex items-center gap-1.5 text-accent-700 dark:text-accent-300 text-sm font-arabic font-medium hover:text-accent transition-colors whitespace-nowrap"
        >
          عرض الكل
          <span className="inline-block transition-transform duration-300 group-hover:-translate-x-1" aria-hidden="true">
            ←
          </span>
        </Link>
      )}
    </div>
  );
}

function MostReadSidebar({ articles, title = 'الأكثر قراءة' }: { articles: Article[]; title?: string }) {
  if (!articles?.length) return null;
  return (
    <aside
      className="rounded-sm border p-6 relative overflow-hidden"
      style={{ background: 'var(--color-surface)', borderColor: 'var(--color-border)' }}
    >
      <div className="flex items-center gap-3 mb-6">
        <h2 className="font-heading font-bold text-xl whitespace-nowrap" style={{ color: 'var(--color-text-primary)' }}>
          {title}
        </h2>
        <span className="morse-line morse-line--subtle flex-1" aria-hidden="true" />
      </div>
      <ol className="space-y-5">
        {articles.slice(0, 7).map((article: Article, i: number) => (
          <li key={article._id}>
            <Link
              href={`/article/${article.category?.slug || 'uncategorized'}/${article.slug}`}
              className="flex gap-4 items-start group"
            >
              <span className="rank-numeral flex-shrink-0 w-10 text-center" aria-hidden="true">
                {ARABIC_NUMERALS[i]}
              </span>
              <span
                className="text-[0.9375rem] font-heading font-bold leading-relaxed line-clamp-2 pt-1"
                style={{ color: 'var(--color-text-primary)' }}
              >
                <span className="headline-link">{article.title}</span>
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </aside>
  );
}

function OpinionSection({
  articles,
  title = 'فكر',
  href = '/opinion',
}: {
  articles: Article[];
  title?: string;
  // Points at whichever section actually supplied these articles. It used to be
  // hardcoded to /opinion, which redirects to فكر — but the backend picks the
  // first of فكر/madkhal by `order`, which is المدخل by default, so the link
  // sent readers to a section they were not looking at.
  href?: string;
}) {
  if (!articles?.length) return null;
  return (
    <section className="py-12">
      <SectionHeader title={title} href={href} />
      <div className={`grid grid-cols-1 sm:grid-cols-2 ${gridColsFor(articles.length)} gap-6`}>
        {articles.slice(0, 4).map((article: Article, i: number) => (
          <Reveal key={article._id} delay={i * 90}>
            <article
              className="group h-full rounded-sm border p-6 pt-9 relative hover-lift hover:border-accent/50 transition-colors"
              style={{ background: 'var(--color-surface)', borderColor: 'var(--color-border)' }}
            >
              {/* Ornamental quote mark */}
              <span
                className="absolute top-3 right-5 text-5xl leading-none text-accent/30 font-heading select-none transition-colors duration-300 group-hover:text-accent/60"
                aria-hidden="true"
              >
                ❝
              </span>
              <Link href={`/article/${article.category?.slug || 'opinion'}/${article.slug}`} className="flex flex-col h-full">
                <p
                  className="font-body text-[0.9375rem] leading-loose text-center line-clamp-4 mb-5 flex-1"
                  style={{ color: 'var(--color-text-secondary)' }}
                >
                  {article.excerpt}
                </p>

                <span className="ornament-break text-xs mb-4" aria-hidden="true">✦</span>

                <h3
                  className="font-heading font-bold text-base text-center leading-relaxed line-clamp-2 mb-3"
                  style={{ color: 'var(--color-text-primary)' }}
                >
                  <span className="headline-link">{article.title}</span>
                </h3>

                <div className="flex items-center justify-center gap-3">
                  {avatarUrl(article.author?.avatar) ? (
                    <span className="relative w-[72px] h-[72px] flex-shrink-0 rounded-full overflow-hidden ring-2 ring-accent/40 transition-shadow duration-300 group-hover:ring-accent/70">
                      <Image src={avatarSrc(article.author?.avatar, 72)!} alt={writerDisplayName(article.author)} fill unoptimized className="object-cover" sizes="72px" />
                    </span>
                  ) : (
                    <span className="w-[72px] h-[72px] flex-shrink-0 rounded-full bg-accent/15 flex items-center justify-center ring-2 ring-accent/40">
                      <span className="text-accent-700 dark:text-accent-300 font-heading font-bold text-2xl">
                        {article.author?.name?.charAt(0) || 'ك'}
                      </span>
                    </span>
                  )}
                  {article.author && (
                    <span className="text-sm font-arabic font-semibold" style={{ color: 'var(--color-text-secondary)' }}>
                      {writerDisplayName(article.author)}
                    </span>
                  )}
                </div>
              </Link>
            </article>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

function CategorySection({
  category,
  articles,
}: {
  category: { name: string; slug: string; color?: string };
  articles: Article[];
}) {
  // Only a genuinely empty section is hidden. This used to require a pair, on
  // the grounds that one card reads as a broken shelf — but that quietly kept
  // whole sections off the homepage, which is worse than a short row.
  if (!articles?.length) return null;
  const shown = articles.slice(0, 4);
  return (
    <Reveal as="section" className="py-10 border-t border-[color:var(--color-border)]">
      <SectionHeader title={category.name} href={`/category/${category.slug}`} />
      <div className={`grid grid-cols-1 sm:grid-cols-2 ${gridColsFor(shown.length)} gap-6`}>
        {shown.map((article: Article) => (
          <ArticleCard
            key={article._id}
            article={article}
            variant="standard"
            showExcerpt={shown.length <= 2}
          />
        ))}
      </div>
    </Reveal>
  );
}

function NewsletterSignup({ kicker, heading, body }: { kicker?: string; heading?: string; body?: string }) {
  return (
    <Reveal as="section" className="newsletter-signup my-14">
      <div className="relative overflow-hidden rounded-sm bg-ink px-8 py-14 md:px-12 md:py-16 text-center">
        {/* Morse pattern backdrop */}
        <span
          aria-hidden="true"
          className="absolute inset-x-0 top-7 morse-line morse-line--animated opacity-20"
        />
        <span
          aria-hidden="true"
          className="absolute inset-x-0 bottom-7 morse-line morse-line--animated opacity-20"
        />
        {/* Soft gold glow */}
        <span
          aria-hidden="true"
          className="absolute -top-32 right-1/2 translate-x-1/2 w-[34rem] h-64 rounded-full bg-accent/15 blur-3xl"
        />

        <div className="relative">
          {kicker && <p className="font-display text-accent-300 text-lg mb-3">{kicker}</p>}
          <h2 className="font-heading font-bold text-3xl md:text-4xl text-paper mb-4">
            {heading || 'اشترك في النشرة البريدية'}
          </h2>
          {body && (
            <p className="text-paper/65 font-body text-lg mb-8 max-w-xl mx-auto">{body}</p>
          )}
          <NewsletterForm />
        </div>
      </div>
    </Reveal>
  );
}

export default async function HomePage() {
  const data = await getHomepageData();

  if (!data) {
    return (
      <div className="container mx-auto px-4 py-10 text-center">
        <p className="text-lg font-body" style={{ color: 'var(--color-text-secondary)' }}>
          تعذّر تحميل الصفحة الرئيسية. يرجى المحاولة لاحقاً.
        </p>
      </div>
    );
  }

  const { hero, heroSlides, featured = [], latest = [], categoryRows = [], mostRead = [], opinion = [], opinionCategory = null, settings } = data;

  // Older API responses predate the carousel and only send a single `hero`.
  const slides: Article[] = heroSlides?.length ? heroSlides : hero ? [hero] : [];

  const titles = settings?.titles || {};
  const mostReadEnabled = settings?.mostReadEnabled !== false;
  // Whether the opinion category gets its quote-card treatment. Its POSITION
  // now comes from the category order like every other section, so this is only
  // a choice of presentation.
  const opinionEnabled =
    (settings?.sections || []).find((x: { key: string }) => x.key === 'opinion')?.enabled !== false;
  const sectionOrder = settings?.sections?.length
    ? settings.sections
    : [
        { key: 'heroFeatured', enabled: true },
        { key: 'latest', enabled: true },
        { key: 'categoryRows', enabled: true },
        { key: 'opinion', enabled: true },
        { key: 'newsletter', enabled: true },
      ];

  // Each top-level homepage block, keyed so the admin's order/visibility drives
  // what renders.
  const blocks: Record<string, React.ReactNode> = {
    heroFeatured: (
      <div key="heroFeatured">
        <section className="py-7">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2">
              {slides.length ? (
                <HeroCarousel slides={slides} className="h-full min-h-[340px] md:min-h-[480px]" />
              ) : (
                <Skeleton className="h-[480px] rounded-sm" />
              )}
            </div>
            <div className="flex flex-col">
              <div className="flex items-center gap-3 mb-2 rise rise-2">
                <span className="font-display text-accent-700 dark:text-accent-300 text-base">{titles.featured || 'مختارات'}</span>
                <span className="morse-line morse-line--subtle flex-1" aria-hidden="true" />
              </div>
              <div className="flex flex-col flex-1 divide-y divide-[color:var(--color-border)]">
                {(featured || []).slice(0, 4).map((article: Article, i: number) => (
                  <div key={article._id} className={`rise rise-${Math.min(i + 3, 6)} flex-1 flex items-center py-3.5 first:pt-1.5 last:pb-0`}>
                    <ArticleCard article={article} variant="horizontal" className="w-full" />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
        <div className="ornament-break text-sm py-2" aria-hidden="true">✦</div>
      </div>
    ),
    latest: (
      <div key="latest" className="grid grid-cols-1 lg:grid-cols-3 gap-10 py-8">
        <Reveal className={mostReadEnabled ? 'lg:col-span-2' : 'lg:col-span-3'}>
          <SectionHeader title={titles.latest || 'آخر المنشورات'} />
          <div className="space-y-6 divide-y divide-[color:var(--color-border)]">
            {(latest || []).slice(0, 10).map((article: Article) => (
              <ArticleCard
                key={article._id}
                article={article}
                variant="horizontal"
                className="pt-6 first:pt-0 [&>a>div:first-child]:md:w-40 [&>a>div:first-child]:md:h-28"
                showExcerpt
              />
            ))}
          </div>
          {latest?.length === 0 && (
            <div className="space-y-5">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-24 rounded-sm" />
              ))}
            </div>
          )}
        </Reveal>
        {mostReadEnabled && (
          <Reveal as="aside" delay={120}>
            <div className="space-y-6 lg:sticky lg:top-[calc(var(--ticker-height)+var(--navbar-height)+1.25rem)]">
              <MostReadSidebar articles={mostRead} title={titles.mostRead} />
            </div>
          </Reveal>
        )}
      </div>
    ),
    categoryRows: (
      <div key="categoryRows">
        {(categoryRows || []).map(
          (row: { category: { name: string; slug: string; color?: string }; articles: Article[] }) => {
            // The opinion category is rendered here, in the position the editor
            // gave it, rather than as a separate block pinned below every row.
            // It used to be filtered out of this list and emitted afterwards,
            // so reordering it in the dashboard changed nothing and it always
            // sat at the bottom.
            const isOpinion = !!opinionCategory?.slug && row.category.slug === opinionCategory.slug;
            if (isOpinion && opinionEnabled && opinion?.length) {
              return (
                <OpinionSection
                  key={row.category.slug}
                  articles={opinion}
                  // No saved title means follow the category, so renaming it in
                  // the dashboard renames this heading too.
                  title={titles.opinion || row.category.name}
                  href={`/category/${encodeURIComponent(row.category.slug)}`}
                />
              );
            }
            return <CategorySection key={row.category.slug} category={row.category} articles={row.articles} />;
          }
        )}
      </div>
    ),
    // Rendered inline above, at the category's chosen position. Kept as a key
    // so an older saved `sections` list that still names it stays valid.
    opinion: null,
    newsletter: (
      <NewsletterSignup
        key="newsletter"
        kicker={settings?.newsletter?.kicker}
        heading={settings?.newsletter?.heading}
        body={settings?.newsletter?.body}
      />
    ),
  };

  return (
    <div className="container mx-auto px-4 max-w-7xl">
      <Dateline />
      {sectionOrder.filter((s: { enabled?: boolean }) => s.enabled !== false).map((s: { key: string }) => blocks[s.key])}
    </div>
  );
}
