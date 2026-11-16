import { MAX_SOCKETS_PER_SEAT } from './max-sockets-per-seat';

describe('mAX_SOCKETS_PER_SEAT constant', () => {
  it('allows four sockets on one seat', { timeout: 5000 }, () => {
    expect.hasAssertions();

    expect(MAX_SOCKETS_PER_SEAT).toBe(4);
  });
});
