# Nahw study project

**Objective:** Synthesize Hidāyat al-Naḥw into bite-sized lessons and quizzes through which my understanding is built and tested.

## What is naḥw?
Naḥw (نحو, Arabic grammar) is the science of the rules for the endings of words (iʿrāb and binā') and how words combine into sentences. Hidāyat al-Naḥw is a concise matn ordered like al-Kāfiyah: a muqaddimah and three sections (ism, fiʿl, ḥarf).

**HidaayatunNahw-clean.pdf is the main text.** Every lesson cites it.

## The app
Live at https://furqankhan123.github.io/nahw/. It covers all 57 durūs of the Bushra edition, from the muqaddimah to nūn al-taʾkīd.

- **Home**: every lesson with links to its lesson, quiz and matn reader, your best score and number of attempts, and overall progress.
- **Lessons**: key terms, the vowelled matn, an explanation, worked examples, common confusions, notes from the ḥāshiyah and the teacher, and questions with hidden answers. Point at (or tap) an Arabic term with a dotted underline for its glossary meaning. Citations are numbered footnotes.
- **Quizzes**: 677 questions: multiple choice, true/false, sorting into categories, and short answers you grade yourself against a model answer. Checking shows the explanation and source for each question.
- **Review missed**: collects the questions you got wrong; each one leaves the list when you get it right.
- **Matn reader**: the whole matn, about 13,200 words.
  - *Manuscript* view: click or tap a word for its meaning and iʿrāb. The panel opens at the side, or at the bottom on screens narrower than 960px. A translation follows each section.
  - *Full iʿrāb* view: a table of every word, shown as cards on phones. Your chosen view stays as you move between lessons, until you reload the page.
  - Keyboard (Manuscript view): Tab to the text, ← → to move between words, Enter or Space to open, Esc to close.
  - Markers: ⚑ uncertain reading, ◇ another reading is possible, ✎ note on the text.
- **Search** (the magnifier, or press `/`): searches lessons, matn, translations, word meanings and the glossary, with All / Lessons / Matn filters. Vowel marks, hamza seats and transliteration marks are ignored, so كلمة finds الكَلِمَةُ and irab finds iʿrāb. Search words need at least two letters, and a section must contain all of them. A result opens with its matches highlighted and buttons to step through them.
- **Dark mode**: follows the system setting until you switch it.

Progress, missed questions and dark mode are saved in your browser only (localStorage): there are no accounts, and nothing syncs between devices. The app needs an internet connection, because its libraries and Arabic font load from CDNs.

## Sources
| Source (not in the repo) | What it is | Role | Page ref |
|---|---|---|---|
| HidaayatunNahw-clean.pdf (131p, scan) | unvowelled matn, large script | **main text** | **HN p** (printed = scan + 1) |
| HIDAYA_TUN_NAHW_AL_BUSHRA.pdf (227p, scan) | vowelled matn split into durūs with khulāṣah, asʾilah, tamārīn | lesson divisions, vowelling, practice | **Bu p** (printed = pdf - 1) |
| HidayaTunNahwAlBushraColor.pdf (161p, scan) | matn with ḥāshiyah | ḥāshiyah notes | **Ḥ p** (printed = pdf - 1) |
| NAWADIR_UN_NAHW_SHARH_HIDAYATUN_NAHW.pdf | Nawādir al-Naḥw, a sharḥ | fuller explanations, extra quiz questions | **Naw p** (printed = pdf - 1) |
| Shariah Program class recordings | lessons on Hidāyat al-Naḥw | teacher's notes, paraphrased | **Rec NN**, with the time |

Not used: HidayatunNahw.pdf, the Qadimi edition, HidayaTunNahwAlBushra.pdf (probably a duplicate of HIDAYA_TUN_NAHW_AL_BUSHRA.pdf).

## Layout
- `web/`: the app (`app.js`, `search.js`, `style.css`), static Vue 3 + Vuetify with no build step; the root `index.html` redirects to it
- `lessons/hidayah/NN-slug.md`, `quizzes/hidayah/NN-slug.json`
- `readers/hidayah/NN-slug.json`: matn reader data (generated; hand fixes go in `FIXES.json`, and `REPORT.md` lists the markers)
- `quizzes/manifest.json`, `glossary.json`: generated indexes the app loads
- `syllabus.md`: the 57 durūs with page refs in each book
- `scripts/`: tooling; `CLAUDE.md`: writing and workflow conventions; `PROGRESS.md`: work log
- `sources/` (gitignored, local only): digests of each source, page images, exported matn text and raw reader output

## How to study
1. Open the live site, or run `python -m http.server` in this folder and open http://localhost:8000/web/
2. Read the matn in the reader, then the lesson.
3. Take the quiz and read the explanations.
4. Use "Review missed" until the list is empty.

## Regenerating
After editing lessons or quizzes:
```
python scripts/build_glossary.py
python scripts/build_manifest.py
python scripts/validate_quizzes.py
python scripts/check_terms.py
```
After changing a lesson's `## Matn`: run `export_matn.py`, delete that dars's `sources/readers-out/<id>.json`, then run the rest. This needs the separate marginalia-reader generator and a Claude Code login, and uses the plan's limit.
```
python scripts/export_matn.py
pwsh scripts/gen_readers.ps1
python scripts/build_manifest.py
python scripts/validate_readers.py
```
Page images, from the local PDFs:
```
python scripts/render_pages.py HidaayatunNahw-clean.pdf sources/pages/hn
python scripts/render_pages.py HIDAYA_TUN_NAHW_AL_BUSHRA.pdf sources/pages/bu
python scripts/render_pages.py HidayaTunNahwAlBushraColor.pdf sources/pages/hash
python scripts/render_pages.py NAWADIR_UN_NAHW_SHARH_HIDAYATUN_NAHW.pdf sources/pages/naw
```
Pushing to `main` updates the live site through GitHub Pages.

## Status
Complete: 57 lessons, 57 quizzes, 57 matn readers and 418 glossary terms.

## Known limits
- The reader's meanings, translations and iʿrāb were generated with Claude, then checked by script and partly by hand. Check doubtful words, especially those marked ⚑, against the printed book.
- Iʿrāb of exercise sentences, and the vowelling of exercises the book prints unvowelled, are not from the books.
- The Bu scan has pdf p208-211 in reverse order (printed 210, 209, 208, 207); nothing is missing. Lessons 54-55 cite printed pages.

## Roadmap
Possible next step: cumulative review quizzes for each section.
