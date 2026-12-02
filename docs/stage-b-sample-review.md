# Stage B reference and answer review

The format authority is `first-test-example-heb-kita_bet.pdf`: grade 2, verbal, quantitative and figural reasoning, four alternatives per question. The two later PDFs inform skill variety only; their page layouts, extra sections and answer numbering are not used. These are practice examples, not an official full-test blueprint or timing specification.

The original PDF's final page is a blank response-sheet example. The following answers were derived by solving the questions, then checked against all four alternatives and the displayed visual sequences. They are not an official answer key. References use the printed domain/question numbering (the source includes one arithmetic question under verbal).

| Reference | Derived answer | Reason / check |
| --- | --- | --- |
| Verbal 1 | ב | The box contains paints used for drawing; all three blanks must agree. |
| Verbal 2 | ג | Both instruments are included by the paired “גם … וגם”. |
| Verbal 3 | ג | Studying two days ago precedes yesterday's test; the other alternatives mismatch time references or verb tense. |
| Verbal 4 | ב | 14 scoops ÷ 2 per person = 7 people; check: 7 × 2 = 14. This is quantitative reasoning. |
| Quantitative 1 | ב | 24 pupils ÷ 6 equal groups = 4; check: 6 × 4 = 24. |
| Quantitative 2 | ד | 4 children × 4 pens × 5 shekels = 80; check: 20 shekels per child × 4. |
| Figural 1 | ד | Reading left to right, the arrow rotates a quarter-turn clockwise; up follows left. |
| Figural 2 | ב | The next frame has five alternating shapes, beginning/ending with a triangle; the diagonal flips on every step. Other options fail the count or diagonal direction. |
| Figural 3 | ב | One shaded quarter of a semicircle transfers from upper to lower per step, ending with the upper half empty and lower half full. Total shaded area is conserved. |

## Original question bank

`public/practice/stage-b-bank.json` contains 300 original exercises: 100 per area. These are newly written exercises and structured SVG diagrams, not copies or embedded scans. The app generates additional number/name/rule variants, deduplicates prompts/diagrams within an attempt, and saves full question snapshots. Five fixed sets contain 30 questions each, grouped as 10 verbal, 10 quantitative, 10 figural. This grouping follows the first reference; the counts are practice choices rather than claims about the official test.

Verbal: sentence completion, tense, conjunctions, cause/effect, part/whole, tool/purpose and other word relationships. Quantitative: equal grouping, multi-step purchases, stock changes, constant-rate scaling, multiplication/subtraction and number sequences. Figural: arrow rotations, growing alternating shapes, moving points and conserved shading transfers. Sequences explicitly run left to right even within the Hebrew interface. Shapes use SVG for sharp rendering; accessible descriptions also supply the full visual meaning to the AI explanation cache.

Rebuild reproducible bank/fixed snapshots with `node scripts/build-stage-b-bank.mjs`. Do not silently rebuild existing fixed sets after users have begun training; saved attempts always retain their own snapshots. Verify with `node --test scripts/stage-b.test.js` and `npm test`.

## Implementation and testing

Phase/domain definitions and question-type labels come from `src/training-phases.js`; `src/practice-catalog.js` exposes both phases' fixed sets. The generator, encounters and combat defaults use `src/random.js`. Growing-shape and shading rules in `src/stage-b-visual.js` are shared by SVG rendering and accessible descriptions, so the AI request describes the same diagram shown to the child.

See [Testing in the README](../README.md#testing) for the feature-parity scenarios, backend cache checks, emulator requirements and commands. The automated parity tests cover Stage A, each Stage B area and a Stage B fixed set without production accounts or paid AI requests.
