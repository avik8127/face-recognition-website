
const video = document.getElementById("video");
const canvas = document.getElementById("overlay");
const context = canvas.getContext("2d");

const startButton = document.getElementById("startButton");
const stopButton = document.getElementById("stopButton");
const switchCameraButton = document.getElementById("switchCameraButton");

const statusText = document.getElementById("status");
const cameraMessage = document.getElementById("camera-message");
const results = document.getElementById("results");

// Image upload elements
const imageUploadInput =
    document.getElementById("imageUploadInput");

const analyzeImageButton =
    document.getElementById("analyzeImageButton");

const imagePreview =
    document.getElementById("imagePreview");

const imageOverlay =
    document.getElementById("imageOverlay");

const imageContext = imageOverlay.getContext("2d");

const imageStatus =
    document.getElementById("imageStatus");

const imageResults =
    document.getElementById("imageResults");

const imageFeedback =
    document.getElementById("imageFeedback");

function getTurnstileToken() {
    return window.turnstile
        ? window.turnstile.getResponse()
        : "";
}

// Supabase connection
const SUPABASE_URL = "https://khenfslgffjazkvffjzw.supabase.co";

// KEEP YOUR EXISTING ANON KEY HERE.
// Do not use your service-role key.
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImtoZW5mc2xnZmZqYXprdmZmanp3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTcyNzM4MzksImV4cCI6MjExMjg0OTgzOX0.rRcwAJnYl1Ysr5ryzUh5rKHam45RVR77GsY0285DnPI";

const RECOGNITION_URL =
    SUPABASE_URL + "/functions/v1/recognize-face";

const FEEDBACK_URL =
    SUPABASE_URL + "/functions/v1/submit-feedback";

// Settings
const RECOGNITION_INTERVAL = 2500;
const DETECTION_INTERVAL = 250;
const TRACK_TIMEOUT = 2000;
const MATCH_CONFIRMATIONS = 2;
const MATCH_THRESHOLD_DISTANCE = 0.55;

// Application state
let cameraStream = null;
let modelsLoaded = false;
let detectionRunning = false;
let detectionInProgress = false;

let detectionTimer = null;
let faceTracks = [];
let nextTrackId = 1;

let currentCameraFacingMode = "user";

// Feedback data for uploaded images
let uploadedFaceFeedback = [];

// Load AI models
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
        analyzeImageButton.disabled = !imageUploadInput.files.length;

        statusText.textContent =
            "AI models loaded! Ready for recognition.";

        console.log("AI models loaded successfully.");

    } catch (error) {
        console.error("Model loading error:", error);

        statusText.textContent =
            "Loading failed: " + error.message;

        startButton.disabled = true;
    }
}

// Send descriptor to Supabase
async function recognizeFace(descriptor, track) {
    if (
        track.inFlight ||
        !detectionRunning ||
        Date.now() - track.lastRequestAt < RECOGNITION_INTERVAL
    ) {
        return;
    }

    track.inFlight = true;
    track.lastRequestAt = Date.now();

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
            throw new Error("Supabase error: " + response.status);
        }

        const data = await response.json();

        if (
            !detectionRunning ||
            !faceTracks.includes(track)
        ) {
            return;
        }

        if (typeof data.name !== "string") {
            throw new Error("Invalid recognition response.");
        }

        // Reject results with invalid or unexpectedly distant matches.
        if (
            data.name !== "Unknown" &&
            (
                typeof data.distance !== "number" ||
                !Number.isFinite(data.distance) ||
                data.distance > MATCH_THRESHOLD_DISTANCE
            )
        ) {
            track.candidateName = null;
            track.candidateCount = 0;
            track.displayName = "Checking...";
            return;
        }

        if (data.name === "Unknown") {
            track.candidateName = null;
            track.candidateCount = 0;
            track.displayName = "Unknown";

        } else {
            if (track.candidateName === data.name) {
                track.candidateCount++;
            } else {
                track.candidateName = data.name;
                track.candidateCount = 1;
            }

            if (track.candidateCount >= MATCH_CONFIRMATIONS) {
                track.displayName = data.name;
            } else {
                track.displayName = "Checking...";
            }
        }

        console.log(
            "Track:",
            track.id,
            "Result:",
            data.name,
            "Distance:",
            data.distance
        );

    } catch (error) {
        console.error("Recognition failed:", error);

        if (detectionRunning && faceTracks.includes(track)) {
            track.displayName = "Recognition Error";
            track.candidateName = null;
            track.candidateCount = 0;
            track.lastRequestAt = 0;
        }

    } finally {
        track.inFlight = false;
    }
}

