# Saathi 📞
### A Voice-First Daily Wellbeing Call for Elders

❤️ Healthcare access, made simpler for elders.

Saathi is a simulated daily wellbeing call that allows elders to respond naturally in Hindi or Hinglish. Their family can view a careful summary of their wellbeing, categorized into **Routine, Attention, or Urgent** levels.

## 🚀 Run it

```bash
docker compose up --build
```

Open [http://localhost:3000](http://localhost:3000).

No API keys, `.env` file, or backend setup required.

Alternatively, simply open `index.html` in Chrome.

## 🔄 Core Flow

1. **Give consent:** Tick the consent boxes. Call consent and family-sharing consent are separate.
2. **Start a call:** Start a simulated call and tap Answer.
3. **Talk to Saathi:** Share whether you took your medicine, how you're feeling, and a reading such as "BP 150 over 95".
4. **Confirm readings:** Saathi reads the value back. You can correct it by saying "nahi, 140 over 95". A reading is saved only after confirmation.
5. **Family dashboard:** View the daily wellbeing summary.
6. **Urgent alerts:** Say "seene mein dard" to trigger the Urgent flow. One family member can claim the alert, which remains open until marked resolved.

## 🧪 What is Simulated?

- Calls, notifications, and call outcomes.
- A 2-minute backup timer.
- Phone-off and network-failure scenarios.
- Speech recognition using the browser Web Speech API (`hi-IN`; Chrome works best).
- Typed fallback available at every step.
- Sample and self-reported data stored in `localStorage`.

**Note:** This is a prototype, not a secure health-record system. Alert thresholds are illustrative and are not medical advice.

## 🛡️ Safety Rules Built In

- All information is self-reported.
- No diagnosis or medication advice.
- A missed or declined call is never treated as an emergency.
- Saathi never claims that an ambulance has been sent.
- Saathi cannot detect a fall or emergency if the elder is unable to speak.

## ⚙️ Environment Variables

None required.

Saathi needs no API keys and no `.env` file. An `.env.example` file is included for reference only.
