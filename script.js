import { db } from "./firebaseConfig.js";

import {
  collection,
  getDocs,
  addDoc,
  deleteDoc,
  doc,
  query,
  where
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";


// ========= STATE & STORAGE =========
let participants = [];
let expenses = [];
let reminders = [];


// ========= DOM =========
const participantName = document.getElementById("participantName");
const addParticipantBtn = document.getElementById("addParticipantBtn");
const participantsList = document.getElementById("participantsList");
const participantsHint = document.getElementById("participantsHint");

const expenseDesc = document.getElementById("expenseDesc");
const expenseAmount = document.getElementById("expenseAmount");
const expenseCategory = document.getElementById("expenseCategory");
const expenseTrip = document.getElementById("expenseTrip");
const expensePayer = document.getElementById("expensePayer");
const splitType = document.getElementById("splitType");
const involvedList = document.getElementById("involvedList");

const customSplitContainer = document.getElementById("customSplitContainer");
const customSplitRows = document.getElementById("customSplitRows");
const customSplitTotalText = document.getElementById("customSplitTotalText");

const billInput = document.getElementById("billInput");
const addExpenseBtn = document.getElementById("addExpenseBtn");

const expensesList = document.getElementById("expensesList");
const categoryFilter = document.getElementById("categoryFilter");
const tripFilter = document.getElementById("tripFilter");

const summaryTotal = document.getElementById("summaryTotal");
const settlementList = document.getElementById("settlementList");

const friendStats = document.getElementById("friendStats");
const friendStatsLabel = document.getElementById("friendStatsLabel");

const reminderName = document.getElementById("reminderName");
const reminderAmount = document.getElementById("reminderAmount");
const reminderDate = document.getElementById("reminderDate");
const addReminderBtn = document.getElementById("addReminderBtn");
const remindersList = document.getElementById("remindersList");

// ========= STORAGE =========
async function load() {
  participants = [];
  expenses = [];
  reminders = [];

  const pSnap = await getDocs(collection(db, "participants"));
  pSnap.forEach(d => participants.push({ id: d.id, ...d.data() }));

  const eSnap = await getDocs(collection(db, "expenses"));
  eSnap.forEach(d => expenses.push({ id: d.id, ...d.data() }));

  const rSnap = await getDocs(collection(db, "reminders"));
  rSnap.forEach(d => reminders.push({ id: d.id, ...d.data() }));
}


async function saveParticipant(p) {
  await addDoc(collection(db, "participants"), p);
}

async function saveExpense(e) {
  await addDoc(collection(db, "expenses"), e);
}

async function saveReminder(r) {
  await addDoc(collection(db, "reminders"), r);
}


// ========= UTILS =========
function formatCurrency(n) {
  if (isNaN(n)) return "₹0.00";
  return "₹" + n.toFixed(2);
}

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}
// ///


// ========= PARTICIPANTS =========
async function addParticipant() {
  const name = participantName.value.trim();
  if (!name) return alert("Enter a name.");

  if (participants.some(p => p.name.toLowerCase() === name.toLowerCase())) {
    alert("This name already exists.");
    return;
  }

  await saveParticipant({ name });
  participantName.value = "";

  await load();
  render();
}


function renderParticipants() {
  participantsList.innerHTML = "";
  expensePayer.innerHTML = "";

  if (participants.length === 0) {
    participantsHint.textContent = "Add at least 2 participants to start splitting.";
  } else if (participants.length === 1) {
    participantsHint.textContent = "Add one more participant to start splitting.";
  } else {
    participantsHint.textContent = "";
  }

  participants.forEach(p => {
    const li = document.createElement("li");
    li.className = "chip";
    li.innerHTML = `
      <span class="chip-name" onclick="selectFriend('${p.id}')">${p.name}</span>
      <span class="chip-remove" onclick="removeParticipant('${p.id}')">×</span>
    `;
    participantsList.appendChild(li);

    const opt = document.createElement("option");
    opt.value = p.id;
    opt.textContent = p.name;
    expensePayer.appendChild(opt);
  });

  renderInvolvedList();
}

