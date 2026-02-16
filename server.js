const express = require('express');
const path = require('path');
const app = express();
const port = process.env.PORT || 3000;

// Environment Check
const IS_VERCEL = process.env.VERCEL === '1';

let db;
let puppeteer;

// Initialize Dependencies conditionally
if (!IS_VERCEL) {
    const Database = require('better-sqlite3');
    puppeteer = require('puppeteer-core');

    db = new Database('gmail_data.db', { verbose: console.log });
    db.pragma('journal_mode = WAL');

    // Initialize Tables
    db.exec(`
        CREATE TABLE IF NOT EXISTS emails (
            id TEXT PRIMARY KEY,
            sender TEXT,
            subject TEXT,
            date TEXT,
            snippet TEXT,
            timestamp INTEGER
        )
    `);
    console.log('Database initialized (Local Mode)');
} else {
    console.log('Running in Vercel Mode (Mock Data)');
}

// Middleware
app.use(express.static('public'));
app.use(express.json());

// Mock Data for Demo
const MOCK_EMAILS = [
    { id: '1', sender: 'Google Community Team', subject: 'Your Google Account settings', date: 'Oct 24', snippet: 'Review your settings...' },
    { id: '2', sender: 'GitHub', subject: '[GitHub] Please verify your email address.', date: 'Oct 23', snippet: 'Verify your email...' },
    { id: '3', sender: 'LinkedIn Job Alerts', subject: '30+ New Software Engineer Jobs', date: 'Oct 22', snippet: 'View jobs in...' },
    { id: '4', sender: 'Amazon.com', subject: 'Your package has been delivered!', date: 'Oct 21', snippet: 'Track your package...' },
    { id: '5', sender: 'Spotify', subject: 'Your weekly mix is here', date: 'Oct 20', snippet: 'Listen now...' }
];

const MOCK_STATS = [
    { sender: 'GitHub', count: 12 },
    { sender: 'LinkedIn', count: 8 },
    { sender: 'Amazon', count: 5 },
    { sender: 'Google', count: 4 },
    { sender: 'Spotify', count: 3 }
];

// Scraper Logic (Local Only)
async function scrapeEmails() {
    if (IS_VERCEL) return { count: 0, message: "Demo Mode: Mock Sync Complete" };

    console.log('Attempting to connect to Chrome...');
    let browser;
    try {
        browser = await puppeteer.connect({
            browserURL: 'http://127.0.0.1:9222',
            defaultViewport: null
        });
        console.log('Connected to Chrome');

        const pages = await browser.pages();
        let page = pages.find(p => p.url().includes('mail.google.com'));
        if (!page) {
            console.log('No Gmail tab found, opening new tab...');
            page = await browser.newPage();
            await page.goto('https://mail.google.com/mail/u/0/');
        } else {
            console.log('Found existing Gmail tab');
            await page.bringToFront();
        }

        await page.waitForSelector('table.F.cf', { timeout: 10000 }).catch(() => console.log('Timeout waiting for table'));

        const emailData = await page.evaluate(() => {
            const rows = Array.from(document.querySelectorAll('tr.zA'));
            return rows.map(row => {
                const senderElement = row.querySelector('.yX');
                const subjectElement = row.querySelector('.xY');
                const dateElement = row.querySelector('.xW');

                return {
                    id: row.id,
                    sender: senderElement ? senderElement.innerText : 'Unknown',
                    subject: subjectElement ? subjectElement.innerText : 'No Subject',
                    date: dateElement ? dateElement.innerText : '',
                    snippet: row.innerText
                };
            });
        });

        console.log(`Scraped ${emailData.length} emails`);

        const insert = db.prepare('INSERT OR IGNORE INTO emails (id, sender, subject, date, snippet) VALUES (@id, @sender, @subject, @date, @snippet)');
        const insertMany = db.transaction((emails) => {
            for (const email of emails) insert.run(email);
        });
        insertMany(emailData);

        await browser.disconnect();
        return { count: emailData.length };

    } catch (error) {
        console.error('Scraping error:', error);
        if (browser) await browser.disconnect();
        throw error;
    }
}

// API Endpoints
app.get('/api/sync', async (req, res) => {
    try {
        const result = await scrapeEmails();
        // In Vercel mode, simulate a delay
        if (IS_VERCEL) await new Promise(r => setTimeout(r, 2000));
        res.json({ success: true, message: IS_VERCEL ? "Demo Mode: Sync Simulated" : `Synced ${result.count} emails` });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

app.get('/api/emails', (req, res) => {
    if (IS_VERCEL) return res.json(MOCK_EMAILS);

    try {
        const rows = db.prepare('SELECT * FROM emails ORDER BY rowid DESC LIMIT 100').all();
        res.json(rows);
    } catch (e) {
        res.json(MOCK_EMAILS); // Fallback
    }
});

app.get('/api/stats', (req, res) => {
    if (IS_VERCEL) return res.json({ senderStats: MOCK_STATS });

    try {
        const senderStats = db.prepare('SELECT sender, COUNT(*) as count FROM emails GROUP BY sender ORDER BY count DESC LIMIT 10').all();
        res.json({ senderStats });
    } catch (e) {
        res.json({ senderStats: MOCK_STATS }); // Fallback
    }
});

// Vercel Export
if (IS_VERCEL) {
    module.exports = app;
} else {
    app.listen(port, () => {
        console.log(`Server running at http://localhost:${port}`);
    });
}
