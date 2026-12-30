/** What a person may do (docs/backend/auth.md "Roles"). Being a seller is not a role. */
export const USER_ROLES = ['user', 'moderator', 'admin'] as const;

export type UserRole = (typeof USER_ROLES)[number];
