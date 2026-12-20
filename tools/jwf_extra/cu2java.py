#!/usr/bin/env python3
"""Copy a GPU snippet (tools/gpu_manual/<name>.cu) into its Java class (tools/jwf_extra/<Class>.java) as getGPUCode() and
getGPUFunctions(), so JWildfire's FARender runs the same code Campfire's GPU checks. Replaces the methods between the
markers if they are there. Usage: python3 tools/jwf_extra/cu2java.py name Class [name Class ...]"""
import re, sys, os
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
def jstr(lines, indent='        '):
    out = []
    for l in lines:
        s = l.replace('\\', '\\\\').replace('"', '\\"')
        out.append(indent + '+ "' + s + '\\n"')
    return '\n'.join(out) if out else indent + '+ ""'
for name, cls in zip(sys.argv[1::2], sys.argv[2::2]):
    cu = open(os.path.join(ROOT, 'tools/gpu_manual', name + '.cu')).read()
    main, _, fn = cu.partition('\n// helpers\n')
    body = [l for l in main.split('\n') if not re.match(r'^// (set:|loose|state:|stateReset:|zextra:|table|tableinst|skipdefault|reseed:)', l)]
    while body and body[0].startswith('//'): body.pop(0)   # the header comment
    while body and not body[-1].strip(): body.pop()
    fns = [l for l in fn.split('\n')]
    while fns and not fns[-1].strip(): fns.pop()
    meth = ('  // GPU (FARender): the same code as tools/gpu_manual/%s.cu in Campfire, which checks it against transform()\n' % name
        + '  // BEGIN GPU\n'
        + '  @Override\n  public String getGPUCode(FlameTransformationContext context) {\n    return ""\n' + jstr(body) + ';\n  }\n\n'
        + '  @Override\n  public String getGPUFunctions(FlameTransformationContext context) {\n    return ""\n' + jstr(fns) + ';\n  }\n'
        + '  // END GPU\n\n')
    p = os.path.join(ROOT, 'tools/jwf_extra', cls + '.java')
    j = open(p).read()
    if '// BEGIN GPU' in j:
        j = re.sub(r'  // GPU \(FARender\).*?// END GPU\n\n', lambda m: meth, j, flags=re.S)
    else:
        k = j.index('  @Override\n  public String getName()')
        j = j[:k] + meth + j[k:]
    open(p, 'w').write(j)
    print(cls, len(body), 'lines,', len(fns), 'helper lines')
