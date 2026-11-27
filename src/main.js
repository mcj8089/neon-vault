/* =========================================================================
   Neon Vault — entry point
   -------------------------------------------------------------------------
   Builds the four long-lived layers once: the SDK facade, the DOM/canvas
   effects, the three.js ambient dust and the screen controller. Everything
   else is created and destroyed per table by the UI.
   ========================================================================= */

import { SDK } from "./sdk/sdk.js";
import { EffectsLayer } from "./art/effects.js";
import { AmbientLayer } from "./art/ambient.js";
import { UI } from "./ui/ui.js";

const sdk = SDK.init();

const effects = new EffectsLayer(
  document.getElementById("fx"),
  document.getElementById("shell")
);

const ambient = new AmbientLayer(document.getElementById("ambient"));

const ui = new UI({ sdk, effects, ambient });

window.NeonVault = { sdk, ui, effects, ambient };

ui.boot().catch((err) => {
  console.error("[NeonVault] boot failed", err);
  const loader = document.getElementById("loader");
  if (loader) {
    loader.classList.add("is-broken");
    const status = document.getElementById("loaderStatus");
    if (status) status.textContent = "The vault jammed. Reload to try again.";
  }
});
