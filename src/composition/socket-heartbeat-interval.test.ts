import { SOCKET_HEARTBEAT_INTERVAL_MS } from './socket-heartbeat-interval';

describe('sOCKET_HEARTBEAT_INTERVAL_MS constant', () => {
  it('pings open sockets every thirty seconds', { timeout: 5000 }, () => {
    expect.hasAssertions();

    expect(SOCKET_HEARTBEAT_INTERVAL_MS).toBe(30_000);
  });
});
