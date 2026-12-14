# DILEMMA SLAYER // 8-Bit Decision Engine

A neo-brutalist, 8-bit decision analysis web application powered by Google Gemini structured outputs, dynamic priority weighting, cognitive bias checks, and an offline heuristic fallback.

Created by **Jafphet Grengia**.

---

## Features

- **Multi-Option Analysis (2–6 Options):** Compare two choices head-to-head or expand up to six options (`Option A` through `Option F`) with live weighted scoring.
- **Auto Mode & Option Detection:** Toggle **Auto Mode** or click **Auto-Fill / Auto-Add from Question** to automatically detect and populate option fields directly from your dilemma prompt.
- **Dynamic Priority Weights:** Gemini (and the offline heuristic engine) generates 5 criteria and priority weights (`1–10`) tailored to your specific question. Adjust sliders, add custom criteria, or reset back to recommended weights at any time.
- **4-Tab Deep-Dive Workspace:**
  1. **Pros / Cons & Matrix:** Edit pros/cons, cycle impact weights, and adjust criterion scores directly.
  2. **Future & SWOT:** Inspect Strengths, Weaknesses, Opportunities, and Threats alongside `10 Days / 10 Months / 10 Years` projections.
  3. **Blind-Spot Lab:** Stress-test your favorite with Devil's Advocate counter-arguments, reversibility ratings, and cognitive bias alerts.
  4. **Tiebreaker & Hybrid:** Flip an 8-bit tiebreaker coin or adopt a synthesized hybrid **Option C** path.
- **Gamified Hindsight Log:** Lock in decisions, earn XP and badges, and revisit past calls later to record outcomes (`Good Call` or `Lesson Learned`).
- **Offline Heuristic Mode:** Run 100% locally with zero API calls or quota limits whenever you prefer.

---

## Two-Tier API Access & Security

All Gemini API requests are proxied through the Express backend (`server.ts`) so the host's `GEMINI_API_KEY` is never exposed to the browser bundle:

1. **Free Demo Tier (Default):** Visitors without their own key receive **3 free Gemini analyses per day** (plus 6 Auto-Fill option suggestions per day) per IP address, resetting at UTC midnight.
2. **Bring Your Own Key (BYOK):** Visitors can paste their own free Google AI Studio key (`https://aistudio.google.com/apikey`) in **Engine Settings** to unlock unlimited analyses.
   - Keys are sent over HTTPS in the `x-gemini-api-key` header solely to proxy each request and are **never logged or persisted on the server**.
   - Users choose how their browser holds the key: **Memory Only** (recommended default, wiped on refresh), **Tab Session** (`sessionStorage`), or **Remember on Device** (`localStorage`).
   - An in-app **API GUIDE** modal walks visitors through getting a key safely and avoiding common leaks.

---

## Quick Start

### Prerequisites

- **Node.js 22+** (required for native TypeScript execution on `npm start`)
- Optional: A free Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey)

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

Copy `.env.example` to `.env` and add your server key (optional if using BYOK or Offline Heuristic mode):

```bash
cp .env.example .env
```

```env
GEMINI_API_KEY="your_gemini_api_key_here"
```

> **Note:** `.env*` files are ignored by `.gitignore`. Never commit `.env` or hardcode API keys in source files.

### 3. Run in development

```bash
npm run dev
```

The Express + Vite dev server starts on `http://localhost:3000`.

### 4. Build and run in production

```bash
npm run build
npm start
```

---

## Available Scripts

| Script | Description |
| --- | --- |
| `npm run dev` | Starts the Express backend with Vite middleware in development on port `3000`. |
| `npm run build` | Builds the production frontend bundle into `dist/`. |
| `npm start` | Serves the production build and API routes via `node server.ts`. |
| `npm run lint` | Runs TypeScript type checking (`tsc --noEmit`). |
| `npm run clean` | Removes build artifacts (`dist/`). |

---

## Project Structure

```text
.
├── server.ts                  # Express API proxy, daily IP quota limiter & Gemini SDK integration
├── index.html                 # HTML entry & metadata
├── package.json               # Dependencies and npm scripts
├── .env.example               # Environment variable template
└── src/
    ├── App.tsx                # Main application state, draft persistence & layout
    ├── index.css              # Tailwind CSS v4 & neo-brutalist 8-bit styling
    ├── types/dilemma.ts       # Shared TypeScript interfaces
    ├── services/
    │   ├── geminiService.ts   # Client API client & heuristic fallback router
    │   └── heuristicEngine.ts # Offline scoring, presets & option suggestion engine
    ├── hooks/
    │   └── usePlayerProgress.ts # XP, levels, badges & Hindsight Log state
    ├── utils/scoring.ts       # Weighted score calculations & option labels
    └── components/
        ├── ApiGuideModal.tsx      # BYOK & API key security guide modal
        ├── BadgesModal.tsx        # Achievement badges modal
        ├── BlindSpotLab.tsx       # Devil's advocate, reversibility & bias lab
        ├── DilemmaInput.tsx       # Question, dynamic options & Auto Mode controls
        ├── EngineSettingsModal.tsx # Engine mode, model & BYOK key settings
        ├── HeaderHud.tsx          # Top HUD bar, XP, log & guide controls
        ├── LogModal.tsx           # Decision history & hindsight review modal
        ├── PrioritySliders.tsx    # Dynamic criteria & priority weight sliders
        ├── TiebreakerTab.tsx      # Coin flip & hybrid Option C generator
        ├── VerdictPanel.tsx       # Live winner banner & weighted totals
        └── WorkspaceTabs.tsx      # 4-tab analysis workspace
```

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Tailwind CSS v4, Lucide Icons
- **Backend:** Express, Node.js, `@google/genai` SDK (`gemini-3.5-flash-lite` / `gemini-4-hydrogen`)
- **Build Tooling:** Vite, `tsx`

---

## Author

**Jafphet Grengia**
