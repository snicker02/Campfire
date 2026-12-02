// choices.js — names for variation parameters that pick one of a list (an integer 0, 1, 2, ...), shown under the
// parameter's slider in the transform editor
const PS_GROUPS = ['tetrahedral (Td)', 'octahedral (Oh)', 'icosahedral (Ih)', 'dihedral (Dnh, order n)', 'chiral tetrahedral (T)',
  'chiral octahedral (O)', 'chiral icosahedral (I)', 'pyritohedral (Th)', 'cyclic (Cn)', 'pyramidal (Cnv)', 'Cnh', 'rotoreflection (S2n)',
  'chiral dihedral (Dn)', 'antiprismatic (Dnd)', '(p,q,r) triangle group in the plane (order = p, tri_q, tri_r)', 'none (projection only)'];
const CHOICES = {
  polyhedral_sphere: {
    group: PS_GROUPS,
    projection: ['stereographic (flat)', 'Lambert equal-area (flat)', 'orthographic, front half (flat)', 'equirectangular (flat)',
      '3D: a solid shape; pitch or yaw the camera, or use solid rendering, to see its depth', 'sphere chain (3D, CPU only)'],
    direct_color: ['off', 'per-tile hue', 'mirror parity', 'distance from the Wythoff point', 'radius / depth', 'distance to the nearest edge',
      'face class', 'face radial', 'face bands', 'chiral pairs', 'tile shift', 'latitude', 'longitude', 'angle around the Wythoff point'],
    tiles: ['all tiles', 'fundamental domain only', 'rotations only'],
    edge_mode: ['tile edges', 'mirror lines'],
    tri_model: ['Poincaré disk', 'upper half-plane', 'Klein'],
    dc_wrap: ['auto', 'clamp', 'cycle', 'mirror'],
    lift: ['stereographic', 'matched to the projection'],
    input_3d: ['off: lift the 2D point onto the sphere', 'on: fold the 3D point'],
    ortho_back: ['hide the back half', 'show the back half'],
  },
};
export function paramChoices(variation, param) { const c = CHOICES[variation]; return (c && c[param]) || null; }
export function choiceText(list, value) {
  const i = Math.round(Number(value));
  const k = Math.min(list.length - 1, Math.max(0, i));
  return `${k}: ${list[k]}` + (k !== i ? ` (${i} counts as ${k})` : '');
}
