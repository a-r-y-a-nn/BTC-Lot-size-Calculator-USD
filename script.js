const LEVERAGE = 500;
// Using Binance API for better reliability (CORS might still be an issue locally, but better than CoinGecko for rate limits)
// Note: Direct Binance API calls from browser might be blocked by CORS. 
// Using a public proxy or CoinCap/Coinbase is safer for client-side only.
// Let's try CoinCap which is very reliable for free use.
const API_URL = 'https://api.coincap.io/v2/assets/bitcoin';

const investmentInput = document.getElementById('investment');
const btcPriceDisplay = document.getElementById('btc-price');
const lastUpdatedDisplay = document.getElementById('last-updated');
const tradeValueDisplay = document.getElementById('trade-value');
const lotSizeDisplay = document.getElementById('lot-size');

// Risk Elements
const slInput = document.getElementById('sl-percent');
const tpInput = document.getElementById('tp-percent');
const slPriceDisplay = document.getElementById('sl-price');
const tpPriceDisplay = document.getElementById('tp-price');
const slPnlDisplay = document.getElementById('sl-pnl');
const tpPnlDisplay = document.getElementById('tp-pnl');
const directionInputs = document.getElementsByName('direction');

let currentBtcPrice = 0;
// INR/USD Rate (Removed for USD conversion)
// const USD_INR_RATE = 84.5; 

// Format currency
const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
        maximumFractionDigits: 2
    }).format(amount);
};

// Fetch BTC Price
async function fetchBtcPrice() {
    // Force simulation if running locally (file://) to avoid CORS errors
    if (window.location.protocol === 'file:') {
        console.log('Running locally, using simulated price.');
        simulatePrice();
        return;
    }

    try {
        const response = await fetch(API_URL);
        if (!response.ok) throw new Error('Network response was not ok');
        const data = await response.json();
        // CoinCap returns price in USD
        const priceUsd = parseFloat(data.data.priceUsd);
        currentBtcPrice = priceUsd; // Use USD directly

        btcPriceDisplay.textContent = `${formatCurrency(currentBtcPrice)}`;
        btcPriceDisplay.classList.remove('simulated');

        const now = new Date();
        lastUpdatedDisplay.textContent = `Last updated: ${now.toLocaleTimeString()}`;

        calculateValues();
    } catch (error) {
        console.warn('API failed, switching to simulation:', error);
        simulatePrice();
    }
}

// Simulation Fallback (for local file:// usage)
let simulatedPrice = 96000; // Base price ~$96k
function simulatePrice() {
    // Fluctuate price by -0.1% to +0.1%
    const change = simulatedPrice * (Math.random() * 0.002 - 0.001);
    simulatedPrice += change;
    currentBtcPrice = simulatedPrice;

    btcPriceDisplay.textContent = `${formatCurrency(currentBtcPrice)}`;

    // Add visual cue for simulation
    if (!lastUpdatedDisplay.innerText.includes('Simulated')) {
        lastUpdatedDisplay.innerHTML = `Last updated: ${new Date().toLocaleTimeString()} <span style="color: var(--accent-color)">(Simulated)</span>`;
    } else {
        // Just update time
        lastUpdatedDisplay.innerHTML = `Last updated: ${new Date().toLocaleTimeString()} <span style="color: var(--accent-color)">(Simulated)</span>`;
    }

    calculateValues();
}

// Get Trade Direction
function getDirection() {
    for (const input of directionInputs) {
        if (input.checked) return input.value;
    }
    return 'long';
}

// Calculate Trade Values
function calculateValues() {
    const investment = parseFloat(investmentInput.value);
    const slRoiPercent = parseFloat(slInput.value); // User enters 10 for 10% ROI
    const tpRoiPercent = parseFloat(tpInput.value); // User enters 50 for 50% ROI
    const direction = getDirection();

    if (isNaN(investment) || investment <= 0) {
        tradeValueDisplay.textContent = '0';
        lotSizeDisplay.textContent = '0.0000';
        slPriceDisplay.textContent = '0';
        tpPriceDisplay.textContent = '0';
        slPnlDisplay.textContent = '-$0.00';
        tpPnlDisplay.textContent = '+$0.00';
        return;
    }

    const totalTradeValue = investment * LEVERAGE;
    const lotSize = totalTradeValue / currentBtcPrice;

    tradeValueDisplay.textContent = formatCurrency(totalTradeValue);
    lotSizeDisplay.textContent = lotSize.toFixed(4);

    // ROI Logic
    // Target Profit Amount = Investment * (TP_ROI / 100)
    // Target Loss Amount = Investment * (SL_ROI / 100)

    const targetProfit = investment * (tpRoiPercent / 100);
    const targetLoss = investment * (slRoiPercent / 100);

    // Price Change Required = Target Amount / Total Trade Value
    // e.g. Want ₹500 profit on ₹500,000 trade -> Need 0.1% price move

    const priceChangeForTp = targetProfit / totalTradeValue;
    const priceChangeForSl = targetLoss / totalTradeValue;

    let slPrice, tpPrice;

    if (direction === 'long') {
        // Long: TP is UP, SL is DOWN
        tpPrice = currentBtcPrice * (1 + priceChangeForTp);
        slPrice = currentBtcPrice * (1 - priceChangeForSl);
    } else {
        // Short: TP is DOWN, SL is UP
        tpPrice = currentBtcPrice * (1 - priceChangeForTp);
        slPrice = currentBtcPrice * (1 + priceChangeForSl);
    }

    slPriceDisplay.textContent = formatCurrency(slPrice);
    tpPriceDisplay.textContent = formatCurrency(tpPrice);

    slPnlDisplay.textContent = `-${formatCurrency(targetLoss)}`;
    tpPnlDisplay.textContent = `+${formatCurrency(targetProfit)}`;

    // Color updates based on direction
    if (direction === 'long') {
        slPnlDisplay.className = 'pnl negative';
        tpPnlDisplay.className = 'pnl positive';
    } else {
        // Short: Logic handled, colors remain same (Red for Loss, Green for Profit)
    }
}

// Event Listeners
investmentInput.addEventListener('input', calculateValues);
slInput.addEventListener('input', calculateValues);
tpInput.addEventListener('input', calculateValues);
directionInputs.forEach(input => input.addEventListener('change', calculateValues));

// Enter Key Support
const allInputs = [investmentInput, slInput, tpInput];
allInputs.forEach(input => {
    input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            calculateValues();
            input.blur(); // Dismiss keyboard
            highlightResults(); // Visual cue
        }
    });
});

// Visual Highlight Effect
function highlightResults() {
    const results = document.querySelectorAll('.result-card, .risk-card');
    results.forEach(card => {
        card.classList.add('flash-highlight');
        setTimeout(() => card.classList.remove('flash-highlight'), 500);
    });
}

// Initial Load
window.addEventListener('DOMContentLoaded', () => {
    console.log('DOM loaded, starting script...');
    fetchBtcPrice();
    // Refresh price every 5 seconds (Faster for "Real Time" feel)
    setInterval(fetchBtcPrice, 5000);
});
