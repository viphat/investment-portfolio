const express = require('express');
const fs = require('fs');
const csv = require('csv-parser');
const path = require('path');

const app = express();
const port = 3000;

let portfolioData = [];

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
    
    res.json(filteredData);
});

app.listen(port, () => {
    console.log(`Server running at http://localhost:${port}`);
    loadData();
});