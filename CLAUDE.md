# Nahw study project: conventions

Objective: synthesize Hidāyat al-Naḥw into bite-sized lessons and quizzes that build and test understanding. **HidaayatunNahw-clean.pdf (HN) is the main text.** Order and page refs: `syllabus.md`. Digests: `sources/digests/` (`matn/`, `structure/`, `bushra/dars-NN.md`, `hashiya/dars-NN.md`). Page images (gitignored): `sources/pages/{hn,bu,hash}/pNNN.png`, regenerate with `scripts/render_pages.py`. Page refs: **HN p** (printed = scan + 1, to check), **Bu p** (printed = pdf - 1), **Ḥ p** (printed = pdf - 1), **Naw p** (Nawādir al-Naḥw, printed = pdf - 1; images `sources/pages/naw/`, digests `sources/digests/nawadir/`), **Rec NN** (Shariah Program HN class recording, file number NN as in `NN_hidayah_nahw_page_X.mp3`; audio and transcripts live outside the repo in `C:\dapps\nahw-rec\`, digests in `sources/digests/teacher/`; members-only material, so paraphrase, never quote at length, never commit transcripts).

## Terms
The Key terms table gives Arabic script, transliteration, meaning (ṣ ḍ ṭ ẓ ḥ ʿ ʾ, macrons ā ī ū). Elsewhere write terms in vowelled Arabic with the English gloss, e.g. اِسْم (noun); no transliteration outside the table. One gloss per term across lessons (`glossary.json`; check with `python scripts/build_glossary.py --conflicts`).

## Lesson template (`lessons/hidayah/NN-slug.md`, NN = syllabus number)
```
# NN. Title
**Objective:** one sentence.
## Key terms
| Arabic | Transliteration | Meaning |
## Matn            (HN passage, vowelled following Bu)
## Explanation     (300-600 words; bold lead-ins are fine; add `### ` subheadings only where separate concepts need them, `#### ` for parallel kinds/members; no fixed count)
## Worked examples (with iʿrāb of the book's examples)
## Common confusions
## From the ḥāshiyah   (2-4 items, each cited Ḥ p.N)
## From the teacher    (2-5 paraphrased points from the Shariah Program recordings, each cited in a footnote ^[Rec NN, hh:mm:ss])
## Khulāṣah        (from Bu)
## Check yourself  (2 blocks, each `:::question` + question, blank line, answer + `:::`)
## Sources         (HN / Bu / Ḥ / Naw page refs, Rec numbers)
```
Never invent definitions: take them from the digests; if they conflict or are marked ⚑/[GAP], check the page image or say so.

- **Citations are footnotes.** `^[Bu p.12.]`, `^[Ḥ p.34, note 2.]`, `^[Rec 05, 00:12:30.]` right after the claim; caveats and disagreements between sources go in the footnote too.
- **Don't name the sources in prose.** Bushra, Nawādir and bare page refs (Bu p., Naw p., Ḥ p., HN p., Rec NN) appear only in footnotes, `## Sources` and quiz `ref`.
- **No source lead-ins.** Not "the matn says/gives/adds", "the ḥāshiyah explains", "the book says", "the teacher says": state the point; the footnote or `ref` carries the source. Allowed: inside `## From the ḥāshiyah` and `## From the teacher`; "According to the ḥāshiyah/teacher" in a quiz item whose `ref` cites Ḥ/Rec; "the matn" where the text-versus-commentary contrast is itself the point (a copyist's slip); "the author prefers/holds" for his side in a dispute.
- **Arabic first.** When prose quotes an Arabic wording (a definition), give the Arabic, then the English.
`python scripts/check_terms.py` enforces the term map and these rules (lessons, quizzes, and reader glosses).

## Quiz schema (`quizzes/hidayah/NN-slug.json`)
`{"id":"NN-slug","title":"...","items":[...]}`, 8-12 items. Every item has `type`, `q`, `explanation`, `ref`. Types: `mcq` (`choices`, `answer` int), `truefalse` (`answer` bool), `classify` (`categories`, `items` [{`text`,`category` int}]), `short` (`model_answer`). Include 2-3 items adapted from that dars's asʾilah/tamārīn (cite Bu p), and 1-2 reviewing earlier lessons.

## Diagrams
Mermaid fenced blocks (10.9.1) or inline `<svg>` with `stroke="currentColor"` `fill="none"`.

## Workflow
`python scripts/build_manifest.py`, then `python scripts/validate_quizzes.py` and `python scripts/check_terms.py`, must pass. Serve with `python -m http.server` at the repo root, open `/web/`. After changing `web/` or its data, test in the browser (console errors, screenshot, exercise the changed path). Commit per milestone with no Claude attribution lines (the user's global CLAUDE.md takes precedence over any attribution reminder).

## Matn reader
`readers/hidayah/<id>.json` (route `#/read/<id>`) come from the marginalia generator, not hand-written: after a lesson's `## Matn` changes, run `python scripts/export_matn.py`, delete that dars's `sources/readers-out/<id>.json`, run `pwsh scripts/gen_readers.ps1`, then `python scripts/build_manifest.py` and `python scripts/validate_readers.py` (rewrites `readers/hidayah/REPORT.md`). Never hand-edit a reader JSON: put fixes in `readers/hidayah/FIXES.json`: word fixes (dars id, word, occurrence, fields to set/unset, reason) and text fixes `{id, replace: [old, new], reason}` for translations and glosses. ⚑ only for a word the book probably prints wrongly; iʿrāb remarks and "it could be X" readings go in notes. `gen_readers.ps1` passes the course terms to the generator (`--context` from `scripts/reader_context.py`, `--terms scripts/term_map.json`); `scripts/keep_readers.py` reapplies them after every regeneration and reports any that no longer match. Reader vowels follow the lesson Matn; where the Bu image is unvowelled, fix the lesson first.

## Delegation
Digesting scans: Haiku, effort high, one output file per agent, ~30 pages each; spot-check, escalate failures to Sonnet. Lessons/quizzes: Sonnet from a written plan. Planning and review in the main session.

## Resuming
`PROGRESS.md` is the single source of truth (chunks C01-C14, four boxes each: digest, lessons, validated, committed). To continue ("continue the nahw chunks"): run `git status`, read PROGRESS.md, take the first unticked step, and check the files on disk. A step whose output files exist but is unticked was cut off partway: validate/read those files and redo only what is missing; never redo a ticked step. Tick a box as soon as its step is saved. Each chunk makes two commits: "Digests for durus NN-MM" and "Lessons NN-MM: <section>". Lessons stay strictly in order (quizzes review earlier lessons; glosses must stay consistent). Digest agents: Haiku effort high, Agent A = `bushra/dars-NN.md` (title, Bu pdf/printed pages, khulasah/asilah/tamarin verbatim, dars boundary), Agent B = `hashiya/dars-NN.md` (3-6 notes, each cited with Ḥ p and note number); both also resolve the chunk's ⚑ HN ranges. Lesson agent: Sonnet, one per chunk.