// ========= INVOLVED LIST =========
function renderInvolvedList() {
  involvedList.innerHTML = "";
  participants.forEach(p => {
    const label = document.createElement("label");
    label.className = "involved-item";
    label.innerHTML = `
      <input type="checkbox" class="involved-checkbox" value="${p.id}" checked>
      <span>${p.name}</span>
    `;
    involvedList.appendChild(label);
  });
}

function getInvolvedIds() {
  const category = expenseCategory.value;
  const payerId = expensePayer.value;

  let ids = Array.from(
    involvedList.querySelectorAll(".involved-checkbox:checked")
  ).map(cb => cb.value);

  // Personal: only payer
  if (category === "Personal" && payerId) {
    return [payerId];
  }

  if (ids.length === 0) {
    ids = participants.map(p => p.id);
  }

  return ids;
}

// ========= CUSTOM SPLIT =========
function updateCustomSplitUI() {
  if (splitType.value !== "custom") {
    customSplitContainer.classList.add("hidden");
    customSplitRows.innerHTML = "";
    customSplitTotalText.textContent = "Total: ₹0.00";
    return;
  }

  customSplitContainer.classList.remove("hidden");
  customSplitRows.innerHTML = "";

  const ids = getInvolvedIds();
  ids.forEach(id => {
    const p = participants.find(x => x.id === id);
    if (!p) return;
    const row = document.createElement("div");
    row.className = "input-row";
    row.innerHTML = `
      <span style="min-width:90px; font-size:0.85rem;">${p.name}</span>
      <input type="number" data-id="${p.id}" min="0" step="0.01" placeholder="0.00">
    `;
    customSplitRows.appendChild(row);
  });

  updateCustomTotal();
}

function updateCustomTotal() {
  let total = 0;
  customSplitRows.querySelectorAll("input[data-id]").forEach(inp => {
    const v = parseFloat(inp.value);
    if (!isNaN(v)) total += v;
  });
  customSplitTotalText.textContent = "Total: " + formatCurrency(total);
}

//              // 
async function deleteExpenseFromDB(docId) {
  await deleteDoc(doc(db, "expenses", docId));
}


// ========= ADD EXPENSE =========
async function addExpense() {

  if (participants.length === 0) return alert("Add participants first.");

  const desc = expenseDesc.value.trim();
  const amount = parseFloat(expenseAmount.value);
  const category = expenseCategory.value;
  const trip = expenseTrip.value.trim();
  const payerId = expensePayer.value;

  if (!desc) return alert("Enter description.");
  if (isNaN(amount) || amount <= 0) return alert("Enter valid amount.");
  if (!payerId) return alert("Choose payer.");

  const involvedIds = getInvolvedIds();

  if (category !== "Personal" && involvedIds.length < 2) {
    return alert("For shared categories, select at least 2 people.");
  }

  const shares = {};

  if (splitType.value === "equal") {
    const share = amount / involvedIds.length;
    involvedIds.forEach(id => (shares[id] = share));
  } else if (splitType.value === "payer-only") {
    // payer pays for everyone, nobody owes anything
    involvedIds.forEach(id => (shares[id] = 0));
  } else if (splitType.value === "custom") {
    let totalCustom = 0;
    customSplitRows.querySelectorAll("input[data-id]").forEach(inp => {
      const id = inp.getAttribute("data-id");
      const v = parseFloat(inp.value);
      const val = isNaN(v) ? 0 : v;
      shares[id] = val;
      totalCustom += val;
    });
    if (Math.abs(totalCustom - amount) > 0.01) {
      return alert(
        "Custom split total must equal " +
          formatCurrency(amount) +
          ". You entered " +
          formatCurrency(totalCustom)
      );
    }
  }

  let billData = null;
  const file = billInput.files[0];

   async function finalize() {
   await saveExpense({
  desc,
  amount,
  category,
  trip,
  paidBy: payerId,
  shares,
  bill: billData
});

expenseDesc.value = "";
expenseAmount.value = "";
expenseTrip.value = "";
billInput.value = "";

await load();
render();

  }

  if (file) {
    const reader = new FileReader();
    reader.onload = e => {
      billData = e.target.result;
      finalize();
    };
    reader.readAsDataURL(file);
  } else {
    finalize();
  }
}

