# Sanford 145 owners portal

Static site (no build step) presenting the stakeholder report. Open `index.html` through GitHub Pages or any https host, then enter the owner passcode.

- `js/vault.js`: the report data, encrypted (AES-256-GCM, PBKDF2 key). This repo is public, so the figures and names are never committed in plain text.
- `js/portal.js`, `js/charts.js`, `css/portal.css`: the interface.
- `assets/img`: renderings and site photos. **These are not encrypted.**
- `assets/fonts`: Antonio, Arimo, Tinos and Montserrat (open licences). Antonio is the report's own heading font; the others stand in for Arial, Dutch 801 and Nexa.

## Updating the report

```bash
PORTAL_PASSCODE='...' node tools/vault.mjs unpack
```

Edit `report.json` (gitignored, never commit it), then:

```bash
PORTAL_PASSCODE='...' node tools/vault.mjs pack
```

Pack with a different passcode to change it. Older commits still open with the old passcode. The passcode is not stored in the repo and cannot be recovered from it.
