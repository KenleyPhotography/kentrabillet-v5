# Kentra Billet V5 — mise à niveau partielle

Sauvegarder le projet et la base avant installation. Les migrations 0001 et 0002 sont requises; ne pas les rejouer si déjà appliquées. Appliquer 0003_accounts.sql dans Supabase SQL Editor. Les anciens événements sans owner_id restent invisibles; attribuer explicitement leur propriétaire après vérification, jamais automatiquement. Désactiver les inscriptions publiques Supabase Auth. Les comptes créés via code sont activés sans vérification de propriété de l'e-mail; ne pas considérer l'e-mail comme vérifié. Le code court doit être remplacé avant ouverture publique.

PowerShell dans le nouveau dossier :

```
npm ci
Copy-Item .dev.vars.example .dev.vars
notepad .dev.vars
npm run check
npm run dev
```

Renseigner les trois valeurs dans .dev.vars (code initial demandé KPMO). Production :

```
npx wrangler secret put SUPABASE_URL
npx wrangler secret put SUPABASE_SERVICE_ROLE_KEY
npx wrangler secret put REGISTRATION_ACCESS_CODE
npx wrangler deploy
npx wrangler tail
```

Les secrets ne sont pas inclus. /api/health indique uniquement la présence des bindings, pas la connectivité DB. Les noms des bindings manquants sont journalisés côté serveur.

Fonctions ajoutées : comptes organisateurs, sessions liées au propriétaire, filtrage des données, génération 1000, vente avec nom client, brouillons sauvegardés en base, PNG transparents, calques image/texte simples, impression navigateur 1–20 par A4. Utiliser le dialogue d'impression pour enregistrer en PDF, échelle 100%. Tester les QR imprimés, particulièrement à 20/page; réduire la quantité si nécessaire. Sélection limitée à la page de stock (100 billets).

Limites : pas de rôles délégués, récupération de mot de passe, vérification e-mail, stockage R2, ZIP, éditeur avancé, 20 modèles, carousel refondu, autosave, dimensions physiques personnalisées ou routes privées HTML distinctes. Dashboard masqué côté UI, API protégées côté serveur. Images stockées en JSON avec limite de requête 6 Mo. Aucun test Supabase/Cloudflare/navigateur réel effectué. Les dépendances ne sont pas disponibles hors ligne; anciens tests D1/admin remplacés par tests de validation adaptés. Ne pas déployer en production sans tests d'isolation et de concurrence sur une base de test.
