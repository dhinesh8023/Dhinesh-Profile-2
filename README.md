# Dhinesh Jayavel — 3D Automotive Developer Portfolio

Interactive 3D automotive developer portfolio built with React, Vite, Three.js, React Three Fiber, Drei, GSAP ScrollTrigger, and Tailwind CSS.

## Folder Structure

- `src/data/portfolioData.ts` — Verified profile, skills, 7 featured projects, 6 mini-projects, education milestones, 8 certificates, and services.
- `src/utils/cameraPath.ts` — Continuous 8-zone camera interpolation (zoom-in / zoom-out corridor), 360° carousel sizing, and showroom transforms.
- `src/scene/` — Modular Three.js / React Three Fiber 3D zones (`GarageHeroZone`, `ProfileAndSkillsZones`, `ProjectsAndRoadZones`, `CertificatesGallery3D`, `ServicesAndContactZones`, `AutomotiveUniverseCanvas`).
- `src/components/` — Accessible DOM overlays, floating navigation bar, certificate modal preview, and validated contact form.
- `public/assets/` — Real profile photograph, downloadable resume PDF, 8 certificate images, and mini-project screenshots.
- `server.ts` & `api/contact.ts` — Express dev/prod server and Vercel serverless handler for `/api/contact`.

## Adding More Certificates Dynamically

1. Place new certificate images inside `public/assets/certs/`.
2. Add entries to the `CERTIFICATES` array in `src/data/portfolioData.ts`.
3. The 360° 3D Certificate Gallery (`CertificatesGallery3D.tsx`) automatically recalculates radius and angular spacing for any number of certificates (8, 10, 20, or more).

## Local Development & Build Commands

```bash
npm install
npm run dev
npm run build
npm run lint
```

## Vercel Deployment

1. Push the repository to GitHub.
2. Import the project into Vercel (`framework: Vite`, `buildCommand: npm run build`, `outputDirectory: dist`).
3. Optionally configure `FORMSPREE_ENDPOINT` or `CONTACT_WEBHOOK_URL` in Vercel Environment Variables to forward `/api/contact` submissions directly to your email service.
