import { apiPut } from "../api.js";

export async function mountPage(root, { apiGet }) {
  const profile = root.querySelector("#business-form"),
    defaults = root.querySelector("#defaults-form");
  function say(id, text, error = false) {
    const e = root.querySelector("#" + id);
    e.textContent = text;
    e.dataset.kind = error ? "error" : "success";
  }
  function assign(form, data) {
    for (const [key, value] of Object.entries(data || {})) {
      const field = form.elements.namedItem(key);
      if (field) field.value = value ?? "";
    }
  }
  try {
    const d = await apiGet("settings.php");
    assign(profile, d.business);
    assign(defaults, {
      tax_rate: d.checkout?.tax_rate ?? 0,
      tax_enabled: String(Boolean(d.checkout?.tax_enabled)),
      vat_registered: String(Boolean(d.business.vat_registered)),
    });
  } catch (e) {
    say("profile-message", e.message, true);
  }
  profile.addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      await apiPut("settings.php", {
        action: "profile",
        ...Object.fromEntries(new FormData(profile)),
      });
      say("profile-message", "Business profile saved.");
    } catch (err) {
      say("profile-message", err.message, true);
    }
  });
  defaults.addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      const data = Object.fromEntries(new FormData(defaults));
      await apiPut("settings.php", { action: "checkout", ...data });
      say("defaults-message", "Checkout defaults saved.");
    } catch (err) {
      say("defaults-message", err.message, true);
    }
  });
}
