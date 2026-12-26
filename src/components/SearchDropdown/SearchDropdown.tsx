import cn from 'clsx';
import ClockIcon from '../../../public/icons/clock.svg';
import styles from './SearchDropdown.module.scss'

export interface SearchDropdownItem {
    value: string;
    removable?: boolean;
}

interface SearchDropdownProps {
    id: string;
    title?: string;
    items: SearchDropdownItem[];
    activeIndex: number;
    onSelect: (value: string) => void;
    onRemove: (value: string) => void;
    onClear?: () => void;
    onClose: () => void;
}

const DESKTOP_MEDIA_QUERY = '(min-width: 768px)';

const SearchDropdown = ({ id, title, items, activeIndex, onSelect, onRemove, onClear, onClose }: SearchDropdownProps) => {
    const handleBackdropClick = () => {
        if (window.matchMedia(DESKTOP_MEDIA_QUERY).matches) {
            onClose();
        }
    };

    return (
        <div className={styles.searchDropdown}>
            <div className={styles.searchDropdownMenu}>
                {(title || onClear) && (
                    <div className={styles.searchDropdownHeader}>
                        {title && <span className={styles.searchDropdownTitle}>{title}</span>}
                        {onClear && (
                            <button
                                type="button"
                                className={styles.searchDropdownClear}
                                onMouseDown={(e) => e.preventDefault()}
                                onClick={onClear}
                            >
                                Очистить
                            </button>
                        )}
                    </div>
                )}
                <ul className={styles.searchDropdownList} id={id} role="listbox">
                    {items.map((item, index) => (
                        <li
                            key={item.value}
                            id={`${id}-${index}`}
                            role="option"
                            aria-selected={index === activeIndex}
                            className={cn(styles.searchDropdownItem, {
                                [styles.searchDropdownItem_active]: index === activeIndex,
                            })}
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => onSelect(item.value)}
                        >
                            {item.removable && (
                                <ClockIcon className={styles.searchDropdownIcon} aria-hidden="true" />
                            )}
                            <span className={styles.searchDropdownText}>{item.value}</span>
                            {item.removable && (
                                <button
                                    type="button"
                                    className={styles.searchDropdownRemove}
                                    aria-label={`Удалить «${item.value}» из истории`}
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        onRemove(item.value);
                                    }}
                                >
                                    ×
                                </button>
                            )}
                        </li>
                    ))}
                </ul>
            </div>
            <div className={styles.searchDropdownBackdrop} onClick={handleBackdropClick} />
        </div>
    );
};

export default SearchDropdown
