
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
