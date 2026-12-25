import Header from "@/components/Header/Header";
import Footer from "@/components/Footer/Footer";
import MobileMenu from "@/components/MobileMenu/MobileMenu";
import { ProductCategoriesMenuProvider } from "@/components/ProductCategoriesMenu/ProductCategoriesMenuContext";

export default function MainLayout({ children }: { children: React.ReactNode }) {
    return (
        <ProductCategoriesMenuProvider>
            <Header />
            <main className="main">
                <div className="container">
                    {children}
                </div>
            </main>
            <Footer />
            <MobileMenu />
        </ProductCategoriesMenuProvider>
    );
}
