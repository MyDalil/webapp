'use client'

import { useEffect, useState } from 'react'
import Link from '@/platform/ui/Link'
import { useLangRouter } from '@/platform/ui/lang'
import { I } from '@/platform/shell/dashboard/icons'
import { Svg } from '@/platform/shell/dashboard/Svg'
import { dbSaved } from '@/platform/shell/dashboard/Shell'
import { shrinkImage } from '@/platform/ui/shrink'
import { sectionDone } from '../../ficheRules'
import type { ProData } from './types'

type D = Record<string, unknown>
type Row = Record<string, unknown>
const SP = 'Horaires d’ouverture exceptionnels'
const LANGS: [string, string][] = [['ar', 'Arabe'], ['kab', 'Tamazight'], ['fr', 'Français'], ['en', 'Anglais']]
const SPEC_KINDS: [string, string][] = [['ramadan', 'Ramadan'], ['feries', 'Jours fériés'], ['evenements', 'Événements spéciaux']]
const GRID_DAYS: [number, string, string][] = [[6, 'Sam', 'Samedi'], [0, 'Dim', 'Dimanche'], [1, 'Lun', 'Lundi'], [2, 'Mar', 'Mardi'], [3, 'Mer', 'Mercredi'], [4, 'Jeu', 'Jeudi'], [5, 'Ven', 'Vendredi']]
const KIND_LABEL: Record<string, string> = Object.fromEntries(SPEC_KINDS)
const arr = (v: unknown) => (Array.isArray(v) ? (v as Row[]) : [])
const str = (v: unknown) => (v == null ? '' : String(v))
const day = (v: unknown) => str(v).slice(0, 10)

/* ——— Champs de la maquette ——— */
function In({ label, value, onChange, type = 'text', area, readOnly, ph }: { label: string; value: unknown; onChange?: (v: string) => void; type?: string; area?: boolean; readOnly?: boolean; ph?: string }) {
  return (
    <label className="db-flbl">
      {label}
      {area ? <textarea className="db-in" value={str(value)} readOnly={readOnly} onChange={(e) => onChange?.(e.target.value)} maxLength={1500} /> : <input className="db-in" type={type} value={str(value)} readOnly={readOnly} placeholder={ph} onChange={(e) => onChange?.(e.target.value)} />}
    </label>
  )
}
function Chips({ label, opts, on, toggle, fixed }: { label: string; opts: [string, string][]; on: string[]; toggle?: (v: string) => void; fixed?: boolean }) {
  return (
    <div className="db-chips">
      <span>{label}</span>
      <span>
        {opts.map(([v, l]) => (
          <button key={v} type="button" className={fixed ? 'fixed' : undefined} aria-pressed={on.includes(v)} disabled={fixed || !toggle} onClick={() => toggle?.(v)}>
            {l}
          </button>
        ))}
      </span>
    </div>
  )
}
function Kv({ items }: { items: [string, string, (() => void)?][] }) {
  if (!items.length) return null
  return (
    <div className="db-kv">
      {items.map(([l, v, rm], i) => (
        <div key={i}>
          <small className="one">{l}</small>
          <b className="one">{v}</b>
          {rm && (
            <button type="button" className="db-kvx" aria-label={`Retirer ${l}`} onClick={rm}>
              <Svg d={I.x} size={10} width={2.6} />
            </button>
          )}
        </div>
      ))}
    </div>
  )
}

/** Grille Matin / Après-midi (heure d’Alger) sur les plages hebdomadaires existantes. */
function Week({ rules, set, mode }: { rules: Row[]; set: (r: Row[]) => void; mode: boolean }) {
  const am = (d: number) => rules.some((r) => Number(r.day) === d && str(r.start) < '12:00')
  const pm = (d: number) => rules.some((r) => Number(r.day) === d && str(r.end) > '13:00')
  const flip = (d: number, half: 'am' | 'pm') => {
    const on = half === 'am' ? am(d) : pm(d)
    if (!on) return set([...rules, { day: String(d), start: half === 'am' ? '09:00' : '14:00', end: half === 'am' ? '12:00' : '17:00', ...(mode ? { mode: 'both' } : {}) }])
    set(
      rules.flatMap((r) => {
        if (Number(r.day) !== d) return [r]
        if (half === 'am' && str(r.start) < '12:00') return str(r.end) > '14:00' ? [{ ...r, start: '14:00' }] : []
        if (half === 'pm' && str(r.end) > '13:00') return str(r.start) < '12:00' ? [{ ...r, end: '12:00' }] : []
        return [r]
      }),
    )
  }
  return (
    <div className="db-chips">
      <span>Heure d’Alger</span>
      <div className="db-week">
        <span />
        <small>Matin</small>
        <small>Après-midi</small>
        {GRID_DAYS.map(([d, s, n]) => [
          <b key={`${s}b`}>{s}</b>,
          <button key={`${s}a`} type="button" aria-pressed={am(d)} aria-label={`${n} matin`} onClick={() => flip(d, 'am')} />,
          <button key={`${s}p`} type="button" aria-pressed={pm(d)} aria-label={`${n} après-midi`} onClick={() => flip(d, 'pm')} />,
        ])}
      </div>
    </div>
  )
}

