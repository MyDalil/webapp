import 'server-only'
import { randomUUID } from 'crypto'
import { createLocalReq } from 'payload'
import type { ActionDef } from '@/platform/actions/types'
import { ActionError } from '@/platform/actions/run'
import { payloadFor } from '@/platform/actions/payload'
import { cleanImage } from './images'
import { fetchImage, fromBase64 } from './fetchImage'
import { replaceEverywhere } from './mediaUsage'

type In = { url?: string; base64?: string; alt: string; credit?: string; license?: string; sourceUrl?: string; remplacer?: number; collection?: string; id?: number; champ?: string }

/**
 * Changer une photo par la conversation (8 déc. 2026, god mode, demande de Rad) : la photo arrive par adresse
 * (hôtes autorisés) ou en base64, est contrôlée (signature, 4 Mo, métadonnées retirées), puis
 * remplace une photo partout où elle sert, ou est posée sur un champ photo d'une fiche, ou reste dans la médiathèque.
 */
const changerImage: ActionDef<In> = {
  name: 'changer_image',
  title: 'Changer une photo',
  description:
    'Administrateur : ajoute une photo (url d’une banque libre — Wikimedia, Pexels, Pixabay, Unsplash — ou du stockage DALIL ; sinon base64), avec son texte alternatif. Puis, au choix : remplacer (numéro d’une photo à remplacer partout où elle sert), ou collection + id + champ (champ photo d’une fiche, ex. places / 12 / image). Sans choix : la photo reste dans la médiathèque, son numéro est renvoyé.',
  module: 'platform',
  access: 'admin',
  readOnly: false,
  input: {
    type: 'object',
    required: ['alt'],
    properties: {
      url: { type: 'string', maxLength: 2000 },
      base64: { type: 'string', maxLength: 5_600_000 },
      alt: { type: 'string', minLength: 3, maxLength: 160, description: 'Texte alternatif en français, descriptif.' },
      credit: { type: 'string', maxLength: 200 },
      license: { type: 'string', maxLength: 100 },
      sourceUrl: { type: 'string', maxLength: 2000 },
      remplacer: { type: 'integer', minimum: 1 },
      collection: { type: 'string', enum: ['places', 'practitioners', 'providers', 'classifieds', 'procedures', 'representations', 'events', 'pages', 'reference-data', 'moments', 'packs', 'platforms'] },
      id: { type: 'integer', minimum: 1 },
      champ: { type: 'string', maxLength: 64, pattern: '^[A-Za-z][A-Za-z0-9_]*$' },
    },
  },
  async run(input, ctx) {
    if (!input.url === !input.base64) throw new ActionError('invalid_input', 'Donnez url ou base64 (un seul).')
    const got = input.url ? await fetchImage(input.url) : (() => {
      const b = fromBase64(input.base64 ?? '')
      return b ? { data: b } : { error: 'base64 illisible ou trop lourd (4 Mo maximum).' }
    })()
    if ('error' in got) throw new ActionError('invalid_input', got.error)
    const file = cleanImage(got.data)
    if ('error' in file) throw new ActionError('invalid_input', file.error)
    const { payload, opts } = await payloadFor(ctx)
    const media = (await payload.create({
      collection: 'media',
      data: { alt: input.alt, credit: input.credit, license: input.license, sourceUrl: input.sourceUrl, moderation: 'ok' } as never,
      file: { data: file.data, mimetype: file.mimetype, name: `${randomUUID()}.${file.ext}`, size: file.data.length },
      ...opts,
    })) as unknown as { id: number; url?: string }
    if (input.remplacer) {
      const req = await createLocalReq({ user: opts.user as never, context: opts.context }, payload)
      const r = await replaceEverywhere(req, input.remplacer, media.id)
      return { summary: `Photo n° ${input.remplacer} remplacée par la n° ${media.id} (${r.done.length} fiche(s)${r.failed.length ? `, ${r.failed.length} échec(s)` : ''}).`, photo: media.id, url: media.url, remplacees: r.done, echecs: r.failed }
    }
    if (input.collection || input.id || input.champ) {
      if (!input.collection || !input.id || !input.champ) throw new ActionError('invalid_input', 'Pour poser la photo : collection, id et champ.')
      const fields = ((payload.collections as unknown as Record<string, { config: { flattenedFields?: { name?: string; type?: string }[] } } | undefined>)[input.collection]?.config.flattenedFields ?? [])
      const f = fields.find((x) => x.name === input.champ)
      if (!f || f.type !== 'upload') throw new ActionError('invalid_input', `« ${input.champ} » n’est pas un champ photo de ${input.collection}. Champs photo : ${fields.filter((x) => x.type === 'upload').map((x) => x.name).join(', ') || 'aucun'}.`)
      await payload.update({ collection: input.collection as never, id: input.id, data: { [input.champ]: media.id } as never, ...opts })
      return { summary: `Photo n° ${media.id} posée sur ${input.collection} n° ${input.id} (${input.champ}).`, photo: media.id, url: media.url }
    }
    return { summary: `Photo n° ${media.id} ajoutée à la médiathèque.`, photo: media.id, url: media.url }
  },
}

export const storageActions: ActionDef[] = [changerImage]
