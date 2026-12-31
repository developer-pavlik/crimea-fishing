import type { ReactNode } from 'react';
import styles from './AdminPageHeader.module.scss';

interface AdminPageHeaderProps {
    title: ReactNode;
    description?: ReactNode;
    actions?: ReactNode;
    className?: string;
}

export default function AdminPageHeader({
    title,
    description,
    actions,
    className,
}: AdminPageHeaderProps) {
    const headerClassName = className
        ? `${styles.header} ${className}`
        : styles.header;

    return (
        <header className={headerClassName}>
            <div>
                <h1 className={styles.title}>{title}</h1>
                {description && <p className={styles.description}>{description}</p>}
            </div>
            {actions}
        </header>
    );
}
