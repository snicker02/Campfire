// brick: written for Campfire from BrickFunc.java (Java's % on doubles is C fmod)
float sx = fmaxf(fabsf(__brick_scale_x), 1e-4), sy = fmaxf(fabsf(__brick_scale_y), 1e-4);
float row = floorf(__y / sy);
float offset = (fmodf(fmodf(row, 2.0) + 2.0, 2.0) > 0.5) ? sx * 0.5 : 0.0;
float nx = __x - (floorf((__x + offset) / sx) * sx + sx * 0.5 - offset);
float ny = __y - (floorf(__y / sy) * sy + sy * 0.5);
__px += __brick * nx;
__py += __brick * ny;
