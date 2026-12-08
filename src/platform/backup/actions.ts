import 'server-only'
import type { ActionDef } from '@/platform/actions/types'
import { deleteOldBackups } from './run'

/** Ménage des sauvegardes (8 déc. 2026, demande de Rad) : la liste arrive d’abord sur Telegram, l’effacement suit le clic. */
export const backupActions: ActionDef<{ confirmer?: boolean }>[] = [
  {
    name: 'effacer_vieilles_sauvegardes',
    title: 'Effacer les vieilles sauvegardes',
    description: 'Administrateur, après confirmation : efface les vieux fichiers de sauvegarde (plus de 30 jours, hors 7 copies quotidiennes et 3 mensuelles). La liste est envoyée sur Telegram chaque mois avant tout effacement. Rien d’autre n’est touché.',
    module: 'platform',
    access: 'admin',
    readOnly: false,
    input: { type: 'object', properties: { confirmer: { type: 'boolean' } } },
    async run() {
      const r = await deleteOldBackups()
      return { summary: r.effaces ? `${r.effaces} vieux fichier(s) de sauvegarde effacé(s) (copies du ${r.dossiers.join(', ')}).` : 'Aucun vieux fichier de sauvegarde à effacer.', ...r }
    },
  },
]
