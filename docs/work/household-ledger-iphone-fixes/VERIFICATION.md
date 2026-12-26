# iPhone Preview fix acceptance — 2026-12-27

Baseline 8abbe4a. Six product/test files only. Canonical dirty source left untouched.

PASS: TypeScript and frontend build; existing household/auth/stocks suites including new speech lifecycle assertions; staging build with existing public Google client ID; eight offline Chrome cases at375/390/430/1440 covering synthetic Passkey list/setup/cancel, interim replacement/final/no duplication, permission error text preservation, AI disabled during listening and no horizontal content overflow. No real microphone, Face ID or paid AI used by acceptance. Original baseline reproduced missing staging Passkey setup and missing interim transcription. Baseline Chrome did not reproduce iPhone horizontal panning.

Producer: one Copilot Free native Coding session; Auto selected GPT-6 Luna then MAI Code2 Flash. Initial launch omitted GPT apply_patch tool, corrected within same session. Narrow acceptance repair guards post-terminal speech results and keeps React state updater pure. No server authentication or API changes. Initial Antigravity read_file blocked and wrote nothing. No paid service enabled.

NOT TESTED: actual iPhone Safari microphone transcription, physical Face ID registration/unlock, iPhone horizontal panning. Staging has its own domain-bound Passkey; register through Login Devices after password unlock. Recheck cancellation remains locked and password after Face ID does not relock. Production deployment is not authorized.
