// extrude: written for Campfire from ExtrudeFunc.java (its 28-bit integer randoms are uniform numbers in [0, 1])
if (RANDFLOAT() < __extrude_root_face) __pz = __extrude < 0.0 ? 0.0 : __extrude;
else __pz = __extrude * RANDFLOAT();
