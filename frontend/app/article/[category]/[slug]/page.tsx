import { Suspense } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import ArticleBody from '@/components/article/ArticleBody';
import GalleryEnhancer from '@/components/article/GalleryEnhancer';
import ShareButtons from '@/components/article/ShareButtons';
import Comments from '@/components/article/Comments';
import RelatedArticles from '@/components/article/RelatedArticles';
import Badge from '@/components/ui/Badge';
import ReadingProgress from '@/components/ui/ReadingProgress';
import ViewTracker from '@/components/article/ViewTracker';
import { Article } from '@/lib/types';
import { formatArabicDateTime } from '@/lib/utils/dateUtils';
import { avatarUrl, avatarSrc, avatarPortraitSrc } from '@/lib/utils/avatar';
import { writerDisplayName } from '@/lib/utils/writerName';

import { API_URL } from '@/lib/api';
import {
  SITE_URL,
  SITE_NAME,
  TWITTER_HANDLE,
  absoluteUrl,
  metaDescription,
  ogImageSrc,
  hasOgRendition,
  OG_IMAGE_WIDTH,
  OG_IMAGE_HEIGHT,
  OG_IMAGE_TYPE,
  buildArticleSchema,
  buildBreadcrumbSchema,
  jsonLdScript,
  singleLine,
} from '@/lib/utils/seoUtils';

// ISR: cache each rendered article for 5 minutes so navigating to it (or back to
// it) is served from cache instead of re-rendering + re-querying the backend.
export const revalidate = 300;

interface Props {
  params: { category: string; slug: string };
}

async function getArticle(slug: string): Promise<Article | null> {
  try {
    const res = await fetch(`${API_URL}/articles/${slug}`, {
      next: { revalidate: 300 },
    });
    if (!res.ok) return null;
    const json = await res.json();
    return json.data;
  } catch {
    return null;
  }
}

