// symmetrygroups.js — the random symmetry generators of Brad Stefanov's JWildfire extensions v1.15
// (WallpaperRandomSymmetryGenerator, SymmetryGroupRandomGenerators): wallpaper, frieze, dihedral, quasiperiodic,
// hyperbolic, space and polyhedral groups, and one that picks any of the plane groups. They work on the script
// API's Flame (engine/scripts/scriptapi.js) like JWildfire's own symmetry generators. None of them is part of
// "(All)", as in JWildfire.
import { POST_SYMMETRY_TYPES, POST_KINDS } from '../postsym.js';
import { EXTRA_CLASSES as P } from '../variations/postsym_gen.js';

const ofKind = k => POST_SYMMETRY_TYPES.filter((t, i) => POST_KINDS[i] === k);
const pickOne = a => a[Math.trunc(Math.random() * a.length)];
const viewWidth = f => { const ppu = f.getPixelsPerUnit() > 0 ? f.getPixelsPerUnit() : 50.0; return (f.getWidth() > 0 ? f.getWidth() : 800) / ppu; };
const viewHeight = f => { const ppu = f.getPixelsPerUnit() > 0 ? f.getPixelsPerUnit() : 50.0; return (f.getHeight() > 0 ? f.getHeight() : 600) / ppu; };

/** the cut settings: on with probability cutChance, a thin gap now and then */
function randomCut(f, cutChance, gapScale) {
  f.setPostSymmetryCut(Math.random() < cutChance);
  f.setPostSymmetryCutAngle(Math.random() * 360.0);
  f.setPostSymmetryCutOffset(0.15 + 0.5 * Math.random());
  f.setPostSymmetryGap(f.isPostSymmetryCut() && Math.random() < 0.35 ? gapScale * (0.5 + Math.random()) : 0.0);
}

/** a random wallpaper group, with a cell of a quarter to a half of the view */
export class WallpaperRandomSymmetryGenerator {
  getName() { return 'Wallpaper groups'; }
  addSymmetry(f) {
    f.setPostSymmetryType(pickOne(ofKind('WALLPAPER')));
    f.setPostSymmetryDistance(viewWidth(f) * (0.25 + 0.25 * Math.random()));
    f.setPostSymmetryRotation(Math.random() < 0.5 ? 0.0 : -30.0 + 60.0 * Math.random());
    f.setPostSymmetryCentreX(f.getCentreX());
    f.setPostSymmetryCentreY(f.getCentreY());
    f.setPostSymmetryAspect(0.6 + 0.9 * Math.random());
    f.setPostSymmetryAngle(60.0 + 50.0 * Math.random());
    f.setPostSymmetryOrder(8);
  }
}

export class DihedralRandomSymmetryGenerator {
  getName() { return 'Dihedral'; }
  addSymmetry(f) {
    f.setPostSymmetryType('DIHEDRAL');
    f.setPostSymmetryOrder(3 + Math.trunc(Math.random() * 10.0));
    f.setPostSymmetryCentreX(f.getCentreX());
    f.setPostSymmetryCentreY(f.getCentreY());
    f.setPostSymmetryRotation(Math.random() * 180.0);
    randomCut(f, 0.5, 0.01 * viewWidth(f));
  }
}

export class FriezeRandomSymmetryGenerator {
  getName() { return 'Frieze groups'; }
  addSymmetry(f) {
    f.setPostSymmetryType(pickOne(ofKind('FRIEZE')));
    const w = viewWidth(f);
    f.setPostSymmetryDistance(w * (0.2 + 0.25 * Math.random()));
    f.setPostSymmetryRotation(Math.random() < 0.6 ? 0.0 : (Math.random() < 0.5 ? 90.0 : -30.0 + 60.0 * Math.random()));
    f.setPostSymmetryCentreX(f.getCentreX());
    f.setPostSymmetryCentreY(f.getCentreY());
    f.setPostSymmetryOrder(8);
    randomCut(f, 0.4, 0.01 * w);
  }
}

export class QuasiperiodicRandomSymmetryGenerator {
  getName() { return 'Quasiperiodic'; }
  addSymmetry(f) {
    f.setPostSymmetryType(pickOne(['QUASI_5', 'QUASI_8', 'QUASI_10', 'QUASI_12']));
    const w = viewWidth(f);
    f.setPostSymmetryDistance(w * (0.08 + 0.1 * Math.random()));
    f.setPostSymmetryRotation(Math.random() * 360.0);
    f.setPostSymmetryCentreX(f.getCentreX());
    f.setPostSymmetryCentreY(f.getCentreY());
    f.setPostSymmetryOrder(8);
    // half of them symmetric about the centre, the others another member of the family
    f.setPostSymmetryPhason(Math.random() < 0.5 ? 0.0 : Math.random());
    f.setPostSymmetryPhasonAngle(Math.random() * 360.0 - 180.0);
    // always cut: without it the copies pile up into a bright, washed out texture
    randomCut(f, 1.0, 0.004 * w);
  }
}

