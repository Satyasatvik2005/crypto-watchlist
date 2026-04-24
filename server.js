const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const WebSocket = require('ws');
const YahooFinance = require('yahoo-finance2').default;
const yahooFinance = new YahooFinance({ suppressNotices: ['yahooSurvey'] });

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static('public'));
app.use(express.json());

// ─── Binance Crypto WebSocket Streams ───────────────────────────────────────
const activeStreams = new Map();

function subscribeToSymbol(symbol) {
    if (activeStreams.has(symbol)) return;
    const streamUrl = `wss://stream.binance.com:9443/ws/${symbol.toLowerCase()}@ticker`;
    const ws = new WebSocket(streamUrl);

    ws.on('open', () => console.log(`✅ Crypto subscribed: ${symbol}`));
    ws.on('message', (data) => {
        try {
            const ticker = JSON.parse(data);
            io.emit('cryptoUpdate', {
                symbol: symbol.toUpperCase(),
                price: parseFloat(ticker.c),
                changePercent: parseFloat(ticker.P),
                high24h: parseFloat(ticker.h),
                low24h: parseFloat(ticker.l),
                volume: parseFloat(ticker.v)
            });
        } catch (err) {
            console.error(`Error parsing ${symbol}:`, err);
        }
    });
    ws.on('error', (err) => console.error(`WS error ${symbol}:`, err.message));
    ws.on('close', () => { activeStreams.delete(symbol); });
    activeStreams.set(symbol, ws);
}

function unsubscribeFromSymbol(symbol) {
    const ws = activeStreams.get(symbol);
    if (ws) { ws.close(); activeStreams.delete(symbol); }
}

