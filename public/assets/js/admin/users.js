import { apiGet, apiPost, apiPut, requireUser } from "../api.js";

const roles = ["owner", "manager", "cashier", "technician", "bookkeeper"];
const currentUser = await requireUser();
const form = document.querySelector("#create-user");
const createMessage = document.querySelector("#create-message");
const usersMessage = document.querySelector("#users-message");
const rows = document.querySelector("#user-rows");

if (currentUser?.role !== "owner") {
  document
    .querySelector("main")
    .replaceChildren(message("Only an owner can manage staff accounts."));
} else {
  fillRoleSelect(document.querySelector("#new-role"));
  await loadUsers();
  document.querySelector("#refresh-users").addEventListener("click", loadUsers);

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(form));
    try {
      const created = await apiPost("users.php", values);
      form.reset();
      setMessage(createMessage, `Created ${created.name}.`, "success");
      await loadUsers();
    } catch (error) {
      setMessage(createMessage, error.message, "error");
    }
  });
}

async function loadUsers() {
  rows.replaceChildren();
  setMessage(usersMessage, "Loading staff…");
  try {
    const users = await apiGet("users.php");
    if (!users.length) {
      setMessage(usersMessage, "No staff accounts found.");
      return;
    }
    for (const user of users) rows.append(createRow(user));
    setMessage(
      usersMessage,
      `${users.length} staff account${users.length === 1 ? "" : "s"}.`,
    );
  } catch (error) {
    setMessage(usersMessage, error.message, "error");
  }
}

function createRow(user) {
  const row = document.createElement("tr");
  const identity = document.createElement("td");
  const name = document.createElement("input");
  name.value = user.name;
  name.maxLength = 120;
  name.setAttribute("aria-label", `Name for ${user.email}`);
  const email = document.createElement("span");
  email.className = "admin-muted";
  email.textContent = user.email;
  identity.append(name, document.createElement("br"), email);

  const roleCell = document.createElement("td");
  const role = document.createElement("select");
  role.setAttribute("aria-label", `Role for ${user.email}`);
  fillRoleSelect(role);
  role.value = user.role;
  roleCell.append(role);

  const activeCell = document.createElement("td");
  const active = document.createElement("input");
  active.type = "checkbox";
  active.checked = Boolean(user.is_active);
  active.setAttribute("aria-label", `Active account for ${user.email}`);
  activeCell.append(active);

  const passwordCell = document.createElement("td");
  const password = document.createElement("input");
  password.type = "password";
  password.minLength = 12;
  // Stops browsers from filling in the signed-in owner's own saved password.
  password.autocomplete = "new-password";
  password.placeholder = "12+ characters";
  password.setAttribute("aria-label", `New password for ${user.email}`);
  passwordCell.append(password);

  const saveCell = document.createElement("td");
  const save = document.createElement("button");
  save.type = "button";
  save.className = "btn";
  save.textContent = "Save";
  const feedback = document.createElement("div");
  feedback.className = "admin-message";
  save.addEventListener("click", async () => {
    save.disabled = true;
    try {
      await apiPut("users.php", {
        id: user.id,
        name: name.value,
        role: role.value,
        is_active: active.checked,
      });
      if (password.value) {
        await apiPost("users.php", {
          action: "reset_password",
          id: user.id,
          new_password: password.value,
        });
      }
      password.value = "";
      setMessage(feedback, "Saved.", "success");
    } catch (error) {
      setMessage(feedback, error.message, "error");
    } finally {
      save.disabled = false;
    }
  });
  saveCell.append(save, feedback);
  row.append(identity, roleCell, activeCell, passwordCell, saveCell);
  return row;
}

function fillRoleSelect(select) {
  select.replaceChildren();
  for (const value of roles) {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = value[0].toUpperCase() + value.slice(1);
    select.append(option);
  }
}

function message(text) {
  const paragraph = document.createElement("p");
  paragraph.className = "admin-message";
  paragraph.textContent = text;
  return paragraph;
}

function setMessage(element, text, kind = "") {
  element.textContent = text;
  if (kind) element.dataset.kind = kind;
  else delete element.dataset.kind;
}
