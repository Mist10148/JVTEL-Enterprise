export async function mountPage(root, { apiGet, user }) {
  const message = root.querySelector("#staff-message");
  const rows = root.querySelector("#staff-rows");
  const refreshButton = root.querySelector("#refresh-staff");

  if (user?.role !== "owner") {
    root
      .replaceChildren(makeMessage("Only the owner can view the staff directory."));
  } else {
    refreshButton.addEventListener("click", loadStaff);
    await loadStaff();
  }

  async function loadStaff() {
    rows.replaceChildren();
    setMessage("Loading staff…");

    try {
      const staff = await apiGet("users.php");
      if (staff.length === 0) {
        setMessage("No staff records were found.");
        return;
      }

      for (const member of staff) {
        rows.append(makeStaffRow(member));
      }
      setMessage(`${staff.length} staff record${staff.length === 1 ? "" : "s"}.`);
    } catch (error) {
      setMessage(`Could not load the staff directory: ${error.message}`, "error");
    }
  }

  function makeStaffRow(member) {
    const row = document.createElement("tr");
    const nameCell = makeCell(member.name || "Unnamed staff member");
    const email = document.createElement("small");
    email.className = "admin-muted";
    email.textContent = member.email || "No email on record";
    nameCell.append(document.createElement("br"), email);

    row.append(
      nameCell,
      makeCell(formatRole(member.role)),
      makeCell(member.is_active ? "Active" : "Inactive"),
      makeCell(formatDate(member.last_login_at, "Never")),
      makeCell(formatDate(member.created_at, "Unknown")),
    );
    return row;
  }

  function makeCell(value) {
    const cell = document.createElement("td");
    cell.textContent = value;
    return cell;
  }

  function formatRole(role) {
    if (!role) return "Unknown";
    return role[0].toUpperCase() + role.slice(1).replaceAll("_", " ");
  }

  function formatDate(value, emptyLabel) {
    if (!value) return emptyLabel;
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;
    return date.toLocaleString("en-PH", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  }

  function setMessage(text, kind = "") {
    message.textContent = text;
    if (kind) message.dataset.kind = kind;
    else delete message.dataset.kind;
  }

  function makeMessage(text) {
    const paragraph = document.createElement("p");
    paragraph.className = "admin-message";
    paragraph.textContent = text;
    return paragraph;
  }
}
