# Housie / Tambola Game

A real-time multiplayer Housie game for connecting offline host with online players.

## Prerequisites
- Node.js installed.

## Setup
1. Open terminal in `server` directory:
   ```bash
   cd server
   npm install
   ```
2. Open terminal in `client` directory:
   ```bash
   cd client
   npm install
   npm run build
   ```

## Running the Game
1. Start the server (serves both API and Website):
   ```bash
   cd server
   npm start
   ```
2. Open `http://localhost:3000` on your Laptop (Host).
3. Choose "Host Game".

## Connecting Online Players (Remote)
Since players are in other countries, they cannot access `localhost`. You must expose your local server to the internet.
Top recommended tool: **ngrok** or **localtunnel**.

### Using ngrok (Recommended)
1. Download ngrok.
2. Run: `ngrok http 3000`
3. Share the generated URL (e.g., `https://random-name.ngrok-free.app`) with your cousins.
4. They open the URL on their phone, enter the Room ID from your screen, and join!

## Features
- **Host**: Coin picker, Audio announcer, Claim validator, Game Board.
- **Player**: Interactive Tickets (mark/unmark), Claim Buttons (Jaldi 5, Rows, House).
- **Audio**: Both Host and Players hear the number being called.
