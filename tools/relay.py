"""Build the browser rules module for PhaseOne from these exact Level-Edit sources."""
from pathlib import Path

root = Path(__file__).resolve().parents[1]
def source(name):
    text = (root / 'src' / (name + '.js')).read_text()
    return text.split('if(typeof module')[0].rstrip() + '\n'

engine = source('engine')
engine = engine[:engine.index('  const contract')] + engine[engine.index('  function requireThat'):]
engine = engine.replace('return {contract,compile','return {compile')
architect = source('architect').split('  function setTile')[0] + '  return {canonical,revision};\n})();\n'
translator = source('translator').split('  function fragment')[0] + '  return {phaseOne};\n})();\n'
director = source('director').split('    function frames')[0] + '''    return {g,validate};
  }
  return {prepare,pose,roles,clear,enter};
})();
'''
combat = source('combat').split('  function replay(')[0] + '''  return {start,weapons,defaults,fire,reload};
})();
'''
# The same browser branches run in the standalone editor and in the native ESM loader.
header = """// QSOL-IMC · Apache-2.0 · Generated from Level-Edit by tools/relay.py.
// Browser-only subset. Editor prompts, patch editing and simulation agents omitted.
const module=undefined;
"""
out = root / 'build' / 'level-edit.mjs'
out.parent.mkdir(exist_ok=True)
out.write_text('\n'.join([header,engine,architect,translator,director,combat,source('world'),
    'const {phaseOne}=Translator;\nexport {WorldBuilder,phaseOne,Combat};\n']))
