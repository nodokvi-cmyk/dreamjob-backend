export const applicationStatusThrottle = {
  default: { limit: 20, ttl: 60_000 },
  shared: true,
};
