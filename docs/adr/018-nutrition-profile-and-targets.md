# ADR 018 — Nutrition profile, daily targets and progress

- Status: Accepted (step 1: the account holder; household profiles are a separate decision)
- Date: 2026-11-26

## Context

The product owner asked for:

- onboarding questions about the person: sex, date of birth, height, weight, training and
  activity;
- daily calorie and macro needs computed from them;
- progress tracked over time, with the app asking from time to time whether anything changed;
- editing all of it later.

Body data and fitness goals are health-related personal data (Serbian data protection law,
GDPR-like). Calorie advice must not read as medical advice.

## Decision

- **Opt-in with explicit consent.** Onboarding asks "Želite li preporuku kalorija?". "Preskoči"
  skips every body question. "Da" requires a consent checkbox, whose version is stored
  (`NUTRITION_CONSENT_VERSION`); the API refuses to save without consent.
- **Data:**
  - `NutritionProfile` (one per user): sex (male/female/prefer not to say), date of birth,
    height, daily activity, training days and type, goal (lose/maintain/gain),
    pregnant-or-breastfeeding, reminder interval;
  - `BodyMeasurement`: weight (and height when it changed), with its source (onboarding,
    profile, reminder).
- **Targets** (`calc/targets.ts`, unit-tested):
  - BMR by Mifflin–St Jeor; "prefer not to say" uses the average of the male and female
    constants;
  - × an everyday factor (1.2–1.65), + training days × a factor by type, capped at 2.0;
  - lose = −15%, but never below max(BMR, 1500 / 1200 / 1350 kcal); gain = +10%;
  - **no deficit** while pregnant or breastfeeding, or when BMI < 18.5 (the reason is shown);
  - **no targets under 18**;
  - protein 1.2–2.0 g/kg by training and goal, fat 28% of kcal, carbohydrates the rest;
    rounded to 10 kcal;
  - every screen says it is an estimate, not medical advice.
- **Package fit** (`GET /v1/me/nutrition/recommendation`):
  - average kcal per meal slot and portion size, from the approved nutrition snapshots of the
    published menu at the customer's kitchen (next 14 days);
  - each package × size is estimated and shown as a share of the target;
  - the pick is the fullest option between 70% and 105%, otherwise the one closest to 85%;
  - a slot without nutrition data excludes the package rather than being guessed;
  - the meal step preselects the pick and labels it "Preporuka za vas".
- **Progress** ("Moji ciljevi" under Profil):
  - targets;
  - a weight chart and history table;
  - "Dodaj merenje", editing every field;
  - reminder every 2/4/8 weeks or never (4 by default after onboarding);
  - "Obriši podatke o telu", which deletes the profile and all measurements.
- **Reminder:** the home page asks "Da li se nešto promenilo?" when the interval has passed since
  the last measurement. "Ništa se nije promenilo" snoozes it for one interval.
- **Privacy:**
  - included in the data export;
  - deleted on anonymisation;
  - only that consent was given is audited, never the values;
  - read only for the signed-in user.

## Consequences

- Customers get a concrete answer to "which package and portion?" based on real menu calories.
- **Not done:**
  - household profiles (several people, own addresses and allergens, combined payment) need
    their own design (ADR to follow);
  - e-mail reminders;
  - the native app screens;
  - the consent text must be reviewed by the lawyer before launch (launch readiness).
