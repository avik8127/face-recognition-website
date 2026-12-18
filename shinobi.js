
import {
    FilesetResolver,
    HandLandmarker
} from "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/vision_bundle.mjs";

// --------------------------------------------------
// SHINOBI MODE ELEMENTS
// --------------------------------------------------

const video = document.getElementById("shinobiVideo");
const canvas = document.getElementById("shinobiCanvas");
const ctx = canvas.getContext("2d");

const startButton = document.getElementById("shinobiStartButton");
const stopButton = document.getElementById("shinobiStopButton");
const statusText = document.getElementById("shinobiStatus");
const message = document.getElementById("shinobiMessage");

// --------------------------------------------------
// MEDIAPIPE SETTINGS
// --------------------------------------------------

const WASM_URL =
    "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/wasm";

const MODEL_URL =
    "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";

let handLandmarker = null;
let cameraStream = null;
let animationFrame = null;
let lastVideoTime = -1;

let isRunning = false;
// Tracks when the Chakra formation begins
let chakraGestureStartTime = null;

// --------------------------------------------------
// INITIALIZE HAND TRACKER
// --------------------------------------------------

async function initializeHandTracker() {

    if (handLandmarker) {
        return;
    }

    statusText.textContent = "Loading hand tracking model...";

    const vision = await FilesetResolver.forVisionTasks(WASM_URL);

    handLandmarker = await HandLandmarker.createFromOptions(
        vision,
        {
            baseOptions: {
                modelAssetPath: MODEL_URL
            },

            runningMode: "VIDEO",
            numHands: 2,

            minHandDetectionConfidence: 0.6,
            minHandPresenceConfidence: 0.6,
            minTrackingConfidence: 0.6
        }
    );

}

// --------------------------------------------------
// START CAMERA
// --------------------------------------------------

async function startShinobiMode() {

    if (isRunning) return;

    try {

        startButton.disabled = true;

        statusText.textContent = "Requesting camera permission...";

        cameraStream = await navigator.mediaDevices.getUserMedia({
            audio: false,

            video: {
                facingMode: "user",
                width: { ideal: 1280 },
                height: { ideal: 720 }
            }
        });

        video.srcObject = cameraStream;

        await video.play();

        await initializeHandTracker();

        isRunning = true;

        startButton.disabled = true;
        stopButton.disabled = false;

        message.style.display = "none";

        statusText.textContent = "Shinobi Mode active. Show your hands!";

        lastVideoTime = -1;

        renderLoop();

    } catch (error) {

        console.error("Shinobi Mode error:", error);

        stopShinobiMode();

        statusText.textContent =
            "Unable to start. Check camera permission and try again.";

        message.style.display = "flex";
        message.textContent = "Camera unavailable";

    }

}

// --------------------------------------------------
// DRAW HAND LANDMARKS
// --------------------------------------------------

function drawHandLandmarks(landmarks) {

    const width = canvas.width;
    const height = canvas.height;

    const connections = HandLandmarker.HAND_CONNECTIONS;

    // Draw connecting lines

    ctx.lineWidth = Math.max(2, width * 0.003);
    ctx.strokeStyle = "#38bdf8";

    for (const connection of connections) {

        const start = landmarks[connection.start];
        const end = landmarks[connection.end];

        ctx.beginPath();

        ctx.moveTo(
            start.x * width,
            start.y * height
        );

        ctx.lineTo(
            end.x * width,
            end.y * height
        );

        ctx.stroke();

    }

    // Draw landmark points

    for (const point of landmarks) {

        ctx.beginPath();

        ctx.arc(
            point.x * width,
            point.y * height,
            Math.max(3, width * 0.004),
            0,
            Math.PI * 2
        );

        ctx.fillStyle = "#ffffff";
        ctx.fill();

        ctx.strokeStyle = "#2563eb";
        ctx.lineWidth = 2;
        ctx.stroke();

    }

}


// --------------------------------------------------
// RASENGAN EFFECT - ABOVE PALM
// --------------------------------------------------