// Match detected faces to existing tracks by position
function updateFaceTracks(detections) {
    const now = Date.now();

    faceTracks = faceTracks.filter(
        track => now - track.lastSeen < TRACK_TIMEOUT
    );

    const usedTracks = new Set();

    return detections.map(face => {
        const box = face.detection.box;

        const centerX = box.x + box.width / 2;
        const centerY = box.y + box.height / 2;

        let bestTrack = null;
        let bestDistance = Infinity;

        for (const track of faceTracks) {
            if (usedTracks.has(track)) continue;

            const distance = Math.hypot(
                centerX - track.centerX,
                centerY - track.centerY
            );

            const allowedDistance = Math.max(
                60,
                Math.max(box.width, box.height) * 0.8
            );

            if (
                distance < allowedDistance &&
                distance < bestDistance
            ) {
                bestDistance = distance;
                bestTrack = track;
            }
        }

        if (!bestTrack) {
            bestTrack = {
                id: nextTrackId++,
                centerX,
                centerY,
                lastSeen: now,
                lastRequestAt: 0,
                inFlight: false,
                candidateName: null,
                candidateCount: 0,
                displayName: "Checking..."
            };

            faceTracks.push(bestTrack);
        }

        usedTracks.add(bestTrack);

        bestTrack.centerX = centerX;
        bestTrack.centerY = centerY;
        bestTrack.lastSeen = now;

        return {
            face,
            track: bestTrack
        };
    });
}

// Start camera
async function startCamera() {
    try {
        if (!modelsLoaded) {
            statusText.textContent =
                "Please wait for AI models to load.";
            return;
        }

        statusText.textContent = "Starting camera...";

        cameraStream = await navigator.mediaDevices.getUserMedia({
            video: {
                facingMode: { ideal: currentCameraFacingMode },
                width: { ideal: 640 },
                height: { ideal: 480 }
            },
            audio: false
        });

        video.srcObject = cameraStream;
        await video.play();

        cameraMessage.style.display = "none";

        startButton.disabled = true;
        stopButton.disabled = false;
        switchCameraButton.disabled = false;

        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;

        faceTracks = [];
        nextTrackId = 1;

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

// Stop camera
function stopCamera() {
    detectionRunning = false;

    if (detectionTimer) {
        clearTimeout(detectionTimer);
        detectionTimer = null;
    }

    if (cameraStream) {
        cameraStream.getTracks().forEach(track => track.stop());
        cameraStream = null;
    }

    video.srcObject = null;

    context.clearRect(0, 0, canvas.width, canvas.height);

    cameraMessage.style.display = "block";

    startButton.disabled = !modelsLoaded;
    stopButton.disabled = true;
    switchCameraButton.disabled = true;

    faceTracks = [];

    results.textContent = "No faces detected.";
    statusText.textContent = "Camera stopped.";
}

// Switch between front and back cameras
async function switchCamera() {
    if (!cameraStream) {
        statusText.textContent = "Start the camera first.";
        return;
    }

    const wasRunning = detectionRunning;

    currentCameraFacingMode =
        currentCameraFacingMode === "user"
            ? "environment"
            : "user";

    stopCamera();

    if (wasRunning) {
        await startCamera();
    }
}

// Handle uploaded image selection
imageUploadInput.addEventListener("change", () => {
    const file = imageUploadInput.files[0];

    if (!file) {
        analyzeImageButton.disabled = true;
        imageStatus.textContent = "No image selected.";
        return;
    }

    if (!file.type.startsWith("image/")) {
        imageStatus.textContent = "Please select a valid image.";
        analyzeImageButton.disabled = true;
        return;
    }

    imagePreview.onload = () => {
        imagePreview.style.display = "block";

        imageOverlay.width = imagePreview.naturalWidth;
        imageOverlay.height = imagePreview.naturalHeight;

        imageContext.clearRect(
            0,
            0,
            imageOverlay.width,
            imageOverlay.height
        );

        analyzeImageButton.disabled = !modelsLoaded;

        imageStatus.textContent = modelsLoaded
            ? "Image loaded. Ready for recognition."
            : "Image loaded. Waiting for AI models...";
    };

    imagePreview.src = URL.createObjectURL(file);

    imageResults.textContent = "No image analyzed yet.";
});


// Recognize a face from an uploaded image
async function recognizeUploadedDescriptor(descriptor, faceNumber) {
    try {
        const response = await fetch(RECOGNITION_URL, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "apikey": SUPABASE_ANON_KEY
            },
            body: JSON.stringify({
                descriptor: Array.from(descriptor),
                face_number: faceNumber

            })
        });

        if (!response.ok) {
            throw new Error("Recognition request failed.");
        }

        const data = await response.json();

        if (!data.name) {
            throw new Error("Invalid recognition response.");
        }

        if (data.name === "Unknown") {
            return "Unknown";
        }

        if (
            typeof data.distance !== "number" ||
            data.distance > MATCH_THRESHOLD_DISTANCE
        ) {
            return "Unknown";
        }

        return data.name;

    } catch (error) {
        console.error("Uploaded image recognition error:", error);
        return "Recognition Error";
    }
}


