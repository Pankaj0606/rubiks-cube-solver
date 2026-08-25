import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

// ==========================================
// KOCIEMBA SOLVER INITIALIZATION
// ==========================================
console.log("Initializing Kociemba Solver tables in background...");
Cube.initSolver(); 
console.log("✓ Kociemba Solver successfully initialized!");

// 1. Create the Scene (Our 3D Universe)
const scene = new THREE.Scene();
scene.background = new THREE.Color('#0f172a'); // Sleek dark slate background

// 2. Set Up the Camera (The Viewport)
const canvas = document.getElementById('cube-canvas');
const camera = new THREE.PerspectiveCamera(
    45,                                     // Field of view (degrees)
    window.innerWidth / window.innerHeight, // Aspect ratio
    0.1,                                    // Near clip plane (how close we can see)
    100                                     // Far clip plane (how far we can see)
);
camera.position.set(6, 6, 8);               // Position camera looking diagonally at the center

// 3. Set Up the WebGL Renderer (The Drawing Engine)
const renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2)); // Limits pixel ratio for performance

// 4. Add Orbit Controls (Allows Click & Drag to Rotate View)
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;              // Adds physics weight to the camera (smooth rotations)
controls.dampingFactor = 0.05;

// 5. Add Lights to the Scene (Required for 3D depth and glossy materials)
const ambientLight = new THREE.AmbientLight(0xffffff, 0.4); // Soft global light
scene.add(ambientLight);

const dirLight1 = new THREE.DirectionalLight(0xffffff, 0.8); // Primary light source
dirLight1.position.set(5, 10, 7);
scene.add(dirLight1);

const dirLight2 = new THREE.DirectionalLight(0xffffff, 0.3); // Soft fill light from the opposite angle
dirLight2.position.set(-5, -5, -5);
scene.add(dirLight2);

// 6. Define Standard Rubik's Cube Colors
const colors = {
    right: '#b71c1c',   // Red (+X)
    left: '#e65100',    // Orange (-X)
    up: '#f5f5f5',      // White (+Y)
    down: '#ffd600',    // Yellow (-Y)
    front: '#00796b',   // Green (+Z)
    back: '#0d47a1',    // Blue (-Z)
    internal: '#1e293b' // Dark Slate/Black for hidden inside faces
};

const CUBIE_SIZE = 0.95; // 0.95 size (instead of 1.0) creates a tiny gap between pieces, looking highly realistic!
const spacing = 1.0;
const cubies = [];

// Create the 3x3x3 Grid (27 Cubies)
for (let x = -1; x <= 1; x++) {
    for (let y = -1; y <= 1; y++) {
        for (let z = -1; z <= 1; z++) {
            
            // Apply color to the outside face of the piece, keep internal faces black
            const materials = [
                new THREE.MeshStandardMaterial({ color: x === 1 ? colors.right : colors.internal, roughness: 0.1 }),  // +X (Right)
                new THREE.MeshStandardMaterial({ color: x === -1 ? colors.left : colors.internal, roughness: 0.1 }),  // -X (Left)
                new THREE.MeshStandardMaterial({ color: y === 1 ? colors.up : colors.internal, roughness: 0.1 }),     // +Y (Up)
                new THREE.MeshStandardMaterial({ color: y === -1 ? colors.down : colors.internal, roughness: 0.1 }),   // -Y (Down)
                new THREE.MeshStandardMaterial({ color: z === 1 ? colors.front : colors.internal, roughness: 0.1 }),   // +Z (Front)
                new THREE.MeshStandardMaterial({ color: z === -1 ? colors.back : colors.internal, roughness: 0.1 })    // -Z (Back)
            ];

            const cubieGeo = new THREE.BoxGeometry(CUBIE_SIZE, CUBIE_SIZE, CUBIE_SIZE);
            const cubie = new THREE.Mesh(cubieGeo, materials);
            
            // Set position in 3D grid
            cubie.position.set(x * spacing, y * spacing, z * spacing);
            
            scene.add(cubie);
            cubies.push(cubie);
        }
    }
}

