# App Store subscriptions — Geardown

The product IDs below are already set up in RevenueCat (project "Geardown", app "Geardown iOS", bundle
`app.geardown.logbook`). Each one is attached to its entitlement (`basic` or `premium`) and to its package in
the current offering (`default`). The App Store side has to use **exactly** these IDs.

## Subscription group

| Field | Value |
|---|---|
| Reference name | Geardown |
| Display name (EN / FR) | Geardown / Geardown |

Levels (Apple: level 1 = highest; moving up is an upgrade, applied at once; moving down applies at renewal):

1. Max (yearly and monthly)
2. Basic (yearly and monthly)

## The four subscriptions

| Reference name | Product ID | Duration | Price (France, base) | Level |
|---|---|---|---|---|
| Max yearly | `geardown_max_yearly` | 1 year | 89,99 € | 1 |
| Max monthly | `geardown_max_monthly` | 1 month | 8,99 € | 1 |
| Basic yearly | `geardown_basic_yearly` | 1 year | 39,99 € | 2 |
| Basic monthly | `geardown_basic_monthly` | 1 month | 3,99 € | 2 |

Pricing: choose France (EUR) as the base country and let Apple work out the other countries. Same prices as
the website (Stripe), all taxes included.

**No introductory offer.** The 30-day trial runs on the account from sign-up, with no card. An App Store free
trial on top would give 60 days, and would not match the in-app texts ("charged at confirmation of purchase").

## Localisations (display name ≤ 30, description ≤ 45 characters)

| Product ID | EN name | EN description | FR name | FR description |
|---|---|---|---|---|
| `geardown_basic_monthly` | Basic monthly | Logbook, imports, PDF exports and recency | Basic mensuel | Carnet, imports, exports PDF et récence |
| `geardown_basic_yearly` | Basic yearly | Logbook, imports, PDF exports and recency | Basic annuel | Carnet, imports, exports PDF et récence |
| `geardown_max_monthly` | Max monthly | Roster, FTL, layovers, radar, CV and audit | Max mensuel | Roster, FTL, escales, radar, CV et audit |
| `geardown_max_yearly` | Max yearly | Roster, FTL, layovers, radar, CV and audit | Max annuel | Roster, FTL, escales, radar, CV et audit |

## Review information (each subscription)

- **Screenshot**: the "Choose a plan" screen of the app (Account › Subscription), the same one for all four.
- **Review notes**: "Sign in with the demo account given in App Review Information. The plans are on
  Account › Subscription. The 30-day trial is granted to the account at sign-up, without payment; the
  subscriptions themselves have no free trial."

## Once they exist in App Store Connect

1. Submit them **with the app version** (first subscriptions must go to review together with a build).
2. RevenueCat reads them through its App Store Connect key (already configured): the products' duration then
   shows in RevenueCat, which confirms the link.
3. Test a purchase in TestFlight (sandbox): the RevenueCat webhook marks the pilot as Basic or Max.
