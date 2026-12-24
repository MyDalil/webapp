#!/usr/bin/env node
// Le Mac ne reçoit que des numéros et un UUID pour les opérations publiques.
// Le texte privé de l’ordre ne passe ni en argument, ni dans le titre, ni dans le corps GitHub.
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const repo = 'MyDalil/webapp'
const base = 'repos/' + repo
const gh = (args) => execFileSync('gh', ['api', '--hostname', 'github.com', ...args], {
  encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 30000,
})
const positive = (v) => {
  if (!/^[1-9]\d{0,14}$/.test(String(v))) throw new Error('Numéro invalide')
  return Number(v)
}
const lock = (key) => {
  const dir = join(homedir(), '.local', 'state', 'mydalil', 'relais')
  mkdirSync(dir, { recursive: true, mode: 0o700 })
  // Une réponse perdue ne doit jamais provoquer un deuxième envoi.
  writeFileSync(join(dir, key), new Date().toISOString(), { flag: 'wx', mode: 0o600 })
}
export function relay(args, api = gh, reserve = lock) {
  const [action, value, arg] = args
  if (action === 'acteur' && args.length === 1) {
    const profile = JSON.parse(api(['user']))
    const permission = JSON.parse(api([base]))
    if (permission.full_name !== repo || permission.permissions?.push !== true) throw new Error('Accès GitHub insuffisant')
    return { auteur: positive(profile.id) }
  }
  const id = positive(value)
  if (args.length !== 3) throw new Error('Arguments invalides')
  const title = 'Demande DALIL n° ' + id
  if (action === 'ticket') {
    if (!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(arg)) throw new Error('Marqueur invalide')
    const body = `<!-- dalil-dev:v1:${id}:${arg} -->\nConsignes disponibles dans la file de développement DALIL pour les comptes autorisés.`
    reserve('ticket-' + id + '-' + arg)
    const issue = JSON.parse(api([base + '/issues', '--method', 'POST', '-f', 'title=' + title, '-f', 'body=' + body, '-f', 'labels[]=a-coder']))
    const number = positive(issue.number)
    if (issue.html_url !== `https://github.com/${repo}/issues/${number}` || !issue.labels?.some((l) => l.name === 'a-coder')) throw new Error('Ticket non vérifié')
    return { issue: number }
  }
  const issue = positive(arg)
  const branch = 'dalil/dev-' + id
  const body = title + '\nCloses #' + issue
  if (action === 'pr') {
    const previous = JSON.parse(api([base + '/pulls?state=all&base=preview&head=MyDalil%3Adalil%2Fdev-' + id + '&per_page=100']))
    if (!Array.isArray(previous) || previous.length > 1) throw new Error('Vérification manuelle nécessaire')
    const pull = previous[0] ?? (() => {
      reserve('pr-' + id + '-' + issue)
      return JSON.parse(api([base + '/pulls', '--method', 'POST', '-f', 'title=' + title, '-f', 'body=' + body, '-f', 'head=' + branch, '-f', 'base=preview']))
    })()
    const url = `https://github.com/${repo}/pull/${positive(pull.number)}`
    if (pull.html_url !== url || pull.head?.ref !== branch || pull.head?.repo?.full_name !== repo || pull.base?.ref !== 'preview' ||
        pull.base?.repo?.full_name !== repo || pull.state !== 'open' || pull.body?.trim() !== body) throw new Error('Proposition non conforme')
    return { pr: url, rejoue: Boolean(previous.length) }
  }
  throw new Error('Commande inconnue')
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    console.log(JSON.stringify(relay(process.argv.slice(2))))
  } catch {
    // Ne jamais réimprimer les arguments, stdout ou stderr d’une exception de gh.
    console.error('Relais interrompu. Vérifier la session GitHub et le ticket ou la branche avant de reprendre. Aucun renvoi automatique.')
    process.exitCode = 1
  }
}
