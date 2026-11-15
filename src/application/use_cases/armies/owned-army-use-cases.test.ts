import type { ArmyWriteBody } from '@classicalmoser/prevail-contracts';
import type { Army } from '@classicalmoser/prevail-rules/domain';
import type { OwnedArmyStorage, OwnedArmyUseCasesPort } from '@ports';
import { createOwnedArmyUseCases } from './owned-army-use-cases';

const ownerAuthSub = 'auth0|owner-1';

const emptyArmy = (id: string): Army => ({
  commandCards: [],
  id,
  name: 'Test Army',
  units: [],
});

const emptyWriteBody = (): ArmyWriteBody => ({
  commandCards: [],
  name: 'Test Army',
  units: [],
});

const buildStorage = (
  overrides: Partial<OwnedArmyStorage> = {},
): OwnedArmyStorage => ({
  getOwnedArmies: vi.fn<OwnedArmyStorage['getOwnedArmies']>(),
  getOwnedArmyById: vi.fn<OwnedArmyStorage['getOwnedArmyById']>(),
  createOwnedArmy: vi.fn<OwnedArmyStorage['createOwnedArmy']>(),
  updateOwnedArmy: vi.fn<OwnedArmyStorage['updateOwnedArmy']>(),
  archiveOwnedArmy: vi.fn<OwnedArmyStorage['archiveOwnedArmy']>(),
  getUnplayableCardIds: vi.fn<OwnedArmyStorage['getUnplayableCardIds']>(),
  ...overrides,
});

const createUseCases = (
  storage: OwnedArmyStorage = buildStorage(),
): OwnedArmyUseCasesPort =>
  createOwnedArmyUseCases({ ownedArmyStorage: storage });

describe('getOwnedArmies', () => {
  it(
    'returns armies from storage for the owner',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // Two armies the owner has saved; the storage mock stands in for the database.
      const armies = [emptyArmy('a'), emptyArmy('b')];
      const getOwnedArmies = vi
        .fn<OwnedArmyStorage['getOwnedArmies']>()
        .mockResolvedValue({ success: true, data: armies });
      const storage = buildStorage({ getOwnedArmies });
      const useCases = createUseCases(storage);

      // The use case passes only the owner's auth subject, so one owner never sees another's armies.
      const result = await useCases.getOwnedArmies(ownerAuthSub);

      expect(result).toStrictEqual({ success: true, data: armies });
      expect(getOwnedArmies).toHaveBeenCalledWith(ownerAuthSub);
    },
  );
});

describe('getOwnedArmyById', () => {
  it('returns the army when found', { timeout: 5000 }, async () => {
    expect.hasAssertions();

    // An empty army is enough: the use case only passes it through.
    const army = emptyArmy('army-1');
    const getOwnedArmyById = vi
      .fn<OwnedArmyStorage['getOwnedArmyById']>()
      .mockResolvedValue({ success: true, data: army });
    const storage = buildStorage({ getOwnedArmyById });
    const useCases = createUseCases(storage);

    // Both the owner and the army id go to storage, so lookup is scoped to the owner.
    const result = await useCases.getOwnedArmyById(ownerAuthSub, 'army-1');

    expect(result).toStrictEqual({ success: true, data: army });
    expect(getOwnedArmyById).toHaveBeenCalledWith(ownerAuthSub, 'army-1');
  });
});

describe('createOwnedArmy', () => {
  it('returns the storage-assigned army id', { timeout: 5000 }, async () => {
    expect.hasAssertions();

    // Storage assigns the id; the use case must return it as given.
    const createOwnedArmy = vi
      .fn<OwnedArmyStorage['createOwnedArmy']>()
      .mockResolvedValue({ success: true, data: 'new-id' });
    const storage = buildStorage({ createOwnedArmy });
    const useCases = createUseCases(storage);

    const result = await useCases.createOwnedArmy(ownerAuthSub);

    expect(result).toStrictEqual({ success: true, data: 'new-id' });
    // A new army starts under the default name, since a create request carries no body.
    expect(createOwnedArmy).toHaveBeenCalledWith(ownerAuthSub, 'Untitled army');
  });
});

describe('updateOwnedArmy', () => {
  it(
    'returns empty object on success (read via GET)',
    { timeout: 5000 },
    async () => {
      expect.hasAssertions();

      // The write body's `name` is the army's name on the wire.
      const body = emptyWriteBody();
      const updateOwnedArmy = vi
        .fn<OwnedArmyStorage['updateOwnedArmy']>()
        .mockResolvedValue({ success: true, data: undefined });
      const storage = buildStorage({ updateOwnedArmy });
      const useCases = createUseCases(storage);

      const result = await useCases.updateOwnedArmy(
        ownerAuthSub,
        'army-1',
        body,
      );

      // Success carries no army back: clients read the update with a GET.
      expect(result).toStrictEqual({ success: true, data: {} });
      expect(updateOwnedArmy).toHaveBeenCalledWith(ownerAuthSub, 'army-1', {
        armyName: 'Test Army',
        units: body.units,
        commandCards: body.commandCards,
      });
    },
  );

  it('propagates storage errors', { timeout: 5000 }, async () => {
    expect.hasAssertions();

    // Storage refuses with not-found, as it would for an army the owner does not have.
    const updateOwnedArmy = vi
      .fn<OwnedArmyStorage['updateOwnedArmy']>()
      .mockResolvedValue({
        success: false,
        message: 'Army not found',
        status: 404,
      });
    const storage = buildStorage({ updateOwnedArmy });
    const useCases = createUseCases(storage);

    // The id names an army that does not exist.
    const result = await useCases.updateOwnedArmy(
      ownerAuthSub,
      'missing',
      emptyWriteBody(),
    );

    expect(result).toStrictEqual({
      success: false,
      message: 'Army not found',
      status: 404,
    });
  });
});

describe('archiveOwnedArmy', () => {
  it('returns no-content on success', { timeout: 5000 }, async () => {
    expect.hasAssertions();

    // Archiving succeeds in storage and returns nothing.
    const archiveOwnedArmy = vi
      .fn<OwnedArmyStorage['archiveOwnedArmy']>()
      .mockResolvedValue({ success: true, data: undefined });
    const storage = buildStorage({ archiveOwnedArmy });
    const useCases = createUseCases(storage);

    const result = await useCases.archiveOwnedArmy(ownerAuthSub, 'army-1');

    // A successful archive answers without data (no content).
    expect(result).toStrictEqual({ success: true });
    expect(archiveOwnedArmy).toHaveBeenCalledWith(ownerAuthSub, 'army-1');
  });
});