function cropDetectedFace(image, box) {
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");

    const padding = 20;

    const x = Math.max(0, box.x - padding);
    const y = Math.max(0, box.y - padding);

    const width = Math.min(
        image.naturalWidth - x,
        box.width + padding * 2
    );

    const height = Math.min(
        image.naturalHeight - y,
        box.height + padding * 2
    );

    canvas.width = width;
    canvas.height = height;

    context.drawImage(
        image,
        x, y, width, height,
        0, 0, width, height
    );

    return new Promise((resolve, reject) => {
        canvas.toBlob(blob => {
            if (blob) {
                resolve(blob);
            } else {
                reject(new Error("Could not create face image."));
            }
        }, "image/jpeg", 0.85);
    });
}


// Analyze the uploaded image
async function analyzeUploadedImage() {
    if (!modelsLoaded || !imagePreview.src) {
        imageStatus.textContent = "Please wait for AI models to load.";
        return;
    }

    analyzeImageButton.disabled = true;
    imageStatus.textContent = "Detecting faces...";

    imageContext.clearRect(
        0,
        0,
        imageOverlay.width,
        imageOverlay.height
    );

    imageResults.textContent = "";

    try {
        const detections = await faceapi
            .detectAllFaces(
                imagePreview,
                new faceapi.TinyFaceDetectorOptions({
                    inputSize: 608,
                    scoreThreshold: 0.35
                })
            )
            .withFaceLandmarks(true)
            .withFaceDescriptors();

        if (detections.length === 0) {
            imageStatus.textContent = "No faces detected.";
            imageResults.textContent = "No faces found in this image.";
            return;
        }

        imageStatus.textContent =
            `Found ${detections.length} face(s). Recognizing...`;

        const recognitionResults = [];
        uploadedFaceFeedback = [];

        const feedbackImageId = crypto.randomUUID();

        for (let i = 0; i < detections.length; i++) {
            const detection = detections[i];
            const name = await recognizeUploadedDescriptor(detection.descriptor,i + 1);

            const box = detection.detection.box;

            const color =
                name === "Unknown" ? "#ff3333" :
                name === "Recognition Error" ? "#ff9900" :
                "#00aa00";

            imageContext.strokeStyle = color;
            imageContext.lineWidth = 3;
            imageContext.strokeRect(
                box.x,
                box.y,
                box.width,
                box.height
            );

            imageContext.font = "bold 18px Arial";
            imageContext.fillStyle = color;

            imageContext.fillText(
                name,
                box.x,
                Math.max(20, box.y - 8)
            );

            recognitionResults.push(`Face ${i + 1}: ${name}`);
            const faceImageBlob = await cropDetectedFace(
    imagePreview,
    detection.detection.box
);

uploadedFaceFeedback.push({
    faceNumber: i + 1,
    predictedName: name,
    descriptor: Array.from(detection.descriptor),
    imageType: detections.length > 1 ? "group" : "individual",
    imageId: feedbackImageId,
    imageBlob: faceImageBlob
});
        }

        imageResults.innerHTML = recognitionResults
            .map(result => `<p>${result}</p>`)
            .join("");

        displayFaceFeedback();

        imageStatus.textContent = "Recognition completed.";

    } catch (error) {
        console.error("Image analysis error:", error);
        imageStatus.textContent = "Image analysis failed.";
    } finally {
        analyzeImageButton.disabled = false;
    }
}


