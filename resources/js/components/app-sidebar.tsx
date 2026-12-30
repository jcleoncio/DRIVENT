import { Link, usePage } from '@inertiajs/react';
import {
    CalendarDays,
    CarFront,
    ChartNoAxesCombined,
    ClipboardList,
    Compass,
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
import { edit as rentalSettingsEdit } from '@/actions/App/Http/Controllers/Admin/RentalSettingsController';
import { index as adminReports } from '@/actions/App/Http/Controllers/Admin/ReportController';
import { dashboard } from '@/routes';
import { index as categoriesIndex } from '@/routes/admin/categories';
import { index as staffAccounts } from '@/routes/admin/staff-accounts';
import { index as adminVehiclesIndex } from '@/routes/admin/vehicles';
import { index as customerReservations } from '@/routes/customer/reservations';
import { dashboard as staffDashboard } from '@/routes/staff';
import { index as staffReservations } from '@/routes/staff/reservations';
import { index as vehiclesIndex } from '@/routes/vehicles';
import type { Auth, NavItem } from '@/types';

const footerNavItems: NavItem[] = [];

export function AppSidebar() {
    const { auth } = usePage<{ auth: Auth }>().props;
    const roles = auth.user.roles ?? [];
    const isStaffOrAdmin = roles.includes('staff') || roles.includes('admin');
    const isCustomer = roles.includes('customer');
    const isAdmin = roles.includes('admin');
    const isStaffOnly = roles.includes('staff') && !isAdmin;

    const overviewItems: NavItem[] = [
        ...(!isStaffOnly
            ? [
                  {
                      title: 'Dashboard',
                      href: dashboard(),
                      icon: LayoutGrid,
                  },
              ]
            : []),
        {
            title: 'Public catalog',
            href: vehiclesIndex(),
            icon: Compass,
        },
    ];

    const operationsItems: NavItem[] = isStaffOrAdmin
        ? [
              ...(!isAdmin
                  ? [
                        {
                            title: 'Staff dashboard',
                            href: staffDashboard(),
                            icon: ShieldCheck,
                        },
                    ]
                  : []),
              {
                  title: 'Reservations',
                  href: staffReservations(),
                  icon: ClipboardList,
              },
          ]
        : [];

    const customerItems: NavItem[] = isCustomer
        ? [
              {
                  title: 'My reservations',
                  href: customerReservations(),
                  icon: CalendarDays,
              },
          ]
        : [];

    const adminItems: NavItem[] = isAdmin
        ? [
              {
                  title: 'Fleet vehicles',
                  href: adminVehiclesIndex(),
                  icon: CarFront,
              },
              {
                  title: 'Vehicle categories',
                  href: categoriesIndex(),
                  icon: Tags,
              },
              {
                  title: 'User accounts',
                  href: staffAccounts(),
                  icon: Users,
              },
              {
                  title: 'Reports',
                  href: adminReports(),
                  icon: ChartNoAxesCombined,
              },
              {
                  title: 'Business settings',
                  href: rentalSettingsEdit(),
                  icon: Settings2,
              },
          ]
        : [];

    return (
        <Sidebar collapsible="icon" variant="inset">
            <SidebarHeader>
                <SidebarMenu>
                    <SidebarMenuItem>
                        <SidebarMenuButton size="lg" asChild>
                            <Link
                                href={
                                    isStaffOnly ? staffDashboard() : dashboard()
                                }
                                prefetch
                            >
                                <AppLogo />
                            </Link>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </SidebarMenu>
            </SidebarHeader>

            <SidebarContent>
                <NavMain label="Overview" items={overviewItems} />
                <NavMain label="Operations" items={operationsItems} />
                <NavMain label="Bookings" items={customerItems} />
                <NavMain label="Administration" items={adminItems} />
            </SidebarContent>

            <SidebarFooter>
                <NavFooter items={footerNavItems} className="mt-auto" />
                <NavUser />
            </SidebarFooter>
        </Sidebar>
    );
}
