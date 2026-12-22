
// =====================================
// SELF TRACKING - INITIAL JAVASCRIPT
// =====================================

const authSection = document.getElementById("authSection");
const dashboardSection = document.getElementById("dashboardSection");

const loginButton = document.getElementById("showLogin");
const signupButton = document.getElementById("showSignup");

// Login form
function showLoginForm() {
    authSection.innerHTML = `
        <h2>Login</h2>

        <form id="loginForm">
            <input
                type="email"
                id="loginEmail"
                placeholder="Email address"
                required
            >

            <input
                type="password"
                id="loginPassword"
                placeholder="Password"
                required
            >

            <button type="submit">Login</button>
            <button type="button" id="backButton">Back</button>
        </form>

        <p id="authMessage"></p>
    `;

    document.getElementById("backButton")
        .addEventListener("click", showWelcome);

    document.getElementById("loginForm")
        .addEventListener("submit", function(event) {
            event.preventDefault();
            document.getElementById("authMessage").textContent =
                "Authentication will be connected in the next step.";
        });
}

// Signup form
function showSignupForm() {
    authSection.innerHTML = `
        <h2>Create Account</h2>

        <form id="signupForm">
            <input
                type="email"
                id="signupEmail"
                placeholder="Email address"
                required
            >

            <input
                type="password"
                id="signupPassword"
                placeholder="Create password"
                minlength="8"
                required
            >

            <button type="submit">Create Account</button>
            <button type="button" id="backButton">Back</button>
        </form>

        <p id="authMessage"></p>
    `;

    document.getElementById("backButton")
        .addEventListener("click", showWelcome);

    document.getElementById("signupForm")
        .addEventListener("submit", function(event) {
            event.preventDefault();
            document.getElementById("authMessage").textContent =
                "Account registration will be connected in the next step.";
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
