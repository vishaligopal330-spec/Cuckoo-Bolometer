"use strict";

(() => {
    const canvas = document.getElementById("game-canvas");
    const status = document.getElementById("game-status");
    const startButton = document.getElementById("start-button");
    const context = canvas.getContext("2d");

    if (!context) {
        status.textContent = "Canvas is not available in this browser.";
        startButton.disabled = true;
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
        const gradient = context.createLinearGradient(0, 0, 0, height);
        gradient.addColorStop(0, "#18232e");
        gradient.addColorStop(1, "#101720");
        context.fillStyle = gradient;
        context.fillRect(0, 0, width, height);

        drawStars();
        drawObservatory();
        drawPendulum();
        drawInstrumentReadout();
    }

    function drawStars() {
        context.save();
        for (let i = 0; i < 38; i += 1) {
            const x = (i * 193 + 61) % scene.width;
            const y = (i * 89 + 37) % 245;
            context.globalAlpha = 0.25 + ((i % 4) * 0.12);
            context.fillStyle = "#e9c987";
            context.beginPath();
            context.arc(x, y, i % 5 === 0 ? 2 : 1, 0, Math.PI * 2);
            context.fill();
        }
        context.restore();
    }

    function drawObservatory() {
        const { width, height } = scene;
        const centerX = width / 2;
        const floorY = height * 0.84;

        context.strokeStyle = "#584d3a";
        context.lineWidth = 3;
        context.strokeRect(54, 45, width - 108, floorY - 45);

        context.strokeStyle = "#403b32";
        context.lineWidth = 2;
        context.beginPath();
        context.moveTo(54, floorY);
        context.lineTo(width - 54, floorY);
        context.moveTo(centerX, 45);
        context.lineTo(centerX, 98);
        context.stroke();

        context.fillStyle = "#292820";
        context.fillRect(54, floorY + 1, width - 108, height - floorY);

        context.fillStyle = "#cda666";
        context.font = "15px Georgia";
        context.textAlign = "center";
        context.fillText("P E N D U L U M   C H A M B E R", centerX, height - 23);

        context.strokeStyle = "#756044";
        context.lineWidth = 2;
        context.beginPath();
        context.arc(centerX, 84, 34, Math.PI, 0);
        context.stroke();

        context.fillStyle = "#d7b16d";
        context.beginPath();
        context.arc(centerX, 84, 5, 0, Math.PI * 2);
        context.fill();
    }

    function drawPendulum() {
        const anchorX = scene.width / 2;
        const anchorY = 84;
        const length = 255;
        const angle = Math.sin(scene.elapsed * 1.6) * 0.48;
        const bobX = anchorX + Math.sin(angle) * length;
        const bobY = anchorY + Math.cos(angle) * length;

        context.save();
        context.lineCap = "round";
        context.strokeStyle = "#b8a47f";
        context.lineWidth = 5;
        context.beginPath();
        context.moveTo(anchorX, anchorY);
        context.lineTo(bobX, bobY);
        context.stroke();

        const bobGlow = context.createRadialGradient(bobX, bobY, 8, bobX, bobY, 52);
        bobGlow.addColorStop(0, "rgb(245 187 93 / 34%)");
        bobGlow.addColorStop(1, "rgb(245 187 93 / 0%)");
        context.fillStyle = bobGlow;
        context.beginPath();
        context.arc(bobX, bobY, 52, 0, Math.PI * 2);
        context.fill();

        const metal = context.createRadialGradient(bobX - 10, bobY - 12, 3, bobX, bobY, 27);
        metal.addColorStop(0, "#f5d894");
        metal.addColorStop(0.55, "#c6914d");
        metal.addColorStop(1, "#76512d");
        context.fillStyle = metal;
        context.beginPath();
        context.arc(bobX, bobY, 25, 0, Math.PI * 2);
        context.fill();
        context.restore();
    }

    function drawInstrumentReadout() {
        context.save();
        context.fillStyle = "rgb(9 14 19 / 72%)";
        context.fillRect(76, 67, 170, 52);
        context.strokeStyle = "#63583f";
        context.strokeRect(76, 67, 170, 52);
        context.fillStyle = "#d3b16f";
        context.font = "12px Arial";
        context.textAlign = "left";
        context.fillText("THERMAL RESPONSE", 90, 87);
        context.fillStyle = "#e9e3d5";
        context.font = "18px Georgia";
        context.fillText(scene.started ? "LISTENING..." : "STANDBY", 90, 108);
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

    window.addEventListener("resize", resizeCanvas);
    resizeCanvas();
})();
