import { createInMemoryEnginePorts } from '@infrastructure';
import { army, ownedArmyStorage, recordingLogger, whiteArmyId } from '@testing';
import { createGameSessionUseCases } from './game-session-use-cases';

describe('createGameSessionUseCases function', () => {
  it(
    'exposes the session port methods and fanout hooks',
    { timeout: 5000 },
    () => {
      expect.hasAssertions();

      // In-memory engine ports and a one-army stand-in are enough: the test only checks the shape, and calls no use case.
      const enginePorts = createInMemoryEnginePorts();
      const runtime = createGameSessionUseCases({
        botTurnGapMs: 0,
        enginePorts,
        forgetEngineGame: enginePorts.forgetGame,
        logger: recordingLogger(),
        ownedArmyStorage: ownedArmyStorage({
          [whiteArmyId]: army(whiteArmyId),
        }),
      });

      expect(runtime.createVsBotGame).toBeTypeOf('function');
      expect(runtime.fanoutEvent).toBeTypeOf('function');
      expect(runtime.fanoutRoundSnapshot).toBeTypeOf('function');
      expect(runtime.registerSeatConnection).toBeTypeOf('function');
    },
  );
});
