# Campagne « pilot logbook » (préparée le 25 décembre 2026)

Deux campagnes, dans cet ordre : **Apple Search Ads** (App Store), puis **Google Ads** (recherche web).
Rien n'est dépensé tant que le propriétaire n'a pas créé les comptes, fixé le budget et lancé les campagnes.

## Mesure, sans cookie publicitaire

Le site promet « aucun cookie publicitaire ni de mesure d'audience tiers » (page Cookies). On n'ajoute donc
**pas** le tag Google Ads. À la place :

- Les annonces Google pointent vers une page dédiée, hors des résultats de Google (noindex) :
  `https://geardown.app/en/pilot-logbook` (et `/fr/`, `/es/`, `/de/` selon le pays).
- Les visites qui arrivent sur cette page (`site_visits.first_path`) et les clics sur App Store, inscription et
  démo depuis cette page (`site_clicks.path`) sont donc ceux des annonces. Les visites par page se lisent dans l'admin (aperçu) ; les clics par page, par une requête en lecture sur `site_clicks`.
- Les nouveaux essais de la période se comparent aux semaines précédentes.
- Apple Search Ads compte lui-même les téléchargements dans son tableau de bord, sans rien ajouter à l'app.

## 1. Apple Search Ads (ads.apple.com)

- App : Geardown, id 6835045024. Campagne « Search results ».
- Pays de départ : France, Royaume-Uni, Allemagne, Suisse, Belgique, Pays-Bas, Irlande, Espagne. États-Unis ensuite.
- **Groupe « Exact »**, Search Match désactivé, mots-clés en correspondance exacte :
  - pilot logbook, pilot log book, pilot logbook app, flight logbook, logbook pilot, electronic logbook, flight log pilot
  - carnet de vol, carnet de vol pilote (France, Belgique, Suisse)
  - flugbuch, pilot flugbuch (Allemagne, Suisse)
  - libro de vuelo, libro de vuelo piloto (Espagne)
- **Groupe « Découverte »**, Search Match activé, petite enchère : il révèle les recherches qui marchent, à
  ajouter ensuite au groupe Exact.
- Mots-clés négatifs (les deux groupes) : truck, trucker, driver, eld, hours of service, drone, maintenance,
  fishing, dive, boat, car, mileage.
- Noms de concurrents (logten, foreflight, mccpilotlog) : possible, mais à tester à part, plus tard, avec un petit
  budget.
- À regarder chaque semaine : coût par téléchargement, puis nombre d'essais et d'abonnements dans RevenueCat.

## 2. Google Ads (ads.google.com)

- Type : Réseau de recherche uniquement (décocher le Réseau Display et les partenaires).
- URL finale : `https://geardown.app/en/pilot-logbook` (annonces en anglais),
  `https://geardown.app/fr/pilot-logbook` (annonces en français).
- Pays de départ : comme Apple. Langues : anglais, plus français pour France, Belgique, Suisse.
- Stratégie d'enchères : « Maximiser les clics » avec un CPC maximum, tant qu'il n'y a pas de conversions
  mesurées dans Google Ads.

### Mots-clés

Expression (« ») et exact ([ ]) :

- "pilot logbook", [pilot logbook app], [electronic pilot logbook], [digital pilot logbook],
  "pilot logbook app", [easa pilot logbook], [easa logbook app], [pilot log book app], [flight logbook app]
- Français : "carnet de vol électronique", [carnet de vol pilote], [carnet de vol app]

### Mots-clés négatifs

paper, printable, template, pdf template, jeppesen, maintenance, aircraft logbook, engine logbook, drone,
truck, driver, eld, student logbook paper, amazon, cover, binder, excel template.

### Annonce responsive (anglais)

Titres (30 caractères au plus, vérifiés) :

1. Electronic Pilot Logbook
2. Pilot Logbook for Pros
3. EASA & FAA Pilot Logbook
4. Try Geardown Free 30 Days
5. No Card Needed
6. iPhone App + Web Logbook
7. Import Your Old Logbook
8. Export EASA, FAA, CASA PDF
9. Night Time Worked Out
10. Roster Import & FTL Limits
11. Switch From LogTen Easily
12. PIC, SIC, PICUS Kept Apart
13. Your Logbook Stays Yours
14. Built by Pilots
15. From €39.99 a Year

Descriptions (90 caractères au plus, vérifiées) :

1. The electronic pilot logbook for airline and business pilots. iPhone app and web, synced.
2. Import LogTen, ForeFlight, mccPILOTLOG or CSV files and check your totals before saving.
3. PDF export in EASA, UK, FAA and CASA layouts with page totals. 30 days free, no card.
4. Max plan: roster import (iCal, PDF) and EASA ORO.FTL limits worked out from your flights.

Épingler le titre 1 en position 1.

### Annonce responsive (français)

Titres :

1. Carnet de Vol Électronique
2. Carnet de Vol Pilote Pro
3. Carnet de Vol EASA et FAA
4. Essai Gratuit 30 Jours
5. Sans Carte Bancaire
6. App iPhone et Version Web
7. Reprenez Votre Ancien Carnet
8. Export PDF Format EASA
9. Temps de Nuit Calculé
10. Roster et Limites FTL
11. Passez de LogTen Facilement
12. CDB, Copilote, PICUS Séparés
13. Votre Carnet Reste à Vous
14. Conçu par des Pilotes
15. Dès 39,99 € par An

Descriptions :

1. Le carnet de vol électronique des pilotes de ligne et d'affaires. App iPhone et web.
2. Importez LogTen, ForeFlight, mccPILOTLOG ou un CSV et vérifiez vos totaux avant.
3. Export PDF au format EASA, UK, FAA et CASA avec totaux de page. 30 jours gratuits.
4. Formule Max : import du roster (iCal, PDF) et limites EASA ORO.FTL calculées.

### Liens annexes (sitelinks)

- Features : `https://geardown.app/en/features`
- Pricing : `https://geardown.app/en/pricing`
- Geardown vs LogTen Pro : `https://geardown.app/en/vs/logten-pro`
- Import your logbook : `https://geardown.app/en/import`

## Budget et durée du test

Le propriétaire fixe le budget. Un test utile dure 2 à 4 semaines avec un plafond journalier modeste, sur les
mots-clés exacts seulement. Arrêter ou corriger un mot-clé qui coûte sans amener de visite sur
`/pilot-logbook` ni de clic sur l'inscription.

## Bilan à faire

Après 2 semaines : coût total, clics (Google), téléchargements (Apple), visites et clics sur `/pilot-logbook`
(admin), essais et abonnements de la période. En déduire le coût par essai et par abonné.
