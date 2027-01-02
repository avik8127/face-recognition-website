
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
let userDirection = 0;
let routeLine = null;
let gpsWatchId = null;

let totalDistanceMeters = 0;
let lastAcceptedPosition = null;
let routeCoordinates = [];

let trackingStartTime = null;
let accumulatedTrackingTime = 0;
let durationTimer = null;

// =====================================
// INDIVIDUAL USER TRACKING STORAGE
// =====================================

let currentSessionId = null;
let currentUserId = null;
let isTrackingSaved = false;


// =====================================
// CREATE INDIVIDUAL TRACKING SESSION
// =====================================

async function createTrackingSession() {

    const { data: { user }, error: userError } =
        await supabaseClient.auth.getUser();

    if (userError || !user) {
        throw new Error("Please log in again.");
    }

    currentUserId = user.id;

    const { data, error } = await supabaseClient
        .from("tracking_sessions")
        .insert({
            user_id: currentUserId,
            started_at: new Date().toISOString(),
            total_distance_meters: 0,
            duration_seconds: 0
        })
        .select("id")
        .single();

    if (error) {
        throw error;
    }

    currentSessionId = data.id;
    isTrackingSaved = true;

    return currentSessionId;
}


// =====================================
// SAVE GPS LOCATION FOR CURRENT USER
// =====================================

async function saveTrackingPoint(position) {

    if (!currentSessionId || !currentUserId) {
        console.error("No active tracking session.");
        return;
    }

    const { error } = await supabaseClient
        .from("tracking_points")
        .insert({
            session_id: currentSessionId,
            user_id: currentUserId,
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            accuracy: position.coords.accuracy,
            recorded_at: new Date(
                position.timestamp
            ).toISOString()
        });

    if (error) {
        console.error("GPS save failed:", error.message);
    }
}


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
        <!-- ROUTE PLANNER -->
<div class="route-planner">

    <h2>Plan Your Journey</h2>

<label for="routeStart">Starting Point</label>

<div class="location-search">
    <div id="googleStartAutocomplete"></div>

    <button type="button" id="useCurrentLocation">
        📍 Use Current Location
    </button>
</div>

<label for="routeDestination">Destination</label>

<div class="location-search">
    <div id="googleDestinationAutocomplete"></div>
</div>

    <label for="travelMode">Travel Mode</label>
    <select id="travelMode">
        <option value="driving">Driving</option>
        <option value="cycling">Cycling</option>
        <option value="walking">Walking</option>
    </select>

    <button id="planRoute">
        Find Route
    </button>
    <button id="clearRoute" type="button">
    Clear Route
</button>

    <p id="routeMessage"></p>

    <div id="routeInformation" hidden>
        <p id="plannedDistance"></p>
        <p id="plannedDuration"></p>
        <h3>Navigation Instructions</h3>
    <ol id="routeInstructions"></ol>
    </div>
    <div id="routeAlternatives"></div>

</div>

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
    <h3>Compass Direction</h3>

    <p id="compassValue">Waiting for compass...</p>

    <div id="compassArrow" class="compass-arrow">↑</div>

    <button type="button" id="enableCompass">
        Enable Compass
    </button>
</div>

            <div class="tracking-card">
                <h3>Current Location</h3>
                <p id="locationValue">Not available</p>
            </div>
        </div>
        
<div class="tracking-history">
    <h2>My Tracking History</h2>
    <button id="exportTracking">
    Export My Tracking Data
</button>



    <div id="trackingHistoryList">
        <p>Loading your journeys...</p>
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
    document.getElementById("enableCompass")
    .addEventListener("click", enablePhoneCompass);

    document.getElementById("stopTracking")
        .addEventListener("click", stopGPSTracking);

    document.getElementById("logoutButton")
    .addEventListener("click", async () => {
        const logoutButton = document.getElementById("logoutButton");

        logoutButton.disabled = true;
        logoutButton.textContent = "Saving and logging out...";

        try {
            await stopGPSTracking();

            const { error } = await supabaseClient.auth.signOut();

            if (error) {
                throw error;
            }

            dashboardSection.hidden = true;
            showWelcome();

        } catch (error) {
            console.error("Logout error:", error);
            alert("Logout failed: " + error.message);

            logoutButton.disabled = false;
            logoutButton.textContent = "Logout";
        }
    });

    setTimeout(() => trackingMap.invalidateSize(), 200);

    loadTrackingHistory();
    document.getElementById("exportTracking")
    .addEventListener("click", exportTrackingHistory);
    document.getElementById("planRoute")
    .addEventListener("click", planJourneyRoute);
   setupGoogleAutocomplete();