async function getRecommendations(articleId: string): Promise<Article[]> {
  try {
    const res = await fetch(`${API_URL}/search/recommendations?articleId=${articleId}&limit=6`, {
      next: { revalidate: 300 },
    });
    if (!res.ok) return [];
    const json = await res.json();
    return json.data || [];
  } catch {
    return [];
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const article = await getArticle(params.slug);
  if (!article) return { title: 'المقال غير موجود | التلغراف' };

  const url = absoluteUrl(`/article/${params.category}/${params.slug}`);
  // Two thirds of the archive has no hand-written SEO title/description, so the
  // fallback chain is what most results actually show: the headline, and the
  // excerpt trimmed to a length Google will not cut mid-word.
  const title = singleLine(article.seo?.title || article.title);
  const description = metaDescription(article.seo?.description || article.excerpt);
  const keywords = article.seo?.keywords?.length ? article.seo.keywords : article.tags;
  // Serve the crop and the format we advertise — see ogImageSrc.
  const image = ogImageSrc(article.ogImage?.url);
  const imageAlt = singleLine(article.ogImage?.alt || article.title);
  // True only for our own pictures, whose share card is a stored 1200×630
  // JPEG we can describe down to the byte; a foreign URL is passed through and
  // described no further, since a dimension or a MIME type we guessed wrong is
  // worse than one we omitted.
  const ours = hasOgRendition(article.ogImage?.url);

  return {
    title,
    description,
    keywords,
    authors: article.author?.name ? [{ name: writerDisplayName(article.author) }] : undefined,
    alternates: { canonical: url },
    openGraph: {
      type: 'article',
      url,
      title,
      description,
      images: image
        ? [ours
            ? {
                url: image,
                secureUrl: image,
                alt: imageAlt,
                type: OG_IMAGE_TYPE,
                width: OG_IMAGE_WIDTH,
                height: OG_IMAGE_HEIGHT,
              }
            : { url: image, alt: imageAlt }]
        : [],
      locale: 'ar_IQ',
      siteName: SITE_NAME,
      publishedTime: article.publishedAt,
      modifiedTime: article.updatedAt,
      authors: article.author?.name ? [writerDisplayName(article.author)] : undefined,
      section: article.category?.name,
      tags: article.tags,
    },
    twitter: {
      card: 'summary_large_image',
      site: TWITTER_HANDLE,
      title,
      description,
      images: image ? [image] : [],
    },
  };
}

export default async function ArticlePage({ params }: Props) {
  const article = await getArticle(params.slug);
  if (!article) notFound();

  const articleUrl = absoluteUrl(`/article/${params.category}/${params.slug}`);

  const jsonLd = buildArticleSchema(article, articleUrl);
  const breadcrumbLd = buildBreadcrumbSchema([
    { name: 'الرئيسية', url: SITE_URL },
    ...(article.category
      ? [{ name: article.category.name, url: absoluteUrl(`/category/${article.category.slug}`) }]
      : []),
    { name: singleLine(article.title), url: articleUrl },
  ]);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={jsonLdScript(jsonLd)}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={jsonLdScript(breadcrumbLd)}
      />

      <ReadingProgress />
      <ViewTracker articleId={article._id} />

      <article className="max-w-4xl mx-auto px-4 py-10">
        {/* Breadcrumb */}
        <nav className="rise rise-1 flex items-center justify-center gap-2 text-xs font-arabic text-gray-500 dark:text-gray-400 mb-8 flex-wrap">
          <Link href="/" className="hover:text-accent transition-colors">الرئيسية</Link>
          <span className="text-accent" aria-hidden="true">◆</span>
          {article.category && (
            <>
              <Link href={`/category/${article.category.slug}`} className="hover:text-accent transition-colors">
                {article.category.name}
              </Link>
              <span className="text-accent" aria-hidden="true">◆</span>
            </>
          )}
          <span className="text-gray-700 dark:text-gray-300 line-clamp-1 max-w-[18rem]">{singleLine(article.title)}</span>
        </nav>

        {/* Breaking / Sponsored badges */}
        <div className="rise rise-1 flex items-center justify-center gap-2 mb-5 flex-wrap">
          {article.isBreaking && (
            <span className="flex items-center gap-1.5 bg-breaking text-white text-sm px-3 py-1 rounded-sm font-arabic font-bold">
              <span className="w-2 h-2 bg-white rounded-full animate-pulse" />
              عاجل
            </span>
          )}
          {article.isSponsored && (
            <Badge variant="muted" size="sm">محتوى مدفوع</Badge>
          )}
          {article.category && (
            <Badge variant="accent" size="sm">
              <Link href={`/category/${article.category.slug}`}>{article.category.name}</Link>
            </Badge>
          )}
        </div>

        {/* Title — centered editorial headline */}
        {/* whitespace-pre-line: the headline is the one place a hard break the
            editor typed is honoured, so they control where a long title wraps. */}
        <h1 className="rise rise-2 font-heading font-bold text-3xl md:text-5xl text-center text-gray-900 dark:text-gray-100 leading-[1.6] md:leading-[1.5] mb-5 whitespace-pre-line">
          {article.title}
        </h1>

        {/* Subtitle */}
        {article.subtitle && (
          <p className="rise rise-3 text-xl font-body text-center text-gray-600 dark:text-gray-400 font-normal leading-loose mb-6 max-w-2xl mx-auto">
            {article.subtitle}
          </p>
        )}

        {/* Morse divider under the headline */}
        <div className="rise rise-3 flex justify-center mb-8" aria-hidden="true">
          <span className="morse-line w-44" />
        </div>

        {/* Author plate — a full-width band under the title: portrait, name,
            role and date on the reading side, stats on the far side. Fills the
            byline row instead of stranding a small circle at the margin. */}
        {article.author ? (
          <div className="rise rise-4 mb-8 flex items-center gap-4 sm:gap-5 flex-wrap border-t border-b border-[color:var(--color-border)] py-4">
            <Link
              href={`/author/${article.author.slug || article.author._id}`}
              className="relative w-[84px] sm:w-24 aspect-[3/4] flex-shrink-0 overflow-hidden rounded-sm ring-1 ring-accent/60 bg-[color:var(--color-surface-2)]"
            >
              {avatarPortraitSrc(article.author.avatar, 96) ? (
                <Image
                  src={avatarPortraitSrc(article.author.avatar, 96)!}
                  alt={writerDisplayName(article.author)}
                  fill
                  unoptimized
                  className="object-cover"
                  sizes="96px"
                />
              ) : (
                <span className="absolute inset-0 flex items-center justify-center text-accent-700 dark:text-accent-300 font-heading font-bold text-3xl">
                  {article.author.name?.charAt(0) || 'ك'}
                </span>
              )}
            </Link>

            <div className="flex-1 min-w-[160px]">
              <Link
                href={`/author/${article.author.slug || article.author._id}`}
                className="font-heading font-bold text-lg sm:text-xl text-gray-900 dark:text-gray-100 hover:text-accent transition-colors"
              >
                {writerDisplayName(article.author)}
              </Link>
              {(article.author.jobTitle || article.author.bio) && (
                <p className="text-sm text-accent-700 dark:text-accent-300 mt-0.5 line-clamp-1">
                  {article.author.jobTitle || article.author.bio}
                </p>
              )}
              <div className="flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400 mt-1 flex-wrap">
                {article.publishedAt && (
                  <time dateTime={article.publishedAt}>
                    {new Intl.DateTimeFormat('ar-IQ', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'Asia/Baghdad' }).format(new Date(article.publishedAt))}
                  </time>
                )}
                {article.readingTimeMin > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{article.readingTimeMin.toLocaleString('ar')} دقائق للقراءة</span>
                  </>
                )}
              </div>
            </div>

            {(article.views?.total > 0 || article.commentsCount > 0) && (
              <div className="flex flex-col items-end gap-1 text-sm text-gray-500 dark:text-gray-400 self-stretch justify-center border-r border-[color:var(--color-border)] pr-4 sm:pr-5">
                {article.views?.total > 0 && (
                  <span>{article.views.total.toLocaleString('ar')} مشاهدة</span>
                )}
                {article.commentsCount > 0 && (
                  <span>{article.commentsCount} تعليق</span>
                )}
              </div>
            )}
          </div>
        ) : null}

        {/* Hero image */}
        {article.ogImage?.url && (
          <figure className="rise rise-5 mb-8 -mx-4 md:mx-0">
            <div className="relative aspect-[16/9] md:rounded-sm overflow-hidden frame-gold shadow-card" style={{ background: 'var(--color-surface-2)' }}>
              <Image
                src={article.ogImage.url}
                alt={singleLine(article.ogImage.alt || article.title)}
                fill
                className="object-contain"
                priority
                sizes="(max-width: 896px) 100vw, 896px"
              />
            </div>
            {(article.ogImage.caption || article.ogImage.credit) && (
              <figcaption className="text-xs text-gray-500 dark:text-gray-400 mt-2 text-center px-4">
                {article.ogImage.caption}
                {article.ogImage.credit && (
                  <span className="mr-1 opacity-70">· تصوير: {article.ogImage.credit}</span>
                )}
              </figcaption>
            )}
          </figure>
        )}

        {/* Share buttons (top) */}
        <ShareButtons title={singleLine(article.title)} url={articleUrl} className="mb-6" />

        {/* Article content */}
        {article.content && (
          <>
            <ArticleBody content={article.content} className="mb-4" />
            {/* Carousel arrows and click-to-enlarge. Renders nothing until it
                hydrates, so the article HTML above stays server-only. */}
            <GalleryEnhancer articleId={article._id} />
          </>
        )}

        {/* End-of-article ornament */}
        <div className="article-end-mark" aria-hidden="true">
          <span>◆</span>
          <span>◆</span>
          <span>◆</span>
        </div>

        {/* Tags */}
        {article.tags?.length > 0 && (
          <div className="flex items-center gap-2 flex-wrap mb-8 pt-6 border-t border-[color:var(--color-border)]">
            <span className="text-sm font-arabic text-gray-600 dark:text-gray-400 font-medium">الوسوم:</span>
            {article.tags.map((tag) => (
              <Link
                key={tag}
                href={`/tag/${encodeURIComponent(tag)}`}
                className="px-3 py-1 border border-[color:var(--color-border)] text-gray-700 dark:text-gray-300 text-sm font-arabic rounded-sm hover:border-accent hover:bg-accent hover:text-ink transition-all duration-300"
              >
                {tag}
              </Link>
            ))}
          </div>
        )}

        {/* Share buttons (bottom) */}
        <ShareButtons title={singleLine(article.title)} url={articleUrl} className="mb-8 pb-8 border-b border-gray-100 dark:border-gray-800" />

        {/* Author bio */}
        {article.author?.bio && (
          <div className="relative rounded-sm border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-6 pt-8 mb-8">
            <span className="absolute -top-px right-6 morse-line w-20" aria-hidden="true" />
            <div className="flex items-start gap-4">
              {avatarUrl(article.author.avatar) ? (
                <div className="relative w-24 h-24 rounded-full overflow-hidden flex-shrink-0 ring-1 ring-accent/40">
                  <Image src={avatarSrc(article.author.avatar, 96)!} alt={writerDisplayName(article.author)} fill unoptimized className="object-cover" sizes="96px" />
                </div>
              ) : (
                <div className="w-24 h-24 rounded-full bg-accent/15 ring-1 ring-accent/40 flex items-center justify-center flex-shrink-0">
                  <span className="text-accent-700 dark:text-accent-300 font-heading font-bold text-3xl">{article.author.name?.charAt(0)}</span>
                </div>
              )}
              <div>
                <Link
                  href={`/author/${article.author.slug || article.author._id}`}
                  className="font-heading font-bold text-lg text-gray-900 dark:text-gray-100 hover:text-accent transition-colors block mb-1"
                >
                  {writerDisplayName(article.author)}
                </Link>
                <p className="text-gray-600 dark:text-gray-400 text-sm leading-relaxed">{article.author.bio}</p>
              </div>
            </div>
          </div>
        )}

        {/* Updated date */}
        {article.updatedAt && article.updatedAt !== article.publishedAt && (
          <p className="text-xs text-gray-500 dark:text-gray-400 mb-8">
            آخر تحديث: {formatArabicDateTime(article.updatedAt)}
          </p>
        )}

        {/* Reader comments — client-side, since the page itself is ISR-cached */}
        <Comments articleId={article._id} commentsEnabled={article.commentsEnabled !== false} />
      </article>

      {/* Related articles — streamed after the article so it never blocks the
          main render on the (slower) recommendations query. */}
      <Suspense fallback={null}>
        <RelatedArticlesSection articleId={article._id} />
      </Suspense>
    </>
  );
}

async function RelatedArticlesSection({ articleId }: { articleId: string }) {
  const recommendations = await getRecommendations(articleId);
  if (!recommendations.length) return null;
  return (
    <div className="max-w-7xl mx-auto px-4">
      <RelatedArticles articles={recommendations} />
    </div>
  );
}
