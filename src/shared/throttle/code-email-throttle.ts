export const codeEmailThrottle = {
  default: { limit: 5, ttl: 60_000 },
  shared: true,
  daily: { limit: 30, ttl: 86_400_000, scope: 'code-email' },
};
