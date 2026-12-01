package org.jwildfire.base;

import java.util.ArrayList;
import java.util.Collections;
import java.util.Enumeration;
import java.util.Hashtable;
import java.util.Map;

/**
 * Test harness only: a Hashtable whose keys() / elements() follow insertion order, as j2jsrt's Hashtable does.
 * java.util.Hashtable enumerates by the keys' hash codes, which for keys without their own hashCode (csk.taprats'
 * Feature) are identity hashes: an arbitrary order in JWildfire too. tools/jwf_more/build.mjs compiles the Java
 * copies with `new Hashtable(` replaced by this class.
 */
public class InsertionHashtable<K, V> extends Hashtable<K, V> {
  private static final long serialVersionUID = 1L;
  private final ArrayList<K> order = new ArrayList<K>();

  public InsertionHashtable() { super(); }

  public InsertionHashtable(int pCapacity) { super(pCapacity); }

  @Override
  public synchronized V put(K pKey, V pValue) {
    if (!containsKey(pKey)) order.add(pKey);
    return super.put(pKey, pValue);
  }

  @Override
  public synchronized V remove(Object pKey) {
    order.remove(pKey);
    return super.remove(pKey);
  }

  @Override
  public synchronized void clear() {
    order.clear();
    super.clear();
  }

  @Override
  public synchronized Enumeration<K> keys() {
    return Collections.enumeration(new ArrayList<K>(order));
  }

  @Override
  public synchronized Enumeration<V> elements() {
    ArrayList<V> vs = new ArrayList<V>();
    for (K k : order) vs.add(get(k));
    return Collections.enumeration(vs);
  }
}
