
// =========================================
// MAIN DASHBOARD SIDEBAR NAVIGATION
// =========================================

const menuToggle = document.getElementById("menuToggle");
const menuClose = document.getElementById("menuClose");

const mainSidebar = document.getElementById("mainSidebar");
const sidebarBackdrop = document.getElementById("sidebarBackdrop");

function openSidebar() {

    mainSidebar.classList.add("is-open");
    sidebarBackdrop.classList.add("is-open");

    document.body.classList.add("sidebar-open");

    menuToggle.setAttribute("aria-expanded", "true");
}

function closeSidebar() {

    mainSidebar.classList.remove("is-open");
    sidebarBackdrop.classList.remove("is-open");

    document.body.classList.remove("sidebar-open");

    menuToggle.setAttribute("aria-expanded", "false");
}

// Open menu
menuToggle.addEventListener("click", openSidebar);

// Close using X button
menuClose.addEventListener("click", closeSidebar);

// Close by clicking outside
sidebarBackdrop.addEventListener("click", closeSidebar);

// Close using Escape key
document.addEventListener("keydown", (event) => {

    if (event.key === "Escape") {
        closeSidebar();
    }

});
