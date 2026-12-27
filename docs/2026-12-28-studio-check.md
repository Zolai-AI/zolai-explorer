# Zolai AI Studio — public check (2026-12-28)
Checked by Muse at Peter's request, anonymous visitor, studio.zolai.space.

## Ready / usable
Dashboard stats (495,530 rows, 28,443 vocab, 84,494 dictionary entries),
Word explorer, Dictionary, Sentences, Data collections, IPA Bridge,
TTS (Tedim Zolai ctd, zolai-default voice), Analyze, Search, RAG,
Assistant chat, Playground (EN->Tedim), Orchestra agents, Contribute
(no account required). Login admin-issued only, no signup/pricing.

## Issues to fix
1. STT unavailable ("service is not available right now").
2. /pos tag list broken: "Something went wrong" (create form visible
   to anonymous visitors).
3. Sidebar honesty-rules button does nothing visible.
4. Data quality: junk first dictionary entries (repeated "a"), POS/IPA
   mostly missing, review status unknown; count inconsistencies
   (495,530 vs 495,529; 84,492 vs 84,491).
5. Disclosed gaps: Assistant no history API; Playground model registry
   pending; TTS voice registry member-gated; admin/write surfaces
   visible anonymously (warn mode auth).
6. Peter correction: "thlak = good" is incorrect; hoih = good.
   Check DB/gold sets and SOP example.

## Safe for content now
Word explorer, dictionary, TTS demo, IPA, contribute page, corpus stats
(as shown on dashboard, date-stamped).
