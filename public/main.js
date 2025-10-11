const realEstateToggle = document.getElementById('includeRealEstate');
const insuranceToggle = document.getElementById('includeInsurance');
const rainyDaysToggle = document.getElementById('includeRainyDays');
const bigPurchasesToggle = document.getElementById('includeBigPurchases');
const totalAmountEl = document.getElementById('total-amount');
const themeToggle = document.getElementById('themeToggle');
const loader = document.getElementById('loader');
const downloadBtn = document.getElementById('downloadChart');
const canvas = document.getElementById('portfolioChart');
const ctx = canvas.getContext('2d');
let portfolioChart;

// Register plugins
// chartjs-plugin-datalabels is loaded from CDN and exposes global ChartDataLabels
if (typeof ChartDataLabels !== 'undefined') {
    Chart.register(ChartDataLabels);
}

const centerTextPlugin = {
    id: 'centerText',
    // Draw after datasets so that the native tooltip (which draws later) stays on top
    afterDatasetsDraw(chart) {
        const text = chart.options?.plugins?.centerText?.text;
        if (!text) return;
        const { ctx, chartArea } = chart;
        if (!chartArea) return;
        const x = (chartArea.left + chartArea.right) / 2;
        const y = (chartArea.top + chartArea.bottom) / 2;
        ctx.save();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--text') || '#111';
        ctx.font = '700 16px system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial';
        ctx.fillText('Total', x, y - 12);
        ctx.font = '800 18px system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial';
        ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--success') || '#16a34a';
        ctx.fillText(text, x, y + 10);
        ctx.restore();
    }
};
Chart.register(centerTextPlugin);

// Modern curated color palette and helpers (user-provided)
const MODERN_PALETTE = [
    '#fd7f6f', '#7eb0d5', '#b2e061', '#bd7ebe', '#ffb55a', '#ffee65',
    '#beb9db', '#fdcce5', '#8bd3c7'
];
const generateColors = (numColors) => new Array(numColors).fill(null).map((_, i) => MODERN_PALETTE[i % MODERN_PALETTE.length]);
const hexToRgb = (hex) => {
    const h = hex.replace('#', '');
    const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
};
const luminance = ({ r, g, b }) => {
    const toLin = (v) => {
        v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    };
    const R = toLin(r), G = toLin(g), B = toLin(b);
    return 0.2126 * R + 0.7152 * G + 0.0722 * B;
};
const readableTextColor = (hex) => (luminance(hexToRgb(hex)) > 0.5 ? '#111' : '#fff');

const fetchData = async () => {
    const includeRealEstate = realEstateToggle.checked;
    const includeInsurance = insuranceToggle.checked;
    const includeRainyDays = rainyDaysToggle.checked;
    const includeBigPurchases = bigPurchasesToggle.checked;
    const response = await fetch(`/data?includeRealEstate=${includeRealEstate}&includeInsurance=${includeInsurance}&includeRainyDays=${includeRainyDays}&includeBigPurchases=${includeBigPurchases}`);
    if (!response.ok) {
        throw new Error('Failed to load data');
    }
    const data = await response.json();
    return data;
};

