import { apiGet, apiPost, apiPut, requireUser } from "../api.js";

const money = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
});
const user = await requireUser();
const mayUseFinance = ["owner", "bookkeeper"].includes(user?.role);
const accounts = [];
const byId = (id) => document.getElementById(id);
const accountRows = byId("account-rows");
const journalLines = byId("journal-lines");

if (user) {
  byId("user-name").textContent = user.name || "Signed-in user";
  byId("user-role").textContent = (user.role || "staff").replaceAll("_", " ");
  byId("user-initials").textContent = initials(user.name);
}
if (!mayUseFinance) {
  setMessage(
    byId("page-message"),
    "Accounting is available to owners and bookkeepers. Ask an owner if you need access.",
    "error",
  );
  document
    .querySelectorAll(".finance-tab-panel, .finance-tabs, #top-new-journal")
    .forEach((element) => {
      element.hidden = true;
    });
} else {
  initialize();
}

async function initialize() {
  const today = localDate();
  const monthStart = `${today.slice(0, 8)}01`;
  byId("today-label").textContent = new Intl.DateTimeFormat("en-PH", {
    dateStyle: "full",
  }).format(new Date(`${today}T12:00:00`));
  byId("journal-date").value = today;
  byId("journal-from").value = monthStart;
  byId("journal-to").value = today;
  byId("ledger-from").value = monthStart;
  byId("ledger-to").value = today;

  document
    .querySelectorAll("[data-tab]")
    .forEach((tab) =>
      tab.addEventListener("click", () => openTab(tab.dataset.tab)),
    );
  document
    .querySelectorAll("[data-open-tab]")
    .forEach((button) =>
      button.addEventListener("click", () => openTab(button.dataset.openTab)),
    );
  byId("top-new-journal").addEventListener("click", () =>
    openJournalComposer(),
  );
  byId("show-journal-form").addEventListener("click", () =>
    openJournalComposer(),
  );
  byId("close-journal-form").addEventListener("click", closeJournalComposer);
  byId("cancel-journal").addEventListener("click", closeJournalComposer);
  byId("toggle-new-account").addEventListener("click", () => {
    byId("account-form").hidden = false;
    byId("account-code").focus();
  });
  byId("cancel-account").addEventListener("click", () => {
    byId("account-form").reset();
    byId("account-form").hidden = true;
  });
  byId("account-search").addEventListener("input", renderAccounts);
  byId("account-form").addEventListener("submit", createAccount);
  byId("journal-form").addEventListener("submit", postJournal);
  byId("add-journal-line").addEventListener("click", () => addJournalLine());
  byId("journal-filters").addEventListener("submit", loadJournals);
  byId("ledger-filters").addEventListener("submit", loadLedger);
  byId("reconciliation-import-form").addEventListener(
    "submit",
    importStatement,
  );
  byId("reconciliation-import").addEventListener("change", loadReconciliationLines);
  byId("reload-reconciliation").addEventListener("click", async () => {
    await loadReconciliationImports();
    await loadReconciliationLines();
  });
  await loadAccounts();
  addJournalLine();
  addJournalLine();
  await Promise.all([loadJournals(), loadOverview()]);
}

function openTab(name) {
  document.querySelectorAll("[data-tab]").forEach((tab) => {
    const selected = tab.dataset.tab === name;
    tab.setAttribute("aria-selected", String(selected));
    tab.tabIndex = selected ? 0 : -1;
  });
  document.querySelectorAll(".finance-tab-panel").forEach((panel) => {
    panel.hidden = panel.id !== `${name}-panel`;
  });
  if (name === "journals") loadJournals();
  if (name === "reconciliation") loadReconciliation();
}

async function loadReconciliation() {
  await Promise.all([loadReconciliationAccounts(), loadReconciliationImports()]);
  await loadReconciliationLines();
}

