// node tests/audit.test.js  (sesiones de ejemplo en una carpeta personal temporal)
const assert = require('assert'), fs = require('fs'), path = require('path'), os = require('os');
const { execFileSync } = require('child_process');

const home = fs.mkdtempSync(path.join(os.tmpdir(), 'token-diet-audit-'));
const projects = path.join(home, '.claude', 'projects');
const session = (dir, lines, ageDays = 0) => {
  fs.mkdirSync(path.join(projects, dir), { recursive: true });
  const f = path.join(projects, dir, 's.jsonl');
  fs.writeFileSync(f, lines.map((l) => (typeof l === 'string' ? l : JSON.stringify(l))).join('\n'));
  const t = new Date(Date.now() - ageDays * 864e5);
  fs.utimesSync(f, t, t);
};
const usage = { input_tokens: 100, cache_creation_input_tokens: 1000, cache_creation: { ephemeral_1h_input_tokens: 400 }, cache_read_input_tokens: 5000, output_tokens: 50 };
const m1 = { type: 'assistant', message: { id: 'm1', usage, content: [{ type: 'tool_use', id: 't1', name: 'Read' }] } };
session('C--Users-ana-proyecto', [
  m1,
  { ...m1, message: { ...m1.message, content: [{ type: 'tool_use', id: 't2', name: 'Bash' }] } }, // mismo id: se cuenta una vez
  'esto no es JSON',
  { type: 'user', message: { content: [
    { type: 'tool_result', tool_use_id: 't1', content: [{ type: 'image', source: {} }] },
    { type: 'tool_result', tool_use_id: 't2', content: 'hola' },
    { type: 'text', text: 'no cuenta' },
  ] } },
  { type: 'assistant', message: { id: 'm2', usage: { cache_read_input_tokens: 9000, output_tokens: 10 }, content: [] } },
  { type: 'summary' },
]);
session('C--Users-ana-viejo', [{ type: 'assistant', message: { id: 'v', usage: { input_tokens: 1 }, content: [] } }], 30);

const audit = (...args) => execFileSync('node', [path.join(__dirname, '..', 'scripts', 'audit.js'), ...args], {
  env: { ...process.env, HOME: home, USERPROFILE: home }, encoding: 'utf8',
});

const out = audit('7');
assert.match(out, /^Sesiones 1, llamadas al modelo 2, ultimos 7 dias$/m, 'old sessions filtered, duplicate ids counted once');
assert.match(out, /^Contexto medio por llamada 8K$/m);
// pesos: lectura 14000*0.1, escritura 600*1.25 + 400*2, salida 60*5, entrada 100
const shares = [...out.matchAll(/^ {2}(\S.*?) +([\d.]+)%$/gm)].slice(0, 4).map((m) => [m[1], m[2]]);
assert.deepStrictEqual(shares, [['escritura de cache', '46.3'], ['lectura de cache', '41.8'], ['salida', '9.0'], ['entrada sin cache', '3.0']]);
assert.match(out, /^ {2}proyecto +llamadas +2 +media +8K +max +9K$/m, 'project name without the user folder prefix');
assert.match(out, /por tamano \(1 de imagen\/pdf\)/);
assert.match(out, /^ {2}Read \(image\/pdf\) /m);
assert.match(out, /^ {2}Bash +6 caracteres/m);

assert.match(audit(), /^Sesiones 2, llamadas al modelo 3$/m, 'no argument: every session');

fs.rmSync(home, { recursive: true, force: true });
console.log('audit: all checks passed');