const renderChart = (data) => {
    let investmentTypes = {};
    let totalAmount = 0;

    data.forEach(item => {
        if (!investmentTypes[item.Category]) {
            investmentTypes[item.Category] = 0;
        }
        investmentTypes[item.Category] += item.Amount;
    });

    // Filter out categories with a zero sum
    const filteredInvestmentTypes = Object.fromEntries(
        Object.entries(investmentTypes).filter(([_, value]) => value !== 0)
    );

    const labels = Object.keys(filteredInvestmentTypes);
    const values = Object.values(filteredInvestmentTypes);
    totalAmount = values.reduce((a, b) => a + b, 0);

    // Update total amount card
    totalAmountEl.textContent = `${totalAmount.toLocaleString()} VND`;

    const colors = generateColors(labels.length);
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    const legendTextColor = getComputedStyle(document.documentElement).getPropertyValue('--text') || (isDark ? '#e5e7eb' : '#111827');

    const chartData = {
        labels: labels,
        datasets: [{
            label: 'Portfolio Value (VND)',
            data: values,
            backgroundColor: colors,
            borderColor: 'rgba(255,255,255,0.9)',
            borderWidth: 2,
            hoverOffset: 8
        }]
    };

    if (portfolioChart) { portfolioChart.destroy(); }

    portfolioChart = new Chart(ctx, {
        type: 'doughnut',
        data: chartData,
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: {
                        color: legendTextColor,
                        usePointStyle: true,
                        pointStyle: 'circle',
                        boxWidth: 10,
                        padding: 16
                    }
                },
                tooltip: {
                    backgroundColor: isDark ? 'rgba(31,41,55,0.95)' : 'rgba(255,255,255,0.95)',
                    borderColor: isDark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.08)',
                    borderWidth: 1,
                    titleColor: legendTextColor,
                    bodyColor: legendTextColor,
                    callbacks: {
                        label: function(context) {
                            const label = context.label || '';
                            const value = context.raw || 0;
                            const percentage = ((value / totalAmount) * 100).toFixed(2);
                            return `${label}: ${value.toLocaleString()} VND (${percentage}%)`;
                        }
                    }
                },
                datalabels: {
                    color: (context) => {
                        const bg = context.dataset.backgroundColor[context.dataIndex];
                        return readableTextColor(bg);
                    },
                    formatter: (value) => {
                        const percentage = ((value / totalAmount) * 100);
                        return percentage >= 6 ? `${percentage.toFixed(0)}%` : '';
                    },
                    font: { weight: '700' }
                },
                centerText: { text: `${totalAmount.toLocaleString()} VND` }
            },
            layout: { padding: 8 },
            cutout: '70%'
        },
    });
};

const updateDashboard = async () => {
    try {
        loader.style.display = 'flex';
        const data = await fetchData();
        renderChart(data);
    } catch (e) {
        console.error(e);
        totalAmountEl.textContent = 'Failed to load data';
    } finally {
        loader.style.display = 'none';
    }
};

// Persist toggles in localStorage
const STORAGE_KEYS = {
    includeRealEstate: 'includeRealEstate',
    includeInsurance: 'includeInsurance',
    includeRainyDays: 'includeRainyDays',
    includeBigPurchases: 'includeBigPurchases',
    theme: 'theme'
};

const restorePreferences = () => {
    const re = localStorage.getItem(STORAGE_KEYS.includeRealEstate);
    const ins = localStorage.getItem(STORAGE_KEYS.includeInsurance);
    const rainyDays = localStorage.getItem(STORAGE_KEYS.includeRainyDays);
    const bigPurchases = localStorage.getItem(STORAGE_KEYS.includeBigPurchases);
    const theme = localStorage.getItem(STORAGE_KEYS.theme);
    if (re !== null) realEstateToggle.checked = re === 'true';
    if (ins !== null) insuranceToggle.checked = ins === 'true';
    if (rainyDays !== null) rainyDaysToggle.checked = rainyDays === 'true';
    if (bigPurchases !== null) bigPurchasesToggle.checked = bigPurchases === 'true';
    if (theme === 'dark') {
        document.documentElement.setAttribute('data-theme', 'dark');
        themeToggle.checked = true;
    }
};

const attachEvents = () => {
    realEstateToggle.addEventListener('change', () => {
        localStorage.setItem(STORAGE_KEYS.includeRealEstate, String(realEstateToggle.checked));
        updateDashboard();
    });
    insuranceToggle.addEventListener('change', () => {
        localStorage.setItem(STORAGE_KEYS.includeInsurance, String(insuranceToggle.checked));
        updateDashboard();
    });
    rainyDaysToggle.addEventListener('change', () => {
        localStorage.setItem(STORAGE_KEYS.includeRainyDays, String(rainyDaysToggle.checked));
        updateDashboard();
    });
    bigPurchasesToggle.addEventListener('change', () => {
        localStorage.setItem(STORAGE_KEYS.includeBigPurchases, String(bigPurchasesToggle.checked));
        updateDashboard();
    });
    themeToggle.addEventListener('change', () => {
        const isDark = themeToggle.checked;
        document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
        localStorage.setItem(STORAGE_KEYS.theme, isDark ? 'dark' : 'light');
        updateDashboard();
    });
    if (downloadBtn) {
        downloadBtn.addEventListener('click', () => {
            const link = document.createElement('a');
            link.download = 'portfolio-chart.png';
            link.href = canvas.toDataURL('image/png');
            link.click();
        });
    }
};

// Investment form functionality
let additionalInvestments = [];
let originalData = null;

const addFieldBtn = document.getElementById('add-field');
const updateBtn = document.getElementById('update-portfolio');
const resetBtn = document.getElementById('reset-form');
const fieldGroups = document.getElementById('field-groups');