// ─── Comprehensive Indian Stock List (Like Groww) ───────────────────────────
const STOCK_CATEGORIES = {
    'NIFTY 50': [
        'RELIANCE.NS', 'TCS.NS', 'HDFCBANK.NS', 'INFY.NS', 'ICICIBANK.NS',
        'HINDUNILVR.NS', 'ITC.NS', 'SBIN.NS', 'BHARTIARTL.NS', 'KOTAKBANK.NS',
        'LT.NS', 'AXISBANK.NS', 'WIPRO.NS', 'ASIANPAINT.NS', 'MARUTI.NS',
        'TATAMOTORS.NS', 'SUNPHARMA.NS', 'TITAN.NS', 'ULTRACEMCO.NS', 'BAJFINANCE.NS',
        'HCLTECH.NS', 'NESTLEIND.NS', 'NTPC.NS', 'POWERGRID.NS', 'ONGC.NS',
        'TATASTEEL.NS', 'JSWSTEEL.NS', 'ADANIENT.NS', 'TECHM.NS', 'INDUSINDBK.NS',
        'BAJAJFINSV.NS', 'HDFCLIFE.NS', 'SBILIFE.NS', 'DIVISLAB.NS', 'DRREDDY.NS',
        'CIPLA.NS', 'APOLLOHOSP.NS', 'EICHERMOT.NS', 'GRASIM.NS', 'HEROMOTOCO.NS',
        'HINDALCO.NS', 'M&M.NS', 'BPCL.NS', 'COALINDIA.NS', 'TATACONSUM.NS',
        'BRITANNIA.NS', 'BAJAJ-AUTO.NS', 'ADANIPORTS.NS', 'LTIM.NS', 'SHRIRAMFIN.NS'
    ],
    'Bank Nifty': [
        'HDFCBANK.NS', 'ICICIBANK.NS', 'SBIN.NS', 'KOTAKBANK.NS', 'AXISBANK.NS',
        'INDUSINDBK.NS', 'BANDHANBNK.NS', 'FEDERALBNK.NS', 'IDFCFIRSTB.NS',
        'PNB.NS', 'BANKBARODA.NS', 'CANBK.NS', 'AUBANK.NS', 'RBLBANK.NS',
        'IDBI.NS', 'INDIANB.NS', 'IOB.NS', 'CENTRALBK.NS', 'UCOBANK.NS',
        'MAHABANK.NS', 'J&KBANK.NS', 'BANKINDIA.NS', 'UNIONBANK.NS', 'PSB.NS'
    ],
    'IT': [
        'TCS.NS', 'INFY.NS', 'WIPRO.NS', 'HCLTECH.NS', 'TECHM.NS',
        'LTIM.NS', 'PERSISTENT.NS', 'COFORGE.NS', 'MPHASIS.NS', 'LTTS.NS',
        'HAPPSTMNDS.NS', 'ROUTE.NS', 'CYIENT.NS', 'TATAELXSI.NS', 'KPITTECH.NS',
        'MASTEK.NS', 'NEWGEN.NS', 'SONATSOFTW.NS', 'ZENSAR.NS', 'BIRLASOFT.NS',
        'INTELLECT.NS', 'DATAPATTNS.NS', 'TANLA.NS'
    ],
    'Pharma': [
        'SUNPHARMA.NS', 'DRREDDY.NS', 'CIPLA.NS', 'DIVISLAB.NS', 'APOLLOHOSP.NS',
        'BIOCON.NS', 'LUPIN.NS', 'AUROPHARMA.NS', 'TORNTPHARM.NS', 'ALKEM.NS',
        'IPCALAB.NS', 'LALPATHLAB.NS', 'METROPOLIS.NS', 'GLENMARK.NS',
        'ZYDUSLIFE.NS', 'ABBOTINDIA.NS', 'SYNGENE.NS', 'LAURUSLABS.NS',
        'GRANULES.NS', 'NATCOPHARM.NS', 'AJANTPHARM.NS', 'MANKIND.NS'
    ],
    'Auto': [
        'TATAMOTORS.NS', 'MARUTI.NS', 'M&M.NS', 'BAJAJ-AUTO.NS', 'EICHERMOT.NS',
        'HEROMOTOCO.NS', 'TVSMOTOR.NS', 'ASHOKLEY.NS', 'ESCORTS.NS',
        'MOTHERSON.NS', 'BOSCHLTD.NS', 'MRF.NS', 'BALKRISIND.NS',
        'APOLLOTYRE.NS', 'EXIDEIND.NS', 'AMARAJABAT.NS', 'BHARATFORG.NS',
        'TIINDIA.NS', 'OLECTRA.NS', 'FORCEMOT.NS'
    ],
    'FMCG': [
        'HINDUNILVR.NS', 'ITC.NS', 'NESTLEIND.NS', 'BRITANNIA.NS', 'TATACONSUM.NS',
        'DABUR.NS', 'MARICO.NS', 'GODREJCP.NS', 'COLPAL.NS', 'EMAMILTD.NS',
        'VBL.NS', 'UBL.NS', 'MCDOWELL-N.NS', 'TATAPOWER.NS', 'PGHH.NS',
        'RADICO.NS', 'BIKAJI.NS', 'PATANJALI.NS'
    ],
    'Energy & Oil': [
        'RELIANCE.NS', 'ONGC.NS', 'BPCL.NS', 'IOC.NS', 'NTPC.NS',
        'POWERGRID.NS', 'COALINDIA.NS', 'GAIL.NS', 'ADANIGREEN.NS',
        'TATAPOWER.NS', 'NHPC.NS', 'SJVN.NS', 'IREDA.NS', 'PETRONET.NS',
        'HINDPETRO.NS', 'ATGL.NS', 'IGL.NS', 'MGL.NS', 'TORNTPOWER.NS',
        'CESC.NS', 'JSW ENERGY.NS', 'ADANIENSOL.NS'
    ],
    'Metal & Mining': [
        'TATASTEEL.NS', 'JSWSTEEL.NS', 'HINDALCO.NS', 'VEDL.NS', 'COALINDIA.NS',
        'NMDC.NS', 'NATIONALUM.NS', 'SAIL.NS', 'JINDALSTEL.NS', 'APLAPOLLO.NS',
        'RATNAMANI.NS', 'WELCORP.NS', 'MOIL.NS', 'HINDCOPPER.NS'
    ],
    'Real Estate': [
        'DLF.NS', 'GODREJPROP.NS', 'OBEROIRLTY.NS', 'PHOENIXLTD.NS',
        'PRESTIGE.NS', 'BRIGADE.NS', 'LODHA.NS', 'SOBHA.NS',
        'SUNTECK.NS', 'MAHLIFE.NS', 'SIGNATURE.NS', 'RAYMOND.NS'
    ],
    'Infrastructure': [
        'LT.NS', 'ADANIENT.NS', 'ADANIPORTS.NS', 'ULTRACEMCO.NS', 'GRASIM.NS',
        'SHREECEM.NS', 'AMBUJACEM.NS', 'ACC.NS', 'DALMIASUGAR.NS',
        'IRB.NS', 'NBCC.NS', 'NCC.NS', 'KNR.NS', 'PNC.NS',
        'RVNL.NS', 'IRCON.NS', 'BEL.NS', 'HAL.NS', 'BDL.NS'
    ],
    'Financial Services': [
        'BAJFINANCE.NS', 'BAJAJFINSV.NS', 'HDFCLIFE.NS', 'SBILIFE.NS',
        'ICICIPRULI.NS', 'MUTHOOTFIN.NS', 'CHOLAFIN.NS', 'SHRIRAMFIN.NS',
        'M&MFIN.NS', 'MANAPPURAM.NS', 'IIFL.NS', 'POONAWALLA.NS',
        'LICI.NS', 'IRFC.NS', 'PFC.NS', 'RECLTD.NS', 'CAMS.NS',
        'CDSL.NS', 'BSE.NS', 'MCX.NS', 'ANGELONE.NS'
    ],
    'Telecom & Media': [
        'BHARTIARTL.NS', 'IDEA.NS', 'TTML.NS',
        'ZEEL.NS', 'PVRINOX.NS', 'SUNTV.NS', 'NETWORK18.NS',
        'TV18BRDCST.NS', 'NAZARA.NS'
    ],
    'Defence': [
        'HAL.NS', 'BEL.NS', 'BDL.NS', 'COCHINSHIP.NS', 'GRSE.NS',
        'MAZAGON.NS', 'SOLARINDS.NS', 'DATAPATTNS.NS', 'PARAS.NS'
    ],
    'Railway': [
        'IRCTC.NS', 'RVNL.NS', 'IRFC.NS', 'IRCON.NS',
        'RAILTEL.NS', 'TITAGARH.NS', 'TEXRAIL.NS', 'RITES.NS'
    ],
    'PSU': [
        'SBIN.NS', 'NTPC.NS', 'POWERGRID.NS', 'ONGC.NS', 'COALINDIA.NS',
        'BPCL.NS', 'IOC.NS', 'GAIL.NS', 'NHPC.NS', 'IRCTC.NS',
        'HAL.NS', 'BEL.NS', 'IRFC.NS', 'RECLTD.NS', 'PFC.NS',
        'SJVN.NS', 'NMDC.NS', 'SAIL.NS', 'HINDPETRO.NS', 'NATIONALUM.NS',
        'NBCC.NS', 'NLC.NS', 'CONCOR.NS', 'HUDCO.NS'
    ]
};