function drawRasengan(x, y, size, time) {

    ctx.save();
    ctx.translate(x, y);

    const radius = size * 0.48;

    // Outer blue glow
    const glow = ctx.createRadialGradient(
        0, 0, radius * 0.1,
        0, 0, radius * 1.5
    );

    glow.addColorStop(0, "rgba(80,220,255,0.65)");
    glow.addColorStop(0.5, "rgba(0,130,255,0.25)");
    glow.addColorStop(1, "rgba(0,80,255,0)");

    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 1.5, 0, Math.PI * 2);
    ctx.fill();

    // Energy sphere
    const sphere = ctx.createRadialGradient(
        -radius * 0.3,
        -radius * 0.3,
        radius * 0.05,
        0, 0, radius
    );

    sphere.addColorStop(0, "#ffffff");
    sphere.addColorStop(0.25, "#9beaff");
    sphere.addColorStop(0.65, "#168cff");
    sphere.addColorStop(1, "#062b9e");

    ctx.fillStyle = sphere;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();

    // Rotating energy streams
    ctx.save();
    ctx.globalCompositeOperation = "lighter";

    for (let i = 0; i < 5; i++) {

        const angle = time * 3 + i * Math.PI * 2 / 5;

        ctx.save();
        ctx.rotate(angle);

        ctx.strokeStyle = "rgba(180,245,255,0.9)";
        ctx.lineWidth = Math.max(2, size * 0.035);

        ctx.beginPath();
        ctx.ellipse(
            0, 0,
            radius * 0.85,
            radius * 0.28,
            0, 0.2, Math.PI * 1.8
        );
        ctx.stroke();

        ctx.restore();
    }

    ctx.restore();
    ctx.restore();

}

// --------------------------------------------------
// SUDARSHAN CHAKRA - ABOVE INDEX FINGERTIP
// --------------------------------------------------


function drawCosmicGathering(x, y, size, time, elapsed) {

    ctx.save();
    ctx.translate(x, y);

    const progress = Math.min(elapsed / 3.5, 1);
    const radius = size * (0.45 + progress * 0.35);

    ctx.globalCompositeOperation = "lighter";

    // 1. Cosmic atmosphere
    const atmosphere = ctx.createRadialGradient(
        0, 0, radius * 0.05,
        0, 0, radius * 1.8
    );

    atmosphere.addColorStop(0, "rgba(160,110,255,0.35)");
    atmosphere.addColorStop(0.35, "rgba(70,90,220,0.22)");
    atmosphere.addColorStop(0.7, "rgba(30,40,130,0.12)");
    atmosphere.addColorStop(1, "rgba(0,0,0,0)");

    ctx.fillStyle = atmosphere;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 1.8, 0, Math.PI * 2);
    ctx.fill();

    // 2. Rotating cosmic rings
    for (let ring = 0; ring < 3; ring++) {

        ctx.save();

        ctx.rotate(time * (0.35 + ring * 0.18) + ring * 1.5);

        ctx.scale(1, 0.42 + ring * 0.12);

        ctx.beginPath();

        ctx.ellipse(
            0, 0,
            radius * (0.75 + ring * 0.28),
            radius * (0.75 + ring * 0.28),
            0, 0, Math.PI * 2
        );

        ctx.strokeStyle = [
            "rgba(130,170,255,0.55)",
            "rgba(190,130,255,0.45)",
            "rgba(255,210,130,0.35)"
        ][ring];

        ctx.lineWidth = Math.max(1, size * 0.012);
        ctx.stroke();

        ctx.restore();
    }

    // 3. Spiral galaxy energy
    for (let arm = 0; arm < 4; arm++) {

        ctx.beginPath();

        for (let i = 0; i <= 80; i++) {

            const p = i / 80;

            const angle =
                p * Math.PI * 4 +
                time * 0.8 +
                arm * Math.PI / 2;

            const r = radius * (0.08 + p * 0.85);

            const px = Math.cos(angle) * r;
            const py = Math.sin(angle) * r * 0.48;

            if (i === 0) {
                ctx.moveTo(px, py);
            } else {
                ctx.lineTo(px, py);
            }

        }

        ctx.strokeStyle = "rgba(175,195,255,0.65)";
        ctx.lineWidth = Math.max(1, size * 0.012);
        ctx.stroke();
    }

    // 4. Cosmic stars and particles
    for (let i = 0; i < 65; i++) {

        const seed = i * 12.9898;

        const angle =
            time * (0.4 + (i % 5) * 0.12) +
            seed;

        const orbit =
            radius * (0.35 + (i % 11) / 14);

        const px = Math.cos(angle) * orbit;
        const py = Math.sin(angle) * orbit * 0.48;

        const inward = 1 - progress * 0.55;

        const starSize =
            Math.max(1, size * 0.008) *
            (0.7 + 0.3 * Math.sin(time * 4 + i));

        ctx.fillStyle =
            i % 4 === 0
                ? "rgba(255,225,160,0.95)"
                : "rgba(190,210,255,0.9)";

        ctx.beginPath();

        ctx.arc(
            px * inward,
            py * inward,
            starSize,
            0,
            Math.PI * 2
        );

        ctx.fill();
    }

    // 5. Bright cosmic centre
    const core = ctx.createRadialGradient(
        0, 0, 0,
        0, 0, radius * 0.35
    );

    core.addColorStop(0, "rgba(255,255,255,0.9)");
    core.addColorStop(0.25, "rgba(170,190,255,0.6)");
    core.addColorStop(1, "rgba(100,80,255,0)");

    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.35, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
}


