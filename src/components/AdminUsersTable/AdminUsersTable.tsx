import AdminUserGrid from './AdminUserGrid/AdminUserGrid';
import AdminUsersFilters from './AdminUsersFilters/AdminUsersFilters';
import styles from './AdminUsersTable.module.scss';

export default function AdminUsersTable() {
    return (
        <div className={styles.tableWrapper}>
            <AdminUsersFilters />
            <AdminUserGrid />
        </div>
    );
}
