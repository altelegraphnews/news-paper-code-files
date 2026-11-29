import { useEffect, useState } from 'react'
import { ACADEMIC_TITLES, splitTitleFromName, writerDisplayName } from '../../utils/writerName'

interface AcademicTitleFieldProps {
  value: string
  onChange: (title: string) => void
  /** The name as typed, for the preview and the misplaced-title check */
  name: string
  /** Lets the field move a title typed into the name over to itself */
  onNameChange?: (name: string) => void
}

const OTHER = '__other'

/**
 * «اللقب العلمي»: a short list of the usual titles, «غيره» for anything else,
 * and a preview of how the writer will be signed. The title is kept out of
 * the name so the writers index files everyone by their name.
 */
export default function AcademicTitleField({ value, onChange, name, onNameChange }: AcademicTitleFieldProps) {
  const isPreset = !value || ACADEMIC_TITLES.some((t) => t.value === value)
  const [custom, setCustom] = useState(!isPreset)
  useEffect(() => { if (!isPreset) setCustom(true) }, [isPreset])

  const misplaced = splitTitleFromName(name)
  const preview = writerDisplayName({ name, academicTitle: value })

  return (
    <div>
      <label className="label-base">اللقب العلمي (اختياري)</label>
      <div className="flex gap-2">
        <select
          value={custom ? OTHER : value}
          onChange={(e) => {
            if (e.target.value === OTHER) { setCustom(true); onChange(''); return }
            setCustom(false)
            onChange(e.target.value)
          }}
          className="input-base text-sm flex-1"
        >
          <option value="">بدون لقب</option>
          {ACADEMIC_TITLES.map((t) => (
            <option key={t.value} value={t.value}>{t.label}</option>
          ))}
          <option value={OTHER}>غيره…</option>
        </select>
        {custom && (
          <input
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="اكتب اللقب"
            maxLength={30}
            className="input-base text-sm w-32"
            autoFocus
          />
        )}
      </div>

      {misplaced && onNameChange ? (
        <p className="mt-1.5 text-xs text-amber-600 dark:text-amber-400 leading-relaxed">
          يبدو أن الاسم يبدأ باللقب «{misplaced.title}». ضع اللقب هنا والاسم وحده في حقل الاسم، ليُرتَّب الكاتب في صفحة الكتّاب حسب اسمه.{' '}
          <button
            type="button"
            className="underline font-semibold"
            onClick={() => { onChange(misplaced.title); setCustom(!ACADEMIC_TITLES.some((t) => t.value === misplaced.title)); onNameChange(misplaced.name) }}
          >
            انقل اللقب
          </button>
        </p>
      ) : (
        preview && value && (
          <p className="mt-1.5 text-xs text-gray-400">يظهر هكذا: <span className="font-semibold">{preview}</span></p>
        )
      )}
    </div>
  )
}
