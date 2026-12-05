import { describe, expect, it } from 'vitest'
import { composeDigest, telegramSummary } from './digest'

describe('newsletter', () => {
  it('compose à partir des fiches seulement', () => {
    const d = composeDigest([{ name: 'Le Tajine', city: 'El Biar', category: 'Restaurants', intro: 'Cuisine algéroise maison. Terrasse.', slug: 'le-tajine-el-biar' }, { name: 'Café B', city: 'Alger' }], { wilaya: 'Alger', site: 'https://www.mydalil.com' })
    expect(d.title).toBe('Nouvelles adresses sur DALIL — à Alger')
    expect(d.body).toContain('[[carte||Le Tajine|Restaurants, El Biar|Cuisine algéroise maison.|https://www.mydalil.com/adresses/le-tajine-el-biar|]]')
    expect(d.body).not.toContain('Terrasse')
    expect(d.body).toContain('Café B — Alger')
    const t = telegramSummary(d, 'https://www.mydalil.com')
    expect(t.buttons[0].url).toBe('https://www.mydalil.com/annuaire')
    expect(t.text).toContain('Le Tajine — Restaurants, El Biar\nhttps://www.mydalil.com/adresses/le-tajine-el-biar')
  })
})

describe('cartes avec photo', () => {
  it('une fiche devient une carte : photo, titre, liens fiche et itinéraire ; contenu échappé', async () => {
    const { cardLine, renderBody, plainBody } = await import('./digest')
    const line = cardLine({ image: 'https://cdn.example/p.jpg', titre: 'Dr <Ali>', sousTitre: 'Pédiatre, Alger', texte: 'Cabinet | Kouba', url: 'https://www.mydalil.com/adresses/ali', itineraire: 'https://www.google.com/maps/dir/?api=1&destination=x' })
    const html = renderBody(`Bonjour\n\n${line}`)
    expect(html).toContain('<img src="https://cdn.example/p.jpg"')
    expect(html).toContain('Dr &lt;Ali&gt;')
    expect(html).toContain('Voir la fiche')
    expect(html).toContain('Itinéraire')
    expect(plainBody(line)).toBe('Dr <Ali> — Pédiatre, Alger\nhttps://www.mydalil.com/adresses/ali')
  })
  it('lien non https : ignoré', async () => {
    const { renderBody } = await import('./digest')
    expect(renderBody('[[carte|javascript:x|T|||javascript:alert(1)|]]')).not.toContain('javascript')
  })
})
