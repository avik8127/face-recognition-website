
const video = document.getElementById("video");
const canvas = document.getElementById("overlay");
const context = canvas.getContext("2d");

const startButton = document.getElementById("startButton");
const stopButton = document.getElementById("stopButton");

const statusText = document.getElementById("status");
const cameraMessage = document.getElementById("camera-message");
const results = document.getElementById("results");

// Supabase connection
const SUPABASE_URL = "https://khenfslgffjazkvffjzw.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImtoZW5mc2xnZmZqYXprdmZmanp3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTcyNzM4MzksImV4cCI6MjExMjg0OTgzOX0.rRcwAJnYl1Ysr5ryzUh5rKHam45RVR77GsY0285DnPI";

const RECOGNITION_URL =
    SUPABASE_URL + "/functions/v1/recognize-face";

const RECOGNITION_INTERVAL = 2500;

// Application state
let cameraStream = null;
let modelsLoaded = false;
let detectionRunning = false;
let detectionInProgress = false;

let lastDetectedFaces = [];
let missedFrames = 0;

// Recognition cache
let recognitionCache = [];
let lastRequestTimes = [];
let requestsInProgress = [];

// 1. Load AI models
async function loadModels() {
    try {
        startButton.disabled = true;

        statusText.textContent = "Loading face detection model...";

        await faceapi.nets.tinyFaceDetector.loadFromUri(
            "./models/tiny_face_detector"
        );

        statusText.textContent = "Loading face landmarks model...";

        await faceapi.nets.faceLandmark68TinyNet.loadFromUri(
            "./models/face_landmark_68_tiny"
        );

        statusText.textContent = "Loading face recognition model...";

        await faceapi.nets.faceRecognitionNet.loadFromUri(
            "./models/face_recognition"
        );

        modelsLoaded = true;
        startButton.disabled = false;

        statusText.textContent =
            "AI models loaded! Ready for face recognition.";

        console.log("AI models loaded successfully.");

    } catch (error) {
        console.error("Model loading error:", error);

        statusText.textContent =
            "Loading failed: " + error.message;

        startButton.disabled = true;
    }
}

// 2. Send face descriptor to Supabase
async function recognizeFace(descriptor, index) {
    const now = Date.now();

    if (
        requestsInProgress[index] ||
        now - (lastRequestTimes[index] || 0) < RECOGNITION_INTERVAL
    ) {
        return;
    }

    lastRequestTimes[index] = now;
    requestsInProgress[index] = true;

    recognitionCache[index] = "Checking...";

    try {
        const response = await fetch(RECOGNITION_URL, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "apikey": SUPABASE_ANON_KEY
            },
            body: JSON.stringify({
                descriptor: Array.from(descriptor)
            })
        });

        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(
                "Supabase error " + response.status + ": " + errorText
            );
        }

        const data = await response.json();

        if (typeof data.name !== "string") {
            throw new Error("Invalid recognition response.");
        }

        recognitionCache[index] = data.name;

        console.log(
            "Face " + (index + 1) + " recognized as:",
            data.name
        );

    } catch (error) {
        console.error("Recognition request failed:", error);

        recognitionCache[index] = "Recognition Error";

        // Allow another attempt after a failed request
        lastRequestTimes[index] = 0;

    } finally {
        requestsInProgress[index] = false;
    }
}

// 3. Start camera
async function startCamera() {
    try {
        if (!modelsLoaded) {
            statusText.textContent =
                "Please wait for the AI models to load.";
            return;
        }

        statusText.textContent = "Starting camera...";

        cameraStream = await navigator.mediaDevices.getUserMedia({
            video: {
                facingMode: "user"
            },
            audio: false
        });

        video.srcObject = cameraStream;

        await video.play();

        cameraMessage.style.display = "none";

        startButton.disabled = true;
        stopButton.disabled = false;

        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;

        lastDetectedFaces = [];
        missedFrames = 0;

        recognitionCache = [];
        lastRequestTimes = [];
        requestsInProgress = [];

        detectionRunning = true;

        statusText.textContent =
            "Live face recognition is running.";

        detectFaces();

    } catch (error) {
        console.error("Camera error:", error);

        statusText.textContent =
            "Camera could not start: " + error.message;
    }
}

