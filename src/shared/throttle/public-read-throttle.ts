export const publicReadThrottle = {
  default: { limit: 30, ttl: 60_000 },
  frontend: { limit: 300, ttl: 60_000 },
};
