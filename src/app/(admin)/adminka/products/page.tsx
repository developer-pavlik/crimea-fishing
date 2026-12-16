import type { Metadata } from 'next';
import AdminProducts from '@/components/AdminProducts/AdminProducts';

export const metadata: Metadata = {
    title: 'Продукты — Админ-панель',
};

export default function AdminProductsPage() {
    return <AdminProducts />;
}
