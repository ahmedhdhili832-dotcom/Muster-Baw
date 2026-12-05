# MUSTER Q — Quality Control System

MUSTER Q is a standalone, responsive Quality Control workspace added to the MUSTER BAW repository.

## Open the application

After the branch is merged and GitHub Pages / Netlify deploys the repository, open:

- \`/quality-control/\` (or \`/quality-control/index.html\`)

The main MUSTER BAW navigation also includes a link to MUSTER Q.

## Included modules

- **Dashboard:** inspection outcomes, first-pass rate based on recorded inspections, open defect count and recent activity.
- **Inspections:** in-process, incoming, final, electrical-test and audit records with a configurable fixed starter checklist.
- **Drawing Assistant:** PDF text extraction (multi-page), image OCR in the browser, source-page search, PDF text-hit highlighting, voice input where browser speech recognition is supported, and manually maintained wire / branch / connector / pin records.
- **Defect Management:** category, severity, product, location, lot, quantity, containment and status.
- **NCR Register:** a traceable NCR number is generated when a defect is recorded.
- **8D / CAPA:** structured D1–D8 problem-solving record linked to a defect when selected.
- **FMEA:** S/O/D scoring with an RPN screening calculation.
- **Control Plan:** process, characteristic, specification source, control method, frequency, owner and reaction plan.
- **Quality Analytics:** charts and indicators calculated from local records.
- **Standards Library:** general reference index, not a replacement for licensed standards or plant procedures.
- **Reports & Exports:** CSV exports, JSON backup and print-to-PDF.
- **Settings & Data:** local workspace profile, restore and clear controls.

## Technical design

- Static frontend: HTML, CSS and vanilla JavaScript.
- Local persistence: browser \`localStorage\`.
- PDF text extraction and rendering: PDF.js loaded from CDN on demand.
- Image OCR: Tesseract.js loaded from CDN on demand.
- Voice input: Web Speech API where supported by the browser.
- No API key is embedded in client code.
- No SAP, MES, QMS, ERP or company server integration is included.

## Important limitations

This is a **functional local MVP / engineering prototype**, not yet a certified or production-authorised SEBN QMS.

1. Data stays in the browser on the current device. It is not shared with another inspector, PC or phone, and is not centrally backed up.
2. The Drawing Assistant currently performs PDF text extraction, browser OCR and source-text searching. It does not reliably reconstruct a complete wire path, infer a branch topology, validate connector compatibility, or guarantee OCR accuracy.
3. A highlighted text hit is a location clue only. It is not proof of a physical wire route.
4. OCR and PDF libraries are loaded from public CDNs. Network access is required when they are first used.
5. Numeric values, tolerances, wire sections, lengths, pin assignments, severity and acceptance criteria must be checked against the approved drawing revision, customer requirements, control plan and authorised work instructions.
6. The FMEA RPN is a simple S × O × D indicator. Use the organisation's approved FMEA method and action-priority rules.
7. Standards shown in the library are names and short descriptions only. Obtain the licensed, current, applicable editions through authorised channels.
8. Do not upload confidential drawings, customer identifiers, production data or SEBN internal documents without explicit company authorisation.

## Recommended production roadmap

1. Obtain Quality and IT approval; define data classification, roles and authorised documents.
2. Add secure authentication, role-based access, encrypted database, backups and immutable audit events.
3. Add a controlled document register with revision/effectivity checks and approval workflow.
4. Implement a server-side Vision AI endpoint behind company-approved hosting and credentials.
5. Improve drawing parsing using vector geometry, OCR confidence, page coordinates, connector schemas and manual validation.
6. Add configurable Control Plans, sampling logic, MSA/calibration links, escalation and sign-off.
7. Integrate ERP/MES/QMS only through approved interfaces and validated master data.
8. Validate the system with a documented test plan before any production use.

## Local data model

Workspace data uses the key \`muster_qc_workspace_v1\` and contains:
\`settings\`, \`inspections\`, \`defects\`, \`capas\`, \`fmeas\`, \`controls\`, \`technical\`, \`drawings\`, and \`audit\`.

Export a JSON backup before clearing browser data or changing devices.
