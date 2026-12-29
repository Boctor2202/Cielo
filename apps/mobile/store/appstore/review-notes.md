SCREEN RECORDING (iPhone, latest iOS):
https://drive.google.com/file/d/1zTVDf5SG4yU_SuzyVKVPANVhrgZDuknW/view
It shows sign-up, sign-in with the demo account, logging a flight, the subscription purchase sheet and account deletion.

1. PURPOSE AND AUDIENCE
Geardown is an electronic pilot logbook for airline, business and private pilots, students and flight instructors. Pilots must keep a record of every flight (EASA FCL.050, FAA 14 CFR 61.51). Geardown replaces the paper logbook: the pilot logs flights, the app computes totals (night, PIC, IFR…), tracks licence and medical expiry and recent experience, and exports the logbook in EASA, FAA, CASA, UK CAA and Transport Canada layouts. It also imports past flights from airline statements, other logbook apps, CSV/Excel or photos of a paper logbook.

2. HOW TO ACCESS THE MAIN FEATURES
Demo account (fields above): demo@geardown.app. It belongs to a fictional A320 first officer (Thomas Mercier) with a year of flights, licences and a medical already filled in. All data is fictional.
- Home: totals, recent experience, expiries, FTL totals.
- Logbook tab: the flights; the + button logs a new flight (type a registration such as F-HGDX to see the auto-fill).
- Import: Logbook tab > Import.
- Subscription: tap the account button (top right of the Home screen) > Subscription. Basic or Max, monthly or yearly, sold with In-App Purchase (auto-renewable subscriptions, submitted with this version).
- Account deletion: account button (top right) > "My account" > Delete my account.
- Roger, the AI assistant (Max plan): the round robot button floating over the tabs. Hold the microphone to dictate; the speaker icon reads answers aloud. Siri: "Hey Siri, ask Roger". Optional "Hey Roger" wake phrase (Account > Settings, off by default, on-device recognition, only while the app is on screen). Try "my next flights".
- Widgets (new in 1.2): sign in, open the Home tab once, then touch and hold the iPhone Home Screen > Edit > Add Widget > Geardown (ten widgets; several also for the Lock Screen). They only show the pilot's own logbook and roster. The Live Activity shows today's rostered duty from one hour before report until release; it can be turned off in Account > Settings.
Every new account gets 30 days of the Max plan for free, without any payment details; the subscriptions themselves have no free trial. The demo account has the Max plan, so every feature is unlocked without purchase.

3. EXTERNAL SERVICES
- Supabase: account, sign-in and database (sync between devices).
- Sign in with Apple and Google Sign-In.
- Apple In-App Purchase, through RevenueCat, for the subscriptions.
- Anthropic (Claude API): reads imported documents to extract flights (reviewed by the pilot before saving), and writes Roger's answers. Roger only answers about the pilot's logbook, Geardown and aviation (off-topic questions are refused), never changes data itself (changes are shown with an Apply button), and every answer has a "Report this answer" link. Speech: Apple's speech recognition and voices.
- Aviation data: aviationweather.gov (METAR/TAF), OpenAIP (airports), adsb.lol and FlightAware AeroAPI (flight positions and the "fill from ADS-B" feature), planespotters.net (aircraft photos).
- Google Places: places near the crew hotel on layovers.
- Job offers: public feeds of airlines and recruiters.
- Resend: transactional e-mails (sign-up code, reminders).

4. REGIONAL DIFFERENCES
The app works the same in every region. It is available in English, French, Spanish and German. The logbook layouts cover several aviation authorities (EASA, FAA, CASA, UK CAA, Transport Canada); the pilot chooses the one that applies.

5. REGULATED INDUSTRY
Geardown is a personal record-keeping tool for the pilot. It does not operate flights, is not an operator system and does not replace an operator's approved tools: the flight time limitation (FTL) figures are indicative and labelled as such in the app. No authority approval is required to keep a personal logbook electronically.

6. USER-GENERATED CONTENT
There is no public user-generated content: no feed, no messaging between users. A pilot can send a private signing link to an instructor or captain, who signs the pilot's own flights; the link works once and expires after 14 days.
