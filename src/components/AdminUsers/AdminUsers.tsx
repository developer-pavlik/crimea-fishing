import { Suspense } from 'react';
import AdminUserMetrics from '@/components/AdminUserMetrics/AdminUserMetrics';
import AdminUsersTable from '@/components/AdminUsersTable/AdminUsersTable';
import { getInitialAdminUsersPage } from '@/lib/admin-users';
import {
    DEFAULT_ADMIN_USERS_RESTRICTION,
    isAdminUsersRestrictionFilter,
} from '@/types/admin-users';
import styles from './AdminUsers.module.scss';

interface AdminUsersProps {
    searchParams?: Promise<{ restriction?: string | string[] }>;
}

async function AdminUsersTableLoader({ searchParams }: AdminUsersProps) {
    const resolvedSearchParams = searchParams ? await searchParams : undefined;
    const rawRestriction = resolvedSearchParams?.restriction;
    const initialRestriction =
        typeof rawRestriction === 'string' &&
        isAdminUsersRestrictionFilter(rawRestriction)
            ? rawRestriction
            : DEFAULT_ADMIN_USERS_RESTRICTION;

    const result = await getInitialAdminUsersPage({
        restriction: initialRestriction,
    });

    return (
        <AdminUsersTable
            key={initialRestriction}
            initialPage={result.ok ? result.page : null}
            currentActor={result.ok ? result.actor : null}
            initialRestriction={initialRestriction}
        />
    );
}

export default function AdminUsers({ searchParams }: AdminUsersProps) {
    return (
        <div className={styles.users}>
            <div>
                <h1 className="adminPanel__title">Пользователи</h1>
                <p className="adminPanel__description"> Управление учетными записями, ролями доступа</p>
            </div>
            <AdminUserMetrics />
            <Suspense
                fallback={
                    <AdminUsersTable
                        initialPage={{ items: [], nextCursor: null, hasMore: false }}
                        isInitialLoading
                    />
                }
            >
                <AdminUsersTableLoader searchParams={searchParams} />
            </Suspense>
        </div>
    );
}
