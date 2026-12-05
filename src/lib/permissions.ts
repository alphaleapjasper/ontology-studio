import access from '../../openapi/access.json';

export type Role = keyof typeof access;
type AccessMap = Record<string, Record<string, string[]>>;

/** Mirrors upstream `userCan()`: a role grants `resource:action` if listed in access.json. */
export function roleCan(role: string | null | undefined, resource: string, action: string): boolean {
	if (!role) return false;
	const grants = (access as AccessMap)[role]?.[resource];
	return !!grants?.includes(action);
}
