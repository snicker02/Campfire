package org.jwildfire.base;
// stand-in (solid harness): one render thread, so the JWildfire classes run in a fixed order
public class Prefs {
  private static final Prefs P = new Prefs();
  public static Prefs getPrefs() { return P; }
  public int getTinaRenderThreads() { return 1; }
}