// Build unique all-stocks set
const ALL_STOCKS = [...new Set(Object.values(STOCK_CATEGORIES).flat())];

// Popular crypto pairs
const POPULAR_CRYPTO = [
    'BTCUSDT', 'ETHUSDT', 'BNBUSDT', 'SOLUSDT', 'XRPUSDT',
    'ADAUSDT', 'DOGEUSDT', 'DOTUSDT', 'MATICUSDT', 'AVAXUSDT',
    'SHIBUSDT', 'LTCUSDT', 'LINKUSDT', 'UNIUSDT', 'ATOMUSDT',
    'NEARUSDT', 'APTUSDT', 'OPUSDT', 'ARBUSDT', 'FILUSDT',
    'TRXUSDT', 'VETUSDT', 'ICPUSDT', 'ALGOUSDT', 'FTMUSDT',
    'SANDUSDT', 'MANAUSDT', 'AXSUSDT', 'AAVEUSDT', 'GRTUSDT'
];

// ─── Stock Data Cache ───────────────────────────────────────────────────────
let stockCache = new Map(); // symbol -> quote data
let stockCacheTimestamp = 0;
const CACHE_DURATION = 60000; // 1 minute cache
let isFetchingStocks = false;

// Fetch stocks in batches of 10 to avoid rate limiting
async function fetchStocksBatch(symbols) {
    const batchSize = 10;
    const results = [];

    for (let i = 0; i < symbols.length; i += batchSize) {
        const batch = symbols.slice(i, i + batchSize);
        const batchResults = await Promise.allSettled(
            batch.map(sym => yahooFinance.quote(sym))
        );

        batchResults.forEach(result => {
            if (result.status === 'fulfilled' && result.value) {
                const q = result.value;
                const data = {
                    symbol: q.symbol,
                    shortName: q.shortName || q.longName || q.symbol.replace('.NS', '').replace('.BO', ''),
                    price: q.regularMarketPrice || 0,
                    change: q.regularMarketChange || 0,
                    changePercent: q.regularMarketChangePercent || 0,
                    high: q.regularMarketDayHigh || 0,
                    low: q.regularMarketDayLow || 0,
                    volume: q.regularMarketVolume || 0,
                    prevClose: q.regularMarketPreviousClose || 0,
                    open: q.regularMarketOpen || 0,
                    marketCap: q.marketCap || 0,
                    exchange: q.exchange || 'NSE',
                    fiftyTwoWeekHigh: q.fiftyTwoWeekHigh || 0,
                    fiftyTwoWeekLow: q.fiftyTwoWeekLow || 0
                };
                results.push(data);
                stockCache.set(q.symbol, data);
            }
        });

        // Small delay between batches to avoid rate limiting
        if (i + batchSize < symbols.length) {
            await new Promise(r => setTimeout(r, 200));
        }
    }

    return results;
}

