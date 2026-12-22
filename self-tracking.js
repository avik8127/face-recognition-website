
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

    document.getElementById("logoutButton")
        .addEventListener("click", async () => {
            await supabaseClient.auth.signOut();
            dashboardSection.hidden = true;
            showWelcome();
        });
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
