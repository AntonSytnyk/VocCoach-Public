export type UserRole = "user" | "teacher" | "admin";

/** Accounts that always receive the admin role (also re-applied on DB migrate). */
export const BOOTSTRAP_ADMIN_EMAILS = ["anton.sytnyk@gmail.com"];

/** Always teacher (not admin) on migrate and in admin sync. */
export const BOOTSTRAP_TEACHER_EMAILS = ["dima08.sytnyk@gmail.com"];

export function isBootstrapTeacher(email: string) {
  return BOOTSTRAP_TEACHER_EMAILS.includes(normalizeRoleEmail(email));
}

export function normalizeRoleEmail(email: string) {
  return email.trim().toLowerCase();
}

export function roleForEmail(email: string): UserRole {
  return BOOTSTRAP_ADMIN_EMAILS.includes(normalizeRoleEmail(email)) ? "admin" : "user";
}

export function parseRole(value: unknown): UserRole {
  if (value === "admin") return "admin";
  if (value === "teacher") return "teacher";
  return "user";
}

export function parseRoleAssignment(value: unknown): UserRole {
  return parseRole(value);
}

/** Returns an API error message, or null if the change is allowed. */
export function roleChangeError(
  actingUserId: number,
  targetUserId: number,
  nextRole: UserRole,
  adminCount: number,
): string | null {
  if (nextRole === "user" && targetUserId === actingUserId) {
    return "You cannot remove your own admin access";
  }
  if (nextRole === "user" && adminCount <= 1) {
    return "At least one admin is required";
  }
  return null;
}