// Display individual feedback buttons for detected faces
function displayFaceFeedback() {
    imageFeedback.innerHTML = "";

    uploadedFaceFeedback.forEach((face) => {
        const faceCard = document.createElement("div");

        faceCard.style.padding = "12px";
        faceCard.style.marginTop = "10px";
        faceCard.style.border = "1px solid #ddd";
        faceCard.style.borderRadius = "8px";

        const title = document.createElement("p");
        title.textContent =
            `Face ${face.faceNumber}: AI predicted ${face.predictedName}`;

        const likeButton = document.createElement("button");
        likeButton.textContent = "👍 Like";
        likeButton.style.background = "#16a34a";

        const dislikeButton = document.createElement("button");
        dislikeButton.textContent = "👎 Dislike";
        dislikeButton.style.background = "#dc2626";

        likeButton.addEventListener("click", () => {
            handleFaceFeedback(face.faceNumber, "like");
        });

        dislikeButton.addEventListener("click", () => {
            handleFaceFeedback(face.faceNumber, "dislike");
        });

        faceCard.appendChild(title);
        faceCard.appendChild(likeButton);
        faceCard.appendChild(dislikeButton);

        imageFeedback.appendChild(faceCard);
    });
}


function imageBlobToBase64(blob) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();

        reader.onloadend = () => {
            const result = reader.result;

            if (typeof result !== "string") {
                reject(new Error("Image conversion failed."));
                return;
            }

            resolve(result.split(",")[1]);
        };

        reader.onerror = () => {
            reject(new Error("Could not read face image."));

        };

        reader.readAsDataURL(blob);
    });
}


// Submit face feedback to Supabase
async function submitFeedbackToSupabase(face) {
    try {
        const turnstileToken = getTurnstileToken();

        if (!turnstileToken) {
            throw new Error("Please complete the security verification.");
        }

        const response = await fetch(FEEDBACK_URL, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "apikey": SUPABASE_ANON_KEY
            },
           body: JSON.stringify({
    face_number: face.faceNumber,
    predicted_name: face.predictedName,
    correct_name: face.correctName,
    feedback: face.feedback,
    descriptor: face.descriptor,
    image_type: face.imageType,
    image_id: face.imageId,
    image_base64: await imageBlobToBase64(face.imageBlob),
    turnstile_token: turnstileToken
})
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.error || "Feedback submission failed.");
        }

        return true;

    } catch (error) {
        console.error("Feedback submission error:", error);
        alert(error.message);
        return false;

    } finally {
        if (window.turnstile) {
            window.turnstile.reset();
        }
    }
}


// Handle Like and Dislike clicks

