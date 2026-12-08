
// ==========================================
// CURRENCY EXCHANGE WEBSITE
// FINAL VERSION - PHASE 5
// ==========================================

const API_BASE = "https://api.frankfurter.dev/v1";

// DOM ELEMENTS
const themeToggle = document.getElementById("themeToggle");
const amountInput = document.getElementById("amount");
const fromCurrency = document.getElementById("fromCurrency");
const toCurrency = document.getElementById("toCurrency");
const swapButton = document.getElementById("swapButton");
const convertButton = document.getElementById("convertButton");
const resultBox = document.getElementById("result");
const historyList = document.getElementById("historyList");
const historyCount = document.getElementById("historyCount");
const clearHistoryButton = document.getElementById("clearHistoryButton");


// ==========================================
// 1. API REQUEST WITH TIMEOUT
// ==========================================

async function apiRequest(url) {

    const controller = new AbortController();

    const timeout = setTimeout(() => {
        controller.abort();
    }, 12000);

    try {

        const response = await fetch(url, {
            signal: controller.signal
        });

        if (!response.ok) {
            throw new Error(
                response.status === 404
                    ? "Currency or exchange rate not found."
                    : `API request failed (HTTP ${response.status}).`
            );
        }

        return await response.json();

    } catch (error) {

        if (error.name === "AbortError") {
            throw new Error("Request timed out. Please try again.");
        }

        if (error instanceof TypeError) {
            throw new Error(
                "Network connection failed. Check your internet."
            );
        }

        throw error;

    } finally {
        clearTimeout(timeout);
    }
}


// ==========================================
// 2. LOCAL STORAGE
// ==========================================

function getHistory() {

    try {

        const stored = JSON.parse(
            localStorage.getItem("conversionHistory") || "[]"
        );

        return Array.isArray(stored) ? stored : [];

    } catch (error) {

        console.error("History loading error:", error);
        return [];

    }
}

function storeHistory(history) {

    try {

        localStorage.setItem(
            "conversionHistory",
            JSON.stringify(history)
        );

        return true;

    } catch (error) {

        console.error("History storage error:", error);

        showMessage(
            "Conversion completed, but history could not be saved."
        );

        return false;

    }
}


// ==========================================
// 3. THEME MANAGEMENT
// ==========================================

const savedTheme = localStorage.getItem("currencyTheme");

if (savedTheme === "dark") {
    document.body.classList.add("dark");
}

function updateThemeIcon() {

    themeToggle.textContent =
        document.body.classList.contains("dark") ? "☀️" : "🌙";

}

updateThemeIcon();

themeToggle.addEventListener("click", () => {

    document.body.classList.toggle("dark");

    const theme = document.body.classList.contains("dark")
        ? "dark"
        : "light";

    localStorage.setItem("currencyTheme", theme);

    updateThemeIcon();

});


// ==========================================
// 4. LOAD CURRENCIES
// ==========================================

async function loadCurrencies() {

    try {

        const currencies = await apiRequest(
            `${API_BASE}/currencies`
        );

        const codes = Object.keys(currencies).sort();

        if (codes.length === 0) {
            throw new Error("No supported currencies were returned.");
        }

        populateDropdown(
            fromCurrency,
            codes,
            currencies,
            "USD"
        );

        populateDropdown(
            toCurrency,
            codes,
            currencies,
            "INR"
        );

        convertButton.disabled = false;

    } catch (error) {

        console.error("Currency loading error:", error);

        showMessage(error.message);

        convertButton.disabled = true;

    }
}

function populateDropdown(select, codes, currencies, defaultCode) {

    select.replaceChildren();

    codes.forEach(code => {

        const option = document.createElement("option");

        option.value = code;
        option.textContent = `${code} - ${currencies[code]}`;

        select.appendChild(option);

    });

    select.value = defaultCode;

}


// ==========================================
// 5. RESULT DISPLAY
// ==========================================

