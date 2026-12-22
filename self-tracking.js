
// =====================================
// SUPABASE CONNECTION
// =====================================

const SUPABASE_URL = "https://khenfslgffjazkvffjzw.supabase.co";

const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImtoZW5mc2xnZmZqYXprdmZmanp3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTcyNzM4MzksImV4cCI6MjExMjg0OTgzOX0.rRcwAJnYl1Ysr5ryzUh5rKHam45RVR77GsY0285DnPI";

const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_ANON_KEY
);


// =====================================
// GPS TRACKING VARIABLES
// =====================================

let trackingMap = null;
let userMarker = null;
let routeLine = null;
let gpsWatchId = null;

let totalDistanceMeters = 0;
let lastAcceptedPosition = null;
let routeCoordinates = [];

let trackingStartTime = null;
let accumulatedTrackingTime = 0;
let durationTimer = null;


// =====================================
// SELF TRACKING - INITIAL JAVASCRIPT
// =====================================

const authSection = document.getElementById("authSection");
const dashboardSection = document.getElementById("dashboardSection");

const loginButton = document.getElementById("showLogin");
const signupButton = document.getElementById("showSignup");




function showDashboard() {
    authSection.hidden = true;
    dashboardSection.hidden = false;

    dashboardSection.innerHTML = `
        <h2>Personal Tracking Dashboard</h2>

        <div class="tracking-status">
            <span id="trackingStatus">Not Tracking</span>
        </div>

        <div class="tracking-controls">
            <button id="startTracking">Start Tracking</button>
            <button id="stopTracking" disabled>Stop Tracking</button>
        </div>

        <div id="trackingMap"></div>

        <div class="tracking-information">
            <div class="tracking-card">
                <h3>Distance Travelled</h3>
                <p id="distanceValue">0 metres</p>
            </div>

            <div class="tracking-card">
                <h3>Tracking Duration</h3>
                <p id="durationValue">00:00:00</p>
            </div>

            <div class="tracking-card">
                <h3>GPS Accuracy</h3>
                <p id="accuracyValue">Not available</p>
            </div>

            <div class="tracking-card">
                <h3>Current Location</h3>
                <p id="locationValue">Not available</p>
            </div>
        </div>

        <button id="logoutButton">Logout</button>
    `;

    // Initialise map
    trackingMap = L.map("trackingMap").setView(
        [20.5937, 78.9629], 5
    );

    L.tileLayer(
        "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
        {
            attribution: "&copy; OpenStreetMap contributors",
            maxZoom: 19
        }
    ).addTo(trackingMap);

    routeLine = L.polyline([], {
        color: "#2563eb",
        weight: 5
    }).addTo(trackingMap);

    document.getElementById("startTracking")
        .addEventListener("click", startGPSTracking);

    document.getElementById("stopTracking")
        .addEventListener("click", stopGPSTracking);

    document.getElementById("logoutButton")
        .addEventListener("click", async () => {
            stopGPSTracking();

            await supabaseClient.auth.signOut();

            dashboardSection.hidden = true;
            showWelcome();
        });

    setTimeout(() => trackingMap.invalidateSize(), 200);
}


// Calculate distance between two GPS coordinates
function calculateDistance(lat1, lon1, lat2, lon2) {

    const earthRadius = 6371000;

    const toRadians = value => value * Math.PI / 180;

    const dLat = toRadians(lat2 - lat1);
    const dLon = toRadians(lon2 - lon1);

    const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(toRadians(lat1)) *
        Math.cos(toRadians(lat2)) *
        Math.sin(dLon / 2) ** 2;

    const c = 2 * Math.atan2(
        Math.sqrt(a),
        Math.sqrt(1 - a)
    );

    return earthRadius * c;
}


// Format distance
function updateDistanceDisplay() {
    const distanceElement =
        document.getElementById("distanceValue");

    if (!distanceElement) return;

    if (totalDistanceMeters < 1000) {
        distanceElement.textContent =
            totalDistanceMeters.toFixed(1) + " metres";
    } else {
        distanceElement.textContent =
            (totalDistanceMeters / 1000).toFixed(3) + " km";
    }
}


