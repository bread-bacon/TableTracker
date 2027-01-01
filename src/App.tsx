import { useEffect, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { supabase } from './supabase'

enum Cuisines {
  Filipino = 'Filipino',
  Italian = 'Italian',
  Chinese = 'Chinese',
  Japanese = 'Japanese',
  Indian = 'Indian',
  Greek = 'Greek',
  Mexican = 'Mexican',
  Korean = 'Korean',
  Taiwanese = 'Taiwanese',
  American = 'American',
  Spanish = 'Spanish',
  French = 'French',
  Buffet = 'Buffet',
}

interface Restaurant {
  name: string
  cuisine: Cuisines | ''
  stars: number
}

const restaurants: Restaurant[] = []

type Visit = {
  id: string
  restaurant: Restaurant
  stars: number
  note: string
  date: string
  photo?: string
}

type IconName = 'fork' | 'star' | 'plus' | 'close' | 'chevron' | 'camera'

function Icon({ name, className = '', filled = false }: { name: IconName; className?: string; filled?: boolean }) {
  const paths: Record<IconName, ReactNode> = {
    fork: <><path d="M4 3v5a3 3 0 0 0 6 0V3M7 3v18m13-18c-3 2-5 5-5 9h5m0-9v18" /></>,
    star: <path d="m12 3 2.8 5.7 6.3.9-4.6 4.5 1.1 6.3-5.6-3-5.6 3 1.1-6.3-4.6-4.5 6.3-.9L12 3Z" />,
    plus: <path d="M12 5v14M5 12h14" />,
    close: <path d="m6 6 12 12M18 6 6 18" />,
    chevron: <path d="m6 9 6 6 6-6" />,
    camera: <><path d="M3 7h4l2-3h6l2 3h4v13H3Z" /><circle cx="12" cy="13" r="3" /></>,
  }
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className={`size-5 shrink-0 ${className}`}
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[name]}
    </svg>
  )
}

