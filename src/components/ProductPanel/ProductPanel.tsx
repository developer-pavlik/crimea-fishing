import ProductPanelNavigation from '../ProductPanelNavigation/ProductPanelNavigation';
import styles from './ProductPanel.module.scss';

const ProductPanel = () => {
    return (
        <div className={styles.panelWrapper}>
            <div className={styles.panel}>
                <h1 className={styles.title}>Лента объявлений</h1>
                <ProductPanelNavigation />
            </div>
        </div>
    );
};

export default ProductPanel;