const createFieldGroup = () => {
    const fieldGroup = document.createElement('div');
    fieldGroup.className = 'field-group';

    fieldGroup.innerHTML = `
        <div class="input-wrapper">
            <select class="category-select" name="category">
                <option value="">Choose a category...</option>
                <option value="Fund of Stocks">Fund of Stocks</option>
                <option value="Savings">Savings</option>
                <option value="Crypto">Crypto</option>
                <option value="Gold">Gold</option>
                <option value="Fund of Bonds">Fund of Bonds</option>
                <option value="Stocks">Stocks</option>
                <option value="Bất động sản">Bất động sản</option>
                <option value="Insurance">Insurance</option>
                <option value="Lendings">Lendings</option>
                <option value="Loans">Loans</option>
                <option value="Cash">Cash</option>
                <option value="Options">Options</option>
            </select>
        </div>
        <div class="input-wrapper">
            <input type="number" class="amount-input" name="amount" placeholder="e.g., 100000000" min="0" step="1000000">
        </div>
        <div class="action-wrapper">
            <button type="button" class="btn btn-remove remove-field" title="Remove this investment">
                <span class="btn-icon">×</span>
            </button>
        </div>
    `;

    // Add event listener to remove button
    const removeBtn = fieldGroup.querySelector('.remove-field');
    removeBtn.addEventListener('click', () => {
        fieldGroup.remove();
    });

    return fieldGroup;
};

const getFormData = () => {
    const investments = [];
    const fieldGroups = document.querySelectorAll('.field-group');

    fieldGroups.forEach(group => {
        const categorySelect = group.querySelector('.category-select');
        const amountInput = group.querySelector('.amount-input');

        if (categorySelect && amountInput) {
            const category = categorySelect.value;
            const amount = parseInt(amountInput.value) || 0;

            if (category && amount > 0) {
                investments.push({
                    category: category,
                    amount: amount
                });
            }
        }
    });

    return investments;
};


const applyAdditionalInvestments = (data, additionalInvestments) => {
    if (!additionalInvestments || additionalInvestments.length === 0) {
        return data;
    }

    const modifiedData = [...data];

    additionalInvestments.forEach(investment => {
        modifiedData.push({
            Category: investment.category,
            Amount: investment.amount,
            Currency: 'VND',
            Description: 'Additional Investment (Simulated)',
            Date: new Date().toLocaleDateString()
        });
    });

    return modifiedData;
};

const handleAddField = () => {
    const newFieldGroup = createFieldGroup();
    fieldGroups.appendChild(newFieldGroup);
};

const handleUpdatePortfolio = async () => {
    try {
        loader.style.display = 'flex';
        additionalInvestments = getFormData();

        if (additionalInvestments.length === 0) {
            // If no additional investments, just refresh with original data
            const data = await fetchData();
            renderChart(data);
            return;
        }

        // Get original data and apply additional investments
        const data = await fetchData();
        originalData = [...data]; // Store original data
        const modifiedData = applyAdditionalInvestments(data, additionalInvestments);
        renderChart(modifiedData);

        // Portfolio updated successfully

    } catch (e) {
        console.error(e);
        totalAmountEl.textContent = 'Failed to update portfolio';
    } finally {
        loader.style.display = 'none';
    }
};

const handleResetForm = () => {
    // Reset form to have only one empty field group
    fieldGroups.innerHTML = '';
    const initialFieldGroup = createFieldGroup();
    fieldGroups.appendChild(initialFieldGroup);

    // Reset additional investments and restore original chart if we have original data
    additionalInvestments = [];
    if (originalData) {
        renderChart(originalData);
    } else {
        updateDashboard();
    }
};

// Attach form event listeners
addFieldBtn.addEventListener('click', handleAddField);
updateBtn.addEventListener('click', handleUpdatePortfolio);
resetBtn.addEventListener('click', handleResetForm);

// Initialize the first field group with proper event listeners
const initializeFirstFieldGroup = () => {
    const firstFieldGroup = document.querySelector('.field-group');
    if (firstFieldGroup) {
        // Add event listener to remove button
        const removeBtn = firstFieldGroup.querySelector('.remove-field');
        removeBtn.addEventListener('click', () => {
            firstFieldGroup.remove();
        });
    }
};

initializeFirstFieldGroup();
restorePreferences();
attachEvents();
updateDashboard();