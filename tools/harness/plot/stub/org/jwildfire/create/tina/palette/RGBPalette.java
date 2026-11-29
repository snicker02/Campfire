package org.jwildfire.create.tina.palette;
public class RGBPalette { public RenderColor[] createRenderPalette(int w) { RenderColor[] r = new RenderColor[256]; for (int i = 0; i < 256; i++) r[i] = new RenderColor(i, i, i); return r; } }
