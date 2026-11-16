import type { EventStreamStorage } from '@classicalmoser/prevail-rules/application';
import type { Event } from '@classicalmoser/prevail-rules/domain';
import type { ForgetsGames } from './forgets-games';
import type { InMemoryEnginePortHooks } from './in-memory-engine-port-hooks';
import { fail, ok, okVoid } from './port-response';
import { streamKey } from './stream-key';
import { streamKeyPrefix } from './stream-key-prefix';

/**
 * In-process event stream per game round, with optional append hooks.
 *
 * @param hooks - Callbacks fired when events are appended (for WS fanout).
 * `forgetGame` drops every round's stream of a game when its session is
 * evicted.
 *
 * @returns An EventStreamStorage implementation backed by a Map.
 */
const createInMemoryEventStreamStorage = (
  hooks: InMemoryEnginePortHooks,
): EventStreamStorage & ForgetsGames => {
  const streams = new Map<string, Event[]>();

  return {
    // An evicted game's streams go for every round it reached.
    forgetGame: (gameId) => {
      const prefix = streamKeyPrefix(gameId);
      for (const key of streams.keys()) {
        if (key.startsWith(prefix)) {
          streams.delete(key);
        }
      }
    },
    getEventStream: async (gameId, roundNumber) => {
      // An unknown round answers ok with no stream; the engine reads that as
      // 'nothing recorded yet', not as a failure.
      const stream = streams.get(streamKey(gameId, roundNumber));
      const response = ok(stream);
      return response;
    },
    addEventToStream: async (gameId, roundNumber, event) => {
      const key = streamKey(gameId, roundNumber);
      const current = streams.get(key);
      if (current === undefined) {
        const response = fail('Event stream not initialized');
        return response;
      }
      const next = [...current, event];
      streams.set(key, next);
      // Fan the event out to connected sockets only after it is stored, so a
      // watcher that reconnects reads the same stream.
      hooks.onEventAppended?.(gameId, roundNumber, event);
      const response = ok(next);
      return response;
    },
    flushEventStream: async (gameId, roundNumber) => {
      streams.delete(streamKey(gameId, roundNumber));
      const response = okVoid();
      return response;
    },
    newEventStream: async (gameId, roundNumber) => {
      const key = streamKey(gameId, roundNumber);
      if (streams.has(key)) {
        const response = fail('Event stream already exists');
        return response;
      }
      // A round starts with an empty stream, and starting one twice is refused
      // so a replayed start cannot wipe recorded events.
      const empty: Event[] = [];
      streams.set(key, empty);
      const response = ok(empty);
      return response;
    },
    truncateEventStream: async (gameId, roundNumber, firstEventToRemove) => {
      const key = streamKey(gameId, roundNumber);
      const current = streams.get(key);
      if (current === undefined) {
        const response = fail('Event stream not initialized');
        return response;
      }
      // Keeps events before `firstEventToRemove`; that event and all later ones go.
      const next = current.slice(0, firstEventToRemove);
      streams.set(key, next);
      const response = ok(next);
      return response;
    },
  };
};

export { createInMemoryEventStreamStorage };
