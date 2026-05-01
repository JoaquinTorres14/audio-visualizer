const canvas = document.getElementById('vizCanvas');
const ctx = canvas.getContext('2d');
const startBtn = document.getElementById('startBtn');
const statusDot = document.getElementById('statusDot');
const statusText = document.getElementById('statusText');
const mVolume = document.getElementById('mVolume');

let audioCtx = null;
let analyser = null;
let dataArray = null;
let running = false;
let mode = 'bars';

function resizeCanvas() {
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);
}

async function initAudio() {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const source = audioCtx.createMediaStreamSource(stream);
    analyser = audioCtx.createAnalyser();
    analyser.smoothingTimeConstant = 0.8;
    analyser.fftSize = 256;
    const bufferLength = analyser.frequencyBinCount;
    dataArray = new Uint8Array(bufferLength);
    source.connect(analyser);
    document.getElementById('mBars').textContent = bufferLength;

    
}

function draw() {
    if (!running) return;
    requestAnimationFrame(draw);

    ctx.fillStyle = 'rgba(0, 0, 0, 0.15)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (mode === 'bars') {
        analyser.getByteFrequencyData(dataArray);
        drawBars();
    } else if (mode === 'wave') {
        analyser.getByteTimeDomainData(dataArray); // Cambiado a TimeDomain para la onda
        drawWave();
    } else if (mode === 'particles') {
        analyser.getByteFrequencyData(dataArray);
        drawParticles();
    } else if (mode === 'circle') {
        analyser.getByteFrequencyData(dataArray);
        drawCircle();
    }
    

    // Actualización de métrica de volumen
    const average = dataArray.reduce((a, b) => a + b, 0) / dataArray.length;
    mVolume.textContent = Math.round((average / 255) * 100) + "%";
}

function drawBars() {
    const W = canvas.width / (window.devicePixelRatio || 1);
    const H = canvas.height / (window.devicePixelRatio || 1);
    const barWidth = (W / dataArray.length) * 2.5;
    let x = 0;

    for (let i = 0; i < dataArray.length; i++) {
        const barHeight = (dataArray[i] / 255) * H;
        const hue = 260 - (dataArray[i] / 2);
        ctx.fillStyle = `hsl(${hue}, 80%, 60%)`;
        ctx.fillRect(x, H - barHeight, barWidth, barHeight);
        x += barWidth + 1;
    }
}

function drawWave() {
    const W = canvas.width / (window.devicePixelRatio || 1);
    const H = canvas.height / (window.devicePixelRatio || 1);

    ctx.lineWidth = 3;
    ctx.strokeStyle = '#38bdf8'; 
    ctx.beginPath();

    const sliceWidth = W / dataArray.length;
    let x = 0;

    for (let i = 0; i < dataArray.length; i++) {
        const v = dataArray[i] / 128.0;
        const y = (v * H) / 2;

        if (i === 0) {
            ctx.moveTo(x, y);
        } else {
            ctx.lineTo(x, y);
        }
        x += sliceWidth;
    }

    ctx.lineTo(W, H / 2);
    ctx.stroke();
}


function drawParticles() {
    const W = canvas.width / (window.devicePixelRatio || 1);
    const H = canvas.height / (window.devicePixelRatio || 1);
    const centerX = W / 2;
    const centerY = H / 2;
    const radius = 60 //radio del circulo central

    for (let i = 0; i < dataArray.length; i++) {
        const barHeight = (dataArray[i] / 255) * 100;
        //calulamos el angulo para cada particula en radiantes
        // (i / total) * 2 * PI nos da una vuelta completa al circula
        const angle = (i /dataArray.length) * Math.PI * 2;
        //trigonometria para encontrar el punto de inicio
        const xStart = centerX + Math.cos(angle) * radius;
        const yStart = centerY + Math.sin(angle) * radius;

        // Punto de fin (hacia afuera)
        const xEnd = centerX + Math.cos(angle) * (radius + barHeight);
        const yEnd = centerY + Math.sin(angle) * (radius + barHeight);

        ctx.strokeStyle = `hsl(${260 - i}, 70%, 60%)`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(xStart,yStart);
        ctx.lineTo(xEnd, yEnd);
        ctx.stroke();
    }
}


function drawCircle() {
    const W = canvas.width / (window.devicePixelRatio || 1);
    const H = canvas.height / (window.devicePixelRatio || 1);
    const centerX = W / 2;
    const centerY = H / 2;
    const radius = 70; // Radio del círculo base

    ctx.beginPath();
    ctx.lineWidth = 3;
    
    for (let i = 0; i < dataArray.length; i++) {
        // Calculamos la altura de la barra para este segmento del círculo
        const barHeight = (dataArray[i] / 255) * 80;
        const angle = (i / dataArray.length) * Math.PI * 2;

        // Punto exterior de la corona
        const x = centerX + Math.cos(angle) * (radius + barHeight);
        const y = centerY + Math.sin(angle) * (radius + barHeight);

        if (i === 0) {
            ctx.moveTo(x, y);
        } else {
            ctx.lineTo(x, y);
        }
    }
    
    ctx.closePath(); // Cierra el círculo conectando el final con el inicio
    ctx.strokeStyle = `hsl(280, 80%, 60%)`; // Un color púrpura neón constante
    ctx.stroke();
    
    // Opcional: un pequeño resplandor interior
    ctx.fillStyle = 'rgba(167, 139, 250, 0.05)';
    ctx.fill();
}

// Escuchador para los botones de modo (Barras, Onda, etc)
document.querySelectorAll('.btn[data-mode]').forEach(button => {
    button.addEventListener('click', () => {
        document.querySelectorAll('.btn').forEach(b => b.classList.remove('active'));
        button.classList.add('active');
        mode = button.getAttribute('data-mode');
    });
});

startBtn.addEventListener('click', async () => {
    try {
        if (!running) {
            if (!audioCtx) await initAudio();
            
            // Resume activa el flujo de datos en el hardware
            await audioCtx.resume(); 
            running = true;
            startBtn.textContent = '⏸ Pausar';
            draw();
        } else {
            // Suspend detiene el reloj de la CPU dedicado al audio
            await audioCtx.suspend(); 
            running = false;
            startBtn.textContent = '▶ Iniciar micrófono';
        }
    } catch (err) {
        statusText.textContent = "Error de hardware";
    }
});

resizeCanvas();
window.addEventListener('resize', resizeCanvas);