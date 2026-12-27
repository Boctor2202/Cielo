// Texts of the getting-started video, one caption per beat (a beat = one gesture in the app).
const CH=['account','profile','medical','import','roster','flight','sign','tour'];
// camera per beat: [zoom, first visible point of the screen (in app points)]
const ZOOM={a2:[1.36,60],a3:[1.36,260],a4:[1.36,60],p2:[1.36,170],m2:[1.36,190],i2:[1.3,40],r2:[1.3,60],f2:[1.36,170],f3:[1.3,170],f4:[1.36,60],s1:[1,0]};
const TEXT={
en:{intro:['Getting started<br>with <span class="g">Geardown</span>','The user guide, in 8 steps'],
 steps:['Your account','Your profile','Your medical','Your old flights','Your roster','Log a flight','Your signature','The rest of the app'],
 caps:{a1:'Open the app and tap <span class="g">Create my account</span>',a2:'Accept the terms, then choose Apple, Google or e-mail',a3:'Enter your e-mail and a password',a4:'Type the 6-digit code you receive by e-mail',a5:'30 days free, no card. Now follow the <span class="g">checklist</span>',
 p1:'Tap <span class="g">Complete your profile</span>',p2:'Fill in your name and home base, then save',p3:'Account › Flight entry: choose your licensing authority',
 m1:'Tap <span class="g">+</span> to add a document, or take a photo of it',m2:'Enter the exam date: the expiry is worked out',m3:'Saved. You see when to revalidate, and get reminders',
 i1:'Bring in your logbook: photo, PDF, CSV or Excel',i2:'Check the totals before anything is saved',i3:'Tap <span class="g">Import</span>: your hours are in',
 r1:'Open <span class="g">Connect your roster link</span>',r2:'Paste your calendar link, then tap Subscribe',r3:'Your next flights are there, and stay up to date',
 f1:'Tap the green <span class="g">+</span> after a flight',f2:'Enter the airports and block times, in UTC',f3:'Choose the aircraft and your function',f4:'Total, night, IFR and landings are worked out',f5:'Press <span class="g">Save</span>: three greens, it is logged',
 s1:'Draw your signature once: it signs your flights and exports',
 t1:'<span class="g">Logbook</span>: every flight, searchable',t2:'<span class="g">Account › Export</span>: PDF, CSV or Excel, any time',t3:'<span class="g">Career</span>: statistics, recency, goals, CV',t4:'<span class="g">Activity</span>: roster, FTL, layovers, radar',t5:'Stuck? <span class="g">Ask Roger</span>, the round button'},
 outro:['You are ready to fly','30 days free, no card needed']},
fr:{intro:['Bien démarrer<br>avec <span class="g">Geardown</span>','Le mode d’emploi, en 8 étapes'],
 steps:['Votre compte','Votre profil','Votre médical','Vos anciens vols','Votre planning','Noter un vol','Votre signature','Le reste de l’app'],
 caps:{a1:'Ouvrez l’app et touchez <span class="g">Créer mon compte</span>',a2:'Acceptez les conditions, puis Apple, Google ou e-mail',a3:'Entrez votre e-mail et un mot de passe',a4:'Tapez le code à 6 chiffres reçu par e-mail',a5:'30 jours gratuits, sans carte. Suivez la <span class="g">liste</span>',
 p1:'Touchez <span class="g">Compléter votre profil</span>',p2:'Indiquez votre nom et votre base, puis enregistrez',p3:'Compte › Saisie des vols : choisissez votre autorité',
 m1:'Touchez <span class="g">+</span> pour ajouter un document, ou photographiez-le',m2:'Entrez la date d’examen : l’échéance est calculée',m3:'C’est noté. Vous voyez quand renouveler, avec des rappels',
 i1:'Reprenez votre carnet : photo, PDF, CSV ou Excel',i2:'Vérifiez les totaux avant d’enregistrer',i3:'Touchez <span class="g">Importer</span> : vos heures sont là',
 r1:'Ouvrez <span class="g">Connecter le lien de votre planning</span>',r2:'Collez le lien de votre calendrier, puis S’abonner',r3:'Vos prochains vols sont là, et restent à jour',
 f1:'Touchez le <span class="g">+</span> vert après un vol',f2:'Entrez les aéroports et les heures bloc, en UTC',f3:'Choisissez l’avion et votre fonction',f4:'Total, nuit, IFR et atterrissages sont calculés',f5:'Touchez <span class="g">Enregistrer</span> : trois vertes, c’est noté',
 s1:'Tracez votre signature une fois : elle signe vols et exports',
 t1:'<span class="g">Carnet</span> : tous vos vols, avec la recherche',t2:'<span class="g">Compte › Export</span> : PDF, CSV ou Excel, à tout moment',t3:'<span class="g">Carrière</span> : statistiques, expérience récente, CV',t4:'<span class="g">Activité</span> : planning, FTL, escales, radar',t5:'Une question ? <span class="g">Demandez à Roger</span>, le bouton rond'},
 outro:['Tout est prêt, bons vols','30 jours gratuits, sans carte']}};
