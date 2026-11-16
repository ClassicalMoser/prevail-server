import { isStoredCommandCardDefinition } from './is-stored-command-card-definition';
import { tempCommandCards } from '@testing';

describe('isStoredCommandCardDefinition function', () => {
  it(
    'accepts a definition with every field a card reads',
    { timeout: 5000 },
    () => {
      expect.hasAssertions();

      // The definition columns of a sample card, as publishing writes them.
      const card = tempCommandCards[0];
      const definition = {
        initiative: card.initiative,
        modifiers: card.modifiers,
        command: card.command,
        roundEffect: card.roundEffect,
        unitSupport: card.unitSupport,
        cost: card.cost,
      };

      expect(isStoredCommandCardDefinition(definition)).toBe(true);
    },
  );

  it(
    'accepts a definition the current rules would reject',
    { timeout: 5000 },
    () => {
      expect.hasAssertions();

      // A cost of zero fails the card schema, but the shape is whole: a card
      // stored under older rules still reads, so armies holding it load.
      const card = tempCommandCards[0];
      const definition = {
        initiative: card.initiative,
        modifiers: card.modifiers,
        command: card.command,
        roundEffect: card.roundEffect,
        unitSupport: card.unitSupport,
        cost: 0,
      };

      expect(isStoredCommandCardDefinition(definition)).toBe(true);
    },
  );

  it('refuses a definition with no command', { timeout: 5000 }, () => {
    expect.hasAssertions();

    // Initiative and cost alone: the card would load without its order.
    const definition = { initiative: 2, cost: 3, modifiers: [] };

    expect(isStoredCommandCardDefinition(definition)).toBe(false);
  });
});