document.getElementById("useCurrentLocation")
    .addEventListener("click", () => {
        const button = document.getElementById("useCurrentLocation");

        button.disabled = true;
        button.textContent = "Getting location...";

        navigator.geolocation.getCurrentPosition(
            (position) => {
                selectedStartCoordinates = [
                    position.coords.longitude,
                    position.coords.latitude
                ];

                window.startAutocomplete.value = "Current Location";
                window.selectedStartAddress = "Current Location";
                button.disabled = false;
                button.textContent = "📍 Use Current Location";
            },
            (error) => {
                console.error("GPS error:", error);
                alert("Could not get your location. Please allow location permission and try again.");

                button.disabled = false;
                button.textContent = "📍 Use Current Location";
            },
            {
                enableHighAccuracy: true,
                timeout: 20000,
                maximumAge: 0
            }
        );
    });
document.getElementById("clearRoute")
    .addEventListener("click", () => {

        alternativeRouteLayers.forEach(layer => {
            trackingMap.removeLayer(layer);
        });

        alternativeRouteLayers = [];
        selectedRouteIndex = 0;

        if (plannedRouteLine) {
            trackingMap.removeLayer(plannedRouteLine);
            plannedRouteLine = null;
        }

        document.getElementById("routeAlternatives").innerHTML = "";

        document.getElementById("routeInformation").hidden = true;

        document.getElementById("routeMessage").textContent =
            "Planned routes cleared.";

    document.getElementById("routeInstructions").innerHTML = "";

document.getElementById("plannedDistance").textContent = "";

document.getElementById("plannedDuration").textContent = "";

// Remove planned starting marker
if (window.plannedStartMarker) {
    trackingMap.removeLayer(window.plannedStartMarker);
    window.plannedStartMarker = null;
}

// Remove planned destination marker
if (window.plannedEndMarker) {
    trackingMap.removeLayer(window.plannedEndMarker);
    window.plannedEndMarker = null;
}

// Clear Google autocomplete selections
window.startAutocomplete.value = "";
window.destinationAutocomplete.value = "";

window.selectedStartAddress = "";
window.selectedDestinationAddress = "";

selectedStartCoordinates = null;
selectedDestinationCoordinates = null;
    });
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
// Escape user-entered text before displaying it
function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[character]);
}

// Start GPS tracking

async function startGPSTracking() {
    if (!navigator.geolocation) {
        alert("GPS is not supported by this browser.");
        return;
    }

    if (gpsWatchId !== null || currentSessionId !== null) return;

    const status = document.getElementById("trackingStatus");
    const startButton = document.getElementById("startTracking");
    const stopButton = document.getElementById("stopTracking");

    startButton.disabled = true;
    status.textContent = "Checking GPS permission...";

    try {
        const initialPosition = await new Promise((resolve, reject) => {
            navigator.geolocation.getCurrentPosition(
                resolve,
                reject,
                {
                    enableHighAccuracy: true,
                    maximumAge: 0,
                    timeout: 20000
                }
            );
        });

        totalDistanceMeters = 0;
        lastAcceptedPosition = null;
        routeCoordinates = [];
        accumulatedTrackingTime = 0;
        trackingStartTime = null;

        if (durationTimer !== null) {
            clearInterval(durationTimer);
            durationTimer = null;
        }

        if (userMarker) {
            trackingMap.removeLayer(userMarker);
            userMarker = null;
        }

        routeLine.setLatLngs([]);
        updateDistanceDisplay();
        // Clear the previous planned route
if (plannedRouteLine) {
    trackingMap.removeLayer(plannedRouteLine);
    plannedRouteLine = null;
}

        alternativeRouteLayers.forEach(layer => {
    trackingMap.removeLayer(layer);
});

alternativeRouteLayers = [];
selectedRouteIndex = 0;

document.getElementById("routeAlternatives").innerHTML = "";

        document.getElementById("durationValue").textContent = "00:00:00";

        await createTrackingSession();

        trackingStartTime = Date.now();
        status.textContent = "Tracking Active";
        stopButton.disabled = false;

        let isProcessingPosition = false;

        async function processPosition(position) {
            if (isProcessingPosition) return;

            isProcessingPosition = true;

            try {
                const latitude = position.coords.latitude;
                const longitude = position.coords.longitude;
                const accuracy = position.coords.accuracy;

                document.getElementById("accuracyValue").textContent =
                    accuracy.toFixed(1) + " metres";

                document.getElementById("locationValue").textContent =
                    latitude.toFixed(6) + ", " + longitude.toFixed(6);

                if (accuracy > 50) return;

                const currentPosition = [latitude, longitude];

                if (!lastAcceptedPosition) {
                    lastAcceptedPosition = currentPosition;
                    routeCoordinates.push(currentPosition);

                    userMarker = createDirectionMarker(currentPosition)
                        .bindPopup("Your current location");

                    trackingMap.setView(currentPosition, 18);
                    routeLine.setLatLngs(routeCoordinates);

                    await saveTrackingPoint(position);
                    return;
                }

                const distance = calculateDistance(
                    lastAcceptedPosition[0],
                    lastAcceptedPosition[1],
                    latitude,
                    longitude
                );

                if (distance >= 3) {
                    totalDistanceMeters += distance;
                    lastAcceptedPosition = currentPosition;
                    routeCoordinates.push(currentPosition);

                    userMarker.setLatLng(currentPosition);
                    trackingMap.panTo(currentPosition, {
                        animate: true,
                        duration: 0.5
                    });
                    routeLine.setLatLngs(routeCoordinates);

                    updateDistanceDisplay();
                    await saveTrackingPoint(position);
                } else {
                    userMarker.setLatLng(currentPosition);
                    trackingMap.panTo(currentPosition, {
                        animate: true,
                        duration: 0.5
                    });
                }

            } finally {
                isProcessingPosition = false;
            }
        }

        await processPosition(initialPosition);

        gpsWatchId = navigator.geolocation.watchPosition(
            processPosition,
            error => {
                status.textContent = "GPS signal interrupted";
                console.error("GPS error:", error.message);
            },
            {
                enableHighAccuracy: true,
                maximumAge: 0,
                timeout: 20000
            }
        );

        durationTimer = setInterval(() => {
            if (!trackingStartTime) return;

            const seconds = Math.floor(
                (Date.now() - trackingStartTime) / 1000
            );

            const hours = String(Math.floor(seconds / 3600)).padStart(2, "0");
            const minutes = String(Math.floor((seconds % 3600) / 60)).padStart(2, "0");
            const remaining = String(seconds % 60).padStart(2, "0");

            document.getElementById("durationValue").textContent =
                `${hours}:${minutes}:${remaining}`;
        }, 1000);

    } catch (error) {
        startButton.disabled = false;
        stopButton.disabled = true;
        status.textContent = "Tracking Not Started";

        alert("Unable to start tracking: " + error.message);
        console.error(error);
    }
}

