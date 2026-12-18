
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

function drawChakra(x, y, size, time) {

    ctx.save();
    ctx.translate(x, y);
    // Give the Chakra a horizontal, disc-like perspective
ctx.scale(1, 0.38);

    const radius = size * 5;

    // Golden glow
    const glow = ctx.createRadialGradient(
        0, 0, radius * 0.1,
        0, 0, radius * 1.5
    );

    glow.addColorStop(0, "rgba(255,235,120,0.55)");
    glow.addColorStop(0.6, "rgba(255,150,0,0.2)");
    glow.addColorStop(1, "rgba(255,100,0,0)");

    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 1.5, 0, Math.PI * 2);
    ctx.fill();

    // Rotating outer blades
    ctx.rotate(time * 4);

    for (let i = 0; i < 24; i++) {

        const angle = i * Math.PI * 2 / 24;

        ctx.save();
        ctx.rotate(angle);

        ctx.fillStyle = "#ffbd36";
        ctx.strokeStyle = "#fff2a6";
        ctx.lineWidth = Math.max(1, size * 0.012);

        ctx.beginPath();
        ctx.moveTo(0, -radius * 0.35);
        ctx.lineTo(radius * 0.95, 0);
        ctx.lineTo(0, radius * 0.35);
        ctx.closePath();

        ctx.fill();
        ctx.stroke();

        ctx.restore();
    }

    // Inner rings
    ctx.strokeStyle = "#fff4ad";
    ctx.lineWidth = Math.max(2, size * 0.045);

    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.55, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.3, 0, Math.PI * 2);
    ctx.stroke();

    // Bright centre
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.13, 0, Math.PI * 2);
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

        // Draw every detected hand

        for (const landmarks of detectedHands) {

            drawHandLandmarks(landmarks);
           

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

    drawChakra(
        chakraX,
        chakraY,
        handSize * 0.65,
        time
    );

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
