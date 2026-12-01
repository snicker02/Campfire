// nBlur (NBlurFunc.java): blur into a regular polygon with optional stripes and a hole. Written from the Java; init()'s
// derived values are the variation's table (engine/gpu/gputables.js: midAngle angStripes angStart tan90_m_2 sina
// cosa hasStripes negStripes speedCalc1 speedCalc2 maxStripes arc_tan1 arc_tan2 nb_ratioComplement, then numEdges
// exactCalc ratioHole ratioStripes as init() leaves them). With negative
// stripes the Java swaps ratioStripes / its complement and speedCalc1 / 2 for the stripe step and back: locals here.
// randXY's retries (exactCalc) are capped at 256.
// table
// set: {"numEdges":5,"numStripes":3,"ratioStripes":1.6,"ratioHole":0.3,"circumCircle":0,"adjustToLinear":1,"equalBlur":1,"exactCalc":0}
// set: {"numEdges":6,"numStripes":-2,"ratioStripes":0.5,"ratioHole":0.2,"circumCircle":1,"adjustToLinear":0,"equalBlur":0,"exactCalc":1}
// set: {"numEdges":4,"numStripes":2,"ratioStripes":0.4,"ratioHole":0.0,"circumCircle":0,"adjustToLinear":1,"equalBlur":0,"exactCalc":1}
// set: {"numEdges":7,"numStripes":-3,"ratioStripes":2.0,"ratioHole":0.5,"circumCircle":1,"adjustToLinear":1,"equalBlur":1,"exactCalc":0}
// zextra: __pz += amt * __z;
float midAngle = TABLE(0), angStripes = TABLE(1), angStart = TABLE(2), tan90 = TABLE(3), csa = TABLE(5), sna = TABLE(4);
bool hasStripes = TABLE(6) != 0.0, negStripes = TABLE(7) != 0.0;
int maxStripes = TABLEI(10);
float arcT1 = TABLE(11), arcT2 = TABLE(12);
int numEdges = TABLEI(14);
bool exact = TABLEI(15) == 1, circ = (int)__nBlur_circumCircle == 1, eqb = (int)__nBlur_equalBlur == 1;
float amt = __nBlur;
if ((int)__nBlur_adjustToLinear == 1) {
  if (numEdges % 4 == 0) amt /= sqrtf(2.0 - 2.0 * cosf(midAngle * ((float)numEdges / 2.0 - 1.0))) / 2.0;
  else amt /= sqrtf(2.0 - 2.0 * cosf(midAngle * floorf((float)numEdges / 2.0))) / 2.0;
}
// the stripe step's ratio and speed (swapped for negative stripes)
float rS = negStripes ? TABLE(13) : TABLE(17);
float sc2 = negStripes ? TABLE(8) : TABLE(9);
float x = 0.0, y = 0.0, lenXY = 0.0, lenOuter = 0.0, lenInner = 0.0;
for (int tries = 0; tries < 256; tries++) {
  float angXY;
  if (exact) angXY = RANDFLOAT() * 2.0 * M_PI;
  else angXY = (atanf(arcT1 * (RANDFLOAT() - 0.5)) / arcT2 + 0.5 + (float)(((int)(RANDFLOAT() * 32767.0)) % numEdges)) * midAngle;
  x = sinf(angXY); y = cosf(angXY);
  float angMem = angXY;
  for (int w = 0; w < 100000 && angXY > midAngle; w++) angXY -= midAngle;
  if (hasStripes) {
    float angTmp = angStart;
    int count = 0;
    for (int w = 0; w < 100000 && angXY > angTmp; w++) { angTmp += angStripes; if (angTmp > midAngle) angTmp = midAngle; count++; }
    if (angTmp != midAngle) angTmp -= angStart;
    // odd stripes for positive, even for negative: moved out of the stripe
    bool step = negStripes ? (count % 2) == 0 : (count % 2) != 0;
    if (step) {
      if (negStripes ? ((angXY > angTmp) && (count != maxStripes)) : (angXY > angTmp)) {
        angXY += angStart; angMem += angStart; x = sinf(angMem); y = cosf(angMem); angTmp += angStripes; count++;
      } else {
        angXY -= angStart; angMem -= angStart; x = sinf(angMem); y = cosf(angMem); angTmp -= angStripes; count--;
      }
    }
    bool inS = negStripes ? (count % 2) != 0 : (count % 2) == 0;
    if (inS && rS > 1.0) {
      if ((angXY > angTmp) && (count != maxStripes)) {
        angMem = angMem - angXY + angTmp + (angXY - angTmp) / angStart * rS * angStart;
        angXY = angTmp + (angXY - angTmp) / angStart * rS * angStart;
        x = sinf(angMem); y = cosf(angMem);
      } else {
        angMem = angMem - angXY + angTmp - (angTmp - angXY) / angStart * rS * angStart;
        angXY = angTmp + (angXY - angTmp) / angStart * rS * angStart;
        x = sinf(angMem); y = cosf(angMem);
      }
    }
    if (inS && rS < 1.0) {
      if ((fabsf(angXY - angTmp) > sc2) && (count != maxStripes)) {
        if ((angXY - angTmp) > sc2) {
          float rt = (angXY - (angTmp + sc2)) * sc2 / (angStart - sc2);
          float a = angMem - angXY + angTmp + rt;
          x = sinf(a); y = cosf(a); angXY = angTmp + rt;
        }
        if ((angTmp - angXY) > sc2) {
          float rt = (angTmp - sc2 - angXY) * sc2 / (angStart - sc2);
          float a = angMem - angXY + angTmp - rt;
          x = sinf(a); y = cosf(a); angXY = angTmp - rt;
        }
      }
      if (count == maxStripes) {
        if (negStripes) angTmp = midAngle;
        if ((angTmp - angXY) > sc2) {
          float rt = (angTmp - sc2 - angXY) * sc2 / (angStart - sc2);
          float a = angMem - angXY + angTmp - rt;
          x = sinf(a); y = cosf(a); angXY = angTmp - rt;
        }
      }
    }
  }
  float xT = tan90 / (tan90 - tanf(angXY));
  float yT = xT * tanf(angXY);
  lenOuter = sqrtf(xT * xT + yT * yT);
  float ranTmp;
  if (exact || circ) ranTmp = eqb ? sqrtf(RANDFLOAT()) : RANDFLOAT();
  else ranTmp = (eqb ? sqrtf(RANDFLOAT()) : RANDFLOAT()) * lenOuter;
  lenInner = TABLE(16) * lenOuter;
  if (!exact && ranTmp < lenInner) {
    if (circ) ranTmp = lenInner + (eqb ? sqrtf(RANDFLOAT()) : RANDFLOAT()) * (1.0 - lenInner + 1.0e-30);
    else ranTmp = lenInner + (eqb ? sqrtf(RANDFLOAT()) : RANDFLOAT()) * (lenOuter - lenInner);
  }
  x *= ranTmp; y *= ranTmp;
  lenXY = sqrtf(x * x + y * y);
  if (!exact) break;
  if (!circ && !((lenXY < lenInner) || (lenXY > lenOuter))) break;
  if (circ && !(lenXY < lenInner)) break;
}
__px += amt * (csa * x - sna * y);
__py += amt * (sna * x + csa * y);
