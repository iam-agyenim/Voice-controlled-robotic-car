// Voice Control Car System
let port, writer;
let isConnected = false;
let lastCmd = "None";
let lastCommandTime = 0;
let autoMode = false;

// Voice Recognition
let recognition;
let isListening = false;
let lastRecognizedText = "";
let recognitionConfidence = 0;
let isProcessingCommand = false;
let voiceRecognitionEnabled = true; // Track if voice recognition is enabled

// Command mapping with variations
const commandMap = {
  'forward': ['forward', 'forwards', 'go forward', 'move forward', 'ahead', 'straight', 'go', 'move'],
  'backward': ['backward', 'backwards', 'go backward', 'move backward', 'back', 'reverse', 'go back'],
  'left': ['left', 'turn left', 'go left', 'move left'],
  'right': ['right', 'turn right', 'go right', 'move right'],
  'stop': ['stop', 'halt', 'brake', 'break', 'pause', 'freeze'],
  'auto': ['auto', 'automatic', 'auto mode', 'autonomous', 'self drive'],
  'manual': ['manual', 'manual mode', 'take control', 'manual control']
};

// Fuzzy string matching using Levenshtein distance
function levenshteinDistance(str1, str2) {
  const matrix = [];
  const len1 = str1.length;
  const len2 = str2.length;

  if (len1 === 0) return len2;
  if (len2 === 0) return len1;

  for (let i = 0; i <= len2; i++) {
    matrix[i] = [i];
  }

  for (let j = 0; j <= len1; j++) {
    matrix[0][j] = j;
  }

  for (let i = 1; i <= len2; i++) {
    for (let j = 1; j <= len1; j++) {
      if (str2.charAt(i - 1) === str1.charAt(j - 1)) {
        matrix[i][j] = matrix[i - 1][j - 1];
      } else {
        matrix[i][j] = Math.min(
          matrix[i - 1][j - 1] + 1,
          matrix[i][j - 1] + 1,
          matrix[i - 1][j] + 1
        );
      }
    }
  }

  return matrix[len2][len1];
}

// Find closest matching command
function findClosestCommand(text) {
  if (!text || text.trim().length === 0) return null;

  const normalizedText = text.toLowerCase().trim();
  let bestMatch = null;
  let bestScore = Infinity;
  let matchedCommand = null;

  // Check each command category
  for (const [command, variations] of Object.entries(commandMap)) {
    for (const variation of variations) {
      // Calculate similarity score
      const distance = levenshteinDistance(normalizedText, variation);
      const maxLen = Math.max(normalizedText.length, variation.length);
      const similarity = 1 - (distance / maxLen);

      // Also check if the text contains the variation
      const containsMatch = normalizedText.includes(variation) || variation.includes(normalizedText);
      
      // Combined score (lower is better for distance, higher is better for similarity)
      let score = distance;
      if (containsMatch) {
        score = score * 0.5; // Boost score if it contains the word
      }

      if (score < bestScore) {
        bestScore = score;
        bestMatch = variation;
        matchedCommand = command;
      }
    }
  }

  // Only return match if similarity is reasonable (threshold: max 3 character difference for short words, or 30% similarity)
  const threshold = Math.max(3, Math.floor(normalizedText.length * 0.3));
  if (bestScore <= threshold) {
    return matchedCommand;
  }

  return null;
}

// Initialize voice recognition
function initVoiceRecognition() {
  if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
    console.error('Speech recognition not supported in this browser');
    alert('Your browser does not support speech recognition. Please use Chrome, Edge, or Safari.');
    return;
  }

  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  recognition = new SpeechRecognition();
  
  recognition.continuous = true;
  recognition.interimResults = true;
  recognition.lang = 'en-US';
  recognition.maxAlternatives = 3;

  recognition.onstart = () => {
    isListening = true;
    console.log('Voice recognition started');
    if (typeof window.updateListeningStatus === 'function') {
      window.updateListeningStatus(true);
    }
  };

  recognition.onend = () => {
    isListening = false;
    console.log('Voice recognition ended');
    if (typeof window.updateListeningStatus === 'function') {
      window.updateListeningStatus(false);
    }
    // Restart recognition if it ended unexpectedly and voice recognition is enabled
    if (!isProcessingCommand && voiceRecognitionEnabled) {
      setTimeout(() => {
        if (recognition && !isListening && voiceRecognitionEnabled) {
          try {
            recognition.start();
          } catch (e) {
            console.log('Recognition restart delayed');
          }
        }
      }, 100);
    }
  };

  recognition.onerror = (event) => {
    console.error('Speech recognition error:', event.error);
    isListening = false;
    if (typeof window.updateListeningStatus === 'function') {
      window.updateListeningStatus(false);
    }
    
    if (event.error === 'no-speech') {
      // Restart if no speech detected
      setTimeout(() => {
        if (recognition && !isListening) {
          try {
            recognition.start();
          } catch (e) {
            console.log('Recognition restart after no-speech');
          }
        }
      }, 500);
    } else if (event.error === 'not-allowed') {
      alert('Microphone access denied. Please allow microphone access and refresh the page.');
    }
  };

  recognition.onresult = (event) => {
    let interimTranscript = '';
    let finalTranscript = '';

    for (let i = event.resultIndex; i < event.results.length; i++) {
      const transcript = event.results[i][0].transcript;
      const confidence = event.results[i][0].confidence || 0.5;
      
      if (event.results[i].isFinal) {
        finalTranscript += transcript + ' ';
        recognitionConfidence = confidence;
      } else {
        interimTranscript += transcript;
      }
    }

    if (finalTranscript) {
      lastRecognizedText = finalTranscript.trim();
      processVoiceCommand(finalTranscript.trim());
    } else if (interimTranscript) {
      lastRecognizedText = interimTranscript.trim();
      if (typeof window.updateInterimText === 'function') {
        window.updateInterimText(interimTranscript.trim());
      }
    }
  };

  // Start recognition
  try {
    recognition.start();
    console.log('Voice recognition initialized');
  } catch (error) {
    console.error('Error starting recognition:', error);
    setTimeout(() => {
      try {
        recognition.start();
      } catch (e) {
        console.error('Failed to restart recognition:', e);
      }
    }, 1000);
  }
}

