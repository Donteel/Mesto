# Bilingual news

Approved: one news item has Russian and Hebrew title/body. Readers see the site's selected locale. Incomplete drafts may be saved; publication requires all four nonblank fields. User also explicitly requests immediate production deployment after verification.

Use existing news_posts and published_news snapshots, retaining title/body as Russian fields for compatibility and adding title_he/body_he. Public content chooses locale in data access, metadata follows it, one shared id/date/revision. Existing published snapshots lacking Hebrew keep their old text until translated and republished; no automatic translation or deletion. Editor has two visible language groups (RU LTR and HE RTL), preserves all input on errors. Existing admin isolation and PT409 conflict handling remain.

Approaches: extend current relational tables (chosen, reuses security/revisions); per-language rows add unnecessary publication coordination for exactly two fixed supported locales. Keep old RPC as a compatibility wrapper; a new bilingual RPC validates both languages when publishing, including old-client calls. Draft can contain any nonblank content, each title <=180 and each body <=20000.

Check unit validation/locale selection, SQL publication completeness and permissions, migration snapshot preservation, browser language switching and metadata, then build a separate release, apply additive migration, verify real Supabase, activate proxy, retain rollback and clean only own fixtures.
