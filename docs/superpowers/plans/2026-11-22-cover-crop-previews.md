# Cover crop and current photo previews

> **For agentic workers:** Use superpowers:executing-plans for this scoped extension.

**Goal:** Apply the approved avatar gesture editor to covers and show installed images beside both image selectors on the existing test stand.
**Spec:** User screenshot amendment: current avatar and cover must be visible in the selection area, replacing misleading native “file not selected” UI. Cover gets the same pan/pinch, grid, safe outside cross, explicit Save/Cancel and iPhone scroll protection, using its existing 16:9 format.
**Architecture:** Share picker/dialog and normalized crop geometry with a per-kind aspect ratio. Preserve owner/revision/file protections and existing image paths. Current image stays visible until successful replacement. No original-file retention, database migration or new dependency.
**Constraints:** RU/HE/RTL, mobile, no sliders, preserve existing test data/news/menu; no profile mutations during final HTTPS verification.
**Review focus:** 16:9 vertical pinch anchoring and pixel crop; old avatar behavior/defaults; cancel/failure retains current thumbnail; private image access; fixed background and cross gap.

- [x] Add failing geometry and cover pixel-content tests; implement aspect-aware geometry and server processing.
- [x] Generalize shared dialog/picker and display current image + custom choose/replace button for both kinds.
- [x] Verify cover gestures/save/replace/cancel/failure/reload, thumbnails, RU/HE mobile, no page scroll; review and unit/type/lint/build checks.
- [x] Rebuild existing test preview and read-only verify both installed thumbnails and cover dialog on HTTPS.

## Results

- 242 unit tests passed in 49 files; TypeScript, scoped ESLint, formatting and whitespace checks passed. New tests first failed on square-only geometry and cover rejection, then passed on 16:9 anchored geometry and exact top/bottom pixel extraction.
- Shared crop dialog keeps existing touch scroll protection, safe outside cross and keyboard/wheel fallback. Current image selectors display owner-only image thumbnails and a custom Choose/Replace button; native file status is visually hidden. Focus returns to the visible button without scrolling.
- Isolated browser checks passed: avatar/cover thumbnails in wizard and editor after reload; custom file chooser buttons; 16:9 cover frame, actual two-touch pinch without page movement, exact saved 1600×900 pixels, cross/cancel preserving installed cover, failed upload retaining old cover and retry, mobile Hebrew RTL and no page errors. One cold-dev dashboard transition exceeded the initial 5-second assertion; server trace confirmed successful save and 200 dashboard, and the 20-second dev-only wait passed.
- Read-only review found no Important issues in aspect propagation, preview updates, file/owner/revision protections or retained iPhone safeguards. Live Supabase E2E specs updated but not run against a real Supabase instance; browser tests use the real app/actions/image processing with an isolated SQL/provider fixture.
- Existing HTTPS preview rebuilt after a Windows process interruption. Final HTTPS mobile checks passed: installed user avatar and cover visible in controls, Replace buttons, 16:9 cover crop, grid/no sliders/outside cross, actual pinch without page movement, cancel preserving current images/name, RU/HE, existing news editor and no page errors. Final verification performed zero image uploads and zero profile writes.
- No migration, dependency install, production deployment, commit, push or merge. Temporary QA app stopped; existing preview remains running at its previous address.
