let currentSeason = 'summer';
let currentCondition = 'sunset';
let animationFrameId = null;

// --- INITIALIZATION ---
document.addEventListener('DOMContentLoaded', () => {
    // 1. Initial UI Setup
    updateEnvironment(currentCondition);

    // 2. Audio Autoplay & Toggle Controller
    setupAudioController();

    // 3. Auto-detect environment via Geolocation
    detectUserEnvironment();
});

// --- AUDIO CONTROLLER ---
function setupAudioController() {
    const audio = document.getElementById('welcome-audio');
    const toggleBtn = document.getElementById('audio-toggle-btn');
    const audioIcon = document.getElementById('audio-icon');

    if (!audio || !toggleBtn || !audioIcon) return;

    function updateAudioIcon(isPlaying) {
        if (isPlaying) {
            audioIcon.className = 'fa-solid fa-volume-high';
            toggleBtn.classList.add('playing');
        } else {
            audioIcon.className = 'fa-solid fa-volume-xmark';
            toggleBtn.classList.remove('playing');
        }
    }

    // Play attempt on load
    audio.play().then(() => {
        updateAudioIcon(true);
    }).catch(() => {
        updateAudioIcon(false);
        const enableAutoplay = () => {
            audio.play().then(() => updateAudioIcon(true));
            document.removeEventListener('click', enableAutoplay);
            document.removeEventListener('keydown', enableAutoplay);
        };
        document.addEventListener('click', enableAutoplay);
        document.addEventListener('keydown', enableAutoplay);
    });

    // Toggle button click listener
    toggleBtn.addEventListener('click', () => {
        if (audio.paused) {
            audio.play();
            updateAudioIcon(true);
        } else {
            audio.pause();
            updateAudioIcon(false);
        }
    });
}

// --- UI STATE MANAGEMENT ---
function setSeason(season) {
    currentSeason = season;
    document.body.classList.remove('season-summer', 'season-winter');
    document.body.classList.add(`season-${season}`);

    const btnSummer = document.getElementById('btn-summer');
    const btnWinter = document.getElementById('btn-winter');
    if (btnSummer) btnSummer.classList.toggle('active', season === 'summer');
    if (btnWinter) btnWinter.classList.toggle('active', season === 'winter');

    triggerWeatherAnimation();
}

function updateEnvironment(condition) {
    currentCondition = condition;
    
    const selectEl = document.getElementById('timeWeatherSelect');
    if (selectEl) selectEl.value = condition;

    document.body.classList.remove('time-morning', 'time-sunset', 'time-night', 'condition-rain');

    if (condition === 'rain') {
        document.body.classList.add('condition-rain');
    } else {
        document.body.classList.add(`time-${condition}`);
    }

    triggerWeatherAnimation();
}

// --- OPTIMIZED ANIMATION ENGINE (60FPS) ---
function triggerWeatherAnimation() {
    const container = document.getElementById('weatherEffects');
    if (!container) return;

    // Reset container and existing frame loop
    container.innerHTML = '';
    if (animationFrameId) cancelAnimationFrame(animationFrameId);

    const isSnow = currentSeason === 'winter' && currentCondition !== 'rain';
    const isRain = currentCondition === 'rain';

    if (isSnow || isRain) {
        const particleCount = isRain ? 60 : 40;
        const drops = [];

        for (let i = 0; i < particleCount; i++) {
            const drop = document.createElement('div');
            drop.className = `drop ${isSnow ? 'snow-drop' : 'rain-drop'}`;
            drop.style.left = `${Math.random() * 100}%`;
            
            const initialY = Math.random() * 100;
            drop.style.top = `${initialY}%`;
            drop.style.opacity = Math.random();
            container.appendChild(drop);

            drops.push({
                element: drop,
                speed: isSnow ? 0.15 + Math.random() * 0.25 : 0.8 + Math.random() * 0.7,
                y: initialY
            });
        }

        function animate() {
            drops.forEach(d => {
                d.y += d.speed;
                if (d.y > 100) d.y = -5;
                d.element.style.top = `${d.y}%`;
            });
            animationFrameId = requestAnimationFrame(animate);
        }

        animationFrameId = requestAnimationFrame(animate);
    }
}

// --- GEOLOCATION & WEATHER SYNC ---
function detectUserEnvironment() {
    const status = document.getElementById('locationStatus');
    if (status) status.innerText = "Locating...";

    if (!navigator.geolocation) {
        if (status) status.innerText = "Geolocation not supported";
        return;
    }

    navigator.geolocation.getCurrentPosition(
        async (position) => {
            const { latitude: lat, longitude: lon } = position.coords;
            if (status) status.innerText = "Syncing weather...";

            try {
                const res = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current_weather=true&daily=sunrise,sunset&timeformat=unixtime&timezone=auto`);
                const data = await res.json();

                // Calculate Season based on Latitude & Month
                const month = new Date().getMonth() + 1;
                const isSummer = lat >= 0 ? (month >= 4 && month <= 9) : (month < 4 || month > 9);
                setSeason(isSummer ? 'summer' : 'winter');

                // Determine Weather / Time of Day
                const weatherCode = data.current_weather.weathercode;
                const now = data.current_weather.time * 1000;
                const sunrise = data.daily.sunrise[0] * 1000;
                const sunset = data.daily.sunset[0] * 1000;

                const isRaining = (weatherCode >= 51 && weatherCode <= 67) || 
                                  (weatherCode >= 80 && weatherCode <= 82) || 
                                  weatherCode >= 95;

                const ONE_HOUR = 3600000;

                if (isRaining) {
                    updateEnvironment('rain');
                } else if (now >= sunrise && now < (sunset - ONE_HOUR)) {
                    updateEnvironment('morning');
                } else if (now >= (sunset - ONE_HOUR) && now <= (sunset + ONE_HOUR)) {
                    updateEnvironment('sunset');
                } else {
                    updateEnvironment('night');
                }

                if (status) status.innerText = "Auto-Synced!";
            } catch (err) {
                console.error("Weather Sync Error:", err);
                if (status) status.innerText = "Failed to fetch weather";
            }
        },
        (error) => {
            if (status) status.innerText = "Location access denied";
        }
    );
}