function handleFaceFeedback(faceNumber, feedback) {
    const face = uploadedFaceFeedback.find(
        item => item.faceNumber === faceNumber
    );

    if (!face) return;

    if (feedback === "like") {
        face.correctName = face.predictedName;
        face.feedback = "like";

        alert(`Face ${faceNumber} marked as correct.`);
        return;
    }

    const faceCard = imageFeedback.children[faceNumber - 1];

    if (!faceCard) return;

    // Remove any previous correction form
    const oldForm = faceCard.querySelector(".correction-form");
    if (oldForm) oldForm.remove();

    const form = document.createElement("div");
    form.className = "correction-form";
    form.style.marginTop = "15px";

    const label = document.createElement("p");
    label.textContent = "Select the correct identity:";

    const select = document.createElement("select");
    select.style.padding = "10px";
    select.style.width = "100%";

    const names = [
        "Avik",
        "Simu",
        "Rito",
        "Paushani",
        "Ankana",
        "Adrija",
        "Deepta",
        "Unknown / Not registered",
        "Other"
    ];

    names.forEach(name => {
        const option = document.createElement("option");
        option.value = name;
        option.textContent = name;
        select.appendChild(option);
    });

    const customInput = document.createElement("input");
    customInput.type = "text";
    customInput.placeholder = "Enter person's name";
    customInput.style.display = "none";
    customInput.style.width = "100%";
    customInput.style.padding = "10px";
    customInput.style.marginTop = "10px";

    select.addEventListener("change", () => {
        customInput.style.display =
            select.value === "Other" ? "block" : "none";
    });

    const confirmButton = document.createElement("button");
    confirmButton.textContent = "Confirm correction";
    confirmButton.style.background = "#2563eb";
    confirmButton.style.marginTop = "10px";

    confirmButton.addEventListener("click", async () => {
        let correctName = select.value;

        if (correctName === "Other") {
            correctName = customInput.value.trim();

            if (!correctName) {
                alert("Please enter a person's name.");
                return;
            }
        }

        if (correctName === "Unknown / Not registered") {
            correctName = "Unknown";
        }

        face.correctName = correctName;
face.feedback = "dislike";

const submitted = await submitFeedbackToSupabase(face);

if (submitted) {
    alert(`Feedback submitted successfully for Face ${faceNumber}.`);

    form.remove();

    console.log("Feedback submitted:", face);
}
    });

    form.appendChild(label);
    form.appendChild(select);
    form.appendChild(customInput);
    form.appendChild(confirmButton);

    faceCard.appendChild(form);
}



// Live face detection and recognition
async function detectFaces() {
    if (!detectionRunning || detectionInProgress) {
        return;
    }

    detectionInProgress = true;

    try {
        if (video.readyState !== 4) return;

        const detections = await faceapi
            .detectAllFaces(
                video,
                new faceapi.TinyFaceDetectorOptions({
                    inputSize: 320,
                    scoreThreshold: 0.35
                })
            )
            .withFaceLandmarks(true)
            .withFaceDescriptors();

        if (!detectionRunning) return;

        const displaySize = {
            width: video.videoWidth,
            height: video.videoHeight
        };

        if (!displaySize.width || !displaySize.height) return;

        const resizedDetections = faceapi.resizeResults(
            detections,
            displaySize
        );

        const trackedFaces = updateFaceTracks(
            resizedDetections
        );

        canvas.width = displaySize.width;
        canvas.height = displaySize.height;

        context.clearRect(0, 0, canvas.width, canvas.height);

        const recognizedPeople = [];

        trackedFaces.forEach(({ face, track }) => {
            const box = face.detection.box;

            // Send recognition request
            recognizeFace(face.descriptor, track);

            const personName = track.displayName;

            const isKnown =
                personName !== "Unknown" &&
                personName !== "Checking..." &&
                personName !== "Recognition Error";

            const isChecking = personName === "Checking...";

            recognizedPeople.push(personName);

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
        detectionTimer = setTimeout(
            detectFaces,
            DETECTION_INTERVAL
        );
    }
}

// Connect buttons
startButton.addEventListener("click", startCamera);
stopButton.addEventListener("click", stopCamera);
switchCameraButton.addEventListener("click", switchCamera);
analyzeImageButton.addEventListener("click", analyzeUploadedImage);

// Load AI models
window.addEventListener("load", loadModels);