// Stop GPS tracking

async function stopGPSTracking() {
    if (gpsWatchId !== null) {
        navigator.geolocation.clearWatch(gpsWatchId);
        gpsWatchId = null;
    }

    if (durationTimer !== null) {
        clearInterval(durationTimer);
        durationTimer = null;
    }

    if (!currentSessionId) return;

    const sessionId = currentSessionId;
    const userId = currentUserId;
    const distance = totalDistanceMeters;
    const duration = trackingStartTime
        ? Math.floor((Date.now() - trackingStartTime) / 1000)
        : Math.floor(accumulatedTrackingTime / 1000);

    trackingStartTime = null;

    const status = document.getElementById("trackingStatus");
    const startButton = document.getElementById("startTracking");
    const stopButton = document.getElementById("stopTracking");

    if (status) status.textContent = "Saving your journey...";

    const enteredName = window.prompt(
        "Give this journey a name (optional):",
        ""
    );

    const journeyName = enteredName === null
        ? null
        : (enteredName.trim() || null);

    try {
        const { error } = await supabaseClient
            .from("tracking_sessions")
            .update({
                ended_at: new Date().toISOString(),
                total_distance_meters: distance,
                duration_seconds: duration,
                journey_name: journeyName
            })
            .eq("id", sessionId)
            .eq("user_id", userId);

        if (error) throw error;

        currentSessionId = null;
        currentUserId = null;
        trackingStartTime = null;
        accumulatedTrackingTime = 0;

        if (status) status.textContent = "Journey saved successfully.";
        if (startButton) startButton.disabled = false;
        if (stopButton) stopButton.disabled = true;

        if (routeCoordinates.length > 1 && trackingMap) {
            trackingMap.fitBounds(routeLine.getBounds(), {
                padding: [20, 20]
            });
        }

        await loadTrackingHistory();

    } catch (error) {
        console.error("Error saving journey:", error);
        if (status) status.textContent = "Could not save journey.";
    }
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

// Display the saved GPS route of a selected journey
async function showSavedRoute(sessionId) {
    if (!trackingMap || !routeLine) {
        alert("The map is not available.");
        return;
    }

    const { data: { user }, error: userError } =
        await supabaseClient.auth.getUser();

    if (userError || !user) {
        alert("Please log in again.");
        return;
    }

    const { data: points, error } = await supabaseClient
        .from("tracking_points")
        .select("latitude, longitude")
        .eq("session_id", sessionId)
        .eq("user_id", user.id)
        .order("recorded_at", { ascending: true });

    if (error || !points || points.length === 0) {
        alert("Could not load this journey's GPS points.");
        return;
    }

    const { data: session, error: sessionError } =
        await supabaseClient
            .from("tracking_sessions")
            .select("start_point_name, end_point_name, total_distance_meters")
            .eq("id", sessionId)
            .eq("user_id", user.id)
            .single();

    if (sessionError) {
        alert("Could not load the journey details.");
        return;
    }

    const coordinates = points.map(point => [
        point.latitude,
        point.longitude
    ]);

    routeLine.setLatLngs(coordinates);

    // Remove previous start and end markers
    if (window.startPointMarker) {
        trackingMap.removeLayer(window.startPointMarker);
    }

    if (window.endPointMarker) {
        trackingMap.removeLayer(window.endPointMarker);
    }

    // Create editable marker
    async function createEditableMarker(position, type, savedName) {
        const isStart = type === "start";
        const defaultName = isStart ? "Starting Point" : "Ending Point";

        const marker = L.marker(position, {
    icon: L.divIcon({
        className: "custom-route-marker",
        html: `
            <div style="
                background-color: ${isStart ? '#16a34a' : '#dc2626'};
                width: 18px;
                height: 18px;
                border: 3px solid white;
                border-radius: 50%;
                box-shadow: 0 2px 6px rgba(0,0,0,0.4);
            "></div>
        `,
        iconSize: [24, 24],
        iconAnchor: [12, 12]
    })
}).addTo(trackingMap);

        marker.bindTooltip(
            escapeHTML(savedName || defaultName),
            { permanent: true, direction: "top" }
        );

        marker.on("click", async () => {
            const newName = window.prompt(
                "Enter a name for this location:",
                savedName || defaultName
            );

            if (newName === null) return;

            const cleanName = newName.trim() || null;

            const column = isStart
                ? "start_point_name"
                : "end_point_name";

            const { error } = await supabaseClient
                .from("tracking_sessions")
                .update({ [column]: cleanName })
                .eq("id", sessionId)
                .eq("user_id", user.id);

            if (error) {
                console.error(error);
                alert("Could not save the marker name.");
                return;
            }

            savedName = cleanName;

            marker.setTooltipContent(
                escapeHTML(savedName || defaultName)
            );
        });

        return marker;
    }

    const firstPoint = coordinates[0];
    const lastPoint = coordinates[coordinates.length - 1];

    window.startPointMarker = await createEditableMarker(
        firstPoint,
        "start",
        session.start_point_name
    );

    window.endPointMarker = await createEditableMarker(
        lastPoint,
        "end",
        session.end_point_name
    );

    // Remove the previous distance label
if (window.distanceLabelMarker) {
    trackingMap.removeLayer(window.distanceLabelMarker);
}

// Format the saved journey distance
const distanceText =
    session.total_distance_meters >= 1000
    ? (session.total_distance_meters / 1000).toFixed(2) + " km"
    : session.total_distance_meters.toFixed(1) + " m";

// Place the distance label near the middle of the route
const middlePoint = coordinates[
    Math.floor(coordinates.length / 2)
];

window.distanceLabelMarker = L.circleMarker(middlePoint, {
    radius: 3,
    opacity: 0,
    fillOpacity: 0
}).addTo(trackingMap);

window.distanceLabelMarker.bindTooltip(
    "Total Distance: " + distanceText,
    {
        permanent: true,
        direction: "top",
        className: "distance-label"
    }
);

    trackingMap.fitBounds(routeLine.getBounds(), {
        padding: [40, 40]
    });
}
// Edit the name of a saved journey
async function editJourneyName(sessionId, currentName) {
    const enteredName = window.prompt(
        "Enter a new journey name (leave blank to remove it):",
        currentName || ""
    );

    if (enteredName === null) return;

    const journeyName = enteredName.trim() || null;

    const { data: { user }, error: userError } =
        await supabaseClient.auth.getUser();

    if (userError || !user) {
        alert("Please log in again.");
        return;
    }

    const { error } = await supabaseClient
        .from("tracking_sessions")
        .update({ journey_name: journeyName })
        .eq("id", sessionId)
        .eq("user_id", user.id);

    if (error) {
        console.error("Error updating journey name:", error);
        alert("Could not update the journey name.");
        return;
    }

    await loadTrackingHistory();
}

async function loadTrackingHistory() {
    const historyContainer =
        document.getElementById("trackingHistoryList");

    if (!historyContainer) return;

    const { data: { user }, error: userError } =
        await supabaseClient.auth.getUser();

    if (userError || !user) {
        historyContainer.textContent = "Please log in again.";
        return;
    }

    const { data, error } = await supabaseClient
        .from("tracking_sessions")
        .select("*")
        .eq("user_id", user.id)
        .order("started_at", { ascending: false });

    if (error) {
        historyContainer.textContent =
            "Unable to load tracking history.";
        console.error(error);
        return;
    }

    if (!data || data.length === 0) {
        historyContainer.textContent =
            "No journeys recorded yet.";
        return;
    }

    historyContainer.innerHTML = data.map(session => {
        const distance =
            session.total_distance_meters >= 1000
            ? (session.total_distance_meters / 1000).toFixed(2) + " km"
            : session.total_distance_meters.toFixed(1) + " m";

        const duration =
            Math.floor(session.duration_seconds / 60) + " minutes";

        const journeyName = escapeHTML(
            session.journey_name || "Unnamed Journey"
        );

        const sessionId = escapeHTML(session.id);

        return `
            <div class="tracking-card">
                <h3>${journeyName}</h3>

                <p>${new Date(session.started_at).toLocaleString()}</p>
                <p>Distance: ${distance}</p>
                <p>Duration: ${duration}</p>
                <p>Status: ${session.ended_at ? "Completed" : "Incomplete"}</p>

                <button class="view-route-btn"
                    data-session-id="${sessionId}">
                    View Route
                </button>

                <button class="edit-name-btn"
                    data-session-id="${sessionId}"
                    data-current-name="${escapeHTML(session.journey_name || "")}">
                    Edit Name
                </button>
            </div>
        `;
    }).join("");

    historyContainer.querySelectorAll(".view-route-btn")
        .forEach(button => {
            button.addEventListener("click", () => {
                showSavedRoute(button.dataset.sessionId);
            });
        });

    historyContainer.querySelectorAll(".edit-name-btn")
        .forEach(button => {
            button.addEventListener("click", () => {
                editJourneyName(
                    button.dataset.sessionId,
                    button.dataset.currentName
                );
            });
        });
}

async function exportTrackingHistory() {
    const { data: { user } } =
        await supabaseClient.auth.getUser();

    if (!user) {
        alert("Please log in first.");
        return;
    }

    const { data, error } = await supabaseClient
        .from("tracking_sessions")
        .select("journey_name, started_at, ended_at, total_distance_meters, duration_seconds")
        .eq("user_id", user.id)
        .order("started_at", { ascending: false });

    if (error) {
        alert("Unable to export tracking data.");
        console.error(error);
        return;
    }

    if (!data || data.length === 0) {
        alert("No tracking history available.");
        return;
    }

    const rows = [
        ["Journey Name", "Date", "Start Time", "End Time",
         "Distance (metres)", "Duration (seconds)"]
    ];

    data.forEach(session => {
        rows.push([
            session.journey_name || "Unnamed Journey",
            new Date(session.started_at).toLocaleDateString(),
            new Date(session.started_at).toLocaleTimeString(),
            session.ended_at
                ? new Date(session.ended_at).toLocaleTimeString()
                : "Incomplete",
            session.total_distance_meters,
            session.duration_seconds
        ]);
    });

    const csvContent = rows.map(row =>
        row.map(value =>
            `"${String(value ?? "").replace(/"/g, '""')}"`
        ).join(",")
    ).join("\n");

    const blob = new Blob(
        ["\uFEFF" + csvContent],
        { type: "text/csv;charset=utf-8;" }
    );

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");
    link.href = url;
    link.download = "my-tracking-history.csv";
    link.click();

    URL.revokeObjectURL(url);
}
// =====================================
// PHONE COMPASS FUNCTIONALITY
// =====================================

let compassEnabled = false;

function handleCompass(event) {

    let heading = null;

    // iPhone compass
    if (typeof event.webkitCompassHeading === "number") {
        heading = event.webkitCompassHeading;
    }

    // Android compass
    else if (typeof event.alpha === "number") {
        heading = (360 - event.alpha) % 360;
    }

    if (heading === null) return;

    heading = Math.round((heading + 360) % 360);
    userDirection = heading;

const mapArrow = document.getElementById("mapDirectionArrow");

if (mapArrow) {
    mapArrow.style.transform = `rotate(${heading}deg)`;
}

    const directions = [
        "N", "NE", "E", "SE",
        "S", "SW", "W", "NW"
    ];

    const direction =
        directions[Math.round(heading / 45) % 8];

    const compassValue =
        document.getElementById("compassValue");

    const compassArrow =
        document.getElementById("compassArrow");

    if (compassValue) {
        compassValue.textContent =
            `${direction} (${heading}°)`;
    }

    if (compassArrow) {
        compassArrow.style.transform =
            `rotate(${heading}deg)`;
    }
}

async function enablePhoneCompass() {

    if (compassEnabled) return;

    try {

        if (
            typeof DeviceOrientationEvent !== "undefined" &&
            typeof DeviceOrientationEvent.requestPermission === "function"
        ) {
            const permission =
                await DeviceOrientationEvent.requestPermission();

            if (permission !== "granted") {
                alert("Compass permission was denied.");
                return;
            }
        }

        if (!("DeviceOrientationEvent" in window)) {
            alert("Your browser does not support compass sensors.");
            return;
        }

        window.addEventListener(
    "deviceorientationabsolute",
    handleCompass,
    true
);

window.addEventListener(
    "deviceorientation",
    handleCompass,
    true
);

        compassEnabled = true;

        document.getElementById("enableCompass").textContent =
            "Compass Enabled";

    } catch (error) {

        console.error("Compass error:", error);
        alert("Unable to activate the compass.");

    }
}
// Create a directional GPS marker
function createDirectionMarker(position) {

    const arrowIcon = L.divIcon({
        className: "direction-marker",
        html: `
            <div id="mapDirectionArrow"
                 style="
                    font-size: 36px;
                    color: #2563eb;
                    text-shadow: 0 0 4px white;
                    transform: rotate(${userDirection}deg);
                    transform-origin: center;
                 ">
                ▲
            </div>
        `,
        iconSize: [40, 40],
        iconAnchor: [20, 20]
    });

    return L.marker(position, {
        icon: arrowIcon
    }).addTo(trackingMap);
}

let plannedRouteLine = null;

async function searchRouteLocation(query) {
    const { data, error } = await supabaseClient.functions.invoke(
        "route-planner",
        {
            body: {
                action: "geocode",
                query: query
            }
        }
    );

    if (error) throw error;
    if (data.error) throw new Error(data.error);

    if (!data.suggestions || data.suggestions.length === 0) {
        throw new Error("Location not found. Please select a suggested address.");
    }

    return data.suggestions[0].coordinates;
}

async function planJourneyRoute() {
    const startText = window.selectedStartAddress || "";
const endText = window.selectedDestinationAddress || "";
    const mode = document.getElementById("travelMode").value;

    const message = document.getElementById("routeMessage");
    const button = document.getElementById("planRoute");
    const information = document.getElementById("routeInformation");

    if (!endText) {
        message.textContent = "Please enter a destination.";
        return;
    }

    button.disabled = true;
    message.textContent = "Finding your route...";
    information.hidden = true;

    try {
        let startCoordinates;

if (selectedStartCoordinates) {
    startCoordinates = selectedStartCoordinates;
} else if (startText) {
    startCoordinates = await searchRouteLocation(startText);
} else {
    const position = await new Promise((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(
            resolve,
            reject,
            {
                enableHighAccuracy: true,
                timeout: 20000
            }
        );
    });

    startCoordinates = [
        position.coords.longitude,
        position.coords.latitude
    ];
}

const endCoordinates = selectedDestinationCoordinates ||
    await searchRouteLocation(endText);

        const { data, error } = await supabaseClient.functions.invoke(
            "route-planner",
            {
                body: {
                    action: "route",
                    start: startCoordinates,
                    end: endCoordinates,
                    mode: mode
                }
            }
        );

        if (error) throw error;
        if (data.error) throw new Error(data.error);
// Remove previous route layers
alternativeRouteLayers.forEach(layer => {
    trackingMap.removeLayer(layer);
});

alternativeRouteLayers = [];

if (plannedRouteLine) {
    trackingMap.removeLayer(plannedRouteLine);
    plannedRouteLine = null;
}

// Display all available alternatives
if (!data.routes || data.routes.length === 0) {
    throw new Error("No alternative routes found.");
}

displayAlternativeRoutes(data.routes);
displayRouteInstructions(
    data.routes[0].instructions
);
// Remove previous pickup and destination markers
if (window.plannedStartMarker) {
    trackingMap.removeLayer(window.plannedStartMarker);
}

if (window.plannedEndMarker) {
    trackingMap.removeLayer(window.plannedEndMarker);
}

// Convert coordinates to Leaflet format: [latitude, longitude]
const startPosition = [
    startCoordinates[1],
    startCoordinates[0]
];

const endPosition = [
    endCoordinates[1],
    endCoordinates[0]
];

// Green starting marker
window.plannedStartMarker = L.marker(startPosition, {
    icon: L.divIcon({
        className: "planned-start-marker",
        html: '<div style="background:#16a34a;width:18px;height:18px;border:3px solid white;border-radius:50%;box-shadow:0 2px 6px #000;"></div>',
        iconSize: [24, 24],
        iconAnchor: [12, 12]
    })
}).addTo(trackingMap).bindTooltip("Starting Point", {
    permanent: true,
    direction: "top"
});

// Red destination marker
window.plannedEndMarker = L.marker(endPosition, {
    icon: L.divIcon({
        className: "planned-end-marker",
        html: '<div style="background:#dc2626;width:18px;height:18px;border:3px solid white;border-radius:50%;box-shadow:0 2px 6px #000;"></div>',
        iconSize: [24, 24],
        iconAnchor: [12, 12]
    })
}).addTo(trackingMap).bindTooltip("Destination", {
    permanent: true,
    direction: "top"
});

// Select the first route by default
selectedRouteIndex = 0;

        if (alternativeRouteLayers.length > 0) {
    trackingMap.fitBounds(
        alternativeRouteLayers[0].getBounds(),
        { padding: [30, 30] }
    );
}

        const selectedRoute = data.routes[selectedRouteIndex];

const distanceKm =
    (selectedRoute.distance / 1000).toFixed(2);

const durationMinutes =
    Math.round(selectedRoute.duration / 60);

        document.getElementById("plannedDistance").textContent =
            "Distance: " + distanceKm + " km";

        document.getElementById("plannedDuration").textContent =
            "Estimated time: " + durationMinutes + " minutes";

        information.hidden = false;
        message.textContent = "Route found successfully!";

    } catch (error) {
        console.error("Route planning error:", error);
        message.textContent = error.message || "Unable to find route.";
    } finally {
        button.disabled = false;
    }
}

function decodeGooglePolyline(encoded) {
    const coordinates = [];
    let index = 0;
    let lat = 0;
    let lng = 0;

    while (index < encoded.length) {
        let result = 0;
        let shift = 0;
        let byte;

        do {
            byte = encoded.charCodeAt(index++) - 63;
            result |= (byte & 0x1f) << shift;
            shift += 5;
        } while (byte >= 0x20);

        lat += (result & 1) ? ~(result >> 1) : (result >> 1);

        result = 0;
        shift = 0;

        do {
            byte = encoded.charCodeAt(index++) - 63;
            result |= (byte & 0x1f) << shift;
            shift += 5;
        } while (byte >= 0x20);

        lng += (result & 1) ? ~(result >> 1) : (result >> 1);

        coordinates.push([
            lat * 1e-5,
            lng * 1e-5
        ]);
    }

    return coordinates;
}

let alternativeRouteLayers = [];
let selectedRouteIndex = 0;

function displayAlternativeRoutes(routes) {

    alternativeRouteLayers.forEach(layer => {
        trackingMap.removeLayer(layer);
    });

    alternativeRouteLayers = [];

    const container =
        document.getElementById("routeAlternatives");

    container.innerHTML = "";

    routes.forEach((item, index) => {

        const routeStyle = {
    color: index === 0 ? "#f59e0b" : "#64748b",
    weight: index === 0 ? 7 : 5,
    opacity: 0.9
};

const layer = item.encodedPolyline
    ? L.polyline(
        decodeGooglePolyline(item.encodedPolyline),
        routeStyle
      ).addTo(trackingMap)
    : L.geoJSON(item.route, {
        style: routeStyle
      }).addTo(trackingMap);

        alternativeRouteLayers.push(layer);

        const distance = (item.distance / 1000).toFixed(2);
        const minutes = Math.round(item.duration / 60);

        const button = document.createElement("button");

        button.textContent =
            `Route ${index + 1} - ${distance} km - ${minutes} min`;

        button.addEventListener("click", () => {
            displayRouteInstructions(item.instructions);

            selectedRouteIndex = index;

            alternativeRouteLayers.forEach((route, i) => {
                route.setStyle({
                    color: i === index ? "#f59e0b" : "#64748b",
                    weight: i === index ? 7 : 5
                });
            });

            document.getElementById("plannedDistance").textContent =
                "Distance: " + distance + " km";

            document.getElementById("plannedDuration").textContent =
                "Estimated time: " + minutes + " minutes";
            displayRouteInstructions(item.instructions);
        });

        container.appendChild(button);
    });

    if (routes.length > 0) {
        trackingMap.fitBounds(
            alternativeRouteLayers[0].getBounds(),
            { padding: [30, 30] }
        );
    }
}

function displayRouteInstructions(instructions) {

    const container =
        document.getElementById("routeInstructions");

    container.innerHTML = "";

    if (!instructions || instructions.length === 0) {
        container.innerHTML =
            "<li>No navigation instructions available.</li>";
        return;
    }

    instructions.forEach(step => {

        const item = document.createElement("li");

        const distance =
            step.distance >= 1000
            ? (step.distance / 1000).toFixed(2) + " km"
            : Math.round(step.distance) + " m";

        item.textContent =
            step.instruction + " (" + distance + ")";

        container.appendChild(item);
    });
}
// =====================================
// ADDRESS AUTOCOMPLETE
// =====================================

let selectedStartCoordinates = null;
let selectedDestinationCoordinates = null;

let searchTimers = {};

function setupLocationAutocomplete(inputId, suggestionsId, type) {

    const input = document.getElementById(inputId);
    const suggestions = document.getElementById(suggestionsId);

    if (!input || !suggestions) return;

    input.addEventListener("input", () => {

        const query = input.value.trim();

        if (type === "start") {
            selectedStartCoordinates = null;
        } else {
            selectedDestinationCoordinates = null;
        }

        clearTimeout(searchTimers[type]);

        suggestions.innerHTML = "";
        suggestions.style.display = "none";

        if (query.length < 3) return;

        searchTimers[type] = setTimeout(async () => {

            try {
                const { data, error } =
                    await supabaseClient.functions.invoke(
                        "route-planner",
                        {
                            body: {
                                action: "geocode",
                                query: query
                            }
                        }
                    );

                if (error) throw error;

                if (input.value.trim() !== query) return;

                if (!data.suggestions || data.suggestions.length === 0) {
                    suggestions.innerHTML =
                        '<div class="suggestion-item">No locations found</div>';
                    suggestions.style.display = "block";
                    return;
                }

                data.suggestions.forEach(place => {

                    const item = document.createElement("div");

                    item.className = "suggestion-item";
                    item.textContent = place.label;

                    item.addEventListener("click", () => {

                        input.value = place.label;

                        if (type === "start") {
                            selectedStartCoordinates = place.coordinates;
                        } else {
                            selectedDestinationCoordinates = place.coordinates;
                        }

                        suggestions.innerHTML = "";
                        suggestions.style.display = "none";
                    });

                    suggestions.appendChild(item);
                });

                suggestions.style.display = "block";

            } catch (error) {
                console.error("Address search error:", error);
            }

        }, 400);
    });
}
// =====================================
// GOOGLE PLACES AUTOCOMPLETE
// =====================================

async function setupGoogleAutocomplete() {

    const { PlaceAutocompleteElement } =
        await google.maps.importLibrary("places");

    // Starting point autocomplete
    const startAutocomplete = new PlaceAutocompleteElement();
    window.startAutocomplete = startAutocomplete;

    startAutocomplete.placeholder = "Enter starting point";
    startAutocomplete.addEventListener("input", () => {
    selectedStartCoordinates = null;
    window.selectedStartAddress = "";
});

    document.getElementById("googleStartAutocomplete")
        .appendChild(startAutocomplete);

    startAutocomplete.addEventListener("gmp-select", async (event) => {

        try {
            const place = event.placePrediction.toPlace();

            await place.fetchFields({
                fields: ["displayName", "formattedAddress", "location"]
            });

            selectedStartCoordinates = [
                place.location.lng(),
                place.location.lat()
            ];
            window.selectedStartAddress =
                 place.formattedAddress || place.displayName;

            startAutocomplete.value = place.formattedAddress ||
                place.displayName;

            console.log("Starting point selected:", place.formattedAddress);

        } catch (error) {
            console.error("Starting location error:", error);
        }
    });


    // Destination autocomplete
    const destinationAutocomplete = new PlaceAutocompleteElement();
    window.destinationAutocomplete = destinationAutocomplete;

    destinationAutocomplete.placeholder = "Where do you want to go?";
    destinationAutocomplete.addEventListener("input", () => {
    selectedDestinationCoordinates = null;
    window.selectedDestinationAddress = "";
});

    document.getElementById("googleDestinationAutocomplete")
        .appendChild(destinationAutocomplete);

    destinationAutocomplete.addEventListener("gmp-select", async (event) => {

        try {
            const place = event.placePrediction.toPlace();

            await place.fetchFields({
                fields: ["displayName", "formattedAddress", "location"]
            });

            selectedDestinationCoordinates = [
                place.location.lng(),
                place.location.lat()
            ];
            window.selectedDestinationAddress =
                 place.formattedAddress || place.displayName;

            destinationAutocomplete.value = place.formattedAddress ||
                place.displayName;

            console.log("Destination selected:", place.formattedAddress);

        } catch (error) {
            console.error("Destination location error:", error);
        }
    });
}
