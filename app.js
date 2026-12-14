
const video = document.getElementById("video");
const canvas = document.getElementById("overlay");
const context = canvas.getContext("2d");

const startButton = document.getElementById("startButton");
const stopButton = document.getElementById("stopButton");

const statusText = document.getElementById("status");
const cameraMessage = document.getElementById("camera-message");
const results = document.getElementById("results");

let cameraStream = null;
let modelsLoaded = false;
let detectionRunning = false;
let detectionInProgress = false;

let lastDetectedFaces = [];
let missedFrames = 0;

let faceMatcher = null;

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

        console.log("AI models loaded successfully.");

        // Load registered face database
        statusText.textContent = "Loading registered face database...";

        const response = await fetch("./data/face-database.json");

        if (!response.ok) {
            throw new Error("Could not load face-database.json");
        }

        const database = await response.json();

        if (!database.people || database.people.length === 0) {
            throw new Error("Face database is empty.");
        }

        // Group descriptors by person's name
        const groupedFaces = {};

        database.people.forEach(person => {
            if (!groupedFaces[person.name]) {
                groupedFaces[person.name] = [];
            }

            groupedFaces[person.name].push(
                new Float32Array(person.descriptor)
            );
        });

        // Create labelled face descriptors
        const labeledDescriptors = Object.entries(groupedFaces).map(
            ([name, descriptors]) => {
                return new faceapi.LabeledFaceDescriptors(
                    name,
                    descriptors
                );
            }
        );

        // Create face matcher
        faceMatcher = new faceapi.FaceMatcher(
            labeledDescriptors,
            0.55
        );

        modelsLoaded = true;

        startButton.disabled = false;

        statusText.textContent =
            "AI models and face database loaded successfully!";

        console.log(
            "Registered people:",
            Object.keys(groupedFaces)
        );

    } catch (error) {
        console.error("Loading error:", error);

        statusText.textContent =
            "Loading failed: " + error.message;

        startButton.disabled = true;
    }
}

// 2. Start camera
async function startCamera() {
    try {
        if (!modelsLoaded || !faceMatcher) {
            statusText.textContent =
                "Please wait for the AI system to load.";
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
        detectionRunning = true;

        statusText.textContent = "Live face recognition is running.";

        detectFaces();

    } catch (error) {
        console.error("Camera error:", error);

        statusText.textContent =
            "Camera could not start: " + error.message;
    }
}

// 3. Stop camera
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

    results.textContent = "No faces detected.";

    statusText.textContent = "Camera stopped.";
}

// 4. Live face detection and recognition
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

        // Keep previous boxes briefly if detection misses a frame
        if (detections.length > 0) {
            lastDetectedFaces = detections;
            missedFrames = 0;
        } else {
            missedFrames++;
        }

        if (missedFrames > 8) {
            lastDetectedFaces = [];
        }

        const resizedDetections = faceapi.resizeResults(
            lastDetectedFaces,
            displaySize
        );

        canvas.width = displaySize.width;
        canvas.height = displaySize.height;

        context.clearRect(0, 0, canvas.width, canvas.height);

        const recognizedPeople = [];

        resizedDetections.forEach(face => {
            const box = face.detection.box;

            // Compare live face with registered people
            const bestMatch = faceMatcher.findBestMatch(
                face.descriptor
            );

            const personName = bestMatch.label;

            const isKnown = personName !== "unknown";

            recognizedPeople.push(personName);

            // Draw green box for registered people
            // Draw red box for unknown people
            context.strokeStyle = isKnown ? "#00ff00" : "#ff3333";
            context.lineWidth = 3;

            context.strokeRect(
                box.x,
                box.y,
                box.width,
                box.height
            );

            // Display person's name
            context.font = "bold 18px Arial";
            context.fillStyle = isKnown ? "#00ff00" : "#ff3333";

            context.fillText(
                personName,
                box.x,
                Math.max(20, box.y - 8)
            );
        });

        if (recognizedPeople.length > 0) {
            results.innerHTML =
                `<p>Faces detected: ${recognizedPeople.length}</p>` +
                recognizedPeople.map((name, index) =>
                    `<p>Face ${index + 1}: ${name}</p>`
                ).join("");
        } else {
            results.textContent = "No faces detected.";
        }

    } catch (error) {
        console.error("Face recognition error:", error);

    } finally {
        detectionInProgress = false;
    }

    if (detectionRunning) {
        requestAnimationFrame(detectFaces);
    }
}

// 5. Connect buttons
startButton.addEventListener("click", startCamera);
stopButton.addEventListener("click", stopCamera);

// 6. Load models and database
window.addEventListener("load", loadModels);
