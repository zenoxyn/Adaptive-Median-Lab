<div align="center">

![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-646CFF?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-06B6D4?logo=tailwindcss&logoColor=white)
![Canvas 2D](https://img.shields.io/badge/HTML5_Canvas-E34F26?logo=html5&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-000000?logo=vercel&logoColor=white)

</div>

# Adaptive Median Lab — Real-Time Web Demo

**Interactive browser-based comparison of Standard Median Filter (SMF) and Adaptive Median Filter (AMF) for removing salt & pepper noise in real time, adapted from [`zenoxyn/adaptive-median-filter`](https://github.com/zenoxyn/adaptive-median-filter) and ready to deploy on Vercel.**

## Overview

A real-time Digital Image Processing (PCD) web workbench that ports the Python/OpenCV experiments from `zenoxyn/adaptive-median-filter` into pure client-side TypeScript. Users can upload their own images or test built-in benchmark datasets, adjust salt & pepper noise and kernel parameters live, and inspect **MSE**, **PSNR (dB)**, **Stage A/B diagnostics**, and **computation time (ms)** directly in the browser with zero server round-trips.

## Features

### 1. Real-Time Interactive Lab

- **Custom image upload & drag-and-drop**: upload PNG, JPG, BMP, or WebP images (with configurable max working resolution `256px` / `512px` / `768px`)
- **4 standard test datasets**: `Lenna`, `Cameraman`, `MRI Brain`, and `Fingerprint` bundled in `public/dataset/`
- **Live parameter controls**: adjust noise density (`0%–80%`), SMF kernel size (`3×3` / `5×5` / `7×7` / `9×9`), AMF `Smax` (`5×5` / `7×7` / `9×9` / `11×11`), random seed, and processing mode (**Grayscale** or **RGB Color**)
- **4-panel & split-slider views**: inspect Original, Salt & Pepper, SMF, and AMF side by side, drag an interactive before/after split divider, or click any panel to open the pixel-probe zoom modal and download PNG outputs

### 2. Real-Time Telemetry & Stage A/B Diagnostics

- Live comparison table and proportional bar chart for **MSE**, **PSNR (dB)**, and **execution time (ms)**
- Internal AMF behavior metrics: percentage of original pixels preserved in Stage B, pixels replaced by `Zmed`, windows expanded beyond `3×3`, and average window size

### 3. Batch Benchmark Results & Theory Tabs

- **Hasil Eksperimen**: displays the original 16-row batch benchmark from `output/results.csv` (`Lenna`, `Cameraman`, `MRI Brain`, `Fingerprint` at 20% and 40% noise) with interactive PSNR/MSE charts and noise-level filters
- **Teori & Algoritma**: explains salt & pepper impulse noise, SMF vs. AMF Stage A / Stage B logic, evaluation formulas, and static Vercel deployment

## How the Methods Work

### Standard Median Filter (SMF)

Replaces **every pixel** with the median of a fixed window (e.g. `3×3`) using a sliding 256-bin histogram. It is very fast, but clean pixels are altered as well, slightly softening fine edges. At high noise density (`≥ 40%`), a `3×3` window still leaves visible noise specks.

### Adaptive Median Filter (AMF)

Uses a window that expands dynamically from `3×3` up to `Smax` (default `7×7`) via an incremental ring histogram in two stages (Gonzalez & Woods):

- **Stage A**: checks whether the local median (`Zmed`) is not impulse noise (`Zmin < Zmed < Zmax`). If it is still noise, the window grows by `2` until `Smax`.
- **Stage B**: checks whether the center pixel (`Zxy`) is not noise (`Zmin < Zxy < Zmax`). If clean, the original pixel is preserved; if corrupted, it is replaced with `Zmed`.

This preserves sharp edges and suppresses dense impulse noise far better than SMF.

## Sample Results (Batch Benchmark)

Average performance across the 4 test images (from the original `output/results.csv`):

| Noise Level | Method | Avg. MSE | Avg. PSNR (dB) |
| ----------- | ------ | -------- | -------------- |
| 20% | SMF 3×3 | 1593.79 | 22.75 |
| 20% | AMF | 1577.63 | **24.18** |
| 40% | SMF 3×3 | 2941.40 | 15.62 |
| 40% | AMF | **2083.27** | **22.09** |

At high noise (**40%**), AMF achieves an average PSNR gain of **+6.47 dB** over SMF 3×3.

## Tech Stack

| Purpose | Technology |
| ------- | ---------- |
| Language | TypeScript |
| UI framework | React 19, Tailwind CSS v4, Lucide Icons |
| Image processing | Pure TypeScript (`Uint8Array` / `Int32Array` sliding & ring histograms), HTML5 Canvas 2D |
| Unit testing | Node.js `node:test` + `tsx` |
| Build & hosting | Vite, Vercel (`vercel.json` static SPA) |

## Getting Started

**Prerequisite:** Node.js 20 or later

```bash
git clone https://github.com/zenoxyn/adaptive-median-filter.git
cd adaptive-median-filter
npm install
```

### Run the development server

```bash
npm run dev
```

Then open `http://localhost:3000`.

### Build for production & run tests

```bash
npm test || npx tsx --test src/utils/medianFilter.test.ts src/data/benchmarkResults.test.ts
npm run lint
npm run build
```

### Deploy to Vercel

This project includes a preconfigured `vercel.json` (`npm run build` → `dist/`). Because all image processing runs client-side in TypeScript, no Python runtime or serverless function configuration is needed:

```bash
npx vercel --prod
```

Or connect your GitHub repository directly in the Vercel dashboard (Framework Preset: **Vite**, Build Command: `npm run build`, Output Directory: `dist`).

## Project Structure

```text
.
├── index.html                          # HTML entry point & typography setup
├── package.json                        # Dependencies and build/lint scripts
├── vercel.json                         # Vercel static Vite SPA deployment config
├── vite.config.ts                      # Vite & Tailwind CSS v4 configuration
├── public/
│   └── dataset/                        # Standard test images (lenna, cameraman, mri_brain, fingerprint)
└── src/
    ├── App.tsx                         # Top-level layout and tab routing
    ├── index.css                       # Global Tailwind v4 theme & slider styles
    ├── main.tsx                        # React mount point
    ├── components/
    │   ├── TopBar.tsx                  # 3-zone header navigation and PNG export button
    │   ├── LabWorkspace.tsx            # Interactive upload, parameters, metrics & diagnostics
    │   ├── ImageCanvasCard.tsx         # Real-time 2D canvas panel with zoom trigger
    │   ├── SplitCompareView.tsx        # Interactive before/after split slider
    │   ├── ZoomModal.tsx               # Enlarged pixel-probe inspector modal
    │   ├── BenchmarkTab.tsx            # Batch CSV results table & comparison charts
    │   └── TheoryTab.tsx               # SMF vs AMF Stage A/B & Vercel guide
    ├── data/
    │   ├── benchmarkResults.ts         # Dataset catalog & batch benchmark records
    │   └── benchmarkResults.test.ts    # Unit tests for benchmark aggregations
    └── utils/
        ├── imageLoader.ts              # Client-side image decoding, resizing & PNG export
        ├── medianFilter.ts             # Salt & pepper noise, SMF, AMF, MSE/PSNR engine
        └── medianFilter.test.ts        # Unit tests for filter logic & metrics
```

## Author

**Novanda Ega Arenta**  
Informatics Engineering student, Universitas Negeri Surabaya (UNESA)