const cuisineOptions = Object.values(Cuisines)
const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const fromDay = (key: string) => new Date(`${key}T12:00:00`)
const format = (d: Date, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en', options).format(d)
const button = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 text-sm font-bold'
const primary = `${button} bg-rust text-white hover:bg-[#96361f]`
const outline = `${button} border border-line bg-paper hover:bg-[#f2e8dd]`
const label = 'text-xs font-extrabold uppercase tracking-[0.16em]'

function RatingForm({
  initial,
  names,
  onClose,
  onSave,
}: {
  initial: Visit
  names: Restaurant[]
  onClose: () => void
  onSave: (visit: Visit) => Promise<void>
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const [draft, setDraft] = useState(initial)
  const [error, setError] = useState('')
  const [loadingPhoto, setLoadingPhoto] = useState(false)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    ref.current?.showModal()
  }, [])

  async function submit(event: FormEvent) {
    event.preventDefault()
    const trimmedName = draft.restaurant.name.trim()
    if (!trimmedName) {
      setError('Enter a restaurant name.')
      ref.current?.querySelector('input')?.focus()
      return
    }
    if (!loadingPhoto && !saving) {
      setSaving(true)
      try {
        await onSave({
          ...draft,
          restaurant: { ...draft.restaurant, name: trimmedName },
          note: draft.note.trim(),
        })
      } finally {
        setSaving(false)
      }
    }
  }

  async function addPhoto(file?: File) {
    if (!file) return
    setLoadingPhoto(true)
    setError('')
    let url = ''
    try {
      url = URL.createObjectURL(file)
      const image = new Image()
      image.src = url
      await image.decode()
      const scale = Math.min(1, 1000 / Math.max(image.width, image.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(image.width * scale))
      canvas.height = Math.max(1, Math.round(image.height * scale))
      const ctx = canvas.getContext('2d')
      if (!ctx) throw new Error()
      ctx.fillStyle = '#fff'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
      setDraft(current => ({ ...current, photo: canvas.toDataURL('image/jpeg', 0.74) }))
    } catch {
      setError('That photo couldn’t be opened. Try a JPEG or PNG.')
    } finally {
      if (url) URL.revokeObjectURL(url)
      setLoadingPhoto(false)
    }
  }

  const field = 'min-h-11 min-w-0 w-full rounded-xl border border-line bg-white px-3 font-normal'
  return (
    <dialog
      ref={ref}
      aria-labelledby="rate-title"
      onClose={onClose}
      className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-32px)] max-w-md overflow-auto rounded-3xl border border-line bg-paper p-6 text-ink shadow-2xl backdrop:bg-black/55 sm:p-8"
    >
      <div className="mb-5 flex items-start justify-between gap-2">
        <div>
          <p className={`${label} text-rust`}>Your table notes</p>
          <h2 id="rate-title" className="mt-1 font-display text-4xl font-bold">
            {initial.id ? 'Edit visit' : 'Log a meal'}
          </h2>
        </div>
        <button
          type="button"
          className="grid size-11 shrink-0 place-items-center rounded-full border border-line"
          aria-label="Close visit form"
          onClick={() => ref.current?.close()}
        >
          <Icon name="close" />
        </button>
      </div>
      <form onSubmit={submit} className="grid gap-4">
        <label className="grid gap-2 text-sm font-bold">
          Restaurant
          <input
            required
            list="restaurant-names"
            maxLength={100}
            className={field}
            placeholder="Where did you eat?"
            value={draft.restaurant.name}
            onChange={e => {
              const name = e.target.value
              const match = names.find(place => place.name.toLowerCase() === name.toLowerCase())
              setDraft({
                ...draft,
                restaurant: {
                  ...draft.restaurant,
                  name,
                  cuisine: match?.cuisine ?? draft.restaurant.cuisine,
                },
              })
              setError('')
            }}
          />
          <datalist id="restaurant-names">
            {[...new Set(names.map(place => place.name))].map(name => (
              <option key={name} value={name} />
            ))}
          </datalist>
        </label>
        <div className="grid gap-3 min-[390px]:grid-cols-2">
          <label className="grid min-w-0 gap-2 text-sm font-bold">
            Visit date
            <input
              required
              type="date"
              max={dayKey(new Date())}
              value={draft.date}
              onChange={e => setDraft({ ...draft, date: e.target.value })}
              className={field}
            />
          </label>
          <label className="grid gap-2 text-sm font-bold">
            Cuisine
            <select
              className={field}
              value={draft.restaurant.cuisine}
              onChange={e =>
                setDraft({
                  ...draft,
                  restaurant: {
                    ...draft.restaurant,
                    cuisine: e.target.value as Cuisines | '',
                  },
                })
              }
            >
              <option value="">Select cuisine</option>
              {cuisineOptions.map(item => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>
        </div>
        <fieldset>
          <legend className="text-sm font-bold">Your rating (optional)</legend>
          <div role="group" aria-label="Choose a star rating" className="mt-1 flex flex-wrap gap-1">
            {[1, 2, 3, 4, 5].map(value => (
              <button
                key={value}
                type="button"
                aria-label={`${value} ${value === 1 ? 'star' : 'stars'}`}
                aria-pressed={draft.stars === value}
                onClick={() => setDraft({ ...draft, stars: draft.stars === value ? 0 : value })}
                className="grid size-11 place-items-center rounded-lg text-rust hover:bg-[#f2e8dd]"
              >
                <Icon name="star" filled={value <= draft.stars} className="size-7" />
              </button>
            ))}
          </div>
        </fieldset>
        <label className="grid gap-2 text-sm font-bold">
          Notes (optional)
          <textarea
            value={draft.note}
            onChange={e => setDraft({ ...draft, note: e.target.value })}
            maxLength={500}
            rows={2}
            placeholder="What would you order again?"
            className={`${field} py-3`}
          />
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <label className={`${outline} cursor-pointer focus-within:outline-2 focus-within:outline-offset-2`}>
            <Icon name="camera" />
            {draft.photo ? 'Replace photo' : 'Add photo (optional)'}
            <input
              className="sr-only"
              type="file"
              accept="image/*"
              disabled={loadingPhoto}
              onChange={e => {
                void addPhoto(e.target.files?.[0])
                e.target.value = ''
              }}
            />
          </label>
          {draft.photo && (
            <button
              type="button"
              className="min-h-11 px-2 text-sm font-bold text-rust"
              onClick={() => setDraft({ ...draft, photo: undefined })}
            >
              Remove photo
            </button>
          )}
        </div>
        {draft.photo && <VisitPhoto src={draft.photo} />}
        {error && (
          <p role="alert" className="text-sm text-rust">
            {error}
          </p>
        )}
        <button className={`${primary} disabled:opacity-70`} type="submit" disabled={loadingPhoto || saving}>
          {loadingPhoto ? 'Preparing photo…' : saving ? 'Saving…' : 'Save visit'}
        </button>
        <p className="text-center text-sm text-muted">Synced across browsers with Supabase.</p>
      </form>
    </dialog>
  )
}

function VisitPhoto({ src }: { src: string }) {
  const [failed, setFailed] = useState(false)
  return failed ? (
    <p className="rounded-xl bg-[#f3e8d9] p-3 text-sm text-muted">Photo unavailable.</p>
  ) : (
    <img className="max-h-64 w-full rounded-xl object-contain" src={src} alt="Photo attached to this visit" onError={() => setFailed(true)} />
  )
}

const iconButton = 'grid size-11 shrink-0 place-items-center rounded-full border border-line bg-paper hover:bg-[#f2e8dd]'

function VisitCard({ visit, edit }: { visit: Visit; edit: (visit: Visit) => void }) {
  return (
    <article className="border-t border-line pt-3">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-[21px] leading-tight font-bold break-words">{visit.restaurant.name}</h3>
          {visit.restaurant.cuisine && <p className="mt-1 text-sm text-muted">{visit.restaurant.cuisine}</p>}
        </div>
        {visit.stars > 0 && (
          <span
            aria-label={`${visit.stars} out of 5 stars`}
            className="flex items-center gap-1 rounded-full bg-[#f3e8d9] px-2 py-1 text-sm font-bold text-rust"
          >
            <Icon name="star" filled className="size-4" />
            {visit.stars}
          </span>
        )}
      </div>
      {visit.note && <p className="mt-3 text-sm break-words text-muted">{visit.note}</p>}
      {visit.photo && (
        <details className="mt-2 text-sm">
          <summary className="min-h-11 cursor-pointer py-3 font-bold text-rust">View photo</summary>
          <VisitPhoto src={visit.photo} />
        </details>
      )}
      <button className="mt-1 min-h-11 rounded-lg pr-3 text-sm font-bold text-rust hover:underline" onClick={() => edit(visit)}>
        {visit.stars ? 'Edit visit' : 'Add rating'}
      </button>
    </article>
  )
}

export default function App() {
  const now = new Date()
  const today = dayKey(now)
  const [visits, setVisits] = useState<Visit[]>([])
  const [selected, setSelected] = useState(today)
  const [month, setMonth] = useState(() => new Date(now.getFullYear(), now.getMonth(), 1))
  const [form, setForm] = useState<Visit | null>(null)
  const [status, setStatus] = useState('')
  const trigger = useRef<HTMLElement | null>(null)
  const dayButton = useRef<HTMLButtonElement | null>(null)
  const daily = visits.filter(v => v.date === selected)
  const monthName = format(month, { month: 'long', year: 'numeric' })
  const offset = (month.getDay() + 6) % 7
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()
  const cells = Math.ceil((days + offset) / 7) * 7
  const pastSelection = selected <= today

  useEffect(() => {
    async function loadVisits() {
      const { data, error } = await supabase
        .from('visits')
        .select('*')
        .order('date', { ascending: false })

        if (error) {
          setStatus(`Could not load visits: ${error.message}`)
          return
        }

      const mapped: Visit[] = (data ?? []).map(row => ({
        id: row.id,
        restaurant: {
          name: row.restaurant_name,
          cuisine: row.cuisine as Cuisines | '',
          stars: row.stars,
        },
        stars: row.stars,
        note: row.note,
        date: row.date,
        photo: row.photo ?? undefined,
      }))
      setVisits(mapped)
    }

    void loadVisits()
  }, [])

  function selectDate(date: string) {
    setSelected(date)
    const d = fromDay(date)
    setMonth(new Date(d.getFullYear(), d.getMonth(), 1))
  }

  function moveMonth(delta: number) {
    const next = new Date(month.getFullYear(), month.getMonth() + delta, 1)
    selectDate(dayKey(next).slice(0, 7) === today.slice(0, 7) ? today : dayKey(next))
  }

  function open(visit?: Visit) {
    trigger.current = document.activeElement as HTMLElement
    setForm(
      visit ?? {
        id: '',
        restaurant: { name: '', cuisine: '', stars: 0 },
        stars: 0,
        note: '',
        date: pastSelection ? selected : today,
      },
    )
  }

  function close() {
    setForm(null)
    requestAnimationFrame(() => {
      if (trigger.current?.isConnected) trigger.current.focus()
      else dayButton.current?.focus()
    })
  }

  async function save(visit: Visit) {
    const id = visit.id || crypto.randomUUID()
    const row = {
      id,
      restaurant_name: visit.restaurant.name,
      cuisine: visit.restaurant.cuisine,
      stars: visit.stars,
      note: visit.note,
      date: visit.date,
      photo: visit.photo ?? null,
    }

    const { error } = await supabase.from('visits').upsert(row)
    if (error) {
      setStatus(`Failed to save visit: ${error.message}`)
      return
    }

    const savedVisit: Visit = { ...visit, id }
    setVisits(prev => [savedVisit, ...prev.filter(v => v.id !== id)])
    selectDate(visit.date)
    setStatus(`Visit saved for ${visit.restaurant.name}.`)
    close()
  }

  return (
    <>
      <header className="border-b border-line bg-paper">
        <div className="mx-auto flex max-w-[1060px] items-center px-4 py-3 sm:px-8">
          <div className="flex min-h-11 items-center gap-2.5">
            <span className="grid size-9 place-items-center rounded-full bg-rust text-white">
              <Icon name="fork" />
            </span>
            <span className="font-display text-[26px] leading-none font-bold tracking-[-.045em]">
              Table Talk<span className="text-rust">.</span>
            </span>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-[1060px] px-4 pt-6 pb-10 sm:px-8 sm:pt-9">
        <h1 className="mb-5 font-display text-[clamp(2rem,5vw,3.25rem)] leading-tight font-bold tracking-[-.045em]">Dining calendar</h1>
        <p role="status" className={status ? 'mb-4 rounded-xl bg-[#efe5d6] px-4 py-3 text-sm' : 'sr-only'}>
          {status}
        </p>
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
          <section
            aria-labelledby="month-heading"
            className="-mx-4 min-w-0 overflow-hidden border-y border-line bg-paper sm:mx-0 sm:rounded-[22px] sm:border"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-4 sm:px-5">
              <h2 id="month-heading" aria-live="polite" className="font-display text-[26px] leading-tight font-bold sm:text-[30px]">
                {monthName}
              </h2>
              <div className="flex items-center gap-1.5">
                <button className={`${outline} px-3`} onClick={() => selectDate(today)}>
                  Today
                </button>
                <button className={iconButton} onClick={() => moveMonth(-1)} aria-label="Previous month">
                  <Icon name="chevron" className="size-4 rotate-90" />
                </button>
                <button className={iconButton} onClick={() => moveMonth(1)} aria-label="Next month">
                  <Icon name="chevron" className="size-4 -rotate-90" />
                </button>
              </div>
            </div>
            <div aria-hidden="true" className="grid grid-cols-7 border-t border-line bg-[#f7efe4] text-center text-sm font-bold text-muted">
              {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(day => (
                <span key={day} className="py-2.5">
                  {day}
                </span>
              ))}
            </div>
            <div className="grid grid-cols-7">
              {Array.from({ length: cells }, (_, i) => {
                const date = new Date(month.getFullYear(), month.getMonth(), i - offset + 1)
                const key = dayKey(date)
                const entries = visits.filter(v => v.date === key)
                const current = key === today
                const active = key === selected
                return (
                  <button
                    key={key}
                    ref={active ? dayButton : undefined}
                    type="button"
                    aria-pressed={active}
                    aria-current={current ? 'date' : undefined}
                    aria-label={`${format(date, { dateStyle: 'full' })}, ${entries.length} ${entries.length === 1 ? 'visit' : 'visits'}`}
                    onClick={() => selectDate(key)}
                    className={`relative flex min-h-12 min-w-0 flex-col items-center gap-1 border-t border-line p-1 text-sm focus-visible:z-10 focus-visible:outline-offset-[-3px] sm:min-h-[74px] sm:items-start sm:px-2 ${i % 7 !== 6 ? 'border-r' : ''} ${active ? 'bg-[#f6e4d7]' : date.getMonth() === month.getMonth() ? 'bg-paper hover:bg-[#f8efe3]' : 'bg-[#f7f1e7] text-muted'}`}
                  >
                    <span
                      className={`grid size-7 shrink-0 place-items-center rounded-full ${active ? 'bg-rust font-bold text-white' : current ? 'border border-rust font-bold text-rust' : ''}`}
                    >
                      {date.getDate()}
                    </span>
                    {entries.length > 0 && (
                      <>
                        <span className="size-1.5 rounded-full bg-rust sm:hidden" />
                        <span className="hidden w-full truncate rounded bg-[#eee0d0] px-1 py-0.5 text-left text-xs font-bold text-rust sm:block">
                          {entries[0].restaurant.name}
                          {entries.length > 1 ? ` +${entries.length - 1}` : ''}
                        </span>
                      </>
                    )}
                  </button>
                )
              })}
            </div>
          </section>
          <aside aria-labelledby="day-heading" className="rounded-2xl border border-line bg-paper p-4 sm:p-5">
            <h2 id="day-heading" aria-live="polite" className="font-display text-2xl leading-tight font-bold">
              {format(fromDay(selected), { weekday: 'long', month: 'short', day: 'numeric' })}
            </h2>
            {daily.length ? (
              <div className="mt-4 grid gap-2">
                {daily.map(visit => (
                  <VisitCard key={visit.id} visit={visit} edit={open} />
                ))}
              </div>
            ) : (
              <p className="mt-2 text-sm text-muted">No visits logged.</p>
            )}
            {pastSelection && (
              <button className={`${primary} mt-4`} onClick={() => open()}>
                <Icon name="plus" className="size-4" /> Add a visit
              </button>
            )}
          </aside>
        </div>
      </main>
      {form && (
        <RatingForm
          initial={form}
          names={[...visits.map(v => v.restaurant), ...restaurants]}
          onClose={close}
          onSave={save}
        />
      )}
    </>
  )
}