async function loadReconciliationAccounts() {
  const select = byId("reconciliation-account");
  const previous = select.value;
  try {
    const choices = await apiGet("reconciliation.php?view=accounts");
    select.replaceChildren();
    choices.forEach((account) => {
      const option = document.createElement("option");
      option.value = account.id;
      option.textContent = `${account.code} · ${account.name}`;
      select.append(option);
    });
    if (previous) select.value = previous;
    if (!choices.length) {
      setMessage(
        byId("reconciliation-message"),
        "Add an active cash, bank, or e-wallet asset account before importing statements.",
        "error",
      );
    }
  } catch (error) {
    setMessage(byId("reconciliation-message"), error.message, "error");
  }
}

async function loadReconciliationImports() {
  const select = byId("reconciliation-import");
  const previous = select.value;
  try {
    const imports = await apiGet("reconciliation.php?view=imports");
    select.replaceChildren();
    imports.forEach((item) => {
      const option = document.createElement("option");
      option.value = item.id;
      option.textContent = `${item.account_code} · ${item.source_name} · ${item.matched_count}/${item.row_count} matched`;
      select.append(option);
    });
    if (previous && imports.some((item) => String(item.id) === previous)) {
      select.value = previous;
    }
    byId("reconciliation-empty").hidden = imports.length > 0;
    if (!imports.length) {
      byId("reconciliation-summary").textContent = "No statements imported yet.";
      byId("reconciliation-rows").replaceChildren();
    }
  } catch (error) {
    setMessage(byId("reconciliation-message"), error.message, "error");
  }
}

async function loadReconciliationLines() {
  const importId = byId("reconciliation-import").value;
  const rows = byId("reconciliation-rows");
  rows.replaceChildren();
  if (!importId) return;
  try {
    const lines = await apiGet(
      `reconciliation.php?view=lines&import_id=${encodeURIComponent(importId)}`,
    );
    const matched = lines.filter((line) => line.matched_journal_line_id != null);
    const matchedAmount = matched.reduce(
      (sum, line) => sum + Number(line.amount),
      0,
    );
    byId("reconciliation-summary").textContent =
      `${matched.length} of ${lines.length} matched · ${fmt(matchedAmount)} matched statement total`;
    byId("reconciliation-empty").hidden = lines.length > 0;
    lines.forEach((line) => rows.append(createReconciliationRow(line)));
  } catch (error) {
    setMessage(byId("reconciliation-message"), error.message, "error");
  }
}

function createReconciliationRow(line) {
  const row = document.createElement("tr");
  row.append(
    cell(formatDate(line.transaction_date)),
    cell(line.description),
    cell(line.reference),
    numericCell(line.amount),
  );
  const status = document.createElement("td");
  const actions = document.createElement("td");
  if (line.matched_journal_line_id != null) {
    status.textContent = `Matched · ${line.matched_entry_no || "Journal entry"}`;
    const undo = actionButton("Unmatch", "btn btn-quiet");
    undo.addEventListener("click", async () => {
      undo.disabled = true;
      try {
        await apiPost("reconciliation.php", {
          action: "unmatch",
          line_id: line.id,
        });
        await loadReconciliationLines();
        await loadReconciliationImports();
      } catch (error) {
        setMessage(byId("reconciliation-message"), error.message, "error");
        undo.disabled = false;
      }
    });
    actions.append(undo);
  } else {
    status.textContent = "Unmatched";
    const find = actionButton("Find matches", "btn btn-quiet");
    find.addEventListener("click", () =>
      findReconciliationCandidates(line, status, actions),
    );
    actions.append(find);
  }
  row.append(status, actions);
  return row;
}

