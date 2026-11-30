# Saathi: a voice-first daily wellbeing call for elders (prototype)

Healthcare access. A simulated daily call where an elder answers by speaking Hindi or Hinglish, and the family sees a careful summary with Routine, Attention or Urgent levels.

## Run it
    docker compose up --build
Open http://localhost:3000. No keys, no `.env` file and no backend are needed.
(Or just open `index.html` in Chrome.)

## Core flow
1. Tick the consent boxes (calls and family sharing are separate).
2. Start a simulated call, tap Answer.
3. Say if you took your medicine, how you feel, and a reading such as "BP 150 over 95". Saathi reads it back; say "nahi, 140 over 95" to correct it. A reading is saved only after you confirm it.
4. Read the family dashboard. Say "seene mein dard" to see the Urgent flow: one family member claims the alert, and it stays open until marked resolved.

## What is simulated
Calls, notifications, the 2-minute backup timer and call outcomes (phone off, network failure). Speech uses the browser Web Speech API (`hi-IN`; Chrome works best). A typed fallback works at every step. Data is sample or self-reported and stored in `localStorage`; this is not a secure health-record system. Alert limits are illustrative, not medical advice.

## Safety rules built in
Everything is self-reported. No diagnosis or medicine advice. A missed or declined call is never an emergency. Saathi never claims an ambulance was sent and cannot detect a fall if the elder cannot speak.

## Environment variables
None. Saathi needs no API keys and no `.env` file. `.env.example` is included only to show this.
