import type { Metadata } from 'next';
import AdminDashboard from '@/components/AdminDashboard/AdminDashboard';

export const metadata: Metadata = {
    title: 'Обзор системы — Админ-панель',
};

export default function AdminDashboardPage() {
    return <AdminDashboard />;
}
