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
        drawPendulum();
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

        context.strokeStyle = "#b18951";
        context.lineWidth = 5;
        context.beginPath();
        context.moveTo(166, 297);
        context.lineTo(166, 336);
        context.stroke();
        const smallBob = context.createRadialGradient(159, 339, 2, 166, 342, 15);
        smallBob.addColorStop(0, "#efd28c");
        smallBob.addColorStop(1, "#80552e");
        context.fillStyle = smallBob;
        context.beginPath();
        context.ellipse(166, 342, 13, 18, 0, 0, Math.PI * 2);
        context.fill();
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
        const length = 252;
        const angle = Math.sin(scene.elapsed * 1.6) * 0.44;
        const bobX = anchorX + Math.sin(angle) * length;
        const bobY = anchorY + Math.cos(angle) * length;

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

    function animate(timestamp) {
        if (!scene.started) {
            return;
        }
        if (scene.lastFrame) {
            scene.elapsed += Math.min((timestamp - scene.lastFrame) / 1000, 0.05);
        }
        scene.lastFrame = timestamp;
        drawScene();
        scene.animationId = window.requestAnimationFrame(animate);
    }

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
    resizeCanvas();
})();
