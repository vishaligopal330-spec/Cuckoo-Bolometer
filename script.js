"use strict";

(() => {
    const canvas = document.getElementById("game-canvas");
    const status = document.getElementById("game-status");
    const startButton = document.getElementById("start-button");
    const gameContent = document.getElementById("game-content");
    const startScreen = document.getElementById("start-screen");
    const playButton = document.getElementById("play-button");
    const restartButton = document.getElementById("restart-button");
    const instructionsButton = document.getElementById("instructions-button");
    const instructionsDialog = document.getElementById("instructions-dialog");
    const closeInstructionsButton = document.getElementById("close-instructions");
    const soundToggleButton = document.getElementById("sound-toggle");
    const context = canvas.getContext("2d");
    const scoreValue = document.getElementById("score-value");
    const activeNodeCountLabel = document.getElementById("active-node-count");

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
        halfWidth: 17,
        facing: 1,
        velocityX: 0,
        walkPhase: 0,
        keys: new Set(),
        targetX: null
    };

    const gravity = 980;
    const pendulumLength = 252;
    const pendulumAmplitude = 0.44;
    const pendulumFrequency = Math.sqrt(gravity / pendulumLength);
    const cuckooWeights = [
        { anchorX: 260, x: 260, y: 265, phase: 0, horizontalPhase: 0, speed: 1.15, horizontalSpeed: 0.72, swingWidth: 104 },
        { anchorX: 700, x: 700, y: 265, phase: Math.PI * 0.78, horizontalPhase: 0.16, speed: 0.96, horizontalSpeed: 0.46, swingWidth: 86 }
    ];
    const sensors = [
        { id: 1, offsetX: -12, angle: -Math.PI / 2, source: { x: 347, y: 310 }, activePhases: ["expanding", "hotHold"], intensity: 0, lockProgress: 0, detected: false, discovered: false, blocked: false, blocker: null },
        { id: 2, offsetX: -4, angle: -Math.PI / 2, source: { x: 665, y: 320 }, activePhases: ["contracting", "coldHold"], intensity: 0, lockProgress: 0, detected: false, discovered: false, blocked: false, blocker: null },
        { id: 3, offsetX: 4, angle: -Math.PI / 2, source: { x: 260, y: 265 }, activePhases: ["pulseRise"], intensity: 0, lockProgress: 0, detected: false, discovered: false, blocked: false, blocker: null },
        { id: 4, offsetX: 12, angle: -Math.PI / 2, source: { x: 700, y: 265 }, activePhases: ["pulseFall"], intensity: 0, lockProgress: 0, detected: false, discovered: false, blocked: false, blocker: null }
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
    const score = { total: 0, awards: new Set() };
    const level = { number: 1, sourcesFound: [false, false], completionSoundPlayed: false };
    const levelLabel = document.getElementById("level-label");
    const levelStepLabel = document.getElementById("level-step");
    const levelInstruction = document.getElementById("level-instruction");
    const levelProgress = document.getElementById("level-progress");
    const levelProgressText = document.getElementById("level-progress-text");
    const levelProgressFill = document.getElementById("level-progress-fill");
    const gamePanel = document.querySelector(".game-panel");
    const controlHint = document.getElementById("control-hint");
    const nextLevelButton = document.getElementById("next-level-button");
    const pendulumMotionLabel = document.getElementById("pendulum-motion");
    const sensorAimKeys = new Set();
    let activeSensorIndex = 0;
    const chimeDuration = 1.6;
    const chimes = [
        { id: 1, x: 255, y: 378, frequency: 523.25, ringingUntil: 0, nextAvailableAt: 0 },
        { id: 2, x: 755, y: 378, frequency: 659.25, ringingUntil: 0, nextAvailableAt: 0 }
    ];
    const solidObjects = [
        ...chimes.map((chime) => ({
            left: chime.x - 20,
            right: chime.x + 20,
            top: chime.y - 38,
            bottom: chime.y + 9
        })),
        { left: 69, right: 87, top: 364, bottom: 396 },
        { left: 865, right: 883, top: 364, bottom: 396 }
    ];
    let audioContext = null;
    const sound = {
        enabled: true,
        output: null,
        pendulumNoise: null,
        nextTickAt: 0,
        nextSwingAt: 0,
        tickCount: 0
    };

    function resizeCanvas() {
        const bounds = canvas.getBoundingClientRect();
        if (bounds.width <= 0 || bounds.height <= 0) {
            return;
        }
        const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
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
        drawCuckooWeights();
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
        if (level.number === 1) {
            const cycle = (scene.elapsed / 40) * Math.PI * 2;
            ambient.temperature = 24 + Math.sin(cycle) * 12;
            ambient.phase = Math.cos(cycle) >= 0 ? "expanding" : "contracting";
        } else {
            updateAdvancedAmbient();
        }
        ambient.progress = (ambient.temperature - ambient.minimum) /
            (ambient.maximum - ambient.minimum);
        const phaseLabels = {
            expanding: "EXPANDING · WARMING",
            hotHold: "EXPANDED · HOT HOLD",
            contracting: "CONTRACTING · COOLING",
            coldHold: "CONTRACTED · COLD HOLD",
            pulseRise: "HEAT PULSE · RISING",
            pulseFall: "HEAT PULSE · FALLING"
        };
        const phaseText = phaseLabels[ambient.phase];
        const value = ambient.temperature.toFixed(1);
        const levelText = String(level.number);
        const expanding = ambient.phase === "expanding" || ambient.phase === "hotHold" || ambient.phase === "pulseRise";
        const contracting = ambient.phase === "contracting" || ambient.phase === "coldHold" || ambient.phase === "pulseFall";
        if (ambientPanel.dataset.level !== levelText) {
            ambientPanel.dataset.level = levelText;
        }
        if (ambientPanel.dataset.phase !== ambient.phase) {
            ambientPanel.dataset.phase = ambient.phase;
            ambientPanel.classList.toggle("is-expanding", expanding);
            ambientPanel.classList.toggle("is-contracting", contracting);
        }
        const temperatureText = `${value} °C`;
        if (ambientTemperatureLabel.textContent !== temperatureText) {
            ambientTemperatureLabel.textContent = temperatureText;
        }
        if (ambientPhaseLabel.textContent !== phaseText) {
            ambientPhaseLabel.textContent = phaseText;
        }
        const meterWidth = `${Math.round(ambient.progress * 100)}%`;
        if (ambientMeterFill.style.width !== meterWidth) {
            ambientMeterFill.style.width = meterWidth;
        }
        const roundedTemperature = String(Math.round(ambient.temperature));
        if (ambientMeter.getAttribute("aria-valuenow") !== roundedTemperature) {
            ambientMeter.setAttribute("aria-valuenow", roundedTemperature);
        }
        const temperatureDescription = `${value} degrees Celsius, ${ambient.phase}`;
        if (ambientMeter.getAttribute("aria-valuetext") !== temperatureDescription) {
            ambientMeter.setAttribute("aria-valuetext", temperatureDescription);
        }
    }

    function updateAdvancedAmbient() {
        const cycleTime = scene.elapsed % 30;
        const ease = (progress) => (1 - Math.cos(progress * Math.PI)) / 2;

        if (cycleTime < 6) {
            ambient.temperature = 12 + 24 * ease(cycleTime / 6);
            ambient.phase = "expanding";
        } else if (cycleTime < 8) {
            ambient.temperature = 36;
            ambient.phase = "hotHold";
        } else if (cycleTime < 14) {
            ambient.temperature = 36 - 24 * ease((cycleTime - 8) / 6);
            ambient.phase = "contracting";
        } else if (cycleTime < 16) {
            ambient.temperature = 12;
            ambient.phase = "coldHold";
        } else if (cycleTime < 20) {
            ambient.temperature = 12 + 18 * ease((cycleTime - 16) / 4);
            ambient.phase = "pulseRise";
        } else if (cycleTime < 23) {
            ambient.temperature = 30 - 18 * ease((cycleTime - 20) / 3);
            ambient.phase = "pulseFall";
        } else {
            ambient.temperature = 12;
            ambient.phase = "coldHold";
        }
    }

    function updateCuckooWeights() {
        for (let i = 0; i < cuckooWeights.length; i += 1) {
            const weight = cuckooWeights[i];
            weight.x = weight.anchorX + Math.sin(scene.elapsed * weight.horizontalSpeed + weight.horizontalPhase) * weight.swingWidth;
            weight.y = 265 + Math.sin(scene.elapsed * weight.speed + weight.phase) * 46;
            sensors[i + 2].source.x = weight.x;
            sensors[i + 2].source.y = weight.y;
        }
    }

    function getWeightBlocker(originX, originY, targetX, targetY, sensorIndex) {
        const segmentX = targetX - originX;
        const segmentY = targetY - originY;
        const segmentLengthSquared = segmentX * segmentX + segmentY * segmentY;

        for (let i = 0; i < cuckooWeights.length; i += 1) {
            if (sensorIndex === i + 2) {
                continue;
            }

            const weight = cuckooWeights[i];
            const projection = (
                (weight.x - originX) * segmentX +
                (weight.y - originY) * segmentY
            ) / segmentLengthSquared;
            if (projection < 0.06 || projection > 1) {
                continue;
            }

            const closestX = originX + projection * segmentX;
            const closestY = originY + projection * segmentY;
            if (Math.hypot(weight.x - closestX, weight.y - closestY) <= 23) {
                return { weight, x: closestX, y: closestY };
            }
        }

        return null;
    }

    function updateLevelDisplay() {
        const foundCount = level.sourcesFound.filter(Boolean).length;
        const activeCount = getActiveSensorCount();
        const complete = foundCount === activeCount;
        activeNodeCountLabel.textContent = `${activeCount} ACTIVE NODES`;
        if (complete) {
            if (level.number === 1) {
                awardPoints(150, "level-1-complete");
            } else {
                awardPoints(250, "level-2-puzzle");
                awardPoints(200, "level-2-complete");
            }
            if (!level.completionSoundPlayed) {
                level.completionSoundPlayed = true;
                playPuzzleCompletionSound(level.number).catch(reportAudioError);
            }
        }
        const levelName = `LEVEL ${level.number}`;
        levelLabel.textContent = complete ? `${levelName} · COMPLETE` : `${levelName} · ${level.number === 1 ? "INTRODUCTION" : "ADVANCED"}`;
        gamePanel.classList.toggle("is-level-two", level.number === 2);
        nextLevelButton.hidden = level.number !== 1 || !complete;
        levelStepLabel.textContent = complete
            ? `${levelName} · COMPLETE`
            : `${levelName} · ${level.number === 1 ? "HEAT HUNT" : "MOVING HEAT HUNT"}`;
        levelInstruction.textContent = complete
            ? level.number === 1
                ? "Wonderful work! Both heat sources are found. Level 2 is now unlocked."
                : "All four sources are found! You tracked the cuckoo weights through every heat phase."
            : level.number === 1
                ? "Node 1 scans left; Node 2 scans right. Select with 1 / 2 or click a node card. Aim with J / L, ↑ / ↓, or click the attic; click the floor to move."
                : "Node 1 detects during expansion; Node 2 during contraction. Nodes 3–4 track weights during heat pulses. Select a node, follow its phase, and click the attic to aim. Click the floor or use A / D to reposition if blocked.";
        levelProgressText.textContent = `${foundCount} / ${activeCount} SOURCES FOUND`;
        levelProgressFill.style.width = `${(foundCount / activeCount) * 100}%`;
        levelProgress.setAttribute("aria-valuemax", String(activeCount));
        levelProgress.setAttribute("aria-valuenow", String(foundCount));
        levelProgress.setAttribute("aria-valuetext", `${foundCount} of ${activeCount} heat sources found`);
        controlHint.textContent = level.number === 1
            ? "MOVE A / D OR CLICK FLOOR · SELECT NODE 1 / 2 · AIM J / L OR CLICK ATTIC · CHIME E"
            : "MOVE A / D OR CLICK FLOOR · SELECT NODE 1–4 · AIM J / L OR CLICK ATTIC · CHIME E";
        for (let i = 0; i < sensors.length; i += 1) {
            sensorCards[i].card.hidden = i >= activeCount;
        }
        updateSensorReadings(0);
    }

    function awardPoints(points, awardId) {
        if (score.awards.has(awardId)) {
            return;
        }

        score.awards.add(awardId);
        score.total += points;
        scoreValue.textContent = score.total.toLocaleString();
    }

    function getActiveSensorCount() {
        return level.number === 1 ? 2 : 4;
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
        if (pendulumMotionLabel.textContent !== label) {
            pendulumMotionLabel.textContent = label;
        }
        const isLeft = direction === "left";
        const isRight = direction === "right";
        const isTurning = direction === "turning";
        if (pendulumMotionLabel.classList.contains("is-left") !== isLeft) {
            pendulumMotionLabel.classList.toggle("is-left", isLeft);
        }
        if (pendulumMotionLabel.classList.contains("is-right") !== isRight) {
            pendulumMotionLabel.classList.toggle("is-right", isRight);
        }
        if (pendulumMotionLabel.classList.contains("is-turning") !== isTurning) {
            pendulumMotionLabel.classList.toggle("is-turning", isTurning);
        }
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

    function drawCuckooWeights() {
        if (level.number !== 2) {
            return;
        }

        for (let i = 0; i < cuckooWeights.length; i += 1) {
            const weight = cuckooWeights[i];
            const sensor = sensors[i + 2];
            const anchorY = 150;
            const chainTop = anchorY;
            const chainBottom = weight.y - 20;

            context.save();
            context.strokeStyle = "#392818";
            context.lineWidth = 5;
            context.beginPath();
            context.moveTo(weight.anchorX, chainTop);
            context.lineTo(weight.x, chainBottom);
            context.stroke();

            context.strokeStyle = "#c29a5b";
            context.lineWidth = 1.5;
            context.beginPath();
            context.moveTo(weight.anchorX, chainTop);
            context.lineTo(weight.x, chainBottom);
            context.stroke();

            const pulse = sensor.discovered ? 0.38 : sensor.intensity * 0.22;
            if (pulse > 0) {
                const glow = context.createRadialGradient(
                    weight.x,
                    weight.y,
                    2,
                    weight.x,
                    weight.y,
                    48
                );
                glow.addColorStop(0, `rgba(255, 190, 90, ${pulse})`);
                glow.addColorStop(1, "rgba(255, 120, 45, 0)");
                context.fillStyle = glow;
                context.beginPath();
                context.arc(weight.x, weight.y, 48, 0, Math.PI * 2);
                context.fill();
            }

            const blocking = sensors.some((candidate) => candidate.blocker && candidate.blocker.weight === weight);
            if (blocking) {
                context.strokeStyle = "rgb(255 116 73 / 90%)";
                context.lineWidth = 2;
                context.beginPath();
                context.arc(weight.x, weight.y, 25, 0, Math.PI * 2);
                context.stroke();
            }

            const body = context.createLinearGradient(weight.x - 19, 0, weight.x + 19, 0);
            body.addColorStop(0, "#654021");
            body.addColorStop(0.45, "#d5a45a");
            body.addColorStop(1, "#704725");
            context.fillStyle = body;
            context.beginPath();
            context.moveTo(weight.x - 9, weight.y - 18);
            context.lineTo(weight.x + 9, weight.y - 18);
            context.lineTo(weight.x + 17, weight.y + 3);
            context.lineTo(weight.x + 11, weight.y + 17);
            context.lineTo(weight.x, weight.y + 23);
            context.lineTo(weight.x - 11, weight.y + 17);
            context.lineTo(weight.x - 17, weight.y + 3);
            context.closePath();
            context.fill();
            context.strokeStyle = "#efcf8b";
            context.lineWidth = 2;
            context.stroke();

            context.strokeStyle = "rgb(65 39 19 / 80%)";
            context.lineWidth = 1.5;
            for (let band = -8; band <= 8; band += 8) {
                context.beginPath();
                context.moveTo(weight.x - 11 + Math.abs(band) * 0.35, weight.y + band);
                context.lineTo(weight.x + 11 - Math.abs(band) * 0.35, weight.y + band);
                context.stroke();
            }
            context.fillStyle = "#f5d894";
            context.beginPath();
            context.arc(weight.x, weight.y + 2, 3, 0, Math.PI * 2);
            context.fill();
            context.fillStyle = "#c4a170";
            context.font = "8px Arial";
            context.textAlign = "center";
            context.fillText(`WEIGHT ${i + 1}`, weight.x, weight.y + 34);
            context.restore();
        }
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
        for (let i = 0; i < getActiveSensorCount(); i += 1) {
            const sensor = sensors[i];
            const selected = i === activeSensorIndex;
            const originX = player.x + sensor.offsetX;
            const originY = player.floorY - 38;
            const beamLength = 420;
            const endX = originX + Math.cos(sensor.angle) * beamLength;
            const endY = originY + Math.sin(sensor.angle) * beamLength;
            const beam = context.createLinearGradient(originX, originY, endX, endY);
            const beamColor = sensor.blocked
                ? "255, 116, 73"
                : selected ? "244, 211, 145" : "120, 180, 165";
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

            if (sensor.blocked && sensor.blocker) {
                context.save();
                context.strokeStyle = "#ff7449";
                context.lineWidth = 3;
                context.beginPath();
                context.moveTo(sensor.blocker.x - 7, sensor.blocker.y - 7);
                context.lineTo(sensor.blocker.x + 7, sensor.blocker.y + 7);
                context.moveTo(sensor.blocker.x + 7, sensor.blocker.y - 7);
                context.lineTo(sensor.blocker.x - 7, sensor.blocker.y + 7);
                context.stroke();
                context.restore();
            }

            if (sensor.discovered || sensor.intensity > 0.62) {
                const reveal = sensor.discovered ? 0.8 : sensor.intensity * 0.35;
                const glow = context.createRadialGradient(
                    sensor.source.x,
                    sensor.source.y,
                    1,
                    sensor.source.x,
                    sensor.source.y,
                    sensor.discovered ? 38 : 28
                );
                glow.addColorStop(0, `rgba(255, 207, 123, ${reveal})`);
                glow.addColorStop(0.42, "rgba(255, 135, 62, 0.2)");
                glow.addColorStop(1, "rgba(255, 135, 62, 0)");
                context.beginPath();
                context.fillStyle = glow;
                context.arc(sensor.source.x, sensor.source.y, sensor.discovered ? 38 : 28, 0, Math.PI * 2);
                context.fill();
                if (sensor.discovered) {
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
        for (let i = 0; i < getActiveSensorCount(); i += 1) {
            const selected = i === activeSensorIndex;
            context.fillStyle = selected ? "#f5d58b" : "#7ba99b";
            context.beginPath();
            context.arc(sensors[i].offsetX, -37, selected ? 4 : 3, 0, Math.PI * 2);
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
        let direction = Number(movingRight) - Number(movingLeft);
        if (direction !== 0) {
            player.targetX = null;
        } else if (player.targetX !== null) {
            const distanceToTarget = player.targetX - player.x;
            if (Math.abs(distanceToTarget) < 4) {
                player.targetX = null;
                player.velocityX = 0;
            } else {
                direction = Math.sign(distanceToTarget);
            }
        }
        if (direction !== 0) {
            player.facing = direction;
        }

        const targetVelocity = direction * 225;
        player.velocityX += (targetVelocity - player.velocityX) * Math.min(1, delta * 10);
        if (Math.abs(player.velocityX) < 1 && direction === 0) {
            player.velocityX = 0;
        }

        let nextX = player.x + player.velocityX * delta;
        if (player.targetX !== null && (player.targetX - player.x) * (player.targetX - nextX) <= 0) {
            nextX = player.targetX;
        }
        const collisionX = resolvePlayerCollisions(nextX);
        if (Math.abs(collisionX - nextX) > 0.01) {
            player.velocityX = 0;
            player.targetX = null;
        }
        player.x = collisionX;
        if (player.targetX !== null && Math.abs(player.x - player.targetX) < 1) {
            player.targetX = null;
            player.velocityX = 0;
        }
        player.walkPhase += Math.abs(player.velocityX) * delta * 0.05;
    }

    function resolvePlayerCollisions(nextX) {
        let resolvedX = Math.max(
            34,
            Math.min(scene.width - 34, nextX)
        );
        const playerTop = player.floorY - 64;

        for (const object of solidObjects) {
            if (playerTop >= object.bottom || player.floorY <= object.top) {
                continue;
            }

            const leftEdge = object.left - player.halfWidth;
            const rightEdge = object.right + player.halfWidth;
            if (resolvedX > leftEdge && resolvedX < rightEdge) {
                resolvedX = player.x <= leftEdge
                    ? leftEdge
                    : player.x >= rightEdge
                        ? rightEdge
                        : player.x - leftEdge <= rightEdge - player.x
                            ? leftEdge
                            : rightEdge;
            }
        }

        return resolvedX;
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
        updateSensorReadings(delta);
    }

    function updateSensorReadings(delta) {
        const activeCount = getActiveSensorCount();
        for (let i = 0; i < activeCount; i += 1) {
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
            const alignment = Math.max(
                0,
                1 - Math.abs(angleDifference) / (level.number === 1 ? 0.42 : 0.62)
            );
            const phaseActive = level.number === 1 || sensor.activePhases.includes(ambient.phase);
            const wasBlocked = sensor.blocked;
            const beamLength = Math.hypot(
                sensor.source.x - originX,
                sensor.source.y - originY
            );
            sensor.blocker = level.number === 2 && !sensor.discovered && alignment >= 0.35
                ? getWeightBlocker(
                    originX,
                    originY,
                    originX + Math.cos(sensor.angle) * beamLength,
                    originY + Math.sin(sensor.angle) * beamLength,
                    i
                )
                : null;
            sensor.blocked = Boolean(sensor.blocker);
            sensor.intensity = sensor.blocked
                ? 0
                : alignment * (phaseActive ? 1 : 0.28);
            if (level.number === 1) {
                sensor.detected = sensor.intensity >= 0.9;
            } else {
                if (sensor.blocked) {
                    sensor.lockProgress = 0;
                } else if (phaseActive && sensor.intensity >= 0.8) {
                    sensor.lockProgress = Math.min(0.65, sensor.lockProgress + delta);
                } else {
                    sensor.lockProgress = Math.max(0, sensor.lockProgress - delta * 0.45);
                }
                sensor.detected = sensor.lockProgress >= 0.65;
            }

            const ui = sensorCards[i];
            const isSelected = i === activeSensorIndex;
            let reading = "SEARCHING";
            if (sensor.discovered) {
                reading = "HEAT SOURCE FOUND";
            } else if (sensor.blocked) {
                reading = "WEIGHT BLOCKING · MOVE";
            } else if (level.number === 2 && !phaseActive) {
                reading = "WAIT FOR PHASE";
            } else if (level.number === 2 && sensor.lockProgress > 0) {
                reading = `LOCKING ${Math.round((sensor.lockProgress / 0.65) * 100)}%`;
            } else if (sensor.intensity >= 0.62) {
                reading = "STRONG HEAT";
            } else if (sensor.intensity >= 0.34) {
                reading = "WARM SIGNAL";
            } else if (sensor.intensity >= 0.1) {
                reading = "FAINT SIGNAL";
            }
            ui.card.classList.toggle("is-selected", isSelected);
            ui.card.setAttribute("aria-pressed", String(isSelected));
            ui.card.classList.toggle("is-detected", sensor.discovered);
            ui.card.classList.toggle(
                "is-locking",
                level.number === 2 && !sensor.discovered && sensor.lockProgress > 0
            );
            ui.card.classList.toggle("is-blocked", sensor.blocked);
            ui.selection.textContent = isSelected ? "SELECTED" : "STANDBY";
            ui.direction.textContent = getSensorDirection(sensor.angle);
            ui.reading.textContent = reading;
            const meterValue = sensor.blocked
                ? 0
                : level.number === 2 && !sensor.discovered
                    ? Math.max(sensor.intensity, sensor.lockProgress / 0.65)
                    : sensor.intensity;
            ui.meter.setAttribute("aria-valuenow", String(Math.round(meterValue * 100)));
            ui.meter.setAttribute(
                "aria-valuetext",
                sensor.blocked
                    ? `Blocked by cuckoo weight ${cuckooWeights.indexOf(sensor.blocker.weight) + 1}; move to clear the beam`
                    : level.number === 2 && !phaseActive
                        ? `Waiting for ${ambient.phase} temperature phase`
                        : `${Math.round(meterValue * 100)} percent heat signal`
            );
            ui.meterFill.style.width = `${Math.round(meterValue * 100)}%`;

            if (isSelected && sensor.blocked !== wasBlocked) {
                status.textContent = sensor.blocked
                    ? `Cuckoo weight blocks Node ${sensor.id}. Move A / D to clear its beam.`
                    : `Node ${sensor.id} beam is clear. Re-aim to reacquire the heat source.`;
            }

            if (sensor.detected && !sensor.discovered) {
                sensor.discovered = true;
                level.sourcesFound[i] = true;
                awardPoints(100, `heat-source-${level.number}-${i + 1}`);
                updateLevelDisplay();
                const sourceNames = ["Chamber A", "Chamber B", "Cuckoo weight 1", "Cuckoo weight 2"];
                const remaining = activeCount - level.sourcesFound.filter(Boolean).length;
                status.textContent = remaining === 0
                    ? level.number === 1
                        ? `Both sources found! +100 points; Level 1 complete bonus +150.`
                        : `Puzzle solved! +100 points; puzzle bonus +250; Level 2 bonus +200.`
                    : `${sourceNames[i]} detected! +100 points. ${remaining} left to find.`;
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
        if (!sound.enabled) {
            return;
        }
        const context = await resumeAudio();
        if (sound.enabled) {
            scheduleBell(frequency, context.currentTime, 1, 1);
        }
    }

    function getAudioContext() {
        if (typeof window.AudioContext !== "function") {
            throw new Error("Web Audio API is not supported in this browser.");
        }
        if (!audioContext) {
            audioContext = new window.AudioContext();
            sound.output = audioContext.createGain();
            sound.output.gain.setValueAtTime(sound.enabled ? 0.72 : 0, audioContext.currentTime);
            sound.output.connect(audioContext.destination);

            const noiseFrames = Math.floor(audioContext.sampleRate * 0.2);
            sound.pendulumNoise = audioContext.createBuffer(1, noiseFrames, audioContext.sampleRate);
            const noiseData = sound.pendulumNoise.getChannelData(0);
            for (let i = 0; i < noiseData.length; i += 1) {
                noiseData[i] = (Math.random() * 2 - 1) * (1 - i / noiseData.length);
            }
        }
        return audioContext;
    }

    async function resumeAudio() {
        if (!sound.enabled) {
            return null;
        }
        const context = getAudioContext();
        if (context.state === "suspended") {
            await context.resume();
        }
        return context;
    }

    function startAmbientAudio() {
        if (!scene.started || !sound.enabled || !audioContext || audioContext.state !== "running") {
            return;
        }
        sound.nextTickAt = scene.elapsed + 0.25;
        sound.nextSwingAt = scene.elapsed + Math.PI / pendulumFrequency;
    }

    function updateAmbientAudio() {
        if (!scene.started || !sound.enabled || !audioContext || audioContext.state !== "running") {
            return;
        }
        if (scene.elapsed >= sound.nextTickAt) {
            playClockTick(sound.tickCount % 2 === 0);
            sound.tickCount += 1;
            sound.nextTickAt = scene.elapsed + 0.8;
        }
        if (scene.elapsed >= sound.nextSwingAt) {
            playPendulumSwing();
            sound.nextSwingAt = scene.elapsed + Math.PI / pendulumFrequency;
        }
    }

    function playClockTick(isTick) {
        const now = audioContext.currentTime;
        const oscillator = audioContext.createOscillator();
        const envelope = audioContext.createGain();
        oscillator.type = "triangle";
        oscillator.frequency.setValueAtTime(isTick ? 1460 : 1120, now);
        envelope.gain.setValueAtTime(0.0001, now);
        envelope.gain.exponentialRampToValueAtTime(0.024, now + 0.002);
        envelope.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);
        oscillator.connect(envelope);
        envelope.connect(sound.output);
        oscillator.start(now);
        oscillator.stop(now + 0.05);
    }

    function playPendulumSwing() {
        const now = audioContext.currentTime;
        const noise = audioContext.createBufferSource();
        const filter = audioContext.createBiquadFilter();
        const envelope = audioContext.createGain();
        noise.buffer = sound.pendulumNoise;
        noise.playbackRate.setValueAtTime(0.72, now);
        filter.type = "lowpass";
        filter.frequency.setValueAtTime(780, now);
        envelope.gain.setValueAtTime(0.0001, now);
        envelope.gain.exponentialRampToValueAtTime(0.028, now + 0.035);
        envelope.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
        noise.connect(filter);
        filter.connect(envelope);
        envelope.connect(sound.output);
        noise.start(now);
        noise.stop(now + 0.21);
    }

    function scheduleBell(frequency, startAt, volumeScale, decayScale) {
        const partials = [
            { ratio: 1, volume: 0.2, decay: 2.2 },
            { ratio: 2.76, volume: 0.075, decay: 1.4 },
            { ratio: 5.4, volume: 0.035, decay: 0.9 }
        ];
        for (const partial of partials) {
            const oscillator = audioContext.createOscillator();
            const envelope = audioContext.createGain();
            const decay = partial.decay * decayScale;
            oscillator.type = "sine";
            oscillator.frequency.setValueAtTime(frequency * partial.ratio, startAt);
            envelope.gain.setValueAtTime(0.0001, startAt);
            envelope.gain.exponentialRampToValueAtTime(partial.volume * volumeScale, startAt + 0.01);
            envelope.gain.exponentialRampToValueAtTime(0.0001, startAt + decay);
            oscillator.connect(envelope);
            envelope.connect(sound.output);
            oscillator.start(startAt);
            oscillator.stop(startAt + decay + 0.02);
        }
    }

    async function playPuzzleCompletionSound(levelNumber) {
        if (!sound.enabled) {
            return;
        }
        const context = await resumeAudio();
        if (!sound.enabled) {
            return;
        }
        const notes = levelNumber === 2
            ? [523.25, 659.25, 783.99, 1046.5]
            : [523.25, 659.25, 783.99];
        const firstNoteAt = context.currentTime;
        for (let i = 0; i < notes.length; i += 1) {
            const lastNote = i === notes.length - 1;
            scheduleBell(notes[i], firstNoteAt + i * 0.17, 0.42, lastNote ? 1.4 : 0.7);
        }
    }

    function reportAudioError(error) {
        status.textContent = "Sound could not start. Check browser audio permissions or turn sound off.";
        console.error("Could not start game audio.", error);
    }

    function updateSoundToggle() {
        soundToggleButton.textContent = sound.enabled ? "Sound: On" : "Sound: Off";
        soundToggleButton.setAttribute("aria-pressed", String(sound.enabled));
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
        status.textContent = "The mechanical chime rings through the attic.";
        playChimeSound(closestChime.frequency).catch((error) => {
            status.textContent = "The chime rang, but the sound could not be played.";
            console.error("Could not play the mechanical chime.", error);
        });
    }

    function startLevelTwo() {
        if (level.number !== 1 || !level.sourcesFound.every(Boolean)) {
            return;
        }

        level.number = 2;
        level.sourcesFound = [false, false, false, false];
        level.completionSoundPlayed = false;
        scene.elapsed = 0;
        scene.lastFrame = 0;
        startAmbientAudio();
        player.x = 480;
        player.velocityX = 0;
        player.targetX = null;
        player.keys.clear();
        sensorAimKeys.clear();
        activeSensorIndex = 0;

        for (const sensor of sensors) {
            sensor.angle = -Math.PI / 2;
            sensor.intensity = 0;
            sensor.lockProgress = 0;
            sensor.detected = false;
            sensor.discovered = false;
            sensor.blocked = false;
            sensor.blocker = null;
        }
        for (const chime of chimes) {
            chime.ringingUntil = 0;
            chime.nextAvailableAt = 0;
        }

        updateAmbient();
        updateCuckooWeights();
        updateLevelDisplay();
        status.textContent = "Level 2: track the weights, watch the temperature cycle, and reposition when a beam is blocked.";
        drawScene();
    }

    function selectSensor(index) {
        if (!scene.started || index >= getActiveSensorCount()) {
            return;
        }
        activeSensorIndex = index;
        const sensor = sensors[index];
        status.textContent = sensor.blocked
            ? `Cuckoo weight blocks Node ${sensor.id}. Move A / D to clear its beam.`
            : level.number === 2
                ? `Node ${sensor.id} selected. Follow its temperature phase and build a steady lock.`
                : `Node ${sensor.id} selected. Aim with J / L or Up / Down.`;
        updateSensorReadings(0);
        drawScene();
    }

    function restartGame() {
        const wasStarted = scene.started;
        window.cancelAnimationFrame(scene.animationId);
        scene.started = wasStarted;
        scene.elapsed = 0;
        scene.lastFrame = 0;
        scene.animationId = 0;
        player.x = 480;
        player.facing = 1;
        player.velocityX = 0;
        player.walkPhase = 0;
        player.targetX = null;
        player.keys.clear();
        sensorAimKeys.clear();
        activeSensorIndex = 0;
        score.total = 0;
        score.awards.clear();
        scoreValue.textContent = "0";
        level.number = 1;
        level.sourcesFound = [false, false];
        level.completionSoundPlayed = false;
        sound.tickCount = 0;
        sound.nextTickAt = 0;
        sound.nextSwingAt = 0;
        for (const sensor of sensors) {
            sensor.angle = -Math.PI / 2;
            sensor.intensity = 0;
            sensor.lockProgress = 0;
            sensor.detected = false;
            sensor.discovered = false;
            sensor.blocked = false;
            sensor.blocker = null;
        }
        for (const chime of chimes) {
            chime.ringingUntil = 0;
            chime.nextAvailableAt = 0;
        }
        updateAmbient();
        updateCuckooWeights();
        updateLevelDisplay();
        startButton.textContent = wasStarted ? "Pause game" : "Resume game";
        status.textContent = "Fresh start. Find both hidden heat sources.";
        drawScene();
        if (wasStarted) {
            if (sound.enabled && audioContext && audioContext.state === "running") {
                startAmbientAudio();
            }
            scene.animationId = window.requestAnimationFrame(animate);
        }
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
        updateAmbient();
        updateCuckooWeights();
        updateAmbientAudio();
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
        if (/^[1-4]$/.test(key) && Number(key) <= getActiveSensorCount()) {
            event.preventDefault();
            if (!event.repeat) {
                selectSensor(Number(key) - 1);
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
        player.targetX = null;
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

    canvas.addEventListener("pointerdown", (event) => {
        if (!scene.started || event.button !== 0) {
            return;
        }
        const bounds = canvas.getBoundingClientRect();
        const x = (event.clientX - bounds.left) * scene.width / bounds.width;
        const y = (event.clientY - bounds.top) * scene.height / bounds.height;
        if (y >= player.floorY - 38) {
            player.targetX = Math.max(34, Math.min(scene.width - 34, x));
            status.textContent = "Walking to the marked spot. Click the attic to aim your selected node.";
            return;
        }
        player.targetX = null;
        const sensor = sensors[activeSensorIndex];
        const originX = player.x + sensor.offsetX;
        const originY = player.floorY - 38;
        sensor.angle = Math.max(
            -Math.PI + 0.28,
            Math.min(-0.28, Math.atan2(y - originY, x - originX))
        );
        updateSensorReadings(0);
        drawScene();
    });

    sensorCards.forEach((ui, index) => {
        ui.card.setAttribute("role", "button");
        ui.card.setAttribute("tabindex", "0");
        ui.card.setAttribute("aria-pressed", String(index === activeSensorIndex));
        ui.card.addEventListener("click", () => selectSensor(index));
        ui.card.addEventListener("keydown", (event) => {
            if ((event.key === "Enter" || event.key === " ") && !event.repeat) {
                event.preventDefault();
                selectSensor(index);
            }
        });
    });

    startButton.addEventListener("click", () => {
        scene.started = !scene.started;
        if (scene.started) {
            status.textContent = "The pendulum is listening...";
            startButton.textContent = "Pause game";
            scene.lastFrame = 0;
            resumeAudio().then(startAmbientAudio).catch(reportAudioError);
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

    soundToggleButton.addEventListener("click", () => {
        sound.enabled = !sound.enabled;
        updateSoundToggle();
        if (audioContext && sound.output) {
            sound.output.gain.setTargetAtTime(
                sound.enabled ? 0.72 : 0,
                audioContext.currentTime,
                0.025
            );
        }
        if (sound.enabled) {
            status.textContent = "Sound is on.";
            resumeAudio().then(startAmbientAudio).catch(reportAudioError);
        } else {
            status.textContent = "Sound is off.";
        }
    });

    playButton.addEventListener("click", () => {
        startScreen.hidden = true;
        gameContent.removeAttribute("inert");
        restartButton.hidden = false;
        startButton.click();
        startButton.focus();
    });

    instructionsButton.addEventListener("click", () => {
        instructionsDialog.showModal();
    });

    closeInstructionsButton.addEventListener("click", () => {
        instructionsDialog.close();
    });

    nextLevelButton.addEventListener("click", startLevelTwo);
    restartButton.addEventListener("click", restartGame);

    window.addEventListener("resize", resizeCanvas);
    updateSoundToggle();
    updateAmbient();
    updateCuckooWeights();
    updateLevelDisplay();
    updateSensorReadings(0);
    resizeCanvas();
})();
