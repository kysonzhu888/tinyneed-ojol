const rupiah = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0
});

const numberFields = ["gross", "commission", "fuel", "parking", "dataCost", "maintenance"];
const PASSENGER_COMMISSION_LIMIT_PERCENT = 8;
const PASSENGER_COMMISSION_PLATFORMS = new Set(["Gojek", "Grab"]);
const elements = Object.fromEntries(
  [
    "platform",
    "date",
    "gross",
    "commission",
    "orders",
    "hours",
    "fuel",
    "parking",
    "dataCost",
    "maintenance",
    "netIncome",
    "commissionRate",
    "hourlyIncome",
    "perOrder",
    "totalCost",
    "statusPill",
    "insightBox",
    "saveButton",
    "resetButton",
    "copySummary",
    "whatsappShare",
    "historyList",
    "clearHistory"
  ].map((id) => [id, document.getElementById(id)])
);

const storageKey = "tinyneed.ojol.records";

function parseMoney(value) {
  return Number(String(value || "").replace(/[^\d]/g, "")) || 0;
}

function readValues() {
  const gross = parseMoney(elements.gross.value);
  const commission = parseMoney(elements.commission.value);
  const costs = ["fuel", "parking", "dataCost", "maintenance"].reduce((sum, key) => {
    return sum + parseMoney(elements[key].value);
  }, 0);
  const orders = Number(elements.orders.value) || 0;
  const hours = Number(elements.hours.value) || 0;
  const net = gross - commission - costs;
  const rate = gross > 0 ? (commission / gross) * 100 : 0;

  return {
    platform: elements.platform.value,
    date: elements.date.value,
    gross,
    commission,
    costs,
    orders,
    hours,
    net,
    rate,
    hourly: hours > 0 ? net / hours : 0,
    perOrder: orders > 0 ? net / orders : 0
  };
}

function formatPercent(value) {
  return `${value.toLocaleString("id-ID", { maximumFractionDigits: 1 })}%`;
}

function buildSummary(values) {
  return [
    `Kalkulator Pendapatan Ojol - TinyNeed`,
    `${values.platform} (${values.date || "hari ini"})`,
    `Pendapatan bersih: ${rupiah.format(values.net)}`,
    `Komisi aktual: ${formatPercent(values.rate)}`,
    `Per jam: ${rupiah.format(values.hourly)}`,
    `Biaya harian: ${rupiah.format(values.costs)}`
  ].join("\n");
}

function commissionAssessment(platform, rate) {
  if (!PASSENGER_COMMISSION_PLATFORMS.has(platform)) {
    return {
      warning: false,
      status: "Aturan berbeda",
      insight: `Batas ${PASSENGER_COMMISSION_LIMIT_PERCENT}% mulai 1 Juli 2026 berlaku untuk layanan penumpang roda dua Gojek dan Grab. Gunakan potongan aktual di aplikasi untuk ${platform}.`,
    };
  }

  if (rate > PASSENGER_COMMISSION_LIMIT_PERCENT + 0.05) {
    return {
      warning: true,
      status: "Cek potongan",
      insight: `Komisi aktual ${formatPercent(rate)}. Untuk order penumpang roda dua ${platform}, cek biaya layanan, cicilan, atau potongan lain jika totalnya melewati batas ${PASSENGER_COMMISSION_LIMIT_PERCENT}%.`,
    };
  }

  return {
    warning: false,
    status: "Sesuai batas",
    insight: `Komisi aktual ${formatPercent(rate)} berada pada atau di bawah batas ${PASSENGER_COMMISSION_LIMIT_PERCENT}% untuk layanan penumpang roda dua ${platform}. Tetap cocokkan dengan rincian order di aplikasi.`,
  };
}

