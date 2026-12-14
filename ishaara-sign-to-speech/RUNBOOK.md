# ISHAARA Viva Runbook (40% Prototype)

## Launch in VS Code
1. Open project: `code /home/khubaib/ishaara-sign-to-speech`
2. Install deps (first time only): `npm install`
3. Start dev server: `npm run dev` (or VS Code task: `dev`)
4. Open the local URL shown by Vite (e.g. `http://localhost:5173/`) and allow camera access.

## Demo Steps
1. **Camera + landmarks**: Confirm live webcam feed, hand landmark overlay, and status pills (Camera/Hands/Model).
2. **Model Studio** (record/train/manage):
   - Select or add sign labels (low-sample labels < 30 are highlighted).
   - Record samples (click or hold-to-capture) while showing the sign.
   - If needed, use **Import JSON** to restore a backup dataset (`.json` export format). Dataset also auto-saves/restores via localStorage (with recovery scan).
   - Click **Train model** and show epoch/loss/accuracy status (training split only). Trained TFJS model is saved to `localstorage://ishaara-sign-model`.
3. **Translate** (live demo):
   - Click **Start prediction**.
   - Show stable sign predictions with confidence bar.
   - Demonstrate auto-speak / **Speak** for a sign, and **Speak Sentence** / Copy / Clear for the recognized sentence/history.
4. **Build check (optional)**: `npm run build` or VS Code task `build`.

## Key Files / Functions to Point To
- `src/App.tsx` (main single-view app logic/UI)
  - Landmark normalization/features: `normalizeHand()`, `landmarksToFeatureVector()`
  - Dataset persistence/recovery: `loadStoredPayload()`, `recoverDatasetFromLocalStorage()`, localStorage save effect (`ishaara:dataset:v1`)
  - Recording/import/export: `recordSample()`, `handleImport()`, `handleExport()`
  - Training: `trainModel()` (TFJS MLP, in-browser training, model save to localStorage)
  - Live prediction/smoothing: prediction loop in camera `renderLoop` + `predictFromFeatures()` (throttled, confidence threshold, stability/neutral reset)
  - Speech output: `speakLabel()`, `handleSpeak()`, `handleSpeakSentence()` (Web Speech API, cancel-before-speak, cooldown/stable-trigger behavior)
- `src/main.tsx` (React bootstrap)
- `vite.config.ts` / `package.json` (Vite + scripts/deps)

## [PLANNED] (Not Implemented in 40% Prototype)
- [PLANNED] 3D avatar signing output
- [PLANNED] Reverse sign (speech/text to sign)
- [PLANNED] Kiosk mode
- [PLANNED] Browser extension
- [PLANNED] Backend/sync (auth/database/cloud dataset/model sync)
