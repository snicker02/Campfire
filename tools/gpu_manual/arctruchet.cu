// arctruchet (ArcTruchetFunc.java): a random tile of a grid of quarter-circle arc tiles, each turned by a multiple
// of 90 degrees from java.util.Random(seed) (init(): the variation's table, engine/gpu/gputables.js: N, then the
// turns). The Java picks the tile with that generator's later numbers and the arc with Math.random(); here both
// come from the GPU's generator (same distribution).
// table
// set: {"seed":4242,"thickness":0.1,"TilesPerRow":7,"TilesPerColumn":13}
// set: {"seed":17,"thickness":0.6,"TilesPerRow":3,"TilesPerColumn":2}
// zextra: __pz += __arctruchet * __z;
int nr = (int)__arctruchet_TilesPerRow, nc = (int)__arctruchet_TilesPerColumn;
float radius = 0.25, tileSize = 0.5, th = __arctruchet_thickness;
int i = (int)(RANDFLOAT() * (float)nr);
int j = (int)(RANDFLOAT() * (float)nc);
float x = (float)i * tileSize + tileSize / 2.0;
float y = (float)j * tileSize + tileSize / 2.0;
float tilt = TABLE(1 + j * nr + i) * 90.0;
float phi1 = 0.0, phi2 = 90.0;
if (!(RANDFLOAT() < 0.5)) { phi1 = 180.0; phi2 = 270.0; }
float p10 = M_PI * phi1 / 180.0, p20 = M_PI * phi2 / 180.0;
float gamma = th * (2.0 * radius + th) / (radius + th);
float r = radius + th - gamma * RANDFLOAT();
float Phi = p10 + (p20 - p10) * RANDFLOAT();
float xp = r * cosf(Phi), yp = r * sinf(Phi);
float ang = tilt * M_PI / 180.0;
float ca = cosf(ang), sa = sinf(ang);
float px = xp * ca + yp * sa, py = -xp * sa + yp * ca;
float radio = phi2 == 270.0 ? -radius : radius;
px -= radio * ca + radio * sa;
py -= -radio * sa + radio * ca;
__px += __arctruchet * (px + x - tileSize * (float)nr / 2.0);
__py += __arctruchet * (py + y - tileSize * (float)nc / 2.0);
