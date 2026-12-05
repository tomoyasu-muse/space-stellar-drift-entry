// Stellar Drift — tuning constants. One place for every number the game
// balances on, so the sim and the playtest read the same rules.
export const VIEW_W = 1280;
export const VIEW_H = 720;

// Mission: survey the Kestrel Reach system before the window closes.
export const MISSION_TIME_S = 480; // 8:00 on the clock
export const DATA_GOAL = 150; // survey data needed to complete the mission
export const WORLD_RADIUS = 5200;

// Ship.
export const SHIP_ACCEL = 120; // px/s^2 at full thrust
export const SHIP_MAX_SPEED = 230;
export const SHIP_BOOST_MULT = 1.75;
export const SHIP_TURN_RATE = 3.4; // rad/s
export const SHIP_DRAG = 0.10; // per second, gentle drift
export const SHIP_BRAKE = 260;
export const SHIP_RADIUS = 14;

// Fuel.
export const FUEL_MAX = 100;
export const FUEL_THRUST_DRAIN = 2.2; // per second at full thrust
export const FUEL_BOOST_DRAIN = 5.0; // per second while boosting
export const FUEL_IDLE_DRAIN = 0.05; // life support, per second
export const FUEL_EMPTY_GRACE_S = 20; // drift window before "stranded"

// Hull.
export const HULL_MAX = 100;
export const ASTEROID_HIT_DAMAGE = 10;
export const ASTEROID_HIT_COOLDOWN_S = 1.0;
export const STAR_HEAT_RADIUS = 470; // inside this, the star burns the hull
export const STAR_HEAT_DPS = 6;
export const STORM_DPS = 3; // ion storm hazard

// Scan / mine / dock.
export const SCAN_TIME_S = 4.0;
export const SCAN_RANGE_PAD = 170; // beyond a body's radius
export const MINE_TIME_S = 1.5;
export const MINE_YIELD = 8; // crystal per completed mine
export const ASTEROID_CRYSTAL = 24; // total crystal in one rock
export const DOCK_RADIUS = 150;
export const DOCK_MAX_SPEED = 45;
export const REFUEL_RATE = 10; // fuel per second while docked at Haven
export const REPAIR_CRYSTAL_PER_HULL = 0.25; // 5 crystal buys 20 hull
export const REPAIR_RATE = 12; // hull per second while docked

// Fixed step for the simulation and the frame loop.
export const STEP = 1 / 60;
