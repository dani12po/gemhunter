import { describe, it, expect } from 'vitest';
import { classifyNarrative } from '../narrative';

describe('classifyNarrative — word-boundary tokenization (GH-F03)', () => {
  // ── Must NOT match ────────────────────────────────────────────────────────

  it('"Rain" (name) → NOT AI ("ai" is a substring of "Rain" but not a whole word)', () => {
    expect(classifyNarrative({ name: 'Rain', symbol: 'RAIN' }).id).not.toBe('ai');
  });

  it('"Education" → NOT Meme ("cat" is a substring but not a whole word)', () => {
    expect(classifyNarrative({ name: 'Education', symbol: 'EDU' }).id).not.toBe('meme');
  });

  it('"Aiden" → NOT AI ("ai" is a substring of "Aiden" but not a whole word)', () => {
    expect(classifyNarrative({ name: 'Aiden', symbol: 'ADN' }).id).not.toBe('ai');
  });

  it('"Main Street Token" → NOT AI (contains "ain" not "ai" as word)', () => {
    expect(classifyNarrative({ name: 'Main Street Token', symbol: 'MAIN' }).id).not.toBe('ai');
  });

  it('"Tails" → NOT AI', () => {
    expect(classifyNarrative({ name: 'Tails', symbol: 'TAILS' }).id).not.toBe('ai');
  });

  it('"Catch" → NOT Meme (contains "cat" but not as whole word)', () => {
    expect(classifyNarrative({ name: 'Catch Token', symbol: 'CATCH' }).id).not.toBe('meme');
  });

  it('"Realm" → NOT RWA ("real" substring of "Realm")', () => {
    expect(classifyNarrative({ name: 'Realm', symbol: 'RLM' }).id).not.toBe('rwa');
  });

  // ── Must MATCH ────────────────────────────────────────────────────────────

  it('"AI Agent Protocol" → AI', () => {
    expect(classifyNarrative({ name: 'AI Agent Protocol', symbol: 'AAP' }).id).toBe('ai');
  });

  it('"PEPE" (symbol) → Meme', () => {
    expect(classifyNarrative({ name: 'Pepe Coin', symbol: 'PEPE' }).id).toBe('meme');
  });

  it('"PEPE" (name only) → Meme', () => {
    expect(classifyNarrative({ name: 'PEPE', symbol: 'XYZ' }).id).toBe('meme');
  });

  it('"DeFi Yield Farm" → DeFi', () => {
    expect(classifyNarrative({ name: 'DeFi Yield Farm', symbol: 'DYF' }).id).toBe('defi');
  });

  it('"Gaming Arena" → Gaming', () => {
    expect(classifyNarrative({ name: 'Gaming Arena', symbol: 'GAME' }).id).toBe('gaming');
  });

  it('"Real World Asset Token" → RWA (phrase match)', () => {
    expect(classifyNarrative({ name: 'Real World Asset Token', symbol: 'RWAT' }).id).toBe('rwa');
  });

  // ── Edge cases ────────────────────────────────────────────────────────────

  it('empty name and symbol → Uncategorized', () => {
    expect(classifyNarrative({ name: '', symbol: '' }).id).toBe('uncategorized');
  });

  it('unknown token → Uncategorized', () => {
    expect(classifyNarrative({ name: 'Mystery Token XZ99', symbol: 'XZ99' }).id).toBe('uncategorized');
  });

  it('label for Uncategorized is "Uncategorized"', () => {
    expect(classifyNarrative({ name: '', symbol: '' }).label).toBe('Uncategorized');
  });

  it('label for AI is "AI"', () => {
    expect(classifyNarrative({ name: 'AI Protocol', symbol: 'AIP' }).label).toBe('AI');
  });
});
