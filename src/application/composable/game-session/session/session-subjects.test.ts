import { sessionSubjects } from './session-subjects';

describe('sessionSubjects function', () => {
  it('names the human of a vs-bot game', { timeout: 5000 }, () => {
    expect.hasAssertions();

    const subjects = sessionSubjects({
      gameMode: 'mini',
      humanSide: 'white',
      humanSubject: 'auth0|human',
      kind: 'vsBot',
    });

    expect(subjects).toStrictEqual(['auth0|human']);
  });

  it('names the creator of a bot-vs-bot game', { timeout: 5000 }, () => {
    expect.hasAssertions();

    const subjects = sessionSubjects({
      creatorSubject: 'auth0|creator',
      gameMode: 'mini',
      kind: 'botVsBot',
      stuck: false,
    });

    expect(subjects).toStrictEqual(['auth0|creator']);
  });

  it('names the creator of a room', { timeout: 5000 }, () => {
    expect.hasAssertions();

    const subjects = sessionSubjects({
      createdAt: 0,
      creatorArmyId: 'army-1',
      creatorSide: 'white',
      creatorSubject: 'auth0|creator',
      gameMode: 'mini',
      kind: 'room',
    });

    expect(subjects).toStrictEqual(['auth0|creator']);
  });

  it('names both players of a game between two', { timeout: 5000 }, () => {
    expect.hasAssertions();

    const subjects = sessionSubjects({
      blackSubject: 'auth0|black',
      gameMode: 'mini',
      kind: 'pvp',
      whiteSubject: 'auth0|white',
    });

    expect(subjects).toStrictEqual(['auth0|white', 'auth0|black']);
  });
});
