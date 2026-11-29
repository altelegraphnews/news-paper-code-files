/**
 * A writer's academic title («د.», «أ.د.», «أ.م.د.») is stored apart from the
 * name, in academicTitle, so the name stays just the name and the writers
 * index can file everyone by it. Readers still see the title in front of the
 * name wherever the writer is shown.
 */

/**
 * A title typed at the start of a name: د. / أ.د. / أ. د / ا. د / أ.م.د. /
 * م.د. / م. / أ. After أ. the د needs a dot or a space, so «أ. داود» keeps its
 * داود. Names saved before the title had its own field still carry it; this
 * keeps them filed by the name and stops the title from being printed twice.
 */
export const TITLE_IN_NAME = /^(?:(?:[أا]\s*\.\s*)?(?:م\s*\.\s*)?د(?:\s*\.|\s)\s*|[دمأ]\s*\.\s*)/;

type Named = { name?: string | null; academicTitle?: string | null } | null | undefined;

const tidy = (s?: string | null) => String(s ?? '').replace(/\s+/g, ' ').trim();

/** «د. عدنان عويد»: the title, then the name, as readers see the writer. */
export function writerDisplayName(author: Named): string {
  const name = tidy(author?.name);
  const title = tidy(author?.academicTitle);
  if (!name) return '';
  if (!title || TITLE_IN_NAME.test(name)) return name;
  return `${title} ${name}`;
}
