import type { InputHTMLAttributes, Ref } from 'react';
import cn from 'clsx';
import styles from './SearchInput.module.scss'
import TextInput from '../TextInput/TextInput';
import { Button } from '../Button/Button';
import SearchIcon from '../../../../public/icons/search.svg';
import CloseIcon from '../../../../public/icons/close.svg';

export interface SearchInputProps extends InputHTMLAttributes<HTMLInputElement> {
    ref?: Ref<HTMLInputElement>;
    onClear?: () => void;
}

const SearchInput = ({ onClear, value, ...props }: SearchInputProps) => {
    const showClear = Boolean(onClear && value !== undefined && String(value).length > 0);

    return (
        <div className={styles.searchField}>
            <TextInput
                name='q'
                className={cn(styles.searchInput, {
                    [styles.searchInput_withClear]: showClear,
                })}
                placeholder='Поиск товара'
                autoComplete='off'
                maxLength={100}
                value={value}
                {...props}
            />
            {showClear && (
                <button
                    type='button'
                    className={styles.clearButton}
                    aria-label='Очистить поиск'
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={onClear}
                >
                    <CloseIcon className={styles.clearIcon} aria-hidden='true' />
                </button>
            )}
            <Button className={styles.searchButton} type='submit' aria-label='Найти'>
                <SearchIcon className={styles.searchIcon} />
            </Button>
        </div>
    );
};

export default SearchInput
