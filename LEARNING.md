# LEARNING.md

The parts of this project that need explaining. `TODO(you):` marks reasons
only I can give.

## 1. Speech recognition settings (`sketch.js`, `initVoiceRecognition`)

- `continuous = true`: keep listening after each phrase instead of stopping.
- `interimResults = true`: get guesses while you are still speaking, so the
  car reacts faster.
- `maxAlternatives = 3`: ask for up to three guesses per phrase.
- `lang = 'en-US'`.
- When recognition ends (browsers stop it after silence), `onend` starts it
  again if voice control is still on.

After a command is handled, `isProcessingCommand` blocks new ones for
500 ms, so one spoken word that arrives as several interim results does not
send the same command several times.

## 2. Fuzzy matching with Levenshtein distance (`findClosestCommand`)

**Levenshtein distance** = the smallest number of single-letter inserts,
deletes or swaps that turn one string into another. "forwad" → "forward" is
1 (insert `r`). It is computed with the usual table: cell `[i][j]` is the
distance between the first `i` letters of one word and the first `j` of the
other, and each cell is the minimum of the cell above + 1, the cell to the
left + 1, and the diagonal + 0 or 1.

For each phrase in `commandMap`:

1. `score = distance(heard, phrase)`.
2. If one contains the other ("please go forward" contains "go forward"),
   the score is halved.
3. The phrase with the lowest score wins.
4. It is accepted only if `score ≤ max(3, 30% of the heard text's length)`.

So short words may be up to 3 edits off, and longer sentences get more room.
The `similarity` value is computed but never used.

Edge cases worth knowing:

- "go" and "move" are listed under forward, so "go back" is matched by
  distance and could pick either; it works because "go back" is itself a
  backward phrase with distance 0.
- `variation.includes(normalizedText)` means a very short misheard word
  (for example "o") is "contained" in many phrases and gets a halved score.

`TODO(you):` how did you pick 3 and 30%? Did you test with other people's
voices?

## 3. Web Serial (`connectToSerial`, `sendCommand`)

`navigator.serial.requestPort()` asks the user to pick a port (browsers
require a click for this). The port is opened at **9600 baud**, which must
match `Serial.begin(9600)` on the Arduino. Commands are single characters
encoded with `TextEncoder`.

`sendCommand` skips a repeat of the same command within 100 ms. Note that
`executeCommand` sets `lastCmd` to the command name ("forward") after
`sendCommand` set it to the letter ("f"), so the repeat check does not
always compare like with like.

## 4. Ultrasonic distance on the Arduino (`getDistance`)

1. Pull TRIG low 2 µs, high 10 µs, low: the sensor sends a burst.
2. `pulseIn(echo, HIGH, 30000)` measures how long ECHO stays high, in µs,
   giving up after 30 ms (about 5 m there and back). On timeout it returns 0.
3. `distance = duration × 0.034 / 2`: sound travels about 0.034 cm per µs,
   and the echo goes there and back, so divide by 2.

A return of 0 (no echo) counts as "clear", which is why the checks start
with `d > 0`.

## 5. Driving four wheels with a Motor Shield

The shield's `FORWARD` / `BACKWARD` depend on how each motor is wired, so
`M1_FWD`… store which one means "forward" for each wheel (the right side is
reversed). `opposite()` flips it for reverse. Turning is a skid-steer spin:
one side forward, the other backward, at speed 250 of 255.

`MOTOR_SPEED = 100` (of 255) for straight driving; the code comment calls it
"slow + safe".
