# ಕೃಷಿಸಂವರ್ಧಿ — Krishi Samvardhi

**Smart Sustainable Agriculture & AI Precision Farming Suite**

- **Live Production Website:** https://krishi-samvardhi.vercel.app
- **Source Repository:** https://github.com/rynaldsouza02-code/krishi-Sanjeevani
- **Framework:** Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS, Python 3.14

---

## 1. Overview

**Krishi Samvardhi (ಕೃಷಿಸಂವರ್ಧಿ)** is a bilingual (**English** & **Kannada / ಕನ್ನಡ**) Progressive Web App (PWA) built for farmers and agronomists across Karnataka. It combines **ConvNeXt-V2 + Google Gemini Vision** leaf disease diagnostics, **OpenRouter (`openai/gpt-4o`)** conversational advisory, machine-learning crop & fertilizer recommendation, APMC yield/revenue forecasting, and agrometeorological monitoring—with offline-capable client fallbacks and Text-to-Speech (TTS) audio readouts.

### Key Capabilities
- **Bilingual UI & Voice Readout:** Instant toggle between English and Kannada (`en` / `kn`), plus browser `speechSynthesis` (`en-IN` / `kn-IN`) audio readouts for leaf disease diagnoses.
- **PWA & Offline Support:** Configured with [public/manifest.json](public/manifest.json) and [public/sw.js](public/sw.js) so core crop recommendation, disease catalog lookup, and yield estimation remain usable under rural connectivity constraints.
- **Dark / Light Theme:** Persistent theme switching stored in `localStorage` (`agri-theme`).
- **District-Aware Baselines:** Pre-loaded agro-climatic zones, soil NPK/pH profiles, average rainfall, primary crops, and APMC price indices across 30 Karnataka district entries in [src/data/karnataka-districts.ts](src/data/karnataka-districts.ts).

---

## 2. System Architecture

```mermaid
flowchart TD
    UI["Next.js 14 Frontend (src/app/page.tsx)"] --> Nav["Navbar & Language/Theme/District Controls"]
    UI --> DiseaseUI["DiseaseDetector.tsx (Disease AI Tab)"]
    UI --> AgriBotUI["AgriBot.tsx (AgriBot Tab)"]
    UI --> CropUI["CropRecommender.tsx (Crop Rec Tab)"]
    UI --> YieldUI["YieldPredictor.tsx (Yield Tab)"]
    UI --> MonitorUI["RealtimeMonitoring.tsx (Govt Feed Tab)"]

    DiseaseUI --> Validator["foliage-validator.ts + convnext-v2.ts (Client Guardrail & 7x7 DWConv + GRN)"]
    DiseaseUI -->|"Mode: ConvNeXt-V2 + AI"| ApiDiagnose["/api/diagnose-disease"]
    DiseaseUI -->|"Mode: Py ConvNeXt-V2"| ApiPython["/api/python-diagnose"]
    DiseaseUI -->|"Mode: ConvNeXt-V2 GRN"| LocalML["ml-engine.ts (Offline Inference)"]

    ApiDiagnose -->|"GEMINI_IMAGE_API_KEY"| GeminiVision["Gemini 3.5 Flash Lite Vision API"]
    ApiDiagnose -->|"Fallback"| LocalML
    ApiPython --> PyCLI["python_services/detect_disease_cli.py"]
    PyCLI --> PyConvNeXt["convnextv2_model.py + leaf_disease_detector.py"]

    AgriBotUI --> ApiBot["/api/agribot"]
    ApiBot -->|"OPENROUTER_API_KEY"| OpenRouter["OpenRouter API (openai/gpt-4o -> openrouter/auto)"]
    ApiBot -->|"Fallback"| BotKnowledge["Built-in Karnataka Agri Knowledge Base"]

    MonitorUI --> ApiTelemetry["/api/telemetry"]
    CropUI --> LocalML
    YieldUI --> LocalML
```

---

## 3. Website Modules (7 Navigation Tabs)