// ========= EXPENSE LIST =========
function openBill(id) {
  const e = expenses.find(x => x.id === id);
  if (!e || !e.bill) return;
  const w = window.open();
  if (!w) return;
  w.document.write(`<title>Bill</title><img src="${e.bill}" style="max-width:100%;height:auto;">`);
}



function getVisibleExpenses() {
  const catVal = categoryFilter.value;
  const tripVal = tripFilter.value;

  return expenses.filter(e => {
    const catOk = catVal === "all" || e.category === catVal;
    const tripOk = tripVal === "all" || e.trip === tripVal;
    return catOk && tripOk;
  });
}
//
async function deleteExpense(id) {
  if (!confirm("Delete this expense?")) return;

  await deleteExpenseFromDB(id);
  await load();
  render();
}


function renderExpenses() {
  expensesList.innerHTML = "";
  const visible = getVisibleExpenses();

  if (visible.length === 0) {
    expensesList.innerHTML = "<p>No expenses found.</p>";
    return;
  }

  visible.forEach(e => {
    const payer = participants.find(p => p.id === e.paidBy);
    const payerName = payer ? payer.name : "Unknown";
    const tripTag = e.trip ? ` · Trip: ${e.trip}` : "";

    const row = document.createElement("div");
    row.className = "list-item";

    const billLink = e.bill
      ? `<span class="delete-btn" onclick="openBill('${e.id}')">View bill</span>`
      : "";

    row.innerHTML = `
      <div>
        <div class="list-title">${e.desc}</div>
        <div class="sub">${payerName} paid · ${e.category}${tripTag}</div>
        ${billLink}
      </div>
      <div style="text-align:right">
        <div>${formatCurrency(e.amount)}</div>
        <div class="delete-btn" onclick="deleteExpense('${e.id}')">🗑 Delete</div>
      </div>
    `;
    expensesList.appendChild(row);
  });
}

// ========= BALANCES & SETTLEMENT =========
function computeBalances() {
  const balances = {};
  participants.forEach(p => {
    balances[p.id] = { id: p.id, name: p.name, paid: 0, share: 0 };
  });

  const filtered = expenses.filter(e => {
    const tripVal = tripFilter.value;
    return tripVal === "all" || e.trip === tripVal;
  });

  filtered.forEach(e => {
    if (balances[e.paidBy]) balances[e.paidBy].paid += e.amount;
    Object.entries(e.shares).forEach(([id, share]) => {
      if (balances[id]) balances[id].share += share;
    });
  });

  return balances;
}

