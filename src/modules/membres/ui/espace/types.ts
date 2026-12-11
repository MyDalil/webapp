import type { RubricKey, Tone } from '@/platform/shell/dashboard/icons'
import type { DashText } from '@/platform/shell/dashboard/textCore'
import type { Espace } from '../../espace'

/** Données sérialisées du tableau de bord particulier (préparées côté serveur, page /mon-compte/*). */
export type Fact = { label: string; value: string }
export type Action = { label: string; kind: 'p' | 'd' | 'g'; href?: string; post?: { url: string; body?: Record<string, unknown>; confirm?: string } }
export type Thread = { sys: string[]; get?: string; post?: string; key?: 'body' | 'text'; compose?: string }
export type Item = {
  id: string
  group: string
  title: string
  sub: string
  status: string
  tone: Tone
  tag?: string
  day?: string
  num?: string
  steps: number
  facts: Fact[]
  brief?: string[]
  waitlist?: { url: string; on: boolean } | null
  thread?: Thread | null
  actions: Action[]
  date: string
}
export type Fav = { id: number; key: string; type: string; name: string; meta: string; rubric: RubricKey; href: string; second?: { label: string; href: string } }
export type MsgRow = { who: string; text: string; at: string; unread: boolean; rubric: RubricKey; href: string }
export type Place = { name: string; meta: string; rubric: RubricKey; href: string }
export type Base = {
  firstName: string
  lastName: string
  initial: string
  photo: string | null
  email: string
  phone: string
  verified: boolean
  pro: boolean
  wilaya: { code: number | null; name: string }
  wilayas: { code: number; name: string }[]
  interest: string
  espace: Espace
  badges: { rdv: number; dem: number; ann: number }
  unread: number
  messagesHref: string
  /** Libellés traduits de la page (vide en français). */
  text: DashText
}
export type Home = {
  next: { day: string; num: string; text: string; href: string } | null
  cards: ({ rubric: RubricKey; href: string; date: string; title: string; sub: string; status: string; tone: Tone; tag?: string; steps: number } | { rubric: RubricKey; href: string; empty: string })[]
  events: { date: string; kind: 'c' | 'i' }[]
  messages: MsgRow[]
  near: Place[]
  today: string
}
export type ListPage = { page: 'rdv' | 'dem' | 'ann'; items: Item[] }
/** Mes listes : `favs` = identifiants des favoris rangés dans la liste. */
export type FavList = { id: number; name: string; favs: number[] }
export type FavPage = { favs: Fav[]; lists: FavList[] }