// 7. Handle Window Resizing Automatically
window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});

// ==========================================
// ANIMATION STATE MACHINE
// ==========================================
let isAnimating = false;
let rotationQueue = []; // Queue to chain multiple moves (like a solution path)
let currentRotation = {
    pivot: null,
    axis: null,       // 'x', 'y', or 'z'
    targetAngle: 0,   // Final angle (e.g. 90 or -90 degrees)
    currentAngle: 0,  // Tracking angle
    speed: 0.15,      // Rotation speed per frame
    activeCubies: [],
    onComplete: null  // Callback function when finished
};

// 8. The Animation & Render Loop
function animate() {
    requestAnimationFrame(animate);

    // If an animation is active, rotate the pivot step-by-step
    if (isAnimating) {
        const rot = currentRotation;
        
        // Calculate the next rotational step
        let step = rot.targetAngle > 0 ? rot.speed : -rot.speed;
        
        // Prevent over-rotating past the target
        if (Math.abs(rot.currentAngle + step) > Math.abs(rot.targetAngle)) {
            step = rot.targetAngle - rot.currentAngle;
        }

        // Apply rotation to the pivot group
        rot.pivot.rotation[rot.axis] += step;
        rot.currentAngle += step;

        // Check if rotation is complete
        if (Math.abs(rot.currentAngle - rot.targetAngle) < 0.001) {
            // Cleanup phase: attach cubies back to scene and round coordinates
            rot.activeCubies.forEach(cubie => {
                scene.attach(cubie);
                
                // Snap coordinates to exact integers to prevent float-drift misalignment!
                cubie.position.x = Math.round(cubie.position.x);
                cubie.position.y = Math.round(cubie.position.y);
                cubie.position.z = Math.round(cubie.position.z);

                // Snap rotations to nearest 90-degree multiples
                cubie.rotation.x = Math.round(cubie.rotation.x / (Math.PI / 2)) * (Math.PI / 2);
                cubie.rotation.y = Math.round(cubie.rotation.y / (Math.PI / 2)) * (Math.PI / 2);
                cubie.rotation.z = Math.round(cubie.rotation.z / (Math.PI / 2)) * (Math.PI / 2);
            });

            // Remove the temporary pivot
            scene.remove(rot.pivot);
            isAnimating = false;

            // Trigger the callback to start the next move in the queue
            if (rot.onComplete) {
                rot.onComplete();
            }
        }
    } else if (rotationQueue.length > 0) {
        // If no animation is running but there are moves in the queue, run the next one!
        const nextMove = rotationQueue.shift();
        executeMove(nextMove);
    }

    controls.update();
    renderer.render(scene, camera);
}

// Start the loop!
animate();
console.log("✓ 3D Rubik's Cube successfully generated!");

// ==========================================
// INTERACTIVE PAINTING & RAYCASTING SYSTEM
// ==========================================

const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2();

let selectedColor = '#b71c1c'; // Default brush: Red
let clickStartX = 0;
let clickStartY = 0;

// 1. Handle Color Palette Clicks
const buttons = document.querySelectorAll('.color-btn');
buttons.forEach(btn => {
    btn.addEventListener('click', (e) => {
        // Remove active class from all other buttons
        buttons.forEach(b => b.classList.remove('active'));
        
        // Mark clicked button as active
        e.target.classList.add('active');
        selectedColor = e.target.getAttribute('data-color');
        console.log(`Brush color changed to: ${selectedColor}`);
    });
});

// 2. Track Mouse Down Coordinates to Distinguish between click vs camera drag
window.addEventListener('pointerdown', (e) => {
    // Record where the click started
    clickStartX = e.clientX;
    clickStartY = e.clientY;
});