function renderSettlement() {
  settlementList.innerHTML = "";

  const balances = computeBalances();
  const creditors = [];
  const debtors = [];

  Object.values(balances).forEach(b => {
    const net = b.paid - b.share;
    if (net > 0.01) creditors.push({ id: b.id, name: b.name, amount: net });
    else if (net < -0.01) debtors.push({ id: b.id, name: b.name, amount: net });
  });

  creditors.sort((a, b) => b.amount - a.amount);
  debtors.sort((a, b) => a.amount - b.amount);

  const settlements = [];
  let i = 0;
  let j = 0;

  while (i < creditors.length && j < debtors.length) {
    const c = creditors[i];
    const d = debtors[j];
    const pay = Math.min(c.amount, -d.amount);

    settlements.push({ from: d.name, to: c.name, amount: pay });

    c.amount -= pay;
    d.amount += pay;

    if (c.amount < 0.01) i++;
    if (d.amount > -0.01) j++;
  }

  if (settlements.length === 0) {
    settlementList.innerHTML = "<p>Everyone is settled for this trip/filter.</p>";
    // show repayment history below
    const history = getExpensesForCurrentTrip().filter(e => e.category === "Repayment");
    if (history.length > 0) {
      const titleRow = document.createElement("div");
      titleRow.className = "list-item";
      titleRow.innerHTML = `<div class="list-title">Repayment history</div><div></div>`;
      settlementList.appendChild(titleRow);

      history.forEach(e => {
        const row = document.createElement("div");
        row.className = "list-item";
        row.innerHTML = `
          <div>${e.desc}</div>
          <div>${formatCurrency(e.amount)}</div>
        `;
        settlementList.appendChild(row);
      });
    }
    return;
  }

  settlements.forEach(s => {
    const row = document.createElement("div");
    row.className = "list-item";
    row.innerHTML = `
      <div>
        <div>${s.from} → ${s.to}</div>
        <div class="sub">Suggested payment</div>
      </div>
      <div style="text-align:right">
        <div>${formatCurrency(s.amount)}</div>
        <button class="btn btn-small" onclick="markPaid('${s.from}','${s.to}',${s.amount})">Mark paid</button>
      </div>
    `;
    settlementList.appendChild(row);
  });

  // repayment history below suggestions
  const history = getExpensesForCurrentTrip().filter(e => e.category === "Repayment");
  if (history.length > 0) {
    const titleRow = document.createElement("div");
    titleRow.className = "list-item";
    titleRow.innerHTML = `<div class="list-title">Repayment history</div><div></div>`;
    settlementList.appendChild(titleRow);

    history.forEach(e => {
      const row = document.createElement("div");
      row.className = "list-item";
      row.innerHTML = `
        <div>${e.desc}</div>
        <div>${formatCurrency(e.amount)}</div>
      `;
      settlementList.appendChild(row);
    });
  }
}

function getExpensesForCurrentTrip() {
  const tripVal = tripFilter.value;
  if (tripVal === "all") return expenses;
  return expenses.filter(e => e.trip === tripVal);
}

// repayment as history
async function markPaid(fromName, toName, amount) {
  const from = participants.find(p => p.name === fromName);
  const to = participants.find(p => p.name === toName);
  if (!from || !to) return;

  await saveExpense({
    desc: `Repayment from ${from.name} to ${to.name}`,
    amount,
    category: "Repayment",
    trip: tripFilter.value === "all" ? "" : tripFilter.value,
    paidBy: from.id,
    shares: { [to.id]: amount },
    bill: null
  });

  await load();
  render();
}
//
async function removeParticipant(id) {
  if (!confirm("Remove this participant?")) return;

  await deleteDoc(doc(db, "participants", id));
  await load();
  render();
}



// ========= FRIEND STATS =========
function selectFriend(id) {
  const balances = computeBalances();
  const b = balances[id];
  if (!b) return;

  const paid = b.paid;
  const share = b.share;
  const net = paid - share;
  const maxVal = Math.max(paid, share, Math.abs(net), 1);

  friendStats.innerHTML = "";
  friendStatsLabel.textContent = `Stats for ${b.name}`;
  friendStats.appendChild(friendStatsLabel);

  const bars = document.createElement("div");
  bars.className = "friend-bars";

  bars.innerHTML = `
    <div class="friend-bar">
      <div class="friend-bar-fill" style="height:${(paid / maxVal) * 100}%;"></div>
      <div class="friend-bar-label">Paid</div>
      <div class="friend-bar-label">${formatCurrency(paid)}</div>
    </div>
    <div class="friend-bar">
      <div class="friend-bar-fill share" style="height:${(share / maxVal) * 100}%;"></div>
      <div class="friend-bar-label">Share</div>
      <div class="friend-bar-label">${formatCurrency(share)}</div>
    </div>
    <div class="friend-bar">
      <div class="friend-bar-fill net" style="height:${(Math.abs(net) / maxVal) * 100}%;"></div>
      <div class="friend-bar-label">Net</div>
      <div class="friend-bar-label">${formatCurrency(net)}</div>
    </div>
  `;

  friendStats.appendChild(bars);
}

