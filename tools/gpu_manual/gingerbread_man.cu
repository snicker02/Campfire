// gingerbread_man (GingerBreadManFunc.java): the gingerbread-man map x' = 1 - y + |x|, y' = x, ignoring the input
// point. The Java keeps the orbit per instance; here each walker has its own (state: x0, y0).
// state: -0.1 0
float xn = 1.0 - __st1 + fabsf(__st0);
float yn = __st0;
__px = xn * __gingerbread_man;
__py = yn * __gingerbread_man;
__st0 = xn;
__st1 = yn;
// zextra: __pz += __gingerbread_man * __z;