| Tab | Component | Purpose |
| :--- | :--- | :--- |
| **Overview** | [Hero.tsx](src/components/Hero.tsx) & [DistrictSelector.tsx](src/components/DistrictSelector.tsx) | Landing overview and interactive Karnataka district baseline selector (soil type, NPK, pH, rainfall, APMC prices, and regional advisories). |
| **Govt Feed** | [RealtimeMonitoring.tsx](src/components/RealtimeMonitoring.tsx) | Live-updating agrometeorological telemetry dashboard polling `/api/telemetry` every 5 seconds with Recharts trend visualization and threshold alerts. |
| **Disease AI** | [DiseaseDetector.tsx](src/components/DiseaseDetector.tsx) | Multimodal leaf disease scanner powered by **ConvNeXt-V2** + **Gemini 3.5 Flash Lite Vision**, featuring strict leaf-only validation, 6 Karnataka sample presets, camera/file upload, and Kannada/English TTS. |
| **Crop Rec** | [CropRecommender.tsx](src/components/CropRecommender.tsx) | Multi-variable crop suitability scorer (`recommendCrops` in [ml-engine.ts](src/lib/ml-engine.ts)) computing suitability scores, expected revenue/acre, and Urea/DAP/MOP fertilizer dosages across 10 crops. |
| **Yield** | [YieldPredictor.tsx](src/components/YieldPredictor.tsx) | Harvest & revenue calculator (`predictYield` in [ml-engine.ts](src/lib/ml-engine.ts)) factoring acreage, district APMC prices, soil health score, irrigation type (`Rainfed`, `Drip`, `Canal/Borewell`), and sustainability index. |
| **AgriBot** | [AgriBot.tsx](src/components/AgriBot.tsx) | 24/7 bilingual conversational agricultural assistant backed by **OpenRouter (`openai/gpt-4o`)** with quick-prompt chips and formatted action steps. |
| **Pitch** | [ChallengeShowcase.tsx](src/components/ChallengeShowcase.tsx) | Built-in project brief and technical overview of the solution modules. |

---

## 4. Leaf Disease Scanner Architecture (ConvNeXt-V2 + Leaf-Only Guardrail)

The leaf scanner adapts **Meta AI ConvNeXt-V2** (`https://github.com/facebookresearch/ConvNeXt-V2` — *Co-designing and Scaling ConvNets with Masked Autoencoders*, CVPR 2023) in both TypeScript ([src/lib/convnext-v2.ts](src/lib/convnext-v2.ts)) and Python ([python_services/convnextv2_model.py](python_services/convnextv2_model.py)).

### Pipeline Stages
1. **Strict Botanical Leaf-Only Guardrail ([src/lib/foliage-validator.ts](src/lib/foliage-validator.ts) & [convnextv2_model.py](python_services/convnextv2_model.py)):**
   - Rejects **digital graphics, logos, screenshots, and documents** (high adjacent flat-pixel ratio or pure white/black backgrounds).
   - Rejects **human faces, skin, animals, vehicles, buildings, sky, and indoor scenes** lacking sufficient botanical chlorophyll Excess-Green (`ExG = 2G - R - B`).
   - Returns an explicit error banner and rejection panel in English and Kannada instead of producing false diagnoses.
2. **ConvNeXt-V2 Feature Extraction:**
   - **Stem:** `4×4` stride-4 patchification over 4 botanical channels (`Excess Green`, `Chlorosis Index`, `Necrosis Index`, `Luminance`) + Channels-Last `LayerNorm`.
   - **Depthwise Spatial Filtering:** `7×7` depthwise separable kernels tuned for concentric target rings, marginal stripes, spindle lesions, and fungal spore stippling.
   - **Global Response Normalization (GRN):** `Gx = ||X||_2`, `Nx = Gx / (mean(Gx) + eps)`, `out = gamma * (X * Nx) + beta + X`, computing **GRN Channel Selectivity**.
   - **FCMAE Spatial Anomaly:** Percentile ratio over GRN-activated spatial energy to score localized lesion foci (**FCMAE Mask Anomaly**).
