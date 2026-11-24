import { apiPut } from "../api.js";
import { attachPhoneValidation } from "../phone-validation.js";

export async function mountPage(root, { apiGet }) {
  const profileForm = root.querySelector("#business-form");
  const checkoutForm = root.querySelector("#defaults-form");
  attachPhoneValidation(profileForm.elements.phone, { allowMultiple: true });

  // Last loaded or saved values per form, used by "Discard changes" since form.reset() would blank them
  const savedValues = new Map();

  function showFormMessage(id, text, isError = false) {
    const message = root.querySelector("#" + id);
    message.textContent = text;
    message.dataset.kind = isError ? "error" : "success";
  }

  function fillForm(form, data) {
    for (const [key, value] of Object.entries(data || {})) {
      const field = form.elements.namedItem(key);
      if (!field) continue;
      // The yes/no options are switches; their saved value is the text "true" or "false"
      if (field.type === "checkbox") field.checked = String(value) === "true";
      else field.value = value ?? "";
    }
    savedValues.set(form, { ...(savedValues.get(form) || {}), ...data });
  }

  // Same payload as before: every field as text, switches as "true" / "false"
  function readForm(form) {
    const values = Object.fromEntries(new FormData(form));
    for (const field of form.elements) {
      if (field.type === "checkbox" && field.name) values[field.name] = String(field.checked);
    }
    return values;
  }

  function setFormDisabled(form, disabled) {
    for (const field of form.elements) {
      field.disabled = disabled;
    }
  }

  // Keep both forms locked until settings load so an empty form can't erase saved details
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

  // Disabled fields are left out of FormData, so read the values before locking the form
  async function saveForm(form, messageId, action, successText) {
    if (form === profileForm && !form.elements.phone.checkValidity()) {
      form.elements.phone.reportValidity();
      return;
    }
    const values = readForm(form);
    setFormDisabled(form, true);
    try {
      await apiPut("settings.php", { action, ...values });
      savedValues.set(form, { ...(savedValues.get(form) || {}), ...values });
      showFormMessage(messageId, successText);
    } catch (error) {
      showFormMessage(messageId, error.message, true);
    } finally {
      setFormDisabled(form, false);
    }
  }

  function discardChanges(form, messageId) {
    if (!savedValues.has(form)) return;
    fillForm(form, savedValues.get(form));
    const message = root.querySelector("#" + messageId);
    message.textContent = "";
    delete message.dataset.kind;
  }

  profileForm.addEventListener("submit", (event) => {
    event.preventDefault();
    saveForm(profileForm, "profile-message", "profile", "Business profile saved.");
  });

  checkoutForm.addEventListener("submit", (event) => {
    event.preventDefault();
    saveForm(checkoutForm, "defaults-message", "checkout", "Checkout defaults saved.");
  });

  profileForm.querySelector("[data-discard]").addEventListener("click", () => discardChanges(profileForm, "profile-message"));
  checkoutForm.querySelector("[data-discard]").addEventListener("click", () => discardChanges(checkoutForm, "defaults-message"));
}