// Stop voice recognition
function stopVoiceRecognition() {
  if (recognition && isListening) {
    try {
      recognition.stop();
      voiceRecognitionEnabled = false;
      isListening = false;
      console.log('Voice recognition stopped');
      if (typeof window.updateListeningStatus === 'function') {
        window.updateListeningStatus(false);
      }
      // Stop the car when voice recognition is stopped
      if (isConnected) {
        sendCommand("s");
      }
    } catch (e) {
      console.error('Error stopping recognition:', e);
    }
  } else {
    voiceRecognitionEnabled = false;
  }
}

// Start voice recognition
function startVoiceRecognition() {
  if (!recognition) {
    initVoiceRecognition();
    return;
  }
  
  voiceRecognitionEnabled = true;
  if (!isListening) {
    try {
      recognition.start();
      console.log('Voice recognition started');
      // The onstart event will update the status, but we can also set it here
      // The actual status will be updated when recognition.onstart fires
    } catch (e) {
      console.error('Error starting recognition:', e);
      // If start fails, try recreating recognition
      setTimeout(() => {
        initVoiceRecognition();
      }, 500);
    }
  } else {
    // Already listening, just update the enabled flag
    voiceRecognitionEnabled = true;
  }
}

// Toggle voice recognition on/off
function toggleVoiceRecognition() {
  if (voiceRecognitionEnabled && isListening) {
    stopVoiceRecognition();
  } else {
    startVoiceRecognition();
  }
}

// Expose functions globally
window.stopVoiceRecognition = stopVoiceRecognition;
window.startVoiceRecognition = startVoiceRecognition;
window.toggleVoiceRecognition = toggleVoiceRecognition;

// Process voice command
function processVoiceCommand(text) {
  if (isProcessingCommand || !text || !voiceRecognitionEnabled) return;
  
  isProcessingCommand = true;
  console.log('Processing command:', text);

  const command = findClosestCommand(text);
  
  if (command) {
    console.log(`✓ Recognized: "${text}" → Command: ${command}`);
    executeCommand(command);
  } else {
    console.log(`✗ No match found for: "${text}"`);
    if (typeof window.updateLastCommand === 'function') {
      window.updateLastCommand('Unknown: ' + text);
    }
  }

  // Reset processing flag after a delay
  setTimeout(() => {
    isProcessingCommand = false;
  }, 500);
}

// Execute command
function executeCommand(command) {
  let cmd = "";
  
  switch(command) {
    case 'forward':
      cmd = "f";
      break;
    case 'backward':
      cmd = "b";
      break;
    case 'left':
      cmd = "l";
      break;
    case 'right':
      cmd = "r";
      break;
    case 'stop':
      autoMode = false;
      cmd = "s";
      break;
    case 'auto':
      autoMode = true;
      cmd = "a";
      break;
    case 'manual':
      autoMode = false;
      cmd = "s";
      break;
    default:
      console.log('Unknown command:', command);
      return;
  }
  
  if (cmd !== "") {
    sendCommand(cmd);
    lastCmd = command;
    
    // Update UI
    if (typeof window.updateLastCommand === 'function') {
      window.updateLastCommand(command);
    }
    if (typeof window.updateAutoModeStatus === 'function') {
      window.updateAutoModeStatus(autoMode);
    }
  }
}