function updateResults() {
  const values = readValues();
  const assessment = commissionAssessment(values.platform, values.rate);

  elements.netIncome.textContent = rupiah.format(values.net);
  elements.commissionRate.textContent = formatPercent(values.rate);
  elements.hourlyIncome.textContent = rupiah.format(values.hourly);
  elements.perOrder.textContent = rupiah.format(values.perOrder);
  elements.totalCost.textContent = rupiah.format(values.costs);

  elements.statusPill.textContent = assessment.status;
  elements.statusPill.classList.toggle("warning", assessment.warning);
  elements.insightBox.classList.toggle("warning", assessment.warning);
  elements.insightBox.textContent = assessment.insight;

  const summary = buildSummary(values);
  elements.whatsappShare.href = `https://wa.me/?text=${encodeURIComponent(summary + "\nhttps://ojol.tinyneed.com/")}`;
}

function normalizeMoneyInput(event) {
  const input = event.currentTarget;
  const value = parseMoney(input.value);
  input.value = value ? value.toLocaleString("id-ID") : "";
}

function getHistory() {
  try {
    return JSON.parse(localStorage.getItem(storageKey)) || [];
  } catch {
    return [];
  }
}

function saveHistory(records) {
  localStorage.setItem(storageKey, JSON.stringify(records.slice(0, 7)));
}

function renderHistory() {
  const records = getHistory();
  if (!records.length) {
    elements.historyList.innerHTML = `<p class="empty-state">Belum ada catatan tersimpan.</p>`;
    return;
  }

  elements.historyList.innerHTML = records.map((record) => `
    <article class="history-item">
      <div>
        <strong>${record.platform} - ${record.date || "Hari ini"}</strong>
        <span>${formatPercent(record.rate)} komisi | ${rupiah.format(record.costs)} biaya | ${record.orders} order</span>
      </div>
      <strong>${rupiah.format(record.net)}</strong>
    </article>
  `).join("");
}

function saveCurrent() {
  const values = readValues();
  const records = getHistory().filter((record) => {
    return !(record.date === values.date && record.platform === values.platform);
  });
  records.unshift(values);
  saveHistory(records);
  renderHistory();
  elements.saveButton.textContent = "Tersimpan";
  window.setTimeout(() => {
    elements.saveButton.textContent = "Simpan catatan hari ini";
  }, 1300);
}

function resetForm() {
  elements.platform.value = "Gojek";
  setToday();
  elements.gross.value = "250000";
  elements.commission.value = "20000";
  elements.orders.value = "18";
  elements.hours.value = "8";
  elements.fuel.value = "35000";
  elements.parking.value = "5000";
  elements.dataCost.value = "5000";
  elements.maintenance.value = "10000";
  numberFields.forEach((id) => normalizeMoneyInput({ currentTarget: elements[id] }));
  updateResults();
}

function setToday() {
  elements.date.value = new Date().toISOString().slice(0, 10);
}

async function copySummary() {
  const summary = buildSummary(readValues());
  await navigator.clipboard.writeText(summary);
  elements.copySummary.textContent = "Tersalin";
  window.setTimeout(() => {
    elements.copySummary.textContent = "Salin ringkasan";
  }, 1300);
}

setToday();
numberFields.forEach((id) => {
  normalizeMoneyInput({ currentTarget: elements[id] });
  elements[id].addEventListener("input", updateResults);
  elements[id].addEventListener("blur", normalizeMoneyInput);
});

["platform", "date", "orders", "hours"].forEach((id) => {
  elements[id].addEventListener("input", updateResults);
  elements[id].addEventListener("change", updateResults);
});

elements.saveButton.addEventListener("click", saveCurrent);
elements.resetButton.addEventListener("click", resetForm);
elements.copySummary.addEventListener("click", copySummary);
elements.clearHistory.addEventListener("click", () => {
  saveHistory([]);
  renderHistory();
});

updateResults();
renderHistory();

initCommentSections(document);

