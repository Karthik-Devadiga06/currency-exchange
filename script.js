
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
const fromSearch = document.getElementById("fromSearch");
const toSearch = document.getElementById("toSearch");
const comparisonBase = document.getElementById("comparisonBase");
const comparisonTableBody = document.getElementById("comparisonTableBody");
const comparisonStatus = document.getElementById("comparisonStatus");
const comparisonDate = document.getElementById("comparisonDate");
const refreshComparisonButton = document.getElementById("refreshComparisonButton");

let availableCurrencies = {};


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

        availableCurrencies = currencies;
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

        populateDropdown(comparisonBase, codes, currencies, "USD");
        syncCurrencySearch(fromSearch, fromCurrency);
        syncCurrencySearch(toSearch, toCurrency);

        convertButton.disabled = false;
        loadCurrencyComparison();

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

// Keep the search field synchronized with its native currency selector.
function syncCurrencySearch(searchInput, select) {
    if (!searchInput || !select) return;

    const allOptions = Array.from(select.options).map(option => ({
        value: option.value,
        text: option.textContent
    }));

    const restoreOptions = () => {
        const selectedValue = select.value;
        select.replaceChildren();

        allOptions.forEach(item => {
            const option = document.createElement("option");
            option.value = item.value;
            option.textContent = item.text;
            select.appendChild(option);
        });

        if (allOptions.some(item => item.value === selectedValue)) {
            select.value = selectedValue;
        }
    };

    const showSelectedCurrency = () => {
        const selectedOption = select.options[select.selectedIndex];
        searchInput.value = selectedOption ? selectedOption.textContent : "";
    };

    searchInput.addEventListener("input", () => {
        const query = searchInput.value.trim().toLowerCase();
        const selectedValue = select.value;
        const matches = allOptions.filter(item =>
            item.text.toLowerCase().includes(query) ||
            item.value.toLowerCase().includes(query)
        );

        select.replaceChildren();
        matches.forEach(item => {
            const option = document.createElement("option");
            option.value = item.value;
            option.textContent = item.text;
            select.appendChild(option);
        });

        if (matches.some(item => item.value === selectedValue)) {
            select.value = selectedValue;
        } else if (matches.length > 0) {
            select.value = matches[0].value;
        }
    });

    searchInput.addEventListener("focus", () => {
        searchInput.select();
    });

    searchInput.addEventListener("blur", () => {
        restoreOptions();
        showSelectedCurrency();
    });

    select.addEventListener("change", showSelectedCurrency);
    showSelectedCurrency();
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

        // Display the conversion in a structured result card.
        resultBox.replaceChildren();
        resultBox.className = "result-box success";

        const resultLabel = document.createElement("span");
        resultLabel.className = "result-label";
        resultLabel.textContent = "CONVERTED AMOUNT";

        const heading = document.createElement("h3");
        heading.className = "result-amount";
        heading.textContent = `${outputFormatted} ${to}`;

        const originalAmount = document.createElement("p");
        originalAmount.className = "result-original";
        originalAmount.textContent = `${inputFormatted} ${from}`;

        const rateText = document.createElement("p");
        rateText.textContent = `1 ${from} = ${formatNumber(rate, 6)} ${to}`;

        const dateText = document.createElement("p");
        dateText.textContent = date === "Same currency"
            ? "No exchange required — both currencies are the same."
            : `Reference date: ${date}`;

        const copyButton = document.createElement("button");
        copyButton.type = "button";
        copyButton.className = "copy-result-button";
        copyButton.textContent = "Copy result";
        copyButton.addEventListener("click", async () => {
            const copyText = `${inputFormatted} ${from} = ${outputFormatted} ${to}\nExchange rate: 1 ${from} = ${rate} ${to}\nReference date: ${date}`;
            try {
                await navigator.clipboard.writeText(copyText);
                copyButton.textContent = "Copied ✓";
                setTimeout(() => copyButton.textContent = "Copy result", 1600);
            } catch (error) {
                showMessage("Clipboard access was blocked by the browser. You can select and copy the result manually.");
            }
        });

        resultBox.append(resultLabel, heading, originalAmount, rateText, dateText, copyButton);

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
// CURRENCY COMPARISON
// ==========================================

const comparisonCurrencies = [
    "INR", "USD", "EUR", "GBP", "JPY", "AUD",
    "CAD", "CHF", "CNY", "SGD", "AED", "NZD"
];

async function loadCurrencyComparison() {
    if (!comparisonBase || !comparisonTableBody) return;

    const base = comparisonBase.value || "USD";
    comparisonStatus.textContent = "Fetching comparison rates...";
    comparisonStatus.className = "comparison-status loading";
    refreshComparisonButton.disabled = true;
    refreshComparisonButton.textContent = "Fetching...";

    try {
        const data = await apiRequest(
            `${API_BASE}/latest?base=${encodeURIComponent(base)}`
        );

        if (!data.rates || typeof data.rates !== "object") {
            throw new Error("The API returned an invalid rate list.");
        }

        const targets = comparisonCurrencies
            .filter(code => code !== base && Number.isFinite(data.rates[code]));

        comparisonTableBody.replaceChildren();

        targets.forEach(code => {
            const row = document.createElement("tr");

            const currencyCell = document.createElement("td");
            const currencyCode = document.createElement("strong");
            currencyCode.textContent = code;
            const currencyName = document.createElement("span");
            currencyName.className = "comparison-currency-name";
            currencyName.textContent = availableCurrencies[code] || code;
            currencyCell.append(currencyCode, currencyName);

            const rateCell = document.createElement("td");
            rateCell.className = "comparison-rate";
            rateCell.textContent = formatNumber(data.rates[code], 6);

            const meaningCell = document.createElement("td");
            meaningCell.textContent = `1 ${base} = ${formatNumber(data.rates[code], 6)} ${code}`;

            row.append(currencyCell, rateCell, meaningCell);
            comparisonTableBody.appendChild(row);
        });

        if (targets.length === 0) {
            const row = document.createElement("tr");
            const cell = document.createElement("td");
            cell.colSpan = 3;
            cell.className = "comparison-placeholder";
            cell.textContent = "No comparison rates are available for this base currency.";
            row.appendChild(cell);
            comparisonTableBody.appendChild(row);
        }

        comparisonStatus.textContent = `● ${targets.length} currencies loaded`;
        comparisonStatus.className = "comparison-status connected";
        comparisonDate.textContent = `API reference date: ${data.date}`;
    } catch (error) {
        console.error("Currency comparison error:", error);
        comparisonStatus.textContent = "Could not load comparison rates";
        comparisonStatus.className = "comparison-status error";

        comparisonTableBody.replaceChildren();
        const row = document.createElement("tr");
        const cell = document.createElement("td");
        cell.colSpan = 3;
        cell.className = "comparison-placeholder";
        cell.textContent = `${error.message} Use Refresh to try again.`;
        row.appendChild(cell);
        comparisonTableBody.appendChild(row);
    } finally {
        refreshComparisonButton.disabled = false;
        refreshComparisonButton.textContent = "↻ Refresh";
    }
}

comparisonBase.addEventListener("change", loadCurrencyComparison);
refreshComparisonButton.addEventListener("click", loadCurrencyComparison);

// Quick amount presets
document.querySelectorAll(".amount-preset").forEach(button => {
    button.addEventListener("click", () => {
        amountInput.value = button.dataset.amount;
        amountInput.focus();

        document.querySelectorAll(".amount-preset").forEach(item => {
            item.classList.toggle("active", item === button);
        });
    });
});

// ==========================================
// MARKET OVERVIEW + API MONITOR
// ==========================================

async function loadMarketRates() {

    const apiStatus = document.getElementById("apiStatus");
    const marketDate = document.getElementById("marketDate");
    const apiLastChecked = document.getElementById("apiLastChecked");
    const apiReferenceDate = document.getElementById("apiReferenceDate");
    const refreshButton = document.getElementById("refreshRatesButton");

    // Loading state
    apiStatus.textContent = "● Fetching...";
    apiStatus.className = "api-status";

    refreshButton.disabled = true;
    refreshButton.innerHTML =
        '<span class="refresh-spinner"></span> Refreshing...';

    try {

        const data = await apiRequest(
            `${API_BASE}/latest?base=USD&symbols=INR,EUR,GBP`
        );

        const usdInr = data.rates.INR;
        const usdEur = data.rates.EUR;
        const usdGbp = data.rates.GBP;

        if (![usdInr, usdEur, usdGbp].every(Number.isFinite)) {
            throw new Error("Incomplete exchange rate data.");
        }

        // Calculate cross rates
        const eurInr = usdInr / usdEur;
        const gbpInr = usdInr / usdGbp;

        // Update market cards
        document.getElementById("rateUSDINR").textContent =
            formatNumber(usdInr, 4);

        document.getElementById("rateEURINR").textContent =
            formatNumber(eurInr, 4);

        document.getElementById("rateGBPINR").textContent =
            formatNumber(gbpInr, 4);

        document.getElementById("rateUSDEUR").textContent =
            formatNumber(usdEur, 4);

        // Update connection status
        apiStatus.textContent = "● API Connected";
        apiStatus.className = "api-status connected";

        // Display reference date supplied by API
        marketDate.textContent =
            `Exchange rate reference date: ${data.date}`;

        apiReferenceDate.textContent = data.date;

        // Display actual local fetch time
        const fetchTime = new Date().toLocaleString("en-IN");

        apiLastChecked.textContent = fetchTime;

    } catch (error) {

        console.error("Market API error:", error);

        apiStatus.textContent = "● API Unavailable";
        apiStatus.className = "api-status error";

        marketDate.textContent =
            `Unable to refresh rates: ${error.message}`;

        // Retain previously loaded rates and last successful timestamp.
        if (apiLastChecked.textContent === "Waiting...") {
            apiReferenceDate.textContent = "Unavailable";
        }

    } finally {

        refreshButton.disabled = false;
        refreshButton.textContent = "↻ Refresh Rates";

    }
}


// ==========================================
// 12. EVENT LISTENERS
// ==========================================


const refreshRatesButton =
    document.getElementById("refreshRatesButton");

refreshRatesButton.addEventListener("click", () => {
    loadMarketRates();
});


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
