# QR Everywhere implementation plan

**Goal** Give Lord Labs a web studio for designing QR codes, printing them and updating their destination afterward.

**Architecture** Vite and React run the design editor in the browser. A Cloudflare Worker exposes public scan links and owner-only management endpoints backed by D1. Owner keys can be backed up and restored on another device. The browser processes artwork locally.

**Design** Use editorial typography, ample whitespace, a neutral page and a restrained violet accent. Put a working editor directly beneath the hero. Use original QR artwork and product-specific copy.

1. Define and test link, file and contact validation, scan aggregation, ownership and vCard output. Keep scan URLs stable through updates.
2. Build the editor with live preview, color and module controls, logo overlay, image blending and PNG export. Decode the rendered canvas and compare the result with the expected payload.
3. Build My Codes with publishing, destination editing, portable access and seven days of scan counts. Test the editor and the public scan route together.
4. Publish `Lord-Labs/qr-everywhere` and deploy to `qr.lordlabs.tech`. Add it to the Lord Labs portfolio and register the local Git checkout as a Codex project.
