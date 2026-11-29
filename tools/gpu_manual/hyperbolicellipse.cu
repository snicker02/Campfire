// hyperbolicellipse (Jesus Sosa): written for Campfire from HyperbolicEllipseFunc.java (z is left alone, as in Java)
float a = __hyperbolicellipse_a;
__px = ((expf(__x) - expf(-__x)) / 2.0) * cosf(a * __y) * __hyperbolicellipse;
__py = ((expf(__x) + expf(-__x)) / 2.0) * sinf(a * __y) * __hyperbolicellipse;
