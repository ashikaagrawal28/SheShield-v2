# SheShield 🛡️ — Empowering Safety, Saving Lives

[![React](https://img.shields.io/badge/React-18.x-61dafb.svg?style=flat-square&logo=react)](https://reactjs.org/)
[![Node](https://img.shields.io/badge/Node-18.x%2B-339933.svg?style=flat-square&logo=node.js)](https://nodejs.org/)
[![Database](https://img.shields.io/badge/Database-SQLite3-003b57.svg?style=flat-square&logo=sqlite)](https://sqlite.org/)
[![Map Engine](https://img.shields.io/badge/Map-Leaflet.js-bcf435.svg?style=flat-square&logo=leaflet)](https://leafletjs.com/)

Every woman deserves to walk freely, confidently, and without fear. In moments of distress, every second counts. **SheShield** is a dedicated real-time emergency dispatch and tactical escape guidance system designed to bridge the gap between a cry for help and local sanctuary. 

By building a tight-knit web of trusted contacts and nearby verified community volunteers, SheShield ensures that **no woman is ever left to face danger alone**.

---

## ❤️ Core Features & How They Help

### 🚨 1. Tactical SOS Panic Button
*   **How it helps:** Under stress or fear, fingers slip and panic sets in. The hold-to-activate button requires a continuous 1.5-second hold, displaying an interactive progress timer. This prevents accidental triggers while ensuring that when a woman needs to sound the alarm, she can do so simple, fast, and fail-safe.
*   **Acoustic Guidance sweeps:** The system synthesizes real-time sound sweeps using the W3C Web Audio API. Ticking sounds confirm the hold is registering, rising distress sirens alert surrounding spaces, and incoming responder double-beeps reassure her that help is actively on its way.

### 🗺️ 2. Dynamic Safety Map
*   **How it helps:** When escaping a threatening situation, a woman needs clear, high-contrast, distraction-free routing. The map uses flat dark-neon themes so route details stand out clearly at night.
*   **Concentric Radar Waves:** Pulsing signal beacons continuously radiate outwards from her coordinates. This visually asserts database status updates, confirming her distress signal is searching and actively broadcasting to responders nearby.

### 🚶 3. Escape Sanctuary Routing
*   **How it helps:** Finding safety should not require guesswork. The companion system automatically maps a road-aligned safe route from her location to the closest verified sanctuary (e.g., Police precincts, Hospitals, Safe shelters) using live routing logic.
*   **Sanctuary Specs:** The side drawer displays exact walking transit times and pathways, lists sanctuary properties (e.g., "Full Street Illumination", "Active CCTV", "24/7 Security Patrol"), and provides a direct-action dialing link to get on the phone with local emergency units immediately.

### 👥 4. Emergency Circle Contacts
*   **How it helps:** Instantly keeps her inner circle notified. Adding trusted contacts registers them to receive emergency coordinates, coordinates updates, and status updates, keeping her loved ones informed immediately.

### 🛡️ 5. Consolidated Volunteer Console
*   **How it helps:** Mobilizes community strength. Local registered volunteers see incoming distress alerts, victim location telemetry, and active rescue routes side-by-side. Clean, focused layouts without unnecessary tabs keep volunteers locked on their primary duty: responding and rendering assistance as fast as possible.

---

## 📊 System Rescue Flow

```mermaid
sequenceDiagram
    autonumber
    actor Survivor as Survivor Device
    participant Server as SheShield Core Server
    actor Volunteer as Community Volunteer
    
    Survivor->>Server: HTTP POST /api/sos/trigger (Activates panic locator)
    Note over Server: Logs incident details in SQLite database
    Server-->>Subscriber: Emits SMS warnings to Emergency Trusted Contacts
    Server->>Volunteer: Alerts nearby registered volunteers
    Volunteer->>Server: HTTP POST /api/volunteer/accept (Claims dispatch task)
    Server->>Survivor: Syncs volunteer information & active hotline
    Volunteer->>Survivor: Arrives en-route using safe pathway guidance
```

---

## 🔌 API Summary

### Auth
*   `POST /api/auth/register` : Join the network as a user or volunteer.
*   `POST /api/auth/login` : Login user/volunteer and receive JWT authentication tokens.

### Emergency
*   `POST /api/sos/trigger` : Dispatch emergency telemetry coordinates.
*   `GET /api/sos/active` : Fetch active incidents in the area.
*   `POST /api/sos/resolve` : Complete rescue task.

### Volunteer Telemetry
*   `POST /api/volunteer/accept` : Accept a distress request.
*   `POST /api/volunteer/location` : Sync volunteer's current GPS location.

---

## ⚡ Setup & Run Guidelines

### 1. Database & Server Setup
```powershell
# Navigate into backend directory
cd backend

# Install express server dependencies
npm install

# Start local server and auto-migrate SQLite database
npm start
```
*   Server runs on port `5000` (`http://localhost:5000`).

### 2. Client Application Setup
```powershell
# Navigate into frontend directory
cd frontend

# Install UI assets and frameworks
npm install

# Run the safety dashboard
npm start
```
*   Client runs on port `3000` (`http://localhost:3000`).
