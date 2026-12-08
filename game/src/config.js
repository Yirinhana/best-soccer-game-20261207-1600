// Moonkick — every tuning number in one place.
// 3v3 football on a lunar crater pitch. Low gravity makes the ball hang
// in long arcs and kick up moon dust; sprinting burns oxygen.
export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 1280, height: 720 };

// The pitch sits in the middle of a black lunar plain; the top strip is
// sky, where Earth hangs. HUD panels live in the black surround.
export const PITCH = {
  x: 60, y: 110, w: 1160, h: 550,
  goalMouth: 170, // height of the goal opening
  goalDepth: 30,
};
export const PITCH_CX = PITCH.x + PITCH.w / 2; // 640
export const PITCH_CY = PITCH.y + PITCH.h / 2; // 385

export const MATCH_SECONDS = 90; // one 90-second half; the clock counts down

export const BALL = {
  radius: 9,
  gravity: 150, // lunar: slow arcs, long hang time
  bounce: 0.45,
  groundFriction: 0.55, // per second, on the dust
  airDrag: 0.10,
  kickSpeed: 560,
  kickLift: 150, // vertical pop on a shot
  passSpeed: 330,
  maxSpeed: 900,
};

export const PLAYER = {
  radius: 15,
  accel: 980,
  maxSpeed: 250,
  sprintMult: 1.55,
  o2Drain: 13, // per second while sprinting
  o2Regen: 9, // per second while not sprinting
  kickCooldown: 0.35,
  dribbleRange: 30, // how close the ball must be to control it
};

export const TEAMS = {
  luna: {
    key: 'luna', name: 'LUNA', short: 'LUN',
    suit: '#f2f4f7', trim: '#ffd27a', // moonwhite suits, gold visors
    attacksRight: true, // LUNA defends the left goal, attacks the right
  },
  ember: {
    key: 'ember', name: 'EMBER', short: 'EMB',
    suit: '#ff7a2e', trim: '#ffb37a', // molten-orange suits
    attacksRight: false,
  },
};

// Home positions: [striker, mid, keeper] for the team attacking right.
// The other team mirrors them across the centre line.
export const HOMES = [
  { x: 470, y: PITCH_CY }, // striker
  { x: 330, y: PITCH_CY - 130 }, // mid
  { x: 118, y: PITCH_CY }, // keeper
];

export const GOAL_CELEBRATION = 2.6; // seconds the GOAL banner stays up
export const DUST_MAX = 90; // dust puffs kept alive