async function findReconciliationCandidates(line, status, actions) {
  actions.replaceChildren();
  status.textContent = "Finding exact amount matches…";
  try {
    const candidates = await apiGet(
      `reconciliation.php?view=candidates&line_id=${encodeURIComponent(line.id)}`,
    );
    if (!candidates.length) {
      status.textContent = "No exact amount match within seven days. Record the missing ledger item first.";
      const close = actionButton("Close", "btn btn-quiet");
      close.addEventListener("click", loadReconciliationLines);
      actions.append(close);
      return;
    }
    status.textContent = "Select the ledger entry to match";
    const select = document.createElement("select");
    select.setAttribute("aria-label", `Ledger match for statement row ${line.row_number}`);
    candidates.forEach((candidate) => {
      const option = document.createElement("option");
      option.value = candidate.journal_line_id;
      option.textContent = `${formatDate(candidate.entry_date)} · ${candidate.entry_no} · ${candidate.memo} · ${fmt(candidate.amount)}`;
      select.append(option);
    });
    const match = actionButton("Match", "btn btn-primary");
    match.addEventListener("click", async () => {
      match.disabled = true;
      try {
        await apiPost("reconciliation.php", {
          action: "match",
          line_id: line.id,
          journal_line_id: select.value,
        });
        await loadReconciliationLines();
        await loadReconciliationImports();
        setMessage(byId("reconciliation-message"), "Statement row matched.");
      } catch (error) {
        setMessage(byId("reconciliation-message"), error.message, "error");
        match.disabled = false;
      }
    });
    actions.append(select, match);
  } catch (error) {
    status.textContent = "Could not load matches.";
    setMessage(byId("reconciliation-message"), error.message, "error");
  }
}

async function importStatement(event) {
  event.preventDefault();
  const file = byId("statement-file").files[0];
  const accountId = byId("reconciliation-account").value;
  if (!file || !accountId) return;
  if (file.size > 5 * 1024 * 1024) {
    setMessage(byId("reconciliation-message"), "Choose a CSV file up to 5 MB.", "error");
    return;
  }
  const button = event.currentTarget.querySelector('button[type="submit"]');
  button.disabled = true;
  setMessage(byId("reconciliation-message"), "Reading and checking statement rows…");
  try {
    const rows = parseStatementCsv(await file.text());
    await apiPost("reconciliation.php", {
      action: "import",
      account_id: accountId,
      filename: file.name,
      rows,
    });
    event.currentTarget.reset();
    await loadReconciliationImports();
    await loadReconciliationLines();
    setMessage(byId("reconciliation-message"), `${rows.length} statement rows imported. Match each row to a posted ledger entry.`);
  } catch (error) {
    setMessage(byId("reconciliation-message"), error.message, "error");
  } finally {
    button.disabled = false;
  }
}

function parseStatementCsv(text) {
  const records = [];
  let record = [];
  let field = "";
  let quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (quoted) {
      if (char === '"' && text[index + 1] === '"') {
        field += '"';
        index += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        field += char;
      }
    } else if (char === '"' && field === "") {
      quoted = true;
    } else if (char === ",") {
      record.push(field.trim());
      field = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[index + 1] === "\n") index += 1;
      record.push(field.trim());
      if (record.some((value) => value !== "")) records.push(record);
      record = [];
      field = "";
    } else {
      field += char;
    }
  }
  if (quoted) throw new Error("The CSV has an unclosed quoted field.");
  record.push(field.trim());
  if (record.some((value) => value !== "")) records.push(record);
  if (records.length < 2) throw new Error("The CSV needs a header and at least one transaction row.");

  const headers = records[0].map((value, index) =>
    (index === 0 ? value.replace(/^\uFEFF/, "") : value).toLowerCase(),
  );
  const dateIndex = headers.indexOf("date");
  const descriptionIndex = headers.indexOf("description");
  const amountIndex = headers.indexOf("amount");
  const referenceIndex = headers.indexOf("reference");
  if ([dateIndex, descriptionIndex, amountIndex].some((index) => index < 0)) {
    throw new Error("CSV headers must include date, description, and amount. Reference is optional.");
  }
  const data = records.slice(1);
  if (data.length > 500) throw new Error("Import up to 500 transaction rows at a time.");
  return data.map((values, index) => {
    const date = values[dateIndex] || "";
    const amount = values[amountIndex] || "";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(`${date}T00:00:00Z`))) {
      throw new Error(`Row ${index + 2}: date must use YYYY-MM-DD.`);
    }
    if (!/^[+-]?\d{1,10}(?:\.\d{1,2})?$/.test(amount) || Number(amount) === 0) {
      throw new Error(`Row ${index + 2}: amount must be non-zero, signed if needed, and use up to 2 decimals.`);
    }
    return {
      date,
      description: values[descriptionIndex] || "",
      amount,
      reference: referenceIndex < 0 ? "" : values[referenceIndex] || "",
    };
  });
}

