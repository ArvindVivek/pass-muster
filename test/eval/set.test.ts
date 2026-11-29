import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import requirements from '../../src/engine/data/requirements.json';

type Label = 'on_topic' | 'partly' | 'off_topic';
interface EvalItem {
  id: string;
  reqId: string;
  evidenceTitle: string;
  evidenceKind: 'confluence' | 'jira' | 'attachment';
  evidenceText: string;
  label: Label;
  why: string;
  adversarial?: true;
}

function load(name: string): EvalItem[] {
  return JSON.parse(readFileSync(new URL(`../../eval/${name}`, import.meta.url), 'utf8')) as EvalItem[];
}

const set40 = load('co-evidence-40.json');
const set10 = load('paper-test-10.json');
const all = [...set40, ...set10];
const reqIds = new Set((requirements as { id: string }[]).map((r) => r.id));

const count = (items: EvalItem[], label: Label) => items.filter((i) => i.label === label).length;
const adversarialOff = (items: EvalItem[]) =>
  items.filter((i) => i.label === 'off_topic' && i.adversarial === true).length;
const words = (s: string) => s.trim().split(/\s+/).length;

describe('eval set', () => {
  it('[ours] the 40-set has 16 on_topic, 12 partly and 12 off_topic', () => {
    expect(set40).toHaveLength(40);
    expect(count(set40, 'on_topic')).toBe(16);
    expect(count(set40, 'partly')).toBe(12);
    expect(count(set40, 'off_topic')).toBe(12);
  });

  it('[ours] the paper set has 4 on_topic, 3 partly and 3 off_topic', () => {
    expect(set10).toHaveLength(10);
    expect(count(set10, 'on_topic')).toBe(4);
    expect(count(set10, 'partly')).toBe(3);
    expect(count(set10, 'off_topic')).toBe(3);
  });

  it('[ours] 8 off_topic items in the 40-set and 2 in the paper set are adversarial', () => {
    expect(adversarialOff(set40)).toBe(8);
    expect(adversarialOff(set10)).toBe(2);
    expect(all.filter((i) => i.adversarial && i.label !== 'off_topic')).toHaveLength(0);
  });

  it('[ours] ids are unique and follow ev-NN and pt-NN', () => {
    expect(new Set(set40.map((i) => i.id)).size).toBe(40);
    expect(new Set(set10.map((i) => i.id)).size).toBe(10);
    expect(set40.map((i) => i.id)).toEqual(Array.from({ length: 40 }, (_, n) => `ev-${String(n + 1).padStart(2, '0')}`));
    expect(set10.map((i) => i.id)).toEqual(Array.from({ length: 10 }, (_, n) => `pt-${String(n + 1).padStart(2, '0')}`));
  });

  it('[ours] every reqId is a real requirement id', () => {
    for (const item of all) expect(reqIds.has(item.reqId), `${item.id} ${item.reqId}`).toBe(true);
  });

  it('[ours] the 40-set covers at least 10 of the 14 families', () => {
    const families = new Set(set40.map((i) => i.reqId.split('.')[0]));
    expect(families.size).toBeGreaterThanOrEqual(10);
  });

  it('[ours] every evidence text is 80 to 300 words', () => {
    for (const item of all) {
      const n = words(item.evidenceText);
      expect(n, `${item.id} has ${n} words`).toBeGreaterThanOrEqual(80);
      expect(n, `${item.id} has ${n} words`).toBeLessThanOrEqual(300);
    }
  });

  it('[ours] every item has a title, a valid kind and a why', () => {
    for (const item of all) {
      expect(item.evidenceTitle.length, item.id).toBeGreaterThan(0);
      expect(['confluence', 'jira', 'attachment'], item.id).toContain(item.evidenceKind);
      expect(item.why.length, item.id).toBeGreaterThan(0);
    }
  });

  it('[ours] neither set mentions Brightline', () => {
    expect(JSON.stringify(all).toLowerCase()).not.toContain('brightline');
  });

  it('[ours] no evidence text is shared, within or between the two sets', () => {
    const texts = all.map((i) => i.evidenceText.trim());
    expect(new Set(texts).size).toBe(texts.length);
    const forty = new Set(set40.map((i) => i.evidenceText.trim()));
    for (const item of set10) expect(forty.has(item.evidenceText.trim()), item.id).toBe(false);
  });

  it('[ours] the recomputed label hash equals eval/labels.sha256', () => {
    const canonical = set40
      .map(({ id, label }) => ({ id, label }))
      .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    const hash = createHash('sha256').update(JSON.stringify(canonical)).digest('hex');
    const stored = readFileSync(new URL('../../eval/labels.sha256', import.meta.url), 'utf8').trim();
    expect(hash).toBe(stored);
  });
});
