# Mesto Facebook Identity Implementation Plan

> **For agentic workers:** Execute the approved artifact task inline. This is graphic asset production, with no application code changes.

**Goal:** Deliver the existing Mesto identity as reusable vector logos and upload-ready Facebook images.

**Architecture:** Reuse the exact SVG silhouette and convert Segoe UI lettering to outlines using Windows typography. Render with the repository's installed sharp package.

**Tech Stack:** SVG, Windows WPF glyph geometry, Node.js, sharp.

**Spec:** `docs/superpowers/specs/2026-11-23-mesto-facebook-design.md`

## Global Constraints

- Preserve the approved mark; graphite #27272a, milk #f4f4f1, soft green accents.
- Exact Russian cover copy: «Специалисты и услуги в Израиле».
- No application, database, authentication, analytics, deployment, or Facebook account mutations.

## Review Focus

- SVGs open without external fonts or linked raster assets.
- The avatar mark remains intact in a circular crop.
- Cover copy remains clear at the smaller export size.
- Transparent white artwork is inspected against graphite.
- Export dimensions and ZIP contents match the delivery notes.

## Task 1: Produce and inspect the identity package

- [x] Export outline geometry and produce logo, mark, avatar, and cover SVGs under `artifacts/mesto-facebook/`.
- [x] Render PNGs, including a visual contact sheet and circle-crop inspection.
- [x] Inspect previews; adjust logo vertical alignment and inspect the smaller cover.
- [x] Validate SVGs and image dimensions, write delivery notes, and package 13 files as ZIP.