3. **Multimodal Vision Diagnosis & Reference Catalog:**
   - When `GEMINI_IMAGE_API_KEY` is configured (server-side or via the optional modal override), `/api/diagnose-disease` invokes **`gemini-3.5-flash-lite`** (with fallback to `gemini-3.8-flash` and `gemini-flash-latest`) alongside ConvNeXt-V2 telemetry.
   - Includes 6 verified Karnataka crop disease profiles in [src/data/disease-database.ts](src/data/disease-database.ts):
     1. **Arecanut** — Fruit Rot / Koleroga (`Phytophthora meadii`)
     2. **Ragi (Finger Millet)** — Blast Disease (`Magnaporthe oryzae`)
     3. **Sugarcane** — Red Rot (`Colletotrichum falcatum`)
     4. **Cotton** — Pink Bollworm Damage (`Pectinophora gossypiella`)
     5. **Paddy (Rice)** — Bacterial Leaf Blight (`Xanthomonas oryzae`)
     6. **Tomato** — Early Blight (`Alternaria solani`)

---

## 5. API Endpoints Reference

| Route | Method | Description |
| :--- | :--- | :--- |
| `/api/diagnose-disease` | `POST` | Primary leaf scanner endpoint. Validates foliage, reads uploaded base64 or `/samples/...` images, calls Gemini Vision (`GEMINI_IMAGE_API_KEY`), and falls back to ConvNeXt-V2 local inference. |
| `/api/python-diagnose` | `GET`, `POST` | Spawns `python_services/detect_disease_cli.py` to execute the Python ConvNeXt-V2 + Gemini Vision pipeline (`POST` accepts `imageBase64` or `sampleId`). |
| `/api/agribot` | `GET`, `POST` | Chatbot endpoint. `GET` reports engine & key availability (`hasOpenRouterKey`, `hasGeminiKey`); `POST` routes queries to OpenRouter (`openai/gpt-4o` -> `openrouter/auto`), optional Gemini key, or the built-in Karnataka advisory engine. |
| `/api/telemetry` | `GET` | Returns simulated KSNDMC-style agrometeorological metrics (soil moisture, soil/ambient temp, humidity, NPK, pH, pest risk, solar radiation, and 7-hour trend). |

---

## 6. Python Services (`python_services/`)

- [python_services/convnextv2_model.py](python_services/convnextv2_model.py) — Official PyTorch `ConvNeXtV2`, `Block`, `GRN`, and `LayerNorm` definitions plus `ConvNeXtV2LeafScanner` (pure NumPy + PIL runtime engine).
- [python_services/leaf_disease_detector.py](python_services/leaf_disease_detector.py) — `GeminiLeafDiseaseDetector` / `ConvNeXtV2LeafDiseaseDetector` combining strict botanical validation, 6D ConvNeXt-V2 stage prototype matching, and `google-genai` Vision integration.
- [python_services/detect_disease_cli.py](python_services/detect_disease_cli.py) — CLI tool for diagnosing a leaf image directly from the terminal:
  ```bash
  python python_services/detect_disease_cli.py -i public/samples/tomato-early-blight.jpg
  ```
- [python_services/server.py](python_services/server.py) — Standalone Flask HTTP server (`GET /`, `POST /diagnose`) exposing `GeminiLeafDiseaseDetector` on port `5000`.

---

## 7. Environment Variables

Create a `.env.local` file in the project root (gitignored via `.gitignore`) and configure the same variables in **Vercel → Project Settings → Environment Variables**:

