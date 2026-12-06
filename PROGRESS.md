# PROGRESS

Single source of truth for lessons 04-57. Tick a box the moment the step is saved on disk. Lessons 01-03 are done (sample round). Procedure: see CLAUDE.md > Resuming.

| Chunk | Durus | Section | digest | lessons | validated | committed |
|---|---|---|---|---|---|---|
| C01 | 04-07 | al-mu'rab, kinds of i'rab, diptotes | [x] | [x] | [x] | [x] |
| C02 | 08-11 | marfu'at | [x] | [x] | [x] | [x] |
| C03 | 12-15 | mansubat I | [x] | [x] | [x] | [x] |
| C04 | 16-19 | mansubat II, majrurat | [x] | [x] | [x] | [x] |
| C05 | 20-23 | tawabi' | [x] | [x] | [x] | [x] |
| C06 | 24-29 | mabni (six short durus) | [x] | [x] | [x] | [x] |
| C07 | 30-32 | khatimah I | [x] | [x] | [x] | [x] |
| C08 | 33-35 | khatimah II | [x] | [x] | [x] | [x] |
| C09 | 36-39 | fi'l I | [x] | [x] | [x] | [x] |
| C10 | 40-42 | fi'l II | [x] | [x] | [x] | [x] |
| C11 | 43-47 | harf I | [x] | [x] | [x] | [x] |
| C12 | 48-52 | harf II | [x] | [x] | [x] | [x] |
| C13 | 53-57 | harf III (check misnumbered Bu p207-210) | [x] | [x] | [x] | [x] |
| C14 | - | wrap-up: glossary conflicts, full browser pass, README roadmap | [x] | [x] | [x] | [x] |

## Nawādir pass

Enrich each lesson's Explanation from Nawādir al-Naḥw (Naw; see `sources/digests/nawadir/map.md`) and add 1-2 quiz items from its asʾilah/tamārīn. Digests: `sources/digests/nawadir/dars-NN.md`.

| Chunk | Durus | digest | lessons | validated | committed |
|---|---|---|---|---|---|
| N01 | 01-07 | [x] | [x] | [x] | [x] |
| N02 | 08-11 | [x] | [x] | [x] | [x] |
| N03 | 12-18 | [x] | [x] | [x] | [x] |
| N04 | 19-23 | [x] | [x] | [x] | [x] |
| N05 | 24-29 | [x] | [x] | [x] | [x] |
| N06 | 30-35 | [x] | [x] | [x] | [x] |
| N07 | 36-42 | [x] | [x] | [x] | [x] |
| N08 | 43-49 | [x] | [x] | [x] | [x] |
| N09 | 50-57 | [x] | [x] | [x] | [x] |
| N10 | - | wrap-up: word counts, glossary conflicts, browser pass | [x] | [x] | [x] | [x] |

## Wording passes

- [x] 2026-12-05: "work" calque for عَمَل replaced with "govern / governing effect" in lessons, quizzes and glossary; `scripts/term_map.json` now bans `work(s|ed|ing)` (allow: "## Worked examples"). Commit 9ebdecd, pushed.
- [x] 2026-12-05: second fluency pass: ~330 literal renderings (both ways, a must, in wording, owner of the ḥāl, noun-sentence, apparent noun, enters, in thought, stands in the place of, moving pronoun, etc.) rewritten; 28 new bans in `scripts/term_map.json`.
- [x] 2026-12-05: full read-through of all 57 lessons and quizzes (~210 one-off fixes) plus ~350 recurring calques (enter, set for, proper-nameness, odd, fewness, busy with, against the rule, head of the speech, etc.); 19 more bans in `scripts/term_map.json`; glossary meanings aligned.

## Teacher pass

Shariah Program HN class recordings (6 zips, files Rec 01-NN, HN p.6-132), transcribed locally with faster-whisper `small` into `C:\dapps\nahw-rec\transcripts\` (not in git). Digests `sources/digests/teacher/dars-NN.md`; lessons get `## From the teacher` and 1-2 quiz items.

| Chunk | Zip | HN p | Durus | transcribed | digest | lessons | validated | committed |
|---|---|---|---|---|---|---|---|---|
| T01 | 01 | 6-20 | 01-07 | [x] | [x] | [x] | [x] | [x] |
| T02 | 02 | 20-40 | 07-14 | [x] | [x] | [x] | [x] | [x] |
| T03 | 03 | 41-60 | 14-25 | [x] | [x] | [x] | [x] | [x] |
| T04 | 04 | 61-80 | 25-35 | [x] | [x] | [x] | [x] | [x] |
| T05 | 05 | 80-100 | 35-41 | [x] | [x] | [x] | [x] | [x] |
| T06 | 06 | 100-132 | 41-57 | [x] | [x] | [x] | [x] | [x] |
