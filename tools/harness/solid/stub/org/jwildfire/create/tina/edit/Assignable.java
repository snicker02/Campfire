package org.jwildfire.create.tina.edit;
public interface Assignable<T> {
  void assign(T pSrc);
  T makeCopy();
  boolean isEqual(T pSrc);
}
