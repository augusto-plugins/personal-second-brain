import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import * as brainConfig from "./brain_config.mjs";
import { withTmp } from "./testing/helpers.mjs";

const BRAIN_YML = `
brain: "Test Brain"
root: "."
configs: ".claude/shared-brain"
python: "/opt/custom/interpreter"
engine:
  vendored_at: "~/.local/share/brain-sharing/engine/current"
`;

function makeBrain(d, body = BRAIN_YML) {
  fs.mkdirSync(path.join(d, ".claude", "shared-brain"), { recursive: true });
  const p = path.join(d, ".claude", "brain.yml");
  fs.writeFileSync(p, body, "utf8");
  return p;
}
const real = (p) => fs.realpathSync(p);

test("a relative root resolves against the brain dir", () =>
  withTmp((d) => {
    const cfg = brainConfig.load(makeBrain(d));
    assert.equal(real(cfg.root), real(d));
    assert.equal(real(cfg.configs), real(path.join(d, ".claude", "shared-brain")));
  }));

test("an absolute root is used as is", () =>
  withTmp((d) => {
    // Single-quoted: a Windows path in double quotes is read as YAML escapes
    // (\U in C:\Users), which is the documented gotcha in brain-yml.md.
    const p = makeBrain(d, BRAIN_YML.replace('root: "."', `root: '${d}'`));
    assert.equal(real(brainConfig.load(p).root), real(d));
  }));

test("the python pin is returned and optional", () => {
  withTmp((d) => assert.equal(brainConfig.load(makeBrain(d)).python, "/opt/custom/interpreter"));
  withTmp((d) =>
    assert.equal(brainConfig.load(makeBrain(d, 'brain: "B"\nroot: "."\nconfigs: ".claude/shared-brain"\n')).python, null),
  );
});

test("default_config is returned and optional", () => {
  withTmp((d) => assert.equal(brainConfig.load(makeBrain(d, BRAIN_YML + 'default_config: "riley.yml"\n')).default_config, "riley.yml"));
  withTmp((d) => assert.equal(brainConfig.load(makeBrain(d)).default_config, null));
});

test("vendored_at is expanded", () =>
  withTmp((d) => {
    const got = brainConfig.load(makeBrain(d)).engine_vendored_at;
    assert.ok(!got.startsWith("~"), got);
  }));

test("a missing file raises", () => {
  assert.throws(() => brainConfig.load("/nonexistent/brain.yml"), brainConfig.BrainConfigError);
});

test("a missing required key raises, naming it", () =>
  withTmp((d) => {
    assert.throws(() => brainConfig.load(makeBrain(d, 'brain: "B"\n')), (e) => e instanceof brainConfig.BrainConfigError && /root, configs/.test(e.message));
  }));

test("a brain.yml that is not a mapping raises", () =>
  withTmp((d) => {
    assert.throws(() => brainConfig.load(makeBrain(d, "- a\n- b\n")), brainConfig.BrainConfigError);
  }));

test("find walks up to the brain root", () =>
  withTmp((d) => {
    makeBrain(d);
    const deep = path.join(d, "20 - Projects", "Client", "Meetings");
    fs.mkdirSync(deep, { recursive: true });
    assert.equal(real(brainConfig.find(deep)), real(path.join(d, ".claude", "brain.yml")));
  }));

test("find raises when not in a brain", () =>
  withTmp((d) => {
    assert.throws(() => brainConfig.find(d), brainConfig.BrainConfigError);
  }));
