export const USERS = {
  user: "user",
} as const;

export const USER_VALUES = Object.values(USERS) as [string, ...string[]];
