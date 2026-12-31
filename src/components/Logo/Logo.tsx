import Image from 'next/image';
import Link from 'next/link';
import cn from 'clsx';
import logo from '../../../public/logo.png';
import styles from './Logo.module.scss';

type LogoProps = {
    isAdmin?: boolean;
    compact?: boolean;
    className?: string;
};

const Logo = ({ isAdmin = false, compact = false, className }: LogoProps) => (
    <Link
        className={cn(styles.logo, className)}
        href={isAdmin ? '/adminka' : '/'}
        aria-label={isAdmin ? 'Админ-панель — на главную' : 'Fishing Market — главная'}
    >
        <Image
            src={logo}
            alt=""
            width={64}
            height={64}
            className={styles.logoImg}
            priority
        />
        {!compact && (
            <span className={styles.text}>
                <span className={styles.title}>Fishing Market</span>
                <span className={styles.subtitle}>
                    {isAdmin ? 'Админ панель' : 'Все для рыбалки'}
                </span>
            </span>
        )}
    </Link>
);

export default Logo;