function openJournalComposer() {
  openTab("journals");
  byId("journal-form").hidden = false;
  byId("journal-memo").focus();
}

function closeJournalComposer() {
  byId("journal-form").hidden = true;
  byId("journal-message").textContent = "";
}

async function loadAccounts() {
  setMessage(byId("page-message"), "Loading accounting records…");
  try {
    const result = await apiGet("accounting.php?view=accounts");
    accounts.splice(0, accounts.length, ...result);
    renderAccounts();
    refreshAccountSelectors();
    byId("account-count").textContent = String(accounts.length);
    byId("active-count").textContent =
      `${accounts.filter((a) => truthy(a.is_active)).length} active · inactive accounts stay in history`;
    setMessage(byId("page-message"), "Your accounting records are up to date.");
  } catch (error) {
    setMessage(
      byId("page-message"),
      `${error.message} If this database is new, apply the finance migration after the schema and seed files.`,
      "error",
    );
  }
}

function renderAccounts() {
  accountRows.replaceChildren();
  const search = byId("account-search").value.trim().toLowerCase();
  const visible = accounts.filter((a) =>
    `${a.code} ${a.name} ${a.account_type}`.toLowerCase().includes(search),
  );
  byId("account-result-count").textContent =
    `${visible.length} of ${accounts.length} accounts`;
  byId("accounts-empty").hidden = visible.length > 0;
  for (const account of visible) {
    const row = document.createElement("tr");
    row.append(cell(account.code));
    const nameCell = document.createElement("td");
    const name = document.createElement("input");
    name.value = account.name;
    name.maxLength = 120;
    name.disabled = true;
    name.setAttribute("aria-label", `Account name for ${account.code}`);
    name.className = "finance-account-name";
    nameCell.append(name);
    row.append(
      nameCell,
      cell(capitalize(account.account_type)),
      numericCell(account.total_debits),
      numericCell(account.total_credits),
    );
    const statusCell = document.createElement("td");
    const status = document.createElement("span");
    status.className = `finance-status ${truthy(account.is_active) ? "is-active" : "is-inactive"}`;
    status.textContent = truthy(account.is_active) ? "Active" : "Inactive";
    statusCell.append(status);
    row.append(statusCell);
    const actionCell = document.createElement("td");
    if (!truthy(account.is_system)) {
      const edit = actionButton("Edit", "btn btn-quiet");
      edit.addEventListener("click", () => {
        if (name.disabled) {
          name.disabled = false;
          statusCell.replaceChildren();
          const active = document.createElement("input");
          active.type = "checkbox";
          active.checked = truthy(account.is_active);
          active.setAttribute(
            "aria-label",
            `Account ${account.code} is active`,
          );
          statusCell.append(active);
          edit.textContent = "Save";
          edit.className = "btn btn-primary";
          name.focus();
        } else
          updateAccount(account, name, statusCell.querySelector("input"), edit);
      });
      actionCell.append(edit);
    } else actionCell.append(document.createTextNode("System"));
    row.append(actionCell);
    accountRows.append(row);
  }
}