function setup() {
  // Get container dimensions
  let w = 640;
  let h = 480;
  
  const container = document.getElementById('canvas-container');
  if (container) {
    const rect = container.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      const aspectRatio = 640 / 480;
      w = Math.min(rect.width, rect.height * aspectRatio);
      h = Math.min(rect.height, rect.width / aspectRatio);
    } else {
      const style = window.getComputedStyle(container);
      const styleW = parseInt(style.width);
      const styleH = parseInt(style.height);
      if (styleW > 0 && styleH > 0) {
        const aspectRatio = 640 / 480;
        w = Math.min(styleW, styleH * aspectRatio);
        h = Math.min(styleH, styleW / aspectRatio);
      }
    }
  }
  
  if (w <= 0) w = 640;
  if (h <= 0) h = 480;
  
  const canvas = createCanvas(w, h);
  canvas.parent('canvas-container');

  textSize(18);
  
  // Initialize voice recognition
  initVoiceRecognition();
  
  // Listen for fullscreen changes
  document.addEventListener('fullscreenchange', handleFullscreenChange);
  document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
  document.addEventListener('mozfullscreenchange', handleFullscreenChange);
  document.addEventListener('MSFullscreenChange', handleFullscreenChange);
}

function windowResized() {
  const container = document.getElementById('canvas-container');
  if (container && container.clientWidth > 0 && container.clientHeight > 0) {
    const newW = container.clientWidth;
    const newH = container.clientHeight;
    
    if (newW > 0 && newH > 0) {
      resizeCanvas(newW, newH);
    }
  }
}

function handleFullscreenChange() {
  setTimeout(() => {
    const container = document.getElementById('canvas-container');
    if (container && container.clientWidth > 0 && container.clientHeight > 0) {
      const newW = container.clientWidth;
      const newH = container.clientHeight;
      
      if (newW > 0 && newH > 0) {
        resizeCanvas(newW, newH);
      }
    }
  }, 200);
}

function draw() {
  background(0);
  
  // Draw voice control interface
  fill(255);
  textAlign(LEFT);
  textSize(18);
  
  // Status information
  text("Auto-mode: " + (autoMode ? "ON" : "OFF"), 10, 30);
  text("Last Command: " + lastCmd.toUpperCase(), 10, 55);
  
  // Voice recognition status
  const listeningText = isListening ? "🎤 Listening..." : "🔇 Not Listening";
  const listeningColor = isListening ? color(0, 255, 0) : color(255, 100, 100);
  fill(listeningColor);
  text(listeningText, 10, 80);
  
  // Show last recognized text
  if (lastRecognizedText) {
    fill(200, 200, 255);
    textSize(14);
    text('Heard: "' + lastRecognizedText + '"', 10, 105);
    textSize(18);
  }
  
  // Draw microphone indicator
  drawMicrophoneIndicator();
  
  // Draw command help
  drawCommandHelp();
  
  // Update UI status
  if (typeof window.updateConnectionStatus === 'function') {
    window.updateConnectionStatus(isConnected);
  }
  if (typeof window.updateAutoModeStatus === 'function') {
    window.updateAutoModeStatus(autoMode);
  }
  if (typeof window.updateLastCommand === 'function') {
    window.updateLastCommand(lastCmd);
  }
}

// Draw microphone indicator
function drawMicrophoneIndicator() {
  const centerX = width / 2;
  const centerY = height / 2;
  const radius = 60;
  
  // Outer pulse circle (when listening)
  if (isListening) {
    const pulseSize = radius + sin(millis() / 10) * 10;
    noFill();
    stroke(0, 255, 0, 100);
    strokeWeight(2);
    ellipse(centerX, centerY, pulseSize * 2, pulseSize * 2);
  }
  
  // Main microphone circle
  fill(isListening ? color(0, 255, 0, 150) : color(100, 100, 100, 150));
  stroke(255, 255, 255, 200);
  strokeWeight(3);
  ellipse(centerX, centerY, radius * 2, radius * 2);
  
  // Microphone icon
  fill(255);
  textAlign(CENTER);
  textSize(radius);
  text("🎤", centerX, centerY + radius * 0.3);
  textAlign(LEFT);
}

// Draw command help
function drawCommandHelp() {
  const helpX = width - 200;
  const helpY = 30;
  const lineHeight = 20;
  
  fill(200, 200, 200, 200);
  textSize(12);
  textAlign(LEFT);
  
  text("Voice Commands:", helpX, helpY);
  text("• Forward / Go", helpX, helpY + lineHeight);
  text("• Backward / Back", helpX, helpY + lineHeight * 2);
  text("• Left / Turn Left", helpX, helpY + lineHeight * 3);
  text("• Right / Turn Right", helpX, helpY + lineHeight * 4);
  text("• Stop / Halt", helpX, helpY + lineHeight * 5);
  text("• Auto / Automatic", helpX, helpY + lineHeight * 6);
  text("• Manual", helpX, helpY + lineHeight * 7);
}

