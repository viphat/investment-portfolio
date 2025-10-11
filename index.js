const express = require('express');
const fs = require('fs');
const csv = require('csv-parser');
const path = require('path');

const app = express();
const port = 3000;

let portfolioData = [];

// Fixed savings amounts
const savingsForRainyDays = 100000000; // 100,000,000 VND
const savingsForBigPurchases = 149645000; // 149,645,000 VND

const loadData = () => {
    const results = [];
    console.log('Starting to load data from database.csv...');
    fs.createReadStream('database.csv')
        .pipe(csv({
            mapHeaders: ({ header }) => header.trim()
        }))
        .on('data', (data) => {
            if (data.Currency === 'VND') {
                const amount = parseInt(data.Amount.replace(/,/g, ''), 10);
                if (!isNaN(amount)) {
                    results.push({
                        ...data,
                        Amount: amount
                    });
                }
            }
        })
        .on('end', () => {
            portfolioData = results;
            console.log(`Data loading complete. ${portfolioData.length} VND records loaded into memory.`);
        })
        .on('error', (error) => {
            console.error('Error loading data:', error);
        });
};

app.use(express.static('public'));

app.get('/data', (req, res) => {
    const includeRealEstate = req.query.includeRealEstate === 'true';
    const includeInsurance = req.query.includeInsurance === 'true';
    const includeRainyDays = req.query.includeRainyDays === 'true';
    const includeBigPurchases = req.query.includeBigPurchases === 'true';

    const filteredData = portfolioData.filter(item => {
        const isRealEstate = item.Category === 'Bất động sản';
        const isInsurance = item.Category === 'Insurance';

        if (!includeRealEstate && isRealEstate) {
            return false;
        }
        if (!includeInsurance && isInsurance) {
            return false;
        }
        return true;
    });

    // Deduct savings amounts if toggles are false (since current savings already include these amounts)
    if (!includeRainyDays) {
        filteredData.push({
            Category: 'Savings',
            Description: 'Deduct Savings for Rainy Days',
            Currency: 'VND',
            Amount: -savingsForRainyDays
        });
    }
    if (!includeBigPurchases) {
        filteredData.push({
            Category: 'Savings',
            Description: 'Deduct Savings for Big Purchases',
            Currency: 'VND',
            Amount: -savingsForBigPurchases
        });
    }

    res.json(filteredData);
});

app.listen(port, () => {
    console.log(`Server running at http://localhost:${port}`);
    loadData();
});