// 3. Handle Mouse Up to Execute Click Paint
window.addEventListener('pointerup', (e) => {
    // Calculate how far the mouse was dragged
    const diffX = Math.abs(e.clientX - clickStartX);
    const diffY = Math.abs(e.clientY - clickStartY);

    // If the mouse was dragged more than 5 pixels, assume they were rotating the camera
    if (diffX > 5 || diffY > 5) {
        return; // Abort painting
    }

    // Ignore clicks if clicking on the HTML UI palette container itself
    if (e.target.closest('#ui-container')) {
        return;
    }

    // Calculate mouse position in Normalized Device Coordinates (-1 to +1)
    mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
    mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;

    // Point the Raycaster from the camera through the mouse coordinates
    raycaster.setFromCamera(mouse, camera);

    // Find which cubies the ray intersects
    const intersects = raycaster.intersectObjects(cubies);

    if (intersects.length > 0) {
        const hit = intersects[0];
        const clickedCubie = hit.object;
        
        // Every cube mesh has 6 materials in an array representing its 6 faces.
        // hit.face.materialIndex tells us exactly which of the 6 faces (0-5) was clicked!
        const faceIndex = hit.face.materialIndex;
        const clickedMaterial = clickedCubie.material[faceIndex];
        
        // Extract the current color of the clicked face
        const currentHex = '#' + clickedMaterial.color.getHexString();

        // Safety check: Make sure they didn't click one of the black inner hidden faces
        if (currentHex !== colors.internal) {
            // Update the face color of the clicked cubie!
            clickedMaterial.color.set(selectedColor);
            console.log("✓ Painted face successfully!");
        } else {
            console.log("⚠ Blocked: Cannot paint inside core faces of the cube.");
        }
    }
});

// ==========================================
// ADVANCED VECTOR NORMAL SCANNING (Bug Fix)
// ==========================================

// Define the 6 local normal vectors of a box geometry corresponding to material indices 0-5
const localNormals = [
    new THREE.Vector3(1, 0, 0),  // index 0: Right (+X)
    new THREE.Vector3(-1, 0, 0), // index 1: Left (-X)
    new THREE.Vector3(0, 1, 0),  // index 2: Up (+Y)
    new THREE.Vector3(0, -1, 0), // index 3: Down (-Y)
    new THREE.Vector3(0, 0, 1),  // index 4: Front (+Z)
    new THREE.Vector3(0, 0, -1)  // index 5: Back (-Z)
];

// Map 3D Hex colors back to standard Kociemba face letters
const hexToFaceLetter = {
    '#f5f5f5': 'U', // White -> Up
    '#b71c1c': 'R', // Red -> Right
    '#00796b': 'F', // Green -> Front
    '#ffd600': 'D', // Yellow -> Down
    '#e65100': 'L', // Orange -> Left
    '#0d47a1': 'B'  // Blue -> Back
};

// Helper: Locate a specific 3D cubie at grid coordinate (x,y,z) with float safety
function getCubieAt(x, y, z) {
    return cubies.find(c => 
        Math.abs(c.position.x - x) < 0.1 && 
        Math.abs(c.position.y - y) < 0.1 && 
        Math.abs(c.position.z - z) < 0.1
    );
}

// Find which local material face (0-5) is physically pointing closest to world direction
function getMaterialIndexFacing(cubie, worldDirection) {
    let bestIndex = 0;
    let maxDot = -Infinity;

    // Force world transform matrices to update so rotations are calculated correctly
    cubie.updateMatrixWorld(true);

    for (let i = 0; i < 6; i++) {
        const localNormal = localNormals[i].clone();
        
        // Rotate local normal based on the cubie's active 3D rotation
        localNormal.applyQuaternion(cubie.quaternion);

        // Calculate dot product (how parallel they are)
        const dot = localNormal.dot(worldDirection);
        if (dot > maxDot) {
            maxDot = dot;
            bestIndex = i;
        }
    }
    return bestIndex;
}