/** Ma fiche (maquette ProEspace › sections) : liste des sections et éditeur, enregistrés dans la fiche réelle. */
export function Fiche({ data, initialSec }: { data: ProData; initialSec?: string | null }) {
  const router = useLangRouter()
  const k = data.fiche.kind
  const c = data.fiche.collection
  const [doc, setDoc] = useState<D>(data.doc)
  const [tmp, setTmp] = useState<Row>({})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [communes, setCommunes] = useState<{ id: string; name: string }[]>([])
  const [agenda, setAgenda] = useState(false)
  const set = (field: string, v: unknown) => setDoc((d) => ({ ...d, [field]: v }))
  const t = (field: string, v: unknown) => setTmp((x) => ({ ...x, [field]: v }))
  const toggleIn = (field: string, v: string) => {
    const cur = (doc[field] as string[]) ?? []
    set(field, cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v])
  }
  // Après un enregistrement (router.refresh), la fiche relue fait foi : une prestation, un motif ou une absence ajoutés s’affichent.
  useEffect(() => setDoc(data.doc), [data.doc])
  useEffect(() => {
    try {
      setAgenda(localStorage.getItem(`dalil-agenda-${data.fiche.id}`) === '1')
    } catch {}
  }, [data.fiche.id])
  useEffect(() => {
    if (c !== 'providers' || !doc.wilaya) return
    fetch(`/api/communes?wilaya=${str(doc.wilaya)}`)
      .then((r) => r.json())
      .then((d) => setCommunes(d.communes ?? []))
      .catch(() => {})
  }, [c, doc.wilaya])

  const save = async (body: D) => {
    setBusy(true)
    setError('')
    const url = c === 'practitioners' ? '/api/pro/praticien' : c === 'providers' ? '/api/pro/prestataire' : `/api/pro/lieu?id=${data.fiche.id}`
    const r = await fetch(url, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).catch(() => null)
    const d = r ? await r.json().catch(() => ({})) : {}
    setBusy(false)
    if (!r?.ok) return setError(d.error ?? 'Enregistrement impossible.')
    setTmp({})
    dbSaved()
    router.refresh()
  }
  const photo = async (file: File | undefined, role?: 'logo') => {
    if (!file) return
    setError('')
    if (!['image/jpeg', 'image/png'].includes(file.type)) return setError('Format JPG ou PNG.')
    if (file.size < 10 * 1024 || file.size > 5 * 1024 * 1024) return setError('Taille entre 10 Ko et 5 Mo.')
    const bmp = await createImageBitmap(file).catch(() => null)
    if (bmp && (bmp.width < 250 || bmp.height < 250)) return setError('Résolution minimale 250 × 250 px.')
    const blob = file.size > 3.5 * 1024 * 1024 ? await shrinkImage(file, 2000).catch(() => file) : file
    const fd = new FormData()
    fd.append('fiche', data.fiche.key)
    fd.append('file', blob, file.name)
    if (role) fd.append('role', role)
    setBusy(true)
    const r = await fetch('/api/pro/photos', { method: 'POST', body: fd }).catch(() => null)
    const d = r ? await r.json().catch(() => ({})) : {}
    setBusy(false)
    if (!r?.ok) return setError(d.error ?? 'Envoi impossible.')
    dbSaved()
    router.refresh()
  }
  const photoAct = async (method: 'DELETE' | 'PATCH', body: D) => {
    await fetch('/api/pro/photos', { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ fiche: data.fiche.key, ...body }) }).catch(() => null)
    dbSaved()
    router.refresh()
  }
  const upload = async (kind: string, file: File | undefined) => {
    if (!file) return
    const fd = new FormData()
    fd.append('kind', kind)
    fd.append('file', file)
    const r = await fetch('/api/pro/prestataire/pieces', { method: 'POST', body: fd }).catch(() => null)
    if (r?.ok) dbSaved()
    else setError((await r?.json().catch(() => ({})))?.error ?? 'Envoi impossible.')
  }

  const tel = (who: string) => <Chips label="Visibilité" opts={[['x', `Non partagé aux ${who}`]]} on={['x']} fixed />
  const removeAt = (field: string, i: number) => set(field, arr(doc[field]).filter((_, j) => j !== i))
  const specList = <Kv items={arr(doc.specialHours).map((s, i) => [KIND_LABEL[str(s.kind)] ?? SP, `${day(s.from)} – ${day(s.to)}, ${s.closed ? 'Fermé' : [s.open, s.close].filter(Boolean).join(' – ') || 'Ouvert'}`, () => removeAt('specialHours', i)])} />
  const specForm = (
    <>
      {specList}
      <Chips label="Jours" opts={SPEC_KINDS} on={[str(tmp.kind || 'ramadan')]} toggle={(v) => t('kind', v)} />
      <In label="Du" type="date" value={tmp.from} onChange={(v) => t('from', v)} />
      <In label="Au" type="date" value={tmp.to} onChange={(v) => t('to', v)} />
      <Chips label="Horaires" opts={[['open', 'Ouvert'], ['closed', 'Fermé']]} on={[tmp.closed ? 'closed' : 'open']} toggle={(v) => t('closed', v === 'closed')} />
      <In label="De" type="time" value={tmp.open} onChange={(v) => t('open', v)} />
      <In label="À" type="time" value={tmp.close} onChange={(v) => t('close', v)} />
    </>
  )
  const specSave = () => save({ specialHours: [...arr(doc.specialHours), ...(tmp.from && tmp.to ? [{ kind: tmp.kind || 'ramadan', from: tmp.from, to: tmp.to, closed: Boolean(tmp.closed), open: tmp.closed ? '' : tmp.open, close: tmp.closed ? '' : tmp.close }] : [])] })
  const absForm = (
    <>
      <Kv items={arr(doc.closures).map((s, i) => [`${day(s.from)} – ${day(s.to)}`, str(s.note), () => removeAt('closures', i)])} />
      <In label="Du" type="date" value={tmp.from} onChange={(v) => t('from', v)} />
      <In label="Au" type="date" value={tmp.to} onChange={(v) => t('to', v)} />
      <In label="Motif (interne)" value={tmp.note} onChange={(v) => t('note', v)} />
    </>
  )
  const absSave = () => save({ closures: [...arr(doc.closures).map((x) => ({ from: x.from, to: x.to, note: x.note })), ...(tmp.from && tmp.to ? [{ from: tmp.from, to: tmp.to, note: tmp.note }] : [])] })
  const quotaLabel = data.quota.plan === 'gratuit' ? `${data.photos.length} sur ${data.quota.max} photo, formule Gratuit` : `${data.photos.length} photos`
  const photosField = (
    <>
      <div className="db-chips">
        <span style={{ fontWeight: 600, color: 'var(--text)' }}>{quotaLabel}</span>
        <div className="db-photos">
          {data.photos.map((p, i) => (
            <div key={p.id} className={`db-photo${i === 0 ? ' cover' : ''}`} style={{ cursor: 'default' }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.url} alt="" />
              {i === 0 ? <span className="cv">Couverture</span> : <button type="button" className="cv" style={{ border: 0, cursor: 'pointer', opacity: 0.85 }} onClick={() => photoAct('PATCH', { cover: p.id })} aria-label="Photo de couverture">Photo de couverture</button>}
              <button type="button" className="rm" aria-label="Retirer la photo" onClick={() => photoAct('DELETE', { media: p.id })}>
                <Svg d={I.x} size={10} width={2.6} />
              </button>
            </div>
          ))}
          {data.photos.length < data.quota.max && (
            <label className="db-photo add" aria-label="Ajouter une photo">
              <Svg d={I.plus} size={18} />
              <span className="one">Ajouter</span>
              <input type="file" accept="image/jpeg,image/png" hidden disabled={busy} onChange={(e) => photo(e.target.files?.[0])} />
            </label>
          )}
        </div>
      </div>
      <Kv items={[['Format', 'JPG ou PNG'], ['Taille', 'Entre 10 Ko et 5 Mo'], ['Résolution recommandée', '720 × 720 px'], ['Résolution minimale', '250 × 250 px']]} />
    </>
  )
  const onOff = (label: string, field: string, plural: boolean) => (
    <Chips label={label} opts={plural ? [['on', 'Activées'], ['off', 'Désactivées']] : [['on', 'Activée'], ['off', 'Désactivée']]} on={[(c === 'providers' ? doc[field] !== false : Boolean(doc[field])) ? 'on' : 'off']} toggle={(v) => set(field, v === 'on')} />
  )

  type Sec = { key: string; label: string; body: React.ReactNode; cta?: string; onSave?: () => void; href?: string }
  const SANTE: Sec[] = [
    { key: 'info', label: 'Votre fiche', body: <><In label="Nom affiché" value={doc.name} readOnly /><In label="Titre" value={doc.title} onChange={(v) => set('title', v)} /><Chips label="Spécialités" opts={((doc.specialties as string[]) ?? []).map((s, i) => [s, ((doc.specialtyLabels as string[]) ?? [])[i] ?? s])} on={(doc.specialties as string[]) ?? []} fixed /><In label="Ville" value={doc.city} onChange={(v) => set('city', v)} /><In label="Présentation" area value={doc.bio} onChange={(v) => set('bio', v)} /></>, cta: 'Demander une modification', onSave: () => save({ title: doc.title, city: doc.city, bio: doc.bio }) },
    { key: 'cab', label: 'Cabinet', body: <><In label="Nom du cabinet ou de la clinique" value={doc.cabinetName} onChange={(v) => set('cabinetName', v)} /><In label="Adresse" value={doc.address} onChange={(v) => set('address', v)} /><In label="Téléphone du cabinet" type="tel" value={doc.phone} onChange={(v) => set('phone', v)} />{tel('patients')}</>, onSave: () => save({ cabinetName: doc.cabinetName, address: doc.address, phone: doc.phone }) },
    { key: 'dipl', label: 'Diplômes', body: <><Kv items={arr(doc.diplomas).map((x) => [str(x.title), [x.institution, x.year].filter(Boolean).join(', ')])} /><In label="Intitulé" value={tmp.title} onChange={(v) => t('title', v)} /><In label="Établissement" value={tmp.institution} onChange={(v) => t('institution', v)} /><In label="Année" type="number" value={tmp.year} onChange={(v) => t('year', v)} /></>, onSave: () => tmp.title && save({ diplomas: [...arr(doc.diplomas), { title: tmp.title, institution: tmp.institution, year: Number(tmp.year) || undefined }] }) },
    { key: 'consult', label: 'Consultations', body: <><Chips label="Types de consultation" opts={[['cabinet', 'Au cabinet'], ['visio', 'En visio']]} on={(doc.modes as string[]) ?? []} toggle={(v) => toggleIn('modes', v)} /><In label="Tarif" value={doc.fee} onChange={(v) => set('fee', v)} /><In label="Paiement" value={doc.payment} onChange={(v) => set('payment', v)} /><p className="db-note">DALIL n’encaisse rien : le patient paie directement le praticien.</p></>, onSave: () => save({ modes: doc.modes, fee: doc.fee, payment: doc.payment }) },
    { key: 'motifs', label: 'Motifs de consultation', body: <><Kv items={arr(doc.motifs).map((m, i) => [str(m.name), `${str(m.minutes)} min`, () => removeAt('motifs', i)])} /><In label="Motif de consultation" value={tmp.name} onChange={(v) => t('name', v)} /><In label="Durée" type="number" value={tmp.minutes} onChange={(v) => t('minutes', v)} /></>, onSave: () => save({ motifs: [...arr(doc.motifs).map((m) => ({ name: m.name, minutes: m.minutes })), ...(tmp.name ? [{ name: tmp.name, minutes: Number(tmp.minutes) || 30 }] : [])] }) },
    { key: 'consignes', label: 'Consignes', body: <><Kv items={arr(doc.consignes).map((x, i) => [((x.motifs as string[]) ?? []).join(', ') || 'Consigne', str(x.text), () => removeAt('consignes', i)])} /><In label="Consigne" value={tmp.text} onChange={(v) => t('text', v)} /><Chips label="Motifs de consultation" opts={arr(doc.motifs).map((m) => [str(m.name), str(m.name)])} on={(tmp.motifs as string[]) ?? []} toggle={(v) => t('motifs', ((tmp.motifs as string[]) ?? []).includes(v) ? ((tmp.motifs as string[]) ?? []).filter((x) => x !== v) : [...((tmp.motifs as string[]) ?? []), v])} /></>, onSave: () => save({ consignes: [...arr(doc.consignes).map((x) => ({ text: x.text, motifs: x.motifs })), ...(tmp.text ? [{ text: tmp.text, motifs: tmp.motifs ?? [] }] : [])] }) },
    { key: 'delais', label: 'Délais de prise de rendez-vous', body: <><In label="Délai minimum de réservation (h)" type="number" value={doc.minNoticeHours} onChange={(v) => set('minNoticeHours', Number(v))} /><In label="Agenda ouvert sur (jours)" type="number" value={doc.horizonDays} onChange={(v) => set('horizonDays', Number(v))} /><In label="Annulation par le patient jusqu’à (h avant)" type="number" value={doc.cancelNoticeHours} onChange={(v) => set('cancelNoticeHours', Number(v))} /></>, onSave: () => save({ minNoticeHours: doc.minNoticeHours, horizonDays: doc.horizonDays, cancelNoticeHours: doc.cancelNoticeHours }) },
    { key: 'horaires', label: 'Horaires de consultation', body: <Week rules={arr(doc.weekly)} set={(r) => set('weekly', r)} mode />, onSave: () => save({ weekly: arr(doc.weekly).map((r) => ({ day: r.day, start: r.start, end: r.end, mode: r.mode ?? 'both' })) }) },
    { key: 'spec', label: SP, body: specForm, onSave: specSave },
    { key: 'abs', label: 'Absences et congés', body: absForm, onSave: absSave },
    { key: 'lang', label: 'Langues parlées', body: <Chips label="Langues parlées" opts={LANGS} on={(doc.languages as string[]) ?? []} toggle={(v) => toggleIn('languages', v)} />, onSave: () => save({ languages: doc.languages }) },
    { key: 'photos', label: 'Photos', body: photosField },
    { key: 'msg', label: 'Demandes de patients', body: onOff('Demandes de patients', 'acceptsPatientRequests', true), onSave: () => save({ acceptsPatientRequests: Boolean(doc.acceptsPatientRequests) }) },
    {
      key: 'agenda',
      label: 'Agenda',
      body: (
        <div className="db-chips">
          <span>Agenda</span>
          <span>
            {data.agenda &&
              ([['google', 'Google Agenda'], ['apple', 'Apple Calendrier'], ['outlook', 'Outlook']] as const).map(([key, l]) => (
                <a
                  key={key}
                  className="db-btn ghost"
                  style={{ height: 'auto', padding: '5px 11px' }}
                  href={data.agenda![key]}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => {
                    try {
                      localStorage.setItem(`dalil-agenda-${data.fiche.id}`, '1')
                    } catch {}
                    setAgenda(true)
                  }}
                >
                  {l}
                </a>
              ))}
          </span>
        </div>
      ),
    },
  ]
  const SERVICES: Sec[] = [
    { key: 'info', label: 'Votre fiche', body: <><In label="Nom affiché" value={doc.displayName} readOnly /><In label="Présentation" area value={doc.bio} onChange={(v) => set('bio', v)} /><In label="Années d’expérience" type="number" value={doc.experienceYears} onChange={(v) => set('experienceYears', Number(v))} /><Chips label="Clientèle acceptée" opts={[['all', 'Tout le monde'], ['women', 'Réservé aux clientes'], ['men', 'Réservé aux clients']]} on={[str(doc.clientele || 'all')]} toggle={(v) => set('clientele', v)} /><Chips label="Langues parlées" opts={LANGS} on={(doc.languages as string[]) ?? []} toggle={(v) => toggleIn('languages', v)} /></>, onSave: () => save({ bio: doc.bio, experienceYears: doc.experienceYears, clientele: doc.clientele, languages: doc.languages }) },
    {
      key: 'presta',
      label: 'Prestations',
      body: (
        <>
          {arr(doc.offers).map((o, i) => (
            <In key={i} label={data.activities.find((a) => a.value === o.activity)?.label ?? str(o.activity)} type="number" ph="Prix à convenir" value={o.price} onChange={(v) => set('offers', arr(doc.offers).map((x, j) => (j === i ? { ...x, price: v === '' ? null : Number(v) } : x)))} />
          ))}
          <Chips label="Tarif" opts={[['flat', 'Forfait'], ['hour', 'À l’heure']]} on={[str(arr(doc.offers)[0]?.pricing || 'hour')]} toggle={(v) => set('offers', arr(doc.offers).map((x) => ({ ...x, pricing: v })))} />
          <In label="Moyens de paiement acceptés" value={doc.payment} onChange={(v) => set('payment', v)} />
          {/* Ajouter une prestation : mêmes champs et mêmes règles que le parcours d’inscription (collection providers, saveMyProvider). */}
          <div className="db-chips">
            <span style={{ fontWeight: 600, color: 'var(--text)' }}>Ajouter une prestation</span>
          </div>
          <label className="db-flbl">
            Activité
            <select className="db-in" value={str(tmp.activity)} onChange={(e) => t('activity', e.target.value)}>
              <option value="">Activité…</option>
              {data.activityGroups.map((g) => (
                <optgroup key={g.label} label={g.label}>
                  {g.items
                    .filter(([v]) => !arr(doc.offers).some((o) => o.activity === v))
                    .map(([v, l]) => (
                      <option key={v} value={v}>
                        {l}
                      </option>
                    ))}
                </optgroup>
              ))}
            </select>
          </label>
          {Boolean(tmp.activity) && (
            <>
              <Chips label="Tarif" opts={[['hour', 'À l’heure'], ['flat', 'Forfait']]} on={[str(tmp.pricing || 'hour')]} toggle={(v) => t('pricing', v)} />
              <In label="Prix (DA)" type="number" ph="Prix à convenir" value={tmp.price} onChange={(v) => t('price', v)} />
              {tmp.pricing === 'flat' && (
                <>
                  <In label="Unité du forfait" value={tmp.unit} onChange={(v) => t('unit', v)} />
                  <In label="Durée indicative (h)" type="number" value={tmp.hours ?? 2} onChange={(v) => t('hours', v)} />
                </>
              )}
              {data.sensitive.includes(str(tmp.activity)) && !doc.backgroundCheckedAt && <p className="db-note">Garde d’enfants, aide à domicile et cours : un extrait de casier judiciaire (bulletin n° 3) de moins de 3 mois sera demandé avant publication.</p>}
            </>
          )}
        </>
      ),
      cta: 'Enregistrer mes prestations',
      onSave: () => {
        const added = tmp.activity ? [{ activity: tmp.activity, pricing: tmp.pricing === 'flat' ? 'flat' : 'hour', price: tmp.price === '' || tmp.price == null ? null : Number(tmp.price), ...(tmp.pricing === 'flat' ? { unit: str(tmp.unit) || null, hours: Number(tmp.hours ?? 2) || 2 } : {}) }] : []
        return save({ offers: [...arr(doc.offers).map((o) => ({ activity: o.activity, pricing: o.pricing, price: o.price, unit: o.unit, hours: o.hours })), ...added], payment: doc.payment })
      },
    },
    {
      key: 'zone',
      label: 'Zone',
      body: (
        <>
          <label className="db-flbl">
            Wilaya
            <select className="db-in" value={str(doc.wilaya)} onChange={(e) => set('wilaya', e.target.value)}>
              {data.wilayas.map((w) => (
                <option key={w.code} value={String(w.code)}>
                  {w.name}
                </option>
              ))}
            </select>
          </label>
          <label className="db-flbl">
            Commune de base
            <select className="db-in" value={str(doc.baseCommune)} onChange={(e) => set('baseCommune', e.target.value)}>
              <option value="" />
              {communes.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
            </select>
          </label>
          <Chips label="Communes desservies" opts={[['whole', 'Intervient dans toute la wilaya']]} on={doc.wholeWilaya ? ['whole'] : []} toggle={() => set('wholeWilaya', !doc.wholeWilaya)} />
          {!doc.wholeWilaya && <Chips label="Communes desservies" opts={communes.map((x) => [x.id, x.name])} on={(doc.communes as string[]) ?? []} toggle={(v) => toggleIn('communes', v)} />}
        </>
      ),
      cta: 'Enregistrer ma zone',
      onSave: () => save({ wilaya: doc.wilaya, baseCommune: doc.baseCommune, wholeWilaya: Boolean(doc.wholeWilaya), communes: doc.communes ?? [] }),
    },
    { key: 'dispo', label: 'Disponibilités', body: <Week rules={arr(doc.weekly)} set={(r) => set('weekly', r)} mode={false} />, cta: 'Enregistrer mes disponibilités', onSave: () => save({ weekly: arr(doc.weekly).map((r) => ({ day: r.day, start: r.start, end: r.end })) }) },
    { key: 'spec', label: SP, body: specForm, onSave: specSave },
    { key: 'closures', label: 'Absences et congés', body: absForm, onSave: absSave },
    { key: 'delais', label: 'Délais', body: <><In label="Délai minimum avant une mission (h)" type="number" value={doc.minNoticeHours} onChange={(v) => set('minNoticeHours', Number(v))} /><In label="Demandes ouvertes sur (jours)" type="number" value={doc.horizonDays} onChange={(v) => set('horizonDays', Number(v))} /><In label="Annulation gratuite jusqu’à (h avant)" type="number" value={doc.cancelNoticeHours} onChange={(v) => set('cancelNoticeHours', Number(v))} /></>, onSave: () => save({ minNoticeHours: doc.minNoticeHours, horizonDays: doc.horizonDays, cancelNoticeHours: doc.cancelNoticeHours }) },
    { key: 'photos', label: 'Photos', body: photosField },
    { key: 'msg', label: 'Messagerie', body: onOff('Messagerie', 'messagingEnabled', false), onSave: () => save({ messagingEnabled: doc.messagingEnabled !== false }) },
    {
      key: 'verif',
      label: 'Vérifications',
      body: (
        <>
          <label className="db-flbl">
            Pièce d’identité
            <input className="db-in" type="file" accept="image/jpeg,image/png,application/pdf" style={{ paddingTop: 8 }} onChange={(e) => upload('identity', e.target.files?.[0])} />
          </label>
          <Chips label="Statut légal déclaré" opts={[['auto-entrepreneur', 'Auto-entrepreneur (carte ANAE)'], ['registre-commerce', 'Registre de commerce']]} on={[str(doc.legalForm)]} toggle={(v) => set('legalForm', v)} />
          <In label="Numéro déclaré" value={doc.legalNumber} onChange={(v) => set('legalNumber', v)} />
          <label className="db-flbl">
            Casier judiciaire (bulletin n° 3)
            <input className="db-in" type="file" accept="image/jpeg,image/png,application/pdf" style={{ paddingTop: 8 }} onChange={(e) => upload('background', e.target.files?.[0])} />
          </label>
        </>
      ),
      cta: 'Envoyer ma fiche pour vérification',
      onSave: () => save({ legalForm: doc.legalForm, legalNumber: doc.legalNumber }),
    },
  ]
  const LIEU: Sec[] = [
    {
      key: 'info',
      label: 'Informations',
      body: (
        <>
          <In label="Nom" value={doc.name} readOnly />
          <In label="Nom en arabe" value={doc.nameAr} onChange={(v) => set('nameAr', v)} />
          <In label="Nom en anglais" value={doc.nameEn} onChange={(v) => set('nameEn', v)} />
          <In label="Catégorie" value={doc.category} readOnly />
          <label className="db-flbl">
            Logo
            <input className="db-in" type="file" accept="image/jpeg,image/png" style={{ paddingTop: 8 }} onChange={(e) => photo(e.target.files?.[0], 'logo')} />
          </label>
          <In label="Présentation" area value={doc.intro} onChange={(v) => set('intro', v)} />
        </>
      ),
      onSave: () => save({ nameAr: doc.nameAr, nameEn: doc.nameEn, intro: doc.intro }),
    },
    { key: 'coord', label: 'Coordonnées', body: <><In label="Adresse complète" value={doc.address} onChange={(v) => set('address', v)} /><In label="Téléphone" type="tel" value={doc.phone} onChange={(v) => set('phone', v)} />{tel('clients')}<In label="Email" type="email" value={doc.email} onChange={(v) => set('email', v)} /><In label="Site web" value={doc.website} onChange={(v) => set('website', v)} /><In label="Instagram" value={doc.instagram} onChange={(v) => set('instagram', v)} /><In label="Facebook" value={doc.facebook} onChange={(v) => set('facebook', v)} /></>, onSave: () => save({ address: doc.address, phone: doc.phone, email: doc.email, website: doc.website, instagram: doc.instagram, facebook: doc.facebook }) },
    { key: 'horaires', label: 'Horaires', body: <><Kv items={arr(doc.hours).map((h, i) => [str(h.days), str(h.time), () => removeAt('hours', i)])} /><In label="Jours" value={tmp.days} onChange={(v) => t('days', v)} /><In label="Heures" value={tmp.time} onChange={(v) => t('time', v)} /></>, cta: 'Enregistrer mes horaires', onSave: () => save({ hours: [...arr(doc.hours).map((h) => ({ days: h.days, time: h.time })), ...(tmp.days && tmp.time ? [{ days: tmp.days, time: tmp.time }] : [])] }) },
    { key: 'spec', label: SP, body: specForm, onSave: specSave },
    { key: 'lang', label: 'Langues parlées sur place', body: <Chips label="Langues parlées sur place" opts={LANGS} on={(doc.languages as string[]) ?? []} toggle={(v) => toggleIn('languages', v)} />, onSave: () => save({ languages: doc.languages }) },
    { key: 'msg', label: 'Messagerie', body: onOff('Messagerie', 'messagingEnabled', false), onSave: () => save({ messagingEnabled: Boolean(doc.messagingEnabled) }) },
    { key: 'photos', label: 'Photos', body: photosField },
    { key: 'claim', label: 'Revendication', body: <Kv items={[['Statut', 'Acceptée']]} />, cta: 'Voir ma page', href: data.fiche.path },
  ]
  const SECS = k === 'sante' ? SANTE : k === 'services' ? SERVICES : LIEU
  const [sec, setSec] = useState(SECS.find((x) => x.key === initialSec)?.key ?? SECS[0].key)
  const [open, setOpen] = useState(Boolean(initialSec))
  const cur = SECS.find((x) => x.key === sec) ?? SECS[0]
  const todos = data.todos.map((x) => (x.key === 'agenda' ? { ...x, done: agenda } : x))

  return (
    <div className="db-split">
      <section className={`db-card db-seclist${open ? ' db-hidecompact' : ''}`}>
        {SECS.map((x) => {
          const done = sectionDone(todos, x.key)
          return (
            <button
              key={x.key}
              className="db-sitem"
              type="button"
              aria-current={x.key === sec ? 'true' : undefined}
              onClick={() => {
                setSec(x.key)
                setOpen(true)
                setTmp({})
                setError('')
              }}
            >
              <span className={`db-check${done ? ' on' : ''}`}>{done && <Svg d={I.check} size={10} stroke="#fff" width={3.4} />}</span>
              <span>
                <b className="one">{x.label}</b>
                <small className="one">{done ? 'Complet' : 'À compléter'}</small>
              </span>
              <Svg d={I.chev} size={14} width={2} />
            </button>
          )
        })}
      </section>
      <section className={`db-card db-editor${open ? '' : ' db-hidecompact'}`} style={{ ['--fc' as string]: KIND_COLOR[k], ['--ft' as string]: KIND_TINT[k] }}>
        {open && (
          <button className="db-back rb db-onlycompact" type="button" style={{ height: 34, fontSize: 12 }} onClick={() => setOpen(false)}>
            <Svg d={I.back} size={14} width={2} />
            Ma fiche
          </button>
        )}
        <h2>{cur.label}</h2>
        {cur.body}
        {error && <p className="auth-msg error" role="alert">{error}</p>}
        {(cur.onSave || cur.href) && (
          <div className="db-foot">
            <small />
            {cur.href ? (
              <Link className="db-btn" href={cur.href}>
                {cur.cta}
              </Link>
            ) : (
              <button className="db-btn" type="button" disabled={busy} onClick={cur.onSave}>
                {cur.cta ?? 'Enregistrer'}
              </button>
            )}
          </div>
        )}
      </section>
    </div>
  )
}

export const KIND_COLOR = { sante: '#2F6BFF', services: '#7C3AED', lieu: '#EA580C' } as const
export const KIND_TINT = { sante: 'var(--sante)', services: 'var(--services)', lieu: 'var(--decouvrir)' } as const