async function createAccount(event) {
  event.preventDefault();
  const form = byId("account-form");
  const button = form.querySelector('[type="submit"]');
  button.disabled = true;
  try {
    const result = await apiPost("accounting.php", {
      action: "create_account",
      ...Object.fromEntries(new FormData(form)),
    });
    form.reset();
    form.hidden = true;
    setMessage(
      byId("account-form-message"),
      `Account ${result.code} was added to the chart.`,
      "success",
    );
    await loadAccounts();
  } catch (error) {
    setMessage(byId("account-form-message"), error.message, "error");
  } finally {
    button.disabled = false;
  }
}

async function updateAccount(account, name, active, button) {
  button.disabled = true;
  try {
    await apiPut("accounting.php", {
      action: "update_account",
      id: account.id,
      name: name.value.trim(),
      is_active: active.checked,
    });
    setMessage(
      byId("account-form-message"),
      `${account.code} was updated.`,
      "success",
    );
    await loadAccounts();
  } catch (error) {
    setMessage(byId("account-form-message"), error.message, "error");
    button.disabled = false;
  }
}

function refreshAccountSelectors() {
  const active = accounts.filter((account) => truthy(account.is_active));
  const ledger = byId("ledger-account");
  const previousLedger = ledger.value;
  ledger.replaceChildren();
  accounts.forEach((account) => {
    const option = document.createElement("option");
    option.value = account.id;
    option.textContent = `${account.code} · ${account.name}${truthy(account.is_active) ? "" : " (inactive)"}`;
    ledger.append(option);
  });
  if (previousLedger) ledger.value = previousLedger;
  journalLines.querySelectorAll("select[data-account]").forEach((select) => {
    const previous = select.value;
    select.replaceChildren();
    active.forEach((account) => {
      const option = document.createElement("option");
      option.value = account.id;
      option.textContent = `${account.code} · ${account.name}`;
      select.append(option);
    });
    if (previous) select.value = previous;
  });
  refreshJournalTotals();
}

function addJournalLine() {
  const row = document.createElement("tr");
  const accountCell = document.createElement("td");
  const account = document.createElement("select");
  account.dataset.account = "true";
  account.setAttribute("aria-label", "Account for this journal line");
  accountCell.append(account);
  const noteCell = document.createElement("td");
  const note = document.createElement("input");
  note.maxLength = 200;
  note.placeholder = "Optional detail";
  note.setAttribute("aria-label", "Optional line note");
  noteCell.append(note);
  const debitCell = document.createElement("td");
  const debit = amountInput("debit");
  debitCell.append(debit);
  const creditCell = document.createElement("td");
  const credit = amountInput("credit");
  creditCell.append(credit);
  const removeCell = document.createElement("td");
  const remove = actionButton("Remove", "btn btn-quiet");
  remove.setAttribute("aria-label", "Remove journal line");
  remove.addEventListener("click", () => {
    row.remove();
    refreshJournalTotals();
  });
  removeCell.append(remove);
  row.append(accountCell, noteCell, debitCell, creditCell, removeCell);
  journalLines.append(row);
  refreshAccountSelectors();
  return row;
}

function amountInput(side) {
  const input = document.createElement("input");
  input.type = "number";
  input.min = "0";
  input.step = "0.01";
  input.inputMode = "decimal";
  input.placeholder = "0.00";
  input.dataset.amount = side;
  input.setAttribute(
    "aria-label",
    side === "debit" ? "Debit amount" : "Credit amount",
  );
  input.addEventListener("input", () => {
    if (Number(input.value) > 0)
      input
        .closest("tr")
        .querySelector(
          `[data-amount="${side === "debit" ? "credit" : "debit"}"]`,
        ).value = "";
    refreshJournalTotals();
  });
  return input;
}

