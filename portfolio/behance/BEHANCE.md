# Behance project text: IB Ternak

Everything below is ready to copy into Behance. Upload the images from `out/` in the order listed.

---

## Project title

**IB Ternak: From Thesis Prototype to Offline-First Livestock App**

Shorter alternative: **IB Ternak: Offline-First Cattle Reproduction App**

## Cover image

`out/00-cover-808x632.png` (1616 × 1264 px = 808 × 632 at 2×). Behance crops covers to 808 × 632,
so this file fits exactly.

## Short description

For Behance's project description field:

> IB Ternak helps Indonesian farmers, inseminators, and livestock offices track every cow's
> reproductive cycle (heat, insemination, pregnancy check, and birth), even without a signal. It
> began as my undergraduate thesis at IPB University (2025) and was rebuilt as an open-source,
> offline-first app.

## Long description

Optional, for a text module at the top or bottom of the project:

> Artificial insemination (AI) is one of Indonesia's main tools for growing its cattle
> population, but requests were often administered manually, causing delays, data errors, and weak
> coordination between the livestock office and inseminators in the field.
>
> For my undergraduate thesis in Computer Science at IPB University, I designed and built a
> web-based AI request system using the prototyping method. It went through four iterations
> (V1, V2, V3, V3.1) between May and August 2025 and was validated with black-box testing.
>
> A year later I reviewed the thesis code and rebuilt it as IB Ternak, an offline-first Progressive
> Web App designed around the cow instead of the request:
> - every record is saved on the phone first and synced safely later;
> - reproductive status and reminders are calculated from each cow's event history;
> - QR ear-tag labels can be scanned with the phone camera;
> - one low-cost server can run a whole village post.
>
> This case study shows the full journey: the problem, every thesis version, the lessons learned,
> and the redesigned product.

## Upload order and optional captions

Behance lets you add a text block between images. The captions below are optional; the images
already contain their own headings.

| # | File | Optional caption |
| --- | --- | --- |
| 1 | `01-hero.png` | — |
| 2 | `02-overview.png` | Project overview: context, role, timeline, and platforms. |
| 3 | `03-problem.png` | The problem the thesis set out to solve, and how it was researched. |
| 4 | `04-timeline.png` | Four thesis iterations and one rebuild. |
| 5 | `05-v1-v2.png` | V1 and V2: putting the basic request workflow online. |
| 6 | `06-v3.png` | V3 and V3.1: reminders and a clearer request detail page. |
| 7 | `07-lessons.png` | What the thesis version taught me, and the rule each lesson became. |
| 8 | `08-principles.png` | Rebuild principles and the reproductive cycle the app follows. |
| 9 | `09-design.png` | A design system made for sunlight, gloves, and plain language. |
| 10 | `10-mobile.png` | The mobile app used by inseminators and farmers in the field. |
| 11 | `11-admin.png` | The desktop dashboard for group and agency admins. |
| 12 | `12-features.png` | QR labels, a local server for village posts, and field-trial tools. |
| 13 | `13-outcomes.png` | Before and after: thesis V3.1 compared with IB Ternak v1.0. |
| 14 | `14-thanks.png` | — |

All images are 2800 px wide (1400 px at 2×), so they stay sharp on high-resolution screens.

## Tags

Use up to 10:

`UI/UX`, `Mobile App`, `Web App`, `Dashboard`, `Progressive Web App`, `Offline First`,
`Agriculture`, `Livestock`, `Case Study`, `Thesis Project`

## Creative fields

Up to 3: **UI/UX**, **Web Design**, **Interaction Design**

## Tools used

React, TypeScript, Tailwind CSS, Vite, Node.js, PostgreSQL (thesis version), SQLite, Docker,
Playwright, Figma (only if you used it for sketches; remove otherwise)

## Credits

- **Muhammad Khalil Adha**: research, UX/UI design, full-stack development
- Undergraduate thesis, Computer Science, IPB University, 2025
- Source code (AGPL-3.0): https://github.com/khaliladha11/ib-admin-system

## Notes before publishing

- Screens show the app in Indonesian, its real language; the captions explain them in English.
- All names and numbers in the screenshots are fictional sample data.
- Thesis screenshots (V1 to V3.1) were re-captured in 2026 by running each version's original code
  with sample data. In V1 one status label ("Berhasil") appears empty, because that status was
  introduced in a later version.
- If parts of the rebuild were done with an AI coding assistant, consider saying so in the credits,
  for example "Built with the help of an AI coding assistant".
