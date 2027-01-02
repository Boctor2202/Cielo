import type { Locale } from "@/lib/seo";
import { SITE } from "@/config/site";

/** Legal pages: notice, privacy policy, terms and cookies, in French, English, Spanish and German (the French version prevails). */
type Doc = { title: string; sections: { h: string; p: string[] }[] };
type Key = "notice" | "privacy" | "terms" | "cookies";

const c = SITE.company;
const P = SITE.pricing;
const eur = (n: number | undefined, locale: Locale) => (n === undefined ? "" : locale === "en" ? `€${n.toFixed(2)}` : `${n.toFixed(2).replace(".", ",")} €`);
export const LEGAL_UPDATED = "2026-12-29";

export const LEGAL: Record<Locale, Record<Key, Doc>> = {
  fr: {
    notice: {
      title: "Mentions légales",
      sections: [
        { h: "Éditeur", p: [`${c.legalName}, ${c.address}. ${c.registration}.`, `Directeur de la publication : ${c.publisher}.`, `Contact : ${SITE.contactEmail}.`] },
        { h: "Hébergement", p: [`Site et fonctions serveur : ${c.host}.`, `Base de données du carnet et documents joints : ${c.dataHost}.`] },
        { h: "Propriété intellectuelle", p: ["Le nom Geardown, le logo, les textes, interfaces et le code sont la propriété de l'éditeur. Toute reproduction sans autorisation est interdite."] },
        { h: "Données aéronautiques", p: ["La base d'aérodromes provient d'OurAirports (domaine public). Les désignateurs de types d'aéronefs suivent le Doc 8643 de l'OACI. La liste des compagnies aériennes provient d'OpenFlights (openflights.org), sous licence Open Database License (ODbL)."] },
      ],
    },
    privacy: {
      title: "Politique de confidentialité (RGPD)",
      sections: [
        { h: "Responsable du traitement", p: [`${c.legalName}, ${c.address}. Contact : ${SITE.contactEmail}.`] },
        { h: "Données traitées", p: ["Données de compte : adresse e-mail, nom, mode de connexion (e-mail, Apple, Google).", "Données de carnet de vol : vols, appareils, licences et qualifications, aptitude médicale (classe, dates, codes de limitation), roster, escales, signatures, documents joints que vous ajoutez.", "Recommandations d'adresses d'escale : les autres membres n'en voient que le nombre par adresse (à partir de 2), jamais qui les a faites.", "Données techniques : journaux de connexion et de synchronisation, nécessaires à la sécurité du service.", "Suivi des imports : l'étape atteinte (page ouverte, document choisi, lu, importé ou erreur), le type de fichier, un code d'erreur, l'appareil (app ou site) et la date, conservés 90 jours. Ni le document, ni son nom, ni vos vols n'y figurent.", "Lecture automatique d'un PDF : les vols lus sont gardés 30 jours au plus, pour ne pas relire le même document deux fois ; le PDF lui-même n'est pas conservé."] },
        { h: "Finalités et bases légales", p: ["Fournir le carnet de vol et sa synchronisation (exécution du contrat).", "Envoyer les alertes d'échéance que vous avez activées (exécution du contrat).", "Facturer les abonnements (obligation légale et exécution du contrat).", "Sécuriser le service (intérêt légitime).", "Repérer les imports qui échouent, pour les corriger et aider les pilotes concernés (intérêt légitime ; vous pouvez vous y opposer en nous écrivant).", "Compter les visiteurs du site par jour, sans cookie (intérêt légitime ; voir la page Cookies).", "Lire, à votre demande, une licence ou un certificat médical pour remplir vos documents (votre consentement ; pour les données de santé, votre consentement explicite, article 9.2.a du RGPD)."] },
        {
          h: "Données de santé",
          p: [
            "De votre certificat médical, Geardown n'enregistre que sa classe, ses dates, l'AeMC ou le médecin examinateur et, si vous les indiquez, ses codes de limitation (VDL, VML…). N'ajoutez pas de document médical détaillé : si vous le faites, il est stocké de façon privée et n'est accessible qu'à vous.",
            "Lecture d'un document (offre Max) : si vous choisissez « Lire un document », la photo ou le PDF de votre licence ou de votre certificat médical est envoyé à Anthropic, qui le lit pour Geardown. Cet envoi n'a lieu qu'avec votre consentement explicite, donné en cochant une case avant l'envoi. Geardown ne conserve ni la photo ni le PDF, ni aucune autre donnée qu'il contient (adresse, date de naissance, autres informations de santé) : seulement les fiches que vous vérifiez puis enregistrez.",
            "Anthropic n'utilise pas ces contenus pour entraîner ses modèles et les supprime dans les 30 jours, sauf s'il doit les conserver plus longtemps pour faire respecter sa politique d'utilisation ou pour se conformer à la loi.",
            "Vous pouvez retirer votre consentement à tout moment en décochant la case : aucun document n'est plus envoyé. Le retrait ne remet pas en cause les lectures déjà faites. Les fiches enregistrées se modifient et se suppriment depuis la page Documents.",
          ],
        },
        {
          h: "Assistant Roger",
          p: [
            "Roger répond à vos questions sur votre carnet, sur Geardown et sur l'aviation, y compris la météo aéronautique (METAR, TAF). Quand vous lui posez une question, le texte de la question et les extraits de votre carnet nécessaires pour y répondre (totaux, vols concernés, échéances) sont envoyés à Anthropic, qui rédige la réponse pour Geardown. Les calculs eux-mêmes sont faits par Geardown, sur votre appareil. Pour la météo, seul le code OACI du terrain est envoyé à aviationweather.gov (service météo américain).",
            "Voix : la dictée transforme votre question parlée en texte avec la reconnaissance vocale d'Apple sur iPhone (sur l'appareil quand il le permet, sinon par les serveurs d'Apple) ou avec celle de votre navigateur sur le site (Chrome, par exemple, l'envoie à Google). « Hey Roger », si vous l'activez, n'écoute le micro que lorsque Geardown est ouvert à l'écran (iOS affiche alors un point orange), avec la même reconnaissance d'Apple ; seuls les mots qui suivent « Hey Roger » deviennent une question. Avec Siri, Apple traite la phrase prononcée puis ouvre Geardown avec votre question. Geardown ne garde aucun enregistrement audio. La lecture à voix haute utilise les voix de votre appareil ; la voix et le débit choisis restent sur l'appareil.",
            "Geardown ne conserve pas vos conversations : elles restent sur votre appareil et s'effacent quand vous les fermez. Nous ne gardons qu'un compteur mensuel de questions par compte, pour appliquer le quota de votre offre et éviter les abus. Anthropic n'utilise pas ces contenus pour entraîner ses modèles et les supprime dans les 30 jours (sauf contrôle du respect de sa politique d'utilisation ou obligation légale).",
            "Base légale : exécution du contrat (fonction que vous utilisez à votre demande). N'utilisez pas Roger si vous ne souhaitez pas que ces extraits soient transmis : le reste de l'app fonctionne sans lui.",
          ],
        },
        {
          h: "Destinataires et sous-traitants",
          p: [
            "Base de données et documents : Supabase, serveurs à Londres (Royaume-Uni).",
            "Site et fonctions serveur : Vercel (États-Unis).",
            "Paiement : Stripe (abonnements web) ; Apple et RevenueCat (abonnements dans l'app iPhone).",
            "E-mails (connexion, alertes d'échéance, rappels de fin d'essai) : Resend (États-Unis).",
            "Lecture automatique des documents que vous importez (photos de carnet, relevés PDF, licence, certificat médical) rédaction de lettres de motivation et réponses de l'assistant Roger, à votre demande : Anthropic (États-Unis), comme sous-traitant. Ces contenus ne servent pas à entraîner ses modèles et sont supprimés par Anthropic dans les 30 jours (sauf contrôle du respect de sa politique d'utilisation ou obligation légale).",
            "Remplissage d'un vol depuis l'ADS-B : seuls l'immatriculation et la date sont envoyés à FlightAware.",
            "Recherche d'un vol en cours à partir de son indicatif d'appel, avec Roger : seul l'indicatif est envoyé à adsb.lol (données ADS-B ouvertes).",
            "Aucune donnée n'est vendue ni utilisée à des fins publicitaires.",
          ],
        },
        { h: "Transferts hors de l'Union européenne", p: ["Le Royaume-Uni bénéficie d'une décision d'adéquation de la Commission européenne. Les transferts vers les États-Unis sont encadrés par les garanties prévues par le RGPD (Data Privacy Framework ou clauses contractuelles types de la Commission européenne). Pour Anthropic, ce sont les clauses contractuelles types, intégrées à son avenant relatif au traitement des données."] },
        { h: "Durée de conservation", p: ["Vos données sont conservées tant que votre compte est actif. Elles sont supprimées dans les 30 jours suivant la suppression du compte, sauf obligations légales (facturation : 10 ans).", "Pour qu'un même utilisateur ne bénéficie qu'une fois de l'essai gratuit, nous conservons une empreinte chiffrée et irréversible de l'adresse e-mail (et non l'adresse elle-même) avec la date de début de l'essai, y compris après la suppression du compte, pendant 3 ans au plus. Base légale : notre intérêt légitime à prévenir les abus de l'offre d'essai."] },
        { h: "Vos droits", p: ["Accès, rectification, effacement, limitation, opposition et portabilité. Depuis Paramètres › Mes données, vous pouvez télécharger l'intégralité de vos données (JSON) et supprimer votre compte. Vous pouvez aussi nous écrire et saisir la CNIL (cnil.fr)."] },
        { h: "Sécurité", p: ["Chiffrement en transit (TLS), cloisonnement des données par compte (Row Level Security), stockage privé des documents, sauvegardes automatiques."] },
      ],
    },
    terms: {
      title: "Conditions générales d'utilisation et de vente",
      sections: [
        { h: "Objet", p: ["Les présentes CGU encadrent l'utilisation du site et des applications Geardown, carnet de vol électronique pour pilotes."] },
        { h: "Compte", p: ["Vous êtes responsable de la confidentialité de vos moyens de connexion et de l'exactitude des informations saisies."] },
        { h: "Responsabilité du pilote", p: ["Geardown est un outil d'aide. Les calculs (temps de nuit, expérience récente, FTL, échéances) sont fournis à titre indicatif. Le pilote demeure seul responsable de la tenue de son carnet de vol et du respect de la réglementation (Part-FCL, ORO.FTL, manuel d'exploitation)."] },
        { h: "Assistant Roger", p: ["Roger est un assistant rédigé par intelligence artificielle. Ses réponses, y compris sur la météo (METAR, TAF) et la réglementation, sont fournies à titre d'information et peuvent contenir des erreurs : elles ne remplacent ni les sources officielles (AIP, NOTAM, briefing de l'exploitant, textes réglementaires) ni la décision du commandant de bord. Roger ne répond qu'aux questions liées à Geardown et à l'aviation.", "Roger est inclus dans l'offre Max, et dans l'essai gratuit avec un nombre de questions réduit ; il n'est pas inclus dans l'offre Basic. Le nombre de questions est limité chaque mois ; le compteur est affiché dans l'app. Un usage détourné (questions sans rapport, tentatives de contourner ses règles) peut entraîner la suspension de l'assistant pour le compte concerné.", "Siri et « Hey Roger » sont des raccourcis pour ouvrir Roger : ils dépendent des services d'Apple, et la reconnaissance vocale peut mal comprendre une question ; vérifiez la question affichée avant de vous fier à la réponse. Roger ne modifie jamais votre carnet ni vos réglages sans votre validation (bouton Appliquer, ou enregistrement du vol qu'il a préparé)."] },
        { h: "Offres et prix", p: [`Basic : ${eur(P.basic.monthly, "fr")} par mois ou ${eur(P.basic.yearly, "fr")} par an. Max : ${eur(P.premium.monthly, "fr")} par mois ou ${eur(P.premium.yearly, "fr")} par an. Prix TTC, en euros, pour les nouveaux abonnés. Le contenu de chaque offre est décrit sur la page Tarifs.`, "Un changement de prix ne s'applique jamais à une période déjà payée. Il vous est annoncé au moins 30 jours avant votre prochain renouvellement, et vous pouvez résilier avant. Les premiers abonnés bénéficiant du prix fondateur gardent leur prix tant qu'ils restent abonnés sans interruption."] },
        { h: "Essai gratuit", p: [`Chaque nouveau compte bénéficie de ${P.trialDays} jours d'essai, sans carte bancaire. Rien n'est prélevé à la fin de l'essai : pour continuer à saisir des vols, vous choisissez une offre. Sans abonnement, vos données restent consultables et exportables.`] },
        { h: "Souscription et paiement sur le site", p: ["Le paiement est traité par Stripe. L'abonnement commence à la confirmation du paiement et se renouvelle automatiquement à la fin de chaque période (mois ou année), au prix en vigueur pour vous. Une facture est disponible pour chaque paiement."] },
        { h: "Résiliation", p: ["Vous pouvez résilier à tout moment depuis Paramètres, bouton « Gérer ou résilier mon abonnement ». La résiliation prend effet à la fin de la période déjà payée ; aucun renouvellement n'est ensuite prélevé."] },
        { h: "Droit de rétractation", p: ["En souscrivant, vous demandez que le service commence immédiatement.", "Vous disposez d'un droit de rétractation de 14 jours à compter de la souscription (articles L221-18 et suivants du Code de la consommation). Pour l'exercer, écrivez à " + SITE.contactEmail + "."] },
        { h: "Abonnements pris dans l'app", p: ["Un abonnement souscrit sur l'App Store ou Google Play est facturé, renouvelé et remboursé par Apple ou Google, selon leurs conditions. Il se gère et se résilie dans les réglages de votre compte Apple ou Google."] },
        { h: "Réclamations et médiation", p: [`Pour toute réclamation, écrivez à ${SITE.contactEmail}. Si aucune solution n'est trouvée, vous pouvez recourir gratuitement au médiateur de la consommation : ${c.mediator}.`] },
        { h: "Vos données", p: ["Vous restez propriétaire de vos données. Elles restent exportables après résiliation."] },
        { h: "Droit applicable", p: ["Droit français. À défaut d'accord amiable, les tribunaux compétents sont ceux du ressort du siège de l'éditeur, sous réserve des règles protectrices du consommateur."] },
      ],
    },
    cookies: {
      title: "Cookies",
      sections: [
        { h: "Cookies utilisés", p: ["Geardown n'utilise aucun cookie publicitaire ni de mesure d'audience tiers.", "Stockage strictement nécessaire : session de connexion, préférence de langue et de thème, base locale du carnet (IndexedDB) pour le fonctionnement hors ligne.", "Ces traceurs étant indispensables au service, ils ne nécessitent pas de consentement (article 82 de la loi Informatique et Libertés)."] },
        { h: "Mesure d'audience", p: ["Pour connaître le nombre de visiteurs du site par jour, Geardown ne dépose aucun cookie : un identifiant est calculé côté serveur à partir de la date, de l'adresse réseau et du navigateur, haché de façon irréversible avec une clé secrète. Il change chaque jour, ne permet pas de vous suivre d'un jour à l'autre et n'est jamais partagé. Seuls sont conservés, 13 mois au plus, cet identifiant, la page d'arrivée, le site d'où vous venez et le pays. Les navigateurs qui demandent à ne pas être suivis (Global Privacy Control, Do Not Track) ne sont pas comptés. Si vous arrivez par l'une de nos annonces Google, la visite et, le cas échéant, l'inscription sont marquées comme venant de l'annonce, pour en mesurer l'efficacité : sans cookie, et sans rien renvoyer à Google."] },
      ],
    },
  },
  en: {
    notice: {
      title: "Legal notice",
      sections: [
        { h: "Publisher", p: [`${c.legalNameEn}, ${c.address}. ${c.registration}.`, `Publication director: ${c.publisher}.`, `Contact: ${SITE.contactEmail}.`] },
        { h: "Hosting", p: [`Website and server functions: ${c.host}.`, `Logbook database and attachments: ${c.dataHostEn}.`] },
        { h: "Intellectual property", p: ["The Geardown name, logo, texts, interfaces and code belong to the publisher. Any reproduction without permission is prohibited."] },
        { h: "Aeronautical data", p: ["The aerodrome database comes from OurAirports (public domain). Aircraft type designators follow ICAO Doc 8643. The airline list comes from OpenFlights (openflights.org), under the Open Database License (ODbL)."] },
      ],
    },
    privacy: {
      title: "Privacy policy (GDPR)",
      sections: [
        { h: "Controller", p: [`${c.legalNameEn}, ${c.address}. Contact: ${SITE.contactEmail}.`] },
        { h: "Data processed", p: ["Account data: e-mail address, name, sign-in method (e-mail, Apple, Google).", "Logbook data: flights, aircraft, licences and ratings, medical certificate (class, dates, limitation codes), roster, layovers, signatures, attachments you add.", "Layover place recommendations: other members only see how many there are for a place (from 2 on), never who made them.", "Technical data: sign-in and sync logs required for service security.", "Import tracking: the step reached (page opened, document chosen, read, imported or error), the kind of file, an error code, where it was made (app or website) and the date, kept 90 days. It never contains the document, its name or your flights.", "Automatic reading of a PDF: the flights read are kept for 30 days at most, so the same document is not read twice; the PDF itself is not kept."] },
        { h: "Purposes and legal bases", p: ["Provide the logbook and its sync (contract).", "Send the expiry alerts you enabled (contract).", "Bill subscriptions (legal obligation and contract).", "Secure the service (legitimate interest).", "Spot imports that fail, to fix them and help the pilots concerned (legitimate interest; you can object by writing to us).", "Count the website's visitors per day, without cookies (legitimate interest; see the Cookies page).", "Read, at your request, a licence or a medical certificate to fill in your documents (your consent; for health data, your explicit consent, GDPR article 9(2)(a))."] },
        {
          h: "Health data",
          p: [
            "From your medical certificate, Geardown only stores its class, its dates, the AeMC or aero-medical examiner and, if you enter them, its limitation codes (VDL, VML…). Do not upload detailed medical documents: if you do, they are stored privately and accessible to you only.",
            "Reading a document (Max plan): if you choose \"Read a document\", the photo or PDF of your licence or medical certificate is sent to Anthropic, which reads it for Geardown. This only happens with your explicit consent, given by ticking a box before sending. Geardown keeps neither the photo nor the PDF, nor any other data it contains (address, date of birth, other health information): only the entries you check and then save.",
            "Anthropic does not use this content to train its models and deletes it within 30 days, unless it must keep it longer to enforce its usage policy or to comply with the law.",
            "You can withdraw your consent at any time by unticking the box: no document is sent any more. Withdrawal does not affect readings already made. Saved entries can be edited and deleted from the Documents page.",
          ],
        },
        {
          h: "Roger assistant",
          p: [
            "Roger answers your questions about your logbook, Geardown and aviation, including aviation weather (METAR, TAF). When you ask a question, its text and the parts of your logbook needed to answer it (totals, relevant flights, expiries) are sent to Anthropic, which writes the answer for Geardown. The calculations themselves are made by Geardown, on your device. For weather, only the aerodrome's ICAO code is sent to aviationweather.gov (US weather service).",
            "Voice: dictation turns your spoken question into text with Apple's speech recognition on iPhone (on the device when it can, otherwise through Apple's servers) or with your browser's on the website (Chrome, for example, sends it to Google). “Hey Roger”, if you turn it on, only listens to the microphone while Geardown is open on screen (iOS then shows an orange dot), with the same Apple recognition; only the words that follow “Hey Roger” become a question. With Siri, Apple handles the spoken phrase, then opens Geardown with your question. Geardown keeps no audio recording. Reading aloud uses your device's voices; the voice and pace you choose stay on the device.",
            "Geardown does not keep your conversations: they stay on your device and are erased when you close them. We only keep a monthly count of questions per account, to apply your plan's allowance and prevent abuse. Anthropic does not use this content to train its models and deletes it within 30 days (except to enforce its usage policy or to comply with the law).",
            "Legal basis: contract (a feature you use at your request). Do not use Roger if you do not want these extracts sent: the rest of the app works without it.",
          ],
        },
        {
          h: "Recipients and processors",
          p: [
            "Database and attachments: Supabase, servers in London (United Kingdom).",
            "Website and server functions: Vercel (United States).",
            "Payment: Stripe (web subscriptions); Apple and RevenueCat (in-app subscriptions on iPhone).",
            "E-mail (sign-in, expiry alerts, trial reminders): Resend (United States).",
            "Automatic reading of documents you import (logbook photos, PDF statements, licence, medical certificate) cover letters and answers of the Roger assistant, at your request: Anthropic (United States), as a processor. This content is not used to train its models and is deleted by Anthropic within 30 days (except to enforce its usage policy or to comply with the law).",
            "Filling a flight from ADS-B: only the registration and date are sent to FlightAware.",
            "Finding a flight in progress from its callsign, with Roger: only the callsign is sent to adsb.lol (open ADS-B data).",
            "No data is sold or used for advertising.",
          ],
        },
        { h: "Transfers outside the European Union", p: ["The United Kingdom benefits from a European Commission adequacy decision. Transfers to the United States rely on the safeguards provided by the GDPR (Data Privacy Framework or the European Commission's standard contractual clauses). For Anthropic, these are the standard contractual clauses included in its data processing addendum."] },
        { h: "Retention", p: ["Data is kept while your account is active and deleted within 30 days of account deletion, except legal obligations (invoices: 10 years).", "So that the free trial is given only once per person, we keep an irreversible encrypted fingerprint of the e-mail address (not the address itself) with the date the trial started, including after the account is deleted, for at most 3 years. Legal basis: our legitimate interest in preventing abuse of the trial offer."] },
        { h: "Your rights", p: ["Access, rectification, erasure, restriction, objection and portability. From Settings › My data you can download all your data (JSON) and delete your account. You can also contact us and lodge a complaint with your supervisory authority."] },
        { h: "Security", p: ["Encryption in transit (TLS), per-account data isolation (Row Level Security), private document storage, automatic backups."] },
      ],
    },
    terms: {
      title: "Terms of use and sale",
      sections: [
        { h: "Purpose", p: ["These terms govern the use of the Geardown website and apps, an electronic logbook for pilots."] },
        { h: "Account", p: ["You are responsible for keeping your sign-in credentials confidential and for the accuracy of the data you enter."] },
        { h: "Pilot responsibility", p: ["Geardown is an aid. Calculations (night time, recent experience, FTL, expiries) are indicative. The pilot remains solely responsible for keeping their logbook and complying with regulations (Part-FCL, ORO.FTL, operations manual)."] },
        { h: "Roger assistant", p: ["Roger is an assistant written by artificial intelligence. Its answers, including on weather (METAR, TAF) and regulations, are for information and may contain errors: they replace neither official sources (AIP, NOTAM, operator briefing, regulatory texts) nor the pilot in command's decision. Roger only answers questions about Geardown and aviation.", "Roger is included in the Max plan, and in the free trial with fewer questions; it is not included in the Basic plan. The number of questions is limited each month; the count is shown in the app. Misuse (unrelated questions, attempts to get around its rules) may lead to the assistant being suspended for the account concerned.", "Siri and “Hey Roger” are shortcuts that open Roger: they depend on Apple's services, and speech recognition can mishear a question; check the question shown before relying on the answer. Roger never changes your logbook or settings without your approval (the Apply button, or saving the flight it prepared)."] },
        { h: "Plans and prices", p: [`Basic: ${eur(P.basic.monthly, "en")} per month or ${eur(P.basic.yearly, "en")} per year. Max: ${eur(P.premium.monthly, "en")} per month or ${eur(P.premium.yearly, "en")} per year. Prices include VAT, in euros, for new subscribers. What each plan includes is described on the Pricing page.`, "A price change never applies to a period already paid. It is announced at least 30 days before your next renewal, and you can cancel before then. The first subscribers with the founder price keep it as long as they stay subscribed without interruption."] },
        { h: "Free trial", p: [`Every new account gets a ${P.trialDays}-day trial, with no card. Nothing is charged when it ends: to keep logging flights, you choose a plan. Without a subscription, your data stays viewable and exportable.`] },
        { h: "Subscribing and paying on the website", p: ["Payment is processed by Stripe. The subscription starts when the payment is confirmed and renews automatically at the end of each period (month or year), at the price that applies to you. An invoice is available for every payment."] },
        { h: "Cancellation", p: ["You can cancel anytime from Settings, with the « Manage or cancel my subscription » button. Cancellation takes effect at the end of the period already paid; no further renewal is charged."] },
        { h: "Right of withdrawal", p: ["By subscribing, you ask for the service to start immediately.", "You have a 14-day right of withdrawal from the subscription date (French Consumer Code, articles L221-18 ff.). To use it, write to " + SITE.contactEmail + "."] },
        { h: "In-app subscriptions", p: ["A subscription taken on the App Store or Google Play is billed, renewed and refunded by Apple or Google under their terms. It is managed and cancelled in your Apple or Google account settings."] },
        { h: "Complaints and mediation", p: [`For any complaint, write to ${SITE.contactEmail}. If no solution is found, you can refer the matter free of charge to the consumer mediator: ${c.mediator}.`] },
        { h: "Your data", p: ["You own your data. It remains exportable after cancellation."] },
        { h: "Governing law", p: ["French law, subject to mandatory consumer protection rules of your country of residence."] },
      ],
    },
    cookies: {
      title: "Cookies",
      sections: [
        { h: "Cookies in use", p: ["Geardown uses no advertising or third-party analytics cookies.", "Strictly necessary storage only: sign-in session, language and theme preference, the local logbook database (IndexedDB) for offline use.", "As they are essential to the service, they do not require consent."] },
        { h: "Audience measurement", p: ["To know how many people visit the website each day, Geardown sets no cookie: an identifier is computed on the server from the date, the network address and the browser, hashed irreversibly with a secret key. It changes every day, cannot follow you from one day to the next and is never shared. Only this identifier, the landing page, the site you came from and the country are kept, for 13 months at most. Browsers asking not to be tracked (Global Privacy Control, Do Not Track) are not counted. If you arrive through one of our Google ads, the visit and, if you sign up, the account are marked as coming from the ad, to measure how well it works: without cookies, and nothing is sent back to Google."] },
      ],
    },
  },
  es: {
    notice: {
      title: "Aviso legal",
      sections: [
        { h: "Idioma", p: ["Esta traducción se ofrece por comodidad. En caso de discrepancia, prevalece la versión francesa."] },
        { h: "Editor", p: [`${c.legalName}, ${c.address}. ${c.registration}.`, `Director de la publicación: ${c.publisher}.`, `Contacto: ${SITE.contactEmail}.`] },
        { h: "Alojamiento", p: [`Sitio web y funciones de servidor: ${c.host}.`, `Base de datos del libro de vuelo y documentos adjuntos: ${c.dataHostEn}.`] },
        { h: "Propiedad intelectual", p: ["El nombre Geardown, el logotipo, los textos, las interfaces y el código son propiedad del editor. Queda prohibida toda reproducción sin autorización."] },
        { h: "Datos aeronáuticos", p: ["La base de datos de aeródromos procede de OurAirports (dominio público). Los designadores de tipo de aeronave siguen el Doc 8643 de la OACI. La lista de compañías aéreas procede de OpenFlights (openflights.org), bajo la licencia Open Database License (ODbL)."] },
      ],
    },
    privacy: {
      title: "Política de privacidad (RGPD)",
      sections: [
        { h: "Idioma", p: ["Esta traducción se ofrece por comodidad. En caso de discrepancia, prevalece la versión francesa."] },
        { h: "Responsable del tratamiento", p: [`${c.legalName}, ${c.address}. Contacto: ${SITE.contactEmail}.`] },
        { h: "Datos tratados", p: ["Datos de la cuenta: dirección de correo electrónico, nombre, método de inicio de sesión (correo electrónico, Apple, Google).", "Datos del libro de vuelo: vuelos, aeronaves, licencias y habilitaciones, certificado médico (clase, fechas, códigos de limitación), programación (roster), escalas, firmas y documentos adjuntos que usted añada.", "Recomendaciones de direcciones en escala: los demás miembros solo ven cuántas hay para cada dirección (a partir de 2), nunca quién las ha hecho.", "Datos técnicos: registros de inicio de sesión y de sincronización, necesarios para la seguridad del servicio.", "Seguimiento de las importaciones: el paso alcanzado (página abierta, documento elegido, leído, importado o error), el tipo de archivo, un código de error, el origen (app o sitio web) y la fecha, conservados 90 días. Nunca contiene el documento, su nombre ni sus vuelos.", "Lectura automática de un PDF: los vuelos leídos se conservan 30 días como máximo, para no leer dos veces el mismo documento; el PDF no se conserva."] },
        { h: "Finalidades y bases jurídicas", p: ["Prestar el libro de vuelo y su sincronización (ejecución del contrato).", "Enviar las alertas de vencimiento que usted haya activado (ejecución del contrato).", "Facturar las suscripciones (obligación legal y ejecución del contrato).", "Garantizar la seguridad del servicio (interés legítimo).", "Detectar las importaciones que fallan, para corregirlas y ayudar a los pilotos afectados (interés legítimo; puede oponerse escribiéndonos).", "Contar los visitantes diarios del sitio web, sin cookies (interés legítimo; véase la página Cookies).", "Leer, a petición suya, una licencia o un certificado médico para completar sus documentos (su consentimiento; para los datos de salud, su consentimiento explícito, artículo 9.2.a) del RGPD)."] },
        {
          h: "Datos de salud",
          p: [
            "De su certificado médico, Geardown solo registra la clase, las fechas, el AeMC o el médico examinador aéreo y, si usted los indica, los códigos de limitación (VDL, VML…). No añada documentos médicos detallados: si lo hace, se almacenan de forma privada y solo usted puede acceder a ellos.",
            "Lectura de un documento (plan Max): si usted elige «Leer un documento», la foto o el PDF de su licencia o de su certificado médico se envía a Anthropic, que lo lee para Geardown. Este envío solo se produce con su consentimiento explícito, otorgado marcando una casilla antes del envío. Geardown no conserva ni la foto ni el PDF, ni ningún otro dato que contengan (dirección, fecha de nacimiento, otra información de salud): solo las fichas que usted verifique y después guarde.",
            "Anthropic no utiliza estos contenidos para entrenar sus modelos y los suprime en un plazo de 30 días, salvo que deba conservarlos más tiempo para hacer cumplir su política de uso o para cumplir la ley.",
            "Puede retirar su consentimiento en cualquier momento desmarcando la casilla: ya no se envía ningún documento. La retirada no afecta a las lecturas ya realizadas. Las fichas guardadas pueden modificarse y suprimirse desde la página Documentos.",
          ],
        },
        {
          h: "Asistente Roger",
          p: [
            "Roger responde a sus preguntas sobre su libro de vuelo, sobre Geardown y sobre aviación, incluida la meteorología aeronáutica (METAR, TAF). Cuando le hace una pregunta, el texto de la pregunta y los extractos de su libro de vuelo necesarios para responderla (totales, vuelos afectados, vencimientos) se envían a Anthropic, que redacta la respuesta para Geardown. Los cálculos los realiza Geardown, en su dispositivo. Para la meteorología, solo se envía el código OACI del aeródromo a aviationweather.gov (servicio meteorológico estadounidense).",
            "Voz: el dictado convierte su pregunta hablada en texto con el reconocimiento de voz de Apple en iPhone (en el dispositivo cuando es posible; si no, a través de los servidores de Apple) o con el de su navegador en el sitio web (Chrome, por ejemplo, lo envía a Google). «Oye Roger», si lo activa, solo escucha el micrófono mientras Geardown está abierto en pantalla (iOS muestra entonces un punto naranja), con el mismo reconocimiento de Apple; solo las palabras que siguen a «Oye Roger» se convierten en una pregunta. Con Siri, Apple procesa la frase pronunciada y luego abre Geardown con su pregunta. Geardown no guarda ninguna grabación de audio. La lectura en voz alta usa las voces de su dispositivo; la voz y la velocidad elegidas permanecen en el dispositivo.",
            "Geardown no conserva sus conversaciones: permanecen en su dispositivo y se borran al cerrarlas. Solo guardamos un contador mensual de preguntas por cuenta, para aplicar la cuota de su plan y evitar abusos. Anthropic no utiliza estos contenidos para entrenar sus modelos y los elimina en un plazo de 30 días (salvo control del cumplimiento de su política de uso u obligación legal).",
            "Base jurídica: ejecución del contrato (función que usted utiliza a petición suya). No utilice Roger si no desea que se transmitan estos extractos: el resto de la app funciona sin él.",
          ],
        },
        {
          h: "Destinatarios y encargados del tratamiento",
          p: [
            "Base de datos y documentos: Supabase, servidores en Londres (Reino Unido).",
            "Sitio web y funciones de servidor: Vercel (Estados Unidos).",
            "Pago: Stripe (suscripciones web); Apple y RevenueCat (suscripciones dentro de la app para iPhone).",
            "Correos electrónicos (inicio de sesión, alertas de vencimiento, recordatorios de fin de la prueba): Resend (Estados Unidos).",
            "Lectura automática de los documentos que usted importe (fotos del libro de vuelo, extractos en PDF, licencia, certificado médico) redacción de cartas de presentación y respuestas del asistente Roger, a petición suya: Anthropic (Estados Unidos), como encargado del tratamiento. Estos contenidos no se utilizan para entrenar sus modelos y Anthropic los suprime en un plazo de 30 días (salvo para controlar el cumplimiento de su política de uso o por obligación legal).",
            "Completar un vuelo a partir de ADS-B: solo se envían a FlightAware la matrícula y la fecha.",
            "Búsqueda de un vuelo en curso a partir de su indicativo de llamada, con Roger: solo se envía el indicativo a adsb.lol (datos ADS-B abiertos).",
            "Ningún dato se vende ni se utiliza con fines publicitarios.",
          ],
        },
        { h: "Transferencias fuera de la Unión Europea", p: ["El Reino Unido se beneficia de una decisión de adecuación de la Comisión Europea. Las transferencias a Estados Unidos se rigen por las garantías previstas en el RGPD (Data Privacy Framework o cláusulas contractuales tipo de la Comisión Europea). En el caso de Anthropic, se trata de las cláusulas contractuales tipo incluidas en su anexo de tratamiento de datos."] },
        { h: "Plazo de conservación", p: ["Sus datos se conservan mientras su cuenta esté activa. Se suprimen en un plazo de 30 días tras la supresión de la cuenta, salvo obligaciones legales (facturación: 10 años).", "Para que una misma persona solo disfrute una vez de la prueba gratuita, conservamos una huella cifrada e irreversible de la dirección de correo electrónico (y no la dirección en sí) junto con la fecha de inicio de la prueba, incluso después de la supresión de la cuenta, durante un máximo de 3 años. Base jurídica: nuestro interés legítimo en prevenir los abusos de la oferta de prueba."] },
        { h: "Sus derechos", p: ["Acceso, rectificación, supresión, limitación, oposición y portabilidad. Desde Ajustes › Mis datos puede descargar la totalidad de sus datos (JSON) y eliminar su cuenta. También puede escribirnos y presentar una reclamación ante la CNIL (cnil.fr) o ante la autoridad de control del Estado miembro de su residencia."] },
        { h: "Seguridad", p: ["Cifrado en tránsito (TLS), aislamiento de los datos por cuenta (Row Level Security), almacenamiento privado de los documentos, copias de seguridad automáticas."] },
      ],
    },
    terms: {
      title: "Condiciones generales de uso y de venta",
      sections: [
        { h: "Idioma", p: ["Esta traducción se ofrece por comodidad. En caso de discrepancia, prevalece la versión francesa."] },
        { h: "Objeto", p: ["Las presentes condiciones generales regulan el uso del sitio web y de las aplicaciones Geardown, libro de vuelo electrónico para pilotos."] },
        { h: "Cuenta", p: ["Usted es responsable de la confidencialidad de sus medios de inicio de sesión y de la exactitud de la información que introduzca."] },
        { h: "Responsabilidad del piloto", p: ["Geardown es una herramienta de ayuda. Los cálculos (tiempo nocturno, experiencia reciente, FTL, vencimientos) se facilitan a título indicativo. El piloto sigue siendo el único responsable de la llevanza de su libro de vuelo y del cumplimiento de la normativa (Part-FCL, ORO.FTL, manual de operaciones)."] },
        { h: "Asistente Roger", p: ["Roger es un asistente redactado por inteligencia artificial. Sus respuestas, incluidas las relativas a la meteorología (METAR, TAF) y a la normativa, se facilitan a título informativo y pueden contener errores: no sustituyen a las fuentes oficiales (AIP, NOTAM, briefing del operador, textos normativos) ni a la decisión del comandante. Roger solo responde a preguntas relacionadas con Geardown y con la aviación.", "Roger está incluido en el plan Max, y en la prueba gratuita con menos preguntas; no está incluido en el plan Basic. El número de preguntas está limitado cada mes; el contador se muestra en la app. Un uso indebido (preguntas sin relación, intentos de eludir sus reglas) puede dar lugar a la suspensión del asistente para la cuenta afectada.", "Siri y «Oye Roger» son atajos para abrir Roger: dependen de los servicios de Apple, y el reconocimiento de voz puede entender mal una pregunta; compruebe la pregunta mostrada antes de fiarse de la respuesta. Roger nunca modifica su libro de vuelo ni sus ajustes sin su validación (botón Aplicar, o guardado del vuelo que ha preparado)."] },
        { h: "Planes y precios", p: [`Basic: ${eur(P.basic.monthly, "es")} al mes o ${eur(P.basic.yearly, "es")} al año. Max: ${eur(P.premium.monthly, "es")} al mes o ${eur(P.premium.yearly, "es")} al año. Precios con IVA incluido, en euros, para los nuevos suscriptores. El contenido de cada plan se describe en la página Precios.`, "Un cambio de precio nunca se aplica a un periodo ya pagado. Se le comunica con al menos 30 días de antelación a su próxima renovación, y usted puede cancelar la suscripción antes. Los primeros suscriptores que disfrutan del precio fundador lo conservan mientras sigan suscritos sin interrupción."] },
        { h: "Prueba gratuita", p: [`Cada cuenta nueva disfruta de ${P.trialDays} días de prueba, sin tarjeta bancaria. No se cobra nada al final de la prueba: para seguir registrando vuelos, usted elige un plan. Sin suscripción, sus datos siguen pudiendo consultarse y exportarse.`] },
        { h: "Suscripción y pago en el sitio web", p: ["El pago lo procesa Stripe. La suscripción comienza con la confirmación del pago y se renueva automáticamente al final de cada periodo (mes o año), al precio vigente para usted. Para cada pago hay una factura disponible."] },
        { h: "Cancelación", p: ["Puede cancelar la suscripción en cualquier momento desde Ajustes, con el botón «Gestionar o cancelar mi suscripción». La cancelación surte efecto al final del periodo ya pagado; a partir de entonces no se cobra ninguna renovación."] },
        { h: "Derecho de desistimiento", p: ["Al suscribirse, usted solicita que el servicio comience de inmediato.", "Dispone de un derecho de desistimiento de 14 días a partir de la suscripción (artículos L221-18 y siguientes del Código de Consumo francés, Code de la consommation). Para ejercerlo, escriba a " + SITE.contactEmail + "."] },
        { h: "Suscripciones contratadas en la app", p: ["Una suscripción contratada en la App Store o en Google Play la facturan, renuevan y reembolsan Apple o Google, conforme a sus condiciones. Se gestiona y se cancela en los ajustes de su cuenta de Apple o de Google."] },
        { h: "Reclamaciones y mediación", p: [`Para cualquier reclamación, escriba a ${SITE.contactEmail}. Si no se encuentra ninguna solución, puede recurrir gratuitamente al mediador de consumo: ${c.mediator}.`] },
        { h: "Sus datos", p: ["Usted sigue siendo el propietario de sus datos. Pueden seguir exportándose tras la cancelación."] },
        { h: "Derecho aplicable", p: ["Derecho francés. A falta de acuerdo amistoso, serán competentes los tribunales del lugar de la sede del editor, sin perjuicio de las normas imperativas de protección de los consumidores de su país de residencia."] },
      ],
    },
    cookies: {
      title: "Cookies",
      sections: [
        { h: "Idioma", p: ["Esta traducción se ofrece por comodidad. En caso de discrepancia, prevalece la versión francesa."] },
        { h: "Cookies utilizadas", p: ["Geardown no utiliza cookies publicitarias ni cookies de medición de audiencia de terceros.", "Solo almacenamiento estrictamente necesario: sesión de inicio de sesión, preferencia de idioma y de tema, base de datos local del libro de vuelo (IndexedDB) para el funcionamiento sin conexión.", "Al ser indispensables para el servicio, no requieren consentimiento (artículo 82 de la ley francesa Informatique et Libertés)."] },
        { h: "Medición de audiencia", p: ["Para conocer el número de visitantes diarios del sitio web, Geardown no instala ninguna cookie: en el servidor se calcula un identificador a partir de la fecha, la dirección de red y el navegador, transformado mediante hash de forma irreversible con una clave secreta. Cambia cada día, no permite seguirle de un día a otro y nunca se comparte. Solo se conservan, durante un máximo de 13 meses, este identificador, la página de llegada, el sitio del que procede y el país. Los navegadores que solicitan no ser rastreados (Global Privacy Control, Do Not Track) no se contabilizan. Si llega a través de uno de nuestros anuncios de Google, la visita y, en su caso, el registro se marcan como procedentes del anuncio, para medir su eficacia: sin cookies y sin devolver nada a Google."] },
      ],
    },
  },
  de: {
    notice: {
      title: "Impressum",
      sections: [
        { h: "Sprache", p: ["Diese Übersetzung dient der Information. Im Zweifel gilt die französische Fassung."] },
        { h: "Herausgeber", p: [`${c.legalName}, ${c.address}. ${c.registration}.`, `Verantwortlich für die Veröffentlichung (directeur de la publication): ${c.publisher}.`, `Kontakt: ${SITE.contactEmail}.`] },
        { h: "Hosting", p: [`Website und Serverfunktionen: ${c.host}.`, `Flugbuch-Datenbank und Anhänge: ${c.dataHostEn}.`] },
        { h: "Geistiges Eigentum", p: ["Der Name Geardown, das Logo, die Texte, die Benutzeroberflächen und der Code sind Eigentum des Herausgebers. Jede Vervielfältigung ohne Genehmigung ist untersagt."] },
        { h: "Luftfahrtdaten", p: ["Die Flugplatzdatenbank stammt von OurAirports (gemeinfrei). Die Luftfahrzeug-Musterbezeichnungen folgen ICAO Doc 8643. Die Liste der Luftfahrtunternehmen stammt von OpenFlights (openflights.org) und steht unter der Open Database License (ODbL)."] },
      ],
    },
    privacy: {
      title: "Datenschutzerklärung (DSGVO)",
      sections: [
        { h: "Sprache", p: ["Diese Übersetzung dient der Information. Im Zweifel gilt die französische Fassung."] },
        { h: "Verantwortlicher", p: [`${c.legalName}, ${c.address}. Kontakt: ${SITE.contactEmail}.`] },
        { h: "Verarbeitete Daten", p: ["Kontodaten: E-Mail-Adresse, Name, Anmeldeverfahren (E-Mail, Apple, Google).", "Flugbuchdaten: Flüge, Luftfahrzeuge, Lizenzen und Berechtigungen, Tauglichkeitszeugnis (Klasse, Daten, Einschränkungscodes), Dienstplan (Roster), Layover, Unterschriften sowie von Ihnen hinzugefügte Anhänge.", "Empfehlungen von Adressen am Layover-Ort: Andere Mitglieder sehen nur deren Anzahl pro Adresse (ab 2), nie, wer sie abgegeben hat.", "Technische Daten: Anmelde- und Synchronisierungsprotokolle, die für die Sicherheit des Dienstes erforderlich sind.", "Nachverfolgung der Importe: der erreichte Schritt (Seite geöffnet, Dokument gewählt, gelesen, importiert oder Fehler), die Art der Datei, ein Fehlercode, der Ort (App oder Website) und das Datum, 90 Tage lang gespeichert. Weder das Dokument noch sein Name noch Ihre Flüge sind enthalten.", "Automatisches Lesen einer PDF-Datei: Die gelesenen Flüge werden höchstens 30 Tage gespeichert, damit dasselbe Dokument nicht zweimal gelesen wird; die PDF-Datei selbst wird nicht gespeichert."] },
        { h: "Zwecke und Rechtsgrundlagen", p: ["Bereitstellung des Flugbuchs und seiner Synchronisierung (Vertragserfüllung).", "Versand der von Ihnen aktivierten Ablaufwarnungen (Vertragserfüllung).", "Abrechnung der Abonnements (rechtliche Verpflichtung und Vertragserfüllung).", "Absicherung des Dienstes (berechtigtes Interesse).", "Erkennen fehlgeschlagener Importe, um sie zu beheben und den betroffenen Piloten zu helfen (berechtigtes Interesse; Sie können per Nachricht an uns widersprechen).", "Zählung der täglichen Besucher der Website, ohne Cookies (berechtigtes Interesse; siehe die Seite Cookies).", "Auslesen einer Lizenz oder eines Tauglichkeitszeugnisses auf Ihren Wunsch, um Ihre Dokumente auszufüllen (Ihre Einwilligung; bei Gesundheitsdaten Ihre ausdrückliche Einwilligung, Art. 9 Abs. 2 lit. a DSGVO)."] },
        {
          h: "Gesundheitsdaten",
          p: [
            "Aus Ihrem Tauglichkeitszeugnis speichert Geardown nur die Klasse, die Daten, das AeMC bzw. den flugmedizinischen Sachverständigen und, sofern Sie diese angeben, die Einschränkungscodes (VDL, VML…). Laden Sie keine ausführlichen medizinischen Unterlagen hoch: Falls Sie dies dennoch tun, werden sie privat gespeichert und sind nur für Sie zugänglich.",
            "Auslesen eines Dokuments (Tarif Max): Wenn Sie „Dokument auslesen“ wählen, wird das Foto oder PDF Ihrer Lizenz oder Ihres Tauglichkeitszeugnisses an Anthropic gesendet, das es für Geardown ausliest. Dies geschieht nur mit Ihrer ausdrücklichen Einwilligung, die Sie vor dem Senden durch Ankreuzen eines Kästchens erteilen. Geardown speichert weder das Foto noch das PDF noch sonstige darin enthaltene Daten (Anschrift, Geburtsdatum, weitere Gesundheitsangaben), sondern nur die Einträge, die Sie prüfen und anschließend speichern.",
            "Anthropic verwendet diese Inhalte nicht zum Training seiner Modelle und löscht sie innerhalb von 30 Tagen, es sei denn, Anthropic muss sie länger aufbewahren, um seine Nutzungsrichtlinie durchzusetzen oder gesetzliche Vorschriften einzuhalten.",
            "Sie können Ihre Einwilligung jederzeit widerrufen, indem Sie das Häkchen entfernen: Es werden dann keine Dokumente mehr gesendet. Der Widerruf lässt bereits erfolgte Auslesungen unberührt. Gespeicherte Einträge können auf der Seite Dokumente bearbeitet und gelöscht werden.",
          ],
        },
        {
          h: "Assistent Roger",
          p: [
            "Roger beantwortet Ihre Fragen zu Ihrem Flugbuch, zu Geardown und zur Luftfahrt, einschließlich Flugwetter (METAR, TAF). Wenn Sie eine Frage stellen, werden deren Text und die zur Beantwortung nötigen Auszüge Ihres Flugbuchs (Summen, betroffene Flüge, Fristen) an Anthropic gesendet, das die Antwort für Geardown verfasst. Die Berechnungen selbst führt Geardown auf Ihrem Gerät aus. Für das Wetter wird nur der ICAO-Code des Flugplatzes an aviationweather.gov (US-Wetterdienst) gesendet.",
            "Sprache: Das Diktat wandelt Ihre gesprochene Frage mit der Spracherkennung von Apple auf dem iPhone in Text um (auf dem Gerät, wenn möglich, sonst über die Server von Apple) bzw. auf der Website mit der Ihres Browsers (Chrome sendet sie zum Beispiel an Google). „Hey Roger“ hört, wenn Sie es aktivieren, das Mikrofon nur ab, solange Geardown auf dem Bildschirm geöffnet ist (iOS zeigt dann einen orangefarbenen Punkt), mit derselben Erkennung von Apple; nur die Worte nach „Hey Roger“ werden zu einer Frage. Bei Siri verarbeitet Apple den gesprochenen Satz und öffnet dann Geardown mit Ihrer Frage. Geardown speichert keine Audioaufnahmen. Das Vorlesen nutzt die Stimmen Ihres Geräts; die gewählte Stimme und das Tempo bleiben auf dem Gerät.",
            "Geardown speichert Ihre Unterhaltungen nicht: Sie bleiben auf Ihrem Gerät und werden beim Schließen gelöscht. Wir speichern nur einen monatlichen Fragenzähler pro Konto, um das Kontingent Ihres Tarifs anzuwenden und Missbrauch zu verhindern. Anthropic verwendet diese Inhalte nicht zum Training seiner Modelle und löscht sie innerhalb von 30 Tagen (außer zur Durchsetzung seiner Nutzungsrichtlinie oder aufgrund gesetzlicher Pflichten).",
            "Rechtsgrundlage: Vertragserfüllung (eine Funktion, die Sie auf Ihren Wunsch nutzen). Nutzen Sie Roger nicht, wenn Sie die Übermittlung dieser Auszüge nicht wünschen: Der Rest der App funktioniert ohne ihn.",
          ],
        },
        {
          h: "Empfänger und Auftragsverarbeiter",
          p: [
            "Datenbank und Dokumente: Supabase, Server in London (Vereinigtes Königreich).",
            "Website und Serverfunktionen: Vercel (Vereinigte Staaten).",
            "Zahlung: Stripe (Web-Abonnements); Apple und RevenueCat (In-App-Abonnements auf dem iPhone).",
            "E-Mails (Anmeldung, Ablaufwarnungen, Erinnerungen zum Ende des Testzeitraums): Resend (Vereinigte Staaten).",
            "Automatisches Auslesen der von Ihnen importierten Dokumente (Fotos des Flugbuchs, PDF-Auszüge, Lizenz, Tauglichkeitszeugnis) Verfassen von Anschreiben und Antworten des Assistenten Roger auf Ihren Wunsch: Anthropic (Vereinigte Staaten), als Auftragsverarbeiter. Diese Inhalte werden nicht zum Training seiner Modelle verwendet und von Anthropic innerhalb von 30 Tagen gelöscht (außer zur Kontrolle der Einhaltung seiner Nutzungsrichtlinie oder aufgrund gesetzlicher Pflichten).",
            "Ausfüllen eines Flugs anhand von ADS-B-Daten: Nur das Kennzeichen und das Datum werden an FlightAware übermittelt.",
            "Suche nach einem laufenden Flug anhand seines Rufzeichens mit Roger: Nur das Rufzeichen wird an adsb.lol (offene ADS-B-Daten) übermittelt.",
            "Es werden keine Daten verkauft oder zu Werbezwecken verwendet.",
          ],
        },
        { h: "Übermittlungen außerhalb der Europäischen Union", p: ["Für das Vereinigte Königreich besteht ein Angemessenheitsbeschluss der Europäischen Kommission. Übermittlungen in die Vereinigten Staaten stützen sich auf die in der DSGVO vorgesehenen Garantien (Data Privacy Framework oder Standardvertragsklauseln der Europäischen Kommission). Bei Anthropic sind dies die Standardvertragsklauseln, die in dessen Vereinbarung zur Auftragsverarbeitung (Data Processing Addendum) enthalten sind."] },
        { h: "Speicherdauer", p: ["Ihre Daten werden gespeichert, solange Ihr Konto aktiv ist. Sie werden innerhalb von 30 Tagen nach Löschung des Kontos gelöscht, vorbehaltlich gesetzlicher Pflichten (Rechnungen: 10 Jahre).", "Damit dieselbe Person den kostenlosen Testzeitraum nur einmal nutzt, speichern wir einen verschlüsselten, nicht umkehrbaren Fingerabdruck der E-Mail-Adresse (nicht die Adresse selbst) zusammen mit dem Beginn des Testzeitraums, auch nach Löschung des Kontos, höchstens 3 Jahre lang. Rechtsgrundlage: unser berechtigtes Interesse, Missbrauch des Testangebots zu verhindern."] },
        { h: "Ihre Rechte", p: ["Auskunft, Berichtigung, Löschung, Einschränkung der Verarbeitung, Widerspruch und Datenübertragbarkeit. Unter Einstellungen › Meine Daten können Sie alle Ihre Daten herunterladen (JSON) und Ihr Konto löschen. Sie können uns außerdem schreiben und Beschwerde bei der CNIL (cnil.fr) oder bei der Aufsichtsbehörde des Mitgliedstaats Ihres Wohnsitzes einlegen."] },
        { h: "Sicherheit", p: ["Verschlüsselung bei der Übertragung (TLS), Trennung der Daten nach Konto (Row Level Security), private Speicherung der Dokumente, automatische Sicherungen."] },
      ],
    },
    terms: {
      title: "Allgemeine Nutzungs- und Verkaufsbedingungen",
      sections: [
        { h: "Sprache", p: ["Diese Übersetzung dient der Information. Im Zweifel gilt die französische Fassung."] },
        { h: "Gegenstand", p: ["Diese Bedingungen regeln die Nutzung der Website und der Apps von Geardown, einem elektronischen Flugbuch für Piloten."] },
        { h: "Konto", p: ["Sie sind für die Vertraulichkeit Ihrer Anmeldedaten und für die Richtigkeit der von Ihnen eingegebenen Angaben verantwortlich."] },
        { h: "Verantwortung des Piloten", p: ["Geardown ist ein Hilfsmittel. Die Berechnungen (Nachtzeit, fortlaufende Flugerfahrung, FTL, Fristen) dienen nur zur Orientierung. Der Pilot bleibt allein verantwortlich für die Führung seines Flugbuchs und die Einhaltung der Vorschriften (Part-FCL, ORO.FTL, Betriebshandbuch)."] },
        { h: "Assistent Roger", p: ["Roger ist ein von künstlicher Intelligenz verfasster Assistent. Seine Antworten, auch zu Wetter (METAR, TAF) und Vorschriften, dienen der Information und können Fehler enthalten: Sie ersetzen weder die amtlichen Quellen (AIP, NOTAM, Briefing des Betreibers, Rechtstexte) noch die Entscheidung des verantwortlichen Piloten. Roger beantwortet nur Fragen zu Geardown und zur Luftfahrt.", "Roger ist im Tarif Max enthalten, im kostenlosen Testzeitraum mit weniger Fragen; im Tarif Basic ist er nicht enthalten. Die Zahl der Fragen ist monatlich begrenzt; der Zähler wird in der App angezeigt. Missbrauch (themenfremde Fragen, Versuche, seine Regeln zu umgehen) kann zur Sperrung des Assistenten für das betroffene Konto führen.", "Siri und „Hey Roger“ sind Kurzbefehle zum Öffnen von Roger: Sie hängen von den Diensten von Apple ab, und die Spracherkennung kann eine Frage falsch verstehen; prüfen Sie die angezeigte Frage, bevor Sie sich auf die Antwort verlassen. Roger ändert Ihr Flugbuch oder Ihre Einstellungen nie ohne Ihre Bestätigung (Schaltfläche Anwenden oder Speichern des von ihm vorbereiteten Flugs)."] },
        { h: "Tarife und Preise", p: [`Basic: ${eur(P.basic.monthly, "de")} pro Monat oder ${eur(P.basic.yearly, "de")} pro Jahr. Max: ${eur(P.premium.monthly, "de")} pro Monat oder ${eur(P.premium.yearly, "de")} pro Jahr. Preise inkl. MwSt., in Euro, für Neukunden. Der Leistungsumfang jedes Tarifs ist auf der Seite Preise beschrieben.`, "Eine Preisänderung gilt nie für einen bereits bezahlten Zeitraum. Sie wird Ihnen mindestens 30 Tage vor Ihrer nächsten Verlängerung angekündigt, und Sie können vorher kündigen. Die ersten Abonnenten mit dem Gründerpreis behalten diesen Preis, solange sie ohne Unterbrechung abonniert bleiben."] },
        { h: "Kostenloser Testzeitraum", p: [`Jedes neue Konto erhält einen Testzeitraum von ${P.trialDays} Tagen, ohne Zahlungskarte. Am Ende des Testzeitraums wird nichts abgebucht: Um weiterhin Flüge zu erfassen, wählen Sie einen Tarif. Ohne Abonnement bleiben Ihre Daten einsehbar und exportierbar.`] },
        { h: "Abschluss und Zahlung auf der Website", p: ["Die Zahlung wird von Stripe abgewickelt. Das Abonnement beginnt mit der Bestätigung der Zahlung und verlängert sich automatisch am Ende jedes Zeitraums (Monat oder Jahr) zu dem für Sie geltenden Preis. Für jede Zahlung steht eine Rechnung zur Verfügung."] },
        { h: "Kündigung", p: ["Sie können jederzeit unter Einstellungen über die Schaltfläche „Abonnement verwalten oder kündigen“ kündigen. Die Kündigung wird zum Ende des bereits bezahlten Zeitraums wirksam; danach wird keine Verlängerung mehr abgebucht."] },
        { h: "Widerrufsrecht", p: ["Mit dem Abschluss des Abonnements verlangen Sie, dass der Dienst sofort beginnt.", "Sie haben ab Abschluss des Abonnements ein Widerrufsrecht von 14 Tagen (Artikel L221-18 ff. des französischen Verbrauchergesetzbuchs, Code de la consommation). Um es auszuüben, schreiben Sie an " + SITE.contactEmail + "."] },
        { h: "In der App abgeschlossene Abonnements", p: ["Ein im App Store oder bei Google Play abgeschlossenes Abonnement wird von Apple bzw. Google nach deren Bedingungen abgerechnet, verlängert und erstattet. Es wird in den Einstellungen Ihres Apple- bzw. Google-Kontos verwaltet und gekündigt."] },
        { h: "Beschwerden und Schlichtung", p: [`Für Beschwerden schreiben Sie bitte an ${SITE.contactEmail}. Wird keine Lösung gefunden, können Sie sich kostenlos an die Verbraucherschlichtungsstelle wenden: ${c.mediator}.`] },
        { h: "Ihre Daten", p: ["Ihre Daten bleiben Ihr Eigentum. Sie bleiben auch nach der Kündigung exportierbar."] },
        { h: "Anwendbares Recht", p: ["Es gilt französisches Recht. Kommt keine gütliche Einigung zustande, sind die Gerichte am Sitz des Herausgebers zuständig, vorbehaltlich der zwingenden Verbraucherschutzvorschriften Ihres Wohnsitzlandes."] },
      ],
    },
    cookies: {
      title: "Cookies",
      sections: [
        { h: "Sprache", p: ["Diese Übersetzung dient der Information. Im Zweifel gilt die französische Fassung."] },
        { h: "Verwendete Cookies", p: ["Geardown verwendet keine Werbe-Cookies und keine Analyse-Cookies von Drittanbietern.", "Nur unbedingt erforderliche Speicherung: Anmeldesitzung, Sprach- und Designeinstellung, lokale Flugbuch-Datenbank (IndexedDB) für die Offline-Nutzung.", "Da diese für den Dienst unerlässlich sind, ist keine Einwilligung erforderlich (Artikel 82 des französischen Datenschutzgesetzes, Loi Informatique et Libertés)."] },
        { h: "Reichweitenmessung", p: ["Um zu erfahren, wie viele Personen die Website täglich besuchen, setzt Geardown kein Cookie: Auf dem Server wird aus Datum, Netzwerkadresse und Browser eine Kennung berechnet und mit einem geheimen Schlüssel unumkehrbar gehasht. Sie ändert sich jeden Tag, ermöglicht es nicht, Sie von einem Tag zum nächsten zu verfolgen, und wird nie weitergegeben. Gespeichert werden, höchstens 13 Monate lang, nur diese Kennung, die Einstiegsseite, die Website, von der Sie kommen, und das Land. Browser, die darum bitten, nicht verfolgt zu werden (Global Privacy Control, Do Not Track), werden nicht gezählt. Wenn Sie über eine unserer Google-Anzeigen kommen, werden der Besuch und gegebenenfalls die Registrierung als von der Anzeige stammend gekennzeichnet, um deren Wirkung zu messen: ohne Cookies und ohne Rückmeldung an Google."] },
      ],
    },
  },
};
