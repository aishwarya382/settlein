import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_DATA_PATH = path.resolve(__dirname, '../../data/checklistTemplates.json');

export function loadTemplatesData(filePath = DEFAULT_DATA_PATH) {
  const raw = fs.readFileSync(filePath, 'utf-8');
  return JSON.parse(raw);
}

function matchesFacts(appliesWhen = {}, facts = {}) {
  return Object.entries(appliesWhen).every(([key, expected]) => facts[key] === expected);
}

function mergeOverrides(template, fromState, toState) {
  const stateOverride = template.rules?.stateOverrides?.[toState] || {};
  const pairKey = `${fromState}->${toState}`;
  const pairOverride = template.rules?.pairOverrides?.[pairKey] || {};

  return {
    templateKey: template.key,
    title: pairOverride.title || stateOverride.title || template.title,
    category: pairOverride.category || stateOverride.category || template.category,
    officialLink: pairOverride.officialLink || stateOverride.officialLink || template.officialLink,
    requiredDocs: pairOverride.requiredDocs || stateOverride.requiredDocs || template.requiredDocs,
    steps: pairOverride.steps || stateOverride.steps || template.steps,
    defaultDeadlineDays:
      pairOverride.defaultDeadlineDays ??
      stateOverride.defaultDeadlineDays ??
      template.defaultDeadlineDays,
    dependsOn: pairOverride.dependsOn || stateOverride.dependsOn || template.dependsOn || [],
  };
}

function topoSort(items) {
  const byKey = new Map(items.map((item) => [item.templateKey, item]));
  const inDegree = new Map();
  const dependents = new Map();

  for (const item of items) {
    const validDeps = item.dependsOn.filter((dep) => byKey.has(dep));
    inDegree.set(item.templateKey, validDeps.length);
    for (const dep of validDeps) {
      if (!dependents.has(dep)) dependents.set(dep, []);
      dependents.get(dep).push(item.templateKey);
    }
  }

  const queue = items
    .filter((item) => inDegree.get(item.templateKey) === 0)
    .sort((a, b) => a.defaultDeadlineDays - b.defaultDeadlineDays || a.templateKey.localeCompare(b.templateKey));

  const sorted = [];
  while (queue.length > 0) {
    const current = queue.shift();
    sorted.push(current);

    for (const depKey of dependents.get(current.templateKey) || []) {
      const nextDeg = inDegree.get(depKey) - 1;
      inDegree.set(depKey, nextDeg);
      if (nextDeg === 0) {
        queue.push(byKey.get(depKey));
        queue.sort(
          (a, b) => a.defaultDeadlineDays - b.defaultDeadlineDays || a.templateKey.localeCompare(b.templateKey)
        );
      }
    }
  }

  // Fallback if a cycle exists in data
  if (sorted.length < items.length) {
    const seen = new Set(sorted.map((i) => i.templateKey));
    for (const item of items) {
      if (!seen.has(item.templateKey)) sorted.push(item);
    }
  }

  return sorted;
}

export function generateChecklist(fromState, toState, facts = {}, moveDate = new Date(), data = null) {
  const { version, templates } = data || loadTemplatesData();
  const baseDate = new Date(moveDate);

  const applicable = templates
    .filter((tpl) => matchesFacts(tpl.rules?.appliesWhen, facts))
    .map((tpl) => mergeOverrides(tpl, fromState, toState));

  const ordered = topoSort(applicable);

  const items = ordered.map((item) => {
    const deadline = new Date(baseDate.getTime() + item.defaultDeadlineDays * 86400000);
    return {
      templateKey: item.templateKey,
      title: item.title,
      category: item.category,
      officialLink: item.officialLink,
      requiredDocs: item.requiredDocs,
      steps: item.steps,
      dependsOn: item.dependsOn,
      deadline,
      status: 'todo',
      notes: '',
      linkedDocs: [],
    };
  });

  return { version, items };
}
