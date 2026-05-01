# Hotel Wellness Chatbot

A real-time hotel customer support chatbot built with Node.js, WebSocket, and Express.js. The bot assists hotel guests with information and reservations for Spa, Restaurant, Rooms, and Activities, conducted entirely in German.

---

## Features

- Real-time chat via WebSocket protocol
- Keyword-based conversational bot (MegaBot) with randomized dynamic responses
- Information and reservation support for four hotel services: Spa, Restaurant, Zimmer, Aktivitäten
- Full reservation flow with input validation:
  - Vorname, Nachname, Datum, Personenanzahl, Telefonnummer, E-Mail-Adresse
  - Date restricted to today up to 3 months ahead
  - Maximum 20 persons per reservation
  - Phone number length and format validation
  - E-mail format validation
- Reservation summary with option to edit individual fields before saving
- Reservations persisted to `res.json`
- SMS confirmation sent to the customer's phone number upon successful booking
- Dynamic online customer list displayed in the sidebar
- Support for multiple sequential reservations within a single session
- Bot retains personal data (name, phone, email) for subsequent reservations in the same session
- Each user assigned a unique ID — identical display names across different browser tabs do not cause conflicts
- Cancellation available at any step of the reservation process

---

## Technologies

| Technology | Purpose |
|------------|---------|
| Node.js | Backend runtime environment |
| Express.js | Static file server |
| WebSocket (`websocket` package) | Real-time bidirectional communication |
| HTML / CSS / JavaScript | Frontend chat interface |
| JSON | Data storage for hotel content and reservations |

---

## Project Structure

```
hotel-chatbot/
│
├── staticExpress.js        # Express server and WebSocket handler
├── bot.js                  # Bot logic and conversation state machine
├── hotel.json              # Hotel services, keywords, and response templates
├── res.json                # Persisted reservation records
├── package.json            # Project dependencies
│
├── public/
│   ├── index.html          # Landing page with chatbot description
│   ├── chat.html           # Main chat interface
│   ├── css/                # Stylesheets
│   ├── js/                 # Client-side JavaScript
│   └── images/             # Hotel imagery
│
└── README.md
```

---

## Installation

**1. Clone the repository:**
```bash
git clone https://github.com/your-username/hotel-chatbot.git
cd hotel-chatbot
```

**2. Install dependencies:**
```bash
npm install
```

**3. Start the server:**
```bash
node staticExpress.js
```

**4. Open in browser:**
```
http://localhost:8082
```

The terminal will display the local network IP address, allowing other devices on the same network to connect.

---

## Usage

1. Open the application in a browser
2. Enter a display name, or leave the field empty to be assigned a name in the format `Kunde***`
3. Begin the conversation using natural language with keywords such as:
   - Spa: `spa`, `wellness`, `massage`, `sauna`
   - Restaurant: `restaurant`, `essen`, `buffet`, `frühstück`
   - Zimmer: `zimmer`, `suite`, `übernachtung`, `doppelzimmer`
   - Aktivitäten: `aktivitäten`, `golf`, `tennis`, `wandern`
4. The bot guides the user through information and an optional reservation
5. Positive responses: `ja`, `klar`, `natürlich`, `sicher`, `genau`
6. Negative responses: `nein`, `niemals`, `no`, `keinesfalls`

---

## Reservation Flow

```
User sends keyword
    -> Bot returns service information
    -> Bot asks whether a reservation is desired
    -> Bot collects: Angebot, Vorname, Nachname, Datum, Personen, Telefon, E-Mail
    -> Bot displays summary and asks for confirmation or field correction
    -> Reservation saved to res.json
    -> SMS confirmation dispatched to provided phone number
```

---

## Planned Improvements

- Deploy to a public hosting platform (e.g., Railway, Render)
- Integrate OpenAI API for natural language understanding
- Send email confirmation with PDF reservation document
- Add reservation management functionality (view, modify, cancel existing bookings)

---

## Author

**Aziz Hidri**  
Bachelor of Science – Cyber Security  
Technische Hochschule Deggendorf (THD)  
aziz.hidri@stud.th-deg.de