// Master Scanner: Reads all 54 faces using physical world directions in standard Kociemba order
function getFaceletString() {
    let faceletStr = "";

    const worldNormals = {
        U: new THREE.Vector3(0, 1, 0),   // Up (+Y)
        R: new THREE.Vector3(1, 0, 0),   // Right (+X)
        F: new THREE.Vector3(0, 0, 1),   // Front (+Z)
        D: new THREE.Vector3(0, -1, 0),  // Down (-Y)
        L: new THREE.Vector3(-1, 0, 0),  // Left (-X)
        B: new THREE.Vector3(0, 0, -1)   // Back (-Z)
    };

    function getFaceLetterForDirection(cubie, worldDir) {
        if (!cubie) return "?";
        const materialIndex = getMaterialIndexFacing(cubie, worldDir);
        const hex = '#' + cubie.material[materialIndex].color.getHexString();
        return hexToFaceLetter[hex] || "?";
    }

    // 1. UP Face (y = 1) - scanned back-to-front, left-to-right (Z: -1 to 1, X: -1 to 1)
    for (let z = -1; z <= 1; z++) {
        for (let x = -1; x <= 1; x++) {
            const c = getCubieAt(x, 1, z);
            faceletStr += getFaceLetterForDirection(c, worldNormals.U);
        }
    }

    // 2. RIGHT Face (x = 1) - scanned top-to-bottom, front-to-back (Y: 1 to -1, Z: 1 to -1) -> FIXED SCAN ORDER
    for (let y = 1; y >= -1; y--) {
        for (let z = 1; z >= -1; z--) {
            const c = getCubieAt(1, y, z);
            faceletStr += getFaceLetterForDirection(c, worldNormals.R);
        }
    }

    // 3. FRONT Face (z = 1) - scanned top-to-bottom, left-to-right (Y: 1 to -1, X: -1 to 1)
    for (let y = 1; y >= -1; y--) {
        for (let x = -1; x <= 1; x++) {
            const c = getCubieAt(x, y, 1);
            faceletStr += getFaceLetterForDirection(c, worldNormals.F);
        }
    }

    // 4. DOWN Face (y = -1) - scanned front-to-back, left-to-right (Z: 1 to -1, X: -1 to 1)
    for (let z = 1; z >= -1; z--) {
        for (let x = -1; x <= 1; x++) {
            const c = getCubieAt(x, -1, z);
            faceletStr += getFaceLetterForDirection(c, worldNormals.D);
        }
    }

    // 5. LEFT Face (x = -1) - scanned top-to-bottom, back-to-front (Y: 1 to -1, Z: -1 to 1) -> FIXED SCAN ORDER
    for (let y = 1; y >= -1; y--) {
        for (let z = -1; z <= 1; z++) {
            const c = getCubieAt(-1, y, z);
            faceletStr += getFaceLetterForDirection(c, worldNormals.L);
        }
    }

    // 6. BACK Face (z = -1) - scanned top-to-bottom, right-to-left (Y: 1 to -1, X: 1 to -1)
    for (let y = 1; y >= -1; y--) {
        for (let x = 1; x >= -1; x--) {
            const c = getCubieAt(x, y, -1);
            faceletStr += getFaceLetterForDirection(c, worldNormals.B);
        }
    }

    return faceletStr;
}

// ==========================================
// SOLVE BUTTON & DYNAMIC MATHEMATICAL SOLVE
// ==========================================
const solveBtn = document.getElementById('solve-btn');

solveBtn.addEventListener('click', () => {
    if (isAnimating || rotationQueue.length > 0) return;

    // 1. Scan your physical 3D painted cube
    const faceletString = getFaceletString();
    console.log("Scanned Facelet String:", faceletString);

    // 2. Validate that there are no unpainted/invalid faces
    if (faceletString.includes("?")) {
        alert("✗ Error: Some faces are unpainted or have an invalid color. Please complete the painting first!");
        return;
    }

    // 3. Check if the cube is already perfectly solved
    const solvedState = "UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB";
    if (faceletString === solvedState) {
        alert("🎉 The Rubik's Cube is already fully solved! No moves needed.");
        return;
    }

    // 4. Run strict validation before solving to completely prevent infinite search hangs
    try {
        console.log("Validating cube state...");
        const validatedCube = Cube.fromString(faceletString);
        console.log("✓ Cube state is mathematically valid!");

        const startTime = performance.now();
        const solution = validatedCube.solve();
        const endTime = performance.now();
        
        console.log("✓ Shortest Possible Solution:", solution);
        
        // --- UPGRADE: Load the Solution Manual Panel! ---
        loadSolutionManual(solution);
        
    } catch (error) {
        alert(`✗ Invalid Cube State: The colors painted are mathematically impossible.\n\nDetails: ${error.message || error}`);
    }
});

