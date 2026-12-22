// Public settings only. Everything in this file is visible to visitors.
// Never put a Sola xKey, USAePay source key/PIN or Turnstile secret here:
// those belong in the Apps Script project's Script Properties.
// The card form stays hidden until all three donation values are filled in.
window.SASOV_CONFIG = {
  appsScriptUrl: '',     // Apps Script web app URL ending in /exec
  solaIfieldsKey: '',    // Sola (Cardknox) iFields key, starts with ifields_
  turnstileSiteKey: '',  // Cloudflare Turnstile site key
  campaignId: 'sasov-ohel',
  campaignName: 'Ohel of the Sasov Rebbe'
};
