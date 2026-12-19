import GlobalSearch from "@/components/layout/global-search";
import NotificationMenu from "@/components/layout/notification-menu";
import AccountMenu from "@/components/layout/account-menu";
import MobileNavigation from "@/components/layout/mobile-navigation";
import type { Permission } from "@/constants/permissions";
import type { DashboardUser } from "@/types/dashboard.types";

type DashboardNavbarProps = {
  user: DashboardUser;
  permissions: readonly Permission[];
};

export default function DashboardNavbar({
  user,
  permissions,
}: DashboardNavbarProps) {
  return (
    <header
      className="
        navigation-theme
        sticky top-0 z-40
        block w-full shrink-0
        border-b border-border
        bg-surface
        tablet:h-16
      "
    >
      <div
        className="
          flex w-full min-w-0
          flex-wrap items-center
          gap-x-3 gap-y-2
          px-4 py-2.5
          tablet:h-full
          tablet:flex-nowrap
          tablet:px-6 tablet:py-0
          desktop:px-8
          wide:px-10
        "
      >
        {/* Mobile and tablet menu */}

        <div
          className="
            order-1 flex min-w-0 flex-1
            items-center gap-3
            tablet:flex-none
            desktop:hidden
          "
        >
<MobileNavigation permissions={permissions} />
          <p
            className="
              truncate text-sm font-bold
              text-primary tablet:hidden
            "
          >
            BuildOps Control
          </p>
        </div>

        {/* Search field */}

        <div
          className="
            order-3 block w-full min-w-0
            tablet:order-2
            tablet:w-auto
            tablet:flex-1
          "
        >
<GlobalSearch permissions={permissions} />
        </div>

        {/* Notification and account */}

        <div
          className="
            order-2 ml-auto
            flex shrink-0 items-center
            gap-1
            tablet:order-3 tablet:gap-3
          "
        >
          <NotificationMenu />

          <AccountMenu user={user} />
        </div>
      </div>
    </header>
  );
}