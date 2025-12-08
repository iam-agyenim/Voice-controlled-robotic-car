// UI State Management
let currentStep = 1;
const totalSteps = 8;

// DOM Elements
const introScreen = document.getElementById('intro-screen');
const onboardingScreen = document.getElementById('onboarding-screen');
const appScreen = document.getElementById('app-screen');
const startBtn = document.getElementById('start-btn');
const nextBtn = document.getElementById('next-btn');
const prevBtn = document.getElementById('prev-btn');
const startCarBtn = document.getElementById('start-car-btn');
const fullscreenBtn = document.getElementById('fullscreen-btn');
const stepIndicators = document.querySelectorAll('.step-dot');
const connectionStatus = document.getElementById('connection-status');
const autoModeStatus = document.getElementById('auto-mode-status');
const lastCommand = document.getElementById('last-command');
const listeningStatus = document.getElementById('listening-status');

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    setupEventListeners();
    checkIntroImage();
});

function setupEventListeners() {
    startBtn.addEventListener('click', () => {
        showScreen('onboarding');
    });

    nextBtn.addEventListener('click', () => {
        if (currentStep < totalSteps) {
            currentStep++;
            updateOnboarding();
        } else {
            showScreen('app');
        }
    });

    prevBtn.addEventListener('click', () => {
        if (currentStep > 1) {
            currentStep--;
            updateOnboarding();
        }
    });

    startCarBtn.addEventListener('click', () => {
        if (typeof connectToSerial === 'function') {
            connectToSerial();
        }
    });

    fullscreenBtn.addEventListener('click', toggleFullscreen);
    
    // Fullscreen buttons for intro and onboarding
    const introFullscreenBtn = document.getElementById('intro-fullscreen-btn');
    const onboardingFullscreenBtn = document.getElementById('onboarding-fullscreen-btn');
    
    if (introFullscreenBtn) {
        introFullscreenBtn.addEventListener('click', toggleFullscreen);
    }
    
    if (onboardingFullscreenBtn) {
        onboardingFullscreenBtn.addEventListener('click', toggleFullscreen);
    }

    // Keyboard navigation for onboarding
    document.addEventListener('keydown', (e) => {
        if (onboardingScreen.classList.contains('active')) {
            if (e.key === 'ArrowRight' || e.key === 'Enter') {
                nextBtn.click();
            } else if (e.key === 'ArrowLeft') {
                prevBtn.click();
            }
        }
    });
}

function showScreen(screenName) {
    // Hide all screens
    introScreen.classList.remove('active');
    onboardingScreen.classList.remove('active');
    appScreen.classList.remove('active');

    // Show requested screen
    if (screenName === 'intro') {
        introScreen.classList.add('active');
    } else if (screenName === 'onboarding') {
        onboardingScreen.classList.add('active');
        currentStep = 1;
        updateOnboarding();
    } else if (screenName === 'app') {
        appScreen.classList.add('active');
        // Initialize p5.js sketch if not already initialized
        if (typeof setup === 'function' && !window.sketchInitialized) {
            // Sketch will be initialized by p5.js automatically
        }
    }
}

function updateOnboarding() {
    // Update step content
    const steps = document.querySelectorAll('.onboarding-step');
    steps.forEach((step, index) => {
        if (index + 1 === currentStep) {
            step.classList.add('active');
        } else {
            step.classList.remove('active');
        }
    });

    // Update step indicators
    stepIndicators.forEach((dot, index) => {
        if (index + 1 === currentStep) {
            dot.classList.add('active');
        } else {
            dot.classList.remove('active');
        }
    });

    // Update navigation buttons
    prevBtn.style.display = currentStep === 1 ? 'none' : 'block';
    nextBtn.textContent = currentStep === totalSteps ? 'Start Car' : 'Next';
}

function checkIntroImage() {
    const introImage = document.getElementById('intro-image');
    introImage.onerror = () => {
        // If image doesn't exist, use a placeholder gradient
        introImage.style.display = 'none';
        introScreen.style.background = 'linear-gradient(135deg, #0a0a0a 0%, #1a1a1a 50%, #0a0a0a 100%)';
    };
}

function toggleFullscreen() {
    if (!document.fullscreenElement && !document.webkitFullscreenElement && 
        !document.mozFullScreenElement && !document.msFullscreenElement) {
        // Enter fullscreen
        if (document.documentElement.requestFullscreen) {
            document.documentElement.requestFullscreen();
        } else if (document.documentElement.webkitRequestFullscreen) {
            document.documentElement.webkitRequestFullscreen();
        } else if (document.documentElement.mozRequestFullScreen) {
            document.documentElement.mozRequestFullScreen();
        } else if (document.documentElement.msRequestFullscreen) {
            document.documentElement.msRequestFullscreen();
        }
    } else {
        // Exit fullscreen
        if (document.exitFullscreen) {
            document.exitFullscreen();
        } else if (document.webkitExitFullscreen) {
            document.webkitExitFullscreen();
        } else if (document.mozCancelFullScreen) {
            document.mozCancelFullScreen();
        } else if (document.msExitFullscreen) {
            document.msExitFullscreen();
        }
    }
}

// Listen for fullscreen changes
document.addEventListener('fullscreenchange', updateFullscreenButton);
document.addEventListener('webkitfullscreenchange', updateFullscreenButton);
document.addEventListener('mozfullscreenchange', updateFullscreenButton);
document.addEventListener('MSFullscreenChange', updateFullscreenButton);

function updateFullscreenButton() {
    const isFullscreen = !!(document.fullscreenElement || document.webkitFullscreenElement || 
                           document.mozFullScreenElement || document.msFullscreenElement);
    fullscreenBtn.title = isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen';
}

// Expose functions to update status from sketch.js
window.updateConnectionStatus = (isConnected) => {
    connectionStatus.textContent = isConnected ? 'Connected' : 'Disconnected';
    connectionStatus.classList.toggle('connected', isConnected);
};

window.updateAutoModeStatus = (isOn) => {
    autoModeStatus.textContent = isOn ? 'ON' : 'OFF';
    autoModeStatus.classList.toggle('on', isOn);
};

window.updateLastCommand = (cmd) => {
    lastCommand.textContent = cmd.toUpperCase();
};

window.updateListeningStatus = (isListening) => {
    listeningStatus.textContent = isListening ? 'ON' : 'OFF';
    listeningStatus.classList.toggle('on', isListening);
};

window.updateInterimText = (text) => {
    // Optional: Display interim recognition text
    // Could add a visual indicator for what's being heard
};