// Start GPS tracking
function startGPSTracking() {

    if (!navigator.geolocation) {
        alert("GPS location is not supported by this browser.");
        return;
    }

    if (gpsWatchId !== null) return;

    document.getElementById("trackingStatus").textContent =
        "Waiting for GPS location...";

    navigator.geolocation.getCurrentPosition(

        () => {

            trackingStartTime = Date.now();

            document.getElementById("startTracking").disabled = true;
            document.getElementById("stopTracking").disabled = false;

            document.getElementById("trackingStatus").textContent =
                "Tracking Active";

            gpsWatchId = navigator.geolocation.watchPosition(

                position => {

                    const latitude = position.coords.latitude;
                    const longitude = position.coords.longitude;
                    const accuracy = position.coords.accuracy;

                    document.getElementById("accuracyValue")
                        .textContent = accuracy.toFixed(1) + " metres";

                    document.getElementById("locationValue")
                        .textContent =
                        latitude.toFixed(6) + ", " +
                        longitude.toFixed(6);

                    // Ignore inaccurate GPS readings
                    if (accuracy > 50) return;

                    const currentPosition = [latitude, longitude];

                    if (!userMarker) {

                        userMarker = L.marker(currentPosition)
                            .addTo(trackingMap)
                            .bindPopup("Your current location");

                        trackingMap.setView(currentPosition, 18);

                        lastAcceptedPosition = currentPosition;
                        routeCoordinates.push(currentPosition);

                        routeLine.setLatLngs(routeCoordinates);

                        return;
                    }

                    userMarker.setLatLng(currentPosition);

                    const distance = calculateDistance(
                        lastAcceptedPosition[0],
                        lastAcceptedPosition[1],
                        latitude,
                        longitude
                    );

                    // Ignore tiny GPS fluctuations
                    if (distance >= 3) {

                        totalDistanceMeters += distance;

                        lastAcceptedPosition = currentPosition;

                        routeCoordinates.push(currentPosition);

                        routeLine.setLatLngs(routeCoordinates);

                        updateDistanceDisplay();
                    }

                },

                error => {

                    document.getElementById("trackingStatus")
                        .textContent = "GPS Error";

                    alert("GPS Error: " + error.message);

                },

                {
                    enableHighAccuracy: true,
                    maximumAge: 0,
                    timeout: 15000
                }
            );

            durationTimer = setInterval(() => {

                if (!trackingStartTime) return;

                const elapsed =
                    accumulatedTrackingTime +
                    (Date.now() - trackingStartTime);

                const seconds = Math.floor(elapsed / 1000);

                const hours = String(
                    Math.floor(seconds / 3600)
                ).padStart(2, "0");

                const minutes = String(
                    Math.floor((seconds % 3600) / 60)
                ).padStart(2, "0");

                const remainingSeconds = String(
                    seconds % 60
                ).padStart(2, "0");

                document.getElementById("durationValue")
                    .textContent =
                    `${hours}:${minutes}:${remainingSeconds}`;

            }, 1000);

        },

        error => {

            document.getElementById("trackingStatus")
                .textContent = "Location permission required";

            alert("Unable to access your location: " + error.message);

        },

        {
            enableHighAccuracy: true,
            maximumAge: 0,
            timeout: 15000
        }
    );
}


// Stop GPS tracking
function stopGPSTracking() {

    if (gpsWatchId !== null) {
        navigator.geolocation.clearWatch(gpsWatchId);
        gpsWatchId = null;
    }

    if (trackingStartTime !== null) {

        accumulatedTrackingTime +=
            Date.now() - trackingStartTime;

        trackingStartTime = null;
    }

    if (durationTimer !== null) {
        clearInterval(durationTimer);
        durationTimer = null;
    }

    const status = document.getElementById("trackingStatus");

    if (status) {
        status.textContent = "Tracking Stopped";
    }

    const startButton = document.getElementById("startTracking");
    const stopButton = document.getElementById("stopTracking");

    if (startButton) startButton.disabled = false;
    if (stopButton) stopButton.disabled = true;
}

async function showLoginForm() {
    authSection.innerHTML = `
        <h2>Login</h2>
        <form id="loginForm">
            <input type="email" id="loginEmail"
                placeholder="Email address" required>

            <input type="password" id="loginPassword"
                placeholder="Password" required>

            <button type="submit">Login</button>
            <button type="button" id="backButton">Back</button>
        </form>
        <p id="authMessage"></p>
    `;

    document.getElementById("backButton")
        .addEventListener("click", showWelcome);

    document.getElementById("loginForm")
        .addEventListener("submit", async (event) => {
            event.preventDefault();

            const email = document.getElementById("loginEmail").value;
            const password = document.getElementById("loginPassword").value;

            const { data, error } =
                await supabaseClient.auth.signInWithPassword({
                    email,
                    password
                });

            if (error) {
                document.getElementById("authMessage").textContent =
                    error.message;
                return;
            }

            showDashboard();
        });
}

async function showSignupForm() {
    authSection.innerHTML = `
        <h2>Create Account</h2>
        <form id="signupForm">
            <input type="email" id="signupEmail"
                placeholder="Email address" required>

            <input type="password" id="signupPassword"
                placeholder="Create password"
                minlength="8" required>

            <button type="submit">Create Account</button>
            <button type="button" id="backButton">Back</button>
        </form>
        <p id="authMessage"></p>
    `;

    document.getElementById("backButton")
        .addEventListener("click", showWelcome);

    document.getElementById("signupForm")
        .addEventListener("submit", async (event) => {
            event.preventDefault();

            const email = document.getElementById("signupEmail").value;
            const password = document.getElementById("signupPassword").value;

            const { data, error } =
                await supabaseClient.auth.signUp({
                    email,
                    password
                });

            if (error) {
                document.getElementById("authMessage").textContent =
                    error.message;
                return;
            }

            document.getElementById("authMessage").textContent =
                "Registration successful! Check your email for confirmation.";

            if (data.session) {
                showDashboard();
            }
        });
}

// Welcome screen
function showWelcome() {
    authSection.innerHTML = `
        <h2>Welcome</h2>
        <p>Sign in or create your personal account.</p>

        <button id="showLogin">Login</button>
        <button id="showSignup">Create Account</button>
    `;

    document.getElementById("showLogin")
        .addEventListener("click", showLoginForm);

    document.getElementById("showSignup")
        .addEventListener("click", showSignupForm);
}

// Initial button events
loginButton.addEventListener("click", showLoginForm);
signupButton.addEventListener("click", showSignupForm);
