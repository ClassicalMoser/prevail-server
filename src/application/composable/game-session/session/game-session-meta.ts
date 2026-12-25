import type { PlayableGameMode } from '@classicalmoser/prevail-contracts';
import type {
  GameModeName,
  PlayerSide,
} from '@classicalmoser/prevail-rules/domain';

/**
 * Process-local record for a human-vs-bot game.
 *
 * The human subject may open their seat. The other seat is the bot subject.
 */
interface VsBotSessionMeta {
  kind: 'vsBot';
  /** The rules mode, needed to load the stored game back. */
  gameMode: GameModeName;
  /** The seat the human took; the other seat belongs to the bot. */
  humanSide: PlayerSide;
  /** Auth0 subject of the human; kept here because it is not a UUID and cannot sit on the game. */
  humanSubject: string;
}

/**
 * Process-local record for a bot-vs-bot game.
 *
 * The creating subject may watch and step the game over its socket. There
 * is no seat. `stuck` stays set after the bot fails so a later step does
 * not play.
 */
interface BotVsBotSessionMeta {
  kind: 'botVsBot';
  /** The rules mode, needed to load the stored game back. */
  gameMode: GameModeName;
  /** The only subject allowed to watch and step this game. */
  creatorSubject: string;
  /** Set once a bot or engine failure halts the game; every later step is refused. */
  stuck: boolean;
}

/**
 * Process-local record for a room: a live game waiting for its second player.
 *
 * There is no game in the engine yet, only who opened the room and with what.
 * The creator may open their seat's socket and wait on it; the other seat is
 * nobody's until a player joins. Joining replaces this record with a
 * `PvpSessionMeta` under the same id, so the room's id is the game's id.
 */
interface RoomSessionMeta {
  kind: 'room';
  /** The rules mode the game will be played in: one a live game can be played in. */
  gameMode: PlayableGameMode;
  /** The seat the creator took; whoever joins takes the other. */
  creatorSide: PlayerSide;
  /** Auth0 subject of the creator. */
  creatorSubject: string;
  /**
   * The creator's army, by id only. The army is read again when the room is
   * joined, so no hand is held in a waiting room and an army edited since is
   * checked as it then stands.
   */
  creatorArmyId: string;
  /** When the room was opened; a room is closed once it has waited too long. */
  createdAt: number;
}

/**
 * Process-local record for a game between two players.
 *
 * Each subject may open their own seat and no other. Neither seat is a bot's.
 */
interface PvpSessionMeta {
  kind: 'pvp';
  /** The rules mode, needed to load the stored game back. */
  gameMode: GameModeName;
  /** Auth0 subject of the player on white. */
  whiteSubject: string;
  /** Auth0 subject of the player on black. */
  blackSubject: string;
}

/** A session a human sits at: against the bot, against a player, or waiting for one. */
type SeatedSessionMeta = VsBotSessionMeta | PvpSessionMeta | RoomSessionMeta;

/** Who may touch a live game, and which rules mode it was created with. */
type GameSessionMeta =
  | VsBotSessionMeta
  | BotVsBotSessionMeta
  | RoomSessionMeta
  | PvpSessionMeta;

export type {
  BotVsBotSessionMeta,
  GameSessionMeta,
  PvpSessionMeta,
  RoomSessionMeta,
  SeatedSessionMeta,
  VsBotSessionMeta,
};
