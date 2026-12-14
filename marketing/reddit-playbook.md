# Geardown on Reddit: playbook and ready-to-post drafts

Reddit is where pilots ask "which logbook app?", and AI assistants (ChatGPT, Perplexity, Google AI answers) quote
Reddit threads heavily when they answer that question. The goal is a few honest, useful threads that mention
Geardown, not ads.

## Before posting

1. **Account.** Post from your own account and say plainly you make Geardown. Anonymous "I found this great app"
   posts get spotted, removed, and hurt the brand in AI answers too.
2. **Warm it up.** Answer a few logbook / EASA / FTL questions with no link for 1–2 weeks first. Many subs filter
   new accounts with low karma.
3. **Read each sub's rules** (sidebar) before posting. Most aviation subs forbid self-promotion except in a weekly
   thread or with mod approval. When in doubt, message the mods first with the draft.
4. **Rule of thumb:** for every post that mentions Geardown, ten comments that don't.
5. **Lead with the free tools** (no account needed): they are genuinely useful and linking them is accepted far more
   often than linking a paid app.
6. **Reply to every comment** in the first 24 hours, including criticism. Threads with an engaged maker rank higher
   and get quoted more.
7. **Then add the profile to the site.** Once you have a Reddit profile you will keep, add it to `SITE.social` in
   `apps/web/src/config/site.ts` so it joins the Organization `sameAs`.

Where to look (check rules first): r/flying, r/aviation, r/airline_pilots, r/PilotTraining, r/SideProject and r/iosapps (self-promotion allowed), plus country subs (r/france, r/de) only in their
aviation threads.

---

## Draft 1: free night-time calculator (aviation subs, value first)

**Title:** I built a free night-time calculator that follows civil twilight along the route, not just at departure

> Logging night time always bugged me: most people take sunset at the departure airport, but EASA (FCL.010) and the
> FAA (14 CFR 1.1) both define night from the end of evening civil twilight, and on a long east-west leg it changes a
> lot along the way.
>
> So I made a calculator that walks the great-circle route minute by minute and counts the minutes flown with the
> sun more than 6° below the horizon. Airports + block times in UTC, no account:
> https://geardown.app/en/tools/night-time-calculator
>
> Disclosure: I make Geardown, the logbook app it comes from. The calculator is free and stays free.
> I'd love to know if it disagrees with what your operator's system logs. Edge cases (polar routes, flights
> right at twilight) are where I want to check it.

## Draft 2: EASA max FDP / recency (r/airline_pilots, r/flying)

**Title:** Free ORO.FTL.205 max FDP table + FCL.060 recency calculator (no sign-up)

> Two calculators I use myself, free and without an account:
> - Max basic FDP from report time and number of sectors, with the full ORO.FTL.205 table:
>   https://geardown.app/en/tools/max-fdp-calculator
> - Until when you can carry passengers under FCL.060(b), day and night, from your last landings:
>   https://geardown.app/en/tools/recency-calculator
>
> They don't replace your operator's FTL scheme (extensions, split duty and in-flight rest aren't included).
> Disclosure: I make Geardown, an electronic logbook; these are its own calculations. Feedback welcome, especially
> if you spot a case where the table reads differently.

## Draft 3: maker post (r/SideProject, r/iosapps, where promotion is allowed)

**Title:** I made an electronic pilot logbook that prints like the paper one examiners expect

> Pilots still keep paper logbooks largely because examiners know how to read them. So the core of Geardown is a
> PDF export laid out page by page like the EASA paper logbook (AMC1 FCL.050 columns, page totals, totals from
> previous pages), plus FAA and CASA layouts.
>
> Around that: night time from civil twilight along the route, licence/medical/recency reminders, roster import
> (iCal, CSV, roster PDFs) and FTL limits for airline crews. Web + iPhone, synced, works offline.
>
> - Web: https://geardown.app (30-day trial, no card)
> - iPhone: https://apps.apple.com/app/id6835045024
>
> [ADD 1–2 sentences on why you built it, in your own words: your own flying, a frustration with another app…]
>
> Happy to answer anything, including "why not just use a spreadsheet".

## Reply templates (for existing threads)

Only where the question really fits, and always with the disclosure.

**"Which logbook app should I use?"**
> Depends what you need. If you're EASA, check that the export follows the FCL.050 columns with page totals, because
> that's what an examiner flips through. Also check that night time comes from civil twilight rather than sunset,
> and that you can export everything (CSV + PDF) if you leave. Disclosure, I make one (Geardown); it has a 30-day trial
> with no card if you want to compare: https://geardown.app. LogTen and Flight Log are the other common picks.

**"How do I calculate night time for my logbook?"**
> For EASA and FAA logging, night starts at the end of evening civil twilight (sun 6° below the horizon), not at
> sunset, and it's per position along the route. There's a free calculator here (I made it, no account):
> https://geardown.app/en/tools/night-time-calculator. Note the FAA *recency* night is different: 1 h after sunset
> to 1 h before sunrise (61.57(b)).

**"Moving from LogTen / paper to an electronic logbook"**
> Export LogTen as tab-separated text, or carry your paper totals forward as one line, then check the totals match
> before you trust anything. I wrote up the steps here: https://geardown.app/en/blog/paper-to-electronic-logbook
> (disclosure: I make Geardown).

---

## What not to do

- No fake reviews, sock-puppet accounts or vote buying: Reddit bans the domain, and that sticks in AI answers.
- No cross-posting the same text to ten subs on the same day.
- No claims the site doesn't make (e.g. "accepted by DGAC/EASA": Geardown does not claim that).
