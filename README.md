# Voice-controlled robotic car

Drive a four-wheel Arduino car by speaking to a web page. The page listens
with the browser's speech recognition, matches what you said to a command,
and sends one letter to the Arduino over USB using the Web Serial API. The
Arduino drives the motors and uses two ultrasonic sensors to avoid driving
into things.

`TODO(you):` add a photo or video of the car, and say which class this was
for and who you built it with.

## Pieces

| File | Runs on | What it does |
|---|---|---|
| `index.html`, `style.css`, `app.js` | browser | intro and onboarding screens, connect button, status display |
| `sketch.js` | browser (p5.js) | speech recognition, command matching, Web Serial, keyboard backup |
| `Voice-controlled.ino` | Arduino + Adafruit Motor Shield | motors, two HC-SR04 sensors, red/green LEDs |

## Commands

| Say (any of) | Sends | Arduino does |
|---|---|---|
| forward, go, move, ahead, straight… | `f` | all four wheels forward |
| backward, back, reverse… | `b` | all four wheels backward |
| left, turn left… | `l` | spin left at speed 250 for 1 s, then stop |
| right, turn right… | `r` | spin right at speed 250 for 1 s, then stop |
| stop, halt, brake, pause, freeze | `s` | release all motors |
| auto, automatic, self drive | `a` | **nothing**: the sketch has no handler for `a` |
| manual, take control | `s` | stop |

Keyboard backup: arrow keys for direction, space to stop, `c` to connect.

Spoken words do not have to match exactly: `findClosestCommand` uses edit
distance (Levenshtein) to pick the nearest phrase, so "forwards" or a
slightly misheard word still works. [LEARNING.md](LEARNING.md) explains the
scoring.

## Safety logic on the Arduino

Every loop reads both sensors:

| Distance | LEDs | Effect |
|---|---|---|
| ≤ 2 cm | red on | that side is "blocked": a forward command (front blocked) or backward command (back blocked) drives the **other** way instead |
| 2–10 cm | red blinks | warning only |
| > 10 cm or no echo | green on | clear |

## Run it

1. Upload `Voice-controlled.ino` (needs the Adafruit Motor Shield V2 library).
2. Serve the folder (for example `python3 -m http.server`) and open it in
   Chrome or Edge. Web Serial and `webkitSpeechRecognition` are not
   available in Firefox or Safari.
3. Click **Start Car**, pick the Arduino's port, allow the microphone.

## Known problems

- **Auto mode does not exist on the car.** The page shows "Auto-mode: ON"
  and sends `a`, but `Voice-controlled.ino` ignores it.
- **Turns are blind.** `turnLeft`/`turnRight` do not check the sensors,
  and they block the loop for a full second, so nothing is read during a
  turn. "90°" in the serial message depends on battery and floor; the code
  just runs the motors for `TURN_TIME = 1000` ms.
- **2 cm is very close** for "blocked". An HC-SR04 is unreliable below
  about 2 cm, so the car may touch an obstacle before it reacts.
  `TODO(you):` was 2 cm chosen on purpose?
- **Both sensors share one pair of LEDs**, and the back sensor is read
  second, so a clear back sensor turns the green LED on even when the front
  is in the warning zone.
- **The onboarding background image** (`Gemini_Generated_Image_….png`) is
  referenced in `index.html` but not in the repo.
- Moving forward or backward keeps going until another command arrives;
  there is no timeout if the browser disconnects.

`TODO(you):` if you used AI coding assistants on this, add the line "Built with help from AI coding assistants."
