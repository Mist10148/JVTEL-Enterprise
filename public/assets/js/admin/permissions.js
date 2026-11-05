import { apiGet, apiPost, requireUser } from "../api.js";

const user = await requireUser();
const rows = document.querySelector("#permission-rows");
const modules = document.querySelector("#modules");
const message = document.querySelector("#permission-message");
if (user?.role !== "owner") {
  document
    .querySelector("main")
    .replaceChildren(
      document.createTextNode(
        "Only an owner can change permissions and modules.",
      ),
    );
} else {
  await loadPermissions();
  document
    .querySelector("#save-permissions")
    .addEventListener("click", savePermissions);
}

async function loadPermissions() {
  try {
    const data = await apiGet("permissions.php");
    rows.replaceChildren();
    modules.replaceChildren();
    for (const role of data.roles.filter((value) => value !== "owner")) {
      for (const feature of data.features)
        rows.append(
          makePermissionRow(
            role,
            feature,
            data.permissions[role]?.[feature] || {},
          ),
        );
    }
    for (const feature of data.features) {
      const label = document.createElement("label");
      label.className = "admin-field";
      const text = document.createElement("span");
      text.textContent = feature.replaceAll("_", " ");
      const input = document.createElement("input");
      input.type = "checkbox";
      input.dataset.module = feature;
      input.checked = data.modules[feature] !== false;
      label.append(text, input);
      modules.append(label);
    }
  } catch (error) {
    setMessage(error.message, "error");
  }
}

function makePermissionRow(role, feature, values) {
  const row = document.createElement("tr");
  const roleCell = document.createElement("td");
  roleCell.textContent = role;
  const featureCell = document.createElement("td");
  featureCell.textContent = feature.replaceAll("_", " ");
  row.append(roleCell, featureCell);
  for (const action of ["view", "create", "edit", "delete"]) {
    const cell = document.createElement("td");
    const input = document.createElement("input");
    input.type = "checkbox";
    input.dataset.role = role;
    input.dataset.feature = feature;
    input.dataset.action = action;
    input.checked = Boolean(values[action]);
    input.setAttribute("aria-label", `${role} ${action} ${feature}`);
    cell.append(input);
    row.append(cell);
  }
  return row;
}

async function savePermissions() {
  const entries = [];
  for (const input of rows.querySelectorAll("input[data-role]")) {
    const key = `${input.dataset.role}:${input.dataset.feature}`;
    let entry = entries.find(
      (value) => value.role + ":" + value.feature === key,
    );
    if (!entry) {
      entry = {
        role: input.dataset.role,
        feature: input.dataset.feature,
        actions: {},
      };
      entries.push(entry);
    }
    entry.actions[input.dataset.action] = input.checked;
  }
  const moduleValues = {};
  for (const input of modules.querySelectorAll("input[data-module]"))
    moduleValues[input.dataset.module] = input.checked;
  try {
    const result = await apiPost("permissions.php", {
      action: "save_permissions",
      permissions: entries,
      modules: moduleValues,
    });
    setMessage(
      `Saved ${result.updated} role permissions and module settings.`,
      "success",
    );
  } catch (error) {
    setMessage(error.message, "error");
  }
}

function setMessage(text, kind = "") {
  message.textContent = text;
  if (kind) message.dataset.kind = kind;
  else delete message.dataset.kind;
}
