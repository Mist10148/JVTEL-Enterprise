export async function mountPage(root, { apiGet, user }) {
  const message = root.querySelector("#staff-message");
  const rows = root.querySelector("#staff-rows");
  const refreshButton = root.querySelector("#refresh-staff");
  const stats = root.querySelector("#staff-stats");

  if (user?.role !== "owner") {
    root
      .replaceChildren(makeMessage("Only the owner can view the staff directory."));
  } else {
    refreshButton.addEventListener("click", loadStaff);
    await loadStaff();
  }

  async function loadStaff() {
    rows.replaceChildren();
    stats.hidden = true;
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
      showStats(staff);
      setMessage(`${staff.length} staff record${staff.length === 1 ? "" : "s"}.`);
    } catch (error) {
      setMessage(`Could not load the staff directory: ${error.message}`, "error");
    }
  }

  // users.php returns every staff record, so these counts are exact
  function showStats(staff) {
    const active = staff.filter((member) => member.is_active).length;
    root.querySelector("#stat-total").textContent = staff.length;
    root.querySelector("#stat-active").textContent = active;
    root.querySelector("#stat-inactive").textContent = staff.length - active;
    stats.hidden = false;
  }

  function makeStaffRow(member) {
    const row = document.createElement("tr");

    // Initials, name and email, as in the design's person cell
    const nameCell = document.createElement("td");
    const person = document.createElement("div");
    person.className = "person";
    const avatar = document.createElement("span");
    avatar.className = "avatar";
    avatar.setAttribute("aria-hidden", "true");
    avatar.textContent = initials(member.name);
    const text = document.createElement("span");
    const name = document.createElement("span");
    name.className = "cell-main";
    name.textContent = member.name || "Unnamed staff member";
    const email = document.createElement("span");
    email.className = "cell-sub";
    email.textContent = member.email || "No email on record";
    text.append(name, email);
    person.append(avatar, text);
    nameCell.append(person);

    row.append(
      nameCell,
      badgeCell(formatRole(member.role), ["owner", "manager"].includes(member.role) ? "badge badge-info no-dot" : "badge no-dot"),
      badgeCell(member.is_active ? "Active" : "Disabled", member.is_active ? "badge badge-success" : "badge badge-danger"),
      makeCell(formatDate(member.last_login_at, "Never")),
      makeCell(formatDate(member.created_at, "Unknown", false)),
    );
    return row;
  }

  function badgeCell(text, className) {
    const cell = document.createElement("td");
    const badge = document.createElement("span");
    badge.className = className;
    badge.textContent = text;
    cell.append(badge);
    return cell;
  }

  function makeCell(value) {
    const cell = document.createElement("td");
    cell.textContent = value;
    return cell;
  }

  function initials(fullName) {
    const parts = String(fullName || "").trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return "?";
    return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
  }

  function formatRole(role) {
    if (!role) return "Unknown";
    return role[0].toUpperCase() + role.slice(1).replaceAll("_", " ");
  }

  function formatDate(value, emptyLabel, withTime = true) {
    if (!value) return emptyLabel;
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;
    return date.toLocaleString("en-PH", withTime
      ? { dateStyle: "medium", timeStyle: "short" }
      : { dateStyle: "medium" });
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
