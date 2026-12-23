"use strict";

(() => {
    const canvas = document.getElementById("game-canvas");
    const status = document.getElementById("game-status");
    const startButton = document.getElementById("start-button");
    const gameContent = document.getElementById("game-content");
    const startScreen = document.getElementById("start-screen");
    const playButton = document.getElementById("play-button");
    const instructionsButton = document.getElementById("instructions-button");
    const instructionsDialog = document.getElementById("instructions-dialog");
    const closeInstructionsButton = document.getElementById("close-instructions");
    const context = canvas.getContext("2d");

    if (!context) {
        status.textContent = "Canvas is not available in this browser.";
        startButton.disabled = true;
        playButton.disabled = true;
        return;
    }

    const scene = {
        width: 960,
        height: 540,
        started: false,
        elapsed: 0,
        lastFrame: 0,
        animationId: 0
    };

    const player = {
        x: 480,
        floorY: 440,
        facing: 1,
        velocityX: 0,
        walkPhase: 0,
        keys: new Set()
    };

    const gravity = 980;
    const pendulumLength = 252;
    const pendulumAmplitude = 0.44;
    const pendulumFrequency = Math.sqrt(gravity / pendulumLength);
    const sensors = [
        { id: 1, offsetX: -8, angle: -Math.PI / 2, source: { x: 347, y: 310 }, intensity: 0, detected: false },
        { id: 2, offsetX: 8, angle: -Math.PI / 2, source: { x: 665, y: 320 }, intensity: 0, detected: false }
    ];
    const sensorCards = sensors.map((sensor) => ({
        card: document.getElementById(`sensor-card-${sensor.id}`),
        selection: document.getElementById(`sensor-selection-${sensor.id}`),
        direction: document.getElementById(`sensor-direction-${sensor.id}`),
        reading: document.getElementById(`sensor-reading-${sensor.id}`),
        meter: document.getElementById(`sensor-meter-${sensor.id}`),
        meterFill: document.getElementById(`sensor-meter-fill-${sensor.id}`)
    }));
    const ambientPanel = document.getElementById("ambient-panel");
    const ambientTemperatureLabel = document.getElementById("ambient-temperature");
    const ambientPhaseLabel = document.getElementById("ambient-phase");
    const ambientMeter = document.getElementById("ambient-meter");
    const ambientMeterFill = document.getElementById("ambient-meter-fill");
    const ambient = {
        minimum: 12,
        maximum: 36,
        temperature: 24,
        phase: "expanding",
        progress: 0.5
    };
    const puzzle = {
        stage: 0,
        sourcesFound: [false, false]
    };
    const puzzleStepLabel = document.getElementById("puzzle-step");
    const puzzleInstruction = document.getElementById("puzzle-instruction");
    const puzzleProgress = document.getElementById("puzzle-progress");
    const puzzleProgressText = document.getElementById("puzzle-progress-text");
    const puzzleProgressFill = document.getElementById("puzzle-progress-fill");
    const pendulumMotionLabel = document.getElementById("pendulum-motion");
    const sensorAimKeys = new Set();
    let activeSensorIndex = 0;
    const chimeDuration = 1.6;
    const chimes = [
        { id: 1, x: 255, y: 378, frequency: 523.25, ringingUntil: 0, nextAvailableAt: 0 },
        { id: 2, x: 755, y: 378, frequency: 659.25, ringingUntil: 0, nextAvailableAt: 0 }
    ];
    let audioContext = null;

    function resizeCanvas() {
        const bounds = canvas.getBoundingClientRect();
        const pixelRatio = window.devicePixelRatio || 1;
        canvas.width = Math.round(bounds.width * pixelRatio);
        canvas.height = Math.round(bounds.height * pixelRatio);
        context.setTransform(
            canvas.width / scene.width,
            0,
            0,
            canvas.height / scene.height,
            0,
            0
        );
        drawScene();
    }

    function drawScene() {
        updateAmbient();
        updatePendulumIndicator();
        const { width, height } = scene;
        const gradient = context.createLinearGradient(0, 0, width, height);
        gradient.addColorStop(0, "#211810");
        gradient.addColorStop(0.52, "#382719");
        gradient.addColorStop(1, "#17130f");
        context.fillStyle = gradient;
        context.fillRect(0, 0, width, height);

        drawWoodwork();
        drawAtticWindow();
        drawWallClocks();
        drawWorkshopDecor();
        drawChimes();
        drawPendulum();
        drawSensorBeams();
        drawPlayer();
        drawDust();
        drawInstrumentReadout();
    }

    function drawWoodwork() {
        const { width, height } = scene;
        context.save();
        for (let x = 0; x < width; x += 80) {
            const plank = context.createLinearGradient(x, 0, x + 80, 0);
            plank.addColorStop(0, x % 160 === 0 ? "#48301d" : "#3d291b");
            plank.addColorStop(0.5, x % 160 === 0 ? "#593a22" : "#4b301c");
            plank.addColorStop(1, "#291d15");
            context.fillStyle = plank;
            context.fillRect(x, 0, 80, height);
            context.strokeStyle = "rgb(16 12 9 / 48%)";
            context.lineWidth = 3;
            context.beginPath();
            context.moveTo(x + 78, 0);
            context.lineTo(x + 78, 440);
            context.stroke();

            context.strokeStyle = "rgb(205 151 82 / 12%)";
            context.lineWidth = 1;
            for (let grain = 0; grain < 3; grain += 1) {
                const grainX = x + 15 + grain * 22;
                context.beginPath();
                context.moveTo(grainX, 15 + grain * 9);
                context.bezierCurveTo(
                    grainX - 8,
                    120,
                    grainX + 9,
                    270,
                    grainX - 3,
                    425
                );
                context.stroke();
            }
        }

        context.fillStyle = "#211811";
        context.beginPath();
        context.moveTo(0, 0);
        context.lineTo(480, 122);
        context.lineTo(960, 0);
        context.lineTo(960, 55);
        context.lineTo(480, 166);
        context.lineTo(0, 55);
        context.closePath();
        context.fill();

        context.strokeStyle = "#76502f";
        context.lineWidth = 20;
        context.lineCap = "square";
        context.beginPath();
        context.moveTo(0, 20);
        context.lineTo(480, 142);
        context.lineTo(960, 20);
        context.stroke();
        context.strokeStyle = "#b17b42";
        context.lineWidth = 2;
        context.beginPath();
        context.moveTo(0, 13);
        context.lineTo(480, 135);
        context.lineTo(960, 13);
        context.stroke();

        for (let x = 120; x <= 840; x += 240) {
            context.strokeStyle = "#6b482d";
            context.lineWidth = 13;
            context.beginPath();
            context.moveTo(x, 0);
            context.lineTo(x, 440);
            context.stroke();
            context.strokeStyle = "rgb(211 162 95 / 32%)";
            context.lineWidth = 2;
            context.beginPath();
            context.moveTo(x - 5, 0);
            context.lineTo(x - 5, 440);
            context.stroke();
        }

        drawDarkChamber(347, 310, 126, 140, "A");
        drawDarkChamber(665, 320, 162, 174, "B");

        context.fillStyle = "#241911";
        context.fillRect(0, 438, width, height - 438);
        const floor = context.createLinearGradient(0, 438, 0, height);
        floor.addColorStop(0, "#80542f");
        floor.addColorStop(0.14, "#4a301d");
        floor.addColorStop(1, "#201711");
        context.fillStyle = floor;
        context.fillRect(0, 444, width, height - 444);
        context.strokeStyle = "rgb(20 13 9 / 65%)";
        context.lineWidth = 3;
        for (let x = -80; x < width + 100; x += 155) {
            context.beginPath();
            context.moveTo(x, 446);
            context.lineTo(x + 75, height);
            context.stroke();
        }

        drawGear(347, 310, 48, 14, -0.15, "#9a713c");
        drawGear(665, 320, 66, 16, 0.12, "#80613a");
        drawGear(741, 292, 27, 12, 0.1, "#b08a4d");
        context.restore();
    }

    function drawDarkChamber(x, y, width, height, designation) {
        const thermalDelta = ambient.temperature - 24;
        width += thermalDelta * 0.22;
        height += thermalDelta * 0.18;
        const left = x - width / 2;
        const top = y - height / 2;
        context.save();
        context.fillStyle = "rgb(0 0 0 / 48%)";
        context.fillRect(left - 4, top - 4, width + 8, height + 8);
        context.fillStyle = "#39291b";
        context.fillRect(left, top, width, height);
        context.strokeStyle = "#735638";
        context.lineWidth = 3;
        context.strokeRect(left, top, width, height);

        const recess = context.createLinearGradient(left, top, left + width, top + height);
        recess.addColorStop(0, "#111416");
        recess.addColorStop(0.5, "#080d10");
        recess.addColorStop(1, "#17130f");
        context.fillStyle = recess;
        context.fillRect(left + 8, top + 8, width - 16, height - 16);
        context.strokeStyle = "rgb(194 151 87 / 38%)";
        context.lineWidth = 1;
        context.strokeRect(left + 11, top + 11, width - 22, height - 22);

        context.strokeStyle = "rgb(149 127 92 / 18%)";
        for (let ventX = left + 17; ventX < left + width - 12; ventX += 12) {
            context.beginPath();
            context.moveTo(ventX, top + 15);
            context.lineTo(ventX, top + height - 15);
            context.stroke();
        }

        context.fillStyle = "#d0a361";
        for (const boltX of [left + 7, left + width - 7]) {
            for (const boltY of [top + 7, top + height - 7]) {
                context.beginPath();
                context.arc(boltX, boltY, 2, 0, Math.PI * 2);
                context.fill();
            }
        }

        context.fillStyle = "#b18b54";
        context.font = "bold 8px Arial";
        context.textAlign = "center";
        context.fillText(`SEALED CHAMBER ${designation}`, x, top + height - 4);
        context.restore();
    }

    function updateAmbient() {
        const cycle = (scene.elapsed / 40) * Math.PI * 2;
        ambient.temperature = 24 + Math.sin(cycle) * 12;
        ambient.progress = (ambient.temperature - ambient.minimum) /
            (ambient.maximum - ambient.minimum);
        ambient.phase = Math.cos(cycle) >= 0 ? "expanding" : "contracting";

        const phaseText = ambient.phase === "expanding"
            ? "EXPANDING · WARMING"
            : "CONTRACTING · COOLING";
        const value = ambient.temperature.toFixed(1);
        ambientPanel.classList.toggle("is-expanding", ambient.phase === "expanding");
        ambientPanel.classList.toggle("is-contracting", ambient.phase === "contracting");
        ambientTemperatureLabel.textContent = `${value} °C`;
        ambientPhaseLabel.textContent = phaseText;
        ambientMeterFill.style.width = `${Math.round(ambient.progress * 100)}%`;
        ambientMeter.setAttribute("aria-valuenow", String(Math.round(ambient.temperature)));
        ambientMeter.setAttribute(
            "aria-valuetext",
            `${value} degrees Celsius, ${ambient.phase}`
        );
    }

    function updatePuzzleDisplay() {
        const steps = [
            {
                label: "CHAMBER A · SENSOR CALIBRATION",
                instruction: "Aim Node 1 at Chamber A to find its hidden heat source."
            },
            {
                label: "CHAMBER A · TIMED CHIME",
                instruction: "Ring the LEFT chime as the pendulum swings LEFT during EXPANSION."
            },
            {
                label: "CHAMBER B · SENSOR CALIBRATION",
                instruction: "Aim Node 2 at Chamber B to find its hidden heat source."
            },
            {
                label: "CHAMBER B · TIMED CHIME",
                instruction: "Ring the RIGHT chime as the pendulum swings RIGHT during CONTRACTION."
            },
            {
                label: "ATTIC MECHANISM · COMPLETE",
                instruction: "Both chambers are synchronized. The clockmaker's puzzle is solved!"
            }
        ];
        const current = steps[puzzle.stage];
        const completed = Math.min(puzzle.stage, 4);

        puzzleStepLabel.textContent = current.label;
        puzzleInstruction.textContent = current.instruction;
        puzzleProgressText.textContent = `${completed} / 4 COMPLETE`;
        puzzleProgressFill.style.width = `${completed * 25}%`;
        puzzleProgress.setAttribute("aria-valuenow", String(completed));
        puzzleProgress.setAttribute("aria-valuetext", `${completed} of 4 puzzle steps complete`);
    }

    function advancePuzzleProgress() {
        if (puzzle.stage === 0 && puzzle.sourcesFound[0]) {
            puzzle.stage = 1;
        } else if (puzzle.stage === 2 && puzzle.sourcesFound[1]) {
            puzzle.stage = 3;
        }
        updatePuzzleDisplay();
    }

    function getPendulumDirection() {
        const angularVelocity = Math.cos(scene.elapsed * pendulumFrequency) *
            pendulumAmplitude * pendulumFrequency;
        if (Math.abs(angularVelocity) < 0.08) {
            return "turning";
        }
        return angularVelocity < 0 ? "left" : "right";
    }

    function updatePendulumIndicator() {
        const direction = getPendulumDirection();
        const label = direction === "turning"
            ? "AT TURNING POINT"
            : `SWINGING ${direction.toUpperCase()}`;
        pendulumMotionLabel.textContent = label;
        pendulumMotionLabel.classList.toggle("is-left", direction === "left");
        pendulumMotionLabel.classList.toggle("is-right", direction === "right");
        pendulumMotionLabel.classList.toggle("is-turning", direction === "turning");
    }

    function drawGear(x, y, radius, teeth, rotation, color) {
        context.save();
        context.translate(x, y);
        context.rotate(rotation);
        context.beginPath();
        for (let i = 0; i < teeth * 4; i += 1) {
            const angle = (i / (teeth * 4)) * Math.PI * 2;
            const toothRadius = i % 4 < 2 ? radius : radius * 0.78;
            const pointX = Math.cos(angle) * toothRadius;
            const pointY = Math.sin(angle) * toothRadius;
            if (i === 0) {
                context.moveTo(pointX, pointY);
            } else {
                context.lineTo(pointX, pointY);
            }
        }
        context.closePath();
        context.fillStyle = color;
        context.strokeStyle = "#2a1c12";
        context.lineWidth = 5;
        context.fill();
        context.stroke();
        context.beginPath();
        context.arc(0, 0, radius * 0.57, 0, Math.PI * 2);
        context.fillStyle = "#352519";
        context.fill();
        context.strokeStyle = "#c39a59";
        context.lineWidth = 3;
        context.stroke();
        context.beginPath();
        context.arc(0, 0, radius * 0.19, 0, Math.PI * 2);
        context.fillStyle = "#bd8b49";
        context.fill();
        context.restore();
    }

    function drawAtticWindow() {
        const x = scene.width / 2;
        const y = 78;
        context.save();
        context.shadowColor = "rgb(109 119 165 / 45%)";
        context.shadowBlur = 24;
        const glass = context.createRadialGradient(x, y, 4, x, y, 52);
        glass.addColorStop(0, "#5d5872");
        glass.addColorStop(0.55, "#282b42");
        glass.addColorStop(1, "#171b29");
        context.fillStyle = glass;
        context.beginPath();
        context.arc(x, y, 42, 0, Math.PI * 2);
        context.fill();
        context.shadowBlur = 0;
        context.strokeStyle = "#b18850";
        context.lineWidth = 8;
        context.stroke();
        context.strokeStyle = "#4d3825";
        context.lineWidth = 3;
        context.beginPath();
        context.moveTo(x - 37, y);
        context.lineTo(x + 37, y);
        context.moveTo(x, y - 37);
        context.lineTo(x, y + 37);
        context.stroke();
        context.fillStyle = "#d4bd94";
        context.beginPath();
        context.arc(x + 13, y - 13, 8, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = "#282b42";
        context.beginPath();
        context.arc(x + 17, y - 17, 8, 0, Math.PI * 2);
        context.fill();
        context.restore();
    }

    function drawWallClock(x, y, radius, time, label) {
        context.save();
        context.shadowColor = "rgb(0 0 0 / 60%)";
        context.shadowBlur = 15;
        context.shadowOffsetY = 8;
        const caseGradient = context.createRadialGradient(x - 12, y - 20, 4, x, y, radius + 16);
        caseGradient.addColorStop(0, "#b17d43");
        caseGradient.addColorStop(0.72, "#6e4726");
        caseGradient.addColorStop(1, "#2a1b12");
        context.fillStyle = caseGradient;
        context.beginPath();
        context.arc(x, y, radius + 13, 0, Math.PI * 2);
        context.fill();
        context.shadowColor = "transparent";
        context.shadowBlur = 0;
        context.shadowOffsetY = 0;
        context.strokeStyle = "#d4ad68";
        context.lineWidth = 4;
        context.stroke();

        const face = context.createRadialGradient(x - 12, y - 16, 4, x, y, radius);
        face.addColorStop(0, "#e1cda3");
        face.addColorStop(1, "#9d8057");
        context.fillStyle = face;
        context.beginPath();
        context.arc(x, y, radius - 5, 0, Math.PI * 2);
        context.fill();
        context.strokeStyle = "#49321e";
        context.lineWidth = 2;
        context.stroke();

        context.fillStyle = "#392719";
        context.textAlign = "center";
        context.textBaseline = "middle";
        context.font = `bold ${Math.max(11, radius * 0.19)}px Georgia`;
        const numerals = ["XII", "III", "VI", "IX"];
        for (let i = 0; i < numerals.length; i += 1) {
            const angle = (i * Math.PI) / 2 - Math.PI / 2;
            context.fillText(
                numerals[i],
                x + Math.cos(angle) * radius * 0.68,
                y + Math.sin(angle) * radius * 0.68
            );
        }

        context.strokeStyle = "#382518";
        context.lineCap = "round";
        context.lineWidth = 4;
        context.beginPath();
        context.moveTo(x, y);
        context.lineTo(x + Math.cos(time) * radius * 0.49, y + Math.sin(time) * radius * 0.49);
        context.moveTo(x, y);
        context.lineTo(x + Math.cos(time * 0.083) * radius * 0.7, y + Math.sin(time * 0.083) * radius * 0.7);
        context.stroke();
        context.fillStyle = "#a26e37";
        context.beginPath();
        context.arc(x, y, 5, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = "#dbc28d";
        context.font = "9px Arial";
        context.fillText(label, x, y + radius * 0.4);
        context.restore();
    }

    function drawWallClocks() {
        drawWallClock(166, 218, 66, Math.PI * 0.25, "1886");
        drawWallClock(801, 205, 79, Math.PI * 0.7, "MIDNIGHT");

        drawClockPendulum(166, 297, 44, 0.28, 0);
        drawClockPendulum(801, 300, 42, 0.34, Math.PI * 0.58);
    }

    function drawClockPendulum(pivotX, pivotY, length, amplitude, phase) {
        const frequency = Math.sqrt(gravity / length);
        const angle = Math.sin(scene.elapsed * frequency + phase) * amplitude;
        const bobX = pivotX + Math.sin(angle) * length;
        const bobY = pivotY + Math.cos(angle) * length;

        context.save();
        context.fillStyle = "#d8ad67";
        context.beginPath();
        context.arc(pivotX, pivotY, 4, 0, Math.PI * 2);
        context.fill();

        context.lineCap = "round";
        context.strokeStyle = "#342317";
        context.lineWidth = 5;
        context.beginPath();
        context.moveTo(pivotX, pivotY);
        context.lineTo(bobX, bobY);
        context.stroke();
        context.strokeStyle = "#b18951";
        context.lineWidth = 2;
        context.stroke();

        const bob = context.createRadialGradient(bobX - 4, bobY - 5, 2, bobX, bobY, 16);
        bob.addColorStop(0, "#f2d48f");
        bob.addColorStop(0.55, "#c18e4e");
        bob.addColorStop(1, "#69431f");
        context.fillStyle = bob;
        context.beginPath();
        context.ellipse(bobX, bobY, 11, 15, angle * 0.3, 0, Math.PI * 2);
        context.fill();
        context.strokeStyle = "#e3bb72";
        context.lineWidth = 1.5;
        context.stroke();
        context.restore();
    }

    function drawWorkshopDecor() {
        context.save();
        context.strokeStyle = "#9c6d3c";
        context.lineWidth = 5;
        context.beginPath();
        context.moveTo(54, 420);
        context.lineTo(906, 420);
        context.stroke();
        context.strokeStyle = "#d0a263";
        context.lineWidth = 2;
        context.beginPath();
        context.moveTo(54, 415);
        context.lineTo(906, 415);
        context.stroke();

        for (const x of [78, 874]) {
            drawCandle(x, 384);
        }

        context.fillStyle = "#b78b53";
        context.font = "italic 15px Georgia";
        context.textAlign = "center";
        context.fillText("THE CLOCKMAKER'S ATTIC", 480, 510);
        context.restore();
    }

    function drawChimes() {
        for (const chime of chimes) {
            const isRinging = scene.elapsed < chime.ringingUntil;
            const age = isRinging ? chimeDuration - (chime.ringingUntil - scene.elapsed) : 0;
            const nearby = scene.started && Math.abs(player.x - chime.x) < 70;

            context.save();
            context.fillStyle = "#332216";
            context.fillRect(chime.x - 20, chime.y - 38, 40, 47);
            context.strokeStyle = "#a5783f";
            context.lineWidth = 2;
            context.strokeRect(chime.x - 20, chime.y - 38, 40, 47);
            context.fillStyle = "#d4ad68";
            for (const boltX of [-13, 13]) {
                context.beginPath();
                context.arc(chime.x + boltX, chime.y - 30, 2, 0, Math.PI * 2);
                context.fill();
            }
            drawGear(
                chime.x,
                chime.y - 28,
                11,
                8,
                scene.elapsed * (isRinging ? 5 : 0.35),
                "#a27a44"
            );

            const bellSwing = isRinging ? Math.sin(age * 27) * 0.12 : 0;
            context.translate(chime.x, chime.y - 4);
            context.rotate(bellSwing);
            const bell = context.createLinearGradient(-17, 0, 17, 0);
            bell.addColorStop(0, "#79502a");
            bell.addColorStop(0.45, "#f0cd7e");
            bell.addColorStop(1, "#8d5d30");
            context.fillStyle = bell;
            context.beginPath();
            context.moveTo(-8, 0);
            context.lineTo(-10, 7);
            context.quadraticCurveTo(-16, 11, -16, 17);
            context.lineTo(16, 17);
            context.quadraticCurveTo(16, 11, 10, 7);
            context.lineTo(8, 0);
            context.closePath();
            context.fill();
            context.strokeStyle = "#f0cb7b";
            context.lineWidth = 1.5;
            context.stroke();
            context.fillStyle = "#d6ac65";
            context.beginPath();
            context.ellipse(0, 17, 17, 3, 0, 0, Math.PI * 2);
            context.fill();
            context.strokeStyle = "#aa7b42";
            context.lineWidth = 2;
            context.beginPath();
            context.moveTo(0, 7);
            context.lineTo(0, 21);
            context.stroke();
            context.fillStyle = "#efce86";
            context.beginPath();
            context.arc(0, 22, 3, 0, Math.PI * 2);
            context.fill();
            context.restore();

            if (isRinging) {
                context.save();
                context.globalAlpha = Math.max(0, 1 - age / chimeDuration);
                context.shadowColor = "#f3c66e";
                context.shadowBlur = 16;
                context.strokeStyle = "#fff0c1";
                context.lineWidth = 3;
                context.beginPath();
                context.arc(chime.x, chime.y + 4, 27 + age * 28, 0, Math.PI * 2);
                context.stroke();
                context.shadowBlur = 0;
                context.globalAlpha *= 0.65;
                context.beginPath();
                context.arc(chime.x, chime.y + 4, 18 + age * 20, 0, Math.PI * 2);
                context.stroke();
                for (let i = 0; i < 6; i += 1) {
                    const sparkAngle = (i / 6) * Math.PI * 2 + age * 2;
                    const sparkRadius = 30 + age * 18;
                    context.fillStyle = "#ffe6aa";
                    context.beginPath();
                    context.arc(
                        chime.x + Math.cos(sparkAngle) * sparkRadius,
                        chime.y + 4 + Math.sin(sparkAngle) * sparkRadius,
                        2,
                        0,
                        Math.PI * 2
                    );
                    context.fill();
                }
                context.restore();
            }

            if (nearby) {
                context.save();
                context.fillStyle = "rgb(24 17 12 / 90%)";
                context.fillRect(chime.x - 34, chime.y - 68, 68, 20);
                context.strokeStyle = "#c69b5a";
                context.lineWidth = 1;
                context.strokeRect(chime.x - 34, chime.y - 68, 68, 20);
                context.fillStyle = "#f0d39a";
                context.font = "bold 11px Arial";
                context.textAlign = "center";
                context.textBaseline = "middle";
                context.fillText("E  RING", chime.x, chime.y - 58);
                context.restore();
            }
        }
    }

    function drawCandle(x, y) {
        context.save();
        const glow = context.createRadialGradient(x, y - 23, 2, x, y - 23, 54);
        glow.addColorStop(0, "rgb(255 173 70 / 28%)");
        glow.addColorStop(1, "rgb(255 173 70 / 0%)");
        context.fillStyle = glow;
        context.beginPath();
        context.arc(x, y - 23, 54, 0, Math.PI * 2);
        context.fill();

        context.fillStyle = "#d7c39a";
        context.fillRect(x - 7, y - 20, 14, 30);
        context.fillStyle = "#80603a";
        context.fillRect(x - 9, y + 7, 18, 5);
        context.fillStyle = "#4a3320";
        context.fillRect(x - 2, y - 27, 4, 9);

        const flame = context.createRadialGradient(x, y - 31, 1, x, y - 31, 11);
        flame.addColorStop(0, "#fff0bd");
        flame.addColorStop(0.35, "#ffc65e");
        flame.addColorStop(1, "rgb(223 93 35 / 0%)");
        context.fillStyle = flame;
        context.beginPath();
        context.ellipse(x, y - 31, 7, 13, 0, 0, Math.PI * 2);
        context.fill();
        context.restore();
    }

    function drawDust() {
        context.save();
        for (let i = 0; i < 28; i += 1) {
            const x = (i * 167 + 43) % scene.width;
            const y = (i * 73 + 34) % 430;
            context.globalAlpha = 0.18 + ((i % 4) * 0.08);
            context.fillStyle = i % 3 === 0 ? "#e4c47f" : "#d9d0bb";
            context.beginPath();
            context.arc(x, y, i % 5 === 0 ? 1.8 : 1, 0, Math.PI * 2);
            context.fill();
        }
        context.restore();
    }

    function drawPendulum() {
        const anchorX = scene.width / 2;
        const anchorY = 146;
        const angle = Math.sin(scene.elapsed * pendulumFrequency) * pendulumAmplitude;
        const bobX = anchorX + Math.sin(angle) * pendulumLength;
        const bobY = anchorY + Math.cos(angle) * pendulumLength;

        context.save();
        context.lineCap = "round";
        context.strokeStyle = "#3b2716";
        context.lineWidth = 9;
        context.beginPath();
        context.moveTo(anchorX, anchorY);
        context.lineTo(bobX, bobY);
        context.stroke();
        context.strokeStyle = "#c99b5d";
        context.lineWidth = 3;
        context.stroke();

        context.fillStyle = "#d8ad67";
        context.beginPath();
        context.arc(anchorX, anchorY, 10, 0, Math.PI * 2);
        context.fill();
        context.strokeStyle = "#f0d494";
        context.lineWidth = 2;
        context.stroke();

        const bobGlow = context.createRadialGradient(bobX, bobY, 8, bobX, bobY, 62);
        bobGlow.addColorStop(0, "rgb(245 187 93 / 42%)");
        bobGlow.addColorStop(1, "rgb(245 187 93 / 0%)");
        context.fillStyle = bobGlow;
        context.beginPath();
        context.arc(bobX, bobY, 62, 0, Math.PI * 2);
        context.fill();

        const metal = context.createRadialGradient(bobX - 9, bobY - 10, 3, bobX, bobY, 28);
        metal.addColorStop(0, "#ffe8a6");
        metal.addColorStop(0.48, "#d5a354");
        metal.addColorStop(1, "#69431f");
        context.fillStyle = metal;
        context.beginPath();
        context.arc(bobX, bobY, 27, 0, Math.PI * 2);
        context.fill();
        context.strokeStyle = "#f4d184";
        context.lineWidth = 2;
        context.stroke();
        context.fillStyle = "#513317";
        context.beginPath();
        context.arc(bobX, bobY, 5, 0, Math.PI * 2);
        context.fill();
        context.restore();
    }

    function drawSensorBeams() {
        for (let i = 0; i < sensors.length; i += 1) {
            const sensor = sensors[i];
            const selected = i === activeSensorIndex;
            const originX = player.x + sensor.offsetX;
            const originY = player.floorY - 38;
            const beamLength = 420;
            const endX = originX + Math.cos(sensor.angle) * beamLength;
            const endY = originY + Math.sin(sensor.angle) * beamLength;
            const beam = context.createLinearGradient(originX, originY, endX, endY);
            const beamColor = selected ? "244, 211, 145" : "120, 180, 165";
            beam.addColorStop(0, `rgba(${beamColor}, ${selected ? 0.62 : 0.35})`);
            beam.addColorStop(1, `rgba(${beamColor}, 0)`);

            context.save();
            context.globalAlpha = 0.24 + sensor.intensity * 0.48;
            context.strokeStyle = beam;
            context.lineWidth = selected ? 2.5 : 1.5;
            context.setLineDash(selected ? [7, 8] : [3, 10]);
            context.beginPath();
            context.moveTo(originX, originY);
            context.lineTo(endX, endY);
            context.stroke();
            context.setLineDash([]);
            context.restore();

            if (sensor.intensity > 0.62) {
                const reveal = sensor.detected ? 0.8 : sensor.intensity * 0.35;
                const glow = context.createRadialGradient(
                    sensor.source.x,
                    sensor.source.y,
                    1,
                    sensor.source.x,
                    sensor.source.y,
                    sensor.detected ? 38 : 28
                );
                glow.addColorStop(0, `rgba(255, 207, 123, ${reveal})`);
                glow.addColorStop(0.42, "rgba(255, 135, 62, 0.2)");
                glow.addColorStop(1, "rgba(255, 135, 62, 0)");
                context.beginPath();
                context.fillStyle = glow;
                context.arc(sensor.source.x, sensor.source.y, sensor.detected ? 38 : 28, 0, Math.PI * 2);
                context.fill();
                if (sensor.detected) {
                    context.fillStyle = "#fff0bd";
                    context.beginPath();
                    context.arc(sensor.source.x, sensor.source.y, 4, 0, Math.PI * 2);
                    context.fill();
                }
            }
        }
    }

    function drawPlayer() {
        const moving = Math.abs(player.velocityX) > 8;
        const step = moving ? Math.sin(player.walkPhase) * 4 : 0;
        const idleBob = moving ? 0 : Math.sin(scene.elapsed * 2.4) * 1.2;
        const groundY = player.floorY + idleBob;

        context.save();
        context.fillStyle = "rgb(0 0 0 / 45%)";
        context.beginPath();
        context.ellipse(player.x, player.floorY + 1, 21, 5, 0, 0, Math.PI * 2);
        context.fill();
        context.translate(player.x, groundY);
        context.scale(player.facing, 1);

        const lanternGlow = context.createRadialGradient(25, -24, 2, 25, -24, 43);
        lanternGlow.addColorStop(0, "rgb(255 191 91 / 35%)");
        lanternGlow.addColorStop(1, "rgb(255 191 91 / 0%)");
        context.fillStyle = lanternGlow;
        context.beginPath();
        context.arc(25, -24, 43, 0, Math.PI * 2);
        context.fill();

        context.lineCap = "round";
        context.strokeStyle = "#28201e";
        context.lineWidth = 7;
        context.beginPath();
        context.moveTo(-5, -17);
        context.lineTo(-6 + step, -3);
        context.moveTo(5, -17);
        context.lineTo(6 - step, -3);
        context.stroke();
        context.strokeStyle = "#765238";
        context.lineWidth = 5;
        context.beginPath();
        context.moveTo(-6 + step, -3);
        context.lineTo(-12 + step, -1);
        context.moveTo(6 - step, -3);
        context.lineTo(12 - step, -1);
        context.stroke();

        context.fillStyle = "#513a2b";
        context.beginPath();
        context.rect(-17, -38, 11, 20);
        context.fill();
        context.strokeStyle = "#b58b51";
        context.lineWidth = 1.5;
        context.stroke();

        const coat = context.createLinearGradient(-14, -38, 15, -12);
        coat.addColorStop(0, "#69473c");
        coat.addColorStop(0.55, "#3b2b31");
        coat.addColorStop(1, "#211d25");
        context.fillStyle = coat;
        context.beginPath();
        context.moveTo(-9, -42);
        context.lineTo(9, -42);
        context.lineTo(15, -14);
        context.lineTo(9, -12);
        context.lineTo(0, -17);
        context.lineTo(-9, -12);
        context.lineTo(-15, -14);
        context.closePath();
        context.fill();
        context.strokeStyle = "#b58b51";
        context.lineWidth = 1.5;
        context.beginPath();
        context.moveTo(0, -39);
        context.lineTo(0, -20);
        context.stroke();
        for (let i = 0; i < sensors.length; i += 1) {
            const selected = i === activeSensorIndex;
            context.fillStyle = selected ? "#f5d58b" : "#7ba99b";
            context.beginPath();
            context.arc(i === 0 ? -8 : 8, -37, selected ? 4 : 3, 0, Math.PI * 2);
            context.fill();
            context.strokeStyle = "#2b211b";
            context.lineWidth = 1;
            context.stroke();
        }
        context.fillStyle = "#d5b16b";
        context.beginPath();
        context.arc(0, -32, 2, 0, Math.PI * 2);
        context.arc(0, -25, 2, 0, Math.PI * 2);
        context.fill();

        context.strokeStyle = "#3b2a2a";
        context.lineWidth = 5;
        context.beginPath();
        context.moveTo(-10, -37);
        context.lineTo(-16, -24);
        context.moveTo(10, -37);
        context.lineTo(17, -28);
        context.stroke();
        context.strokeStyle = "#b18a58";
        context.lineWidth = 2;
        context.beginPath();
        context.moveTo(17, -28);
        context.lineTo(24, -23);
        context.stroke();

        context.fillStyle = "#42302a";
        context.beginPath();
        context.arc(0, -49, 11, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = "#d5ae82";
        context.beginPath();
        context.ellipse(2, -48, 6, 8, 0, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = "#38262a";
        context.beginPath();
        context.moveTo(-11, -49);
        context.quadraticCurveTo(-10, -66, 2, -63);
        context.quadraticCurveTo(14, -60, 11, -47);
        context.lineTo(7, -53);
        context.lineTo(-4, -56);
        context.closePath();
        context.fill();
        context.strokeStyle = "#c69a5e";
        context.lineWidth = 2;
        context.beginPath();
        context.moveTo(-6, -58);
        context.quadraticCurveTo(2, -63, 9, -57);
        context.stroke();
        context.fillStyle = "#33211a";
        context.beginPath();
        context.arc(4, -49, 1, 0, Math.PI * 2);
        context.fill();

        context.fillStyle = "#6b4828";
        context.fillRect(20, -27, 9, 12);
        context.strokeStyle = "#d4ab67";
        context.lineWidth = 1.5;
        context.strokeRect(20, -27, 9, 12);
        context.strokeStyle = "#d4ab67";
        context.lineWidth = 1.5;
        context.beginPath();
        context.arc(24.5, -27, 3.8, Math.PI, 0);
        context.stroke();
        context.fillStyle = "#ffda88";
        context.beginPath();
        context.arc(24.5, -21, 2, 0, Math.PI * 2);
        context.fill();
        context.restore();
    }

    function updatePlayer(delta) {
        const movingLeft = player.keys.has("arrowleft") || player.keys.has("a");
        const movingRight = player.keys.has("arrowright") || player.keys.has("d");
        const direction = Number(movingRight) - Number(movingLeft);
        if (direction !== 0) {
            player.facing = direction;
        }

        const targetVelocity = direction * 225;
        player.velocityX += (targetVelocity - player.velocityX) * Math.min(1, delta * 10);
        if (Math.abs(player.velocityX) < 1 && direction === 0) {
            player.velocityX = 0;
        }

        player.x += player.velocityX * delta;
        if (player.x < 34 || player.x > scene.width - 34) {
            player.x = Math.max(34, Math.min(scene.width - 34, player.x));
            player.velocityX = 0;
        }
        player.walkPhase += Math.abs(player.velocityX) * delta * 0.05;
    }

    function updateSensors(delta) {
        const aimLeft = sensorAimKeys.has("j") || sensorAimKeys.has("arrowup");
        const aimRight = sensorAimKeys.has("l") || sensorAimKeys.has("arrowdown");
        const direction = Number(aimRight) - Number(aimLeft);
        const sensor = sensors[activeSensorIndex];
        sensor.angle = Math.max(
            -Math.PI + 0.28,
            Math.min(-0.28, sensor.angle + direction * 1.35 * delta)
        );
        updateSensorReadings();
    }

    function updateSensorReadings() {
        for (let i = 0; i < sensors.length; i += 1) {
            const sensor = sensors[i];
            const originX = player.x + sensor.offsetX;
            const originY = player.floorY - 38;
            const targetAngle = Math.atan2(
                sensor.source.y - originY,
                sensor.source.x - originX
            );
            const angleDifference = Math.atan2(
                Math.sin(sensor.angle - targetAngle),
                Math.cos(sensor.angle - targetAngle)
            );
            const previousDetection = sensor.detected;
            sensor.intensity = Math.max(0, 1 - Math.abs(angleDifference) / 0.42);
            sensor.detected = sensor.intensity >= 0.9;

            const ui = sensorCards[i];
            const isSelected = i === activeSensorIndex;
            const reading = sensor.detected
                ? "HEAT SOURCE FOUND"
                : sensor.intensity >= 0.62
                    ? "STRONG HEAT"
                    : sensor.intensity >= 0.34
                        ? "WARM SIGNAL"
                        : sensor.intensity >= 0.1
                            ? "FAINT SIGNAL"
                            : "SEARCHING";
            ui.card.classList.toggle("is-selected", isSelected);
            ui.card.classList.toggle("is-detected", sensor.detected);
            ui.selection.textContent = isSelected ? "SELECTED" : "STANDBY";
            ui.direction.textContent = getSensorDirection(sensor.angle);
            ui.reading.textContent = reading;
            ui.meter.setAttribute("aria-valuenow", String(Math.round(sensor.intensity * 100)));
            ui.meter.setAttribute("aria-valuetext", `${Math.round(sensor.intensity * 100)} percent`);
            ui.meterFill.style.width = `${Math.round(sensor.intensity * 100)}%`;

            if (sensor.detected && !previousDetection) {
                puzzle.sourcesFound[i] = true;
                advancePuzzleProgress();
                status.textContent = `Node ${sensor.id} detects a hidden heat source!`;
            } else if (!sensor.detected && previousDetection) {
                status.textContent = `Node ${sensor.id} lost the heat signal.`;
            }
        }
    }

    function getSensorDirection(angle) {
        const deviation = angle + Math.PI / 2;
        const degrees = Math.round(Math.abs(deviation) * (180 / Math.PI));
        if (degrees < 2) {
            return "UP";
        }
        return `${deviation < 0 ? "LEFT" : "RIGHT"} ${degrees}°`;
    }

    function drawInstrumentReadout() {
        context.save();
        context.fillStyle = "rgb(25 17 12 / 88%)";
        context.fillRect(24, 21, 174, 56);
        context.strokeStyle = "#a77a43";
        context.lineWidth = 2;
        context.strokeRect(24, 21, 174, 56);
        context.fillStyle = "#dfb971";
        context.font = "11px Arial";
        context.textAlign = "left";
        context.fillText("THERMAL RESPONSE", 37, 42);
        context.fillStyle = "#f0e2c6";
        context.font = "bold 16px Georgia";
        context.fillText(scene.started ? "LISTENING..." : "STANDBY", 37, 64);
        context.restore();
    }

    async function playChimeSound(frequency) {
        if (typeof window.AudioContext !== "function") {
            status.textContent = "The chime rang, but audio is unavailable in this browser.";
            return;
        }
        if (!audioContext) {
            audioContext = new window.AudioContext();
        }
        if (audioContext.state === "suspended") {
            await audioContext.resume();
        }

        const now = audioContext.currentTime;
        const partials = [
            { ratio: 1, volume: 0.2, decay: 2.2 },
            { ratio: 2.76, volume: 0.075, decay: 1.4 },
            { ratio: 5.4, volume: 0.035, decay: 0.9 }
        ];
        for (const partial of partials) {
            const oscillator = audioContext.createOscillator();
            const gain = audioContext.createGain();
            oscillator.type = "sine";
            oscillator.frequency.setValueAtTime(frequency * partial.ratio, now);
            gain.gain.setValueAtTime(0.0001, now);
            gain.gain.exponentialRampToValueAtTime(partial.volume, now + 0.01);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + partial.decay);
            oscillator.connect(gain);
            gain.connect(audioContext.destination);
            oscillator.start(now);
            oscillator.stop(now + partial.decay + 0.02);
        }
    }

    function coordinatePuzzle(chime) {
        if (puzzle.stage === 0) {
            return "Aim Node 1 at Chamber A to reveal its heat before ringing the chime.";
        }
        if (puzzle.stage === 2) {
            return "Aim Node 2 at Chamber B to reveal its heat before ringing the chime.";
        }
        if (puzzle.stage === 4) {
            return "The attic puzzle is solved. The chime echoes through the workshop.";
        }

        const isFirstChamber = puzzle.stage === 1;
        const expectedChimeId = isFirstChamber ? 1 : 2;
        const requiredPhase = isFirstChamber ? "expanding" : "contracting";
        const requiredDirection = isFirstChamber ? "left" : "right";
        const chamberName = isFirstChamber ? "Chamber A" : "Chamber B";

        if (chime.id !== expectedChimeId) {
            return `Use the ${isFirstChamber ? "left" : "right"} chime for ${chamberName}.`;
        }
        if (ambient.phase !== requiredPhase) {
            return `Wait for the attic to begin ${requiredPhase === "expanding" ? "expanding" : "contracting"}.`;
        }
        if (getPendulumDirection() !== requiredDirection) {
            return `Wait for the pendulum to swing ${requiredDirection}.`;
        }

        puzzle.stage += 1;
        advancePuzzleProgress();
        if (puzzle.stage === 4) {
            return "Both chambers synchronized! The attic puzzle is solved.";
        }
        return puzzle.stage === 3
            ? `${chamberName} synchronized! Node 2 is ready; ring the right chime at the correct time.`
            : `${chamberName} synchronized! Now tune Node 2 to Chamber B.`;
    }

    function activateNearestChime() {
        let closestChime = null;
        let closestDistance = Infinity;
        for (const chime of chimes) {
            const distance = Math.abs(player.x - chime.x);
            if (distance < closestDistance) {
                closestChime = chime;
                closestDistance = distance;
            }
        }
        if (!closestChime || closestDistance >= 70) {
            status.textContent = "Move beside a chime, then press E to ring it.";
            return;
        }
        if (scene.elapsed < closestChime.nextAvailableAt) {
            status.textContent = "The chime is still resonating.";
            return;
        }

        closestChime.ringingUntil = scene.elapsed + chimeDuration;
        closestChime.nextAvailableAt = scene.elapsed + 0.55;
        status.textContent = coordinatePuzzle(closestChime);
        playChimeSound(closestChime.frequency).catch((error) => {
            status.textContent = "The chime rang, but the sound could not be played.";
            console.error("Could not play the mechanical chime.", error);
        });
    }

    function animate(timestamp) {
        if (!scene.started) {
            return;
        }
        let delta = 0;
        if (scene.lastFrame) {
            delta = Math.min((timestamp - scene.lastFrame) / 1000, 0.05);
        }
        scene.elapsed += delta;
        updatePlayer(delta);
        updateSensors(delta);
        scene.lastFrame = timestamp;
        drawScene();
        scene.animationId = window.requestAnimationFrame(animate);
    }

    const movementKeys = new Set(["arrowleft", "arrowright", "a", "d"]);
    const sensorAimControls = new Set(["j", "l", "arrowup", "arrowdown"]);
    window.addEventListener("keydown", (event) => {
        const key = event.key.toLowerCase();
        if (!scene.started) {
            return;
        }
        if (key === "1" || key === "2") {
            event.preventDefault();
            if (!event.repeat) {
                activeSensorIndex = Number(key) - 1;
                status.textContent = `Node ${key} selected. Aim with J / L or Up / Down.`;
                updateSensorReadings();
                drawScene();
            }
            return;
        }
        if (key === "e") {
            event.preventDefault();
            if (!event.repeat) {
                activateNearestChime();
            }
            return;
        }
        if (sensorAimControls.has(key)) {
            event.preventDefault();
            sensorAimKeys.add(key);
            return;
        }
        if (!movementKeys.has(key)) {
            return;
        }
        event.preventDefault();
        player.keys.add(key);
    });

    window.addEventListener("keyup", (event) => {
        const key = event.key.toLowerCase();
        player.keys.delete(key);
        sensorAimKeys.delete(key);
    });

    window.addEventListener("blur", () => {
        player.keys.clear();
        sensorAimKeys.clear();
    });

    startButton.addEventListener("click", () => {
        scene.started = !scene.started;
        if (scene.started) {
            status.textContent = "The pendulum is listening...";
            startButton.textContent = "Pause game";
            scene.lastFrame = 0;
            scene.animationId = window.requestAnimationFrame(animate);
        } else {
            status.textContent = "Game paused";
            startButton.textContent = "Resume game";
            player.keys.clear();
            sensorAimKeys.clear();
            player.velocityX = 0;
            window.cancelAnimationFrame(scene.animationId);
            drawScene();
        }
    });

    playButton.addEventListener("click", () => {
        startScreen.hidden = true;
        gameContent.removeAttribute("inert");
        startButton.click();
        startButton.focus();
    });

    instructionsButton.addEventListener("click", () => {
        instructionsDialog.showModal();
    });

    closeInstructionsButton.addEventListener("click", () => {
        instructionsDialog.close();
    });

    window.addEventListener("resize", resizeCanvas);
    updatePuzzleDisplay();
    updateSensorReadings();
    resizeCanvas();
})();