// Background stock data refresher
async function refreshAllStocks() {
    if (isFetchingStocks) return;
    isFetchingStocks = true;
    console.log(`📊 Fetching ${ALL_STOCKS.length} Indian stocks...`);
    const startTime = Date.now();

    try {
        await fetchStocksBatch(ALL_STOCKS);
        stockCacheTimestamp = Date.now();
        const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
        console.log(`✅ Fetched ${stockCache.size} stocks in ${elapsed}s`);
    } catch (err) {
        console.error('Stock refresh error:', err.message);
    }

    isFetchingStocks = false;
}

// Start fetching stocks immediately on boot
refreshAllStocks();
// Refresh every 2 minutes
setInterval(refreshAllStocks, 120000);

// ─── API Endpoints ──────────────────────────────────────────────────────────

// Get all categories
app.get('/api/stocks/categories', (req, res) => {
    const categories = Object.keys(STOCK_CATEGORIES);
    res.json(categories);
});

// Get stocks by category (or all)
app.get('/api/stocks/indian', (req, res) => {
    const category = req.query.category;
    let symbols;

    if (category && STOCK_CATEGORIES[category]) {
        symbols = STOCK_CATEGORIES[category];
    } else {
        symbols = ALL_STOCKS;
    }

    const results = symbols
        .map(sym => stockCache.get(sym))
        .filter(Boolean);

    res.json({
        stocks: results,
        totalAvailable: ALL_STOCKS.length,
        cached: stockCache.size,
        lastUpdated: stockCacheTimestamp,
        loading: isFetchingStocks
    });
});

// Search stocks
app.get('/api/stocks/search', async (req, res) => {
    const query = req.query.q;
    if (!query) return res.json([]);

    try {
        // First search locally in cache
        const localResults = [];
        const upperQuery = query.toUpperCase();
        for (const [sym, data] of stockCache) {
            if (sym.toUpperCase().includes(upperQuery) ||
                (data.shortName && data.shortName.toUpperCase().includes(upperQuery))) {
                localResults.push({
                    symbol: data.symbol,
                    name: data.shortName,
                    exchange: data.exchange,
                    price: data.price,
                    changePercent: data.changePercent
                });
            }
        }

        // Also search Yahoo for stocks not in our list
        let remoteResults = [];
        try {
            const results = await yahooFinance.search(query);
            remoteResults = (results.quotes || [])
                .filter(q => q.exchDisp === 'NSE' || q.exchDisp === 'BSE' || q.exchange === 'NSI' || q.exchange === 'BOM')
                .slice(0, 10)
                .map(q => ({
                    symbol: q.symbol,
                    name: q.shortname || q.longname || q.symbol,
                    exchange: q.exchDisp || q.exchange
                }));
        } catch (e) { /* ignore remote search errors */ }

        // Merge and deduplicate
        const seen = new Set(localResults.map(r => r.symbol));
        remoteResults.forEach(r => {
            if (!seen.has(r.symbol)) {
                localResults.push(r);
                seen.add(r.symbol);
            }
        });

        res.json(localResults.slice(0, 15));
    } catch (err) {
        console.error('Search error:', err);
        res.json([]);
    }
});

// Get quote for a specific stock
app.get('/api/stocks/quote/:symbol', async (req, res) => {
    const sym = req.params.symbol;

    // Check cache first
    if (stockCache.has(sym)) {
        return res.json(stockCache.get(sym));
    }

    try {
        const results = await fetchStocksBatch([sym]);
        if (results.length > 0) {
            res.json(results[0]);
        } else {
            res.status(404).json({ error: 'Stock not found' });
        }
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch quote' });
    }
});

// Popular crypto list
app.get('/api/crypto/popular', (req, res) => {
    res.json(POPULAR_CRYPTO);
});

// ─── Socket.IO ──────────────────────────────────────────────────────────────
io.on('connection', (socket) => {
    console.log('Client connected');
    socket.on('subscribeCrypto', (symbols) => {
        symbols.forEach(sym => subscribeToSymbol(sym.toUpperCase()));
    });
    socket.on('addCrypto', (symbol) => subscribeToSymbol(symbol.toUpperCase()));
    socket.on('removeCrypto', (symbol) => unsubscribeFromSymbol(symbol.toUpperCase()));
    socket.on('disconnect', () => console.log('Client disconnected'));
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`🚀 Market Pulse running on http://localhost:${PORT}`);
    console.log(`📊 Tracking ${ALL_STOCKS.length} Indian stocks across ${Object.keys(STOCK_CATEGORIES).length} categories`);
    console.log(`💰 Tracking ${POPULAR_CRYPTO.length} crypto pairs`);
});