function showMessage(message, type = "error") {

    resultBox.replaceChildren();

    resultBox.className = `result-box ${type}`;

    const paragraph = document.createElement("p");
    paragraph.textContent = message;

    resultBox.appendChild(paragraph);

}

function showLoading() {

    resultBox.replaceChildren();

    resultBox.className = "result-box loading";

    const spinner = document.createElement("span");
    spinner.className = "spinner";

    const text = document.createElement("p");
    text.textContent = "Fetching exchange rates...";

    resultBox.append(spinner, text);

}

function formatNumber(value, digits = 2) {

    return new Intl.NumberFormat("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: digits
    }).format(value);

}


// ==========================================
// 6. CURRENCY CONVERSION
// ==========================================

async function convertCurrency() {

    const amountText = amountInput.value.trim();
    const amount = Number(amountText);

    const from = fromCurrency.value;
    const to = toCurrency.value;

    // Validate amount
    if (
        amountText === "" ||
        !Number.isFinite(amount) ||
        amount <= 0
    ) {

        showMessage(
            "Please enter an amount greater than zero."
        );

        amountInput.focus();
        return;

    }

    if (!from || !to) {

        showMessage("Please select both currencies.");
        return;

    }

    // Prevent repeated clicks
    convertButton.disabled = true;
    convertButton.innerHTML =
        '<span class="button-spinner"></span> Converting...';

    showLoading();

    try {

        let rate;
        let date;

        if (from === to) {

            rate = 1;
            date = "Same currency";

        } else {

            const url =
                `${API_BASE}/latest?base=${encodeURIComponent(from)}` +
                `&symbols=${encodeURIComponent(to)}`;

            const data = await apiRequest(url);

            if (
                !data.rates ||
                typeof data.rates[to] !== "number"
            ) {

                throw new Error("Exchange rate is unavailable.");

            }

            rate = data.rates[to];
            date = data.date;

        }

        const convertedAmount = amount * rate;

        if (!Number.isFinite(convertedAmount)) {
            throw new Error("Conversion calculation failed.");
        }

        // Format result
        const inputFormatted = formatNumber(amount, 8);
        const outputFormatted = formatNumber(convertedAmount, 2);

        // Display result
        resultBox.replaceChildren();
        resultBox.className = "result-box success";

        const heading = document.createElement("h3");

        heading.textContent =
            `${inputFormatted} ${from} = ${outputFormatted} ${to}`;

        const rateText = document.createElement("p");

        rateText.textContent =
            `Exchange Rate: 1 ${from} = ${rate} ${to}`;

        const dateText = document.createElement("p");

        dateText.textContent =
            `Rate Date: ${date}`;

        resultBox.append(heading, rateText, dateText);

        // Save transaction
        const record = {

            id: Date.now() + Math.random(),
            amount,
            from,
            to,
            rate,
            convertedAmount,
            date,
            timestamp: new Date().toLocaleString("en-IN")

        };

        saveHistory(record);

    } catch (error) {

        console.error("Conversion error:", error);

        showMessage(error.message);

    } finally {

        convertButton.disabled = false;
        convertButton.textContent = "Convert Currency →";

    }

}


// ==========================================
// 7. SWAP CURRENCIES
// ==========================================

swapButton.addEventListener("click", () => {

    const previousFrom = fromCurrency.value;

    fromCurrency.value = toCurrency.value;
    toCurrency.value = previousFrom;

});


// ==========================================
// 8. SAVE HISTORY
// ==========================================

function saveHistory(record) {

    const history = getHistory();

    history.unshift(record);

    // Store latest 50 transactions
    const updatedHistory = history.slice(0, 50);

    if (storeHistory(updatedHistory)) {
        displayHistory();
    }

}


// ==========================================
// 9. DISPLAY HISTORY
// ==========================================