// 4. Stop camera
function stopCamera() {
    detectionRunning = false;

    if (cameraStream) {
        cameraStream.getTracks().forEach(track => track.stop());
        cameraStream = null;
    }

    video.srcObject = null;

    context.clearRect(0, 0, canvas.width, canvas.height);

    cameraMessage.style.display = "block";

    startButton.disabled = !modelsLoaded;
    stopButton.disabled = true;

    lastDetectedFaces = [];
    missedFrames = 0;

    recognitionCache = [];
    lastRequestTimes = [];
    requestsInProgress = [];

    results.textContent = "No faces detected.";

    statusText.textContent = "Camera stopped.";
}

// 5. Live face detection and recognition
async function detectFaces() {
    if (!detectionRunning || detectionInProgress) {
        return;
    }

    detectionInProgress = true;

    try {
        if (!detectionRunning || video.readyState !== 4) {
            return;
        }

        const detections = await faceapi
            .detectAllFaces(
                video,
                new faceapi.TinyFaceDetectorOptions({
                    inputSize: 512,
                    scoreThreshold: 0.25
                })
            )
            .withFaceLandmarks(true)
            .withFaceDescriptors();

        if (!detectionRunning) {
            return;
        }

        const displaySize = {
            width: video.videoWidth,
            height: video.videoHeight
        };

        if (!displaySize.width || !displaySize.height) {
            return;
        }

        // Smooth detection between frames
        if (detections.length > 0) {
            lastDetectedFaces = detections;
            missedFrames = 0;
        } else {
            missedFrames++;
        }

        if (missedFrames > 8) {
            lastDetectedFaces = [];

            recognitionCache = [];
            lastRequestTimes = [];
            requestsInProgress = [];
        }

        const resizedDetections = faceapi.resizeResults(
            lastDetectedFaces,
            displaySize
        );

        canvas.width = displaySize.width;
        canvas.height = displaySize.height;

        context.clearRect(0, 0, canvas.width, canvas.height);

        const recognizedPeople = [];

        resizedDetections.forEach((face, index) => {
            const box = face.detection.box;

            // Request recognition from Supabase
            recognizeFace(face.descriptor, index);

            const personName =
                recognitionCache[index] || "Checking...";

            const isKnown =
                personName !== "Unknown" &&
                personName !== "Checking..." &&
                personName !== "Recognition Error";

            const isChecking =
                personName === "Checking...";

            recognizedPeople.push(personName);

            // Draw face box
            context.strokeStyle = isKnown
                ? "#00ff00"
                : isChecking
                    ? "#ffcc00"
                    : "#ff3333";

            context.lineWidth = 3;

            context.strokeRect(
                box.x,
                box.y,
                box.width,
                box.height
            );

            // Display recognition result
            context.font = "bold 18px Arial";

            context.fillStyle = isKnown
                ? "#00ff00"
                : isChecking
                    ? "#ffcc00"
                    : "#ff3333";

            context.fillText(
                personName,
                box.x,
                Math.max(20, box.y - 8)
            );
        });

        if (recognizedPeople.length > 0) {
            results.textContent =
                "Faces detected: " + recognizedPeople.length +
                "\n" +
                recognizedPeople.map(
                    (name, index) =>
                        "Face " + (index + 1) + ": " + name
                ).join("\n");
        } else {
            results.textContent = "No faces detected.";
        }

    } catch (error) {
        console.error("Face detection error:", error);

    } finally {
        detectionInProgress = false;
    }

    if (detectionRunning) {
        requestAnimationFrame(detectFaces);
    }
}

// 6. Connect buttons
startButton.addEventListener("click", startCamera);
stopButton.addEventListener("click", stopCamera);

// 7. Load AI models
window.addEventListener("load", loadModels);
