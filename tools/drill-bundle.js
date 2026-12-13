// SPDX-License-Identifier: Apache-2.0
// Create a second *lexical* instance of the combat kernel, not a second game.
// No runtime eval/iframe/worker, no network; remains usable in a file:// build.
// Stable declaration boundaries are checked so refactors fail the build
// instead of silently sharing an omitted routine with the live game.
module.exports = function drillBundle(read) {
  const source = new Map();
  function section(file, from, to) {
    if (!source.has(file)) source.set(file, '\n' + read(file));
    const input = source.get(file);
    const a = input.indexOf('\n' + from), b = input.indexOf('\n' + to);
    if (a < 0 || b <= a || a !== input.lastIndexOf('\n' + from) || b !== input.lastIndexOf('\n' + to))
      throw Error('Review drill combat boundary: ' + file + ' ' + from + ' … ' + to);
    return input.slice(a + 1, b);
  }
  const core = (a, b) => section('core.js', a, b);
  const shared = [
    read('combat.js'),
    section('telemetry.js', 'const CombatTelemetry =', 'function bankInterestShare('),
    section('enemy-actions.js', 'const EnemyRemains=', 'function enemyCastCue('),
    section('presentation.js', 'const PresentationRandom =', 'const Graphics ='),
    core('const clamp =', 'function bedGoldEff('),
    core('function diffCfg(', 'function placeBuildingAt('),
    core('const storyHpMul =', 'function doorMaxHp('),
    core('let G = null;', 'function towerPanelDps('),
    core('const runeSlots =', 'function ensureRuneSlots('),
    core('const canFire =', 'const SELL_RATE ='),
    core('function tryBuild(', 'function tryUpgrade('),
    core('function spawnParts(', 'function updateEconomy('),
    core('function damageTarget(', 'function priorityBossThreat('),
    core('function bossPhases(', 'function rollEvent('),
    core('function useSkill(', 'function checkAchievements('),
  ].join('\n');
  const forbidden = /\b(?:META|Store|saveMeta|grantMetaReward|SaveSystem|saveGame|localStorage|sessionStorage|indexedDB|runeSeq|rollRune|showVictory|showGameOver|document|globalThis|fetch|setInterval|requestAnimationFrame|Audio)\b/;
  if (forbidden.test(shared) || /\bwindow\s*[.\[]/.test(shared))
    throw Error('A menu, storage or progression dependency entered the drill kernel');
  const sectionTag = '/* inject:drill-combat */';
  const template = read('drill-sim.js');
  if (template.split(sectionTag).length !== 2) throw Error('Missing drill combat injection point');
  return template.replace(sectionTag, () => shared);
};
