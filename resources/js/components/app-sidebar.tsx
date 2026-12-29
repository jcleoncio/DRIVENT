import { Link, usePage } from '@inertiajs/react';
import {
    CalendarDays,
    CarFront,
    ChartNoAxesCombined,
    ClipboardList,
    LayoutGrid,
    Settings2,
    ShieldCheck,
    Tags,
    Users,
} from 'lucide-react';
import AppLogo from '@/components/app-logo';
import { NavFooter } from '@/components/nav-footer';
import { NavMain } from '@/components/nav-main';
import { NavUser } from '@/components/nav-user';
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
} from '@/components/ui/sidebar';
import { dashboard } from '@/routes';
import { index as staffAccounts } from '@/routes/admin/staff-accounts';
import { index as adminReports } from '@/actions/App/Http/Controllers/Admin/ReportController';
import { edit as rentalSettings } from '@/actions/App/Http/Controllers/Admin/RentalSettingsController';
import { dashboard as staffDashboard } from '@/routes/staff';
import { index as customerReservations } from '@/routes/customer/reservations';
import { index as staffReservations } from '@/routes/staff/reservations';
import { index as vehiclesIndex } from '@/routes/vehicles';
import { index as adminVehiclesIndex } from '@/routes/admin/vehicles';
import { index as categoriesIndex } from '@/routes/admin/categories';
import type { Auth } from '@/types';
import type { NavItem } from '@/types';

const mainNavItems: NavItem[] = [
    {
        title: 'Dashboard',
        href: dashboard(),
        icon: LayoutGrid,
    },
];

const footerNavItems: NavItem[] = [];

export function AppSidebar() {
    const { auth } = usePage<{ auth: Auth }>().props;
    const roles = auth.user.roles ?? [];
    const roleNavItems: NavItem[] = [];

    if (roles.includes('staff') || roles.includes('admin')) {
        roleNavItems.push({
            title: 'Staff dashboard',
            href: staffDashboard(),
            icon: ShieldCheck,
        });
        roleNavItems.push({
            title: 'Vehicles',
            href: vehiclesIndex(),
            icon: CarFront,
        });
        roleNavItems.push({
            title: 'Reservations',
            href: staffReservations(),
            icon: ClipboardList,
        });
    }

    if (roles.includes('customer')) {
        roleNavItems.push({
            title: 'Browse cars',
            href: vehiclesIndex(),
            icon: CarFront,
        });
        roleNavItems.push({
            title: 'My reservations',
            href: customerReservations(),
            icon: CalendarDays,
        });
    }

    if (roles.includes('admin')) {
        roleNavItems.push({
            title: 'Manage vehicles',
            href: adminVehiclesIndex(),
            icon: CarFront,
        });
        roleNavItems.push({
            title: 'Vehicle categories',
            href: categoriesIndex(),
            icon: Tags,
        });
        roleNavItems.push({
            title: 'Staff accounts',
            href: staffAccounts(),
            icon: Users,
        });
        roleNavItems.push({
            title: 'Reports',
            href: adminReports(),
            icon: ChartNoAxesCombined,
        });
        roleNavItems.push({
            title: 'Business settings',
            href: rentalSettings(),
            icon: Settings2,
        });
    }

    return (
        <Sidebar collapsible="icon" variant="inset">
            <SidebarHeader>
                <SidebarMenu>
                    <SidebarMenuItem>
                        <SidebarMenuButton size="lg" asChild>
                            <Link href={dashboard()} prefetch>
                                <AppLogo />
                            </Link>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </SidebarMenu>
            </SidebarHeader>

            <SidebarContent>
                <NavMain items={[...mainNavItems, ...roleNavItems]} />
            </SidebarContent>

            <SidebarFooter>
                <NavFooter items={footerNavItems} className="mt-auto" />
                <NavUser />
            </SidebarFooter>
        </Sidebar>
    );
}