function displayHistory() {

    const history = getHistory();

    historyList.replaceChildren();

    historyCount.textContent = history.length;

    if (history.length === 0) {

        const empty = document.createElement("div");
        empty.className = "empty-history";

        const icon = document.createElement("span");
        icon.textContent = "⇄";

        const heading = document.createElement("h3");
        heading.textContent = "No transactions yet";

        const paragraph = document.createElement("p");
        paragraph.textContent =
            "Your successful conversions will appear here.";

        empty.append(icon, heading, paragraph);

        historyList.appendChild(empty);

        return;

    }

    history.forEach(record => {

        const item = document.createElement("div");
        item.className = "history-item";

        const left = document.createElement("div");
        left.className = "history-left";

        const conversion = document.createElement("p");
        conversion.className = "history-conversion";

        conversion.textContent =
            `${formatNumber(Number(record.amount), 8)} ${record.from} → ` +
            `${formatNumber(Number(record.convertedAmount))} ${record.to}`;

        const details = document.createElement("p");
        details.className = "history-details";

        details.textContent =
            `Date: ${record.timestamp} | Rate Date: ${record.date}`;

        const rate = document.createElement("div");
        rate.className = "history-rate";

        rate.textContent =
            `1 ${record.from} = ${record.rate} ${record.to}`;

        left.append(conversion, details);
        item.append(left, rate);

        historyList.appendChild(item);

    });

}


// ==========================================
// 10. CLEAR HISTORY
// ==========================================

clearHistoryButton.addEventListener("click", () => {

    const history = getHistory();

    if (history.length === 0) {

        alert("There is no conversion history to clear.");
        return;

    }

    const confirmed = confirm(
        "Are you sure you want to delete all conversion records?"
    );

    if (!confirmed) return;

    try {

        localStorage.removeItem("conversionHistory");

        displayHistory();

        alert("Conversion history cleared successfully.");

    } catch (error) {

        alert("Unable to clear history. Please try again.");

    }

});


// ==========================================
// 11. MARKET OVERVIEW
// ==========================================

async function loadMarketRates() {

    const apiStatus = document.getElementById("apiStatus");
    const marketDate = document.getElementById("marketDate");

    try {

        apiStatus.textContent = "● Connecting...";
        apiStatus.className = "api-status";

        const data = await apiRequest(
            `${API_BASE}/latest?base=USD&symbols=INR,EUR,GBP`
        );

        const usdInr = data.rates.INR;
        const usdEur = data.rates.EUR;
        const usdGbp = data.rates.GBP;

        if (![usdInr, usdEur, usdGbp].every(Number.isFinite)) {
            throw new Error("Incomplete market data.");
        }

        const eurInr = usdInr / usdEur;
        const gbpInr = usdInr / usdGbp;

        document.getElementById("rateUSDINR").textContent =
            formatNumber(usdInr, 4);

        document.getElementById("rateEURINR").textContent =
            formatNumber(eurInr, 4);

        document.getElementById("rateGBPINR").textContent =
            formatNumber(gbpInr, 4);

        document.getElementById("rateUSDEUR").textContent =
            formatNumber(usdEur, 4);

        apiStatus.textContent = "● API Connected";
        apiStatus.className = "api-status connected";

        marketDate.textContent =
            `Exchange rate reference date: ${data.date}`;

    } catch (error) {

        console.error("Market API error:", error);

        apiStatus.textContent = "● API Unavailable";
        apiStatus.className = "api-status error";

        marketDate.textContent = error.message;

    }

}


// ==========================================
// 12. EVENT LISTENERS
// ==========================================

convertButton.addEventListener("click", convertCurrency);


// ==========================================
// 13. INITIALIZE APPLICATION
// ==========================================

displayHistory();

loadCurrencies();

loadMarketRates();

console.log("Currency Exchange Application Initialized");
console.log("Frankfurter API Integration Ready");
console.log("History Management Ready");
console.log("Theme Management Ready");
