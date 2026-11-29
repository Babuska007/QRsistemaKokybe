/*
 * Lokalus kodo metrikų skaičiavimas (pagalbinis įrankis; galutinės reikšmės
 * ataskaitai tikrinamos SonarQube ir es6-plato).
 *
 *  - CC     : ciklomatinis sudėtingumas pagal SonarJS taisykles (+1 už funkciją,
 *             if, ?:, ciklą, case, &&, ||, ??), suma faile (taip rodo SonarQube)
 *  - Fn     : funkcijų skaičius faile
 *  - CCmax  : didžiausias vienos funkcijos ciklomatinis sudėtingumas
 *  - COG    : kognityvinis sudėtingumas (eslint-plugin-sonarjs), suma faile
 *  - MI     : priežiūrumo indeksas, tas pats variklis ir nustatymai kaip es6-plato
 *             (typhonjs-escomplex, newmi), bet su moderniu parseriu (espree), todėl
 *             veikia ir su `?.` sintakse, kurios es6-plato senas parseris nepalaiko
 *
 * Naudojimas: node scripts/metrics.js routes/qrcodes.js routes/scans.js
 */
const fs = require('fs');
const path = require('path');
const espree = require('espree');
const { ESLint } = require('eslint');
const escomplex = require('typhonjs-escomplex');

const FUNCTION_TYPES = new Set(['FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression']);
const BRANCH_TYPES = new Set([
  'IfStatement', 'ConditionalExpression', 'LogicalExpression',
  'ForStatement', 'ForInStatement', 'ForOfStatement', 'WhileStatement', 'DoWhileStatement',
]);

function parse(code) {
  return espree.parse(code, { ecmaVersion: 'latest', sourceType: 'script', loc: true, range: true });
}

/** Grąžina kiekvienos funkcijos CC sąrašą ir modulio lygio šakų skaičių. */
function sonarCyclomatic(ast) {
  const perFunction = [];
  let topLevel = 0;
  (function walk(node, current) {
    if (!node || typeof node.type !== 'string') return;
    let owner = current;
    if (FUNCTION_TYPES.has(node.type)) {
      owner = { cc: 1 };
      perFunction.push(owner);
    } else if (BRANCH_TYPES.has(node.type) || (node.type === 'SwitchCase' && node.test)) {
      if (current) current.cc++; else topLevel++;
    }
    for (const key of Object.keys(node)) {
      const v = node[key];
      if (Array.isArray(v)) v.forEach((c) => walk(c, owner));
      else if (v && typeof v === 'object' && key !== 'loc' && key !== 'range') walk(v, owner);
    }
  })(ast, null);
  const values = perFunction.map((f) => f.cc);
  return { total: values.reduce((a, b) => a + b, 0) + topLevel, count: values.length, max: Math.max(0, ...values) };
}

function maintainabilityIndex(ast) {
  return escomplex.analyzeModuleAST(ast, { newmi: true, loc: true, range: true }).maintainability;
}

(async () => {
  const files = process.argv.slice(2);
  const eslint = new ESLint({
    overrideConfigFile: true,
    overrideConfig: {
      plugins: { sonarjs: require('eslint-plugin-sonarjs') },
      languageOptions: { ecmaVersion: 'latest', sourceType: 'commonjs' },
      rules: { 'sonarjs/cognitive-complexity': ['error', 0] },
    },
  });
  const results = await eslint.lintFiles(files);
  const cols = ['CC', 'Fn', 'CCmax', 'COG', 'MI', 'Eil.'];
  console.log('Failas'.padEnd(40) + cols.map((c) => c.padStart(7)).join(''));
  for (const r of results) {
    const cog = r.messages
      .filter((m) => m.ruleId === 'sonarjs/cognitive-complexity')
      .reduce((s, m) => s + Number(/from (\d+)/.exec(m.message)[1]), 0);
    const code = fs.readFileSync(r.filePath, 'utf8');
    const ast = parse(code);
    const cc = sonarCyclomatic(ast);
    const row = [cc.total, cc.count, cc.max, cog, maintainabilityIndex(ast).toFixed(2), code.split('\n').length];
    const rel = path.relative(process.cwd(), r.filePath).split(path.sep).join('/');
    console.log(rel.padEnd(40) + row.map((v) => String(v).padStart(7)).join(''));
  }
})();