function isFingerExtended(landmarks, tipIndex, pipIndex) {

    const wrist = landmarks[0];
    const tip = landmarks[tipIndex];
    const pip = landmarks[pipIndex];

    const tipDistance = Math.hypot(
        tip.x - wrist.x,
        tip.y - wrist.y
    );

    const pipDistance = Math.hypot(
        pip.x - wrist.x,
        pip.y - wrist.y
    );

    return tipDistance > pipDistance * 1.15;
}

function detectShinobiGesture(landmarks) {

    const index = isFingerExtended(landmarks, 8, 6);
    const middle = isFingerExtended(landmarks, 12, 10);
    const ring = isFingerExtended(landmarks, 16, 14);
    const pinky = isFingerExtended(landmarks, 20, 18);

    const openPalm = index && middle && ring && pinky;

    const indexOnly = index && !middle && !ring && !pinky;

    if (openPalm) return "rasengan";

    if (indexOnly) return "chakra";

    return "none";
}


// --------------------------------------------------
// CAMERA + HAND TRACKING LOOP
// --------------------------------------------------

function renderLoop() {

    if (!isRunning) return;

    if (
        video.readyState >= 2 &&
        video.currentTime !== lastVideoTime
    ) {

        lastVideoTime = video.currentTime;

        // Match canvas to original video resolution

        if (
            canvas.width !== video.videoWidth ||
            canvas.height !== video.videoHeight
        ) {

            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;

        }

        ctx.clearRect(
            0,
            0,
            canvas.width,
            canvas.height
        );

        const results = handLandmarker.detectForVideo(
            video,
            performance.now()
        );

        const detectedHands = results.landmarks || [];
        if (detectedHands.length === 0) {
    chakraGestureStartTime = null;
}

        // Draw every detected hand

        for (const landmarks of detectedHands) {

           
           

const gesture = detectShinobiGesture(landmarks);

const time = performance.now() / 1000;

// Estimate hand size
const handSize = Math.hypot(
    (landmarks[9].x - landmarks[0].x) * canvas.width,
    (landmarks[9].y - landmarks[0].y) * canvas.height
);

// Palm centre
const palmPoints = [0, 5, 9, 13, 17];

let palmX = 0;
let palmY = 0;

for (const index of palmPoints) {
    palmX += landmarks[index].x;
    palmY += landmarks[index].y;
}

palmX = (palmX / palmPoints.length) * canvas.width;
palmY = (palmY / palmPoints.length) * canvas.height;

// Only open palm activates Rasengan
if (gesture === "rasengan") {

    drawRasengan(
        palmX,
        palmY,
        handSize * 0.9,
        time
    );

}

// Only raised index finger activates Chakra
else if (gesture === "chakra") {

    const tip = landmarks[8];
    const pip = landmarks[6];

    const dx = tip.x - pip.x;
    const dy = tip.y - pip.y;

    const length = Math.hypot(dx, dy) || 1;

    // Position slightly beyond the fingertip
    const chakraX =
        tip.x * canvas.width +
        (dx / length) * handSize * 0.18;

    const chakraY =
        tip.y * canvas.height +
        (dy / length) * handSize * 0.18;

    if (chakraGestureStartTime === null) {
    chakraGestureStartTime = time;
}

const elapsed = time - chakraGestureStartTime;

drawCosmicGathering(
    chakraX,
    chakraY,
    handSize * 0.65,
    time,
    elapsed
);

}

else {
    chakraGestureStartTime = null;
}

        }

        if (detectedHands.length > 0) {

            statusText.textContent =
                detectedHands.length +
                (detectedHands.length === 1
                    ? " hand detected"
                    : " hands detected");

        } else {

            statusText.textContent = "Show your hands to the camera.";

        }

    }

   

    animationFrame = requestAnimationFrame(renderLoop);

}

// --------------------------------------------------
// STOP CAMERA
// --------------------------------------------------

function stopShinobiMode() {

    isRunning = false;

    if (animationFrame !== null) {

        cancelAnimationFrame(animationFrame);
        animationFrame = null;

    }

    if (cameraStream) {

        cameraStream.getTracks().forEach(track => track.stop());
        cameraStream = null;

    }

    video.pause();
    video.srcObject = null;

    ctx.clearRect(
        0,
        0,
        canvas.width,
        canvas.height
    );

    startButton.disabled = false;
    stopButton.disabled = true;

    message.style.display = "flex";
    message.textContent = "Camera is currently off";

    statusText.textContent = "Shinobi Mode stopped.";

    lastVideoTime = -1;

}

// --------------------------------------------------
// BUTTON EVENTS
// --------------------------------------------------

startButton.addEventListener("click", startShinobiMode);

stopButton.addEventListener("click", stopShinobiMode);