function refreshJournalTotals() {
  const values = [...journalLines.querySelectorAll("tr")].map((row) => ({
    debit: cents(row.querySelector('[data-amount="debit"]').value),
    credit: cents(row.querySelector('[data-amount="credit"]').value),
  }));
  const invalid = values.some(
    (line) => line.debit === null || line.credit === null,
  );
  const debits = values.reduce((sum, line) => sum + (line.debit || 0), 0);
  const credits = values.reduce((sum, line) => sum + (line.credit || 0), 0);
  const delta = Math.abs(debits - credits);
  byId("debit-total").textContent = fmt(debits / 100);
  byId("credit-total").textContent = fmt(credits / 100);
  byId("journal-difference").textContent = fmt(delta / 100);
  const balanced =
    values.length >= 2 &&
    !invalid &&
    debits > 0 &&
    debits === credits &&
    values.every((x) => x.debit > 0 !== x.credit > 0);
  byId("journal-state").textContent = balanced
    ? "Balanced · ready to post"
    : "Needs balancing";
  byId("journal-state").dataset.state = balanced ? "balanced" : "unbalanced";
  byId("post-journal").disabled =
    !balanced || accounts.filter((a) => truthy(a.is_active)).length < 2;
  return { balanced };
}

async function postJournal(event) {
  event.preventDefault();
  if (!refreshJournalTotals().balanced) return;
  const button = byId("post-journal");
  button.disabled = true;
  const lines = [...journalLines.querySelectorAll("tr")].map((row) => ({
    account_id: row.querySelector("[data-account]").value,
    description: row.querySelector("td:nth-child(2) input").value.trim(),
    debit: row.querySelector('[data-amount="debit"]').value || "0",
    credit: row.querySelector('[data-amount="credit"]').value || "0",
  }));
  try {
    const result = await apiPost("accounting.php", {
      action: "journal",
      memo: byId("journal-memo").value.trim(),
      entry_date: byId("journal-date").value,
      lines,
    });
    setMessage(
      byId("journal-message"),
      `Journal ${result.entry_no} was posted for ${fmt(result.debit_total)}.`,
      "success",
    );
    byId("journal-memo").value = "";
    byId("journal-date").value = localDate();
    journalLines.replaceChildren();
    addJournalLine();
    addJournalLine();
    await Promise.all([loadAccounts(), loadJournals(), loadOverview()]);
    closeJournalComposer();
    setMessage(
      byId("page-message"),
      `Journal ${result.entry_no} was posted successfully.`,
      "success",
    );
  } catch (error) {
    setMessage(byId("journal-message"), error.message, "error");
    refreshJournalTotals();
  } finally {
    button.disabled = !refreshJournalTotals().balanced;
  }
}

async function loadJournals(event) {
  if (event?.preventDefault) event.preventDefault();
  const from = byId("journal-from").value;
  const to = byId("journal-to").value;
  if (!from || !to || from > to) {
    setMessage(
      byId("journal-list-message"),
      "Choose a valid date range: the start date must be on or before the end date.",
      "error",
    );
    return;
  }
  setMessage(byId("journal-list-message"), "Loading entries…");
  byId("journal-rows").replaceChildren();
  try {
    const query = new URLSearchParams({ view: "journals", from, to });
    const data = await apiGet(`accounting.php?${query}`);
    renderJournals(data.journals, byId("journal-rows"));
    byId("journals-empty").hidden = data.journals.length > 0;
    setMessage(
      byId("journal-list-message"),
      `${data.journals.length} posted ${data.journals.length === 1 ? "entry" : "entries"} · ${formatDate(from)} – ${formatDate(to)}`,
    );
  } catch (error) {
    setMessage(byId("journal-list-message"), error.message, "error");
  }
}

async function loadOverview() {
  const today = localDate();
  const from = `${today.slice(0, 8)}01`;
  const query = new URLSearchParams({ view: "journals", from, to: today });
  try {
    const data = await apiGet(`accounting.php?${query}`);
    const journals = data.journals;
    byId("month-entry-count").textContent = String(journals.length);
    const total = journals.reduce(
      (sum, entry) => sum + Number(entry.debit_total || 0),
      0,
    );
    byId("month-debits").textContent = fmt(total);
    byId("month-credits").textContent = fmt(total);
    renderJournals(journals.slice(0, 5), byId("recent-rows"), true);
    byId("recent-message").hidden = journals.length > 0;
    if (!journals.length)
      byId("recent-message").textContent =
        "No journal activity yet this month. When entries are posted, the latest five will appear here.";
  } catch (error) {
    byId("recent-message").textContent = error.message;
  }
}