| Variable | Used By | Purpose |
| :--- | :--- | :--- |
| `OPENROUTER_API_KEY` | `/api/agribot` | OpenRouter API key (`sk-or-v1-...`) for AgriBot chat. |
| `OPENROUTER_MODEL` | `/api/agribot` | OpenRouter model ID (defaults to `openai/gpt-4o`, with automatic fallback to `openrouter/auto`). |
| `GEMINI_IMAGE_API_KEY` | `/api/diagnose-disease`, `/api/python-diagnose`, `leaf_disease_detector.py` | Google Gemini Vision API key dedicated exclusively to leaf image processing (`gemini-3.5-flash-lite`). |
| `GEMINI_API_KEY` | Optional fallback | Standard Gemini API key fallback if `GEMINI_IMAGE_API_KEY` is not set. |

> **Security:** Never commit `.env.local` or raw API keys to Git.

---

## 8. Local Setup, Docker & Deployment

### Local Development
```bash
# 1. Install Node.js dependencies
npm install

# 2. (Optional) Python dependencies for Py ConvNeXt-V2 mode
pip install numpy pillow requests google-genai flask

# 3. Start Next.js development server
npm run dev
```
Open http://localhost:3000 in your browser.

### Production Build
```bash
npm run build
npm run start
```

### Docker
A multi-stage `node:20-alpine` configuration is provided in [Dockerfile](Dockerfile) (`output: "standalone"` in [next.config.mjs](next.config.mjs)) and [docker-compose.yml](docker-compose.yml):
```bash
docker compose up --build
```

### Vercel Deployment
The project is configured in [vercel.json](vercel.json) (`framework: "nextjs"`, region `bom1`, security headers, and `/sw.js` service worker headers) and auto-deploys from the `main` branch of https://github.com/rynaldsouza02-code/krishi-Sanjeevani to https://krishi-samvardhi.vercel.app.

---

## 9. Project Structure

```text
AI-argiculurtal/
├── public/
│   ├── manifest.json              # PWA manifest
│   ├── sw.js                      # Service worker for offline caching
│   └── samples/                   # 8 reference Karnataka crop leaf JPEGs
├── python_services/
│   ├── convnextv2_model.py        # ConvNeXt-V2 (GRN + FCMAE + 7x7 DWConv) & leaf filter
│   ├── leaf_disease_detector.py   # Python detector + Gemini Vision fusion
│   ├── detect_disease_cli.py      # CLI wrapper called by /api/python-diagnose
│   └── server.py                  # Standalone Flask API server
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── agribot/route.ts          # OpenRouter (openai/gpt-4o) + Gemini + fallback
│   │   │   ├── diagnose-disease/route.ts # Gemini 3.5 Flash Lite Vision + ConvNeXt-V2
│   │   │   ├── python-diagnose/route.ts  # Child-process bridge to Python CLI
│   │   │   └── telemetry/route.ts        # Live KSNDMC-style telemetry feed
│   │   ├── globals.css
│   │   ├── layout.tsx
│   │   └── page.tsx               # 7-tab single-page suite shell
│   ├── components/
│   │   ├── AgriBot.tsx
│   │   ├── ChallengeShowcase.tsx
│   │   ├── CropRecommender.tsx
│   │   ├── DiseaseDetector.tsx
│   │   ├── DistrictSelector.tsx
│   │   ├── Footer.tsx
│   │   ├── Hero.tsx
│   │   ├── Navbar.tsx
│   │   ├── RealtimeMonitoring.tsx
│   │   └── YieldPredictor.tsx
│   ├── data/
│   │   ├── disease-database.ts    # ICAR/UAS-referenced Karnataka crop disease catalog
│   │   └── karnataka-districts.ts # 30 Karnataka district agro-climatic & APMC baselines
│   └── lib/
│       ├── convnext-v2.ts         # TypeScript ConvNeXt-V2 forward-pass & telemetry engine
│       ├── foliage-validator.ts   # Strict botanical chlorophyll & non-leaf rejection filter
│       └── ml-engine.ts           # Crop recommendation, yield forecast, & offline diagnosis
├── Dockerfile
├── docker-compose.yml
├── next.config.mjs
├── package.json
├── tailwind.config.ts
└── vercel.json
```
