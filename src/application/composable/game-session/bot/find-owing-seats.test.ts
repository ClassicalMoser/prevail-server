import assert from 'node:assert/strict';
import type { LegalPlayerChoiceOptions } from '@classicalmoser/prevail-rules/domain';
import { tempCommandCards } from '@testing';
import { findOwingSeats } from './find-owing-seats';

const card = tempCommandCards[0];

describe('findOwingSeats function', () => {
  it('names the one side the rules name', { timeout: 5000 }, () => {
    expect.hasAssertions();

    // TODO(wrong): rules dropped doneIssuingCommands; the fixture is now a rally.
    // The rules name black alone as the player who must finish issuing commands.
    // Black alone owes a rally choice: any one-side prompt serves here.
    const options: LegalPlayerChoiceOptions = {
      choiceType: 'chooseRally',
      events: [],
      playerSource: 'black',
    };

    expect(findOwingSeats(options)).toStrictEqual(['black']);
  });

  it('leaves out a seat whose card is already down', { timeout: 5000 }, () => {
    expect.hasAssertions();

    // `card` is a sample command card; assert it exists so the event below is well-formed.
    assert.ok(card !== undefined);
    // White has laid its card, so only black's card events remain.
    const options: LegalPlayerChoiceOptions = {
      choiceType: 'chooseCard',
      events: [
        {
          card,
          choiceType: 'chooseCard',
          eventType: 'playerChoice',
          player: 'black',
        },
      ],
      playerSource: 'bothPlayers',
    };

    expect(findOwingSeats(options)).toStrictEqual(['black']);
  });
});
