#include <Wire.h>
#include <Adafruit_MotorShield.h>

Adafruit_MotorShield AFMS = Adafruit_MotorShield();

//SoftwareSerial mySerial(10, 11);

// Motor mapping (your layout)
Adafruit_DCMotor *M1 = AFMS.getMotor(1); // Back Right
Adafruit_DCMotor *M2 = AFMS.getMotor(2); // Front Right
Adafruit_DCMotor *M3 = AFMS.getMotor(3); // Front Left
Adafruit_DCMotor *M4 = AFMS.getMotor(4); // Back Left

// Forward directions per wheel
const int M1_FWD = BACKWARD;
const int M2_FWD = BACKWARD;
const int M3_FWD = FORWARD;
const int M4_FWD = FORWARD;

// Ultrasonic pins
#define FRONT_TRIG 8
#define FRONT_ECHO 9
#define BACK_TRIG  6
#define BACK_ECHO  7

// LEDs
#define GREEN_LED A0
#define RED_LED   A1

// Speed (slow + safe)
const int MOTOR_SPEED = 100;

// Distance thresholds
const int TOO_CLOSE = 2;  // red solid + movement reversed
const int NEAR = 10;      // blinking red

// Globals
bool front_blocked = false;
bool back_blocked  = false;

void setup() {
  Serial.begin(9600);
  AFMS.begin();

  pinMode(FRONT_TRIG, OUTPUT);
  pinMode(FRONT_ECHO, INPUT);
  pinMode(BACK_TRIG, OUTPUT);
  pinMode(BACK_ECHO, INPUT);

  pinMode(GREEN_LED, OUTPUT);
  pinMode(RED_LED, OUTPUT);

  Serial.println("Car + Advanced Safety System Ready");
}

void loop() {

  // Always check both sensors
  checkFront();
  checkBack();

  if (Serial.available()) {
    char cmd = Serial.read();
    Serial.print("Command: ");
    Serial.println(cmd);

    if (cmd == 'f') commandForward();
    if (cmd == 'b') commandBackward();
    if (cmd == 'l') turnLeft();
    if (cmd == 'r') turnRight();
    if (cmd == 's') stopCar();
  }
}

// ----------------------------------------------------
// SENSOR SYSTEM
// ----------------------------------------------------

long getDistance(int trig, int echo) {
  digitalWrite(trig, LOW); delayMicroseconds(2);
  digitalWrite(trig, HIGH); delayMicroseconds(10);
  digitalWrite(trig, LOW);

  long duration = pulseIn(echo, HIGH, 30000);
  long distance = duration * 0.034 / 2;
  return distance;
}

void checkFront() {
  long d = getDistance(FRONT_TRIG, FRONT_ECHO);

  if (d > 0 && d <= TOO_CLOSE) {
    // Danger zone
    front_blocked = true;
    digitalWrite(GREEN_LED, LOW);
    digitalWrite(RED_LED, HIGH);
  }
  else if (d > TOO_CLOSE && d <= NEAR) {
    // Warning zone: blink red
    front_blocked = false;
    blinkRedOnce();
  }
  else {
    // Safe
    front_blocked = false;
    digitalWrite(RED_LED, LOW);
    digitalWrite(GREEN_LED, HIGH);
  }
}

void checkBack() {
  long d = getDistance(BACK_TRIG, BACK_ECHO);

  if (d > 0 && d <= TOO_CLOSE) {
    back_blocked = true;
    digitalWrite(GREEN_LED, LOW);
    digitalWrite(RED_LED, HIGH);
  }
  else if (d > TOO_CLOSE && d <= NEAR) {
    back_blocked = false;
    blinkRedOnce();
  }
  else {
    back_blocked = false;
    digitalWrite(RED_LED, LOW);
    digitalWrite(GREEN_LED, HIGH);
  }
}

void blinkRedOnce() {
  digitalWrite(RED_LED, HIGH);
  delay(60);
  digitalWrite(RED_LED, LOW);
  delay(60);
}

// ----------------------------------------------------
// MOVEMENT LOGIC
// ----------------------------------------------------

int opposite(int dir) {
  return (dir == FORWARD) ? BACKWARD : FORWARD;
}

void moveForward() {
  M1->setSpeed(MOTOR_SPEED); M1->run(M1_FWD);
  M2->setSpeed(MOTOR_SPEED); M2->run(M2_FWD);
  M3->setSpeed(MOTOR_SPEED); M3->run(M3_FWD);
  M4->setSpeed(MOTOR_SPEED); M4->run(M4_FWD);
}

void moveBackward() {
  M1->setSpeed(MOTOR_SPEED); M1->run(opposite(M1_FWD));
  M2->setSpeed(MOTOR_SPEED); M2->run(opposite(M2_FWD));
  M3->setSpeed(MOTOR_SPEED); M3->run(opposite(M3_FWD));
  M4->setSpeed(MOTOR_SPEED); M4->run(opposite(M4_FWD));
}

int TURN_SPEED = 250;   // power of turning
int TURN_TIME = 1000;    // ms (adjust to your robot)


void turnLeft() {
  Serial.println("Turning LEFT 90°");

  // Start turning
  M1->setSpeed(TURN_SPEED); M1->run(M1_FWD);
  M2->setSpeed(TURN_SPEED); M2->run(M2_FWD);

  M3->setSpeed(TURN_SPEED); M3->run(opposite(M3_FWD));
  M4->setSpeed(TURN_SPEED); M4->run(opposite(M4_FWD));

  // Rotate for 90°
  delay(TURN_TIME);

  stopCar();
}

void turnRight() {
  Serial.println("Turning RIGHT 90°");

  M3->setSpeed(TURN_SPEED); M3->run(M3_FWD);
  M4->setSpeed(TURN_SPEED); M4->run(M4_FWD);

  M1->setSpeed(TURN_SPEED); M1->run(opposite(M1_FWD));
  M2->setSpeed(TURN_SPEED); M2->run(opposite(M2_FWD));

  delay(TURN_TIME);

  stopCar();
}


void stopCar() {
  M1->run(RELEASE);
  M2->run(RELEASE);
  M3->run(RELEASE);
  M4->run(RELEASE);
}

// ----------------------------------------------------
// COMMAND HANDLERS (SMART SAFETY)
// ----------------------------------------------------

void commandForward() {
  if (front_blocked) {
    Serial.println("FRONT BLOCKED → Moving backward instead");
    moveBackward();
    return;
  }
  moveForward();
}

void commandBackward() {
  if (back_blocked) {
    Serial.println("BACK BLOCKED → Moving forward instead");
    moveForward();
    return;
  }
  moveBackward();
}