// ==========================================
// MOVE EXECUTION PARSER (Singmaster Notation)
// ==========================================

// Maps standard Rubik's moves to Axis, Layer index, and Angle
const moveMapping = {
    "R":  { axis: 'x', layer: 1,  angle: -Math.PI / 2 },
    "R'": { axis: 'x', layer: 1,  angle: Math.PI / 2  },
    "R2": { axis: 'x', layer: 1,  angle: Math.PI       },
    "L":  { axis: 'x', layer: -1, angle: Math.PI / 2  },
    "L'": { axis: 'x', layer: -1, angle: -Math.PI / 2 },
    "L2": { axis: 'x', layer: -1, angle: Math.PI       },
    "U":  { axis: 'y', layer: 1,  angle: -Math.PI / 2 },
    "U'": { axis: 'y', layer: 1,  angle: Math.PI / 2  },
    "U2": { axis: 'y', layer: 1,  angle: Math.PI       },
    "D":  { axis: 'y', layer: -1, angle: Math.PI / 2  },
    "D'": { axis: 'y', layer: -1, angle: -Math.PI / 2 },
    "D2": { axis: 'y', layer: -1, angle: Math.PI       },
    "F":  { axis: 'z', layer: 1,  angle: -Math.PI / 2 },
    "F'": { axis: 'z', layer: 1,  angle: Math.PI / 2  },
    "F2": { axis: 'z', layer: 1,  angle: Math.PI       },
    "B":  { axis: 'z', layer: -1, angle: Math.PI / 2  },
    "B'": { axis: 'z', layer: -1, angle: -Math.PI / 2 },
    "B2": { axis: 'z', layer: -1, angle: Math.PI       }
};

function executeMove(move, onCompleteCallback = null) {
    if (isAnimating) return; // Prevent overlapping animations

    const config = moveMapping[move];
    if (!config) return;

    isAnimating = true;

    // Create a temporary pivot group
    const pivot = new THREE.Group();
    scene.add(pivot);

    const activeCubies = [];

    // Find the 9 cubies in the rotating layer
    cubies.forEach(cubie => {
        let isInLayer = false;
        if (config.axis === 'x' && Math.abs(cubie.position.x - config.layer) < 0.1) isInLayer = true;
        if (config.axis === 'y' && Math.abs(cubie.position.y - config.layer) < 0.1) isInLayer = true;
        if (config.axis === 'z' && Math.abs(cubie.position.z - config.layer) < 0.1) isInLayer = true;

        if (isInLayer) {
            pivot.attach(cubie); // Temporarily group cubie under pivot
            activeCubies.push(cubie);
        }
    });

    // Load active settings into the state machine
    currentRotation.pivot = pivot;
    currentRotation.axis = config.axis;
    currentRotation.targetAngle = config.angle;
    currentRotation.currentAngle = 0;
    currentRotation.activeCubies = activeCubies;
    currentRotation.onComplete = onCompleteCallback;
}

// Helper: Add a list of moves to the queue (e.g. queueSequence("R U R' U'"))
function queueSequence(sequenceString) {
    if (!sequenceString) return;
    const moves = sequenceString.split(" ");
    rotationQueue.push(...moves);
}

// ==========================================
// SCRAMBLE BUTTON LISTENER
// ==========================================
const scrambleBtn = document.getElementById('scramble-btn');

scrambleBtn.addEventListener('click', () => {
    if (isAnimating || rotationQueue.length > 0) return; // Ignore if busy

    resetSolutionManual(); // HIDE the previous solution manual on new scramble
    console.log("Scrambling cube...");
    const moveKeys = Object.keys(moveMapping);
    let scrambleSeq = [];
    
    // Generate 15 random moves
    for (let i = 0; i < 15; i++) {
        const randMove = moveKeys[Math.floor(Math.random() * moveKeys.length)];
        scrambleSeq.push(randMove);
    }

    console.log("Scramble sequence:", scrambleSeq.join(" "));
    queueSequence(scrambleSeq.join(" "));
});