function initCommentSections(root) {
  root.querySelectorAll("[data-comment-section]").forEach((section) => {
    if (section.dataset.commentsInitialized === "true") return;
    section.dataset.commentsInitialized = "true";

    const pageSlug = section.dataset.pageSlug || "home";
    const form = section.querySelector("[data-comment-form]");
    const list = section.querySelector("[data-comment-list]");
    const status = section.querySelector("[data-comment-status]");
    const count = section.querySelector("[data-comment-count]");
    const submit = section.querySelector("[data-comment-submit]");

    if (!form || !list) return;

    const setStatus = (message, tone = "") => {
      if (!status) return;
      status.textContent = message;
      status.dataset.tone = tone;
    };

    const setLoading = (isLoading) => {
      if (!submit) return;
      submit.disabled = isLoading;
      submit.textContent = isLoading ? "Mengirim..." : "Kirim";
    };

    const fetchComments = async () => {
      const response = await fetch(`/api/comments?pageSlug=${encodeURIComponent(pageSlug)}`, {
        headers: { Accept: "application/json" },
      });
      const payload = await readJsonResponse(response);
      if (!response.ok) {
        throw new Error(payload.error || "Komentar belum bisa dimuat.");
      }
      return Array.isArray(payload.comments) ? payload.comments : [];
    };

    const postComment = async (name, comment, website) => {
      const response = await fetch("/api/comments", {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ pageSlug, name, comment, website }),
      });
      const payload = await readJsonResponse(response);
      if (!response.ok) {
        throw new Error(payload.error || "Komentar belum bisa dikirim.");
      }
      return Array.isArray(payload.comments) ? payload.comments : [];
    };

    const render = (comments) => {
      list.replaceChildren();
      if (count) {
        count.textContent = comments.length === 1 ? "1 komentar" : `${comments.length} komentar`;
      }

      if (!comments.length) {
        const empty = document.createElement("p");
        empty.className = "comment-empty";
        empty.textContent = "Belum ada komentar. Jadilah yang pertama memberi masukan.";
        list.append(empty);
        return;
      }

      comments.forEach((comment) => {
        const item = document.createElement("article");
        item.className = "comment-item";

        const meta = document.createElement("div");
        meta.className = "comment-meta";

        const name = document.createElement("strong");
        name.textContent = comment.name || "Driver";

        const time = document.createElement("time");
        time.dateTime = comment.createdAt || "";
        time.textContent = formatCommentDate(comment.createdAt);

        const text = document.createElement("p");
        text.textContent = comment.body || "";

        meta.append(name, time);
        item.append(meta, text);
        list.append(item);
      });
    };

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const data = new FormData(form);
      const name = String(data.get("name") || "Driver").trim().slice(0, 40) || "Driver";
      const text = String(data.get("comment") || "").trim().slice(0, 600);
      // Honeypot: pengguna asli tidak melihat field ini, selalu kosong; diteruskan ke server.
      const website = String(data.get("website") || "");
      if (!text) {
        setStatus("Tulis komentar dulu sebelum mengirim.", "error");
        return;
      }

      setLoading(true);
      setStatus("Mengirim...");
      postComment(name, text, website)
        .then((comments) => {
          form.reset();
          render(comments);
          setStatus("Terkirim. Terima kasih masukannya.", "success");
        })
        .catch((error) => {
          setStatus(error.message || "Komentar belum bisa dikirim.", "error");
        })
        .finally(() => {
          setLoading(false);
        });
    });

    fetchComments()
      .then((comments) => {
        render(comments);
        setStatus("");
      })
      .catch((error) => {
        render([]);
        setStatus(error.message || "Komentar sementara belum tersedia.", "error");
      });
  });
}

async function readJsonResponse(response) {
  const contentType = response.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) {
    throw new Error("Comment API belum tersedia di server ini.");
  }
  return response.json();
}

function formatCommentDate(value) {
  try {
    return value ? new Date(value).toLocaleDateString("id-ID") : "";
  } catch {
    return "";
  }
}