const PQ = [[7, 3], [3, 7], [4, 5], [5, 4], [6, 4], [4, 6], [8, 3], [3, 8], [5, 5], [6, 6], [8, 4]];
export class HyperbolicRandomSymmetryGenerator {
  getName() { return 'Hyperbolic'; }
  addSymmetry(f) {
    f.setPostSymmetryType(Math.random() < 0.5 ? 'HYPERBOLIC' : 'HYPERBOLIC_M');
    const pq = pickOne(PQ);
    f.setPostSymmetryHyperP(pq[0]);
    f.setPostSymmetryHyperQ(pq[1]);
    const vh = viewHeight(f);
    let r;
    const v = Math.random();
    f.setPostSymmetryPan(0.0);
    f.setPostSymmetryPanAngle(0.0);
    f.setPostSymmetryCentreX(f.getCentreX());
    if (v < 0.6) {
      // the disk fills most of the view
      f.setPostSymmetryHyperView('DISK');
      r = 0.48 * Math.min(viewWidth(f), vh);
      f.setPostSymmetryRotation(Math.random() * 360.0);
    } else if (v < 0.8) {
      // the central tile at the flame, the half-plane's boundary line (Distance / 2 below it) near the bottom of the view
      f.setPostSymmetryHyperView('HALF_PLANE');
      r = 0.7 * vh;
      f.setPostSymmetryRotation(0.0);
    } else {
      // the band fills the height of the view
      f.setPostSymmetryHyperView('BAND');
      r = 0.9 * vh / (0.5 * Math.PI);
      f.setPostSymmetryRotation(0.0);
    }
    f.setPostSymmetryCentreY(f.getCentreY());
    f.setPostSymmetryDistance(r);
    f.setPostSymmetryOrder(8);
    // mostly cut: without it the overlapping copies easily wash out (always in the half-plane and band)
    randomCut(f, v < 0.6 ? 0.8 : 1.0, 0.008 * r);
  }
}

/** a random space group (any of the 230), cell a third of the view or more (larger for groups with many operations) */
export class SpaceGroupsRandomSymmetryGenerator {
  getName() { return 'Space groups'; }
  addSymmetry(f) {
    f.setPostSymmetryType('SPACE_GROUP');
    const group = 1 + Math.trunc(Math.random() * 230.0);
    f.setPostSymmetrySpaceGroup(group);
    const w = viewWidth(f);
    // groups with many operations put many copies in each cell: a larger cell keeps them from washing out
    const crowd = Math.cbrt(P.SpaceGroupData.getOperationCount(group) / 4.0);
    f.setPostSymmetryDistance(Math.min(1.2 * w, w * (0.25 + 0.2 * Math.random()) * Math.max(1.0, crowd)));
    f.setPostSymmetryAspect(0.7 + 0.6 * Math.random());
    f.setPostSymmetryCRatio(0.7 + 0.8 * Math.random());
    f.setPostSymmetryAngle(95.0 + 20.0 * Math.random());
    f.setPostSymmetryRotation(Math.random() < 0.5 ? 0.0 : Math.random() * 90.0);
    f.setPostSymmetryCentreX(f.getCentreX());
    f.setPostSymmetryCentreY(f.getCentreY());
    f.setPostSymmetryLayers(1);
    f.setPostSymmetryOrder(8);
    f.setPostSymmetryCut(Math.random() < 0.3);
    f.setPostSymmetryCutAngle(Math.random() * 360.0);
    f.setPostSymmetryCutOffset(0.15 + 0.3 * Math.random());
    f.setPostSymmetryGap(0.0);
  }
}

/** a random polyhedral group about the flame's centre, seen along a 2-, 3-, 4- or 5-fold axis or turned at random */
export class PolyhedralRandomSymmetryGenerator {
  getName() { return 'Polyhedral'; }
  addSymmetry(f) {
    const t = pickOne(['POLY_T', 'POLY_TD', 'POLY_TH', 'POLY_O', 'POLY_OH', 'POLY_I', 'POLY_IH']);
    f.setPostSymmetryType(t);
    const ico = t === 'POLY_I' || t === 'POLY_IH';
    const v = Math.random();
    const deg = r => r * 180 / Math.PI;
    if (v < 0.25) { f.setPostSymmetryRotation(0.0); f.setPostSymmetryTilt(0.0); } // 2-fold (4-fold for O) axis towards the viewer
    else if (v < 0.5) { f.setPostSymmetryRotation(45.0); f.setPostSymmetryTilt(deg(Math.atan(Math.sqrt(2.0)))); } // 3-fold axis
    else if (v < 0.7 && ico) { f.setPostSymmetryRotation(0.0); f.setPostSymmetryTilt(deg(Math.atan(2.0 / (1.0 + Math.sqrt(5.0))))); } // 5-fold axis
    else { f.setPostSymmetryRotation(Math.random() * 360.0); f.setPostSymmetryTilt(Math.random() * 180.0 - 90.0); }
    f.setPostSymmetryCentreX(f.getCentreX());
    f.setPostSymmetryCentreY(f.getCentreY());
    f.setPostSymmetryOrder(8);
    // mostly cut: the copies of a flat flame lie on planes through the centre and wash out where they cross
    randomCut(f, 0.7, 0.01 * Math.min(viewWidth(f), viewHeight(f)));
  }
}

/** any symmetry group: wallpaper (two in five), frieze, dihedral, quasiperiodic or hyperbolic */
export class AllGroupsRandomSymmetryGenerator {
  getName() { return 'All symmetry groups'; }
  addSymmetry(f) {
    const r = Math.random();
    const G = r < 0.4 ? WallpaperRandomSymmetryGenerator : r < 0.55 ? FriezeRandomSymmetryGenerator : r < 0.7 ? DihedralRandomSymmetryGenerator
      : r < 0.85 ? QuasiperiodicRandomSymmetryGenerator : HyperbolicRandomSymmetryGenerator;
    new G().addSymmetry(f);
  }
}

// in JWildfire's order (RandomSymmetryGeneratorList)
export const SYMMETRY_GROUP_GENERATORS = [WallpaperRandomSymmetryGenerator, FriezeRandomSymmetryGenerator, DihedralRandomSymmetryGenerator,
  QuasiperiodicRandomSymmetryGenerator, HyperbolicRandomSymmetryGenerator, SpaceGroupsRandomSymmetryGenerator, PolyhedralRandomSymmetryGenerator,
  AllGroupsRandomSymmetryGenerator];