// Draw fullscreen button
function drawFullscreenButton() {
  const btnSize = 40;
  const btnX = width - btnSize - 20;
  const btnY = 20;
  
  const mouseOver = mouseX >= btnX && mouseX <= btnX + btnSize &&
                    mouseY >= btnY && mouseY <= btnY + btnSize;
  
  fill(mouseOver ? 255 : 200, mouseOver ? 255 : 200, mouseOver ? 255 : 200, 150);
  stroke(255, 255, 255, 200);
  strokeWeight(2);
  rect(btnX, btnY, btnSize, btnSize, 8);
  
  fill(0, 0, 0, 200);
  noStroke();
  const iconSize = 20;
  const iconX = btnX + btnSize / 2;
  const iconY = btnY + btnSize / 2;
  
  stroke(0, 0, 0, 200);
  strokeWeight(2);
  noFill();
  
  line(iconX - iconSize/2, iconY - iconSize/2, iconX - iconSize/2, iconY - iconSize/2 + 6);
  line(iconX - iconSize/2, iconY - iconSize/2, iconX - iconSize/2 + 6, iconY - iconSize/2);
  line(iconX + iconSize/2, iconY - iconSize/2, iconX + iconSize/2, iconY - iconSize/2 + 6);
  line(iconX + iconSize/2, iconY - iconSize/2, iconX + iconSize/2 - 6, iconY - iconSize/2);
  line(iconX - iconSize/2, iconY + iconSize/2, iconX - iconSize/2, iconY + iconSize/2 - 6);
  line(iconX - iconSize/2, iconY + iconSize/2, iconX - iconSize/2 + 6, iconY + iconSize/2);
  line(iconX + iconSize/2, iconY + iconSize/2, iconX + iconSize/2, iconY + iconSize/2 - 6);
  line(iconX + iconSize/2, iconY + iconSize/2, iconX + iconSize/2 - 6, iconY + iconSize/2);
}

// SERIAL CONNECTION
async function connectToSerial() {
  try {
    port = await navigator.serial.requestPort();
    await port.open({ baudRate: 9600 });
    writer = port.writable.getWriter();
    isConnected = true;
    console.log("Connected to Arduino!");
    
    if (typeof window.updateConnectionStatus === 'function') {
      window.updateConnectionStatus(true);
    }
    
    sendCommand("s"); // Send stop command as test
  } catch (err) {
    console.error("Connection error:", err);
    
    if (typeof window.updateConnectionStatus === 'function') {
      window.updateConnectionStatus(false);
    }
    
    alert("Failed to connect to Arduino. Please make sure:\n1. Arduino is connected via USB\n2. You selected the correct port\n3. Arduino is powered on");
  }
}

function sendCommand(cmd) {
  if (!isConnected || !writer) {
    console.warn("Cannot send command - not connected to Arduino. Click 'Start Car' to connect.");
    return;
  }

  if (typeof window.updateLastCommand === 'function') {
    window.updateLastCommand(cmd);
  }

  if (cmd === lastCmd && millis() - lastCommandTime < 100) {
    return;
  }

  try {
    const encoder = new TextEncoder();
    const data = encoder.encode(cmd);
    writer.write(data);
    lastCmd = cmd;
    lastCommandTime = millis();
    console.log("✓ Command → Arduino:", cmd);
  } catch (error) {
    console.error("✗ Error sending command to Arduino:", error);
    isConnected = false;
    writer = null;
    
    if (typeof window.updateConnectionStatus === 'function') {
      window.updateConnectionStatus(false);
    }
    
    alert("Connection lost. Please reconnect to Arduino.");
  }
}

// Keyboard backup control
function keyPressed() {
  if (key === "c" || key === "C") {
    connectToSerial();
    return;
  }

  if (!isConnected) return;

  let cmd = "";
  if (keyCode === UP_ARROW) cmd = "f";
  if (keyCode === DOWN_ARROW) cmd = "b";
  if (keyCode === LEFT_ARROW) cmd = "l";
  if (keyCode === RIGHT_ARROW) cmd = "r";
  if (keyCode === 32) cmd = "s"; // SPACE = stop

  if (cmd !== "") sendCommand(cmd);
}

// Handle fullscreen button click
function mouseClicked() {
  const btnSize = 40;
  const btnX = width - btnSize - 20;
  const btnY = 20;
  
  if (mouseX >= btnX && mouseX <= btnX + btnSize &&
      mouseY >= btnY && mouseY <= btnY + btnSize) {
    toggleCanvasFullscreen();
  }
}

// Toggle canvas fullscreen
function toggleCanvasFullscreen() {
  if (!document.fullscreenElement && 
      !document.webkitFullscreenElement && 
      !document.mozFullScreenElement && 
      !document.msFullscreenElement) {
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
