import { Button } from "@/components/ui/Button/Button";
import EyeOffIcon from "../../../public/icons/eye-off.svg";
import styles from "./HiddenProductStub.module.scss";

export default function HiddenProductStub() {
    return (
        <div className={styles.wrapper}>
            <div className={styles.card} role="status">
                <div className={styles.iconBox} aria-hidden="true">
                    <EyeOffIcon className={styles.icon} />
                </div>
                <h1 className={styles.title}>Объявление скрыто автором</h1>
                <p className={styles.description}>
                    Продавец временно снял это объявление с публикации. Сейчас оно недоступно для просмотра.
                </p>
                <Button asLink href="/" view="primary" className={styles.button}>
                    Перейти в каталог
                </Button>
            </div>
        </div>
    );
}
