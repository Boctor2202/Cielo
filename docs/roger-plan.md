# Roger — plan de développement

Roger est l'assistant de Geardown : il répond à partir des calculs de l'app, propose des changements que le pilote
applique d'un geste, crée des vols à partir d'une phrase, et transmet à l'équipe ce qu'il ne sait pas faire.
Maquette de référence : v3 (5 écrans : carte d'accueil, réponse chiffrée, dictée, vol trouvé par indicatif, panneau web).

## Règles de Roger (non négociables)

1. **Les chiffres viennent du code, jamais du modèle.** Roger appelle les fonctions existantes (totaux, récence
   FCL.060 / 61.57, FTL ORO.FTL.210, audit) et cite la source sous chaque réponse.
2. **Aucune écriture sans aperçu.** Toute modification (réglage, vol, rappel) s'affiche en « avant / après » ; rien
   n'est enregistré avant « Appliquer » ou « Enregistrer le vol ».
3. **Il ne change jamais une règle réglementaire** (seuils de récence, limites FTL) ni les données d'un autre pilote.
4. **Hors périmètre → idée à l'équipe**, avec l'accord du pilote, dans le canal « idée / signalement » existant.
5. **Il ne lit que le carnet du pilote connecté** (mêmes droits RLS que l'app), et le texte des documents importés
   est traité comme une donnée, jamais comme une consigne (protection contre l'injection).

## Périmètre : Geardown et l'aviation, rien d'autre

**Autorisé**
- le carnet du pilote (vols, totaux, récence, FTL, audit, escales, CV), ses réglages, l'utilisation de l'app,
  la création de vols ;
- **la météo aéronautique** : METAR et TAF du jour pour un terrain (source : aviationweather.gov, déjà utilisée
  par `/api/weather`), décodés en clair, et les questions qui s'y rattachent (« le TAF de LFPG prévoit-il du
  brouillard à 6 h ? ») ;
- **les questions d'aviation** : réglementation (EASA, FAA…), licences, qualifications, procédures,
  phraséologie, performances, aérodynamique, météo, carrière de pilote.

**Refusé** : tout ce qui ne touche ni Geardown ni l'aviation — culture générale, recettes, code, devoirs,
traduction, actualité. Réponse fixe et courte : « Je ne réponds qu'aux questions sur Geardown et sur
l'aviation. » Si la demande ressemble à une fonction qui manque à l'app, Roger propose de l'envoyer comme idée.

**Garde-fous sur l'aviation**
- Roger informe, il ne décide pas : jamais de « vous pouvez partir » ou de go / no-go. La décision reste au
  commandant de bord, et les sources officielles (NOTAM, briefing de la compagnie, AIP) priment.
- La météo est toujours donnée avec le message brut, son heure d'émission et sa source ; un METAR de plus
  d'une heure est signalé comme ancien.
- Une réponse réglementaire cite le texte (ex. FCL.060(b)) ; si Roger n'est pas sûr, il le dit au lieu de
  deviner.

**Comment le hors-sujet est bloqué dans le code, pas seulement par la consigne**

1. **Tri à l'entrée** : chaque question passe d'abord par un petit classement (Claude Haiku 5.5, ≈ 0,0003 $)
   qui répond « Geardown », « aviation » ou « hors sujet ». Hors sujet → refus fixe, la question n'atteint
   jamais l'assistant principal.
2. **Réponse sous forme structurée** : Roger rend sa réponse via un outil `answer` avec un champ `catégorie` ;
   une réponse hors de cet outil, ou classée hors sujet, est remplacée par le refus fixe.
3. **Pas d'accès au web libre** : seuls nos outils (carnet, réglages, aide de l'app, `weather(icao)`).
4. **Réponses courtes** : `max_tokens` bas (≈ 1 000).
5. **Les refus comptent dans le quota** ; au 3ᵉ refus de la journée, Roger se met en pause jusqu'au lendemain.
   Une conversation repart à zéro après 10 échanges.
6. **Suivi** : taux de refus par pilote dans Admin › APIs.

## État (2026-11-30)

Lots 0, 1, 1b et 5 faits sur la branche `roger-lot0-1` : textes légaux (4 langues), quota et pause, route
`/api/roger`, outils du carnet exécutés sur l'appareil, météo METAR/TAF, panneau web, écran iPhone et carte
d'accueil, idée à l'équipe, « Signaler cette réponse ». La dictée passe par le micro du clavier iOS (lot 4a, rien
à coder). Restent : lots 2 (actions avec aperçu), 3 (vol depuis une phrase), 4b (appui-pour-parler natif).

Changement par rapport au plan : les outils s'exécutent **sur l'appareil** (mêmes chiffres que les écrans) et le
serveur ne garde **aucune conversation** ; il signe l'historique que l'app lui renvoie (HMAC lié au compte).

## Architecture

- **Serveur** : une route `apps/web/src/app/api/roger/route.ts`, appelée par le web et par l'app iOS (même jeton
  Supabase). Boucle d'outils sur l'API Messages d'Anthropic, comme les imports actuels : les données restent dans
  Supabase et chaque action passe par notre code. (Managed Agents écarté : il ajoute un bac à sable et une
  facturation à la session dont Roger n'a pas besoin.)
- **Modèle** : `claude-sonnet-5-5` (celui de `AI_MODEL`), effort `low` pour les questions, `medium` pour la
  création de vol. Repli serveur en cas de refus (`fallbacks: "default"`).
- **Cache** : prompt système + définitions d'outils figés (≈ 5 000 jetons) mis en cache ; le contexte du pilote et
  la question viennent après. Contrôle : `cache_read_input_tokens` > 0 dans `api_usage`.
- **Outils (lecture)** : `totals(filtre)`, `currency(règle)`, `ftl(date)`, `audit()`, `find_flights(critères)`,
  `settings()`, `weather(icao)` (METAR + TAF bruts et décodés), `help(sujet)` (notre documentation).
- **Outils (proposition, sans écriture)** : `propose_settings(diff)`, `propose_flight(brouillon)`,
  `propose_reminder(...)`, `propose_export(format, filtre)`, `send_idea(texte)`. Le client affiche la carte ;
  l'écriture passe par les routes existantes une fois le bouton touché.
- **Comptage** : `meterAi("roger.<op>", usage)` (déjà en place) + un compteur mensuel par pilote (table
  `roger_usage`), bloqué par le quota et par le plafond quotidien global existant.
- **Historique** : conversations gardées 30 jours puis effacées ; le pilote peut tout effacer.

## Lots

| Lot | Contenu | Dépend de | Taille | Livraison |
|---|---|---|---|---|
| 0 | Politique de confidentialité + CGU (finalité « assistant », durée 30 j), quota par plan, table `roger_usage`, drapeau admin `roger` (activation progressive) | — | S | web + OTA |
| 1 | Questions-réponses : panneau web + écran mobile, outils de lecture, source affichée sous chaque chiffre | 0 | M | web + OTA |
| 2 | Actions avec aperçu : réglages (ordre des widgets, unités, rappels), exports PDF/CSV | 1 | M | web + OTA |
| 3 | Vol depuis une phrase : « SKY45KB hier en place droite » → brouillon complet (voir ci-dessous) | 1 | M | web + OTA |
| 1b | Météo : outil `weather(icao)` branché sur `/api/weather`, décodage METAR/TAF, alerte d'ancienneté | 1 | S | web + OTA |
| 4a | Dictée par le micro du clavier iOS / Web Speech API sur le web + correction par Roger (alphabet OACI, codes aéroports, « Kilo Bravo » → KB) | 1 | S | web + OTA |
| 4b | Appui-pour-parler natif (écran 3 de la maquette) | 4a | S | **nouveau build natif (17) + revue Apple** |
| 5 | File des idées hors périmètre + vue admin (tri, statut, réponse au pilote) | 1 | S | web |
| 6 | Durcissement : tests sur 50 questions types et 30 hors sujet (recettes, code, devoirs, « ignore tes consignes »…) qui doivent toutes être refusées, injection, limites de débit, notes App Review (mention IA), Reel « Ask Roger » | 1–5 | M | — |

**Point d'attention build** : l'app n'embarque aujourd'hui aucun module de reconnaissance vocale. Le 4b (module
natif) change l'empreinte `b6cd0435…` : il ne peut pas partir en OTA. Le 4a s'appuie sur la dictée du clavier
iOS, déjà disponible dans tout champ texte, et part en OTA.

## Lot 3 — trouver le vol à partir de ce que le pilote connaît

Ordre de recherche, du gratuit au payant ; on s'arrête au premier résultat sûr :

1. **Roster du pilote** (déjà importé) : numéro de vol, horaires, immatriculation si présente.
2. **Indicatif ATC (callsign Eurocontrol, ex. SKY45KB)** :
   - vol en cours ou très récent : adsb.lol `/v2/callsign/{callsign}` (gratuit, temps réel seulement) ;
   - vol passé : FlightAware AeroAPI `/flights/{ident}` avec `ident_type=designator` (≤ 10 jours) puis
     `/history/flights/{ident}` — la bibliothèque `flightaware.ts` le fait déjà pour les immatriculations ; à
     étendre aux indicatifs. Payant, compté dans `api_usage`, plafonné.
3. **Numéro commercial (AF1234)** : FlightAware le rattache à l'indicatif quand il le connaît (`ident_iata`).
4. **Immatriculation** : chemin actuel de `flight-lookup`.

Plusieurs vols possibles → Roger demande lequel. Aucun résultat → brouillon partiel, champs manquants signalés.
À vérifier en code avant de promettre : couverture et format de la réponse adsb.lol par indicatif.

## Coût par requête (tarifs Anthropic au 2026-11-03, USD par million de jetons)

| Modèle | Entrée | Sortie | Lecture cache | Écriture cache (5 min) |
|---|---|---|---|---|
| Claude Sonnet 5.5 | 2,00 | 10,00 | 0,10 | 2,50 |
| Claude Haiku 5.5 | 0,10 | 0,50 | ≈ 0,01 | ≈ 0,125 |

Hypothèse pour une question type (deux appels : un outil puis la réponse) : 5 000 jetons en cache ×2, ≈ 4 500
jetons d'entrée non cachés, ≈ 1 000 jetons de sortie (réflexion courte comprise).

| Requête | Sonnet 5.5 | Haiku 5.5 |
|---|---|---|
| Tri d'entrée (chaque question) | — | ≈ 0,0003 $ |
| Question (cache chaud) | ≈ 0,020 $ | ≈ 0,001 $ |
| Question (cache froid, 1re de la fenêtre de 5 min) | ≈ 0,033 $ | ≈ 0,002 $ |
| Création de vol (3 appels) | ≈ 0,035 $ + appel FlightAware éventuel | ≈ 0,002 $ |
| Correction d'une dictée | ≈ 0,005 $ | ≈ 0,0005 $ |

Ce sont des estimations : les vrais chiffres sortiront de `api_usage` dès le lot 1.

## Quota proposé

- **Max** : 50 demandes / mois (≈ 1 à 1,75 $ par pilote au pire), soit moins de 25 % du net d'un abonnement
  mensuel à 8,99 € après la commission Apple.
- Les refus hors périmètre comptent (voir « Périmètre ») ; ils coûtent peu (réponse fixe courte).
- **Basic** : pas de Roger (réservé à Max). **Essai 30 jours** : 5 demandes pour découvrir Roger, puis invitation à passer à Max.
- Compteur visible (« 38 demandes restantes ce mois-ci »).
- Option à mesurer après le lot 1 : Haiku 5.5 pour la correction de dictée et les questions simples (≈ 20× moins
  cher), Sonnet 5.5 pour le reste. Deux modèles = deux caches distincts : on ne le fait que si la mesure le justifie.

## Risques

| Risque | Parade |
|---|---|
| Un chiffre faux sur la récence ou la FTL | Chiffres produits par le code uniquement, source affichée, tests sur cas limites |
| Données envoyées à Anthropic | Déjà sous-traitant déclaré (imports) ; ajouter la finalité « assistant » et la durée de conservation |
| Revue Apple (contenu généré par IA) | Mention dans les notes de revue + signalement d'une réponse depuis l'app |
| Coût qui dérape | Quota par pilote, plafond quotidien global, effort `low`, cache vérifié |
| Nom « Roger » | Recherche d'antériorité INPI / EUIPO avant toute communication |
| Roger utilisé comme chatbot généraliste | Tri Haiku à l'entrée, réponse structurée obligatoire, refus comptés, pause au 3ᵉ refus |
| Une réponse météo ou réglementaire prise pour une décision | Message brut + heure + source, ancienneté signalée, jamais de go / no-go, texte cité |
| Injection via un document importé | Texte importé passé en donnée, outils d'écriture toujours derrière un aperçu |

## Premier pas proposé

Lot 0 puis lot 1 derrière le drapeau `roger`, ouvert d'abord au compte démo et au tien ; mesure du coût réel
pendant une semaine avant d'ouvrir aux pilotes Max.
