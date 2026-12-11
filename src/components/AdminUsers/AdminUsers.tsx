import { Suspense } from 'react';
import AdminUserMetrics from '@/components/AdminUserMetrics/AdminUserMetrics';
import AdminUsersTable from '@/components/AdminUsersTable/AdminUsersTable';
import { getInitialAdminUsersPage } from '@/lib/admin-users';
import styles from './AdminUsers.module.scss';

async function AdminUsersTableLoader() {
    const result = await getInitialAdminUsersPage();

    return (
        <AdminUsersTable
            initialPage={result.ok ? result.page : null}
            currentActor={result.ok ? result.actor : null}
        />
    );
}

export default function AdminUsers() {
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
                <AdminUsersTableLoader />
            </Suspense>
        </div>
    );
}
