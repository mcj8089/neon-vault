/* =========================================================================
   Domain lock
   -------------------------------------------------------------------------
   The build is licensed to localhost and pipygames.com. Any other host sees
   a three-second notice, then the page navigates to the official site.
   `file://` is allowed so the single-file build keeps working offline.
   ========================================================================= */

export const DOMAINS_CONFIG = {
  enabled: true,
  allowedHosts: ["localhost", "127.0.0.1", "::1", "pipygames.com", "www.pipygames.com"],
  allowSubdomainsOf: ["pipygames.com"],
  allowedProtocols: ["http:", "https:", "file:"],
  allowFileProtocol: true,
  redirectUrl: "https://pipygames.com",
  redirectDelay: 3000,
  notice: true,
};
