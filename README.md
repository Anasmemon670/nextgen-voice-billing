# NextGen AI Solutions — Voice POS Web App

Professional voice-activated billing web app with **Urdu (ur-PK)** and **English (en-US)** support, smart weight parsing, and a mobile-ready bill UI.

## Tech stack

- **React** (Vite)
- **Tailwind CSS**
- **Web Speech API** (browser speech recognition)

## Run locally

```bash
npm install
npm run dev
```

Open the URL shown (e.g. `http://localhost:5173`). Use **Chrome** or **Edge** for best Web Speech API support.

## Features

- **Tech branding:** NextGen AI Solutions, tagline, Bill ID like `#AI-2026-001`
- **Voice:** Switch language between English and اردو (Urdu). Tap mic to speak.
- **Smart weights:** Say **Aadha** (0.5 kg), **Paao** (0.25 kg), **Dedh** (1.5 kg), or e.g. "2 kilo Rice".
- **Examples:**  
  - "Aadha kilo Chawal 200" → 0.5 kg Chawal, rate 200  
  - "Paao kilo Daal" → 0.25 kg Daal (enter rate in table)  
  - "Dedh kilo Sugar 150" → 1.5 kg Sugar, rate 150
- **Bill table:** Product | Weight (kg) | Rate | Subtotal. Edit rate per row; grand total in highlighted footer.
- **Mic:** Siri/Assistant-style glowing animation while listening.
- **Responsive:** Layout and touch targets tuned for mobile; works on desktop too.

## Build

```bash
npm run build
```

Output is in `dist/`. Deploy to any static host.
