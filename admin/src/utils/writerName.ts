/**
 * A writer's academic title («د.», «أ.د.», «أ.م.د.») lives in its own field,
 * academicTitle, so the name stays just the name and the site's writers index
 * can file everyone by it. These helpers keep the dashboard showing the writer
 * the way readers see them, and spot a title still typed into the name.
 */

/** The titles offered in the writer forms, most common first. */
export const ACADEMIC_TITLES: { value: string; label: string }[] = [
  { value: 'د.', label: 'د. — دكتور' },
  { value: 'أ.د.', label: 'أ.د. — أستاذ دكتور' },
  { value: 'أ.م.د.', label: 'أ.م.د. — أستاذ مساعد دكتور' },
  { value: 'م.د.', label: 'م.د. — مدرّس دكتور' },
  { value: 'م.', label: 'م. — مدرّس / مهندس' },
  { value: 'أ.', label: 'أ. — أستاذ' },
]

/**
 * A title at the start of a name: د. / أ.د. / أ. د / ا. د / أ.م.د. / م.د. /
 * م. / أ. — the same pattern the site files by. After أ. the د needs a dot or
 * a space, so «أ. داود» keeps its داود.
 */
const TITLE_IN_NAME = /^(?:(?:[أا]\s*\.\s*)?(?:م\s*\.\s*)?د(?:\s*\.|\s)\s*|[دمأ]\s*\.\s*)/

const tidy = (s?: string | null) => String(s ?? '').replace(/\s+/g, ' ').trim()

/** Title + name, as on the site. A name still carrying its title is left as is. */
export function writerDisplayName(w?: { name?: string | null; academicTitle?: string | null } | null): string {
  const name = tidy(w?.name)
  const title = tidy(w?.academicTitle)
  if (!name) return ''
  if (!title || TITLE_IN_NAME.test(name)) return name
  return `${title} ${name}`
}

/**
 * Split a title typed into the name: «د. عدنان عويد» → { title: 'د.', name:
 * 'عدنان عويد' }. Spacing inside the title is normalised (أ. د. → أ.د.).
 * Returns null when the name starts with no title.
 */
export function splitTitleFromName(raw: string): { title: string; name: string } | null {
  const name = tidy(raw)
  const m = name.match(TITLE_IN_NAME)
  if (!m) return null
  const rest = name.slice(m[0].length).trim()
  if (!rest) return null
  let title = m[0].replace(/\s+/g, '').replace(/^ا/, 'أ')
  if (!title.endsWith('.')) title += '.'
  return { title, name: rest }
}
