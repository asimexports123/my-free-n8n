# Hollrz Directory Browser Runner

This repository contains a small Playwright runner executed on GitHub-hosted Actions runners.

## Purpose

- Open a supplied public directory page.
- Inspect the visible content, forms, fields, buttons and links.
- Save a screenshot and JSON inspection result as a workflow artifact.
- Use later, reviewed browser scripts for submissions that satisfy Hollrz's free-listing rules.

## Safety rules

- Never bypass CAPTCHAs, Turnstile, bot checks or access controls.
- Never pay, select paid upgrades, add mandatory badges/backlinks, or invent product claims.
- Do not store passwords, OAuth tokens, mailbox credentials or session cookies in this repository.
- The first run is inspection-only. It does not submit a listing.
- Inspect each website's own terms and submission requirements before any external form submission.

## Run

Open the **Actions** tab and run **Hollrz browser runner**, or push a change under `browser_runner/`.

By default, it inspects `https://thehackstack.com/add-product`. A manually dispatched run can specify another URL.