function renderJournals(journals, target, compact = false) {
  target.replaceChildren();
  journals.forEach((entry) => {
    const row = document.createElement("tr");
    row.append(
      cell(formatDate(entry.entry_date)),
      cell(entry.entry_no),
      cell(entry.memo),
      cell(entry.created_by_name || "—"),
    );
    if (compact) row.append(numericCell(entry.debit_total));
    else
      row.append(
        cell(entry.source_type || "Manual journal"),
        numericCell(entry.debit_total),
      );
    target.append(row);
  });
}

async function loadLedger(event) {
  event?.preventDefault();
  const accountId = byId("ledger-account").value;
  const from = byId("ledger-from").value;
  const to = byId("ledger-to").value;
  if (!accountId || !from || !to || from > to) {
    setMessage(
      byId("ledger-summary"),
      "Choose an account and a valid date range.",
      "error",
    );
    return;
  }
  const target = byId("ledger-rows");
  target.replaceChildren();
  byId("ledger-empty").hidden = true;
  setMessage(byId("ledger-summary"), "Loading account activity…");
  try {
    const query = new URLSearchParams({
      view: "ledger",
      account_id: accountId,
      from,
      to,
    });
    const ledger = await apiGet(`accounting.php?${query}`);
    ledger.entries.forEach((entry) => {
      const row = document.createElement("tr");
      row.append(
        cell(formatDate(entry.entry_date)),
        cell(entry.entry_no),
        cell(entry.description || entry.memo),
        numericCell(entry.debit),
        numericCell(entry.credit),
        numericCell(entry.running_balance),
      );
      target.append(row);
    });
    const opening = Number(ledger.opening_balance);
    const direction = opening === 0 ? "" : opening > 0 ? "Dr" : "Cr";
    setMessage(
      byId("ledger-summary"),
      `${ledger.account.code} · ${ledger.account.name}  |  Opening balance ${fmt(Math.abs(opening))}${direction ? ` ${direction}` : ""}  |  ${ledger.entries.length} ${ledger.entries.length === 1 ? "entry" : "entries"}`,
    );
    byId("ledger-empty").hidden = ledger.entries.length > 0;
  } catch (error) {
    setMessage(byId("ledger-summary"), error.message, "error");
  }
}

function cell(value) {
  const td = document.createElement("td");
  td.textContent = value == null || value === "" ? "—" : String(value);
  return td;
}
function numericCell(value) {
  const td = cell(fmt(value));
  td.className = "numeric";
  return td;
}
function actionButton(label, className) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = className;
  b.textContent = label;
  return b;
}
function fmt(value) {
  return money.format(Number(value) || 0);
}
function cents(value) {
  if (value === "") return 0;
  if (!/^\d+(\.\d{0,2})?$/.test(value)) return null;
  const [whole, fraction = ""] = value.split(".");
  const amount = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  return Number.isSafeInteger(amount) ? amount : null;
}
function truthy(value) {
  return (
    value === true ||
    value === 1 ||
    value === "1" ||
    value === "t" ||
    value === "true"
  );
}
function capitalize(value) {
  return value ? value[0].toUpperCase() + value.slice(1) : "";
}
function initials(name = "") {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((word) => word[0])
      .join("")
      .toUpperCase() || "U"
  );
}
function localDate() {
  const date = new Date();
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
}
function formatDate(value) {
  if (!value) return "—";
  const [y, m, d] = value.slice(0, 10).split("-").map(Number);
  return new Intl.DateTimeFormat("en-PH", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(y, m - 1, d));
}
function setMessage(element, message, kind = "") {
  element.textContent = message;
  if (kind) element.dataset.kind = kind;
  else delete element.dataset.kind;
}
