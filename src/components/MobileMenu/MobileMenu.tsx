import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { getAccessSession } from "@/lib/auth";
import MobileMenuClient from "./MobileMenuClient";

const ADMIN_ROLES = ["moderator", "admin", "superadmin"];

const MobileMenu = async () => {
    const session = await getAccessSession();
    const [user] = session
        ? await db
            .select({ photoUrl: users.photoUrl, role: users.role })
            .from(users)
            .where(eq(users.id, session.userId))
            .limit(1)
        : [];

    const avatarUrl = user?.photoUrl?.trim() || undefined;
    const isAdmin = !!user?.role && ADMIN_ROLES.includes(user.role);

    return (
        <MobileMenuClient
            isAuthenticated={!!session}
            isAdmin={isAdmin}
            avatarUrl={avatarUrl}
        />
    );
};

export default MobileMenu;