// ==========================================
// INTERACTIVE SOLUTION MANUAL SYSTEM (Step-by-Step)
// ==========================================

let activeSolution = [];  // Array of moves (e.g. ["L", "B2", "L2"])
let currentStepIndex = -1; // -1 means we haven't executed any steps yet

const solutionContainer = document.getElementById('solution-container');
const stepsPreview = document.getElementById('steps-preview');
const stepTracker = document.getElementById('step-tracker');
const prevStepBtn = document.getElementById('prev-step-btn');
const nextStepBtn = document.getElementById('next-step-btn');

// Maps standard moves to their mathematical inverses (for the undo/prev button!)
const inverseMoveMapping = {
    "R": "R'",  "R'": "R",  "R2": "R2",
    "L": "L'",  "L'": "L",  "L2": "L2",
    "U": "U'",  "U'": "U",  "U2": "U2",
    "D": "D'",  "D'": "D",  "D2": "D2",
    "F": "F'",  "F'": "F",  "F2": "F2",
    "B": "B'",  "B'": "B",  "B2": "B2"
};

// Initializes the manual panel once a solution is found
function loadSolutionManual(solutionString) {
    activeSolution = solutionString.split(" ");
    currentStepIndex = -1; // Reset step index
    
    // Make the panel visible
    solutionContainer.style.display = 'flex';
    updateSolutionUI();
}

// Resets/Hides the manual panel (called when scrambling or painting)
function resetSolutionManual() {
    activeSolution = [];
    currentStepIndex = -1;
    solutionContainer.style.display = 'none';
}

// Dynamically draws the Next 5 Steps on the left-panel UI
function updateSolutionUI() {
    stepsPreview.innerHTML = ""; // Clear old badges

    // Show the next 5 steps (or remaining steps)
    const start = currentStepIndex + 1;
    const end = Math.min(start + 5, activeSolution.length);

    for (let i = start; i < end; i++) {
        const badge = document.createElement('div');
        badge.className = 'step-badge';
        badge.innerText = activeSolution[i];
        
        // Highlight the very next move in emerald
        if (i === start) {
            badge.classList.add('active-next');
        }
        stepsPreview.appendChild(badge);
    }

    // If there are no more steps remaining, show finished state
    if (start >= activeSolution.length) {
        stepsPreview.innerHTML = "<div class='step-badge active-next' style='width: 100%;'>SOLVED! 🎉</div>";
    }

    // Update the tracker text
    stepTracker.innerText = `Step ${currentStepIndex + 1} of ${activeSolution.length}`;
}

// --- Next Step Trigger ---
nextStepBtn.addEventListener('click', () => {
    if (isAnimating || rotationQueue.length > 0) return; // Wait if animating
    if (currentStepIndex >= activeSolution.length - 1) return; // Exit if fully solved

    currentStepIndex++;
    const nextMove = activeSolution[currentStepIndex];
    console.log(`Executing Step ${currentStepIndex + 1}: ${nextMove}`);
    
    // Execute the move in 3D
    executeMove(nextMove, () => {
        updateSolutionUI(); // Refresh UI once rotation finishes
    });
});

// --- Prev Step Trigger (Undo Logic) ---
prevStepBtn.addEventListener('click', () => {
    if (isAnimating || rotationQueue.length > 0) return; // Wait if animating
    if (currentStepIndex < 0) return; // Exit if we are at step 0

    const moveCompleted = activeSolution[currentStepIndex];
    const undoMove = inverseMoveMapping[moveCompleted];
    console.log(`Undoing Step ${currentStepIndex + 1}: ${moveCompleted} (Running Inverse: ${undoMove})`);

    // Execute the inverse rotation in 3D
    executeMove(undoMove, () => {
        currentStepIndex--;
        updateSolutionUI(); // Refresh UI once rotation finishes
    });
});