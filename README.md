# Nahw study project

**Objective:** Synthesize Hidāyat al-Naḥw into bite-sized lessons and quizzes through which my understanding is built and tested.

## What is naḥw?
Naḥw (نحو, Arabic grammar) is the science of the rules for the endings of words (iʿrāb and binā') and how words combine into sentences. Hidāyat al-Naḥw is a concise matn ordered like al-Kāfiyah: a muqaddimah and three sections (ism, fiʿl, ḥarf).

**HidaayatunNahw-clean.pdf is the main text.** Every lesson cites it.

## Sources
| File (gitignored PDF) | What it is | Role | Page ref |
|---|---|---|---|
| HidaayatunNahw-clean.pdf (131p, scan) | unvowelled matn, large script | **main text** | **HN p** (printed; printed = scan + 1, to check) |
| HIDAYA_TUN_NAHW_AL_BUSHRA.pdf (227p, scan) | vowelled matn split into durūs with khulāṣah, asʾilah, tamārīn | lesson divisions, practice | **Bu p** (printed = pdf - 1) |
| HidayaTunNahwAlBushraColor.pdf (161p, scan) | matn with ḥāshiyah | ḥāshiyah insights | **Ḥ p** (printed = pdf - 1) |
| `sources/digests/matn/part-1..4.md` | section-by-section digest of the matn, from marginalia-reader | matn digest | its p.NNN = Ḥ pdf page |

Not used yet: HidayatunNahw.pdf, the Qadimi edition, NAWADIR_UN_NAHW (a sharḥ), HidayaTunNahwAlBushra.pdf (probably a duplicate of HIDAYA_TUN_NAHW_AL_BUSHRA.pdf).

## Layout
- `syllabus.md`: the 57 durūs with verified page refs in each book
- `PROGRESS.md`: chunk tracker (all chunks done)
- `lessons/hidayah/NN-slug.md`, `quizzes/hidayah/NN-slug.json`, `quizzes/manifest.json`
- `web/`: static study page (lessons, quizzes, progress in localStorage)
- `sources/digests/`: matn digest, page-structure notes, `bushra/dars-NN.md` (khulāṣah, asʾilah, tamārīn verbatim), `hashiya/dars-NN.md` (ḥāshiyah notes); `sources/pages/`: renders (gitignored)
- `scripts/`: tooling; `CLAUDE.md`: conventions

## How to study
1. `python -m http.server` in this folder, open http://localhost:8000/web/
2. Read a lesson, take its quiz, read the explanations.
3. Use "Review missed" until the list is empty.

## Regenerating
```
python scripts/render_pages.py HidaayatunNahw-clean.pdf sources/pages/hn
python scripts/render_pages.py HIDAYA_TUN_NAHW_AL_BUSHRA.pdf sources/pages/bu
python scripts/render_pages.py HidayaTunNahwAlBushraColor.pdf sources/pages/hash
python scripts/build_glossary.py && python scripts/build_manifest.py && python scripts/validate_quizzes.py
```

## Status
All 57 durūs of the Bushra edition (the whole matn, muqaddimah to nūn al-taʾkīd) have a lesson and a quiz: 57 lessons, 57 quizzes, 418 glossary terms. Each lesson flags where the Bushra transcription disagreed with the page image, and marks its own analysis "(My analysis)".

## Known limits
- The Bu scan has pdf p208-211 in reverse order (printed 210, 209, 208, 207); nothing is missing. Lessons 54-55 cite printed pages.
- Many Explanations run 190-300 English words (the template asks 300-600); the shortest are lessons 1-3, 22, 25 and 29.
- Iʿrāb of exercise sentences, and the vowelling of exercises the book prints unvowelled, are my own analysis. Vowels illegible on the image were written by grammar and flagged.

## Roadmap
Done: the whole matn. Possible next steps: expand the short Explanations; use NAWADIR_UN_NAHW (a sharḥ) as an extra source; add cumulative review quizzes per section.
