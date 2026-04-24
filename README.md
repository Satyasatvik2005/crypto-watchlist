# Market Pulse 📈

A real-time financial dashboard tracking cryptocurrency and Indian stock market (NSE) prices, featuring a unified watchlist and dynamic UI.

![Market Pulse Dashboard](./public/dashboard-preview.png) *(Note: Add a screenshot of your dashboard here and name it dashboard-preview.png in the public folder)*

## Features ✨

*   **Real-Time Crypto:** Live cryptocurrency prices powered by Binance WebSocket API (updates instantly without page reloads).
*   **Indian Stocks (NSE):** Tracking over 200+ top Indian stocks across 15 different sectors (NIFTY 50, Bank Nifty, IT, Pharma, etc.) using Yahoo Finance API.
*   **Unified Watchlist:** Add both your favorite cryptocurrencies and stocks to a single, persistent watchlist (saved locally in your browser).
*   **Global Search:** Instantly search across all supported crypto pairs and Indian stocks.
*   **Premium UI/UX:** A beautiful, responsive dark-mode interface with smooth animations, glowing elements, and a live market ticker.
*   **Smart Caching:** Background stock data polling and caching to ensure fast load times and prevent API rate limiting.

## Tech Stack 🛠️

*   **Frontend:** HTML5, Vanilla CSS3 (Custom Design System), Vanilla JavaScript
*   **Backend:** Node.js, Express.js
*   **Real-time Communication:** Socket.IO, `ws` (WebSocket)
*   **Market Data:** 
    *   Binance WebSocket API (Crypto)
    *   `yahoo-finance2` package (Indian Stocks)

## Prerequisites

*   [Node.js](https://nodejs.org/) (v18 or higher recommended)
*   npm (comes with Node.js)

## Installation & Setup 🚀

1.  **Clone the repository** (if you haven't already):
    ```bash
    git clone https://github.com/your-username/crypto-watchlist.git
    cd crypto-watchlist
    ```

2.  **Install dependencies:**
    ```bash
    npm install
    ```

3.  **Start the server:**
    ```bash
    npm start
    ```

4.  **View the dashboard:**
    Open your browser and navigate to `http://localhost:3000`

## Contributing 🤝

Contributions, issues, and feature requests are welcome! Feel free to check the [issues page](https://github.com/your-username/crypto-watchlist/issues).

## License 📝

This project is open-source and available under the [MIT License](LICENSE).