// ========= REMINDERS =========
async function addReminder() {
  const name = reminderName.value.trim();
  const amt = parseFloat(reminderAmount.value);
  const date = reminderDate.value;

  if (!name || !date || isNaN(amt)) {
    alert("Enter valid reminder details");
    return;
  }

  await saveReminder({
    name,
    amount: amt,
    dueDate: date
  });

  reminderName.value = "";
  reminderAmount.value = "";
  reminderDate.value = "";

  await load();
  renderReminders();
}


async function deleteReminder(id) {
  await deleteDoc(doc(db, "reminders", id));
  await load();
  renderReminders();
}


function renderReminders() {
  remindersList.innerHTML = "";
  if (reminders.length === 0) {
    remindersList.innerHTML = "<p>No reminders added yet.</p>";
    return;
  }

  const today = todayStr();

  reminders
    .slice()
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    .forEach(r => {
      let status = "";
      let cls = "";
      if (r.dueDate < today) {
        status = "Overdue";
        cls = "reminder-overdue";
      } else if (r.dueDate === today) {
        status = "Due today";
        cls = "reminder-today";
      } else {
        status = "Upcoming";
        cls = "reminder-upcoming";
      }

      const row = document.createElement("div");
      row.className = "list-item";
      row.innerHTML = `
        <div>
          <div class="list-title">${r.name}</div>
          <div class="sub">${r.dueDate} · <span class="${cls}">${status}</span></div>
        </div>
        <div style="text-align:right">
          <div>${formatCurrency(r.amount)}</div>
          <div class="delete-btn" onclick="deleteReminder('${r.id}')">✔ Paid</div>
        </div>
      `;
      remindersList.appendChild(row);
    });
}

// ========= TRIP FILTER =========
function renderTripFilter() {
  const trips = Array.from(new Set(expenses.map(e => e.trip).filter(t => t && t.trim() !== "")));
  const current = tripFilter.value;

  tripFilter.innerHTML = `<option value="all">All trips</option>`;
  trips.forEach(t => {
    const opt = document.createElement("option");
    opt.value = t;
    opt.textContent = t;
    tripFilter.appendChild(opt);
  });

  if (trips.includes(current)) tripFilter.value = current;
}

// ========= MAIN RENDER =========
function render() {
  renderParticipants();
  renderTripFilter();
  renderExpenses();
  renderSettlement();
  renderReminders();

  const filtered = getExpensesForCurrentTrip();
  const total = filtered.reduce((sum, e) => sum + e.amount, 0);
  summaryTotal.textContent = formatCurrency(total);
}

// ========= EVENTS =========
addParticipantBtn.addEventListener("click", addParticipant);
participantName.addEventListener("keydown", e => {
  if (e.key === "Enter") addParticipant();
});

splitType.addEventListener("change", updateCustomSplitUI);
expenseCategory.addEventListener("change", updateCustomSplitUI);
expensePayer.addEventListener("change", updateCustomSplitUI);
customSplitRows.addEventListener("input", updateCustomTotal);

addExpenseBtn.addEventListener("click", addExpense);
categoryFilter.addEventListener("change", render);
tripFilter.addEventListener("change", render);

addReminderBtn.addEventListener("click", addReminder);

// ========= EXPOSE FUNCTIONS FOR HTML ONCLICK =========
window.selectFriend = selectFriend;
window.removeParticipant = removeParticipant;
window.deleteExpense = deleteExpense;
window.markPaid = markPaid;
window.openBill = openBill;
window.deleteReminder = deleteReminder;

// ========= INIT =========
(async () => {
  await load();
  render();
})();
