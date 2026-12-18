# SRS Review Report — INU CampServe (Group 6)

Source document: `INU_CampServe_Group_6_SRS.docx` (copied to `docs/srs/INU_CampServe_Group_6_SRS_original.docx`).
Revised document: `docs/srs/INU_CampServe_Group_6_SRS_revised.docx`.
Reviewed text extract: `docs/srs/extracted-text.txt` (3,016 paragraphs).

## 1. Applied corrections (in the revised .docx)
- **Group member tables are now in alphabetical order by first name** in both
  Table 2 (Declaration) and Table 3 (Approval):
  DAWIT TEREFE, FIKIRTE YENEW, HAILEMICHAEL BELAY, SEBELEWORK MULUNEH,
  SHIBABAW KELE, TUT MACHAR.
- Row numbers were renumbered 1–6, and every member's Student ID and
  responsibility text was preserved unchanged.
- The instructor row in the approval table was kept after the members.
- Verified by re-extracting the text from the revised file; all 41 package
  entries are present in both the original and revised files.

## 2. Findings that need correction or confirmation
| # | Finding | Evidence | Recommended action |
|---|---|---|---|
| 1 | Duplicate section title | TOC shows 2.11.1 and 2.11.5 both named "Reporting Rules" | Confirm the intended title of 2.11.5 (likely Assignment/Communication) and correct it |
| 2 | Orphaned TOC entries | 9.7.1–9.7.8 are listed without a parent 9.7 heading | Add the 9.7 heading or fold them under 9.6 |
| 3 | TOC formatting | Entries read "Document Control2", "Introduction14" (no separator) | Regenerate the TOC or add tab leaders |
| 4 | Design material inside an SRS | Section 9.8 "User Interface Design and Prototype Screens" (SCR-01…SCR-07) contains interface mockups | Confirm: move to an appendix, keep only interface requirements in the main body |
| 5 | Requirement-ID formatting | Traceability lists use `FR-01,` / `FR-16,` with trailing commas and ranges | Adopt one canonical format (`FR-01`), and comma-separated lists only in traceability rows |
| 6 | Possible repeated IDs | Several `FR-xx` values appear at the start of multiple lines | These look like references, not redefinitions; a manual pass is needed to confirm each ID is defined once |
| 7 | Outdated coverage statement | The front matter says construction, testing and deployment are "not claimed as complete" | The application is now implemented and tested; confirm whether the SRS should be updated |
| 8 | Actor terminology | Actors are described as groups ("Requesters", "Service Coordination Staff") rather than the implemented role codes (STUDENT, COORDINATOR, …) | Add a short actor-to-role mapping table to remove ambiguity |
| 9 | Instructor name | "Derso" appears without a full name | Confirm the full instructor name for the cover and approval page |

## 3. Verified as consistent (no change needed)
- No Parent/Guardian role was introduced; the actors map to the eight supported roles.
- Official University IDs in the member tables match the official register
  (SHIBABAW INU1700881, TUT INU1700985, HAILEMICHAEL INU1700606,
  DAWIT INU1701873, SEBELEWORK INU1700853, FIKIRTE INU1700525).
- Requirement groups exist for FR, NFR, UC, BR and SCR identifiers.

## 4. Limitations of this revision
- The document tooling for Word files was unavailable in this environment, so
  the revision was performed directly on the WordprocessingML. Only the
  member-table corrections were applied; a full requirement-by-requirement
  rewrite and the removal of embedded figures were not attempted, because
  large-scale manual XML editing risks corrupting the document.
- No requirement text was altered and no content was invented.
