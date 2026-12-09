// node tests/hooks.test.js  (la configuración del plugin apunta a archivos que existen)
const assert = require('assert'), fs = require('fs'), path = require('path');

const root = path.join(__dirname, '..');
const read = (p) => JSON.parse(fs.readFileSync(path.join(root, p), 'utf8'));
const config = read('hooks/hooks.json');
const plugin = read('.claude-plugin/plugin.json');
const market = read('.claude-plugin/marketplace.json');

for (const m of config.modules) assert.ok(fs.existsSync(path.join(root, 'hooks', m)), `module ${m} exists`);
const events = Object.keys(config.hooks);
assert.deepStrictEqual(events.sort(), ['PreToolUse', 'SessionStart', 'SubagentStart', 'UserPromptSubmit']);
for (const [event, groups] of Object.entries(config.hooks)) {
  for (const h of groups.flatMap((g) => g.hooks)) {
    assert.strictEqual(h.command, 'node', `${event} runs node`);
    const script = h.args[0].replace('${CLAUDE_PLUGIN_ROOT}', root);
    assert.ok(fs.existsSync(script), `${event}: ${h.args[0]} exists`);
    assert.ok(h.timeout > 0 && h.timeout <= 30, `${event}: short timeout`);
    assert.match(h.statusMessage, /^token-diet: /);
  }
}
assert.strictEqual(config.hooks.PreToolUse[0].matcher, 'Read', 'images are only shrunk on Read');
assert.deepStrictEqual(config.hooks.SubagentStart[0].hooks[0].args.slice(1), ['SubagentStart']);

assert.match(plugin.version, /^\d+\.\d+\.\d+$/);
assert.strictEqual(plugin.name, 'token-diet');
assert.strictEqual(market.plugins[0].name, plugin.name);
assert.ok(fs.existsSync(path.join(root, plugin.types)), 'types file exists');
assert.ok(fs.existsSync(path.join(root, 'rules.md')));

console.log('hooks: all checks passed');
