import { apiPut } from "../api.js";

export async function mountPage(root, { apiGet }) {
  const profileForm = root.querySelector("#business-form");
  const checkoutForm = root.querySelector("#defaults-form");

  function showFormMessage(id, text, isError = false) {
    const message = root.querySelector("#" + id);
    message.textContent = text;
    message.dataset.kind = isError ? "error" : "success";
  }

  function fillForm(form, data) {
    for (const [key, value] of Object.entries(data || {})) {
      const field = form.elements.namedItem(key);
      if (field) field.value = value ?? "";
    }
  }

  function setFormDisabled(form, disabled) {
    for (const field of form.elements) {
      field.disabled = disabled;
    }
  }

  // Keep both forms locked until the saved settings load. Saving an empty
  // form would erase the tagline, phone, email, address, hours and links.
  setFormDisabled(profileForm, true);
  setFormDisabled(checkoutForm, true);

  try {
    const settings = await apiGet("settings.php");
    fillForm(profileForm, settings.business);
    fillForm(checkoutForm, {
      tax_rate: settings.checkout?.tax_rate ?? 0,
      tax_enabled: String(Boolean(settings.checkout?.tax_enabled)),
      vat_registered: String(Boolean(settings.business.vat_registered)),
    });
    setFormDisabled(profileForm, false);
    setFormDisabled(checkoutForm, false);
  } catch (error) {
    showFormMessage("profile-message", "Could not load the settings, so saving is turned off. " + error.message, true);
  }

  // Disabled fields are left out of FormData, so read the values before locking the form.
  async function saveForm(form, messageId, action, successText) {
    const values = Object.fromEntries(new FormData(form));
    setFormDisabled(form, true);
    try {
      await apiPut("settings.php", { action, ...values });
      showFormMessage(messageId, successText);
    } catch (error) {
      showFormMessage(messageId, error.message, true);
    } finally {
      setFormDisabled(form, false);
    }
  }

  profileForm.addEventListener("submit", (event) => {
    event.preventDefault();
    saveForm(profileForm, "profile-message", "profile", "Business profile saved.");
  });

  checkoutForm.addEventListener("submit", (event) => {
    event.preventDefault();
    saveForm(checkoutForm, "defaults-message", "checkout", "Checkout defaults saved.");
  });
}
