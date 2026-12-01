package org.jwildfire.create.tina.render;

import org.jwildfire.create.tina.base.Flame;

// stand-in (validation harness only): what the variations read from the renderer (the flame's white level)
public class FlameRenderer {
  private final Flame flame = new Flame();

  public Flame getFlame() { return flame; }
}
