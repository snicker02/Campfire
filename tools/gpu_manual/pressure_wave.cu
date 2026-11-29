// pressure_wave: written for Campfire from Pressure_WaveFunc.java
float pwx = __pressure_wave_x_freq == 0.0 ? 1.0 : __pressure_wave_x_freq * 2.0 * M_PI;
float ipwx = __pressure_wave_x_freq == 0.0 ? 1.0 : 1.0 / pwx;
float pwy = __pressure_wave_y_freq == 0.0 ? 1.0 : __pressure_wave_y_freq * 2.0 * M_PI;
float ipwy = __pressure_wave_y_freq == 0.0 ? 1.0 : 1.0 / pwy;
__px += __pressure_wave * (__x + ipwx * sinf(pwx * __x));
__py += __pressure_wave * (__y + ipwy * sinf(pwy * __y));
