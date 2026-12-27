# FET design rules

One stylesheet, `fet-design.css`, is loaded last on every page and holds all of this.

**Idea:** one mark per question. The home page draws 77 and 144 marks, and the questionnaires fill them as progress. It is the only ornament.

| Role | Light | Dark |
|---|---|---|
| Page | `#ffffff` | `#0d1b2e` |
| Text | `#0d1b2e` | `#f3f6f8` |
| Secondary text | `#46586a` | `#b7c5d1` |
| Buttons, selected answer, progress | `#23603f` | `#6cc492` |
| Control borders, section lines | `#a9b8b0` | `#587089` |
| Unanswered marks | `#b4c1ba` | `#4a627b` |

- **Type:** IBM Plex Sans (Latin, Cyrillic, Arabic, Persian), weights 400 and 600, stored in `fonts/`, so no request goes to Google. Text 15px or larger, apart from answer captions on phones (13px). Sentence case.
- **Layout:** aligned to the reading side, 720px for questions, 1080px for the home page. Lines separate sections; boxes are only for things you click or type in.
- **Shape:** 6px corners on controls. No shadows, gradients, glass or background motion.
- **Not design:** item wording, item order, answer scales and scoring. Do not change them here.
- **Kept as is:** the FET structure table (a copy of the published table) and the colours in the results chart.
